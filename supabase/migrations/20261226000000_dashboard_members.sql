-- Who may use /dashboard. Being signed in is not enough: a Supabase project accepts sign-ups by default, so anyone can
-- become `authenticated`. Only the accounts listed here can read drafts or change anything.
--
-- Nobody can add themselves: there is no write policy and no write grant. Add an owner by hand (SQL editor):
--   insert into public.dashboard_members (user_id) select id from auth.users where email = '...';
create table public.dashboard_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.dashboard_members enable row level security;

revoke all on public.dashboard_members from anon, authenticated;
grant select on public.dashboard_members to authenticated;
grant all on public.dashboard_members to service_role;

create policy "members can see their own membership"
  on public.dashboard_members for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Projects: members read drafts too, and are the only signed-in users who can write.
grant insert, update, delete on public.projects to authenticated;

create policy "members can read every project"
  on public.projects for select
  to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

create policy "members can add projects"
  on public.projects for insert
  to authenticated
  with check (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

create policy "members can change projects"
  on public.projects for update
  to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

create policy "members can delete projects"
  on public.projects for delete
  to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

-- Their view counts, still closed to everyone else.
grant select on public.project_views to authenticated;

create policy "members can read view counts"
  on public.project_views for select
  to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

-- And their pictures (reading them is already public).
create policy "members can upload project images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'project-images'
    and exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid()))
  );

create policy "members can replace project images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'project-images'
    and exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid()))
  )
  with check (
    bucket_id = 'project-images'
    and exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid()))
  );

create policy "members can delete project images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'project-images'
    and exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid()))
  );
