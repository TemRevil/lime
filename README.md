# Portfolio

A one-page portfolio: five full-screen sections (about, stack, projects, clients, commit graph), a portrait on the right and the title bottom-left. On desktop one scroll gesture moves one section through a water ripple that bends the text; on touch screens the page scrolls normally.

Built by Tem Revil, with Claude as coding assistant.

## Run it

```bash
npm install
npx supabase start          # local database (Docker)
cp .env.example .env.local  # then fill the anon key from `npx supabase status`
npm run dev
```

- Content (about, stack, projects, testimonials) lives in the `entries` table (`supabase/migrations`, sample rows in `supabase/seed.sql`). Rows with `sample = true` show a "Sample content" tag; set it to `false` when the real text goes in.
- Portrait: put a transparent or page-coloured image at `public/portrait.webp`. Until then a visible placeholder is shown.
- Commit graph: set `GITHUB_USERNAME` and `GITHUB_TOKEN` (server side). Without them development shows clearly marked sample data and production shows an error with a Retry button.

## Checks

```bash
npm run lint && npm run typecheck && npm run test   # unit tests
npm run e2e                                          # builds, starts on :3100, drives Chromium
```

Design: `docs/superpowers/specs/2026-12-05-lime-portfolio-design.md`.
