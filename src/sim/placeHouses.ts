import {roadHouse} from './stoneRoad';
import {waveHouse} from './newGuests';
import { HOMESTEADS, travellerHouse } from './travellerHomes';
import type { House } from './interiors';
import type { MapProp } from './types';
import type { Rect } from './placeTools';
import { CINDER_TOWER, CINDER_TOWER_PROP_ID, cinderTowerHouse } from './cinderTower';
import { ICE_SHRINE, ICE_SHRINE_PROP_ID, iceShrineHouse } from './iceShrine';

const around = (p: { x: number; z: number; halfWidth: number; halfDepth: number }, pad: number): Rect =>
  ({ minX: p.x - p.halfWidth - pad, maxX: p.x + p.halfWidth + pad, minZ: p.z - p.halfDepth - pad, maxZ: p.z + p.halfDepth + pad });

export const PLACE_FOOTPRINTS: readonly Rect[] = [around(ICE_SHRINE, 0.6), around(CINDER_TOWER, 0.6), ...HOMESTEADS.map(s=>around(s, 1.3))];

export function placeHouse(prop: MapProp): Omit<House, 'door' | 'facade'> | undefined {
  if (prop.id === ICE_SHRINE_PROP_ID) return iceShrineHouse(prop);
  if (prop.id === CINDER_TOWER_PROP_ID) return cinderTowerHouse(prop);
  if(prop.id==='wave-engine')return waveHouse(prop);
  return roadHouse(prop)??travellerHouse(prop);
}
