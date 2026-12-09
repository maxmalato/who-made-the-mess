<p align="center"><img src="docs/brand/png/lockup-2000.png" alt="Quem Bagunçou?" width="420"></p>

# Who Made the Mess? (`who-made-the-mess`)

[🇧🇷 Português](README.md) · 🇬🇧 English

A **real-time social deduction game** for the web browser, themed **The Mansion**. 5 to 12 seats (people or bots), for all ages (8+).

> **Status:** planning. There is no code yet; the documentation and mockups are ready for Stage 0 (see the [roadmap](docs/ROADMAP.md)). The public name is **provisional** and depends on a trademark search (INPI) and a legal review. The documents in `docs/` are written in Brazilian Portuguese.

## How the game works

Everyone is in a mansion with **9 rooms**. Each person walks from room to room (about 2 seconds per door) and **only sees who is in the same room**.

- **Residents** tidy up the house: they solve **puzzles** at stations in the rooms (8 types, 3 levels; the level belongs to the **room**) to fill the **Tidy House** bar. They can ask for a **tailored hint** when stuck.
- **Tricksters** know each other. They **scare** Residents when alone with them, pull **pranks** (Blackout, Locked door, Breakdown) and fake tasks, trying not to be found out.
- Whoever **finds a shade** or rings the **bell in the Hall** opens a **meeting**: a timed chat followed by a vote.
- **Residents win** when the house is 100% tidy or all Tricksters are eliminated. **Tricksters win** if they equal the Residents in number, if the Breakdown is not repaired, or if the party clock runs out with the house incomplete.
- Optional special roles: Watcher, Caretaker and Sneaky.

Two ways to play: **phones only** (each phone is that person's room, with 3 tabs: Room · Tasks · House) or **table + phones** (a TV, tablet or laptop shows public information only, never positions).

## Documentation

| Document | Content |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | Instructions for Claude Code in this repository |
| [`docs/who-made-the-mess-rules.md`](docs/who-made-the-mess-rules.md) | Game rules and decision log |
| [`docs/who-made-the-mess-tech-spec.md`](docs/who-made-the-mess-tech-spec.md) | Technical specification |
| [`docs/who-made-the-mess-viabilidade.md`](docs/who-made-the-mess-viabilidade.md) | Feasibility, research and free hosting |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Stages, status and definition of done |
| [`docs/mockups/`](docs/mockups/LEIA-ME.md) | Mockups (PNG, PDF and source) and differences from the rules |
| [`docs/brand/`](docs/brand/LEIA-ME.md) | Provisional logo (SVG and PNG), favicon and PWA icons |

## Stack (proposal, to be confirmed in Stage 0)

Strict TypeScript, Svelte 5, Vite (PWA), pnpm monorepo, Vitest, fast-check, Playwright, axe-core, Cloudflare Workers + Durable Objects (free plan at first). Pure rules engine with an **injected clock** and no `Math.random`.

## Planned structure

```
apps/web         PWA (table, phone with tabs, development sandbox)
apps/server      Worker + Durable Object (one room per object)
packages/engine  pure rules and injected clock
packages/puzzles 8 types × 3 levels (generator, solver, hints)
packages/content map, PT-BR and EN texts, lists
packages/protocol, kit, bots, sim
```

## Workflow

- Branches `develop/task-name`; `main` is the published version.
- Commits in Brazilian Portuguese, imperative mood; tags are created manually by the project owner.
- Code names in English; documents in Portuguese; UI in Portuguese and English.

## Privacy

No accounts, no ads, no trackers, no analytics. Nicknames come from generated lists. Chat exists only during meetings, is not stored, and will get a legal review (LGPD and ECA Digital) before release.

## License

To be defined by the project owner.
