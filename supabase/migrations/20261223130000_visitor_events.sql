-- Anonymous page visits for the dashboard's audience numbers.
--
-- Same privacy model as project_views: RLS is on with NO policies for the
-- browser keys, so only the server-only secret key (which bypasses RLS) can
-- read or write it. No cookies and no IP are stored: one row per page opened,
-- with the path, the language, the viewport size, the country code (taken from
-- the host's geo header) and the referrer.
--
-- Retention: raw rows are meant to live 90 days, then only daily totals stay
-- (the rollup ships with the audience page). Until then this table grows by one
-- small row per page view.
create table public.visitor_events (
  id bigint generated always as identity primary key,
  path text not null,
  lang text not null check (lang in ('en', 'ar')),
  viewport_width integer check (viewport_width > 0),
  viewport_height integer check (viewport_height > 0),
  country text check (country ~ '^[A-Z]{2}$'),
  referrer text,
  viewed_on date not null default current_date,
  created_at timestamptz not null default now()
);

comment on table public.visitor_events is
  'Anonymous page visits; dashboard-only (no public policies, no cookies, no IP).';

alter table public.visitor_events enable row level security;

-- No policies for anon/authenticated: the browser keys can neither read nor write.
-- Spelled out anyway, so a change in the project's default privileges cannot open it.
revoke all on public.visitor_events from anon, authenticated;
grant select, insert on public.visitor_events to service_role;
grant usage, select on sequence public.visitor_events_id_seq to service_role;

create index visitor_events_day_idx on public.visitor_events (viewed_on);
create index visitor_events_created_idx on public.visitor_events (created_at);
