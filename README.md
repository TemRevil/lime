<div align="center">

# 🍋 Lime

**A calm one-page developer portfolio, one scroll gesture per section.**

A portrait, a big name bottom-left, and four full-screen sections that blur into one another as you scroll.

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
  <img src="docs/images/projects.png" alt="The projects section: four project cards on the left, a portrait placeholder on the right, a large title bottom-left" width="80%">
</p>

## ✨ Features

- 🎞️ **One gesture, one section.** On desktop one scroll gesture moves exactly one section: the one on screen blurs away and the next one blurs in, title first.
- ✍️ **A handwritten loader.** "Loading" is written letter by letter in Finger Paint (outlines baked into the page, so no font download and it starts on first paint). When it is written and the fonts and portrait are ready, it fades and the site blurs in.
- 📱 **Touch friendly.** Phones and tablets scroll normally, with blur fade-ins.
- 🧱 **Four sections.** About, stack, projects and developer: the open-source numbers, each year of work day by day, and the running streak beside a fire drawn in pencil, fifteen drawings a second.
- 🗄️ **Content in a database.** Everything you edit lives in one Supabase table, so changing text never needs a rebuild.
- 🎨 **A strict palette.** 60 / 30 / 10: `#ebeee0` background, `#0c0a09` text, `#CDFF41` accent only.
- ♿ **Accessible by default.** Real DOM text (selectable, searchable), keyboard navigation, `inert` inactive sections, reduced motion respected.
- 🛟 **Graceful fallbacks.** No WebGL2 or reduced motion: the palm is a still picture, and sections change without animation for reduced motion. Missing database, or GitHub out of reach: a clear message, never fake numbers.

## 🧰 Stack

| | Technology |
| :-- | :-- |
| 🖥️ Framework | Next.js 16 (App Router, Cache Components), React 19 |
| 🔷 Language | TypeScript |
| 🎨 Styling | Hand-written CSS modules, Inter Tight via `next/font` |
| 🎞️ Motion | Web Animations API for blur fades, a WebGL2 shader for the palm |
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
npm run dev:local                  # http://localhost:3002 on the local database, with a dashboard login (see .env.example)
```

Stop the database with `npx supabase stop`.

## ⚙️ Configuration

| Variable | Where | What it does |
| :-- | :-- | :-- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` | Local Supabase API, normally `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Public read key (`sb_publishable_...`) from `npx supabase status`; the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` still works as a fallback |
| `GITHUB_USERNAME`, `GITHUB_TOKEN` | `.env.local` (server only) | Feeds the Developer section. The username is enough; a token (no scopes needed) only raises GitHub's limits. Without a username the section shows an error with a Retry button. |

**Your own content.** Edit the rows in the `entries` table (`kind`: `about`, `stack`, `project`, `testimonial`) and set `sample` to `false`. Drop your portrait at `public/portrait.webp` to replace the placeholder.

## 🗂️ Project structure

```text
src/
  app/            routes, layout, global tokens, the /api/github route
  components/     Deck (the whole page) and one component per section
  hooks/          useSectionNavigator: wheel, keys, hash and touch handling
  lib/            content loader, GitHub data, step gate, blur animations
  components/loader/  the handwritten loader: glyph paths, writing animation
supabase/         migration and seed for the entries table
e2e/              Playwright tests (navigation, pages, projects, errors)
docs/             design notes, plan and images
```

## 🧪 Testing

```bash
npm run lint
npm run typecheck
npm run test       # unit tests (Vitest)
npm run e2e        # builds, serves on :3100 and drives Chromium (Playwright)
```

The end-to-end tests check, among other things, that a wheel burst moves exactly one section, that nothing on a section is cut when the next one comes in, and that phones scroll normally without sideways overflow.

## 🤝 Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, what to check before opening a pull request, and what makes a good one.

## 📄 License

[MIT](LICENSE) © 2026 Tem Revil

Stack logos: [devicon](https://github.com/devicons/devicon) (MIT) and the Node.js mark from [Simple Icons](https://simpleicons.org) (CC0). The palm shadow is cut from a licensed Freepik stock photo. The pencil fire is traced from the fire in [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/) (CC BY 4.0).

---

Built by Tem Revil, with Claude as coding assistant.
