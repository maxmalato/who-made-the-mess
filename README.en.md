<p align="center"><img src="docs/brand/png/lockup-2000.png" alt="Quem Bagunçou?" width="420"></p>

# Who Made the Mess? (`who-made-the-mess`)

[🇧🇷 Português](README.md) · 🇬🇧 English

A **real-time social deduction game** for the web browser, themed **The Mansion**. 5 to 12 seats (people or bots), for all ages (8+).

> **Status:** Stage 3 (puzzles) done: the 8 puzzle types in 3 levels are ready, with tailored hints, and you can already play them in the development sandbox, alone or with people on the same Wi-Fi (see [`docs/feel-prototype.md`](docs/feel-prototype.md), in Portuguese). Difficulty report in [`docs/puzzle-report.md`](docs/puzzle-report.md). Stage 4 (bots and simulation) done: simulation report in [`docs/sim-report.md`](docs/sim-report.md), calibration scenarios in [`docs/sim-calibration.md`](docs/sim-calibration.md) and analysis in [`docs/sim-analysis.md`](docs/sim-analysis.md). Stage 5 (table and phone screens, in the sandbox) done: every screen, including those missing from the mockups, can be seen in the screen gallery (`#/screens`). Stage 6 (server and rooms) done: the game now runs online (locally, with `wrangler dev`), with rooms joined by code and QR, phones only or with a table, reconnection and a bot that takes over for whoever drops; it is not published yet. Stage 7 (table on the TV, PWA and devices) done: the app runs on Smart TV browsers from Chromium 69 on, with a short room address, the house map on the table and on the phone, screen kept on during the game, a PWA, names typed in the lobby, a "How to play" button and "Play again" at the end, and it passed the real-device test ([`docs/device-test.md`](docs/device-test.md), in Portuguese). Stage 8 (polish) done: final badges for the 12 people, a maskable PWA icon, original sounds with an off switch, an accessibility review ([`docs/accessibility.md`](docs/accessibility.md), in Portuguese) and a performance check on modest devices ([`docs/performance.md`](docs/performance.md), in Portuguese). Stage 9 (real games and publishing) in progress: publishing through GitHub Actions, by hand and only from `main`, with a CPU check on Cloudflare ([`docs/deploy.md`](docs/deploy.md), in Portuguese; see the [roadmap](docs/ROADMAP.md)). The public name and the logo are **approved**. The trademark search (INPI) and the legal review were **postponed** by the project owner and are still pending. The documents in `docs/` are written in Brazilian Portuguese.

## How the game works

Everyone is in a mansion with **9 rooms**. Each person walks from room to room (about 2 seconds per door) and **only sees who is in the same room**.

- **Residents** tidy up the house: they solve **puzzles** at stations in the rooms (8 types, 3 levels; the level belongs to the **room**) to fill the **Tidy House** bar. They can ask for a **tailored hint** when stuck.
- **Tricksters** know each other. They **scare** Residents when alone with them, pull **pranks** (Blackout, Locked door, Breakdown) and fake tasks, trying not to be found out.
- Whoever **finds a shade** or rings the **bell in the Hall** opens a **meeting**: a timed chat followed by a vote.
- **Residents win** when the house is 100% tidy or all Tricksters are eliminated. **Tricksters win** if they equal the Residents in number, if the Breakdown is not repaired, or if the party clock runs out with the house incomplete.
- Optional special roles: Watcher, Caretaker and Sneaky.

Two ways to play: **phones only** (each phone is that person's room, with 4 tabs: Room · Tasks · House · Map) or **table + phones** (a TV, tablet or laptop shows public information only, with the house map, but never positions). Short sounds mark a prank, a meeting and the end of the game (public events only), and they can be turned off.

## Documentation

| Document | Content |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | Instructions for Claude Code in this repository |
| [`docs/who-made-the-mess-rules.md`](docs/who-made-the-mess-rules.md) | Game rules and decision log |
| [`docs/who-made-the-mess-tech-spec.md`](docs/who-made-the-mess-tech-spec.md) | Technical specification |
| [`docs/who-made-the-mess-viabilidade.md`](docs/who-made-the-mess-viabilidade.md) | Feasibility, research and free hosting |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Stages, status and definition of done |
| [`docs/feel-prototype.md`](docs/feel-prototype.md) | How to play the feel prototype and what to evaluate |
| [`docs/device-test.md`](docs/device-test.md) | Real-device test plan (Smart TV, laptop, tablet, iPhone, Android) |
| [`docs/accessibility.md`](docs/accessibility.md) | Accessibility review (what was checked and how) |
| [`docs/performance.md`](docs/performance.md) | Performance on modest devices (method and results) |
| [`docs/deploy.md`](docs/deploy.md) | Publishing on Cloudflare and CPU check (step by step) |
| [`docs/mockups/`](docs/mockups/LEIA-ME.md) | Mockups (PNG, PDF and source) and differences from the rules |
| [`docs/brand/`](docs/brand/LEIA-ME.md) | Logo (SVG and PNG), favicon and PWA icons, including the maskable one |

## Stack (confirmed on 2026-12-09)

Strict TypeScript 6, Svelte 5, Vite 8 with PWA (`vite-plugin-pwa`), pnpm 11 monorepo, Vitest 4, fast-check, Playwright, axe-core, ESLint and Prettier, Zod 4 (data), Cloudflare Workers + Durable Objects (free plan at first). Pure rules engine with an **injected clock** and no `Math.random`. Version details and reasons in [`CLAUDE.md`](CLAUDE.md) (Portuguese).

## Structure

```
apps/web          PWA (table, phone with tabs, development sandbox)
apps/server       Worker + Durable Object (one room per object)
packages/engine   pure rules and injected clock
packages/puzzles  8 types × 3 levels (generator, solver, hints)
packages/content  map and rules in JSON (validated with Zod), PT-BR and EN texts (appName)
packages/protocol client/server messages
packages/kit      rooms, seats, reconnection (game-agnostic)
packages/bots     bot policies over SeatView (simple version in the prototype)
packages/sim      batch simulation and reports
```

## How to run

Requirements: Node 24 (or 22.12+) and pnpm 11.

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm e2e
pnpm --filter @who-made-the-mess/web dev
pnpm --filter @who-made-the-mess/sim puzzle:report   # difficulty report (not part of pnpm test)
pnpm --filter @who-made-the-mess/sim simulate        # batch simulation with bots (not part of pnpm test)
pnpm --filter @who-made-the-mess/sim simulate:check  # reduced simulation (runs in CI)
```

The simulation scripts run TypeScript directly in Node: they need Node 22.18 or newer (CI's Node 24 works).

Development tools (only in `vite dev`, never in the build):

- Screen gallery: `pnpm --filter @who-made-the-mess/web dev` and open `http://localhost:5173/#/screens` (every game screen with a real engine state, in Portuguese and English, on phone, landscape tablet and table).
- Alone: `pnpm --filter @who-made-the-mess/web dev` and open `http://localhost:5173/#/sandbox` (table and every phone side by side, with bots, pause and speed).
- With people on the same Wi-Fi: `pnpm --filter @who-made-the-mess/web dev:lan`; the table opens `#/host` and each phone opens `#/play`. Use it on trusted networks only. Details in [`docs/feel-prototype.md`](docs/feel-prototype.md).

Server (Stage 6), without publishing anything:

- Full online game, locally: `pnpm --filter @who-made-the-mess/web build`, then `pnpm --filter @who-made-the-mess/server dev` (`wrangler dev` serves the app and the rooms at `http://localhost:8787`).
- Screens with hot reload plus the local server: run `wrangler dev` as above and, in another terminal, `pnpm --filter @who-made-the-mess/web dev`; Vite forwards `/api` to `http://localhost:8787` (or to `WORKER_URL`, see `.env.example`).
- Real devices on the same Wi-Fi: `pnpm --filter @who-made-the-mess/web build` and `pnpm --filter @who-made-the-mess/server dev:lan`; the TV opens `http://COMPUTER-IP:8787` (test plan in [`docs/device-test.md`](docs/device-test.md)).
- Online E2E: `pnpm e2e` includes the `online` project, which starts `wrangler dev` on port 8788 and plays games with several browsers (phones only, table that drops and comes back, 12 connections).
- Publishing: the manual "Publicar" workflow in GitHub Actions, only from `main`, with the Cloudflare credentials in the secrets of the `production` environment (never in the repository). Regular CI only runs `wrangler deploy --dry-run`. Step by step in [`docs/deploy.md`](docs/deploy.md) (in Portuguese).

## Workflow

- Branches `develop/task-name`; `main` is the published version.
- Commits in Brazilian Portuguese, imperative mood; tags are created manually by the project owner.
- Code names in English; documents in Portuguese; UI in Portuguese and English.

## Privacy

No accounts, no ads, no trackers, no analytics. Each person types a name or nickname in the lobby (checked on the server, with a profanity filter; it is gone when the room ends). Chat exists only during meetings and is not stored. The legal review (LGPD and ECA Digital) was postponed and is still pending; with children, use the "Quick phrases only" chat.

## License

To be defined by the project owner.
