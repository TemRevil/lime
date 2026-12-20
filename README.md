<div align="center">

# 🍋 Lime

**A calm one-page developer portfolio where the page moves like water.**

A portrait, a big name bottom-left, five full-screen sections, and a WebGL ripple that bends the text as you scroll from one section to the next.

[![License: MIT](https://img.shields.io/badge/license-MIT-CDFF41?style=flat-square&labelColor=0c0a09)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-0c0a09?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-0c0a09?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-0c0a09?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-local-0c0a09?style=flat-square&logo=supabase&logoColor=3FCF8E)](https://supabase.com)
[![WebGL2](https://img.shields.io/badge/WebGL-2-0c0a09?style=flat-square&logo=webgl&logoColor=990000)](https://www.khronos.org/webgl/)
[![Tested with Playwright](https://img.shields.io/badge/tested%20with-Playwright-0c0a09?style=flat-square&logo=playwright&logoColor=2EAD33)](https://playwright.dev)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-CDFF41?style=flat-square&labelColor=0c0a09)](CONTRIBUTING.md)

</div>

<p align="center">
  <img src="docs/images/projects.png" alt="The projects section: four project cards on the left, a portrait placeholder on the right, a large title bottom-left" width="49%">
  <img src="docs/images/water.png" alt="A water ripple crossing the page between two sections, bending the text" width="49%">
</p>

## ✨ Features

- 🌊 **Water between sections.** On desktop one scroll gesture moves exactly one section. One water drop sends a leading wave and a few weaker rings across the screen, bounces them back off the frame, weaker, and the section's text bends and refracts as they pass.
- ✍️ **A handwritten loader.** "Loading" is written letter by letter in Finger Paint (outlines baked into the page, so no font download and it starts on first paint). When the fonts, portrait and first section are ready, one water drop falls on the word and the site appears through the ripples.
- 🖱️ **Cursor-aware.** Scrolling down, the wave rises from the bottom edge; scrolling up, it falls from the top. Where it starts along that edge follows your cursor.
- 📱 **Touch friendly.** Phones and tablets scroll normally, with blur fade-ins and no water.
- 🧱 **Four sections.** About, stack, projects and a GitHub commit graph.
- 🗄️ **Content in a database.** Everything you edit lives in one Supabase table, so changing text never needs a rebuild.
- 🎨 **A strict palette.** 60 / 30 / 10: `#ebeee0` background, `#0c0a09` text, `#CDFF41` accent only.
- ♿ **Accessible by default.** Real DOM text (selectable, searchable), keyboard navigation, `inert` inactive sections, reduced motion respected.
- 🛟 **Graceful fallbacks.** No WebGL2, reduced motion, or a snapshot not ready yet: a blur crossfade instead. Missing database or GitHub token: a clear message, never fake numbers.

## 🧰 Stack

| | Technology |
| :-- | :-- |
| 🖥️ Framework | Next.js 16 (App Router, Cache Components), React 19 |
| 🔷 Language | TypeScript |
| 🎨 Styling | Hand-written CSS modules, Inter Tight via `next/font` |
| 🌊 Motion | WebGL2 water shader, Web Animations API for blur fades |
| 📸 Snapshots | [`html-to-image`](https://github.com/bubkoo/html-to-image) rasterises each section for the water to bend |
| 🗄️ Data | Supabase (local, Postgres with `jsonb`) |
| 🧪 Tests | Vitest + Testing Library, Playwright |

## 🚀 Getting started

You need Node.js 24 or newer and Docker (for the local Supabase).

```bash
git clone https://github.com/TemRevil/lime.git
cd lime
npm install

npx supabase start                 # local database, seeded with sample rows
cp .env.example .env.local         # then paste the publishable key from `npx supabase status`
npm run dev                        # http://localhost:3000
```

Stop the database with `npx supabase stop`.

## ⚙️ Configuration

| Variable | Where | What it does |
| :-- | :-- | :-- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` | Local Supabase API, normally `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Public read key (`sb_publishable_...`) from `npx supabase status`; the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` still works as a fallback |
| `GITHUB_USERNAME`, `GITHUB_TOKEN` | `.env.local` (server only) | Feeds the commit graph. Without them development shows clearly marked sample data and production shows an error with a Retry button. |

**Your own content.** Edit the rows in the `entries` table (`kind`: `about`, `stack`, `project`, `testimonial`) and set `sample` to `false`. Drop your portrait at `public/portrait.webp` to replace the placeholder.

## 🗂️ Project structure

```text
src/
  app/            routes, layout, global tokens, the /api/github route
  components/     Deck (the whole page) and one component per section
  hooks/          useSectionNavigator: wheel, keys, hash and touch handling
  lib/            content loader, GitHub graph, step gate, blur animations
  components/loader/  the handwritten loader: glyph paths, writing animation, the canvas copy the drop starts from
  water/          the shader, snapshots and edge-origin logic
supabase/         migration and seed for the entries table
e2e/              Playwright tests (water, navigation, phone)
docs/             design notes, plan and images
```

## 🌊 How the water works

1. After the page loads, every section is rasterised once into a texture while the browser is idle.
2. On a scroll step, one drop lands on the bottom edge (scrolling down) or the top edge (scrolling up), at the cursor's x.
3. Each frame one shader pass places a leading crest and a few weaker rings behind it, all at fixed distances from the drop (and from three mirror images of it for the bounce off the far and side edges), and samples the outgoing and incoming snapshots through the crest's surface slope (refraction and blur).  The incoming section is revealed behind the expanding wave front.
4. When the rings have left the screen, refraction, shading and blur are exactly zero, so the last frame equals the live page and the canvas is dropped with no jump.

The wave depends on elapsed time, not on frame rate, so it looks the same on slow and fast machines.

## 🧪 Testing

```bash
npm run lint
npm run typecheck
npm run test       # unit tests (Vitest)
npm run e2e        # builds, serves on :3100 and drives Chromium (Playwright)
```

The end-to-end tests check, among other things, that a wheel burst moves exactly one section, that the water frames carry the sections' text rather than blank pages, and that phones scroll normally without sideways overflow.

## 🤝 Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, what to check before opening a pull request, and what makes a good one.

## 📄 License

[MIT](LICENSE) © 2026 Tem Revil

Stack logos: [devicon](https://github.com/devicons/devicon) (MIT) and the Node.js mark from [Simple Icons](https://simpleicons.org) (CC0). The palm shadow is cut from a licensed Freepik stock photo.

---

Built by Tem Revil, with Claude as coding assistant.
