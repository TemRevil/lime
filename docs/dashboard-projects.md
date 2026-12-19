# Dashboard projects — setup guide

Step 1 (this build): `projects` table + RLS, owner-password-gated server actions,
and the `/dashboard/projects` list/form (create/edit/delete/reorder, live card
preview, client-side image compression → Supabase Storage).

Step 2 (next): the public English homepage reads published `projects` (the slide
card becomes clickable and opens the details modal). `/ar` keeps using the static
Arabic copy in `src/lib/i18n.ts` and never reads this table.

## 1. Environment variables

Copy `.env.example` values into `.env.local` locally and into Vercel
(Project → Settings → Environment Variables) for production:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same page |
| `SUPABASE_SERVICE_ROLE_KEY` | same page, “service_role” secret (server only, never `NEXT_PUBLIC_`) |
| `DASHBOARD_PASSWORD` | one long random owner password (20+ chars) for `/sign-in`; also signs the session cookie |

> Note: Supabase’s new secret key (`sb_secret_…`) works as the service-role key.
> The legacy `service_role` JWT also works.

## 2. Owner sign-in (single password)

No auth vendor, no email round-trip: `/sign-in` is one native form checked
against `DASHBOARD_PASSWORD` (server-only env). On success it sets an
`httpOnly` signed session cookie (`src/lib/dashboard/session.ts`, HMAC-SHA256,
30 days). Verification in the proxy and in every server action is local crypto
only — sign-in is instant and costs nothing.

- `src/proxy.ts` sends visitors without a valid cookie to `/sign-in`.
- Every server action re-verifies the same cookie (`requireAdmin`).
- Wrong passwords get a 400ms delay; the real defense is password length —
  use 20+ random characters. Rotating `DASHBOARD_PASSWORD` invalidates all
  sessions (the password is also the signing secret).
- Log out from the dashboard aside; it clears the cookie.

No Supabase Auth setup is needed anymore (no redirect-URL allowlist, no email
templates). Supabase is still the database/storage, reached with the
service-role key from server actions only.

## 3. Database

Apply the migration (Supabase CLI `supabase db push`, or paste
`supabase/migrations/20261219000000_projects.sql` into the SQL editor). It creates:

- `public.projects` with RLS: public may `SELECT` only `published = true`; there
  are **no** anon/authenticated write policies — writes use the service-role key
  from server actions after the Supabase Auth owner check.
- The public Storage bucket `project-images` (public read; uploads from the
  server only).
- Copies of the old sample `entries` projects as **unpublished drafts** (slugs
  generated from titles), so nothing is lost.

## 4. Use it

1. `npm run dev`, open `/dashboard` → redirected to `/sign-in`.
2. Type `DASHBOARD_PASSWORD`. You land on `/dashboard/projects` immediately.
3. **New project**: title/tagline/category + one tech tag saves a draft in under
   a minute; Publish additionally requires a cover image.
4. Images are resized to ≤1600px and compressed (WebP) in the browser before
   upload. Gallery images can be drag-reordered; list rows reorder via “⠿”.


## Not in step 1

- Public card/modal wiring on `/` (step 2).
- Markdown rendering of `description` (the modal in step 2 renders it; no HTML
  is stored or rendered in the dashboard to keep the XSS surface at zero).
