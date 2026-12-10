import type { GameMap, MapProp, PropKind, ZoneInfo } from './types';
import { clearFootprint, placeNpc, placeProp, type Rect } from './placeTools';

// Saltwatch Outpost (Brineglass Reach, Lv.40–50): a watchtower and a small camp on the salt terraces
// west of Brineglass town, in F3 world coordinates. It is a safe haven like the town: inBrineglassTown
// (frontierMap.ts) covers SALTWATCH too, so monsters neither spawn, walk nor aggro inside, and nothing
// here can hurt the hero.

// Kept south of the tide-crab terrace (their spawns sit just north of z 56) and east of x 366, so
// the Brineglass approach at x≈360 stays open ground (tests/nightfall.mjs).
export const SALTWATCH: Rect = { minX: 366, maxX: 381.4, minZ: 62, maxZ: 70.6 };
export const WATCH_CAPTAIN_ID = 'npc_saltwatch_captain';
export const WATCH_SCOUT_ID = 'npc_saltwatch_scout_wren';
export const WATCH_RUNNER_ID = 'npc_saltwatch_scout_bram';
export const WATCH_QUARTERMASTER_ID = 'npc_saltwatch_quartermaster';
const ZONE = 'brineglass-reach';

export function buildSaltwatch(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const r = SALTWATCH;
  if (zoneAt((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2).id !== ZONE) return;
  clearFootprint(world, r);
  const put = (id: string, kind: PropKind, x: number, z: number, size: readonly [number, number, number], extra?: Partial<MapProp>) =>
    placeProp(world, 'saltwatch', id, kind, x, z, size, extra);
  put('tower', 'watchtower', 379, 64.4, [1.9, 1.9, 10.5], { standable: false });
  put('tent-w', 'outpost_tent', 369.4, 63.8, [1.5, 1.2, 2.2], { standable: false });
  put('tent-e', 'outpost_tent', 380, 69, [1.5, 1.2, 2.2], { standable: false, rotationY: -Math.PI / 2 });
  put('fire', 'campfire', 372.6, 67.6, [0.65, 0.65, 0.55], { solid: false });
  put('shrine', 'healing_shrine', 367, 68.4, [0.9, 0.9, 2.4], { standable: false });
  put('crate-0', 'crate', 372.6, 62.6, [0.42, 0.42, 0.74]);
  put('crate-1', 'crate', 373.0, 63.7, [0.42, 0.42, 0.74], { rotationY: 0.2 });
  put('barrel-0', 'barrel', 376.2, 62.8, [0.34, 0.34, 0.76]);
  put('rack', 'weapon_rack', 366.6, 65.6, [0.22, 1.0, 1.6], { rotationY: Math.PI / 2 });
  put('banner-w', 'banner_pole', 368.4, 70.4, [0.25, 0.25, 3.1], { standable: false });
  put('banner-e', 'banner_pole', 376.2, 70.4, [0.25, 0.25, 3.1], { standable: false });
  put('lamp-w', 'crystal_lamp', 366.4, 62.4, [0.22, 0.22, 2.0], { standable: false });
  put('lamp-e', 'crystal_lamp', 377.2, 69.4, [0.22, 0.22, 2.0], { standable: false });
  put('sign', 'signpost', 370, 70.4, [0.25, 0.25, 1.4], {
    standable: false,
    signTitle: 'Saltwatch Outpost',
    signLines: ['The watch sees the reef channels, so the town can sleep.', 'Safe ground. Report to the Captain under the tower.'],
  });

  const npc = (id: string, name: string, title: string, role: 'guard' | 'scout' | 'villager', x: number, z: number,
    facing: 'front' | 'left' | 'right', colors: [string, string], greeting: string, lines: string[], shopItemIds?: string[]) =>
    placeNpc(world, { id, name, title, role, x, z, facing, shirtColor: colors[0], accentColor: colors[1], greeting, lines, shopItemIds }, ZONE);
  npc(WATCH_CAPTAIN_ID, 'Captain Isolde Varga', 'Saltwatch Commander', 'guard', 376.4, 67.6, 'left', ['#33566b', '#e8c76a'],
    'Saltwatch. Wipe the salt off your boots and tell me what you saw on the way in.',
    ['From the top of that tower you can see every channel in the Reach. The tide hides the rest.',
      'Brineglass sleeps because somebody up here stays awake. Tonight that somebody might be you.']);
  npc(WATCH_SCOUT_ID, 'Scout Wren', 'Reef Scout', 'scout', 370.4, 66.8, 'right', ['#3d6b5c', '#f08a6a'],
    'Quiet steps. The lancers hear better than they see.',
    ['I mark every lancer nest on the captain’s chart. The chart is mostly red now.',
      'The spray off the reef stings, but you stop noticing after the first year.']);
  npc(WATCH_RUNNER_ID, 'Scout Bram', 'Signal Runner', 'scout', 373.0, 69.4, 'front', ['#56606b', '#9fd7e8'],
    'Runner for the watch. If the lamp up top goes dark, I am the one who climbs.',
    ['Two flashes means all clear. Three means wake the captain. Nobody wants four.',
      'The seers sing at night. Sounds pretty until you know what it is for.']);
  npc(WATCH_QUARTERMASTER_ID, 'Quartermaster Tamsin', 'Saltwatch Supplies', 'villager', 374.6, 63.4, 'front', ['#6b4e33', '#e6c58a'],
    'Salves, cordials and a scroll home. The watch is short on most things, but never on those.',
    ['Everything here came up the cliff on somebody’s back. Pay accordingly.',
      'Bring me crab plate and I will patch the palisade before the next big tide.'],
    ['brine_salve', 'kelp_cordial', 'diver_broth', 'golden_elixir', 'return_scroll']);
}
