-- Prioritized tech: the subset of a project's stack shown to clients on its
-- public page. The full stack stays in `tech` (the dashboard, the deck card
-- and the MCP keep seeing all of it); `priority_tech` only narrows the page.
--
-- Null means "never prioritized" and shows the whole stack — every row written
-- before this column reads exactly as it did. An empty array is an explicit
-- choice to show no tech. `save_project` writes it only when the caller sends
-- the key, so the MCP and older callers keep whatever a row already has.
-- Renaming or removing a tag follows through to `priority_tech` just as it
-- already does to `tech` (sync_project_tech below).

alter table public.projects add column priority_tech text[];

create or replace function public.save_project(p_id uuid, p_data jsonb, p_contributors uuid[])
returns public.projects
language plpgsql
set search_path = ''
as $$
declare
  saved public.projects;
  techs text[] := array(select jsonb_array_elements_text(p_data -> 'tech'));
  -- Null when the caller sent no prioritization (or not an array): the column is then left alone.
  priority text[] := case
    when jsonb_typeof(p_data -> 'priority_tech') = 'array'
    then array(select t from jsonb_array_elements_text(p_data -> 'priority_tech') as t where t = any (techs))
  end;
begin
  if p_id is null then
    insert into public.projects
      (slug, title, category, description, problem, solution, cover_url, gallery, live_url, repo_url, download_url, tech, priority_tech, published, sort_order)
    values (
      p_data ->> 'slug', p_data ->> 'title', p_data ->> 'category', p_data ->> 'description',
      coalesce(p_data ->> 'problem', ''), coalesce(p_data ->> 'solution', ''),
      p_data ->> 'cover_url', p_data -> 'gallery', p_data ->> 'live_url', p_data ->> 'repo_url', p_data ->> 'download_url', techs, priority,
      (p_data ->> 'published')::boolean,
      (select coalesce(max(sort_order) + 1, 0) from public.projects)
    )
    returning * into saved;
  else
    update public.projects set
      title = p_data ->> 'title',
      category = p_data ->> 'category',
      description = p_data ->> 'description',
      problem = coalesce(p_data ->> 'problem', problem),
      solution = coalesce(p_data ->> 'solution', solution),
      cover_url = p_data ->> 'cover_url',
      gallery = p_data -> 'gallery',
      live_url = p_data ->> 'live_url',
      repo_url = p_data ->> 'repo_url',
      download_url = p_data ->> 'download_url',
      tech = techs,
      priority_tech = coalesce(priority, priority_tech),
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

revoke all on function public.save_project(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.save_project(uuid, jsonb, uuid[]) to authenticated;

-- The rename/remove sync now follows the name into `priority_tech` too: a null
-- (never prioritized) stays null, so the whole stack still shows.
create or replace function public.sync_project_tech()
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
      ),
      priority_tech = case when p.priority_tech is null then null else array(
        select case when lower(u.t) = lower(old.name) then new.name else u.t end
        from unnest(p.priority_tech) with ordinality as u(t, n)
        where tg_op = 'UPDATE' or lower(u.t) <> lower(old.name)
        order by u.n
      ) end
  where exists (select 1 from unnest(p.tech) as t where lower(t) = lower(old.name))
     or exists (select 1 from unnest(p.priority_tech) as t where lower(t) = lower(old.name));
  return null;
end;
$$;
