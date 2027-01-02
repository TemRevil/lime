-- The dashboard's Description step is now three parts — overview, challenge, solution — so `save_project` writes the
-- problem and solution columns too. A caller that sends no parts keeps what the row already has (insert: empty).

create or replace function public.save_project(p_id uuid, p_data jsonb, p_contributors uuid[])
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
      (slug, title, category, description, problem, solution, cover_url, gallery, live_url, repo_url, download_url, tech, published, sort_order)
    values (
      p_data ->> 'slug', p_data ->> 'title', p_data ->> 'category', p_data ->> 'description',
      coalesce(p_data ->> 'problem', ''), coalesce(p_data ->> 'solution', ''),
      p_data ->> 'cover_url', p_data -> 'gallery', p_data ->> 'live_url', p_data ->> 'repo_url', p_data ->> 'download_url', techs,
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
