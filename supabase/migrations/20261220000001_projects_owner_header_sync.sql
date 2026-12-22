-- Re-assert the owner-header RLS setup. Apply this after rotating DASHBOARD_OWNER_SECRET
-- (replace the hash below with the new SHA-256) or whenever dashboard uploads fail
-- with "new row violates row-level security policy". The function and every policy
-- it backs are idempotent so hosted projects that only partially applied the
-- previous migration are brought back in sync.

create or replace function public.is_dashboard_owner()
returns boolean
language sql
stable
as $$
  select coalesce((
    select value
    from jsonb_each_text(coalesce(current_setting('request.headers', true)::jsonb, '{}'::jsonb))
    where lower(key) = 'x-owner-secret'
    limit 1
  ), '') = 'b3dca3c201247004a39a14abe197954fd58d1890cf3e25eb2a34b39178fba040'
$$;

-- Reads: published rows for everyone; all rows for the owner header.
drop policy if exists "published projects are public to read" on public.projects;
create policy "published projects are public to read"
  on public.projects for select
  to anon, authenticated
  using (published = true or public.is_dashboard_owner());

-- Writes: owner header only (anon key alone is not enough).
drop policy if exists "owners can insert projects" on public.projects;
create policy "owners can insert projects"
  on public.projects for insert
  to anon, authenticated
  with check (public.is_dashboard_owner());

drop policy if exists "owners can update projects" on public.projects;
create policy "owners can update projects"
  on public.projects for update
  to anon, authenticated
  using (public.is_dashboard_owner())
  with check (public.is_dashboard_owner());

drop policy if exists "owners can delete projects" on public.projects;
create policy "owners can delete projects"
  on public.projects for delete
  to anon, authenticated
  using (public.is_dashboard_owner());

-- Storage uploads: owner header only (reads stay public via the bucket).
drop policy if exists "owners can upload project images" on storage.objects;
create policy "owners can upload project images"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'project-images' and public.is_dashboard_owner());
