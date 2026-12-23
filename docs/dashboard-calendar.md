# Dashboard calendar

`/dashboard/calendar` is where your working hours live: a month grid of working
days and days off, and an editor for the week's hours, the timezone and the
slot length. Visitors will book slots from these hours in the next step.

## The data

One row in `public.availability` (`id = 1`) holds everything:

| Column | Meaning |
| --- | --- |
| `hours` | `{ "1": { "start": "09:00", "end": "17:00" } }`, weekday keys 0 = Sunday |
| `days_off` | Date array of days you marked off |
| `timezone` | The zone your hours are written in |
| `slot_minutes` | Length of one bookable slot (10-240, default 30) |

The migration seeds Monday to Friday, 09:00-17:00. An empty `hours` object
means every day is off - it is not "never saved".

RLS is on with **no policies**: the browser keys can neither read nor write the
row; the dashboard's server actions use the secret key. When the public booking
page needs the hours, add a narrow policy or a SECURITY DEFINER function in a
new migration.

## Using it

1. `npm run dev`, open `/dashboard/calendar`.
2. Click a day in the grid to mark it off; click it again to open it.
3. In **Working hours**, set a start/end per weekday (or Off / Add hours), pick
   the timezone and the slot length, then **Save hours**.

The grid counts days in UTC (`YYYY-MM-DD`), like the rest of the dashboard, so
it looks the same everywhere.

## Setup

Apply `supabase/migrations/20261223150000_availability.sql` (Supabase CLI
`supabase db push`, or paste it into the SQL editor). The same environment
variables as the projects dashboard are enough (`docs/dashboard-projects.md`).

## Troubleshooting

- **"The availability table is missing"**: apply the migration above.
- **A saved week comes back empty**: an invalid range (end before start, or a
  bad time) is dropped on read; set it again with a valid range.
- **The month grid shows no working days**: check the weekday rows - a day with
  no hours is a day off, and `days_off` always wins.
