# SigmaStory Feature Map
The living index of every game system: which files own it, how to reach it in the game, and what it looks like when it works.
**Whenever you add, move, or split a game system, you must update `docs/FEATURE_MAP.md` in the same commit.**

## How to reach things quickly

- **Keys** below are the defaults in `src/input/keybinds.ts`; players can rebind most of them in `[Esc]` → Settings.
- **Where am I?** `[F3]` shows coordinates, tile and zone id, with a Copy button.
- **Admin shortcuts** need an admin account. `[F9]` opens the Admin Console: *Warp Now* goes to any waystone named below, *Level +1 / +5 / +10* and *Give Items* set up a hero. Double-clicking the World Map warps to that spot.
- **Without an admin account**, headless tests build any hero or place they need: see `scripts/verify-smoke.mjs` and `tests/unit/helpers/hero.ts`.

## Engine and screen

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| App start and frame loop | `src/main.ts`, `src/render/framePacing.ts` | Open the game | The title menu appears, then the world runs at the chosen frame cap with no console errors |
| Core 3D scene | `src/render/scene.ts`, `src/render/worldChunks.ts`, `src/render/staticBatches.ts`, `src/render/outline.ts`, `src/render/billboard.ts` | Start a hero and walk | The world draws around the hero with black outlines, distant chunks drop out unseen, and no canvas area is blank |
| Camera | `src/render/camera.ts`, `src/render/hitFeedback.ts`, `src/sim/viewMetrics.ts` | Walk; cast a movement skill or land a critical/heavy hit | A fixed 45° view follows smoothly, holds still during leaps and dashes, and delivers 35–48ms hit-stop with directional micro-shake on crits and heavy impacts |
| Ground, water and cliffs | `src/render/terrain.ts`, `src/render/terrainAtlas.ts`, `src/render/pondMeshes.ts`, `src/assets/tileTextures.ts`, `src/assets/hotDogTiles.ts`, `src/assets/silkRoadArt.ts` | Walk across any biome border | Pixel tiles with feathered borders, inked cliff edges and drifting water or lava |
| 3D props and buildings | `src/render/props/worldProps.ts`, `src/render/props/propKit.ts`, `src/render/props/nature.ts`, `src/render/props/buildings.ts`, `src/render/props/ruinsAndAliens.ts`, `src/render/props/townFurniture.ts`, `src/render/props/monuments.ts`, `src/render/courtyardArt.ts`, `src/render/regionalBuildings.ts`, `src/render/regionScenery.ts`, `src/render/placeProps.ts`, `src/render/placeLandmarks.ts`, `src/render/pizzaArt.ts` | Walk through Havenbrook, then any wild area | Every prop has a black outline, casts no flicker, and sits where its collision is |
| Figures and sprites | `src/render/mobVisuals.ts`, `src/render/spriteFlashShader.ts`, `src/render/npcFigures.ts`, `src/render/trainingDummies.ts`, `src/assets/mobSprites.ts`, `src/assets/frontierSprites.ts`, `src/assets/hotDogSprites.ts`, `src/assets/pizzaSprites.ts`, `src/assets/placeSprites.ts`, `src/assets/pixelArt.ts`, `src/sim/mobSizes.ts` | Stand near monsters, townsfolk or the training dummies | Crisp sprites face the camera, pulse with warning flashes and ground rings during enemy wind-ups, flash with elemental tints on impact, and dummies bend and spring back |
| Weather, day and night, idle motion | `src/render/worldWeather.ts`, `src/render/ambience.ts`, `src/render/particlePool.ts`, `src/data/regionAmbience.ts`, `src/sim/worldClock.ts` | Wait outdoors across any of the 10 regions; read the clock by the minimap | Light changes with the hour, 10 region-specific overlays (leaves, snow, embers, dust, rain, starlight, sea spray, rift spores) drift smoothly, windmills and bells move, and particles stay capped |

## Hero

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| Player movement and double jump | `src/sim/player.ts`, `src/sim/playerMotion.ts`, `src/sim/mapCollision.ts`, `src/input/inputManager.ts`, `src/input/keybinds.ts` | `[W][A][S][D]` or arrows to move, `[Space]` to jump (120ms coyote time, 135ms jump buffer). Double jump from Lv.10: `[Space]` again in the air | Screen-aligned movement slides along walls, climbs rocks and swims; early or ledge-edge jumps buffer smoothly; the second jump adds a forward burst; below Lv.10 there is only one jump |
| Giant Snail Mount | `src/sim/playerMount.ts`, `src/render/snailMount.ts` | `[N]`, from Lv.10 | The snail walks on, speed doubles, three jumps are available, skills are locked; `[N]` again hops off |
| Hero look and class art | `src/assets/heroArt.ts`, `src/assets/classSprites.ts`, `src/assets/heroAnimation.ts` | Character creation; equip gear in `[I]` | The hero on screen wears what is equipped, in all eight directions |
| Hero creation, stats and levels | `src/sim/newPlayer.ts`, `src/sim/playerStats.ts`, `src/sim/progression.ts`, `src/sim/xpTables.ts`, `src/ui/characterSheet.ts` | `[K]` | A level-up gives 1–100 progression, AP and per-job SP on the unified XP tables; spending a point updates the sheet at once |
| Level-up burst and rank promotion | `src/render/levelUpFx.ts`, `src/ui/rankCelebration.ts`, `src/ui/celebrations.ts`, `src/audio/celebrationAudio.ts`, `src/styles/9-celebrations.css` | Level up; cross a 10-level rank threshold | A golden-white radiant light pillar and chime burst from the hero on every level-up; every rank promotion opens a sparkling center-screen crest tab |
| Intro cutscene ("I WILL BE SIGMA!") | `src/ui/introCutscene.ts`, `src/ui/introCutsceneArt.ts`, `src/ui/introCutsceneMonsters.ts`, `src/ui/celebrations.ts`, `src/audio/celebrationAudio.ts` | Finish character creation and enter the world | A 10-second fullscreen cutscene plays showing game monsters swarming the hero before a radiant burst blasts them away; `[Esc]` / `[Space]` skips |
| Damage, death and respawn | `src/sim/playerHealth.ts`, `src/ui/statusEffects.ts` | Let a monster hit you, or swim in lava in the Obsidian Cinderlands | HP falls, a debuff icon with a timer shows above the skill bar, death opens a 5-second respawn screen, and the hero returns to Training Meadow |

## Arch Sigma skills and combat

Skill slots: 1 = `[J]`, `[Z]` or left click; 2 = `[X]`, `[1]` or right click; 3 = `[2]`; 4 = `[3]`. Put points in with `[K]`.

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| Casting and hits (all jobs) | `src/sim/skillCast.ts`, `src/sim/skillRelease.ts`, `src/sim/skillHits.ts`, `src/sim/heldSkills.ts`, `src/ui/skillDock.ts`, `src/assets/skillIcons.ts` | Any skill key (135ms recovery input buffer); hold to auto-cast | The hero winds up toward the cursor without dropping inputs during recovery, damage numbers arc outward, and the slot shows its cooldown |
| 1st Job skills | `src/data/items.ts`, `src/sim/warriorSkills.ts`, `src/sim/mageSkills.ts`, `src/sim/archerSkills.ts` | Lv.1. Slots unlock at Lv.1 / 4 / 7 / 10 | Warrior *Sword Slash*, Mage *Arcane Bolt*, Archer *Quick Shot* and three more each |
| 2nd Job skills | `src/data/items.ts`, `src/sim/warriorSkills.ts`, `src/sim/mageSkills.ts`, `src/sim/archerSkills.ts` | Lv.15: learn the tier's basic attack in `[K]`, then activate the tier | Evolved versions, such as *Crimson Greatslash*, *Astral Lance* and *Starlight Piercer* |
| 3rd Job skills | `src/data/items.ts`, `src/sim/heldSkills.ts`, `src/sim/tidalWave.ts`, `src/sim/warriorSkills.ts`, `src/sim/mageSkills.ts`, `src/sim/archerSkills.ts` | Lv.35: same steps in the 3rd tab | Deals 400–700% of player base damage across the slot and ranks: *Aether Beam*, *Tidal Surge*, *Iron Bastion*, *Skyfall Arrow Ring* |
| 4th Job skills | `src/data/fourthJob.ts`, `src/sim/fourthCombat.ts`, `src/sim/heldSkills.ts`, `src/render/fourthVfx.ts`, `src/render/celestialArt.ts`, `src/render/solstice.ts`, `src/render/pixelSpells.ts`, `src/render/sovereignArt.ts`, `src/render/relicArt.ts`, `src/audio/fourthSounds.ts` | Lv.60, learn slot one in the fourth tab of [K] and activate it | Three final branches. Hold the basic for continuous attacks. Skyfall Citadel locks a screen-sized field to the planted arrow. The other ultimates use live camera bounds. Solstice Wyrm walks on supported terrain. Elemental Reign impact shake follows the screen shake setting. Test with `tests/unit/fourthJob.test.ts` |
| Readability and rank guardians | `src/styles/10-readability.css`, `src/ui/rankGuardians.ts`, `src/ui/inventoryPanel.ts` | Promote a rank, hover a bag item, try gear above the hero level | Animated guardians, enlarged type, scrollable comparisons and a dismissible warning |
| Skill effects | `src/render/skillVfx.ts`, `src/render/castArt.ts`, `src/render/elementalArt.ts`, `src/render/combatEffects.ts`, `src/render/projectileVisuals.ts` | Cast any skill | The effect covers exactly the area that hits |
| Monsters | `src/sim/mobs.ts`, `src/sim/frontierCombat.ts` | Any zone except towns and the Training Meadow | Monsters roam their zone, chase, use special attacks and drop loot |
| Boss phases | `src/sim/bossPhases.ts`, `src/ui/bossBar.ts` | *Warp Now* to Caldera of Ignis (Ignis Rex), Storm Sanctuary (Stratus Colossus), Xenon Octopus Castle, or walk to the Throne Grill (x=62, z=96) | A boss bar shows four phases; at 70 / 50 / 30% HP the boss roars, is briefly invulnerable and changes pattern |
| Combat messages and nameplates | `src/ui/combatFeed.ts`, `src/ui/nameplates.ts`, `src/styles/2-combat-hud.css`, `src/styles/9-celebrations.css` | Fight anything | Multi-hit attacks display MapleStory-style stacked ascending damage lines per target with crit pop-scaling and distinct elemental/skill vs basic colors; pickup feed, DPS meter, and nameplates update cleanly |

## Items, quests and people

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| Inventory and five ring slots (`ring1`–`ring5`) | `src/sim/playerInventory.ts`, `src/sim/gearSlots.ts`, `src/ui/inventoryPanel.ts`, `src/ui/itemTooltip.ts` | `[I]` or `[Tab]`; click an item. `[Q]` and `[R]` drink potions | Gear shows a before → after comparison; a ring fills the first free holder, no ring is worn twice, and a sixth is refused |
| Item and gear catalogue and loot rates | `src/data/items.ts`, `src/data/lootRates.ts`, `src/data/frontierGear.ts`, `src/data/gearExpansion.ts`, `src/data/hotDogGear.ts`, `src/assets/itemIcons.ts`, `src/assets/itemLook.ts` | `[F9]` → *Give Items*, or any shop | Every item has an icon and a price, only its own class can wear class gear, and loot rates enforce 1%/5% gear, 0.25%/2% Sigma Trace, 15% main-quest drops, and 10% mob materials |
| Loot on the ground, destructibles and water rocks | `src/render/dropVisuals.ts`, `src/sim/world.ts`, `src/sim/worldInteractables.ts`, `src/data/regionLore.ts`, `src/sim/waterRocks.ts`, `src/render/waterRockVisuals.ts` | Defeat a monster, strike a crate/barrel, press `[E]` at a lore inspectable, or press `[E]` at shoreline rocks by any pond or river | Crates/barrels shatter into loot; inspectables show lore; 10–15 varied shoreline rocks per pond/river can be picked up (`[E]` to float beside hero), thrown at the cursor (`[E]` again) for ripples, waves and big splashes, and respawn after 1 hour |
| Quests and Path of Sigma | `src/sim/playerQuests.ts`, `src/sim/mainLine.ts`, `src/sim/mainQuestNpcs.ts`, `src/data/mainQuests.ts`, `src/data/quests.ts`, `src/data/townQuests.ts`, `src/data/frontierQuests.ts`, `src/data/placeQuests.ts`, `src/data/pizzaQuests.ts`, `src/data/bracketQuests.ts`, `src/ui/questLog.ts`, `src/ui/questHtml.ts` | `[V]` for the log; `[E]` beside someone with a mark over their head | Path of Sigma starts with a new hero and shows a red label; kills count up, turn-ins pay per the XP table, and the next quest opens at its level |
| Townsfolk, dialogue and shops | `src/ui/npcDialog.ts`, `src/sim/worldNpcs.ts`, `src/sim/townQuestNpcs.ts`, `src/sim/regionalDialogue.ts` | `[E]` beside a person | A dialogue opens with that person's lines, quests or shop, and buying changes gold and bag |
| Houses and rooms | `src/sim/interiors.ts`, `src/sim/placeHouses.ts`, `src/sim/travellerHomes.ts`, `src/render/roomScenery.ts` | `[E]` at a door; `[E]` at the exit | The room loads with its residents and music, and leaving puts the hero back at the same door |
| Hunts, seals and Field Journal | `src/sim/fieldJournal.ts`, `src/ui/fieldGuide.ts` | `[B]` | Hunts track kills and pay out, seals can be claimed, and progress survives a reload |

## Regional zones

Waystones are the *Warp Now* names. Coordinates are what `[F3]` shows.

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| Building the world | `src/sim/map.ts`, `src/sim/worldLayout.ts`, `src/sim/worldBands.ts`, `src/sim/tilePainter.ts`, `src/sim/worldTerrain.ts`, `src/sim/pondsAndCoast.ts`, `src/sim/propPlacer.ts`, `src/sim/wildProps.ts`, `src/sim/worldDressing.ts`, `src/sim/regionScenery.ts`, `src/sim/architecture.ts`, `src/sim/placeTools.ts` | Loads at start | The 1030 × 563 world matches the pins in `tests/unit/map.world.test.ts` |
| Zone names and route | `src/sim/zones.ts`, `src/sim/zoneProgression.ts` | Cross a border | The zone label by the minimap changes, and the map recommends the next area |
| Havenbrook Town (safe) | `src/sim/worldTerrain.ts`, `src/sim/homeProps.ts`, `src/sim/worldNpcs.ts`, `src/sim/townQuestNpcs.ts` | `[T]` (3-minute cooldown), or the waystone (x=540, z=158) | Shops, inn and forge can be entered, and no monsters come in |
| Training Meadow (Lv.1–3, safe) | `src/sim/trainingGrounds.ts`, `src/sim/homeProps.ts` | New heroes start here (x=536, z=242) | Dummies react to hits and show damage |
| East Wilds, Whispering Woods and Hollowvale (Lv.1–11) | `src/sim/worldTerrain.ts`, `src/sim/wildProps.ts`, `src/sim/worldRegions.ts` | Waystones *East Wilds* (x=657), *Whispering Woods* (x=864), *Hollowvale Hamlet* (x=996) | Slimes and goblins, then haunted forest, then the cult village |
| Frostpeak and Glacier Ridge (Lv.5–11) | `src/sim/worldTerrain.ts`, `src/sim/wildProps.ts`, `src/sim/iceShrine.ts` | Waystones *Frostpeak Mountains* (x=400, z=242), *Glacier Ridge* (x=348, z=152); Ice Shrine at x=228, z=232 | Snow ground and climbable ledges; talking to the cursed resident in the shrine wakes Rimebound Yaroslav |
| Obsidian Cinderlands and Caldera of Ignis (Lv.11–18) | `src/sim/worldTerrain.ts`, `src/sim/wildProps.ts`, `src/sim/cinderTower.ts` | Waystones *Obsidian Cinderlands* (x=715, z=154), *Caldera of Ignis* (x=961, z=154) | Lava burns swimmers, the Mason's Tower can be entered, and Ignis Rex guards the caldera |
| Aethermoor Ruins and Storm Sanctuary (Lv.14–22) | `src/sim/worldTerrain.ts`, `src/sim/wildProps.ts` | Climb the stairs from waystone *Twisting Sky Staircase Base* (x=577, z=112) | Floating islands over open sky; falling off returns the hero to spawn |
| Southern Silk Road (Lv.16–40) | `src/sim/silkRoad.ts` | Waystones *Reed Lantern Ferry*, *Kingfisher Grove*, *Cloudstep Tea Terraces*, *Vermilion Kilns*, *Nine Bells Monastery* (z ≈ 321–334) | Five districts along one road, blending into each other, with Kilnmaster Su and the Keeper of Nine Bells |
| Brineglass Reach (Lv.40–50) | `src/sim/frontierMap.ts`, `src/sim/frontierCombat.ts`, `src/sim/saltwatch.ts` | Waystone *Brineglass Reach* (x=447, z=49) | Salt-glass isles, a safe market, Saltwatch Outpost (x=374, z=66) and the Pearl Regent |
| Dusk Orrery (Lv.50–60) | `src/sim/frontierMap.ts`, `src/sim/frontierCombat.ts`, `src/sim/goldenBell.ts` | Waystone *Dusk Orrery* (x=737, z=48) | Star-inlay bridges, the rocking golden bell, and the Last Astronomer |
| Xenon Expanse (Lv.70–85+) | `src/sim/xenonTerrain.ts`, `src/sim/worldRegions.ts`, `src/render/gateVisuals.ts` | Waystones *Xenon Expanse* (x=609, z=398), *Zephira Alien Colony*, *Xenon Octopus Castle*. On foot: finish Pilgrim Ezra's Xenon Gate quests at Vermilion Kilns | The wall guards shoot heroes without the passkey; with it the gate opens onto alien turf |
| Hot Dog Kingdom (Lv.85–95) | `src/sim/hotDogKingdom.ts`, `src/sim/hotDogGate.ts`, `src/render/gateVisuals.ts` | Waystones *Hot Dog Kingdom Gate* (x=159, z=200), *Royal Frankfurt* (x=131, z=214). On foot: finish the Zephira quest line, then go west from Frostpeak | Two giant guards cross swords until the line is done, then step aside; King Frankfurt waits at the Throne Grill |
| Pizza Outpost (Lv.82–90, safe) | `src/sim/pizzaOutpost.ts`, `src/data/pizzaQuests.ts`, `src/render/pizzaArt.ts` | Admin: double-click the World Map at x=127, z=377. On foot: the south-east rim of the Hot Dog Kingdom | Bandaged pizza folk, huts and a lookout; hot dog monsters stay out |
| Landmarks and settlements | `src/sim/landmarks.ts`, `src/render/placeLandmarks.ts` | Walk to any town or landmark | Monsters never spawn inside a settlement |

## Map, sound, settings and accounts

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| Field Guide World Map and minimap | `src/ui/fieldGuide.ts`, `src/ui/minimap.ts`, `src/ui/pinArrow.ts`, `src/sim/exploration.ts` | `[M]` cycles small map → big map → World Map; `[B]` opens the journal. Drag to pan, double-click to pin | The diamond minimap turns with the 45° view, unexplored land stays dark, and a pin shows an arrow until the hero arrives |
| HUD and panels | `src/ui/hud.ts`, `src/ui/hudHost.ts`, `src/ui/hudHtml.ts`, `src/ui/textCache.ts`, `src/style.css`, `src/ui/parchment.css`, `src/styles/` | Always on | Bars and text update without flicker, and only one dialog is open at a time |
| Audio and zone music | `src/audio/audioEngine.ts`, `src/audio/zoneMusic.ts` | Start a hero, then cross zones; volume in `[Esc]` | Each zone has its own tune, night slows it, rooms use the indoor tune, and sliders change volume at once |
| Settings and display | `src/ui/settingsPanel.ts`, `src/displaySettings.ts` | `[Esc]` | Keys, audio, frame cap, pixel scale and brightness apply and survive a reload |
| Title menu, sign-in and cloud save | `src/ui/mainMenu.ts`, `src/api/client.ts`, `server/index.mjs`, `src/sim/world.ts`, `src/sim/saveSchema.ts` | The title menu; saves every 60 seconds and after most changes | Versioned schema validation (`schemaVersion: 1`) migrates legacy saves and sanitizes damaged stats, bags, gear and quests without corrupting test or cloud saves |
| Admin Console | `src/ui/adminConsole.ts`, `src/ui/adminItemPanels.ts`, `src/ui/adminItems.ts` | `[F9]` as an admin, or the Admin button in the menu | Lists accounts, edits level, gold, points and items, saves to the database and warps; other accounts get nothing |
| Debug overlay | `src/ui/debugPanel.ts` | `[F3]` | Shows position, tile, zone, hero stats and FPS; Copy puts them on the clipboard |
| Simulation loop and shared types | `src/sim/world.ts`, `src/sim/types.ts` | Always on | Runs at exactly 60 ticks a second whatever the frame rate |

## Guardrails

| System | Owning files | How to reach it | What "working" looks like |
|---|---|---|---|
| Runtime invariants | `src/sim/invariants.ts`, `tests/invariants.test.ts` | Automatic under `npm run dev`, the unit tests and the integration suites; not in the built game | Impossible hero state stops the tick with an error naming the value, the place and the fix |
| Full gate | `scripts/verify.mjs`, `scripts/check-architecture.mjs`, `scripts/verify-smoke.mjs`, `scripts/architecture-baseline.json` | `npm run verify` | Every step prints PASS |
| Check before every commit | `.githooks/pre-commit`, `.githooks/pre-merge-commit`, `scripts/verify.mjs` | Automatic on `git commit`; `npm install` switches it on | A commit that breaks a rule is refused, with the reason |
| Lint | `eslint.config.js`, `eslint-rules/no-comments.js`, `eslint-rules/layer-boundaries.js` | `npm run lint`, also part of `npm run verify` | Prints nothing and exits 0 |
| Dead-code sweep | `knip.json`, `tests/loadedByIntegrationSuites.ts` | `npm run lint:dead-code`, weekly | Prints nothing and exits 0 |
| Extraction check | `scripts/compare-slice.mjs`, `scripts/lib/` | `npm run verify:slice` | All 293 stops are identical |

## Foundation update

| System | Modules | How to test |
| --- | --- | --- |
| Nearby simulation and visual budgeting | `src/sim/neighborhood.ts`, `src/render/combatBudget.ts`, `src/render/castPool.ts` | Visit Whispering Woods, then teleport. Cast an ultimate and toggle grouped hits. |
| Quest routing | `src/sim/questRoute.ts`, `src/ui/questLog.ts`, `src/ui/pinArrow.ts` | V opens search, tracking and navigation. Complete an objective and check the return arrow. |
| Inventory management | `src/sim/bagActions.ts`, `src/ui/bagTools.ts` | I opens inventory. Drag equipment onto the matching slot. Review whole stacks before selling or dismantling. |
| Display and arrangement | `src/ui/layout.ts`, `src/styles/foundation.css` | Settings → Video → Apply saves the preset and scale. Move HUD edits panel offsets. |

## December guests and quest conversations

- Open V → Available, or talk to the giver. Main quests and Lumi use Previous and Next before acceptance. See src/ui/storyPages.ts.
- src/sim/newGuests.ts places Lumi in Havenbrook, Baloney at Nine Bells, Dunn in Stone Hut 743 and Dave inside the Tidal Escapement. src/sim/houseVoices.ts assigns indoor portraits and anecdotes. The shrine chest uses openedChests. Baloney uses conversations, Dave uses clearedEncounters.
- src/assets/guestArt.ts and src/render/guestScenes.ts draw the new cast, chest, transformations and arena. src/ui/intro.ts presents the supplied portrait.

## Stone Road and Atlas
- Field Journal → Atlas. Search NPCs or quests, pick a result or press Enter to focus at 1500%. Indoor residents use the entrance. Shop stock determines the icons. See `src/ui/atlasMarkers.ts`, `fieldGuide.ts`, `minimap.ts`.
- Frostpeak (337,209), Reed Ferry (208,359) and Vermilion (832,357) use the opened chest journal and `src/sim/roadRewards.ts`. The Singing Kiln (707,338), Onyx Hollow (902,258) and Tenth Bell (981,300) are built by `src/sim/stoneRoad.ts`. Start at Vara, then Venn, then Vara in `src/data/onyxQuests.ts`.
- Tenth Bell is a combat room with 15 regular enemies in `src/sim/hollowPack.ts`. Art in `placeLandmarks.ts`, `roomScenery.ts`, `guestArt.ts`. Use the gold steps to leave.
- `src/sim/fallRecovery.ts` chooses a nearby safe floor. Enhancement rolls belong to weapon inventory entries, with old stars worth +3 each. See `playerInventory.ts`, `playerStats.ts`, `saveSchema.ts`, `tests/landmarks.mjs`.

### Golden Road · default 3D art

- Player-only Sol and Ray rigs use heroes.py and sunlight.py in assets-source/blender. sunrunner.ts handles the stride, shoe joints, scarf and weapon poses. Hold an archer attack to maintain the draw. The player uses a moving contact shadow and stays out of cached scenery shadows.
- worldMotion.ts animates shrine crystals and foliage. Visit a lamp after dusk to check the halo, ground glow and local light. flight.ts shares the Blender arrows between skillVfx.ts and fourth-job barrages. F8 restores the classic fourth-job overlay.

- Guest / new character → class → design. Choose Male or Female, then adjust hair, build and colors. Try starter gear only changes the preview. Existing saves with no gender use the male body.
- F8 switches between the Blender world and legacy sprites. F7 shows measurements. Open /?gallery for model inspection.
- Rebuild Models.bat runs assets-source/blender/meadow.py in Blender. heroes.py, wardrobe.py, wild.py, travel.py, guests.py, citizens.py and world.py use catalog.json and regional/static mesh snapshots. Generated GoldenRoad.blend and public/models/jade.glb are overwritten on rebuild.
- src/render/jadeActors.ts drives anatomy, tailor.ts attaches equipment, residentRig.ts adapts NPCs. jadeWorld.ts places static models without editing collision, spawn or interaction data. Special animated encounters, the tile atlas, cutscene art and effects retain dedicated renderers.

- movingModels.ts attaches Blender shells to windmill, bell, guard, lock, vent, beacon, dummy and chest animations. The hot dog gate barrier is collision-only. Tower models use individual landmark IDs. Ground and wall panels share the atlas and instance batching. The gallery at /?gallery includes searchable equipment and low-guard examples for each class.
- The Blender project opens on both adventurers. Other collections are hidden initially. Edit the generator or keep a separate working copy before rebuilding. The GLB exports before the studio layout so runtime joint offsets and color channels stay intact.

- Spring mushrooms launch once per approach. Leave the 1.15-tile radius to rearm. The save/load regression at (523, 228) is in tests/unit/springReturn.test.ts.
