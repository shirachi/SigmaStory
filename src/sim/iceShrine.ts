import type { House } from './interiors';
import type { GameMap, MapProp, NpcDef, ZoneInfo } from './types';
import { clearFootprint, placeNpc, placeProp } from './placeTools';

// The Frostpeak Ice Shrine (Lv.5–10): a modest temple on the snow plateau west of the Training Meadow,
// in F3 world coordinates. Inside is a far larger hall, where Yaroslav waits. Talking to him wakes
// Rimebound Yaroslav, a one-time room mini-boss (see RoomEncounter in interiors.ts and GameWorld).

export const ICE_SHRINE = { x: 228.5, z: 232, halfWidth: 4.4, halfDepth: 3.4, height: 5.6 } as const;
export const ICE_SHRINE_PROP_ID = 'ice-shrine-temple';
export const ICE_SHRINE_HOUSE_ID = 'ice-shrine';
export const SHRINE_KEEPER_ID = 'npc_shrine_keeper_olena';
export const YAROSLAV_CURSED_ID = 'npc_yaroslav_cursed';
export const YAROSLAV_ID = 'npc_yaroslav';
const ZONE = 'frostpeak-mountains';

/** Interior size: far bigger than the temple's outside suggests. */
const HALL_W = 30;
const HALL_D = 26;

export function buildIceShrine(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const { x, z, halfWidth, halfDepth, height } = ICE_SHRINE;
  if (zoneAt(x, z).id !== ZONE) return;
  // The temple, its door apron and the keeper's spot stay clear of trees and rocks.
  clearFootprint(world, { minX: x - halfWidth - 2.5, maxX: x + halfWidth + 2.5, minZ: z - halfDepth - 2, maxZ: z + halfDepth + 6.5 });
  // Id 'ice-shrine-temple' (ICE_SHRINE_PROP_ID): catalogHouses gives it the hall below.
  placeProp(world, 'ice-shrine', 'temple', 'ice_shrine', x, z, [halfWidth, halfDepth, height], {
    standable: false,
    architecture: { form: 'hall', floors: 1, theme: ZONE, variation: 0 },
  });
  // Climbable ice crystals beside the walls and two lamps at the steps.
  placeProp(world, 'ice-shrine', 'crystal-w', 'ice_crystal', x - halfWidth - 1.3, z - 1.6, [0.48, 0.48, 2.1]);
  placeProp(world, 'ice-shrine', 'crystal-e', 'ice_crystal', x + halfWidth + 1.3, z - 1.2, [0.48, 0.48, 2.1]);
  placeProp(world, 'ice-shrine', 'lamp-w', 'crystal_lamp', x - 2.9, z + halfDepth + 1.4, [0.22, 0.22, 1.9], { standable: false });
  placeProp(world, 'ice-shrine', 'lamp-e', 'crystal_lamp', x + 2.9, z + halfDepth + 1.4, [0.22, 0.22, 1.9], { standable: false });
  placeProp(world, 'ice-shrine', 'sign', 'signpost', x + 5.4, z + halfDepth + 3.2, [0.25, 0.25, 1.4], {
    standable: false,
    signTitle: 'Frostpeak Ice Shrine',
    signLines: ['A pilgrims’ shrine, older than the mountain roads.', 'The keeper asks visitors to knock, and to listen.'],
  });
  placeNpc(world, {
    id: SHRINE_KEEPER_ID,
    name: 'Keeper Olena',
    title: 'Ice Shrine Keeper',
    role: 'villager',
    facing: 'right',
    x: x - 2.6,
    z: z + halfDepth + 4.4,
    shirtColor: '#5a7fa8',
    accentColor: '#f2d27a',
    greeting: 'Mind the steps, they ice over by noon. Are you here for the shrine, or for the man inside it?',
    lines: [
      'I keep tea on the step and the lamps lit. It is all I can do for him from out here.',
      'The shrine is warmer inside than it looks. Bigger, too. Old builders, old tricks.',
    ],
  }, ZONE);
}

const pillarRows = [12, 16.5, 21];

/** The shrine's interior: a long ice hall, six pillars, an altar and two side chambers. */
export function iceShrineHouse(prop: MapProp): Omit<House, 'door' | 'facade'> {
  const cursed: NpcDef = {
    id: YAROSLAV_CURSED_ID,
    name: 'Yaroslav',
    title: 'Frostbitten Pilgrim',
    role: 'resident',
    resident: 'human',
    look: 'bald',
    dialogueZone: ZONE,
    facing: 'front',
    x: HALL_W / 2,
    z: 6.6,
    baseY: 0,
    shirtColor: '#9cc3dc',
    accentColor: '#e6f6ff',
    greeting: 'Please, run away... I sometimes turn into a monster, and I cannot control it.',
    lines: ['The cold is climbing again. My hands are already glass. Go, before it takes me!'],
  };
  const freed: NpcDef = {
    id: YAROSLAV_ID,
    name: 'Yaroslav',
    title: 'Shrine Pilgrim',
    role: 'resident',
    resident: 'human',
    look: 'bald',
    dialogueZone: ZONE,
    facing: 'front',
    x: HALL_W / 2,
    z: 7.2,
    baseY: 0,
    shirtColor: '#f1ece0',
    accentColor: '#b8433f',
    greeting: 'You stayed when I begged you to run. Thank you, friend. I am only Yaroslav again.',
    lines: [
      'When the last of the ice broke, something warm passed from you into me. The old keepers would call it a Sigma Trace. I only know it felt like being forgiven.',
      'I climbed this mountain to hide what I had become. I will walk down it with a friend.',
      'Olena keeps tea by the door. Tell her I will fetch the firewood myself from now on.',
    ],
  };
  const fixtures: House['fixtures'] = [
    { type: 'altar', x: HALL_W / 2, z: 3.1, w: 1.6, d: 0.7 },
    // West and east side chambers, each opening onto the hall.
    { type: 'wall', x: 4.6, z: 9.4, w: 3.6, d: 0.3 },
    { type: 'wall', x: 8.4, z: 3.6, w: 0.3, d: 2.6 },
    { type: 'wall', x: HALL_W - 4.6, z: 9.4, w: 3.6, d: 0.3 },
    { type: 'wall', x: HALL_W - 8.4, z: 3.6, w: 0.3, d: 2.6 },
  ];
  for (const z of pillarRows) for (const x of [6.5, HALL_W - 6.5]) fixtures.push({ type: 'pillar', x, z, w: 0.62, d: 0.62 });
  return {
    id: ICE_SHRINE_HOUSE_ID,
    name: 'Frostpeak Ice Shrine',
    townName: 'Frostpeak Mountains',
    x: prop.x,
    z: prop.z,
    frontage: prop.halfDepth,
    width: HALL_W,
    depth: HALL_D,
    floor: 'stone_ledge',
    fixtures,
    note: '',
    style: 'ice_shrine',
    residents: [cursed, freed],
    encounter: {
      boss: 'rimebound_yaroslav',
      triggerNpcId: YAROSLAV_CURSED_ID,
      freedNpcId: YAROSLAV_ID,
      spawn: { x: HALL_W / 2, z: 6.6 },
      arena: { minX: 1.6, maxX: HALL_W - 1.6, minZ: 1.6, maxZ: HALL_D - 1.6 },
      wakeDelay: 1.1,
      wakeText: 'Frost cracks across Yaroslav like breaking glass. Rimebound Yaroslav awakens!',
      winText: 'The ice shatters, and a tired, bald man kneels where the monster stood. Yaroslav is free.',
    },
  };
}
