# AGENTS.md — SigmaStory Engineering & Design Guide

> **Read this file before making any edits.** [`docs/FEATURE_MAP.md`](./docs/FEATURE_MAP.md) lists every game system, the files that own it and how to reach it in the game. Also read [`LORE.md`](./LORE.md) before writing NPC dialogue, quests, or storyline items.

---

## 1. Mandatory Workflow & Verification Gate

1. **Git Save-Slot Habit**: Treat Git commits like RPG save slots. Before starting a large refactor or switching coding harnesses, ensure the working tree is committed (or remind the user to run `Save Checkpoint.bat`). Never commit `server/database.sqlite*`, `dist/`, or `node_modules/`.
2. **Always Verify Before Finishing**:
   - Run `npm run verify` — MUST exit 0. It runs the architecture check (`npm run check:arch`), `tsc --noEmit`, the Vitest unit tests (`npm run test:unit`), `vite build`, the integration suites (`npm test` and `npm run test:extended`) and the headless smoke and input-fuzz check (`npm run verify:smoke`).
   - `npm run verify:fast` skips the slow integration suites; use it as the inner loop, and the full `npm run verify` before a commit.
   - Respect strict `tsconfig.json` flags: `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`.
   - Note any pinned test value that needs updating because map coordinates or balance moved on purpose, and say so in the commit message.
3. **Using User F3 Debug Dumps**:
   - The in-game **F3 Debug Overlay** has a **Copy** button that outputs exact coordinates, tile surface/height, zone ID, hero stats, nearby mobs, window size, and FPS:
     ```text
     Pos: x=206.60, y=0.18, z=143.49 | Tile: (206, 143) town_plaza h=0.18
     Zone: havenbrook-town ("Havenbrook Town") | ... | FPS=141 | Map=1030x563
     ```
   - Always cross-reference the pasted `(x, z)` and `Zone` directly against the module that builds that area (`src/sim/worldTerrain.ts`, `homeProps.ts`, `wildProps.ts`, `worldNpcs.ts`, `worldRegions.ts`, `frontierMap.ts` or `silkRoad.ts`) rather than guessing locations.
4. **Launching the App**:
   - Players run the game via `Play SigmaStory.bat` (which runs `node scripts/launcher.mjs --build-only` and launches the desktop window via `SigmaStory.vbs` + Express-free Node 24 HTTP/SQLite server in `server/index.mjs` on port `3001`).

---

## Game Studios skills

Use the relevant Claude Code Game Studios workflow when changing SigmaStory. Choose balance-check for tuning combat, rewards, and progression, UX review for HUD and interaction changes, and smoke-check for gameplay verification. Use the in-game coordinates and test commands in this guide as the project inputs.

Claude Code discovers the installed workflows in `.claude/skills`. Codex and harnesses that read Agent Skills discover the `ccgs-*` entries in `.agents/skills`. Harnesses that only read project instructions can open the original `SKILL.md` files in [`vendor/Claude-Code-Game-Studios/.claude/skills`](./vendor/Claude-Code-Game-Studios/.claude/skills). The [`toolkit notes`](./vendor/GAME-STUDIOS.md) record the pinned revision.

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

---

## 2. Architecture Map

| Directory / File | Responsibility |
| --- | --- |
| `src/main.ts` | App bootstrap, input loop (including hold-to-auto-cast), API auth/save wiring, F3 debug formatting |
| `src/sim/types.ts` | All core types (`PlayerState`, `MobState`, `MapProp`, `PropKind`, `SurfaceType`, `NpcDef`, `SimEvent`, `WorldSnapshot`) |
| `src/sim/map.ts` | `createTrainingMeadowMap`: runs the world's builders in a fixed order (authored in the legacy `854`-wide space, then shifted by `padWest()`). Passes on the modules below, so importers may keep using `./map` |
| `src/sim/worldTerrain.ts`, `pondsAndCoast.ts`, `tilePainter.ts`, `worldBands.ts` | The ground: highlands, Citadel Valley, sky islands, ponds, coastline; the tile brushes; the map's size and band constants |
| `src/sim/homeProps.ts`, `wildProps.ts`, `propPlacer.ts` | What stands in the meadow and Havenbrook, and everywhere else; `addProp`, the seeded `scatterRegion` and `furnishCourtyard` |
| `src/sim/worldNpcs.ts`, `worldRegions.ts` | Mainland NPC definitions; regions built in world coordinates (gate knights, Xenon Castle, Zephira, Hollowvale) |
| `src/sim/mapCollision.ts`, `zones.ts` | Climbable support height (`sampleSupportHeight`), collision (`isPositionBlocked`, `resolveEntityPosition`), prop and tile lookups; `getZoneInfoAt` |
| `src/sim/trainingGrounds.ts` | Post-pass after `padWest`: clears the Training Meadow deck and dirt road of wild props and furnishes the deck (armor stands, weapon racks, dummies) with stable `training-*` ids |
| `src/sim/zoneProgression.ts` | `ZONE_PROGRESSION`: the one ordered route of areas (world-space centres, level ranges) shared by the map's recommended area and the Path of Sigma |
| `src/sim/exploration.ts` | World-map fog of war: `trackExploration` (stamps the 21-tile reveal circle, reached area centres, recommended-area toast) and one-time `seedFog` (spawn circle for new heroes; waystone, area and position circles for older saves) |
| `src/data/mainQuests.ts`, `src/sim/mainLine.ts`, `src/sim/mainQuestNpcs.ts` | The Path of Sigma main quest line (96 quests, 2× `payFor` XP), its auto-accept/bracket-start logic and visit objectives, and its NPCs (the Quiet Traveller and rival-creed leaders) |
| `src/sim/frontierMap.ts` | Upper Sky Archipelago outer wings: **Brineglass Reach (Lv.40–50)** & **Dusk Orrery (Lv.50–60)** + ornate observatory bridges |
| `src/sim/silkRoad.ts` | Southern Silk Road 5-district corridor (**Reed Lantern Ferry → Nine Bells Monastery**), organic biome feathering (`blendBorders`), road furnishings |
| `src/sim/interiors.ts` | Enterable town buildings (Inn, Apothecary, Blacksmith, Library/Hall) + door anchor positions |
| `src/sim/world.ts` | Fixed-timestep (`60 Hz`) simulation loop, doors/signs/chests/healing shrines/bounce shrooms/campfires, alien border guard lasers, projectiles, hazards, drops, save/load |
| `src/sim/player.ts` | `stepPlayer`: one tick of movement, jumping, swimming (water & lava DoT + post-lava burn) and debuffs (`burn`/`chill`/`poison`/`shock`). Passes on the modules below, so importers may keep using `./player` |
| `src/sim/playerStats.ts`, `newPlayer.ts`, `playerMotion.ts`, `playerMount.ts`, `xpTables.ts` | Level 1–100 progression, unified XP/quest/boss tables & 5-min boss respawn constant, job tiers, skill ranks and derived stats; hero creation; movement constants; the snail mount |
| `src/sim/playerInventory.ts`, `playerQuests.ts`, `playerHealth.ts` | Gear, consumables and shops; quest status, turn-ins and kill counts; damage, death and respawn |
| `src/sim/skillCast.ts`, `skillRelease.ts`, `warriorSkills.ts`, `mageSkills.ts`, `archerSkills.ts`, `heldSkills.ts`, `skillHits.ts` | Arch Sigma skills: key press to wind-up (`skillCast`), what each class's skills do when they go off, Skyfall and the Aether Beam (`heldSkills`), and hit shapes, damage rolls and kill credit (`skillHits`) |
| `src/sim/invariants.ts` | Dev and test only: `checkSimulationInvariants` runs at the end of every tick and throws on an impossible hero (bad numbers, out of bounds, stuck in a collider, duplicated gear). Compiled out of the built game |
| `src/sim/mobs.ts` | 31+ monster configs (5× HP, 2× DMG), unpredictable dashes/hops, ranged & special attacks, Crag Hopper ground slam, elemental hit debuffs |
| `src/sim/fieldJournal.ts` | Persistent `FieldJournal` state (discovered waystones, pinned waypoint, mob defeat counts, hunts, seals, `openedChests`, `revealed` base64 bitset of uncovered 4×4-tile map cells with `stampReveal`/`isRevealed`) |
| `src/data/gearExpansion.ts` | Seven gap-filling class sets (Lv.21–81), 30 universal rings, pizza outpost rewards, and every expansion item's source (drops, Foundry shop, quest-only and boss-only lists) |
| `src/data/items.ts`, `lootRates.ts` & `src/data/frontierGear.ts` | Class-exclusive equipment, consumables, mob materials, standardized loot rates (1%/5% gear, 0.25%/2% `Sigma Trace`, 10% mob materials), rare storyline relics, 1st–3rd Tier Arch Sigma skill tables |
| `src/data/quests.ts`, `frontierQuests.ts` & `bracketQuests.ts` | Town quests, friendly talking-monster regional quests, Xenon Rift Gate chain, and 39 unique side quests filling Lv.51–60, Lv.61–70 and Lv.91–100 |
| `src/render/scene.ts` | Three.js 2.5D isometric renderer: owns the scene, camera and hero, and calls the modules below each frame |
| `src/render/terrain.ts`, `pondMeshes.ts`, `worldChunks.ts` | Ground, cliffs and water meshes; the `32×32` chunks that keep only the land near the hero in the scene |
| `src/render/props/` | 3D props by family; `worldProps.ts` puts every prop in its chunk and merges the static ones, `propKit.ts` holds the shared materials and geometries |
| `src/render/mobVisuals.ts`, `npcFigures.ts`, `trainingDummies.ts`, `snailMount.ts`, `billboard.ts`, `outline.ts` | Figures: monsters, townsfolk, dummies, the snail; how sprites face the camera; the black outline on 3D props |
| `src/render/combatEffects.ts`, `levelUpFx.ts`, `projectileVisuals.ts`, `particlePool.ts`, `dropVisuals.ts`, `gateVisuals.ts`, `ambience.ts` | Skill and hit flashes, radiant golden-white level-up pillars and rings, shots and warning rings, capped particles, ground loot, the guarded gates, idle world motion and biome motes |
| `src/render/camera.ts` | 45° isometric camera (`CAMERA_YAW`), smooth follow, movement-skill anti-dizzy lock |
| `src/assets/` | Procedural pixel-art sprite sheets (`playerSprites.ts`, `mobSprites.ts`, `tileTextures.ts`, `heroAnimation.ts`, `courtyardArt.ts`) |
| `src/ui/hud.ts` & `src/ui/hudHost.ts`, `hudHtml.ts` | `HudController` creates the panels and forwards to them; `HudHost` is all a panel may ask of the HUD; the page structure |
| `src/ui/inventoryPanel.ts`, `itemTooltip.ts`, `characterSheet.ts`, `questLog.ts`, `npcDialog.ts`, `settingsPanel.ts`, `mainMenu.ts`, `adminConsole.ts`, `debugPanel.ts` | Dialogs: `[I]` Equipment/Bag with Before→After diffs, `[K]` Stats/Arch Sigma Skills (+1/+5/+10), quests, talk and shops, Settings + Apply bar, title menu, Admin Console, F3 |
| `src/ui/skillDock.ts`, `statusEffects.ts`, `bossBar.ts`, `nameplates.ts`, `combatFeed.ts`, `pinArrow.ts`, `textCache.ts`, `celebrations.ts`, `rankCelebration.ts`, `introCutscene.ts`, `introCutsceneArt.ts`, `introCutsceneMonsters.ts` | Always-on HUD pieces, 10-second fullscreen intro cutscene, and sparkling center-screen rank promotion banner |
| `src/audio/audioEngine.ts`, `zoneMusic.ts`, `celebrationAudio.ts` | Procedural Web Audio zone BGM, combat SFX, radiant level-up chime, rank-up fanfare, and intro cutscene sound cues |
| `src/styles/` | Stylesheets, listed in cascade order by `src/style.css` |
| `src/ui/minimap.ts` & `src/ui/fieldGuide.ts` | 45° diamond local minimap + zoomable/pannable diagonal World Map (pin arrow + admin double-click teleport) |
| `server/index.mjs` | Node 24 built-in `node:sqlite` auth/save/admin API + static bundle server (`admin`/`admin` account) |
| `tests/frontier.mjs` | Automated Vite SSR integration & route-walkability test suite (`npm test`) |
| `tests/third-job.mjs` | 3rd job skill mechanics: unlocks, real hit counts, venom caps, knockback, the Tidal Surge wave vs its hit area (`src/sim/tidalWave.ts`, shared with `src/render/skillVfx.ts`), ice centurion, homing ricochets, instant-contact beam and fallback, Inferno centring, the cursor-steered wing charge (mirrored sword orbit, trails, slash arcs), Skyfall flight |
| `tests/landmarks.mjs` | Ice Shrine room boss (wake, room combat, reset, saved win), the Mason's Tower, Saltwatch Outpost and their quest lines |
| `tests/unit/*.test.ts` | Vitest unit tests (`npm run test:unit`): fast, deterministic pins on progression, gear slots, world layout, map sampling and player stats. Stub `Math.random` and `performance.now` |
| `scripts/check-architecture.mjs` | `npm run check:arch`: layer boundary, monolith ceilings, the 450-line limit, and matching constitution blocks. Baseline in `scripts/architecture-baseline.json` (ceilings only go down: `--ratchet`) |
| `scripts/verify-smoke.mjs` | `npm run verify:smoke`: headless Chromium on `dist/`, guest hero, scripted movement / jump / panels / journal, seeded input fuzz, reload and resume. Then, as a made-up admin on an in-memory fake server, it trades at a shop and uses the Admin Console. Fails on any console or page error or a soft-lock. Replay with `SMOKE_SEED=<n>` |
| `scripts/compare-slice.mjs` | `npm run verify:slice`: for extractions. Builds the code before and after, plays the same frozen, seeded tour through both and fails if any panel, mesh, pixel or the built stylesheet differs |
| `scripts/lib/` | Shared by the two checks above: browser and build server (`headless.mjs`), fake game server (`fakeBackend.mjs`), shop and Admin Console checks (`shopAndAdmin.mjs`), frozen game clock and scene census (`frozenPage.mjs`), the tour (`sliceTour.mjs`) |
| `knip.json` | `npm run lint:dead-code`: unused files and exports. `tests/loadedByIntegrationSuites.ts` lists the exports only the `.mjs` suites use |
| `scripts/verify.mjs` | `npm run verify` / `npm run verify:fast`: runs every gate in order and prints a summary |

---

## 3. World Layout (`1030 × 563`, `WORLD_LAYOUT = 5`)

> **Coordinate shift:** everything `map.ts` builds before `padWest()` (`worldTerrain.ts`, `pondsAndCoast.ts`, `homeProps.ts`, `wildProps.ts`, `worldNpcs.ts`, `worldRegions.ts`), `landmarks.ts`, `xenonTerrain.ts` and `silkRoad.ts` is still authored in the legacy `854`-wide space. At the end of the build `padWest()` moves every tile, prop, NPC, settlement, waystone and pond `WEST_PAD = 176` tiles east (`src/sim/worldLayout.ts`), and `buildHotDogKingdom()` fills the freed `x < 176` strip. Raw world coordinates used at runtime (mob spawns, field-guide labels, quest text, tests) need `+ WEST_PAD`; build-time code uses `legacyWorldX` / `legacyZoneAt`. Saves at layout 4 migrate by `+176` on x. The bands below give legacy x values.

- **Hot Dog Kingdom (`x = 0..176`, `z ≈ 46..398`, `Lv.85–95`)**: top-left of the map, past Glacier Ridge, joined by a mustard causeway at `z ≈ 200`. Capital **Royal Frankfurt** (safe town, centre `x=124, z=214`), Stale Bun Hollow (abandoned), the Grillfields, the Crags and the **Throne Grill** (`x=62, z=96`, King Frankfurt the Everlasting, Lv.95 boss). Map labels are red. Built in `src/sim/hotDogKingdom.ts`; half the walkable area of the Xenon Expanse (checked in tests).

- **Floating Sky Archipelago (`z = 0..84`, `y ≈ 7.65–8.05`)**:
  - West: **Brineglass Reach** (`Lv.40–50`)
  - Center: **Aethermoor Ruins** (`Lv.14–18`, abandoned 100-year sky town) & **Storm Sanctuary** (`Lv.18–22`, Stratus Colossus)
  - East: **Dusk Orrery** (`Lv.50–60`, connected by ornate star-inlay bridges & crystal lamps)
  - Connected from top-right of Havenbrook via the twisting double-length sky staircase (`z = 77..114`, `x ≈ 252..274`).
- **Northern Mainland Band (`z = 112..204`)**:
  - West: **Glacier Ridge** (`Lv.7–11`)
  - Center: **Havenbrook Town** (Safe Town Hub, `x ≈ 160..280`)
  - East: **Obsidian Cinderlands** (`Lv.11–15`) & **Caldera of Ignis** (`Lv.14–18`, Ignis Rex)
- **Central Mainland Band (`z = 204..288`)**:
  - West: **Frostpeak Mountains** (`Lv.5–10`)
  - Center: **Training Meadow** (`Lv.1–3`, kept compact & densely decorated around spawn!)
  - East: **East Wilds** (`Lv.1–5`) & **Whispering Woods** (`Lv.6–10`)
- **Southern Silk Road (`z = 290..374`)**:
  - West → East: **Reed Lantern Ferry** (`Lv.16–20`), **Kingfisher Bamboo Grove** (`Lv.20–25`), **Cloudstep Tea Terraces** (`Lv.25–30`), **Vermilion Kilns** (`Lv.30–35`, Pilgrim Ezra's 3-quest Xenon Gate line), **Nine Bells Monastery** (`Lv.35–40`).
- **Alien Containment Wall (`z = ALIEN_Z = 384`) & Xenon Expanse (`z = 384..476`, `Lv.70–85+`)**:
  - Wall-top Alien Guards warn players ~10 player sizes away (`"Back up, you are not sigma enough to enter"`) and fire knockback plasma lasers (25% Max HP + Shock debuff) unless the player has unlocked the **Xenon Rift Gate** via `q_xenon_gate_3`.

- **World dressing (`src/sim/worldDressing.ts`)**: runs before `furnishRegions`; adds rocky plateaus with cliff rims, forest groves, three abandoned hamlets (Thistlewick, Old Rimehollow, Cinderreach Ruins) with a squatter each, and homeless drifters outside some towns. Sites are found by a seeded search that avoids roads, water, settlements, waystones and NPCs.

---

## 4. FPS & Performance Rules (Target: 140–165 FPS)

1. **Chunk Everything Static**: Never add hundreds of unculled individual meshes to the scene root. Static props belong in the `32×32` chunks (`src/render/props/worldProps.ts`, `src/render/terrain.ts`, culled by `src/render/worldChunks.ts`).
2. **Share Materials & Geometries**: In `src/render/props/`, reuse the kit's (`propKit.ts`) shared `MeshLambertMaterial` / `MeshBasicMaterial` and shared geometries across props. Do not instantiate new materials per loop iteration.
3. **Batch Repeated Detail Meshes**: `courtyardArt` geometries are merged into 1 single draw call per `32×32` chunk via `mergeGeometries`.
4. **Cap Dynamic Particles**: Keep `ParticlePool` (`src/render/particlePool.ts`) strictly capped (`<= 74` for ambient particles, `<= 90` for combat bursts). Avoid per-frame heap allocations in hot render loops.
5. **Avoid HUD DOM Thrashing**: In `src/ui/`, always diff strings (`TextCache`, signature caching like `lastDebuffSig`) before touching `.textContent` or `.innerHTML`, and range-cull floating mob/NPC nameplates (`<= 34–38` tiles).
6. **Pixel Filter Resolution**: Keep `renderer.setPixelRatio(1)` and scale the internal canvas buffer via `pixelScale` (`1x / 2x / 3x`) rather than expensive fullscreen post-processing shaders.

---

## 5. Art, Visual & World-Design Rules

- **32-Bit Pixel Art Identity**: Nearest-neighbor (`THREE.NearestFilter`) pixel textures, chunky low-poly silhouettes, and crisp black outlines (`addBlackOutline`) on 3D world objects.
- **No Straight Biome Cutoffs**: Always blend adjacent biome borders using multi-frequency sine/cosine curves + deterministic tile jitter (see `blendBorders` in `src/sim/silkRoad.ts`).
- **Climbable World**: Boulders (`boulder_large`), rock spires (`rock_spire`), rocks, pillars, broken fountains, stalls, food stands, flower carts, hay bales, statues, and chests should stay `standable: true` with climbable heights so players never get trapped and can scale landmarks.
- **Living RPG World**: Every town and hunting zone should feature interactive landmarks (Healing Shrines, Hidden Treasure Chests, Bounce Shrooms, Campfires, Notice Boards, Animals, Windmills, Biome Particles, Butterflies in lush areas).
- **Interactive Town Pets**: Dogs say `"Bark! Bark!"` normally with a rare (~12%) chance of deadpan human dialogue before snapping back to barking.

---

## 6. Gameplay & Naming Invariants

- **Class-Exclusive Equipment**: All armor/weapons/accessories (except rare universal storyline relics) MUST define `classReq: 'Warrior' | 'Mage' | 'Archer'` and enforce class-only equipping.
- **Rings & Gear Holders**: Heroes wear 5 rings (`ring1`–`ring5`) plus 1 `accessory`. Items with `slot: 'ring'` are universal jewellery (no `classReq`), fill the first free ring holder, never go into `accessory`, and are never worn twice. Ring stats stay modest (a fifth to a third of a same-level accessory; five regular rings add about 2–7% skill damage; budget in `src/data/gearExpansion.ts`). Holder lists, `emptyGear()` and save normalisation live in `src/sim/gearSlots.ts`.
- **Rare Equipment Drops**: Keep equipment drops rare (1% from regular monsters, 5% from all bosses) so collecting gear feels rewarding.
- **Sigma Naming Rule**: Do NOT put `"Sigma"` in generic items or skill names. Only these uses are allowed:
  1. The rare item **`Sigma Trace`** (`sigma_trace`),
  2. The **`Arch Sigma Skills`** tab/category title,
  3. Subtle storyline lore referencing **Traces of Sigma** and the **Master Sigma** (see [`LORE.md`](./LORE.md)),
  4. The **`Path of Sigma`** main quest line label (shown in red before each main-line quest title).
- **Progression Milestones**:
  - Skill slots unlock at **Lv.1 / Lv.4 / Lv.7 / Lv.10** (Slot 4 Ultimate: 15s cooldown, multi-hit, large VFX).
  - **Double Jump** unlocks at **Lv.10** (single jump only before Lv.10).
  - **2nd Arch Sigma Job Tier** unlocks at **Lv.15** (evolved, flashier versions of 1st-tier skills).
  - **3rd Arch Sigma Job Tier** unlocks at **Lv.35** (`THIRD_JOB_LEVEL`).
  - **Per-job skill points** (`src/sim/progression.ts`): every job tier has its own ranks (`player.skillRanks[tier-1]`) and unspent pool (`player.tierSp`). Skills start at rank 0 (locked) and unlock with the first point; a tab holds 40 points (4 × 10). SP fills the tabs in order (1st full at Lv.14, 2nd at Lv.28, 3rd at Lv.41, the rest banked for the reserved 4th). New heroes start with the Lv.1 point in the basic attack. A tier is only active when its basic attack (slot 0) is learned. `normalizeSkillTree` migrates legacy saves (one shared `skillLevels` + `sp`) on the client and the server. Double Jump and the Snail Mount are level unlocks, not SP.
- **Swimming & Hazards**: Water allows smooth walking/swimming (never teleports to spawn!). Lava deals 4% Max HP/s while submerged and applies a 3s post-exit Burn debuff (`0.1%–1%` Max HP/s + fire particles).
- **Debuffs UI**: Active debuffs display as 1 symbol icon each directly above the skills bar with a hover tooltip showing description and remaining time.
- **Lore Canon**: See [`LORE.md`](./LORE.md) — **Jesus is the true Master Sigma** (on the heroes' side, source of all Traces of Sigma). Keep early-game references subtle and tasteful.
