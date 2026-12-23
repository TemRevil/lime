# Dashboard overview

`/dashboard` is the dashboard home, not a menu any more: the numbers that matter
at a glance, a 30-day visits chart, the most-viewed projects and the latest
edits. The projects, tags and settings pages are one click away in the header and
in the aside.

## What it shows

| Block | Source |
| --- | --- |
| Project views (all time, and the last 7 days) | `project_views` totals |
| Visits · last 7 days | `visitor_events` |
| Published / Drafts | `projects.published` |
| Tags | `tags` |
| Visits chart (30 days) | `visitor_events` per day |
| Top projects | `project_views` totals, highest first |
| Recent activity | `projects.updated_at`, newest first |

## Visitor tracking

`components/analytics/TrackVisit.tsx` is mounted once in the root layout. On
every public page it posts **one visit per page and tab session** to
`/api/track`; the dashboard itself, `/api` and the error screens are skipped.

What a visit stores (`visitor_events`):

- the path and the language, derived from the path (`/ar` and below is Arabic),
- the viewport width and height,
- the country as a two-letter code, from the host's geo header
  (`x-vercel-ip-country`, or `cf-ipcountry` on Cloudflare) - **never the IP**,
- the referrer,
- the day and time.

There are no cookies: the "once per tab session" memory lives in
`sessionStorage`. The public keys can neither read nor write the table (RLS on,
no policies); only the dashboard's secret key reads it.

Raw rows are meant to be kept 90 days: the audience page's rollup folds older
rows into daily totals and deletes them (`docs/dashboard-audience.md`).

## Setup

Apply `supabase/migrations/20261223130000_visitor_events.sql` (Supabase CLI
`supabase db push`, or paste it into the SQL editor). The same environment
variables as the projects dashboard are enough (`docs/dashboard-projects.md`).

## Troubleshooting

- **"Visits need the `visitor_events` migration"**: apply the migration above.
- **The chart stays at zero**: visits are only recorded from the browser, so
  open the public site (not just the dashboard) once, and give the row a
  moment; ad blockers rarely stop a same-origin `fetch`, but a fully disabled
  JavaScript never counts.
- **Your own visits count too**: there is no dev/prod split, same as project
  views.
