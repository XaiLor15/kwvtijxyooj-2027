-- Regression test for phase 2 (storage, media, comments, views, relations).
-- Run after all migrations: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_phase2.sql
-- Runs in one transaction and rolls back.

BEGIN;

CREATE TEMP TABLE _results (name text, ok boolean, detail text) ON COMMIT DROP;
GRANT ALL ON _results TO anon, authenticated;

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', '{}'),
  ('00000000-0000-0000-0000-00000000000b', 'member@test.local', '{"display_name":"Member B"}'),
  ('00000000-0000-0000-0000-00000000000d', 'member2@test.local', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'pending@test.local', '{}');
DELETE FROM public.user_roles WHERE user_id IN (
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'admin'),
  ('00000000-0000-0000-0000-00000000000b', 'member'),
  ('00000000-0000-0000-0000-00000000000d', 'member');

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

CREATE OR REPLACE FUNCTION pg_temp.check(_label text, _ok boolean, _detail text)
RETURNS void LANGUAGE sql AS $$ INSERT INTO _results VALUES (_label, _ok, _detail) $$;

-- Storage ---------------------------------------------------------------------
SELECT pg_temp.try('anon cannot upload media', 'anon', NULL,
  $q$INSERT INTO storage.objects (bucket_id, name) VALUES ('clan-media', 'x.jpg')$q$, false);
SELECT pg_temp.try('pending cannot upload media', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$INSERT INTO storage.objects (bucket_id, name) VALUES ('clan-media', 'x.jpg')$q$, false);
SELECT pg_temp.try('member uploads media', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO storage.objects (bucket_id, name) VALUES ('clan-media', 'gallery/1/a.jpg')$q$, true);
SELECT pg_temp.try('anon reads media objects', 'anon', NULL,
  $q$SELECT * FROM storage.objects WHERE bucket_id = 'clan-media'$q$, true);
SELECT pg_temp.try('member uploads document', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO storage.objects (bucket_id, name) VALUES ('clan-documents', 'docs/a.pdf')$q$, true);
SELECT pg_temp.try('anon cannot read documents', 'anon', NULL,
  $q$SELECT * FROM storage.objects WHERE bucket_id = 'clan-documents'$q$, false);
SELECT pg_temp.try('pending cannot read documents', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$SELECT * FROM storage.objects WHERE bucket_id = 'clan-documents'$q$, false);

-- Media items -----------------------------------------------------------------
SELECT pg_temp.try('member attaches media to news', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.media_items (owner_type, owner_id, kind, path, url) VALUES ('news', 1, 'image', 'news/1/a.jpg', 'https://x/a.jpg')$q$, true);
SELECT pg_temp.try('anon reads media items', 'anon', NULL,
  $q$SELECT * FROM public.media_items$q$, true);
SELECT pg_temp.try('anon cannot add media items', 'anon', NULL,
  $q$INSERT INTO public.media_items (owner_type, owner_id, kind, path, url) VALUES ('news', 1, 'image', 'p', 'u')$q$, false);
DELETE FROM public.news WHERE id = 1;
SELECT pg_temp.check('deleting news removes its media',
  NOT EXISTS (SELECT 1 FROM public.media_items WHERE owner_type = 'news' AND owner_id = 1), '');

-- Comments --------------------------------------------------------------------
SELECT pg_temp.try('member comments', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.news_comments (news_id, body, author_name) VALUES (2, '  ສະບາຍດີ  ', 'Fake Name')$q$, true);
SELECT pg_temp.check('comment author comes from profile, body trimmed',
  (SELECT author_name = 'Member B' AND body = 'ສະບາຍດີ' FROM public.news_comments WHERE news_id = 2),
  (SELECT author_name || ' / ' || body FROM public.news_comments WHERE news_id = 2));
SELECT pg_temp.check('news.comments counts real comments',
  (SELECT comments = 1 FROM public.news WHERE id = 2), (SELECT comments::text FROM public.news WHERE id = 2));
SELECT pg_temp.try('member cannot comment as someone else', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.news_comments (news_id, body, user_id) VALUES (2, 'x', '00000000-0000-0000-0000-00000000000d')$q$, true);
SELECT pg_temp.check('user_id forced to the caller',
  NOT EXISTS (SELECT 1 FROM public.news_comments WHERE user_id = '00000000-0000-0000-0000-00000000000d'), '');
SELECT pg_temp.try('pending cannot comment', 'authenticated', '00000000-0000-0000-0000-00000000000c',
  $q$INSERT INTO public.news_comments (news_id, body) VALUES (2, 'x')$q$, false);
SELECT pg_temp.try('anon cannot comment', 'anon', NULL,
  $q$INSERT INTO public.news_comments (news_id, body) VALUES (2, 'x')$q$, false);
SELECT pg_temp.try('empty comment rejected', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.news_comments (news_id, body) VALUES (2, '   ')$q$, false);
SELECT pg_temp.try('anon reads comments', 'anon', NULL,
  $q$SELECT * FROM public.news_comments$q$, true);
SELECT pg_temp.try('other member cannot delete my comment', 'authenticated', '00000000-0000-0000-0000-00000000000d',
  $q$DELETE FROM public.news_comments WHERE news_id = 2$q$, false);
SELECT pg_temp.try('author deletes own comment', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$DELETE FROM public.news_comments WHERE id = (SELECT min(id) FROM public.news_comments)$q$, true);
SELECT pg_temp.try('admin deletes any comment', 'authenticated', '00000000-0000-0000-0000-00000000000a',
  $q$DELETE FROM public.news_comments$q$, true);
SELECT pg_temp.check('count back to 0',
  (SELECT comments = 0 FROM public.news WHERE id = 2), (SELECT comments::text FROM public.news WHERE id = 2));

-- Views -----------------------------------------------------------------------
UPDATE public.news SET views = 5 WHERE id = 3;
SELECT pg_temp.try('anon increments views', 'anon', NULL,
  $q$SELECT public.increment_news_views(3)$q$, true);
SELECT pg_temp.check('views incremented once', (SELECT views = 6 FROM public.news WHERE id = 3),
  (SELECT views::text FROM public.news WHERE id = 3));
SELECT pg_temp.try('anon still cannot edit news', 'anon', NULL,
  $q$UPDATE public.news SET title = 'x' WHERE id = 3$q$, false);

-- Relations -------------------------------------------------------------------
SELECT pg_temp.check('backfill: every parent_id has a child relation',
  NOT EXISTS (SELECT 1 FROM public.members m WHERE m.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.member_relations r WHERE r.member_id = m.parent_id AND r.related_id = m.id AND r.relation_type = 'child')), '');
SELECT pg_temp.try('member changes a father', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$UPDATE public.members SET parent_id = 5 WHERE id = 6$q$, true);
SELECT pg_temp.check('old father link removed, new one added',
  NOT EXISTS (SELECT 1 FROM public.member_relations WHERE member_id = 3 AND related_id = 6 AND relation_type = 'child')
  AND EXISTS (SELECT 1 FROM public.member_relations WHERE member_id = 5 AND related_id = 6 AND relation_type = 'child'), '');
SELECT pg_temp.try('member adds spouse', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.member_relations (member_id, related_id, relation_type) VALUES (10, 11, 'spouse')$q$, true);
SELECT pg_temp.check('spouse mirrored', EXISTS (
  SELECT 1 FROM public.member_relations WHERE member_id = 11 AND related_id = 10 AND relation_type = 'spouse'), '');
SELECT pg_temp.try('member removes spouse', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$DELETE FROM public.member_relations WHERE member_id = 10 AND related_id = 11 AND relation_type = 'spouse'$q$, true);
SELECT pg_temp.check('mirror removed too', NOT EXISTS (
  SELECT 1 FROM public.member_relations WHERE member_id = 11 AND related_id = 10 AND relation_type = 'spouse'), '');
SELECT pg_temp.try('self relation rejected', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.member_relations (member_id, related_id, relation_type) VALUES (4, 4, 'spouse')$q$, false);
SELECT pg_temp.try('new member gets child relation', 'authenticated', '00000000-0000-0000-0000-00000000000b',
  $q$INSERT INTO public.members (name, parent_id) VALUES ('New kid', 6)$q$, true);
SELECT pg_temp.check('child relation created for new member', EXISTS (
  SELECT 1 FROM public.member_relations r JOIN public.members m ON m.id = r.related_id
  WHERE m.name = 'New kid' AND r.member_id = 6 AND r.relation_type = 'child'), '');

SELECT CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result, name, detail FROM _results;

DO $$
DECLARE failed int;
BEGIN
  SELECT count(*) INTO failed FROM _results WHERE NOT ok;
  IF failed > 0 THEN RAISE EXCEPTION '% phase-2 check(s) failed', failed; END IF;
END $$;

ROLLBACK;
