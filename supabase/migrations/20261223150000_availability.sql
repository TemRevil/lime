-- Working hours, days off, timezone and slot length for the dashboard calendar.
--
-- One row (id = 1) holds the whole setting; the calendar page edits it and the
-- booking page will read it later. RLS is on with NO policies for the browser
-- keys: only the server-only secret key (which bypasses RLS) touches it. When
-- the public booking page needs to read it, add a narrow policy or a
-- SECURITY DEFINER function in a new migration instead of loosening this one.
create table public.availability (
  id smallint primary key default 1 check (id = 1),
  timezone text not null default 'UTC',
  slot_minutes integer not null default 30 check (slot_minutes between 10 and 240),
  -- { "1": { "start": "09:00", "end": "17:00" }, ... }, weekday keys 0 = Sunday.
  hours jsonb not null default '{}'::jsonb check (jsonb_typeof(hours) = 'object'),
  days_off date[] not null default '{}',
  updated_at timestamptz not null default now()
);

comment on table public.availability is
  'The dashboard calendar''s working hours, days off, timezone and slot length (one row).';

-- A sensible first week: Monday to Friday, 09:00-17:00. An empty hours object
-- then honestly means "every day off", not "never saved".
insert into public.availability (id, hours) values (
  1,
  '{"1":{"start":"09:00","end":"17:00"},"2":{"start":"09:00","end":"17:00"},"3":{"start":"09:00","end":"17:00"},"4":{"start":"09:00","end":"17:00"},"5":{"start":"09:00","end":"17:00"}}'::jsonb
) on conflict (id) do nothing;

create or replace function public.set_availability_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger availability_set_updated_at
  before update on public.availability
  for each row execute function public.set_availability_updated_at();

alter table public.availability enable row level security;

revoke all on public.availability from anon, authenticated;
grant select, insert, update on public.availability to service_role;
