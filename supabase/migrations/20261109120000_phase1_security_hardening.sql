-- Phase 1 security hardening.
--
-- Final permission model after this migration:
--   anon (not signed in)        read public content only, never writes
--   guest (signed in, pending)  same reads as anon, never writes; waits for admin approval
--   member                      reads everything; writes clan content; cannot touch finance,
--                               cannot delete members
--   admin                       everything, incl. transactions / fund_members and user roles
--
-- Every new sign-up now starts as 'guest'. Accounts that already hold 'member'
-- keep it; review them on the /admin page after the first admin is set up.

-- ---------------------------------------------------------------------------
-- 1. Visitors (anon) can no longer write anything.
--    The earlier column-level REVOKE (phone, address, birthdate) had no effect
--    because the table-level UPDATE grant stayed in place.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS members_update_anon ON public.members;
DROP POLICY IF EXISTS member_relations_update_anon ON public.member_relations;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;

-- ---------------------------------------------------------------------------
-- 2. Role helpers (used by RLS). SECURITY INVOKER, like has_role.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
$$;

CREATE OR REPLACE FUNCTION public.is_member_or_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'member') OR public.has_role(auth.uid(), 'admin')
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_member_or_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_member_or_admin() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. New sign-ups start as 'guest' (pending approval) instead of 'member'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'guest')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Finance is admin-only to write; deleting a member is admin-only.
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['transactions', 'fund_members'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_insert_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_update_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_delete_role', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_admin())',
                   t || '_insert_admin', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
                   t || '_update_admin', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.is_admin())',
                   t || '_delete_admin', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS members_delete_role ON public.members;
CREATE POLICY members_delete_admin ON public.members
  FOR DELETE TO authenticated USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 5. Signed-in but not-yet-approved users read the same public content as
--    visitors. (Before, they could read nothing at all.)
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'events', 'news', 'meetings', 'stories', 'files', 'gallery',
    'participants', 'fund_members', 'member_relations'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_read_signed_in', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)',
                   t || '_read_signed_in', t);
  END LOOP;
END $$;

-- Members / elders / leadership hold contact details, so pending users read
-- them through views that expose only the public columns (the same columns
-- visitors may read). The views run as their owner so they work without a
-- member role; they contain nothing a visitor cannot already see.
DROP VIEW IF EXISTS public.members_public;
DROP VIEW IF EXISTS public.elders_public;
DROP VIEW IF EXISTS public.leadership_public;

CREATE VIEW public.members_public WITH (security_invoker = false) AS
SELECT id, name, nickname, gender, age, gen, role, branch, village, district,
       province, status, photo, parent_id, category, position, created_at
FROM public.members;

CREATE VIEW public.elders_public WITH (security_invoker = false) AS
SELECT id, name, age, branch, photo, member_id, created_at, position, bio,
       department, display_order, active, person_type, updated_at
FROM public.elders;

CREATE VIEW public.leadership_public WITH (security_invoker = false) AS
SELECT id, name, position, branch, photo, bio, member_id, created_at,
       department, display_order, active, person_type, updated_at
FROM public.leadership;

REVOKE ALL ON public.members_public, public.elders_public, public.leadership_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.members_public, public.elders_public, public.leadership_public TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Admin functions for approving users (used by the /admin page).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (user_id uuid, email text, display_name text, role public.app_role, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT p.id, p.email, p.display_name,
           COALESCE(
             (SELECT r.role FROM public.user_roles r WHERE r.user_id = p.id
              ORDER BY CASE r.role WHEN 'admin' THEN 0 WHEN 'member' THEN 1 ELSE 2 END
              LIMIT 1),
             'guest'::public.app_role),
           p.created_at
    FROM public.profiles p
    ORDER BY p.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id uuid, _role public.app_role)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;
  IF _user_id = auth.uid() AND _role <> 'admin' THEN
    RAISE EXCEPTION 'cannot remove your own admin role' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_list_users() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.app_role) TO authenticated;
