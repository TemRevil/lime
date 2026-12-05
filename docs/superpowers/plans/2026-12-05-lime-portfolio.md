# Lime Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (the owner said "start building"; execution is native, in one session). Steps use checkbox syntax.

**Goal:** Build the vision prototype of the portfolio: five full-screen sections, water-ripple transitions on desktop, natural scrolling with blur fades on touch, content from local Supabase, owner fills real data later.

**Architecture:** Next.js App Router page renders a fixed stage plus five section blocks. A navigator hook owns the section index (wheel, keys, hash, dots on desktop; scroll position on touch). On desktop a WebGL2 heightfield water canvas bends snapshots of the outgoing and incoming sections during a ~1.2 s transition, then hides so the live DOM shows.

**Tech Stack:** Next.js 16.5, React 19.3, TypeScript, Inter Tight (next/font), Supabase local (CLI + Docker, jsonb), html-to-image, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-05-lime-portfolio-design.md`

## Global Constraints

- Palette 60/30/10: `#ebeee0` background, `#0c0a09` text, `#CDFF41` accent only.
- Font: Inter Tight for title and body (replaces Brier and Zilla Slab; the owner chose the mockup's type). No Arabic version.
- Sections in order: who am I, stack, projects, testimonials, GitHub graph. Each fits one screen.
- Waves: drop at bottom-left when stepping down, top-center when stepping up. Transition about 1.2 s; input locked during it with a hard timeout that always unlocks.
- Stepped scroll only where `(pointer: fine)` and width >= 1024 px; elsewhere normal scroll and blur fades, no water.
- Component entrances use blur + transform with Web Animations API so a failed animation leaves content visible; never gate visibility on opacity from zero in CSS.
- Reduced motion or no WebGL2 float targets: blur crossfade only.
- Placeholder content and the portrait stub must be visibly marked in the interface.
- No em-dashes in text the app shows. No personal details about the owner in repo files.
- Read `node_modules/next/dist/docs/` before writing Next code.

## Review Focus

- Wheel burst (trackpad inertia) while a transition runs: exactly one step, never skipping two sections, input always unlocks.
- Stepping at the first section upward and the last section downward: nothing happens, no water.
- Resize or font load between snapshot and transition: stale snapshot is rebuilt or the step falls back to the blur crossfade.
- Supabase down or empty: a clear error state, not a blank page; GitHub fetch failure: unavailable state with retry.
- Hash on load (`#projects`) opens that section with no transition; Back/Forward follow the hash.

---

### Task 1: Scaffold, tokens, fonts

**Files:** Create the Next app at the repo root (`src/app`, `package.json`, `tsconfig.json`), `src/app/globals.css`, `.gitignore`, `README.md`, `AGENTS.md`.

**Interfaces:** Produces CSS variables `--bg`, `--ink`, `--accent`, `--font` and the class `stage`.

- [ ] `git init`; scaffold with create-next-app (TypeScript, App Router, `src/`, no Tailwind, ESLint, npm).
- [ ] Add Inter Tight through `next/font/google` in `src/app/layout.tsx`; set tokens in `globals.css`.
- [ ] Add Vitest and Playwright (`npm run test`, `npm run e2e`) and a smoke test that the home page renders a heading.
- [ ] Run `npm run build`, `npm run lint`, `npm run test`; expect all pass. Commit.

### Task 2: Supabase local and content loader

**Files:** Create `supabase/` (via `supabase init`), `supabase/migrations/*_entries.sql`, `supabase/seed.sql`, `src/lib/content.ts`, `src/lib/content.test.ts`, `.env.example`.

**Interfaces:**
- Produces `type Entry = { kind: 'about'|'stack'|'project'|'testimonial'; position: number; data: Record<string, unknown>; sample: boolean }` and `getContent(): Promise<Content>` where `Content = { about; stack: string[]; projects; testimonials }`, throwing `ContentError` on failure.

- [ ] Failing test: `getContent` groups rows by kind, orders by `position`, throws `ContentError` when the client returns an error or no `about` row.
- [ ] Table `entries(id, kind, position, data jsonb, sample boolean default true)`; seed sample rows (all `sample = true`).
- [ ] Implement with `@supabase/supabase-js` using the public anon key and a read-only RLS policy.
- [ ] `supabase start` (background; large image download), apply migration and seed. Test passes; commit.

### Task 3: Stage layout and section content with blur entrances

**Files:** Create `src/components/Stage.tsx`, `Section.tsx`, `sections/{About,Stack,Projects,Testimonials,GithubGraph}.tsx`, `src/lib/blur.ts`, `src/app/page.tsx`, styles in `src/app/*.module.css`.

**Interfaces:**
- Produces `blurIn(el: HTMLElement): Animation`, `blurOut(el: HTMLElement): Animation` (WAAPI: blur 14px and translateY 18px to rest; no fill so cancel leaves content visible) and `<Section id active>` that runs them on its `[data-reveal]` children with a stagger.
- Produces `Stage` showing logo top-left, nav top-right, the portrait on the right (stub with visible "Portrait placeholder" label until an image exists at `public/portrait.webp`), and the title and intro bottom-left following the active section.

- [ ] Failing test (Vitest + jsdom): `blurIn` returns an Animation whose keyframes start with `filter: blur(14px)` and end at `blur(0px)`; cancelling it leaves computed style visible.
- [ ] Build Stage and the five sections from `getContent()`; sample entries show a small "Sample content" tag.
- [ ] Screenshot at 1280 and 390 px and read them; commit.

### Task 4: Navigator (state and input)

**Files:** Create `src/lib/navigator.ts`, `src/lib/navigator.test.ts`, `src/hooks/useSectionNavigator.ts`.

**Interfaces:**
- Produces `createStepGate(opts: { threshold: number; lockMs: number; timeoutMs: number; now: () => number }): { push(deltaY: number): -1 | 0 | 1; unlock(): void }` and `useSectionNavigator(count: number): { index: number; direction: 1 | -1; goTo(i: number): void; stepped: boolean; transitioning: boolean; endTransition(): void }`.

- [ ] Failing tests for the gate: a burst of 20 wheel events yields exactly one step; events during the lock yield 0; a missing `unlock` still frees input after `timeoutMs`; small deltas under `threshold` yield 0.
- [ ] Index clamps at 0 and `count - 1` (no step, no transition at the ends).
- [ ] Hook: wheel, arrows, PageUp/PageDown, Home/End, Space, dot clicks, hash sync (open on load with no transition; Back/Forward follow).
- [ ] `stepped` is true only for `(pointer: fine)` and min-width 1024 px, re-evaluated on change. Tests pass; commit.

### Task 5: Water engine

**Files:** Create `src/water/WaterCanvas.tsx`, `src/water/sim.ts`, `src/water/shaders.ts`, `src/water/capabilities.ts`.

**Interfaces:**
- Produces `detectWater(): boolean`, and `createWater(canvas): { run(from: HTMLCanvasElement, to: HTMLCanvasElement, origin: { x: number; y: number }, ms: number): Promise<void>; dispose(): void }` where origin is in 0..1 (bottom-left `{0.15, 1}`, top-center `{0.5, 0}`).

- [ ] Heightfield as in the reference: two-channel float texture (256 by 256), `drop` pass, `update` pass with damping, normals pass; render pass samples the snapshot at `uv + normal.xy * refraction`, adds a soft specular, crosses from `from` to `to` as the wavefront passes, refraction decaying to zero.
- [ ] Playwright test on a bare test page: after `run()` starts, a mid-run canvas read differs from both snapshots, and after `run()` resolves the canvas is hidden. Break the drop (strength 0) and watch the first assertion fail; restore.
- [ ] Contexts lost or float targets missing: `detectWater()` false. Commit.

### Task 6: Snapshots and transition wiring

**Files:** Create `src/water/snapshot.ts`, modify `src/components/Stage.tsx`, `src/app/page.tsx`.

**Interfaces:**
- Produces `snapshotSection(el: HTMLElement, size: { w: number; h: number }): Promise<HTMLCanvasElement>` (html-to-image after `document.fonts.ready`), and a cache keyed by index and viewport size invalidated on resize.

- [ ] Playwright test: the snapshot of a section matches a live screenshot within a small pixel-difference threshold; a deliberately wrong size fails the check.
- [ ] Wire: on a step, if `detectWater()` and snapshots exist run water (origin by direction), else the blur crossfade; always call `endTransition` in `finally`. Reduced motion uses the crossfade.
- [ ] Idle-time warm-up of snapshots after load. Commit.

### Task 7: Touch mode

**Files:** Modify `src/hooks/useSectionNavigator.ts`, `src/components/Section.tsx`.

- [ ] When not `stepped`, sections stack and scroll normally; an IntersectionObserver sets the active section and drives `blurIn` and `blurOut`; no water canvas mounted.
- [ ] Playwright at 390 by 844: no scroll lock, every section reachable by scrolling, no horizontal overflow. Commit.

### Task 8: GitHub graph

**Files:** Create `src/app/api/github/route.ts`, `src/components/sections/GithubGraph.tsx` data wiring, `.env.example` entries.

**Interfaces:** Produces `GET /api/github` returning `{ weeks: { days: { date: string; count: number }[] }[]; sample: boolean }` or `{ error: string }` with status 502.

- [ ] Failing test: a GraphQL error returns 502 with an error body; success returns 53 weeks max.
- [ ] Without `GITHUB_TOKEN` in development return a sample grid with `sample: true` (shown with a "Sample data" tag); without it in production return the error.
- [ ] Cache for one day. UI shows loading, error with a Retry button, and the grid. Commit.

### Task 9: Verification

- [ ] `npm run lint`, `tsc --noEmit`, `npm run test`, `npm run e2e`; report real numbers.
- [ ] Screenshots at 1280 and 390 px of all five sections and a mid-transition frame; read each for gaps, overlap and alignment. Say "implemented" or "verified" accordingly.
- [ ] Update the vault notes (Facts, History, Pending, Commit Index) and stop every server and container started.
