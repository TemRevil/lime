-- Private view counter for the dashboard.
--
-- It is a table of its own on purpose: RLS is row-level, and the public read
-- grant on `projects` is table-wide, so any column added there (a `view_count`,
-- say) would be readable with the publishable key by anyone. This table has RLS
-- enabled and NO policies for anon/authenticated: the browser keys can neither
-- read nor write it, and only the server-only secret key (which bypasses RLS)
-- reads it back for the dashboard.
create table public.project_views (
  project_id uuid not null references public.projects (id) on delete cascade,
  viewed_on date not null default current_date,
  count bigint not null default 0 check (count >= 0),
  primary key (project_id, viewed_on)
);

comment on table public.project_views is
  'Per-day view counts of project pages; dashboard-only (no public policies).';

alter table public.project_views enable row level security;

-- No policies for anon/authenticated: the browser keys can neither read nor write.
-- Spelled out anyway, so a change in the project's default privileges cannot open it.
revoke all on public.project_views from anon, authenticated;
grant select on public.project_views to service_role;

-- One view of one published project.
--
-- SECURITY DEFINER so the publishable key can raise the counter without any
-- grant on the table itself, and the only row it can touch is that of a
-- published project: an unknown or draft slug counts nothing. `search_path` is
-- empty so nothing a caller controls can shadow a name used here.
create or replace function public.record_project_view(p_slug text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.project_views as views (project_id, viewed_on, count)
  select id, current_date, 1
  from public.projects
  where slug = p_slug and published = true
  on conflict (project_id, viewed_on)
  do update set count = views.count + 1;
$$;

revoke all on function public.record_project_view(text) from public;
-- anon/authenticated: the browser keys the ping may use later; service_role: the dashboard's secret key.
grant execute on function public.record_project_view(text) to anon, authenticated, service_role;
