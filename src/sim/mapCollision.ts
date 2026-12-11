// What is where on the map: tiles, props and ponds, what you stand on and what blocks you.
import { GameMap, MapProp, MapTile, PondDef, PropKind, SurfaceType } from './types';

export const BUILDING_KINDS = new Set<PropKind>([
  'xenon_home','xenon_castle',
  'house',
  'town_inn',
  'town_smithy',
  'town_hall',
  'town_apothecary',
  'town_library',
  'town_tower',
  'ruined_house',
  'ruined_castle',
  'ruined_hut',
  // Landmark places with hand-built rooms (src/sim/placeHouses.ts).
  'ice_shrine',
  'cobble_tower', 'espresso_keep', 'crane_pagoda', 'marsh_cottage', 'sand_keep',
]);

/**
 * Computes exact world-space half extents for ANY rotated prop so players NEVER
 * phase through rotated cottages, inns, forges, libraries, or ruins!
 */
export function getPropWorldHalfExtents(prop: MapProp): { hw: number; hd: number } {
  const pad = BUILDING_KINDS.has(prop.kind) ? 0.14 : 0;
  const hw0 = prop.halfWidth + pad;
  const hd0 = prop.halfDepth + pad;
  const rot = prop.rotationY ?? 0;
  if (Math.abs(rot) < 0.001) return { hw: hw0, hd: hd0 };
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  return {
    hw: hw0 * c + hd0 * s,
    hd: hw0 * s + hd0 * c,
  };
}

// World-space bounds are for indexing. Movement tests the actual rotated walls.
const propAxes = new WeakMap<MapProp,readonly [number,number]>();

function localPropAxes(prop:MapProp):readonly [number,number] {
  let axes=propAxes.get(prop);
  if(!axes){
    const angle=prop.rotationY??0;
    axes=[Math.cos(angle),Math.sin(angle)];
    propAxes.set(prop,axes);
  }
  return axes;
}

// Fast spatial hash for O(1) prop queries across the 512×476 world!
const PROP_CELL = 10;

const trainingDummies = new WeakMap<GameMap, MapProp[]>();

const spawnSurveyProps = new WeakMap<GameMap, MapProp[]>();

const spawnSurveys = new WeakMap<GameMap, GameMap>();

/** The world before the landmark places were built: what monster spawn sampling tests footing against. */
export function spawnSurvey(map: GameMap): GameMap {
  const props = spawnSurveyProps.get(map);
  if (!props) return map;
  let survey = spawnSurveys.get(map);
  if (!survey) {
    survey = { ...map, props };
    spawnSurveys.set(map, survey);
  }
  return survey;
}

export function getTrainingDummies(map: GameMap): MapProp[] {
  let dummies = trainingDummies.get(map);
  if (!dummies) {
    dummies = map.props.filter((prop) => prop.kind === 'dummy');
    trainingDummies.set(map, dummies);
  }
  return dummies;
}

/** Records the props standing now as what spawnSurvey() reports from here on. */
export function markSpawnSurvey(map: GameMap): void {
  spawnSurveyProps.set(map, map.props.slice());
}

/** Call after moving or adding props: lookups made earlier in the build are out of date. */
export function forgetPropCaches(map: GameMap): void {
  propGridCache.delete(map);
  trainingDummies.delete(map);
}

const propGridCache = new WeakMap<GameMap, Map<number, MapProp[]>>();

function propCellKey(cx: number, cz: number): number {
  return cz * 1024 + cx;
}

function getPropGrid(map: GameMap): Map<number, MapProp[]> {
  let grid = propGridCache.get(map);
  if (grid) return grid;
  grid = new Map<number, MapProp[]>();
  for (const prop of map.props) {
    const { hw, hd } = getPropWorldHalfExtents(prop);
    const minCx = Math.floor((prop.x - hw - 1.2) / PROP_CELL);
    const maxCx = Math.floor((prop.x + hw + 1.2) / PROP_CELL);
    const minCz = Math.floor((prop.z - hd - 1.2) / PROP_CELL);
    const maxCz = Math.floor((prop.z + hd + 1.2) / PROP_CELL);
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = propCellKey(cx, cz);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(prop);
      }
    }
  }
  propGridCache.set(map, grid);
  return grid;
}

function queryNearbyProps(map: GameMap, x: number, z: number): MapProp[] {
  const grid = getPropGrid(map);
  const cx = Math.floor(x / PROP_CELL);
  const cz = Math.floor(z / PROP_CELL);
  return grid.get(propCellKey(cx, cz)) ?? [];
}

export function getTileIndex(map: GameMap, tx: number, tz: number): number {
  return tz * map.width + tx;
}

export function getTileAt(map: GameMap, tx: number, tz: number): MapTile | null {
  if (tx < 0 || tz < 0 || tx >= map.width || tz >= map.depth) {
    return null;
  }
  return map.tiles[getTileIndex(map, tx, tz)];
}

export function organicOvalRadiusScale(angle: number, seed: number): number {
  return (
    1 +
    Math.sin(angle * 2 + seed) * 0.08 +
    Math.cos(angle * 3 - seed * 1.7) * 0.06 +
    Math.sin(angle * 5 + seed * 0.6) * 0.03
  );
}

export function isInsidePond(x: number, z: number, pond: PondDef): boolean {
  const dx = (x - pond.cx) / pond.rx;
  const dz = (z - pond.cz) / pond.rz;
  const angle = Math.atan2(dz, dx);
  const scale = organicOvalRadiusScale(angle, pond.seed);
  return Math.hypot(dx, dz) <= scale;
}

function isSwimmableSurface(surface: SurfaceType): boolean {
  return surface === 'water' || surface === 'lava' || surface === 'river_jade';
}

export function sampleSupportHeight(
  map: GameMap,
  x: number,
  z: number,
  radius: number,
  maxReachableY: number,
  allowSwim = false,
): number {
  let bestY = -Infinity;

  const minTx = Math.floor(x - radius);
  const maxTx = Math.floor(x + radius);
  const minTz = Math.floor(z - radius);
  const maxTz = Math.floor(z + radius);

  for (let tz = minTz; tz <= maxTz; tz++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tile = getTileAt(map, tx, tz);
      if (!tile) continue;
      const swimmable = allowSwim && isSwimmableSurface(tile.surface);
      if (!tile.walkable && !swimmable) continue;
      const h = swimmable ? tile.height - 0.16 : tile.height;
      if (h <= maxReachableY && h > bestY) {
        bestY = h;
      }
    }
  }

  for (const prop of queryNearbyProps(map, x, z)) {
    if (!prop.standable) continue;
    const { hw, hd } = getPropWorldHalfExtents(prop);
    const climbPad = prop.kind === 'boulder_large' || prop.kind === 'rock_spire' || prop.kind === 'rock' ? 0.25 : 0;
    const overlapX = Math.abs(x - prop.x) <= hw + radius * 0.78 + climbPad;
    const overlapZ = Math.abs(z - prop.z) <= hd + radius * 0.78 + climbPad;
    if (overlapX && overlapZ) {
      const topY = prop.baseY + prop.height;
      const mantleBonus = prop.kind === 'boulder_large' || prop.kind === 'rock_spire' ? 0.32 : 0;
      if (topY <= maxReachableY + mantleBonus && topY > bestY) {
        bestY = topY;
      }
    }
  }

  return bestY;
}

export function isPositionBlocked(
  map: GameMap,
  x: number,
  z: number,
  playerY: number,
  radius: number,
  stepUpTolerance = 0.34,
  allowSwim = false,
): boolean {
  if (
    x - radius < 0.3 ||
    x + radius > map.width - 0.3 ||
    z - radius < 0.3 ||
    z + radius > map.depth - 0.3
  ) {
    return true;
  }

  // Smooth step-out tolerance when walking from water/river (y = -0.16) onto shoreline banks!
  const effStepTol = allowSwim && playerY < 0 ? stepUpTolerance + 0.2 : stepUpTolerance;

  const minTx = Math.floor(x - radius);
  const maxTx = Math.floor(x + radius);
  const minTz = Math.floor(z - radius);
  const maxTz = Math.floor(z + radius);

  for (let tz = minTz; tz <= maxTz; tz++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tile = getTileAt(map, tx, tz);
      if (!tile) return true;
      const swimmable = allowSwim && isSwimmableSurface(tile.surface);
      if (!tile.walkable && !swimmable) {
        if (tile.surface === 'sky_void' || playerY <= tile.height + 0.08) {
          return true;
        }
        continue;
      }
      if (!swimmable && tile.height > playerY + effStepTol) {
        return true;
      }
    }
  }

  for (const prop of queryNearbyProps(map, x, z)) {
    if (!prop.solid) continue;
    const topY = prop.baseY + prop.height;
    const blocksVertically = prop.standable ? playerY + stepUpTolerance < topY : playerY < topY;
    if (!blocksVertically) continue;

    const [c, sin] = localPropAxes(prop);
    const wx = x-prop.x, wz = z-prop.z;
    const dx = Math.max(0,Math.abs(wx*c-wz*sin)-prop.halfWidth);
    const dz = Math.max(0,Math.abs(wx*sin+wz*c)-prop.halfDepth);
    if (dx*dx+dz*dz < radius*radius) return true;
  }

  return false;
}

/**
 * Bulletproof anti-stuck circle-vs-AABB slide & depenetration solver!
 * Handles rotated building extents AND smooth river/pond swimming with zero snagging!
 */
export function resolveEntityPosition(
  map: GameMap,
  x: number,
  z: number,
  playerY: number,
  radius: number,
  stepUpTolerance = 0.34,
  allowSwim = false,
): { x: number; z: number } {
  let rx = Math.max(0.35 + radius, Math.min(map.width - 0.35 - radius, x));
  let rz = Math.max(0.35 + radius, Math.min(map.depth - 0.35 - radius, z));
  const effStepTol = allowSwim && playerY < 0 ? stepUpTolerance + 0.2 : stepUpTolerance;

  const isTileBlocking = (tx: number, tz: number): boolean => {
    const tile = getTileAt(map, tx, tz);
    if (!tile) return true;
    const swimmable = allowSwim && isSwimmableSurface(tile.surface);
    if (!tile.walkable && !swimmable) {
      return tile.surface === 'sky_void' || playerY <= tile.height + 0.08;
    }
    return !swimmable && tile.height > playerY + effStepTol;
  };

  for (let iter = 0; iter < 4; iter++) {
    let pushed = false;

    for (const prop of queryNearbyProps(map, rx, rz)) {
      if (!prop.solid) continue;
      const topY = prop.baseY + prop.height;
      const blocksVertically = prop.standable ? playerY + stepUpTolerance < topY : playerY < topY;
      if (!blocksVertically) continue;

      const [c, sin] = localPropAxes(prop);
      const wx=rx-prop.x,wz=rz-prop.z;
      const x=wx*c-wz*sin,z=wx*sin+wz*c;
      const cx=Math.max(-prop.halfWidth,Math.min(x,prop.halfWidth));
      const cz=Math.max(-prop.halfDepth,Math.min(z,prop.halfDepth));
      const dx=x-cx,dz=z-cz,sq=dx*dx+dz*dz;
      if(sq>=radius*radius)continue;

      let pushX=0,pushZ=0;
      if(sq>1e-8){
        const distance=Math.sqrt(sq);
        const overlap=(radius-distance+.002)/distance;
        pushX=dx*overlap;pushZ=dz*overlap;
      }else{
        const xDepth=prop.halfWidth-Math.abs(x),zDepth=prop.halfDepth-Math.abs(z);
        if(xDepth<zDepth)pushX=(x<0?-1:1)*(xDepth+radius+.005);
        else pushZ=(z<0?-1:1)*(zDepth+radius+.005);
      }
      rx+=pushX*c+pushZ*sin;
      rz+=-pushX*sin+pushZ*c;
      pushed=true;
    }

    const minTx = Math.floor(rx - radius - 0.05);
    const maxTx = Math.floor(rx + radius + 0.05);
    const minTz = Math.floor(rz - radius - 0.05);
    const maxTz = Math.floor(rz + radius + 0.05);

    for (let tz = minTz; tz <= maxTz; tz++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isTileBlocking(tx, tz)) continue;
        const closestX = Math.max(tx, Math.min(rx, tx + 1));
        const closestZ = Math.max(tz, Math.min(rz, tz + 1));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          pushed = true;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist + 0.001;
            rx += (dx / dist) * overlap;
            rz += (dz / dist) * overlap;
          } else {
            const penL = rx - tx;
            const penR = tx + 1 - rx;
            const penT = rz - tz;
            const penB = tz + 1 - rz;
            const m = Math.min(penL, penR, penT, penB);
            if (m === penL) rx = tx - radius - 0.004;
            else if (m === penR) rx = tx + 1 + radius + 0.004;
            else if (m === penT) rz = tz - radius - 0.004;
            else rz = tz + 1 + radius + 0.004;
          }
        }
      }
    }

    rx = Math.max(0.35 + radius, Math.min(map.width - 0.35 - radius, rx));
    rz = Math.max(0.35 + radius, Math.min(map.depth - 0.35 - radius, rz));
    if (!pushed) break;
  }

  return { x: rx, z: rz };
}
