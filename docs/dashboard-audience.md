# Dashboard audience

`/dashboard/audience` reads the anonymous visits the site records: who came,
in which language, from which country, on what screen size, which sections held
them the longest, and the latest visitor timelines.

## What is recorded

One row per event in `visitor_events` (RLS on, no policies - the public keys can
never read it, only the dashboard's secret key can):

| Event | Sent by | Columns |
| --- | --- | --- |
| Page view | `TrackVisit` (root layout, once per page and tab session) | path, lang, viewport size, country code, referrer, session id |
| Section dwell | `SectionDwell` (inside the deck) | path, lang, section, dwell ms, session id |

- **Language** comes from the path: `/ar` and below is Arabic, everything else
  English. It is derived again on the server, so it cannot be spoofed.
- **Country** is a two-letter code from the host's geo header
  (`x-vercel-ip-country`, or `cf-ipcountry` on Cloudflare). The IP is never read
  or stored.
- **Session id** is a random id kept in `sessionStorage` - no cookie - so one
  visitor's events can be listed together and are forgotten when the tab closes.
- **Section dwell** is sent when the deck moves to another section, or the page
  goes away; the loader time is not counted, and a section shown for less than
  250 ms is ignored.
- The dashboard itself, `/api` and the error screens are not tracked.

## Retention

Raw events are kept **90 days**: the audience page calls `rollup_visits(90)`
first, which folds older rows into `visitor_daily` (daily totals, kept forever)
and deletes them. The rollup is a SQL function, so it can also be scheduled with
pg_cron instead.

## Setup

Apply, in order:

1. `supabase/migrations/20261223130000_visitor_events.sql`
2. `supabase/migrations/20261223140000_visitor_sessions.sql`

The same environment variables as the projects dashboard are enough
(`docs/dashboard-projects.md`).

## Privacy in one line

Counts, not people: no cookies, no IP, a random per-tab id, and the detail is
deleted after 90 days.

## Troubleshooting

- **"Audience needs the `visitor_events` migration"**: apply the two migrations
  above.
- **A visitor has no country**: the host is not sending a geo header (local
  development always shows none).
- **A visitor has no timeline**: sessions are grouped by the tab's session id;
  a browser with storage disabled still counts visits, just as separate ones.
- **A section shows "no time"**: the dwell was reported without a usable
  duration (for example the tab closed mid-section).
