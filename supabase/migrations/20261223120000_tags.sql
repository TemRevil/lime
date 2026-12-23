-- Tags managed from the dashboard (/dashboard/tags): a name, a hex color and the
-- mark each one shows (the stack section's logo for a known technology, initials
-- otherwise - the mark is derived in the app, not stored).
--
-- Dashboard-only for now: RLS is on with no policies, so the browser keys can
-- neither read nor write it; the dashboard reads and writes with the server-only
-- secret key, which bypasses RLS. Add a SELECT policy when something public needs
-- the colors.
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#cdff41',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tags_name_length check (char_length(name) between 1 and 40),
  constraint tags_color_format check (color ~* '^#[0-9a-f]{6}$')
);

-- One tag per name whatever its case: "React" and "react" are the same tag.
create unique index tags_name_key on public.tags (lower(name));
create index tags_sort_idx on public.tags (sort_order, name);

create or replace function public.set_tags_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tags_set_updated_at
  before update on public.tags
  for each row execute function public.set_tags_updated_at();

alter table public.tags enable row level security;

-- Seed from the tech names projects already use, so the page opens with real
-- tags instead of an empty grid. Colors cycle a palette; the dashboard edits them.
with palette as (
  select array['#cdff41', '#61dafb', '#3178c6', '#3ecf8e', '#f5a524', '#a855f7', '#ef4444', '#14b8a6']::text[] as colors
),
tech as (
  select distinct trim(t) as name
  from public.projects p, unnest(p.tech) as t
  where trim(t) <> ''
),
ranked as (
  select name, (row_number() over (order by lower(name)) - 1)::int as n
  from tech
)
insert into public.tags (name, color, sort_order)
select r.name, (select colors[r.n % array_length(colors, 1) + 1] from palette), r.n
from ranked r
on conflict do nothing;
