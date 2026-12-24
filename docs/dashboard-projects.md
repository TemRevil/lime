# Dashboard projects — setup guide

The `projects` tab of the dashboard drives the Projects section of the English homepage (`/`):
published rows appear in the Projects index in the dashboard's sort order, and clicking a
project opens its own page at `/projects/<slug>` (cover, gallery, phone screens, links, markdown description,
case study and result). Drafts never reach the public page. The Arabic project page
(`/ar/projects/<slug>`) reads the same published row's `*_ar` fields (English text is the
fallback when an Arabic field is blank), so publishing a project creates its Arabic page
with no code change; the `/ar` homepage cards still come from the hand-written copy in
`src/lib/i18n.ts`, with `AR_CONTENT` as a fallback for slugs that exist only there.

## 1. Environment variables

Copy `.env.example` values into `.env.local` locally and into Vercel
(Project → Settings → Environment Variables) for production:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same page |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API keys → secret key (legacy: `service_role`) |

The dashboard's server actions use the secret key for writes and image uploads; it
bypasses RLS and must stay server-side. The public homepage reads with the publishable
key alone, so RLS (`published = true`) is what keeps drafts private there.

Only the two `NEXT_PUBLIC_` values may reach the browser: never prefix
`SUPABASE_SECRET_KEY` with `NEXT_PUBLIC_`, and never import
`src/lib/supabase/dashboard.ts` from client code. `.env.local` is gitignored.

## 2. Access (no sign-in)

`/dashboard` has no sign-in: whoever can reach the URL can open it. Writes still only
happen server-side with the secret key. Keep the dashboard URL private, or protect the
deployment at the host level (for example Vercel deployment protection), if visitors
should not reach it.

## 3. Database

Apply the migrations in order (Supabase CLI `supabase db push`, or paste each
SQL file into the SQL editor). Together they create:

- `public.projects` with RLS: public may `SELECT` only `published = true`, and
  the browser keys cannot insert, update or delete. The dashboard writes with
  the server-only secret key, which bypasses RLS.
- The public Storage bucket `project-images` (public read; uploads from the
  server only).
- `public.project_views`, the private per-day view counter (`20261223000000_project_views.sql`).
  RLS is on with no policy for the public keys, so only the dashboard's secret key reads it;
  `record_project_view(slug)` is the one function the browser keys may run, and it counts only
  published projects.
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
   The **slug** is the project's URL (`/projects/<slug>`): editing it changes the address,
   and the old one stops working. **Result** is the short "what changed" line shown near the
   end of the project page; it can be left empty.
5. Images are resized to ≤1600px and compressed (WebP) in the browser before
   upload. Gallery images can be drag-reordered with a mouse or reordered with
   the arrow buttons on each card (keyboard/touch). The gallery holds up to 12
   images; extra files are skipped before upload. Phone screens are a separate
   list (up to 5): each screenshot takes an English and an Arabic caption, and the
   arrows on its card set its order in the project page's phone strip. One further
   phone screenshot can overlap the cover (the hero phone image, in the Media section).
   **Media library:** *Choose cover from library* / *Add gallery images from
   library* / *Add phone screenshots from library* list every image already in the
   `project-images` bucket, so an uploaded image can be reused instead of uploaded again.
6. The list opens as a **table** (search field; one row per project with its
   category icon, name and tagline, tech marks, total **views** and a ⋮ action
   menu holding View, Edit, Duplicate, View Code, Visit Live and Remove - the
   code and live entries only when the project has those links) or as **cards**
   (the visual grid with covers); the switch sits above the list and both views
   reorder by dragging ⠿ (the table also has ↑/↓ buttons).
   Views count opens of a project's page, once per tab session, and are never
   shown on the public site.
7. The chips under the search filter the list: All, Published, Drafts (the
   counts update as you edit). The badge beside a row's tagline is the publish
   toggle - click it to publish or unpublish without opening the form.
8. Tick the boxes on the left of the table (or the header box for everything
   shown) to get the bulk bar: Publish selected, Unpublish selected, Delete
   selected (which asks once more) and Clear.
9. Duplicate in the ⋮ menu copies a project into a new unpublished draft with
   a unique slug and a "(copy)" title, ready to edit.

The old `/dashboard/projects/new` and `/dashboard/projects/<id>/edit` URLs now redirect
to the list; adding and editing happen only in the dialog.

## 5. Troubleshooting

### Media uploads

If the Media section reports `new row violates row-level security policy`:

- `SUPABASE_SECRET_KEY` is probably the publishable key: use the secret
  (service role) key from Supabase → Project Settings → API keys.
- Confirm the public `project-images` storage bucket exists
  (`20261219000000_projects.sql` creates it with public read access).
- If the database still carries the old owner-header policies, apply
  `supabase/migrations/20261222000000_projects_drop_owner_header.sql` (SQL
  editor or `supabase db push`). It drops the `x-owner-secret` function and
  policies; the secret key works with or without them.
- Restart `npm run dev` after changing `.env.local`.

## 6. How the homepage reads projects

- `src/app/page.tsx` loads `entries` (about, stack) and
  `getPublishedProjects()` (`src/lib/projects/public.ts`) per request, so edits
  appear on the next reload without a rebuild. Dashboard actions also call
  `revalidatePath("/")`.
- `toProjectCard()` (`src/lib/projects/portfolio.ts`) maps a row to the card and
  modal model. If nothing is published yet, the Projects slide shows a calm
  empty state instead of a blank stack.
- Each card is a real link to the project's page (`/projects/<slug>`). The
  English route (`src/app/projects/[slug]/page.tsx`) reads one published row
  with its neighbours and renders the shared `ProjectPage` component; the
  Arabic one (`src/app/ar/projects/[slug]/page.tsx`) renders the same component
  from the row's Arabic fields (falling back to the hand-written copy for slugs
  that only exist there). Neighbours wrap around the published list, so the last
  project's next card links back to the first. An unknown slug shows the site's
  404 page. Apply `20261225000000_projects_hero_summary_arabic.sql` for the hero
  summary, hero phone image and `*_ar` columns; until then the public reads retry
  with the older column list and those fields simply read as empty.
- `description` is rendered with a small built-in markdown renderer
  (`src/lib/projects/markdown.tsx`) that returns React nodes — headings,
  paragraphs, line breaks, lists, blockquotes, code, rules, emphasis and
  http(s)/mailto links. Raw HTML shows as literal text and `javascript:`/`data:`
  links never become anchors, so the XSS surface stays at zero with no markdown
  dependency. `problem`, `solution`, `features` and `learnings` are plain text
  (line breaks preserved).

## 7. View counts

`/projects/<slug>` counts one view per tab session: after the page mounts,
`ViewPing` (`src/components/projects/ViewPing.tsx`) posts the slug to
`/api/views`, which calls `record_project_view(slug)`. The function increments
`project_views` (one row per project per day) only for a published project, so
the dashboard can show totals now and trends later.

The counts are dashboard-only. `project_views` has RLS on and no policies, so
the publishable key can neither read nor write it; only the dashboard's secret
key reads the totals (`getProjectViewTotals` in `src/lib/projects/queries.ts`).
Never add a `view_count` column to `projects`: the public read grant is
table-wide, so every column of a published row is readable with the publishable
key. If the dashboard reports a missing `project_views` relation, apply
`20261223000000_project_views.sql`.
