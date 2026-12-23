-- Booking requests from the portfolio's /book page.
--
-- RLS is on with NO policies: the browser keys can neither read nor write it.
-- The public booking page and its action run on the server (secret key), and
-- only the dashboard lists the rows. Emails are personal data: they must never
-- reach the public site.
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  note text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),

  constraint bookings_time_order check (ends_at > starts_at)
);

comment on table public.bookings is
  'Booking requests from /book; dashboard-managed, never publicly readable.';

create index bookings_starts_idx on public.bookings (starts_at);
-- Two requests cannot grab the same start while the action is checking.
create unique index bookings_active_slot_idx on public.bookings (starts_at) where status <> 'cancelled';

alter table public.bookings enable row level security;

-- No policies for anon/authenticated: the browser keys can neither read nor write.
revoke all on public.bookings from anon, authenticated;
grant select, insert, update on public.bookings to service_role;
