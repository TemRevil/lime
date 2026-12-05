# Lime portfolio - design

Date: 2026-12-05. Status: awaiting owner approval. Nothing is built.

## Intent and why

A single-page personal portfolio that feels like one calm, physical object: a large name set bottom-left, one portrait centered on the right, and water that carries the visitor from one section to the next. The visitor should leave remembering the motion and having seen who the owner is, their stack, their projects, what clients say and their real commit activity.

Reference: a mockup the owner supplied of an industrial designer's site (huge name bottom-left, one short paragraph beside it, one large image on the right, small nav top-right, logo top-left). Motion reference: the heightfield water simulation at madebyevan.com/webgl-water.

## Goals

- Five full-screen sections in this order: who I am, stack, projects, client testimonials, GitHub commit graph.
- Desktop (mouse or trackpad): one scroll gesture moves exactly one section, through a water transition.
- Water behaves like water: a drop lands, waves travel, the section content bends and refracts, then the water settles. The text really bends during the transition.
- Direction matters: scrolling down starts the drop at the bottom-left; scrolling up starts it at the top-center.
- Inside a section, components fade in with blur and fade out with blur (blur and transform only; never opacity from zero on a container that gates content).
- Phones and touch devices scroll normally, with no forced snapping and no water; components blur-fade as they enter and leave.
- Real data: testimonials and project entries come from the local Supabase database; the commit graph comes from the real GitHub contributions of the owner's account.

## Non-goals

- No frame-by-frame pose animation, no figure cut-out pipeline (an earlier direction, dropped).
- No admin UI in this version; content is edited in the database or seed files.
- No contact form, blog or CMS.
- No server-rendered fake data: nothing placeholder ships as if it were real.

## Anti-goals (a failure even if it technically works)

- Text that is only pixels in a canvas (not selectable, not readable by search or screen readers).
- A transition that blocks the visitor: wheel input must never get stuck, and every transition must be able to end (timeout and fallback).
- Jank on a mid-range laptop or a phone.
- A generic template look: stacked boxes, one fade-up repeated on everything.

## Constraints

- Stack: Next.js (App Router), React, TypeScript. Read the version-matched docs in `node_modules/next/dist/docs/` before writing Next code.
- Data: Supabase run locally (CLI and Docker). It is Postgres underneath; entries are stored document-style (jsonb) and read through the JS client. The owner chose this knowing it is SQL underneath.
- Palette, 60/30/10: `#ebeee0` background (60), `#0c0a09` text and dark surfaces (30), `#CDFF41` accent (10). The page background is `#ebeee0`, not the white of the reference mockup.
- Fonts: Brier for the big title and headings, Zilla Slab for body text. Brier is a display serif by Fatima Abbas, sold on Type Department; its license must be bought or confirmed before it ships. Zilla Slab is on Google Fonts and loaded through `next/font`.
- The portrait is generated with an image tool on a background that already matches `#ebeee0`, so no cut-out script is needed. One image only.
- Accessibility: reduced motion shows a blur crossfade with no water; every section is real DOM; keyboard navigation works; every transition has a failure path.

## Approaches considered

- **A. SVG displacement filter on the live DOM.** Simplest, text stays live. Heavy on large areas, differs between Chrome and Safari, stutters on phones. Rejected.
- **B. Snapshot each section, water in WebGL during the transition, live DOM at rest. Chosen by the owner.** Text really bends, stays live and selectable at rest, light enough for laptops. Cost: the snapshot must match the live page exactly.
- **C. Everything drawn in WebGL.** Perfect visuals; text becomes pixels and needs a hidden duplicate for accessibility and search. Rejected.

## Decisions (as the owner decided them)

- Approach B.
- Waves: bottom-left when scrolling down, top-center when scrolling up.
- The water bends the text as well as the image.
- Desktop: one gesture is one full section. Phones: normal scrolling, no forced snap.
- One image: a portrait of the owner, centered on the right.
- Layout copied from the mockup: big title bottom-left, short paragraph beside it, nav top-right, logo top-left.

## Calls made by the designer (the owner can overturn)

- Stepped scrolling applies where the pointer is fine and the viewport is at least 1024 px wide. Touch devices, including tablets, scroll normally.
- Phones get no water, only blur fades as sections scroll in and out (saves battery, avoids fighting native scroll).
- Each section's content fits one screen; projects show 4 to 6 cards with a link to the full project pages.
- Each section has a URL hash so it can be linked; a dot indicator and keyboard keys (arrows, PageUp/PageDown, Home/End, Space) move between sections.
- Transition length about 1.2 seconds; further wheel input is ignored during it, with a hard timeout that always unlocks input.

## How it works (design level)

**Layout.** A fixed stage holds the logo, nav, portrait and title. The title text and intro paragraph change with the section; the portrait stays. Each section is a real DOM block laid over the stage.

**Section state.** One index (0 to 4) is the source of truth. Wheel, keys and dot clicks change it; the hash follows it. On phones the index follows scroll position instead and drives the blur fades.

**Water.** A WebGL2 heightfield, as in the reference: a float texture holding height and velocity, a `drop(x, y, radius, strength)` pass, an `update` pass for wave propagation with damping, and a normals pass. Grid about 256 by 256 on desktop. A render pass samples the section snapshot at `uv + normal.xy * refraction` and adds a soft specular highlight. The outgoing snapshot is shown first and crosses to the incoming one as the wavefront passes; refraction decays to zero as the water settles, then the canvas hides and the live DOM shows.

**Snapshots.** After fonts and images are loaded, each section is rasterized into a texture while the browser is idle and cached per viewport size and locale. They are rebuilt on resize and on content change. Same-origin images only, so the canvas is never tainted.

**Fallbacks.** No WebGL2 or no float render targets: blur crossfade. Reduced motion: blur crossfade. Snapshot not ready when a gesture arrives: blur crossfade for that one step.

**Data.** Supabase local holds `projects`, `testimonials` and site copy as jsonb entries. The GitHub contributions calendar is fetched server-side from the GitHub GraphQL API with a token held in an environment variable, cached for a day, and rendered as real cells. If the fetch fails, the section shows a clear unavailable state with a retry, never fake cells.

## Left to the builder

- Exact refraction strength, damping and drop strength (tune by eye against the reference).
- Snapshot technique (SVG foreignObject or a library), as long as it matches the live page.
- Component structure, file layout, tests and tooling.
- Copy for each section is supplied by the owner; the builder wires it, and does not invent it.

## Open items needing the owner

- Brier license (buy or confirm on Type Department).
- Real testimonial text and permission to show names.
- GitHub username for the commit graph and a token.
- Whether the site is also needed in Arabic (the layout would need right-to-left versions).
- Section copy and project entries.
