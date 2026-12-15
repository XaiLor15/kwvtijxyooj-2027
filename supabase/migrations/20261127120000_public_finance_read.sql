-- Finance is open to read for everyone (visitors included); writing stays admin-only.
--
-- Before: only approved members and admins could SELECT transactions
-- (20260818014521 revoked anon; phase-1 kept reads for member/admin).
-- After:  anon and every signed-in user can SELECT. INSERT / UPDATE / DELETE are
--         unchanged: the *_insert_admin / *_update_admin / *_delete_admin
--         policies from phase 1 still allow admins only, and anon has no write grant.
--
-- Note: transactions rows carry contributor names and member ids, so who paid
-- what becomes visible to anyone with the site's address.

GRANT SELECT ON public.transactions TO anon, authenticated;

DROP POLICY IF EXISTS transactions_read_public ON public.transactions;
CREATE POLICY transactions_read_public ON public.transactions
  FOR SELECT TO anon, authenticated
  USING (true);
