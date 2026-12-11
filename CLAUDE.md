# CLAUDE.md — Claude Code Instructions for SigmaStory

Read [`AGENTS.md`](./AGENTS.md) for the complete architecture map, world coordinate layout (`1030 × 563`), FPS rules, art rules, and gameplay invariants, [`docs/FEATURE_MAP.md`](./docs/FEATURE_MAP.md) for which files own each system and how to reach it in the game, and [`LORE.md`](./LORE.md) before writing storyline dialogue, quests, or relics.

## Game Studios workflows

Use the project-local skills in `.claude/skills` for the relevant game development workflow. In this existing project, `/balance-check`, `/ux-review`, and `/smoke-check` supplement the systems, controls, and verification in `AGENTS.md`.

<!-- constitution:start -->
## Architecture Constitution (binding for every coding agent)

This block is identical in `CLAUDE.md` and `AGENTS.md`; `npm run check:arch` fails if the two copies differ. Edit one, copy it to the other.

### 1. Hard layer boundaries
- `src/sim/` is the fixed 60 Hz deterministic simulation and `src/data/` is its content. Neither may import from `src/render/`, `src/ui/`, `src/assets/`, `src/audio/`, `src/input/`, `src/main.ts`, `src/displaySettings.ts` or `three`, not even with `import type`.
- The simulation advances only through `GameWorld.update` in `FIXED_DT` ticks. New simulation code takes time from the tick (`dt`, tick counters), never from the DOM, a canvas or a wall clock, and takes randomness from a seeded generator so a test can replay it. The existing `Math.random()`, `performance.now()` and `localStorage` calls in `mobs.ts`, `player.ts`, `playerHealth.ts`, `playerInventory.ts`, `skillCast.ts`, `skillHits.ts`, `bossPhases.ts` and `world.ts` are legacy: do not add more, and stub them in unit tests.
- `src/render/` and `src/ui/` read simulation state and snapshots; they never mutate it. Player intent reaches the simulation through `InputState` and the `GameWorld` methods `src/main.ts` calls.
- Geometry or constants that both a hit test and its visual need live in a pure module under `src/sim/` that both sides import: follow `src/sim/tidalWave.ts` and `src/sim/viewMetrics.ts`. Never copy a number across the boundary.

### 2. Monolith freeze and size limit
- Frozen monoliths: `src/render/scene.ts`, `src/ui/hud.ts`, `src/style.css`, `src/sim/map.ts`, `src/sim/player.ts`. Do not add features to them. A change there may fix a bug, delete code, or add the few lines that wire in a new module, and the file must not end up longer than its ceiling in `scripts/architecture-baseline.json`.
- New features go in new modules with one clear responsibility, each under 450 lines. The files already over 450 lines are locked at their current size in the baseline and may only shrink: put additions in a new module and import it.
- Ceilings only go down. After an extraction run `node scripts/check-architecture.mjs --ratchet`. Never raise a ceiling or add a file to the grandfathered list to make the check pass; the check compares them with the last commit and refuses.
- Shrink a monolith one slice at a time with the `extract-monolith-slice` skill: move code, change no behaviour, fix nothing else in the same commit.

### 3. Mandatory verification
- No task is complete until `npm run verify` exits 0. It runs, in order: the architecture check, ESLint, TypeScript typechecking, the Vitest unit tests, the production build, the integration suites and the headless smoke and input-fuzz check.
- `npm run verify:fast` (architecture, lint, typecheck, unit tests, build, smoke) is the inner loop while working. The full `npm run verify` is the gate before a commit.
- Git runs the architecture check, lint, typecheck and unit tests before every commit (`.githooks/`, switched on by `npm install`). Never commit with `--no-verify`. It does not replace `npm run verify`.
- A failing check is fixed at its cause. Never delete, skip or loosen a test, a baseline or a pinned value to get green; if a pinned value must change because behaviour changed on purpose, say so in the commit message.
- Never hand-edit a hash in `tests/unit/pins/`. When map content or balance changed on purpose, regenerate the pins with `SIGMA_DUMP_PINS=<dir> npm run test:unit` and copy the dumped values in.
- Code comments are banned by ESLint. Never write `//` or `/* */` comments; use descriptive function and variable names instead. This covers `src/`. The only exceptions are `@ts-expect-error`, `eslint-disable` and `@vite-ignore`, and never use `eslint-disable` to keep a comment.
- New pure logic ships with a unit test in `tests/unit/`. A new zone, boss, quest chain or gear set follows the `add-content-pack` skill.
- **Evidence bundle.** Never mark a task complete without attaching concrete proof to the report (how: the `verify-game` skill):
  - After a change in `src/ui/`, `src/render/` or any CSS: a headless Playwright or Antigravity screenshot that you have looked at, confirming the rendered screen or panel has no layout overlap and no blank canvas.
  - After a change in `src/sim/` or `src/data/`: the exact terminal test output showing the simulation numbers before and after (damage rolls, EXP curves, drop rates or save migration).

### 4. Project skills
| Skill | File | Use it when |
|---|---|---|
| `verify-game` | `.claude/skills/verify-game/SKILL.md` | Before calling any task done, and after every extraction |
| `extract-monolith-slice` | `.claude/skills/extract-monolith-slice/SKILL.md` | Moving one self-contained feature out of a frozen monolith |
| `add-content-pack` | `.claude/skills/add-content-pack/SKILL.md` | Adding a zone, boss, quest chain or gear set |
| `interrogate-diff` | `.claude/skills/interrogate-diff/SKILL.md` | Reviewing a commit you did not write, before it is merged |

Claude Code loads these from `.claude/skills/`. Codex and Antigravity read the mirrors in `.agents/skills/sigma-*`; any other harness can open the files above directly.

### 5. Upkeep
- Whenever you add, move, or split a game system, you must update `docs/FEATURE_MAP.md` in the same commit.
- Once a week, run `npm run lint:dead-code` (knip) and delete what it reports, in a commit of its own. Before deleting an export, search `tests/*.mjs` for its name: those suites load modules in a way knip cannot see. If one uses it, add the name to `tests/loadedByIntegrationSuites.ts` instead. Never add an ignore to `knip.json` to get green.
<!-- constitution:end -->

## Critical Startup Rules
1. **Verify Every Change**: Always run `npm run verify` before finishing (architecture check, ESLint, `tsc --noEmit`, Vitest unit tests, `vite build`, the integration suites in `tests/*.mjs`, and the headless smoke check). `npm run verify:fast` skips the slow integration suites for the inner loop. `tsconfig.json` enforces `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch`.
2. **Git Save-Slot Discipline**: Keep commits clean and atomic before/after major edits. Never commit `server/database.sqlite*`, `dist/`, or `node_modules/`.
3. **Protect 140+ FPS**: Reuse the shared materials/geometries in `src/render/props/propKit.ts`, keep static terrain/props inside `32×32` visibility-culled chunks, keep particles capped (`<= 90`), and diff HUD updates (`src/ui/textCache.ts`) to prevent DOM thrashing.
4. **Respect Pixel-Art & World Rules**: Keep black outlines on 3D props, feather biome borders organically (no straight cutoffs), keep boulders/rocks/props climbable (`standable: true`), and preserve water swimming (never teleport player to spawn on water).
5. **Respect Naming & Lore Rules**: Only `Sigma Trace`, `Arch Sigma Skills`, the `Path of Sigma` main quest line label, and subtle storyline lore may use the word "Sigma". Per [`LORE.md`](./LORE.md), the true Master Sigma is Jesus (a gracious ally on the players' side)—keep early-game hints rare and subtle.
6. **Use F3 Coordinates**: When the user pastes an F3 debug dump (`Pos: x=..., y=..., z=... | Tile: ... | Zone: ...`), inspect those exact world coordinates in the module that builds that area: `src/sim/worldTerrain.ts`, `homeProps.ts`, `wildProps.ts`, `worldNpcs.ts`, `worldRegions.ts`, `frontierMap.ts` or `silkRoad.ts`.
