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

- **One layout test, two places.** The stepped desktop layout is the media query `(pointer: fine) and (min-width: 1024px)`. It appears in `src/components/deck.module.css` and as `STEPPED_QUERY` in `src/hooks/useSectionNavigator.ts`. Change both together or the first paint and the script disagree.
- **Inactive sections are hidden with `opacity: 0` plus `inert`, never `visibility: hidden`.** The water snapshots every section with html-to-image, which copies computed styles; a hidden ancestor makes every descendant clone render blank. `e2e/water.spec.ts` ("carry the sections' text") guards this.
- **Entrance blur uses the Web Animations API with `fill: "backwards"` only**, so a cancelled or never-run animation leaves content visible. Never hide content in CSS waiting for a script.
- **In stepped mode the navigator owns the section index.** `setActive` is ignored there on purpose (a stale scroll observer once reset the hash on load).
- **Water timing depends on progress, not frame rate** (`STEPS_PER_MS` in `src/water/sim.ts`), so the wave front looks the same on slow and fast machines.
- **Sample content and the portrait stub must stay visibly marked** until real content replaces them.
