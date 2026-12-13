-- FollowUpFlow: table privileges for the Supabase API roles.
-- Needed on projects where new tables are NOT exposed to the Data API
-- automatically (PostgREST then answers 42501 "permission denied for table").
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.

grant usage on schema public to service_role, authenticated;

-- The API server uses the secret key (service_role). It bypasses RLS, and
-- every query in the service layer filters by user_id explicitly.
grant select, insert, update, delete on public.followups to service_role;
grant select, insert, update, delete on public.api_keys  to service_role;

-- Signed-in users may reach only their own follow-ups (RLS policy "own followups").
-- api_keys stays server-only: no grant to authenticated or anon.
grant select, insert, update, delete on public.followups to authenticated;
