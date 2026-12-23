# Dashboard tags

`/dashboard/tags` manages the tags behind the stack: each one is a name, a hex
color and a mark. It is dashboard-only - nothing public reads the table yet.

## 1. Setup

The same environment variables as the projects dashboard (`docs/dashboard-projects.md`):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the server-only
`SUPABASE_SECRET_KEY`. Then apply `supabase/migrations/20261223120000_tags.sql`
(Supabase CLI `supabase db push`, or paste it into the SQL editor).

The migration creates `public.tags` and seeds it from the tech names the projects
already use, so the page opens with real tags instead of an empty grid.

## 2. Access rules

- RLS is on with **no policies**: the browser keys can neither read nor write tags.
  The dashboard's server actions hold the secret key, which bypasses RLS.
- Nothing on the public site reads the table. When something does (for example
  coloring the tech chips on a project page), add a `SELECT` policy in a new migration
  instead of loosening this one.
- Tag names are unique whatever their case: `React` and `react` cannot both exist.

## 3. Using it

1. `npm run dev`, open `/dashboard/tags` (or the Tags entry in the dashboard aside).
2. **New tag** opens a dialog over the grid: a name and a hex color (type it, use the
   color picker, or pick a suggested swatch). The preview shows the mark live.
3. A card's pencil edits it, the bin deletes it after a confirmation.
4. The search field matches names and colors; the **Tags / Contributors** switch
   mirrors the reference layout. Contributors is an empty state on purpose - the
   dashboard is edited solo, and there is no contributor data to show.

## 4. The marks

A tag's mark is never stored: `TagMark` asks `stackMark` (`src/lib/stackField.ts`)
for the stack section's logo when the name is a known technology (React, Next.js,
TypeScript, Supabase...), and shows the first two letters otherwise. Adding a logo
to `public/stack/` and `LOGOS` makes every tag of that name pick it up.

## 5. Troubleshooting

- **"The tags table is missing"**: apply `20261223120000_tags.sql`.
- **"That name is already used by another tag"**: names are unique ignoring case.
