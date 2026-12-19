# Dashboard projects — setup guide

Step 1 (this build): `projects` table + RLS, Supabase-Auth-gated server actions,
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
| `ADMIN_EMAILS` | optional override; comma-separated owner inboxes (defaults in code to `mohandamged70m@gmail.com` + `mohandamged70m@icloud.com`) |

> Note: Supabase’s new secret key (`sb_secret_…`) works as the service-role key.
> The legacy `service_role` JWT also works.

## 2. Supabase Auth (magic link)

The dashboard uses **Supabase Auth email magic links** — no password, no extra
vendor. Only the allowlisted emails (`ADMIN_EMAILS`, defaulting to the owner
Gmail + spare iCloud inbox) pass:

- `src/proxy.ts` sends signed-out `/dashboard` visitors to `/sign-in`, and
  signed-in non-owners to the 403 screen.
- `/auth/callback` exchanges the link code for a session and immediately signs
  out any non-allowlisted email.
- Every server action re-checks session + allowlist server-side (`requireAdmin`).

One-time Supabase dashboard setup (Authentication → Providers → Email):
enable **Email**, keep magic-link sign-in on (password sign-in can stay off),
and under **URL Configuration** add the redirect allowlist:

- `http://localhost:3000/auth/callback` (local dev)
- `https://<your-domain>/auth/callback` (production)
- Also set **Site URL** to your production domain.

Tip: Authentication → Settings → “Allow new users to sign up” can be turned
off once both owner inboxes have signed in once; the allowlist check protects
the dashboard either way.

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
2. Enter `mohandamged70m@gmail.com` (or the iCloud spare), click the magic link
   in your inbox. You land on `/dashboard/projects`.
3. **New project**: title/tagline/category + one tech tag saves a draft in under
   a minute; Publish additionally requires a cover image.
4. Images are resized to ≤1600px and compressed (WebP) in the browser before
   upload. Gallery images can be drag-reordered; list rows reorder via “⠿”.

Local note: with `npx supabase start`, magic-link emails are printed in the
local Studio/mailpit (usually http://127.0.0.1:54324) instead of being sent.

## Not in step 1

- Public card/modal wiring on `/` (step 2).
- Markdown rendering of `description` (the modal in step 2 renders it; no HTML
  is stored or rendered in the dashboard to keep the XSS surface at zero).
