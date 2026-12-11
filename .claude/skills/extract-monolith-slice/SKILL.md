---
name: extract-monolith-slice
description: "Checklist for safely moving ONE self-contained feature out of a frozen monolith (hud.ts, scene.ts, player.ts, map.ts or style.css) into its own module without changing behaviour."
argument-hint: "<monolith path> <slice name> -> <new module path>"
user-invocable: true
allowed-tools: Read, Grep, Glob, Edit, Write, Bash(git status*), Bash(git branch*), Bash(git switch*), Bash(git add*), Bash(git commit*), Bash(git diff*), Bash(git log*), Bash(npm run verify), Bash(npm run verify:fast), Bash(npm run verify:smoke), Bash(npm run verify:slice), Bash(npm run check:arch), Bash(npm run typecheck), Bash(npm run test:unit), Bash(npm run build), Bash(node scripts/check-architecture.mjs --ratchet), Bash(wc -l*)
---

# Extract Monolith Slice

Move one feature. Change no behaviour. One slice, one commit.

Frozen monoliths: `src/render/scene.ts`, `src/ui/hud.ts`, `src/style.css`, `src/sim/map.ts`, `src/sim/player.ts`.

## 0. Git safety (stop conditions)

1. Run `git status --short` and `git branch --show-current`.
2. If there are uncommitted changes to tracked files, **stop** and tell the person what is uncommitted. Do not stash, commit or discard them yourself.
3. If the branch is `main` or `master`, create and switch to `refactor/modularize-monoliths` (`git switch -c`, or `git switch` if it exists).
4. Run `npm run verify:fast`. If the baseline is not green, **stop**: you cannot tell your breakage from one that was already there.

## 1. Map the slice before touching it

- List every method, field, constant, type, CSS rule and DOM id the slice owns. `Grep` each name across `src/` and `tests/`.
- Sort what it touches into: **owned** (moves), **shared** (stays, gets passed in or imported), **callers** (get rewired).
- Write the new module's interface first: what it needs from the monolith (as constructor arguments or function parameters, not a reference to the whole `Hud` / `GameRenderer` object) and what the monolith calls on it.
- If the slice cannot be described in one sentence, or needs more than about five things passed in, it is too big or too tangled. Pick a smaller slice.
- The new module must end up under 450 lines. If it will not, split the slice in two and do the first half only.

## 2. Move, do not rewrite

- Cut the code and paste it. Keep names, order, comments and formatting, so the diff reads as a move.
- Keep the exact call order and timing: the same `update` cadence, the same DOM write points, the same draw order. A HUD panel that diffed its DOM writes still diffs them.
- Tests import by path. If a test imports a moved symbol, re-export it from the old file or update the test's import, and nothing else in the test.
- Layer rule: a module under `src/sim/` or `src/data/` never imports `src/render/`, `src/ui/`, `src/assets/`, `src/audio/`, `src/input/` or `three`. Shared numbers go in a pure `src/sim/` module the way `tidalWave.ts` and `viewMetrics.ts` do.
- Render slices: Three.js settles draw-order ties by which material was made first, so keep the order materials are created in. A module-level material is made when its file is first imported (see `src/render/outline.ts`).
- CSS slices: move whole rule blocks into a new file and keep its place in the cascade. `style.css` is now only an ordered list of the files in `src/styles/`; check for later rules there or in `parchment.css` that override the moved ones.

**Do not**, in the same pass: fix a bug you noticed, rename anything outside the slice, reformat, change a constant, "improve" an algorithm, or extract a second feature. Write those down for the report.

## 3. Verify

1. `npm run verify:fast` (architecture check, typecheck, unit tests, build, smoke). Fix wiring errors and rerun until it exits 0.
2. `node scripts/check-architecture.mjs --ratchet` to lower the monolith's ceiling to its new size. Commit the changed `scripts/architecture-baseline.json` with the slice.
3. `npm run verify:slice` before the commit. It plays the same scripted tour through `HEAD` and your changes and fails if any panel, mesh, pixel or the built stylesheet differs. It takes several minutes. A difference means the slice changed behaviour: the message names the stop and shows the lines or pictures. If the tour never shows the thing you are moving, add a stop for it to `scripts/lib/sliceTour.mjs` in its own commit before the slice.
4. `npm run verify` (adds the integration suites) before the commit.
5. If the slice has pure logic that no unit test covers, add one in `tests/unit/` that pins what the code does today.

A check that fails means the wiring is wrong. Never loosen a test, a pin or a baseline to pass. A moved pin in `tests/unit/pins/` during an extraction means behaviour changed: an extraction never regenerates pins.

## 4. Commit and report

- Stage only the files this extraction touched: `git add <files>`, never `git add -A`.
- Message: `refactor(<area>): extract <slice-name> from <monolith>`.
- Show `git diff --stat HEAD~1` and the monolith's line count before and after.
- Give the one-line undo: `git revert --no-edit HEAD` (safe after a push), or `git reset --hard HEAD~1` if the commit has not been pushed.
- List what the automated checks cannot see for this slice and should be looked at in the game (sound, for example, and anything the tour in `scripts/lib/sliceTour.mjs` never reaches).
- List the unrelated problems you noticed and left alone.

## What is left

All five monoliths have been split, and the files are small now. `hud.ts` and `scene.ts` are the two still over 450 lines: what remains in them is the wiring between panels and between render modules, so extract from them only when a feature has grown back in.
