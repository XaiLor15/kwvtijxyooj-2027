-- RLS regression test for the phase-1 permission model.
-- Run against a database that has all migrations applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_phase1.sql
-- Everything runs in one transaction and is rolled back. Any failed check raises.

BEGIN;

CREATE TEMP TABLE _results (name text, ok boolean, detail text) ON COMMIT DROP;
GRANT ALL ON _results TO anon, authenticated;

-- Test users (trigger creates profile + 'guest' role).
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'member@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'pending@test.local');

INSERT INTO _results
SELECT 'new sign-up starts as guest', role = 'guest', role::text
FROM public.user_roles WHERE user_id = '00000000-0000-0000-0000-00000000000c';

DELETE FROM public.user_roles WHERE user_id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'admin'),
  ('00000000-0000-0000-0000-00000000000b', 'member');

-- Helper: run a statement as a role/user, record whether it changed rows or errored.
CREATE OR REPLACE FUNCTION pg_temp.try(_label text, _role text, _uid text, _sql text, _expect_allowed boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint := 0; err text := NULL;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', coalesce(_uid, ''), true);
  EXECUTE format('SET LOCAL ROLE %I', _role);
  BEGIN
    EXECUTE _sql;
    GET DIAGNOSTICS n = ROW_COUNT;
  EXCEPTION WHEN OTHERS THEN
    err := SQLERRM;
  END;
  RESET ROLE;
  INSERT INTO _results VALUES (
    _label,
    CASE WHEN _expect_allowed THEN err IS NULL AND n > 0 ELSE err IS NOT NULL OR n = 0 END,
    coalesce(err, n || ' row(s)'));
END $$;

-- Each write runs inside a savepoint-like subtransaction (the BEGIN/EXCEPTION
-- block above) only when it errors; successful writes are kept until ROLLBACK.

-- anon -----------------------------------------------------------------------
SELECT pg_temp.try('anon cannot update members', 'anon', NULL,
  $q$UPDATE public.members SET phone = 'HACKED' WHERE id = 1$q$, false);
SELECT pg_temp.try('anon cannot update member_relations', 'anon', NULL,
  $q$UPDATE public.member_relations SET relation_type = 'spouse' WHERE member_id = 1$q$, false);
SELECT pg_temp.try('anon cannot insert transactions', 'anon', NULL,
  $q$INSERT INTO public.transactions (id, direction, amount) VALUES ('T-ANON', 'income', 1)$q$, false);
-- Finance is public to read since 20261127120000_public_finance_read.sql.
SELECT pg_temp.try('anon reads transactions', 'anon', NULL,
  $q$SELECT * FROM public.transactions$q$, true);
SELECT pg_temp.try('anon cannot read member phone', 'anon', NULL,
  $q$SELECT phone FROM public.members$q$, false);
SELECT pg_temp.try('anon reads public member columns', 'anon', NULL,
  $q$SELECT id, name FROM public.members$q$, true);
SELECT pg_temp.try('anon reads events', 'anon', NULL,
  $q$SELECT * FROM public.events$q$, true);

-- pending (signed in, role guest) --------------------------------------------
SELECT pg_temp.try('pending cannot update members', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$UPDATE public.members SET name = 'X' WHERE id = 1$q$, false);
SELECT pg_temp.try('pending cannot delete transactions', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$DELETE FROM public.transactions$q$, false);
SELECT pg_temp.try('pending reads transactions', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$SELECT * FROM public.transactions$q$, true);
SELECT pg_temp.try('anon cannot update transactions', 'anon', NULL,
  $q$UPDATE public.transactions SET amount = 0$q$, false);
SELECT pg_temp.try('anon cannot delete transactions', 'anon', NULL,
  $q$DELETE FROM public.transactions$q$, false);
SELECT pg_temp.try('pending cannot update transactions', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$UPDATE public.transactions SET amount = 0$q$, false);
SELECT pg_temp.try('pending cannot read members table (phone)', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$SELECT phone FROM public.members$q$, false);
SELECT pg_temp.try('pending reads members_public view', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$SELECT * FROM public.members_public$q$, true);
SELECT pg_temp.try('pending reads events', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$SELECT * FROM public.events$q$, true);
SELECT pg_temp.try('pending cannot grant itself a role', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-00000000000c', 'admin')$q$, false);
SELECT pg_temp.try('pending cannot call admin_set_user_role', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$SELECT public.admin_set_user_role('00000000-0000-0000-0000-00000000000c', 'admin')$q$, false);

-- member ---------------------------------------------------------------------
SELECT pg_temp.try('member reads phone', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$SELECT phone FROM public.members$q$, true);
SELECT pg_temp.try('member updates members', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$UPDATE public.members SET nickname = 'ok' WHERE id = 1$q$, true);
SELECT pg_temp.try('member adds event', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.events (title) VALUES ('member event')$q$, true);
SELECT pg_temp.try('member reads transactions', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$SELECT * FROM public.transactions$q$, true);
SELECT pg_temp.try('member cannot insert transactions', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.transactions (id, direction, amount) VALUES ('T-MEM', 'income', 1)$q$, false);
SELECT pg_temp.try('member cannot delete transactions', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$DELETE FROM public.transactions$q$, false);
SELECT pg_temp.try('member cannot delete members', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$DELETE FROM public.members WHERE id = 15$q$, false);
SELECT pg_temp.try('member cannot list users', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$SELECT * FROM public.admin_list_users()$q$, false);

-- admin ----------------------------------------------------------------------
SELECT pg_temp.try('admin inserts transaction', 'authenticated', '00000000-0000-0000-0000-00000000000a',
  $q$INSERT INTO public.transactions (id, direction, amount) VALUES ('T-ADMIN', 'income', 1)$q$, true);
SELECT pg_temp.try('admin deletes member', 'authenticated', '00000000-0000-0000-0000-00000000000a',
  $q$DELETE FROM public.members WHERE id = 15$q$, true);
SELECT pg_temp.try('admin lists users', 'authenticated', '00000000-0000-0000-0000-00000000000a',
  $q$SELECT * FROM public.admin_list_users()$q$, true);
SELECT pg_temp.try('admin approves pending user', 'authenticated', '00000000-0000-0000-0000-00000000000a',
  $q$SELECT public.admin_set_user_role('00000000-0000-0000-0000-00000000000c', 'member')$q$, true);
SELECT pg_temp.try('admin cannot demote itself', 'authenticated', '00000000-0000-0000-0000-00000000000a',
  $q$SELECT public.admin_set_user_role('00000000-0000-0000-0000-00000000000a', 'member')$q$, false);

INSERT INTO _results
SELECT 'approved user is now member', role = 'member', role::text
FROM public.user_roles WHERE user_id = '00000000-0000-0000-0000-00000000000c';

SELECT CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result, name, detail FROM _results;

DO $$
DECLARE failed int;
BEGIN
  SELECT count(*) INTO failed FROM _results WHERE NOT ok;
  IF failed > 0 THEN RAISE EXCEPTION '% RLS check(s) failed', failed; END IF;
END $$;

ROLLBACK;
