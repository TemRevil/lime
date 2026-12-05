-- One table of document-style entries (jsonb), read-only for the public site.
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('about', 'stack', 'project', 'testimonial')),
  position integer not null default 0,
  data jsonb not null,
  -- true while the entry is sample content; the site shows a visible "Sample content" tag for these
  sample boolean not null default true,
  created_at timestamptz not null default now()
);

create index entries_kind_position_idx on public.entries (kind, position);

alter table public.entries enable row level security;

create policy "entries are public to read"
  on public.entries for select
  to anon, authenticated
  using (true);

grant select on public.entries to anon, authenticated;
