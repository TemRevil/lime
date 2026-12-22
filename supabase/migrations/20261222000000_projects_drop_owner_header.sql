-- Remove the x-owner-secret header scheme (20261220000000 + 20261220000001).
--
-- Dashboard writes and image uploads now use the server-only Supabase secret
-- (service role) key, which bypasses RLS; the browser keys stay read-only.
-- This drops the header-checking function and every policy it backed, then
-- re-asserts the public read policy. Idempotent: safe to re-run and safe on a
-- database that never applied the owner-header migrations.

drop policy if exists "owners can insert projects" on public.projects;
drop policy if exists "owners can update projects" on public.projects;
drop policy if exists "owners can delete projects" on public.projects;
drop policy if exists "owners can upload project images" on storage.objects;

drop policy if exists "published projects are public to read" on public.projects;
create policy "published projects are public to read"
  on public.projects for select
  to anon, authenticated
  using (published = true);

drop function if exists public.is_dashboard_owner();

grant select on public.projects to anon, authenticated;
