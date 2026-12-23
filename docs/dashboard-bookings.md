# Dashboard bookings

Visitors ask for a time on `/book`, and you accept or drop it from the
dashboard's calendar. The slots they can pick come from the working hours set in
`/dashboard/calendar` (`docs/dashboard-calendar.md`).

## The flow

1. `/book` lists the free slots of the next two weeks: working days, no day
   offs, nothing past, nothing overlapping a booking that is not cancelled.
2. The visitor picks a slot and leaves a name, an email and an optional note.
3. `requestBooking` (`src/app/book/actions.ts`) re-checks everything - the form
   is validated, the slot must still be in the freshly computed free list, and
   one email may have at most 3 requests waiting per day - then inserts it as
   `pending`.
4. `/dashboard/calendar` lists the bookings under the month grid (**Confirm** or
   **Cancel**), and a booked day carries a dot.
5. A confirmed booking keeps holding its slot; a cancelled one frees it on
   `/book` again.

## The data

`public.bookings` (`20261223160000_bookings.sql`): `name`, `email`, `note`,
`starts_at`, `ends_at`, `status` (`pending` / `confirmed` / `cancelled`),
`created_at`. RLS is on with **no policies**: the browser keys can never read
it, and emails never reach the public site. The public page and its action run
on the server with the secret key; only `freeSlots` output is ever rendered.

A unique index on `starts_at` (where the status is not cancelled) stops two
requests from grabbing the same start.

## Spam

- A hidden `website` field (honeypot) is refused if filled.
- Text is capped, the email must look like one, and the slot must be free.
- At most 3 waiting requests per email per day.
- There is no IP-based rate limit because the IP is never read.

## Setup

Apply, in order:

1. `20261223150000_availability.sql`
2. `20261223160000_bookings.sql`

## What is not here yet

- No email is sent: confirm the booking yourself (the email is a `mailto:` link
  in the dashboard). An email provider would be a later step.
- No link to `/book` on the portfolio itself yet - share the URL directly.
- Slots are shown in your saved timezone; the visitor's own zone is not
  converted for them.

## Troubleshooting

- **"No free times in the next two weeks"**: check the working hours and the
  days off; a whole week of days off means no slots.
- **"That time is no longer free"**: someone booked it in between, or the slot
  was forged - reload `/book`.
- **"The bookings table is missing"** in the dashboard: apply the migration.
