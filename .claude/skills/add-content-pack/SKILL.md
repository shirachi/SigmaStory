---
name: add-content-pack
description: "Checklist of every file to touch when adding a new zone, boss, quest chain or gear set to SigmaStory, following the hotDogKingdom / frontier / pizzaOutpost pattern so nothing lands in a frozen monolith."
argument-hint: "<zone | boss | quests | gear> <name>"
user-invocable: true
allowed-tools: Read, Grep, Glob, Edit, Write, Bash(git status*), Bash(git diff*), Bash(npm run verify), Bash(npm run verify:fast), Bash(npm run check:arch), Bash(npm run typecheck), Bash(npm run test:unit), Bash(npm test), Bash(npm run build)
---

# Add Content Pack

A content pack is a new zone, boss, quest chain or gear set. Each one lives in **its own new modules** and is wired into the shared files with one import and one line. Read `AGENTS.md` (world layout, FPS and art rules) and `LORE.md` (names, dialogue, the "Sigma" naming rule) first.

Reference packs to copy from:

| Pack | Sim / data | Art | Tests |
|---|---|---|---|
| Hot Dog Kingdom (zone, mobs, boss, gear) | `src/sim/hotDogKingdom.ts`, `src/data/hotDogGear.ts` | `src/assets/hotDogSprites.ts` | `tests/frontier.mjs` |
| Frontier (two zones, bosses, gear, quests) | `src/sim/frontierMap.ts`, `src/sim/frontierCombat.ts`, `src/data/frontierGear.ts`, `src/data/frontierQuests.ts` | `src/assets/frontierSprites.ts` | `tests/frontier.mjs` |
| Pizza Outpost (settlement, NPCs, quest line) | `src/sim/pizzaOutpost.ts`, `src/data/pizzaQuests.ts` | `src/render/pizzaArt.ts`, `src/assets/pizzaSprites.ts` | `tests/places.mjs` |
| Ice Shrine (interior, room boss, quest line) | `src/sim/iceShrine.ts`, `src/data/placeQuests.ts` | `src/render/placeLandmarks.ts`, `src/assets/placeSprites.ts` | `tests/landmarks.mjs` |
| Gear expansion (sets, rings, sources) | `src/data/gearExpansion.ts`, `src/sim/gearSlots.ts` | `src/assets/itemIcons.ts`, `src/assets/itemLook.ts` | `tests/frontier.mjs` |

## Rules that apply to every pack

- **New modules only, each under 450 lines.** The frozen monoliths (`scene.ts`, `hud.ts`, `map.ts`, `player.ts`, `style.css`) get the wiring line and nothing else. `npm run check:arch` enforces both.
- **Layer boundary.** Anything under `src/sim/` or `src/data/` imports no renderer, UI, asset, audio or Three.js code. A number both a hit test and its visual need goes in a pure `src/sim/` module (`tidalWave.ts` pattern).
- **Stable ids.** Props, NPCs, quests and items get fixed, prefixed ids (`pizza-…`, `q_town_pizza_1`). Saves store them.
- **The big shared files are locked.** `mobs.ts`, `items.ts`, `types.ts`, `itemIcons.ts` and 13 others may only shrink (`grandfathered` in `scripts/architecture-baseline.json`). Where a step below adds rows to one of them, put the rows in your pack's own module and spread them in. Make room for the wiring lines by first moving one self-contained block out.
- **Do not shift the spawn seed.** `spawnPack` in `src/sim/mobs.ts` shares one LCG. Add new packs at the **end** of the list, and clear a new place's footprint with the final filter, never by rejecting spawns mid-list (see `spawnSurvey` and `PLACE_FOOTPRINTS`).
- **Saves.** A new per-character flag goes in the journal (`src/sim/fieldJournal.ts`, `restoreJournal`) and must survive `exportSavePayload` → JSON → `applySavePayload`. Old saves without it must load.
- **Naming.** Only `Sigma Trace`, `Arch Sigma Skills` and the `Path of Sigma` label may use the word "Sigma".

## Zone or settlement

1. `src/sim/<pack>.ts` (new): terrain, props, NPCs, safe zone, waystone. Export one `build<Pack>(world, zoneAt)`.
2. `src/sim/map.ts`: one import and one call next to `buildHotDogKingdom`. A new zone also needs its bounds in `src/sim/zones.ts` (`getZoneInfoAt`).
3. `src/sim/types.ts`: new `PropKind` / `MobKind` / zone id members.
4. `src/sim/zoneProgression.ts`: an entry in `ZONE_PROGRESSION` at the right level, with a walkable centre.
5. `src/ui/fieldGuide.ts`: the world-map label (`AREA_LABELS`).
6. `src/audio/zoneMusic.ts`: distinct zone music.
7. `src/sim/regionScenery.ts`, `src/sim/architecture.ts`, `src/render/regionalBuildings.ts`: only if the zone uses regional scenery or building styles.
8. Art: `src/render/<pack>Art.ts` (new) for prop geometry, wired by one `??` in the prop loop of `src/render/props/worldProps.ts`. Shared materials, black outlines, props inside the 32×32 culled chunks, rocks and crates `standable: true`, nothing on water, biome borders feathered.
9. Fast travel: if the zone is gated, refuse its waystones while the gate is shut (`src/sim/hotDogGate.ts`).

## Mobs and bosses

1. `src/sim/types.ts`: `MobKind`.
2. `src/sim/mobs.ts`: `MOB_CONFIGS` entry and a `spawnPack` at the end of the list. Boss HP is 7× the region's toughest monster.
3. `src/sim/bossPhases.ts`: phases at 70 / 50 / 30 %, roar invulnerability, adds, reset on leash. Combat helpers in a new `src/sim/<pack>Combat.ts` if they are more than a few lines.
4. `src/assets/<pack>Sprites.ts` (new), registered in `src/assets/mobSprites.ts`.
5. `src/data/items.ts` → `MOB_LOOT_TABLES`: drops. Boss-only gear appears in boss tables only.
6. `src/sim/fieldJournal.ts`: bestiary, hunts and seals if the boss has one.

A new boss takes two rows in `src/sim/bossPhases.ts`: the region's regular monsters in `BOSS_REGION_MOBS` (a boss with `maxHp: 0` in `MOB_CONFIGS` must have this row), and its phases in `BOSS_ENCOUNTERS`, built with `fourPhases([...])` from existing mechanics. Copy the `frank_king` rows.

### Rules the code cannot say

- `src/sim/bossPhases.ts` must not import `mobs.ts` or `player.ts`: `mobs.ts` loads it first and hands it `createMob` through `setBossAddFactory`.
- Place or remove props in a step that runs after `padWest()` and after every older prop has its id. Saves refer to prop ids by number, so renumbering them breaks old saves.
- Landmark modules such as `iceShrine.ts` import types, never `map.ts`, which imports them.
- Monster footing is sampled against the world before landmarks are added, so a new place never shifts where other regions' monsters spawn.

## Quest chain

1. `src/data/<pack>Quests.ts` (new): the steps. Town lines use the `Step` shape and `line()` helper from `src/data/townQuests.ts`; register with one spread there or in `src/data/quests.ts`.
2. NPC givers: in the pack's sim module, or `src/sim/townQuestNpcs.ts` for town folk. Giver ids must match.
3. Every kill or deliver target must spawn in the quest's zone and drop the item.
4. Main-line steps (`src/data/mainQuests.ts`) only when asked: 5–7 per 7 levels, 2× XP, auto-accept.
5. Rewards: `items` / `rewardByClass`. Quest-only gear must not be in any loot table, shop or chest.

## Gear set, weapon or accessory

1. `src/data/<pack>Gear.ts` (new) or `src/data/gearExpansion.ts`: items for Warrior, Mage and Archer, on the existing stat curve (`level-monotonic gear tiers` test).
2. `src/data/items.ts`: one spread into the item list; loot table or shop entry for its source.
3. `src/assets/itemIcons.ts` and `src/assets/itemLook.ts`: a distinct icon and a visible look for every item. The hero must stay inside the sprite frame in every pose.
4. Slots: rings use `ring1`–`ring5`, accessories the single `accessory` slot (`src/sim/gearSlots.ts`).
5. Run the `/balance-check` skill on anything that changes damage, crit or defence totals.

## Tests and verification

- Unit test (`tests/unit/`) for any new pure logic: formulas, budgets, save migration.
- Integration assertions in the matching suite (`tests/frontier.mjs`, `tests/places.mjs`, `tests/landmarks.mjs`): props placed, NPCs present, quest targets spawn, sources correct, save round trip, spawn counts unchanged elsewhere.
- Update pinned counts that changed on purpose (quests, townsfolk, buildings, item looks) and say so in the commit message.
- New map content moves the map fingerprint in `tests/unit/map.world.test.ts`, and a new mob near the training yard or East Wilds can move the world trace. Regenerate with `SIGMA_DUMP_PINS=<dir> npm run test:unit` and copy the dumped values into `tests/unit/pins/`; never hand-edit a hash. Check first that only the sections you meant to change moved.
- `AGENTS.md` architecture map: one row per new module.
- Finish with `npm run verify` (the `verify-game` skill). Then look at the new content in the game: the automated checks do not judge art.
