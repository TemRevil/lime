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
| `DASHBOARD_OWNER_SECRET` | one long random secret, sent server-side as the `x-owner-secret` header RLS checks |

No service-role/secret key is used anywhere — only the existing publishable key
from the table above. The public homepage reads with the publishable key alone, so RLS
(`published = true`) is what keeps drafts private there; the owner header is only sent by
dashboard server actions.

Keep every value except the two `NEXT_PUBLIC_` ones server-only: `.env.local` is gitignored,
and none of them should be committed or exposed to the browser.

## 2. Access (no sign-in)

`/dashboard` has no sign-in: whoever can reach the URL can open it. Writes are still
guarded: the dashboard's server actions send the `x-owner-secret` header (from
`DASHBOARD_OWNER_SECRET`), and RLS (`20261220000000_projects_owner_header_rls.sql`)
compares its SHA-256 hash, so the public anon key alone cannot write. Keep the dashboard
URL private, or protect the deployment at the host level (for example Vercel deployment
protection), if visitors should not reach it.

Rotating `DASHBOARD_OWNER_SECRET` means updating that hash in a new migration (replace
the hash in `20261220000001_projects_owner_header_sync.sql` and apply it).

## 3. Database

Apply the migrations in order (Supabase CLI `supabase db push`, or paste each
SQL file into the SQL editor). Together they create:

- `public.projects` with RLS: public may `SELECT` only `published = true`;
  inserts/updates/deletes require the `x-owner-secret` header (the owner
  secret) — the publishable key alone is read-only for drafts.
- The public Storage bucket `project-images` (public read; uploads from the
  server only).
- Copies of the old sample `entries` projects as **unpublished drafts** (slugs
  generated from titles), so nothing is lost. Publish them from the dashboard to
  show them on `/`.

## 4. Use it

1. `npm run dev`, open `/dashboard/projects`.
2. **New project** (or a card's **Edit**) opens the form in a dialog over the list:
   title/tagline/category + one tech tag saves a draft in under a minute; Publish
   additionally requires a cover image. The meter at the top of the form tracks the
   required fields (title, slug, tagline, tech; the cover only for publishing), and the
   dialog morphs out of the card it came from and back into it when it closes.
3. **Delete** asks for confirmation in its own dialog before removing a project.
4. Drag “⠿” on a card to reorder (it also moves with the arrow keys when focused); the
   homepage shows published projects in that order. Uncheck **Published** to hide a
   project from `/` again.
5. Images are resized to ≤1600px and compressed (WebP) in the browser before
   upload. Gallery images can be drag-reordered with a mouse or reordered with
   the arrow buttons on each card (keyboard/touch). The gallery holds up to 12
   images; extra files are skipped before upload.

The old `/dashboard/projects/new` and `/dashboard/projects/<id>/edit` URLs now redirect
to the list; adding and editing happen only in the dialog.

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
