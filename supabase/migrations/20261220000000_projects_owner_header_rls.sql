-- Replace service-role access with the publishable key + owner-secret header.
--
-- Dashboard writes go through server actions using the publishable (anon) key,
-- but every such request carries `x-owner-secret: <DASHBOARD_OWNER_SECRET>` (set
-- server-side only, after the owner signed in). RLS checks the header against
-- the SHA-256 hash below, so the public anon key alone cannot write anything.
-- Rotating DASHBOARD_OWNER_SECRET requires updating this hash in a new migration.

create or replace function public.is_dashboard_owner()
returns boolean
language sql
stable
as $$
  select coalesce(
    current_setting('request.headers', true)::jsonb ->> 'x-owner-secret', ''
  ) = 'b3dca3c201247004a39a14abe197954fd58d1890cf3e25eb2a34b39178fba040'
$$;

-- Reads: published rows for everyone; all rows for the owner header.
drop policy if exists "published projects are public to read" on public.projects;
create policy "published projects are public to read"
  on public.projects for select
  to anon, authenticated
  using (published = true or public.is_dashboard_owner());

-- Writes: owner header only (anon key alone is not enough).
create policy "owners can insert projects"
  on public.projects for insert
  to anon, authenticated
  with check (public.is_dashboard_owner());

create policy "owners can update projects"
  on public.projects for update
  to anon, authenticated
  using (public.is_dashboard_owner())
  with check (public.is_dashboard_owner());

create policy "owners can delete projects"
  on public.projects for delete
  to anon, authenticated
  using (public.is_dashboard_owner());

-- Storage uploads: owner header only (reads stay public via the bucket).
create policy "owners can upload project images"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'project-images' and public.is_dashboard_owner());
