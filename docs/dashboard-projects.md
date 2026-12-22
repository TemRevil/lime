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
| `DASHBOARD_EMAIL` | the one owner email allowed to sign in (with Google) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google Cloud console → APIs & Services → Credentials → OAuth client |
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

## 2. Owner sign-in (Google only, Better Auth)

Sign-in is handled by [Better Auth](https://www.better-auth.com) (`src/lib/auth.ts`) with
Google as the only provider, and exactly one account is allowed:

- **Google console setup** (one OAuth client): Google Cloud console → APIs & Services →
  OAuth consent screen (External, add `DASHBOARD_EMAIL` as a test user while the app is in
  testing), then Credentials → Create credentials → OAuth client ID → Web application.
  Add `{BETTER_AUTH_URL}/api/auth/callback/google` as an authorized redirect URI
  (`http://localhost:3000/api/auth/callback/google` locally, the deployed URL in
  production). Copy the client ID and secret into `GOOGLE_CLIENT_ID` /
  `GOOGLE_CLIENT_SECRET`.
- Only `DASHBOARD_EMAIL` can ever sign in: the first Google sign-in creates the owner
  account implicitly, and the `user.create` hook refuses any other email. Even a stolen
  session for another email is refused on every page (`lib/dashboard/admin.ts` → `isAdmin`)
  and in every server action (`requireAdmin`).
- No password is stored anywhere: Google is the identity provider. The session lives in an
  httpOnly cookie for 30 days.
- Locked out or want to reset? Delete the owner's rows
  (`delete from "user" where email = '<DASHBOARD_EMAIL>';` cascades to `account` and
  `session` in the Supabase SQL editor) and sign in with Google again.
- `src/proxy.ts` sends visitors without a session cookie to `/sign-in` (an optimistic
  check only). Every page then validates the session and the owner email against the
  database, and every server action re-validates it.
- Log out from the dashboard aside.
- Rotating `BETTER_AUTH_SECRET` invalidates all sessions. The Google client secret and the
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
  (`DATABASE_URL`) can read them, so OAuth tokens and sessions never reach
  the Data API.
- The public Storage bucket `project-images` (public read; uploads from the
  server only).
- Copies of the old sample `entries` projects as **unpublished drafts** (slugs
  generated from titles), so nothing is lost. Publish them from the dashboard to
  show them on `/`.

## 4. Use it

1. `npm run dev`, open `/dashboard` → redirected to `/sign-in`.
2. Click **Continue with Google** and use the `DASHBOARD_EMAIL` account. The first
   sign-in creates the owner account; you land on `/dashboard/projects` immediately.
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

- "Google sign-in failed": `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` may be missing or wrong.
- Google shows `redirect_uri_mismatch`: add `{BETTER_AUTH_URL}/api/auth/callback/google`
  to the OAuth client's authorized redirect URIs in the Google Cloud console.
- Signed in with the wrong Google account? Only `DASHBOARD_EMAIL` is accepted; the
  account is never created and you are sent back with an error. Use the owner account.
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
