-- Typed projects table for the dashboard (step 1). English '/' reads this in step 2;
-- '/ar' keeps using the static AR_CONTENT copy and never reads this table.
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  tagline text not null default '',
  description text not null default '',
  cover_url text,
  gallery text[] not null default '{}',
  category text not null check (category in ('web', 'mobile', 'open-source', 'tool')),
  tech text[] not null default '{}',
  status text not null default 'mvp' check (status in ('live', 'wip', 'mvp')),
  live_url text,
  repo_url text,
  role text not null default '',
  year text not null default '',
  problem text not null default '',
  solution text not null default '',
  features text[] not null default '{}',
  learnings text not null default '',
  featured boolean not null default false,
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint projects_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint projects_year_format check (year = '' or year ~ '^[0-9]{4}$')
);

create index projects_published_sort_idx on public.projects (published, sort_order, created_at desc);
create index projects_sort_idx on public.projects (sort_order, created_at desc);

create or replace function public.set_projects_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_projects_updated_at();

alter table public.projects enable row level security;

-- Public (anon/authenticated browser keys) may read published rows only.
create policy "published projects are public to read"
  on public.projects for select
  to anon, authenticated
  using (published = true);

-- No insert/update/delete policies for anon/authenticated: writes go through
-- server actions using the service-role key (which bypasses RLS) after a Supabase Auth owner check.
grant select on public.projects to anon, authenticated;

-- Public image bucket. Reads are public; writes use the service-role key server-side.
insert into storage.buckets (id, name, public)
values ('project-images', 'project-images', true)
on conflict (id) do nothing;

create policy "project images are public to read"
  on storage.objects for select
  to public
  using (bucket_id = 'project-images');

-- Carry the current sample entries over as unpublished drafts so nothing is lost.
-- They stay invisible on '/' until the owner publishes them in /dashboard/projects.
insert into public.projects (
  slug, title, tagline, description, cover_url, category, tech, role, year,
  featured, published, sort_order
)
select
  slug,
  title,
  coalesce(summary, ''),
  coalesce(summary, ''),
  image,
  'web',
  coalesce(tags, '{}'),
  '',
  coalesce(year, ''),
  false,
  false,
  position
from (
  select
    data ->> 'title' as title,
    data ->> 'summary' as summary,
    data ->> 'image' as image,
    data ->> 'year' as year,
    case
      when data -> 'tags' is not null
      then array(select jsonb_array_elements_text(data -> 'tags'))
      else '{}'::text[]
    end as tags,
    position,
    nullif(
      trim(regexp_replace(lower(data ->> 'title'), '[^a-z0-9]+', '-', 'g'), '-'),
      ''
    ) as slug
  from public.entries
  where kind = 'project'
) as seed
where title is not null and slug is not null
on conflict (slug) do nothing;
