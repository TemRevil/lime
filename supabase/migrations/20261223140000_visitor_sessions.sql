-- Session and section detail for visitor_events, plus the rollup that keeps
-- the raw rows to 90 days.
--
-- Nothing identifies a person: `session_id` is a random number the tab keeps in
-- sessionStorage (never a cookie), `section` is which deck section was on
-- screen, and `dwell_ms` is how long it stayed there. The IP is still never
-- stored - only the country code on the page view, from the host's geo header.

alter table public.visitor_events
  add column session_id text,
  add column section text,
  add column dwell_ms integer check (dwell_ms >= 0 and dwell_ms <= 86400000);

comment on column public.visitor_events.session_id is
  'Random tab-session id from sessionStorage; ties a visitor''s events together without a cookie.';
comment on column public.visitor_events.section is
  'The deck section a dwell event was on; null for a page view.';
comment on column public.visitor_events.dwell_ms is
  'How long the section stayed on screen; null for a page view.';

create index visitor_events_session_idx on public.visitor_events (session_id, created_at);

-- Daily totals that survive the raw rows: raw events are kept 90 days, are
-- folded in here, then deleted.
create table public.visitor_daily (
  day date primary key,
  visits bigint not null default 0 check (visits >= 0)
);

comment on table public.visitor_daily is
  'Daily visit totals kept after the raw visitor_events rows are rolled up and deleted.';

alter table public.visitor_daily enable row level security;
revoke all on public.visitor_daily from anon, authenticated;
grant select, insert, update on public.visitor_daily to service_role;

-- Fold everything older than keep_days into visitor_daily and delete it.
-- SECURITY DEFINER so the dashboard's secret key can run it in one call;
-- search_path is empty so nothing a caller controls can shadow a name used here.
create or replace function public.rollup_visits(keep_days integer default 90)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if keep_days is null or keep_days < 1 then
    return;
  end if;

  insert into public.visitor_daily as daily (day, visits)
  select viewed_on, count(*)
  from public.visitor_events
  where created_at < now() - make_interval(days => keep_days)
  group by viewed_on
  on conflict (day) do update set visits = daily.visits + excluded.visits;

  delete from public.visitor_events
  where created_at < now() - make_interval(days => keep_days);
end;
$$;

revoke all on function public.rollup_visits(integer) from public;
grant execute on function public.rollup_visits(integer) to service_role;
