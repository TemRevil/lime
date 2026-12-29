-- What the dashboard's Projects page needs: contributors, icons for the projects' tech stack, a download link, and a save
-- that writes a project and its contributors together or not at all. Only dashboard members can read or write any of it.

create table public.contributors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text,
  avatar_url text,
  created_at timestamptz not null default now(),
  constraint contributors_name_length check (char_length(name) between 1 and 80)
);

create table public.project_contributors (
  project_id uuid not null references public.projects (id) on delete cascade,
  contributor_id uuid not null references public.contributors (id) on delete cascade,
  position integer not null default 0,
  primary key (project_id, contributor_id)
);
create index project_contributors_contributor_idx on public.project_contributors (contributor_id);

alter table public.contributors enable row level security;
alter table public.project_contributors enable row level security;
revoke all on public.contributors, public.project_contributors from anon, authenticated;
grant select, insert, update, delete on public.contributors, public.project_contributors to authenticated;
grant all on public.contributors, public.project_contributors to service_role;

create policy "members manage contributors"
  on public.contributors for all to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

create policy "members manage project contributors"
  on public.project_contributors for all to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

-- `tags` is the projects' tech stack: `projects.tech` holds its names. (The person's own stack on the site is `entries`.)
alter table public.tags add column icon_url text;
grant select, insert, update, delete on public.tags to authenticated;

create policy "members manage tags"
  on public.tags for all to authenticated
  using (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())));

-- Names already used by projects but missing from the list.
insert into public.tags (name, sort_order)
select distinct on (lower(trim(t))) trim(t), 1000
from public.projects p, unnest(p.tech) as t
where char_length(trim(t)) between 1 and 40
order by lower(trim(t))
on conflict do nothing;

-- Renaming or removing a technology follows through to the projects that name it.
create function public.sync_project_tech()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.projects p
  set tech = array(
    select case when lower(u.t) = lower(old.name) then new.name else u.t end
    from unnest(p.tech) with ordinality as u(t, n)
    where tg_op = 'UPDATE' or lower(u.t) <> lower(old.name)
    order by u.n
  )
  where exists (select 1 from unnest(p.tech) as t where lower(t) = lower(old.name));
  return null;
end;
$$;

create trigger tags_rename_in_projects
  after update of name on public.tags
  for each row when (old.name is distinct from new.name)
  execute function public.sync_project_tech();

create trigger tags_remove_from_projects
  after delete on public.tags
  for each row execute function public.sync_project_tech();

alter table public.projects add column download_url text;

-- Adds a project (p_id null) or changes one. It runs as the caller, so the rules above decide. Only the fields the
-- dashboard edits are written: the rest of a case study (Arabic text, problem, solution...) is left alone.
create function public.save_project(p_id uuid, p_data jsonb, p_contributors uuid[])
returns public.projects
language plpgsql
set search_path = ''
as $$
declare
  saved public.projects;
  techs text[] := array(select jsonb_array_elements_text(p_data -> 'tech'));
begin
  if p_id is null then
    insert into public.projects
      (slug, title, category, description, cover_url, gallery, live_url, repo_url, download_url, tech, published, sort_order)
    values (
      p_data ->> 'slug', p_data ->> 'title', p_data ->> 'category', p_data ->> 'description', p_data ->> 'cover_url',
      p_data -> 'gallery', p_data ->> 'live_url', p_data ->> 'repo_url', p_data ->> 'download_url', techs,
      (p_data ->> 'published')::boolean,
      (select coalesce(max(sort_order) + 1, 0) from public.projects)
    )
    returning * into saved;
  else
    update public.projects set
      title = p_data ->> 'title',
      category = p_data ->> 'category',
      description = p_data ->> 'description',
      cover_url = p_data ->> 'cover_url',
      gallery = p_data -> 'gallery',
      live_url = p_data ->> 'live_url',
      repo_url = p_data ->> 'repo_url',
      download_url = p_data ->> 'download_url',
      tech = techs,
      published = (p_data ->> 'published')::boolean
    where id = p_id
    returning * into saved;
    if not found then
      raise exception 'project not found' using errcode = 'P0002';
    end if;
  end if;

  delete from public.project_contributors where project_id = saved.id;
  insert into public.project_contributors (project_id, contributor_id, position)
  select saved.id, c.id, min(c.n)
  from unnest(p_contributors) with ordinality as c(id, n)
  group by c.id;

  return saved;
end;
$$;

create function public.project_view_totals()
returns table (project_id uuid, total bigint)
language sql
stable
set search_path = ''
as $$
  select v.project_id, sum(v.count)::bigint from public.project_views v group by v.project_id;
$$;

revoke all on function public.save_project(uuid, jsonb, uuid[]) from public, anon;
revoke all on function public.project_view_totals() from public, anon;
revoke all on function public.sync_project_tech() from public, anon;
grant execute on function public.save_project(uuid, jsonb, uuid[]) to authenticated;
grant execute on function public.project_view_totals() to authenticated;
