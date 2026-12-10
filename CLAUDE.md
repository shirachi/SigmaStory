# CLAUDE.md — Claude Code Instructions for SigmaStory

Read [`AGENTS.md`](./AGENTS.md) for the complete architecture map, world coordinate layout (`512 × 476`), FPS rules, art rules, and gameplay invariants, and read [`LORE.md`](./LORE.md) before writing storyline dialogue, quests, or relics.

## Game Studios workflows

Use the project-local skills in `.claude/skills` for the relevant game development workflow. In this existing project, `/balance-check`, `/ux-review`, and `/smoke-check` supplement the systems, controls, and verification in `AGENTS.md`.

## Critical Startup Rules
1. **Verify Every Change**: Always run `npm run build` (`tsc --noEmit && vite build`) and `npm test` (`tests/frontier.mjs`, `third-job.mjs`, `frame-pacing.mjs`, `places.mjs` and `landmarks.mjs`) before finishing. `tsconfig.json` enforces `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch`.
2. **Git Save-Slot Discipline**: Keep commits clean and atomic before/after major edits. Never commit `server/database.sqlite*`, `dist/`, or `node_modules/`.
3. **Protect 140+ FPS**: Reuse shared materials/geometries in `src/render/scene.ts`, keep static terrain/props inside `32×32` visibility-culled chunks, keep particles capped (`<= 90`), and diff HUD updates in `src/ui/hud.ts` to prevent DOM thrashing.
4. **Respect Pixel-Art & World Rules**: Keep black outlines on 3D props, feather biome borders organically (no straight cutoffs), keep boulders/rocks/props climbable (`standable: true`), and preserve water swimming (never teleport player to spawn on water).
5. **Respect Naming & Lore Rules**: Only `Sigma Trace`, `Arch Sigma Skills`, the `Path of Sigma` main quest line label, and subtle storyline lore may use the word "Sigma". Per [`LORE.md`](./LORE.md), the true Master Sigma is Jesus (a gracious ally on the players' side)—keep early-game hints rare and subtle.
6. **Use F3 Coordinates**: When the user pastes an F3 debug dump (`Pos: x=..., y=..., z=... | Tile: ... | Zone: ...`), inspect those exact world coordinates in `src/sim/map.ts`, `src/sim/frontierMap.ts`, or `src/sim/silkRoad.ts`.
