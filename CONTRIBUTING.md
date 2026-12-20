# 🤝 Contributing to Lime

Thanks for helping. This is a small project with a clear look, so a few notes keep contributions easy to review.

## 🧭 Ways to help

- 🐛 **Bugs.** Open an issue with what you did, what you expected and what happened. A browser name and screen size help, since the water depends on both.
- 🌊 **The water.** Better wave behavior, performance on weaker GPUs, a nicer settle. Real-GPU feedback is especially welcome: most testing so far used software WebGL.
- ♿ **Accessibility and fallbacks.** Anything that makes the page usable for more people.
- 📱 **Touch layout.** Tablets and small phones.
- 📝 **Docs.** Clearer README sections, setup fixes.

Open an issue first for anything big (a new section, a new dependency, a redesign) so we agree before you build it.

## 🛠️ Setup

```bash
git clone https://github.com/TemRevil/lime.git
cd lime
npm install
npx supabase start
cp .env.example .env.local   # paste the publishable key from `npx supabase status`
npm run dev
```

Fork the repo, branch from `main` (`fix/short-name` or `feat/short-name`), and open a pull request back to `main`.

## ✅ Before you open a pull request

Run all four and paste the real results into the pull request:

```bash
npm run lint
npm run typecheck
npm run test
npm run e2e
```

- **Write the test first** for new behavior, and watch it fail before you make it pass.
- **Look at it.** For anything visual, check the page at 1280 px and 390 px wide and include screenshots.
- **One change per pull request**, with a message that says why, not only what.

## 📐 Rules of the house

- 🎨 Palette is 60 / 30 / 10: `#ebeee0`, `#0c0a09`, and `#CDFF41` as an accent only. No new colors.
- 🔤 Inter Tight only.
- 🧱 Content stays real DOM text. Never draw text into a canvas.
- 🪫 Content is never hidden by CSS while it waits for a script. Entrances use the Web Animations API with `fill: "backwards"`.
- 🚫 No fake data presented as real. The portrait stub and sample GitHub data must stay visibly marked.
- 📝 Read the "Project notes" block in [AGENTS.md](AGENTS.md): each rule there comes from a bug that was found once.

## 📄 License

By contributing you agree that your work is released under the [MIT License](LICENSE).
