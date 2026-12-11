---
name: verify-game
description: "Runs SigmaStory's full verification gate in one command: architecture check, typecheck, unit tests, production build, integration suites and the headless smoke and input-fuzz check. Use before calling any task done and after every extraction."
argument-hint: "[fast | full]"
user-invocable: true
allowed-tools: Read, Grep, Glob, Bash(npm run verify), Bash(npm run verify:fast), Bash(npm run verify:smoke), Bash(npm run check:arch), Bash(npm run typecheck), Bash(npm run test:unit), Bash(npm run build), Bash(npm test), Bash(npm run test:extended), Bash(git status*), Bash(git diff*)
---

# Verify Game

The gate from the Architecture Constitution (`CLAUDE.md` / `AGENTS.md`): no task is complete until this exits 0.

## Run it

| Command | Steps | When |
|---|---|---|
| `npm run verify` | architecture check, lint, typecheck, unit tests, build, integration suites, smoke | Before every commit, and before saying "done" |
| `npm run verify:fast` | architecture check, lint, typecheck, unit tests, build, smoke | Inner loop while editing |

`full` or no argument runs `npm run verify`; `fast` runs `npm run verify:fast`. Both stop at the first failing step and print a summary table with timings.

The steps, runnable on their own:

1. `npm run check:arch`: layer boundary, monolith ceilings, the 450-line limit, and that the constitution block matches in `CLAUDE.md` and `AGENTS.md`.
2. `npm run lint`: ESLint over `src/`. No code comments, no renderer, UI or Three.js imports in the simulation, no unused variables or unreachable code.
3. `npm run typecheck`: `tsc --noEmit` under `strict`, `noUnusedLocals`, `noUnusedParameters`.
4. `npm run test:unit`: Vitest, `tests/unit/*.test.ts` and `tests/*.test.ts`. Fast and deterministic.
5. `npm run build`: typecheck plus `vite build` into `dist/`.
6. `npm test` and `npm run test:extended`: the integration suites in `tests/*.mjs` (full verify only).
7. `npm run verify:smoke`: rebuilds `dist/` if `src/` is newer, serves it on a spare port and opens it in headless Chromium (your installed Chrome or Edge) as a guest. It walks, jumps, opens every panel and the field journal, fuzzes movement, jumps, skills and the `[I]` `[K]` `[V]` `[B]` `[M]` `F3` `Esc` toggles, reloads and resumes the save, then repeats as a Lv.45 veteran with double jump, all four tier-3 skills and the snail mount. Last, signed in as a made-up admin on an in-memory fake server, it buys and sells at the blacksmith and edits, saves and deletes fake players in the Admin Console. It prints its seed; rerun a failure with `SMOKE_SEED=<seed> npm run verify:smoke` (`SMOKE_STEPS=800` for a longer fuzz, `SMOKE_HEADED=1` to watch, `SMOKE_SHOTS=<folder>` to save screenshots).

## Attach the evidence bundle

A green gate is not enough. A task is complete only when its report contains the proof below. Show the proof itself; "I checked it" does not count.

| You changed | Attach |
|---|---|
| `src/ui/`, `src/render/`, `src/styles/` or any other CSS | A headless Playwright (or Antigravity) screenshot of every screen or panel the change touches |
| `src/sim/` or `src/data/` | The exact terminal output of a test that prints the numbers before and after the change |
| Both | Both |

**Screenshots.** `SMOKE_SHOTS=<folder> npm run verify:smoke` saves the world, every panel and every journal tab at 1280 × 800 as it plays. For anything it does not reach, such as a boss fight, a shop or one spot on the map, drive the build with `launchBrowser` and `serveBuild` from `scripts/lib/headless.mjs`. Open each picture and confirm, in words, that:

1. the canvas is not blank, black or one flat colour;
2. no panel, label or button covers another or runs off the screen;
3. the thing you changed is visible and is what you meant.

Save pictures outside the repo, or delete them before committing.

**Numbers.** Run the same test before the change (in a `git worktree` at the commit before it, never by stashing: other agents may share this folder) and after it, and paste both outputs unedited. Use whichever the change could move: damage rolls, the EXP curve, drop rates, or a save made before the change loading after it. If nothing should move, paste the pinned tests passing (`npx vitest run tests/unit/player.trace.test.ts tests/unit/world.trace.test.ts tests/unit/world.save.test.ts`) and say that no number moved.

If you cannot produce a piece of evidence, the task is not complete. Say which piece is missing and why.

## Slice check

`npm run verify:slice` is a separate check, for extractions only: it proves the game came out identical (see the `extract-monolith-slice` skill). It is not part of the gate because a feature or a fix is supposed to change what the game shows.

## Reading a failure

- **Architecture check**: the message names the file and the rule. Move the code; never raise a ceiling or add to the grandfathered list in `scripts/architecture-baseline.json`.
- **Typecheck or build**: fix the first error; later ones are often its echo.
- **Unit test**: a pinned value moved. Decide whether behaviour changed on purpose. If not, the code is wrong. If so, regenerate the pins with `SIGMA_DUMP_PINS=<dir> npm run test:unit`, copy the dumped values into `tests/unit/pins/`, and say why in the commit message. Never hand-edit a hash. `map.world.test.ts` names the map section that moved.
- **`SIMULATION INVARIANT BROKEN`**: `src/sim/invariants.ts` caught an impossible hero on that tick, in the unit tests, an integration suite or `npm run dev`. Follow its Fix line. If a test set up the impossible hero itself, correct the test's setup. Never widen the invariant to let it through.
- **Integration suite**: the failing assertion names the system. An earlier run once failed and passed on rerun; rerun once, and if it fails twice it is real.
- **Smoke**: the output lists the console or page error, or the liveness check that failed (hero stopped moving, a panel stuck open, the frame loop stalled), with the seed.

## What the gate cannot see

- Boss fights and quests in the browser, and the real game server: the Admin Console and shop checks talk to a fake one.
- Art and layout. A panel that renders in the wrong place still passes, which is why the evidence bundle asks for a screenshot.
- Runtime invariants in the built game: they are compiled out of `dist/`, so the smoke check never runs them. The unit tests and integration suites do.
- Unit tests are not typechecked by `npm run typecheck` (`tsconfig.json` covers `src/` only); Vitest only transpiles them.

Say so in the report when a change touches one of these, and look at it in the game.

## Rules

- Fix a failure at its cause. Never delete, skip or loosen a test or a baseline to get green.
- Never point any check at port 3001, the admin account or `server/database.sqlite`. The smoke check uses its own port, a fresh browser profile, a guest hero and a fake server for the admin part.
- Report the result honestly: which command ran, that it exited 0, or the failing step and its output, followed by the evidence bundle.
