# Dashboard projects — setup guide

The `projects` tab of the dashboard drives the Projects section of the English homepage (`/`):
published rows appear as cards in the dashboard's sort order, and clicking a card opens its
details modal (cover, gallery, links, markdown description and case study). Drafts never reach
the public page. `/ar` keeps its hand-written Arabic copy in `src/lib/i18n.ts` and never reads
the `projects` table.

## 1. Environment variables

Copy `.env.example` values into `.env.local` locally and into Vercel
(Project → Settings → Environment Variables) for production:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same page |
| `DASHBOARD_EMAIL` | the one owner email allowed to sign in |
| `BETTER_AUTH_SECRET` | 32+ random characters (`npx auth secret` or `openssl rand -base64 32`); signs the session cookies |
| `BETTER_AUTH_URL` | the site's URL (`http://localhost:3000` locally, the deployed URL in production) |
| `DATABASE_URL` | Supabase → Project Settings → Database → connection string (server only; prefer the Supavisor pooler URI in production) |
| `DASHBOARD_OWNER_SECRET` | one long random secret, sent server-side as the `x-owner-secret` header RLS checks |

No service-role/secret key is used anywhere — only the existing publishable key
from the table above. The public homepage reads with the publishable key alone, so RLS
(`published = true`) is what keeps drafts private there; the owner header is only sent by
dashboard server actions.

Keep every value except the two `NEXT_PUBLIC_` ones server-only: `.env.local` is gitignored,
and none of them should be committed or exposed to the browser.

## 2. Owner sign-in (one email, one password, Better Auth)

Sign-in is handled by [Better Auth](https://www.better-auth.com) (`src/lib/auth.ts`) with
email + password, and exactly one account is allowed:

- Only `DASHBOARD_EMAIL` can ever sign in: sign-up is disabled in the app, and the
  `user.create` hook refuses any other email.
- The password is hashed with scrypt and stored in the `account` table (never in env or
  source). The session lives in an httpOnly cookie for 30 days.
- Create the account once after the migration is applied:
  `npm run auth:setup` reads `.env.local`, asks for the password (hidden) and stores the hash.
  Without a terminal, set `DASHBOARD_SETUP_PASSWORD` for that one run.
  Forgot it? Delete the owner's rows (`delete from "user" where email = '<DASHBOARD_EMAIL>';`
  cascades to `account` and `session` in the Supabase SQL editor) and run the script again.
- `src/proxy.ts` sends visitors without a session cookie to `/sign-in` (an optimistic
  check only). Every page then validates the session and the owner email against the
  database (`lib/dashboard/admin.ts` → `isAdmin`), and every server action re-validates
  it (`requireAdmin`).
- Log out from the dashboard aside.
- Rotating `BETTER_AUTH_SECRET` invalidates all sessions. The sign-in password and the
  RLS owner secret (`DASHBOARD_OWNER_SECRET`) are independent, so changing one never
  touches the other.

Supabase is still the database/storage, reached from server actions with the publishable
key + `x-owner-secret` header; RLS (`20261220000000_projects_owner_header_rls.sql`)
compares the header's SHA-256 hash, so the public anon key alone cannot write. Rotating
`DASHBOARD_OWNER_SECRET` means updating that hash in a new migration (replace the hash in
`20261220000001_projects_owner_header_sync.sql` and apply it).

## 3. Database

Apply the migrations in order (Supabase CLI `supabase db push`, or paste each
SQL file into the SQL editor). Together they create:

- `public.projects` with RLS: public may `SELECT` only `published = true`;
  inserts/updates/deletes require the `x-owner-secret` header (the owner
  secret) — the publishable key alone is read-only for drafts.
- Better Auth's `user`, `session`, `account` and `verification` tables
  (`20261221000000_better_auth.sql`) with RLS enabled and no policies, and
  `anon`/`authenticated` revoked: only the server's direct Postgres connection
  (`DATABASE_URL`) can read them, so password hashes and sessions never reach
  the Data API.
- The public Storage bucket `project-images` (public read; uploads from the
  server only).
- Copies of the old sample `entries` projects as **unpublished drafts** (slugs
  generated from titles), so nothing is lost. Publish them from the dashboard to
  show them on `/`.

## 4. Use it

1. `npm run dev`, open `/dashboard` → redirected to `/sign-in`.
2. First time only: `npm run auth:setup`, then sign in with `DASHBOARD_EMAIL` and the
   password you chose. You land on `/dashboard/projects` immediately.
3. **New project**: title/tagline/category + one tech tag saves a draft in under
   a minute; Publish additionally requires a cover image.
4. Drag “⠿” in the list to reorder; the homepage shows published projects in that
   order. Uncheck **Published** to hide a project from `/` again.
5. Images are resized to ≤1600px and compressed (WebP) in the browser before
   upload. Gallery images can be drag-reordered with a mouse or reordered with
   the arrow buttons on each card (keyboard/touch). The gallery holds up to 12
   images; extra files are skipped before upload.

## 5. Troubleshooting

### Media uploads

If the Media section reports `new row violates row-level security policy`:

- The hosted database has not applied the latest owner-header migration, or
  `DASHBOARD_OWNER_SECRET` was changed without updating the hash. Apply
  `supabase/migrations/20261220000001_projects_owner_header_sync.sql` (SQL
  editor or `supabase db push`). It re-creates `public.is_dashboard_owner()` and
  every owner policy idempotently.
- Check the hash in that migration matches `sha256(DASHBOARD_OWNER_SECRET)`. The
  function reads the `x-owner-secret` request header that the dashboard's
  server actions send; the browser never sees that header.
- Confirm the public `project-images` storage bucket exists
  (`20261219000000_projects.sql` creates it with public read access).

### Sign-in

- "Wrong email or password": the owner account may not exist yet (`npm run auth:setup`),
  or the email is not exactly `DASHBOARD_EMAIL`.
- The sign-in page lists missing env vars: add them to `.env.local` and restart `npm run dev`.
- `DATABASE_URL` must point at the same Supabase project the migrations were applied to;
  if Better Auth reports missing tables, apply `20261221000000_better_auth.sql`.

## 6. How the homepage reads projects

- `src/app/page.tsx` loads `entries` (about, stack) and
  `getPublishedProjects()` (`src/lib/projects/public.ts`) per request, so edits
  appear on the next reload without a rebuild. Dashboard actions also call
  `revalidatePath("/")`.
- `toProjectCard()` (`src/lib/projects/portfolio.ts`) maps a row to the card and
  modal model. If nothing is published yet, the Projects slide shows a calm
  empty state instead of a blank stack.
- Each card is a button-sized overlay (`View project`); it opens a native
  `<dialog>` portaled to `<body>` (`components/sections/ProjectModal.tsx`).
  While it is open, the section navigator ignores wheel/keys, page scroll is
  locked, Escape or a backdrop click closes it, and focus returns to the card.
- `description` is rendered with a small built-in markdown renderer
  (`src/lib/projects/markdown.tsx`) that returns React nodes — headings,
  paragraphs, line breaks, lists, blockquotes, code, rules, emphasis and
  http(s)/mailto links. Raw HTML shows as literal text and `javascript:`/`data:`
  links never become anchors, so the XSS surface stays at zero with no markdown
  dependency. `problem`, `solution`, `features` and `learnings` are plain text
  (line breaks preserved).
