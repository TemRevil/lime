<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project notes (portfolio)

- **One layout test, three places.** The stepped desktop layout is the media query `(pointer: fine) and (min-width: 1024px)`. It appears in `src/components/deck.module.css`, `src/components/dock.module.css` and as `STEPPED_QUERY` in `src/hooks/useSectionNavigator.ts`. Change them together or the first paint and the script disagree.
- **Inactive sections are hidden with `opacity: 0` plus `inert`, never `visibility: hidden`.** The water snapshots every section with html-to-image, which copies computed styles; a hidden ancestor makes every descendant clone render blank. `e2e/water.spec.ts` ("carry the sections' text") guards this.
- **Entrance blur uses the Web Animations API with `fill: "backwards"` only**, so a cancelled or never-run animation leaves content visible. Never hide content in CSS waiting for a script.
- **In stepped mode the navigator owns the section index.** `setActive` is ignored there on purpose (a stale scroll observer once reset the hash on load).
- **The water is one drop with a fixed set of rings, computed analytically, not simulated.** `RENDER` in `src/water/shaders.ts` places a leading crest and `RINGS` weaker ones behind it by distance from the drop and from its mirror images across the frame (the bounce; `BOUNCE_FAR`, `BOUNCE_SIDE` in `src/water/sim.ts`); do not bring back a wave-equation heightfield (its ripples were uncontrolled and bounced off the edges). Timing depends on elapsed time, not frame rate.
- **The portrait stub and the GitHub "Sample data" tag must stay visibly marked** until real content replaces them. (The per-section "Sample content" pills, taglines, counter, About intro text and project cards were removed by the owner on 2026-12-06; the data layer still carries `sample` flags.)
- **The loader owns the first seconds.** `Deck` boots through `loading` (loader up, site locked and `inert`) -> `dropping` (water on the canvas, loader gone) -> `done`, exposed as `data-boot` on the deck. Tests wait for `data-boot="done"`. The word is Finger Paint outlines baked into `components/loader/glyphs.ts` (SIL OFL 1.1); the drop's first frame is drawn from those same paths (`loader/snapshot.ts`), so it matches the DOM loader. A drop already running must not be cancelled by its own state change (`bootPhase` ref).
- **Nothing heavy runs while the water draws.** The snapshot warm-up (html-to-image, seconds of main thread) waits for `waterBusy`, `data-boot="done"` and finished animations; a missing snapshot is taken before the water starts, never during it. Entrances are never "hide, then animate": desktop swaps the section and starts the blur-in in one `flushSync` frame; the touch layout ties it to scroll position with a CSS `view()` timeline (`@keyframes rise`). Tests: "without water, the leaving section..." and the phone "never fully shown" test.
- **The dock glow is a canvas, shaped by `lib/glow.ts`.** `glowAlpha(x, d, w, cx)` is the whole look (a band on the bottom edge, thinning to zero at its ends, plus a rise under the selected icon); `springStep` glides the rise between icons with no fade. `DockGlow.tsx` paints it pixel by pixel, only while it is moving. Change the shape in `glow.ts` and its test, not with CSS gradients.
- **A step in flight can be cut short, and the same wave is pulled back.** While the water draws, `useSectionNavigator` stays interruptible (`setInterruptible`): the step gate lets only a deliberate flick against the step's direction through (never more of the same direction, however the events are spaced). The Deck then steers the running wave (`water.setDirection(-1)`, progress stepped by `water/progress.ts`) back to the edge it came from instead of starting another; steering it on again works too. The run that began the step finishes the job and swaps in whichever section the newest transition names. The blur crossfade (no WebGL) is not interruptible.
- **Nothing is typed before the loader.** The `Suspense` fallback in `app/page.tsx` is `null`: until the content streams in, the page shows only the `--bg` colour, then the drawn loader. A plain "Loading" paragraph there flashes in the fallback font. `e2e/pages.spec.ts` guards it. `/dashboard` is a blank page on `--bg`, not linked from the site.
- **The dashboard aside is liquid by an SVG goo filter on its own layer.** `components/dashboard/Aside.tsx`: a floating rounded white panel (a drop-shadow after the filter lifts it off the cream) plus a hidden drop, both inside `.goo` (`filter: url(#dashboard-goo)`: blur, then alpha contrast `20 -7`, blended over the source; the recipe is the "gooey" one from skiper-ui #63/#64). The nav (Sections, Projects, Tags, Calendar, Settings, Log out at the bottom) and the fold button (panel to a 72px icon rail and back) live in `.content`, a sibling that is never filtered; the drop's offset is kept relative to its resting place so a width change carries it along. The drop's place comes from `lib/drop.ts` (pure, tested), eased by `springStep`; the loop runs only while the drop is moving, and not at all under reduced motion or for touch. `.goo` is wider than the panel (`--bleed`) so the blur and the drop are not clipped.
