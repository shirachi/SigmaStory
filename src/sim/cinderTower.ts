import type { House } from './interiors';
import type { GameMap, MapProp, NpcDef, ZoneInfo } from './types';
import { clearFootprint, placeProp } from './placeTools';

// The Mason's Tower in the Obsidian Cinderlands: a cobblestone tower about six times the height of a
// town building, in F3 world coordinates. The renderer keeps it out of the 16×16 prop chunks (a tall
// prop would pop out at chunk edges); see the tall-landmark group in src/render/scene.ts.

export const CINDER_TOWER = { x: 834, z: 164, halfWidth: 2.6, halfDepth: 2.6, height: 19 } as const;
export const CINDER_TOWER_PROP_ID = 'cinder-tower-keep';
export const CINDER_TOWER_HOUSE_ID = 'cinder-tower';
export const WEEPING_MASON_ID = 'npc_weeping_mason';
const ZONE = 'obsidian-cinderlands';
const ROOM = 15;

export function buildCinderTower(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const { x, z, halfWidth, halfDepth, height } = CINDER_TOWER;
  if (zoneAt(x, z).id !== ZONE) return;
  clearFootprint(world, { minX: x - halfWidth - 2, maxX: x + halfWidth + 2, minZ: z - halfDepth - 2, maxZ: z + halfDepth + 4.5 });
  placeProp(world, 'cinder-tower', 'keep', 'cobble_tower', x, z, [halfWidth, halfDepth, height], {
    standable: false,
    architecture: { form: 'spire', floors: 6, theme: ZONE, variation: 0 },
  });
  placeProp(world, 'cinder-tower', 'sign', 'signpost', x + 3.6, z + halfDepth + 2.4, [0.25, 0.25, 1.4], {
    standable: false,
    signTitle: 'The Mason’s Tower',
    signLines: ['Built one stone at a time, by one pair of hands.', 'Someone is crying inside. They always are.'],
  });
}

/** A round stone room at the foot of the stair, where the tower's builder still weeps. */
export function cinderTowerHouse(prop: MapProp): Omit<House, 'door' | 'facade'> {
  const mason: NpcDef = {
    id: WEEPING_MASON_ID,
    name: 'Tobiah the Mason',
    title: 'Weeping Builder',
    role: 'resident',
    resident: 'skeleton',
    look: 'tearful',
    dialogueZone: ZONE,
    facing: 'left',
    x: 11,
    z: 6.4,
    baseY: 0,
    shirtColor: '#5b5450',
    accentColor: '#c9a46a',
    greeting: '*sniff* Oh... a visitor. Forgive the tears. I have had a hundred years to cry, and I am still not finished.',
    lines: [
      'I built this tower so I could see my wife’s lamp in Cinderreach from the top. Then the ash came down, the lamp went out, and I kept building anyway.',
      'Every morning I climb all four hundred steps and look east. Every morning it is still dark.',
      'They told me you cannot cry without eyes. They were wrong.',
    ],
  };
  return {
    id: CINDER_TOWER_HOUSE_ID,
    name: 'The Mason’s Tower',
    townName: 'Obsidian Cinderlands',
    x: prop.x,
    z: prop.z,
    frontage: prop.halfDepth,
    width: ROOM,
    depth: ROOM,
    floor: 'stone_ruin',
    fixtures: [
      { type: 'stair', x: ROOM / 2, z: 5.2, w: 1.5, d: 1.5 },
      { type: 'table', x: 3.4, z: 3.2, w: 1.1, d: 0.6 },
      { type: 'shelf', x: 2.2, z: 8, w: 0.45, d: 0.9 },
    ],
    note: '',
    style: 'cobble_tower',
    residents: [mason],
  };
}
