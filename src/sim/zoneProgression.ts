import { FRANKFURT, HOT_DOG_THRONE } from './hotDogKingdom';
import { WEST_PAD, worldX, worldZ } from './worldLayout';

/**
 * The adventurer's intended route through the world, in order. One list feeds both the world map's
 * "recommended next area" and the Path of Sigma main quest line, so the two never disagree.
 * Some stops (Hollowvale, Zephira, Octopus Castle, Throne Grill) are landmarks inside a larger zone,
 * so an id here is an area id, not always a getZoneInfoAt() zone id.
 * x/z are world coordinates (after padWest) of each area's centre; the hero "reaches" an area by
 * walking within REACH_RADIUS of that point.
 */
export interface ProgressionZone {
  id: string;
  name: string;
  minLevel: number;
  maxLevel: number;
  x: number;
  z: number;
}

export const REACH_RADIUS = 9;

const legacy = (id: string, name: string, minLevel: number, maxLevel: number, x: number, z: number): ProgressionZone =>
  ({ id, name, minLevel, maxLevel, x: worldX(x, z), z: worldZ(z) });
const raw = (id: string, name: string, minLevel: number, maxLevel: number, x: number, z: number): ProgressionZone =>
  ({ id, name, minLevel, maxLevel, x, z });

export const ZONE_PROGRESSION: readonly ProgressionZone[] = [
  legacy('training-meadow', 'Training Meadow', 1, 3, 215, 246),
  legacy('havenbrook-town', 'Havenbrook Town', 1, 5, 218, 158),
  legacy('east-wilds', 'East Wilds', 1, 5, 322, 246),
  legacy('frostpeak-mountains', 'Frostpeak Mountains', 5, 10, 88, 246),
  legacy('whispering-woods', 'Whispering Woods', 6, 10, 440, 246),
  legacy('glacier-ridge', 'Glacier Ridge', 7, 11, 76, 156),
  raw('hollowvale-hamlet', 'Hollowvale Hamlet', 7, 11, 820 + WEST_PAD, 247),
  legacy('obsidian-cinderlands', 'Obsidian Cinderlands', 11, 15, 344, 158),
  legacy('ignis-caldera', 'Caldera of Ignis', 14, 18, 452, 158),
  legacy('aethermoor-ruins', 'Aethermoor Ruins', 14, 18, 218, 46),
  legacy('reed-ferry', 'Reed Lantern Ferry', 16, 20, 56, 332),
  legacy('storm-sanctuary', 'Storm Sanctuary', 18, 22, 316, 45),
  legacy('kingfisher-grove', 'Kingfisher Grove', 20, 25, 152, 332),
  legacy('cloudstep-tea', 'Cloudstep Terraces', 25, 30, 254, 332),
  legacy('vermilion-kilns', 'Vermilion Kilns', 30, 35, 352, 332),
  legacy('nine-bells', 'Nine Bells Monastery', 35, 40, 448, 332),
  legacy('brineglass-reach', 'Brineglass Reach', 40, 50, 78, 48),
  legacy('dusk-orrery', 'Dusk Orrery', 50, 60, 424, 46),
  legacy('xenon-expanse', 'Xenon Expanse', 70, 85, 254, 426),
  raw('zephira-colony', 'Zephira Colony', 70, 85, 572 + WEST_PAD, 475),
  raw('xenon-castle', 'Octopus Castle', 85, 85, 317 + WEST_PAD, 542),
  raw('hot-dog-kingdom', 'Hot Dog Kingdom', 85, 95, 120, 300),
  raw('frankfurt-city', 'Royal Frankfurt', 85, 95, FRANKFURT.x, FRANKFURT.z),
  raw('frank-throne', 'Throne Grill', 95, 95, HOT_DOG_THRONE.x, HOT_DOG_THRONE.z),
];

export const PROGRESSION_BY_ID: Readonly<Record<string, ProgressionZone>> =
  Object.fromEntries(ZONE_PROGRESSION.map(z => [z.id, z]));

/** The first area on the route whose centre the hero has not reached yet (null once all are). */
export function recommendedZone(reached: readonly string[]): ProgressionZone | null {
  return ZONE_PROGRESSION.find(z => !reached.includes(z.id)) ?? null;
}
