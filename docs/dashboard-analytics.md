# Dashboard analytics

`/dashboard/analytics` shows each project's page views for a range - 7, 30 or
90 days - with its daily sparkline and the change against the range before it.
The range lives in the URL (`?days=30`), so it is a plain link and the page
stays a server component.

## Where the numbers come from

The private `project_views` table (one row per project per day, counted by
`/api/views` when a project page opens). It has no policy for the public keys,
so the page reads it with the server-only secret key; nothing here is ever
shown on the public site.

- **Views in range**: the rows of the last `days` days, summed per project
  (`sumViewTotals`).
- **Change**: the same sum for the window just before, compared with
  `percentChange` (nothing to compare shows `new`).
- **Sparkline**: the per-day counts of the project in the range
  (`sumViewsByDay`), drawn by `sparkPath`.

The list is most viewed first; drafts keep a Draft badge. With no views yet, a
calm sentence instead of an empty table.

## No setup

The page needs no migration beyond `20261223000000_project_views.sql` (already
applied for the projects list), and the same environment variables as the rest
of the dashboard.

## Troubleshooting

- **"No views in this range yet"**: the counter only records opens of
  *published* project pages, from the browser (`ViewPing`), once per tab
  session; open a published project page and give it a moment.
- **A project shows 0 but its all-time total is not 0**: the views are older
  than the chosen range - switch to 90 days.
