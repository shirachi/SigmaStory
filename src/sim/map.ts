import { dressBuilding } from './architecture';
import { localDialogue } from './regionalDialogue';
import { addXenonEscapes, XENON_CRATERS } from './xenonTerrain';
import { buildHotDogKingdom, westPadZoneAt } from './hotDogKingdom';
import { dressWorld } from './worldDressing';
import { furnishTrainingGrounds } from './trainingGrounds';
import { addHotDogGate } from './hotDogGate';
import { buildPizzaOutpost } from './pizzaOutpost';
import { addGoldenBell } from './goldenBell';
import { buildIceShrine } from './iceShrine';
import { buildTravellerHomes } from './travellerHomes';
import { buildCinderTower } from './cinderTower';
import { buildSaltwatch } from './saltwatch';
import { addLandmarks } from './landmarks';
import { addTownQuestNpcs } from './townQuestNpcs';
import { addMainQuestNpcs } from './mainQuestNpcs';
import { catalogHouses } from './interiors';
import { furnishRegions } from './regionScenery';
// Build in the original 854-wide space; padWest() shifts everything east at the end.
import {
  legacyAuthoredX as authoredX, authoredZ, BASE_DEPTH, BASE_WIDTH, LEGACY_WORLD_WIDTH as WORLD_WIDTH, WEST_PAD,
  WORLD_DEPTH, WORLD_WIDTH as PADDED_WORLD_WIDTH, legacyWorldBounds as worldBounds, legacyWorldX as worldX, worldZ,
} from './worldLayout';
import { GameMap, MapProp, MapTile, NpcDef, PondDef, PropKind, SurfaceType, ZoneInfo } from './types';
import { districtAt, roadEdge, roadWaystones, shapeLandscape, furnishRoad } from './silkRoad';
import { buildFrontierTerrain, frontierNpcs, frontierTravel, frontierZoneAt, furnishFrontiers } from './frontierMap';

// ============================================================================
// 2× EXPANDED ORGANIC WORLD -> 512 × 476 (Training Meadow kept exact 90×70!)
// BAND 1 SKY (z: 0..109, elevated floating archipelago y: 7.65..8.25):
//   Brineglass Reach (W), Aethermoor Ruins & Storm Sanctuary (Center), Dusk Orrery (E)
// BAND 2 MID (z: 110..205):
//   Glacier Ridge (W), Havenbrook Town (Center), Obsidian Cinderlands (E), Caldera of Ignis (Far E)
// BAND 3 HIGHLANDS (z: 206..285):
//   Frostpeak Mountains (W), Training Meadow (90×70 Spawn), East Wilds (E), Whispering Woods (Far E)
// BAND 4 SILK ROAD (z: 286..379):
//   Reed Lantern Ferry, Kingfisher Grove, Cloudstep Tea Terraces, Vermilion Kilns, Nine Bells Monastery
// BAND 5 ALIEN RIFT (z: 380..475):
//   Xenon Containment Border Wall + Grand Xenon Rift Gate (x=254) + Organic Xenon Expanse
// ============================================================================
export const MAP_WIDTH = BASE_WIDTH;
export const SKY_Z = 110;
export const ALIEN_Z = 380;
export const MAP_DEPTH = BASE_DEPTH;
export const OX = 170;
export const OZ = 206;
export const XENON_GATE_X = 254;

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

export function getZoneInfoAt(x: number, z: number): ZoneInfo {
  if (x < WEST_PAD) {
    const kingdom = westPadZoneAt(x, z);
    if (kingdom) return kingdom;
  }
  return legacyZoneAt(x - WEST_PAD, z);
}

/** Zone lookup in the original 854-wide space, used while the map is being built. */
function legacyZoneAt(x: number, z: number): ZoneInfo {
  const sourceZ = authoredZ(z);
  return authoredZoneAt(authoredX(x,sourceZ),sourceZ);
}

/** Moves every tile and placed thing east by WEST_PAD, opening the western strip. */
function padWest(world: GameMap): void {
  const tiles: MapTile[] = new Array(PADDED_WORLD_WIDTH * world.depth);
  for (let tz = 0; tz < world.depth; tz++) {
    for (let tx = 0; tx < PADDED_WORLD_WIDTH; tx++) {
      const old = tx >= WEST_PAD ? world.tiles[tz * world.width + tx - WEST_PAD] : undefined;
      tiles[tz * PADDED_WORLD_WIDTH + tx] = old ? { ...old, tx, tz } : { tx, tz, height: -10, walkable: false, surface: 'sky_void' };
    }
  }
  const shift = <T extends { x: number }>(p: T) => { p.x += WEST_PAD; };
  world.props.forEach(shift);
  world.npcs.forEach(shift);
  world.settlements.forEach(shift);
  world.fastTravelPoints.forEach(shift);
  world.ponds.forEach(p => { p.cx += WEST_PAD; });
  shift(world.spawn);
  shift(world.townSpawn);
  for (const bounds of [world.zones.bossCaldera, world.zones.skyBossArena]) {
    bounds.minX += WEST_PAD;
    bounds.maxX += WEST_PAD;
  }
  world.tiles = tiles;
  world.width = PADDED_WORLD_WIDTH;
}

function authoredZoneAt(x: number, z: number): ZoneInfo {
  if (z >= ALIEN_Z) {
    return {
      id: 'xenon-expanse',
      name: 'Xenon Expanse',
      region: 'Region 5 · Alien Rift',
      subtitle: 'Lv.70–85+ · Plasma Monsters, Space Reindeer & Clown Astronauts',
      levelRange: 'Lv.70–85+',
      bgmTheme: 'volcano',
    };
  }
  if (z >= roadEdge(x)) return districtAt(x, z);
  const frontier = frontierZoneAt(x, z);
  if (frontier) return frontier;
  if (z < SKY_Z) {
    if (x >= 282) {
      return {
        id: 'storm-sanctuary',
        name: 'Storm Sanctuary',
        region: 'Region 3 · Floating Sky Island',
        subtitle: 'Lv.18–22 · Boss Courtyard · Stratus Colossus',
        levelRange: 'Lv.18–22',
        bgmTheme: 'volcano',
      };
    }
    return {
      id: 'aethermoor-ruins',
      name: 'Aethermoor Ruins',
      region: 'Region 3 · Floating Sky Island',
      subtitle: 'Lv.14–18 · 100-Year Broken Town',
      levelRange: 'Lv.14–18',
      bgmTheme: 'snow',
    };
  }

  if (z < OZ) {
    if (x < 150) {
      return {
        id: 'glacier-ridge',
        name: 'Glacier Ridge',
        region: 'Region 2 · Northern Frontier',
        subtitle: 'Lv.7–11 · Frozen Pass',
        levelRange: 'Lv.7–11',
        bgmTheme: 'snow',
      };
    }
    if (x < 288) {
      return {
        id: 'havenbrook-town',
        name: 'Havenbrook Town',
        region: 'Region 2 · Citadel Valley',
        subtitle: 'Safe Town · Enterable Shops, Forge & NPCs',
        levelRange: 'Safe Town',
        bgmTheme: 'town',
        safeZone: true,
      };
    }
    if (x >= 406) {
      return {
        id: 'ignis-caldera',
        name: 'Caldera of Ignis',
        region: 'Region 2 · Obsidian Cinderlands',
        subtitle: 'Lv.14–18 · Boss Arena · Ignis Rex',
        levelRange: 'Lv.14–18',
        bgmTheme: 'volcano',
      };
    }
    return {
      id: 'obsidian-cinderlands',
      name: 'Obsidian Cinderlands',
      region: 'Region 2 · Obsidian Cinderlands',
      subtitle: 'Lv.11–15 · Volcanic Wastes',
      levelRange: 'Lv.11–15',
      bgmTheme: 'volcano',
    };
  }

  if (x < 170) {
    return {
      id: 'frostpeak-mountains',
      name: 'Frostpeak Mountains',
      region: 'Region 1 · Verdant Highlands',
      subtitle: 'Lv.5–10 · Snow Summit',
      levelRange: 'Lv.5–10',
      bgmTheme: 'snow',
    };
  }
  if (x < 260) {
    return {
      id: 'training-meadow',
      name: 'Training Meadow',
      region: 'Region 1 · Verdant Highlands',
      subtitle: 'Lv.1–3 · Starter Grounds (Safe Sanctuary)',
      levelRange: 'Lv.1–3',
      bgmTheme: 'meadow',
      safeZone: true,
    };
  }
  if (x < 384) {
    return {
      id: 'east-wilds',
      name: 'East Wilds',
      region: 'Region 1 · Verdant Highlands',
      subtitle: 'Lv.1–5 · Slime & Goblin Glade',
      levelRange: 'Lv.1–5',
      bgmTheme: 'wilds',
    };
  }
  return {
    id: 'whispering-woods',
    name: 'Whispering Woods',
    region: 'Region 1 · Verdant Highlands',
    subtitle: 'Lv.6–10 · Haunted Forest',
    levelRange: 'Lv.6–10',
    bgmTheme: 'wilds',
  };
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

export function createTrainingMeadowMap(): GameMap {
  const tiles: MapTile[] = new Array(MAP_WIDTH * MAP_DEPTH);

  for (let tz = 0; tz < MAP_DEPTH; tz++) {
    for (let tx = 0; tx < MAP_WIDTH; tx++) {
      const idx = tz * MAP_WIDTH + tx;
      if (tz < SKY_Z) {
        tiles[idx] = { tx, tz, height: -10, surface: 'sky_void', walkable: false };
        continue;
      }
      const hash = (tx * 37 + tz * 17 + tx * tz * 3) % 23;
      const isFlower = hash === 0 || hash === 7 || hash === 15;
      tiles[idx] = {
        tx,
        tz,
        height: 0,
        surface: isFlower ? 'grass_flower' : 'grass',
        walkable: true,
      };
    }
  }

  const setTile = (tx: number, tz: number, surface: SurfaceType, height = 0, walkable = true) => {
    if (tx < 0 || tz < 0 || tx >= MAP_WIDTH || tz >= MAP_DEPTH) return;
    const tile = tiles[tz * MAP_WIDTH + tx];
    tile.surface = surface;
    tile.height = height;
    tile.walkable = walkable;
  };

  const setRect = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    surface: SurfaceType,
    height = 0,
    walkable = true,
  ) => {
    for (let tz = z0; tz <= z1; tz++) {
      for (let tx = x0; tx <= x1; tx++) {
        setTile(tx, tz, surface, height, walkable);
      }
    }
  };

  /**
   * Paints a cohesive, multi-surface ancient courtyard/shrine terrace styled like the
   * praised SE Ancient Meadow Ruins (central mosaic + cobble/stone rings + wildflower accents!).
   */
  const paintDecoratedCourtyard = (
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    baseH: number,
    outerSurf: SurfaceType,
    innerSurf: SurfaceType,
    accentSurf: SurfaceType,
    stepSide: 'west' | 'south' | 'north' = 'west',
  ) => {
    for (let tz = Math.floor(cz - rz - 2); tz <= Math.ceil(cz + rz + 2); tz++) {
      for (let tx = Math.floor(cx - rx - 2); tx <= Math.ceil(cx + rx + 2); tx++) {
        const dx = (tx + 0.5 - cx) / rx;
        const dz = (tz + 0.5 - cz) / rz;
        const ang = Math.atan2(dz, dx);
        const rim = 1 + Math.sin(ang * 3 + cx * 0.1) * 0.08 + Math.cos(ang * 5 - cz * 0.1) * 0.05;
        const d = Math.hypot(dx, dz);
        if (d <= rim) {
          const surf = (tx * 17 + tz * 23) % 6 === 0 ? accentSurf : outerSurf;
          setTile(tx, tz, surf, baseH, true);
        }
        if (d <= 0.68 * rim) {
          const upperH = Number((baseH + 0.58).toFixed(2));
          if (d <= 0.28) {
            setTile(tx, tz, 'cobble_mosaic', upperH, true);
          } else if (Math.abs(tx + 0.5 - cx) <= 1.2 || Math.abs(tz + 0.5 - cz) <= 1.2) {
            setTile(tx, tz, 'cobble', upperH, true);
          } else {
            const surf = (tx * 13 + tz * 7) % 5 === 0 ? accentSurf : (tx + tz) % 3 === 0 ? 'cobble' : innerSurf;
            setTile(tx, tz, surf, upperH, true);
          }
        }
      }
    }
    const midH = Number((baseH * 0.5).toFixed(2));
    const upperStepH = Number((baseH + 0.28).toFixed(2));
    if (stepSide === 'west') {
      setRect(Math.floor(cx - rx - 3), Math.floor(cz - 2), Math.floor(cx - rx - 1), Math.floor(cz + 2), 'stone_ledge', midH, true);
      setRect(Math.floor(cx - rx * 0.72), Math.floor(cz - 2), Math.floor(cx - rx * 0.64), Math.floor(cz + 2), 'stone_ledge', upperStepH, true);
    } else if (stepSide === 'south') {
      setRect(Math.floor(cx - 2), Math.floor(cz + rz + 1), Math.floor(cx + 2), Math.floor(cz + rz + 3), 'stone_ledge', midH, true);
      setRect(Math.floor(cx - 2), Math.floor(cz + rz * 0.64), Math.floor(cx + 2), Math.floor(cz + rz * 0.72), 'stone_ledge', upperStepH, true);
    } else {
      setRect(Math.floor(cx - 2), Math.floor(cz - rz - 3), Math.floor(cx + 2), Math.floor(cz - rz - 1), 'stone_ledge', midH, true);
      setRect(Math.floor(cx - 2), Math.floor(cz - rz * 0.72), Math.floor(cx + 2), Math.floor(cz - rz * 0.64), 'stone_ledge', upperStepH, true);
    }
  };

  // =========================================================================
  // BAND 3: VERDANT HIGHLANDS (z: 206..285)
  // Training Meadow stays EXACTLY 90×70 (x: 170..259, z: 210..279 -> +80, +72)!
  // =========================================================================
  const TMX = 80;
  const TMZ = 72;

  // --- ZONE 01: TRAINING MEADOW (Exact 90×70 preserved!) ---
  for (let tz = 162 + TMZ; tz <= 186 + TMZ; tz++) {
    for (let tx = 120 + TMX; tx <= 150 + TMX; tx++) {
      const dx = tx + 0.5 - (134.8 + TMX);
      const dz = tz + 0.5 - (174.0 + TMZ);
      const ang = Math.atan2(dz, dx);
      const r = Math.hypot(dx / 1.08, dz);
      const wobble = Math.sin(ang * 3 + 0.6) * 1.15 + Math.cos(ang * 5 - 0.4) * 0.65;
      if (r <= 2.75 + wobble * 0.25) {
        setTile(tx, tz, 'cobble_mosaic', 0.08, true);
      } else if (r <= 4.6 + wobble * 0.45) {
        setTile(tx, tz, (tx + tz) % 3 === 0 ? 'cobble' : 'dirt', 0.04, true);
      } else if (r <= 9.2 + wobble) {
        setTile(tx, tz, (tx * 7 + tz * 11) % 5 === 0 ? 'grass_flower' : 'grass', 0, true);
      }
    }
  }

  // North Highway: Training Meadow Spawn -> Havenbrook Town South Gate
  for (let tz = 192; tz <= 241; tz++) {
    const cx = Math.round(215 + Math.sin(tz * 0.14) * 1.4);
    for (let dx = -1; dx <= 1; dx++) setTile(cx + dx, tz, 'dirt', 0, true);
  }
  setRect(212, 204, 218, 208, 'cobble', 0.08, true);

  // South Meadow Trail across wooden bridge into Southern Silk Road
  for (let tz = 251; tz <= 292; tz++) {
    const cx = Math.round(215 + Math.sin(tz * 0.18) * 1.1);
    for (let dx = -1; dx <= 1; dx++) setTile(cx + dx, tz, 'dirt', 0, true);
  }
  setRect(213, 262, 217, 267, 'wood_bridge', 0.18, true);

  // Grand West-East Highway across Frostpeak <-> Training Meadow <-> East Wilds <-> Whispering Woods
  for (let tx = 112; tx <= 476; tx++) {
    const cz = tx >= 204 && tx <= 228 ? Math.round(246 + Math.sin(tx * 0.22) * 0.9) : Math.round(246 + Math.sin(tx * 0.045) * 2.2);
    for (let dz = -1; dz <= 1; dz++) {
      const existing = tiles[(cz + dz) * MAP_WIDTH + tx];
      if (existing && (existing.surface === 'cobble_mosaic' || existing.surface === 'cobble')) continue;
      setTile(tx, cz + dz, 'dirt', 0, true);
    }
  }
  setRect(168, 243, 171, 249, 'cobble', 0.08, true);
  setRect(258, 243, 261, 249, 'cobble', 0.08, true);
  setRect(382, 243, 385, 249, 'cobble', 0.08, true);

  // Training Meadow NW Highland Bluff, NE Timber Deck & Beloved SE Ancient Meadow Ruins!
  setRect(96 + TMX, 144 + TMZ, 122 + TMX, 164 + TMZ, 'grass_hill', 0.55, true);
  setRect(98 + TMX, 146 + TMZ, 114 + TMX, 158 + TMZ, 'grass_hill', 1.1, true);
  setRect(100 + TMX, 147 + TMZ, 108 + TMX, 153 + TMZ, 'stone_ledge', 1.72, true);
  setRect(123 + TMX, 154 + TMZ, 124 + TMX, 158 + TMZ, 'stone_ledge', 0.28, true);
  setRect(115 + TMX, 152 + TMZ, 116 + TMX, 155 + TMZ, 'stone_ledge', 0.82, true);
  setRect(109 + TMX, 149 + TMZ, 110 + TMX, 152 + TMZ, 'stone_ledge', 1.4, true);

  setRect(148 + TMX, 144 + TMZ, 174 + TMX, 164 + TMZ, 'grass_hill', 0.56, true);
  setRect(152 + TMX, 147 + TMZ, 170 + TMX, 161 + TMZ, 'wood_deck', 1.12, true);
  setRect(158 + TMX, 146 + TMZ, 172 + TMX, 154 + TMZ, 'wood_deck', 1.78, true);
  setRect(146 + TMX, 153 + TMZ, 147 + TMX, 157 + TMZ, 'wood_deck', 0.28, true);
  setRect(148 + TMX, 153 + TMZ, 149 + TMX, 157 + TMZ, 'wood_deck', 0.56, true);
  setRect(150 + TMX, 153 + TMZ, 151 + TMX, 157 + TMZ, 'wood_deck', 0.84, true);

  // SE Ancient Meadow Ruins (Exact cherished layout & textures!)
  setRect(148 + TMX, 184 + TMZ, 174 + TMX, 204 + TMZ, 'stone_ruin', 0.52, true);
  setRect(146 + TMX, 191 + TMZ, 147 + TMX, 195 + TMZ, 'stone_ledge', 0.26, true);
  for (let tz = 188 + TMZ; tz <= 200 + TMZ; tz++) {
    for (let tx = 153 + TMX; tx <= 169 + TMX; tx++) {
      const d = Math.hypot((tx + 0.5 - (161 + TMX)) / 1.15, tz + 0.5 - (194 + TMZ));
      if (d <= 3.3) {
        setTile(tx, tz, 'cobble_mosaic', 1.14, true);
      } else if (d <= 6.2) {
        const surf: SurfaceType = (tx * 13 + tz * 7) % 5 === 0 ? 'grass_flower' : (tx + tz) % 3 === 0 ? 'cobble' : 'stone_ruin';
        setTile(tx, tz, surf, 1.14, true);
      } else if (tx >= 154 + TMX && tx <= 168 + TMX && tz >= 189 + TMZ && tz <= 199 + TMZ) {
        const surf: SurfaceType = (tx * 5 + tz * 11) % 4 === 0 ? 'grass_hill' : 'stone_ruin';
        setTile(tx, tz, surf, 1.14, true);
      }
    }
  }
  setRect(152 + TMX, 192 + TMZ, 153 + TMX, 195 + TMZ, 'stone_ledge', 0.82, true);

  // --- ZONE 02: EXPANDED EAST WILDS (x: 260..383, z: 206..285) ---
  setRect(318, 214, 322, 278, 'dirt', 0, true);
  setRect(270, 214, 304, 236, 'grass_hill', 0.52, true);
  setRect(276, 218, 296, 230, 'grass_hill', 1.06, true);
  // Cohesive decorated East Wilds Glade Sanctum (matching SE Meadow Ruins quality!)
  paintDecoratedCourtyard(338, 226, 16, 12, 0.54, 'stone_ruin', 'stone_ruin', 'grass_flower', 'west');
  paintDecoratedCourtyard(348, 266, 15, 11, 0.52, 'grass_hill', 'stone_ruin', 'grass_flower', 'west');

  // --- ZONE 04: EXPANDED WHISPERING WOODS (x: 384..498, z: 206..285) ---
  setRect(394, 214, 466, 234, 'grass_hill', 0.54, true);
  paintDecoratedCourtyard(430, 224, 15, 10, 0.56, 'stone_ruin', 'stone_ruin', 'grass_hill', 'west');
  // Grand Decorated Moonlit Sanctum in SE Whispering Woods
  paintDecoratedCourtyard(450, 264, 18, 12, 0.56, 'stone_ruin', 'stone_ruin', 'grass_hill', 'west');
  // North forest trail into Obsidian Cinderlands
  setRect(422, 192, 427, 244, 'dirt', 0, true);

  // --- ZONE 03: EXPANDED FROSTPEAK MOUNTAINS (x: 12..169, z: 206..285) ---
  // Organic scalloped alpine ridges blending gradually into Glacier Ridge (ZERO straight cutoff lines!)
  for (let tz = 200; tz <= 284; tz++) {
    const edgeWobble = Math.round(Math.sin(tz * 0.14) * 5.5 + Math.cos(tz * 0.07) * 3.0);
    const maxSnowX = 166 + edgeWobble;
    for (let tx = 8; tx <= maxSnowX; tx++) {
      const surf: SurfaceType =
        tx > maxSnowX - 7 && (tx + tz) % 2 === 0
          ? 'mountain_rock'
          : (tx * 7 + tz * 13) % 5 === 0
            ? 'snow_hill'
            : 'snow';
      setTile(tx, tz, surf, 0, true);
    }
  }
  const paintAlpineRidge = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    surf: SurfaceType,
    height: number,
    seed: number,
  ) => {
    for (let tz = z0 - 6; tz <= z1 + 6; tz++) {
      const wEast = Math.round(Math.sin(tz * 0.13 + seed) * 4.5 + Math.cos(tz * 0.25) * 2.0);
      for (let tx = x0 - 6; tx <= x1 + 6; tx++) {
        const wNorth = Math.round(Math.sin(tx * 0.11 + seed) * 4.5 + Math.cos(tx * 0.23 - seed) * 2.5);
        const wSouth = Math.round(Math.cos(tx * 0.12 - seed) * 3.5);
        if (tx >= x0 && tx <= x1 + wEast && tz >= z0 + wNorth && tz <= z1 + wSouth) {
          setTile(tx, tz, (tx * 11 + tz * 7) % 6 === 0 ? 'snow_hill' : surf, height, true);
        }
      }
    }
  };
  paintAlpineRidge(114, 214, 152, 276, 'mountain_rock', 0.58, 1.1);
  setRect(146, 242, 162, 250, 'dirt', 0, true);
  setRect(144, 243, 145, 249, 'stone_ledge', 0.28, true);
  paintAlpineRidge(78, 215, 118, 274, 'mountain_rock', 1.28, 2.3);
  setRect(120, 243, 122, 249, 'stone_ledge', 0.92, true);
  paintAlpineRidge(46, 217, 82, 270, 'snow_hill', 2.0, 3.4);
  setRect(84, 238, 86, 244, 'snow', 1.64, true);
  paintAlpineRidge(22, 220, 50, 264, 'snow', 2.7, 4.7);
  setRect(52, 234, 54, 240, 'snow_hill', 2.35, true);
  setRect(24, 226, 38, 246, 'snow_hill', 3.4, true);
  setRect(39, 232, 40, 237, 'snow', 3.05, true);
  // Cohesive Alpine Stone Shrine Courtyard on Frostpeak mid-terrace!
  paintDecoratedCourtyard(100, 262, 12, 9, 1.28, 'mountain_rock', 'stone_ruin', 'snow_hill', 'north');

  // =========================================================================
  // BAND 2: CITADEL VALLEY & NORTHERN FRONTIER (z: 110..205)
  // =========================================================================

  // --- ZONE 05: EXPANDED GLACIER RIDGE (x: 12..149, z: 112..205) ---
  setRect(10, SKY_Z + 4, 152, OZ - 1, 'snow', 0, true);
  paintAlpineRidge(22, SKY_Z + 16, 82, SKY_Z + 72, 'snow_hill', 0.68, 5.2);
  paintAlpineRidge(28, SKY_Z + 24, 60, SKY_Z + 54, 'snow', 1.38, 6.1);
  setRect(84, SKY_Z + 42, 86, SKY_Z + 49, 'stone_ledge', 0.34, true);
  setRect(62, SKY_Z + 34, 64, SKY_Z + 40, 'stone_ledge', 1.02, true);
  paintDecoratedCourtyard(112, SKY_Z + 66, 13, 10, 0.28, 'mountain_rock', 'stone_ruin', 'snow_hill', 'north');

  // Scenic Winding Alpine Trade Road connecting Glacier Ridge east into Havenbrook Town (no plain straight strip!)
  for (let tx = 86; tx <= 160; tx++) {
    const cz = Math.round(SKY_Z + 47 + Math.sin((tx - 86) * 0.095) * 4.2 + Math.cos((tx - 86) * 0.21) * 1.4);
    for (let dz = -2; dz <= 2; dz++) {
      const isEdge = Math.abs(dz) === 2;
      const surf: SurfaceType = isEdge
        ? (tx + dz) % 2 === 0 ? 'stone_ruin' : 'snow'
        : dz === 0 && tx % 3 === 0
          ? 'cobble_mosaic'
          : 'cobble';
      setTile(tx, cz + dz, surf, isEdge ? 0.04 : 0.1, true);
    }
  }

  // --- HAVENBROOK TOWN (EXPANDED GRAND SAFE TOWN — organic feathered perimeter!) ---
  for (let tz = SKY_Z + 6; tz <= SKY_Z + 90; tz++) {
    const westEdge = Math.round(154 + Math.sin(tz * 0.09) * 5.0 + Math.cos(tz * 0.21) * 2.5);
    const eastEdge = Math.round(284 + Math.sin(tz * 0.08 + 1.2) * 4.5);
    for (let tx = westEdge; tx <= eastEdge; tx++) {
      const distW = tx - westEdge;
      const distE = eastEdge - tx;
      const distS = SKY_Z + 90 - tz;
      const edgeDist = Math.min(distW, distE, distS);
      if (edgeDist <= 3) {
        const surf: SurfaceType = (tx * 7 + tz * 13) % 3 === 0 ? 'cobble' : (tx + tz) % 2 === 0 ? 'grass_flower' : 'grass';
        setTile(tx, tz, surf, 0.06, true);
      } else {
        setTile(tx, tz, 'town_plaza', 0.12, true);
      }
    }
  }
  // Diverse Central Marketplace Plaza around (218.5, 158.0)
  for (let tz = SKY_Z + 32; tz <= SKY_Z + 64; tz++) {
    for (let tx = 194; tx <= 243; tx++) {
      const dx = tx + 0.5 - 218.5;
      const dz = tz + 0.5 - (SKY_Z + 48.0);
      const dist = Math.hypot(dx, dz);
      if (dist <= 6.2) {
        setTile(tx, tz, 'cobble_mosaic', 0.18, true);
      } else if (Math.abs(dx) <= 2.4 || Math.abs(dz) <= 2.4) {
        setTile(tx, tz, 'cobble', 0.18, true);
      } else if (Math.abs(dx) >= 14 && Math.abs(dx) <= 19 && Math.abs(dz) >= 9 && Math.abs(dz) <= 12) {
        setTile(tx, tz, 'grass_flower', 0.16, true);
      } else {
        setTile(tx, tz, (tx + tz) % 4 === 0 ? 'cobble' : 'town_plaza', 0.18, true);
      }
    }
  }
  // East town avenue leading into Obsidian Cinderlands
  setRect(282, SKY_Z + 44, 308, SKY_Z + 50, 'cobble', 0.1, true);

  // --- ZONE 06: EXPANDED OBSIDIAN CINDERLANDS (x: 288..405, z: 112..205) ---
  setRect(288, SKY_Z + 2, 498, OZ - 1, 'volcanic_ash', 0, true);
  setRect(302, SKY_Z + 12, 396, SKY_Z + 84, 'obsidian', 0.32, true);
  setRect(300, SKY_Z + 44, 301, SKY_Z + 50, 'stone_ledge', 0.16, true);
  setRect(318, SKY_Z + 16, 366, SKY_Z + 34, 'obsidian', 0.94, true);
  setRect(316, SKY_Z + 22, 317, SKY_Z + 27, 'stone_ledge', 0.62, true);
  setRect(318, SKY_Z + 62, 366, SKY_Z + 80, 'obsidian', 0.92, true);
  setRect(316, SKY_Z + 68, 317, SKY_Z + 73, 'stone_ledge', 0.62, true);
  // Cohesive Basalt Shrine Courtyard in Cinderlands
  paintDecoratedCourtyard(342, SKY_Z + 48, 12, 10, 0.34, 'obsidian', 'stone_ruin', 'volcanic_ash', 'west');

  // --- CALDERA OF IGNIS (EXPANDED BOSS ARENA — x: 406..498, z: 114..204) ---
  setRect(408, SKY_Z + 10, 494, SKY_Z + 86, 'obsidian', 0.58, true);
  setRect(406, SKY_Z + 44, 407, SKY_Z + 50, 'stone_ledge', 0.3, true);
  setRect(420, SKY_Z + 18, 484, SKY_Z + 78, 'volcanic_ash', 0.62, true);
  for (let tz = SKY_Z + 34; tz <= SKY_Z + 62; tz++) {
    for (let tx = 436; tx <= 468; tx++) {
      const d = Math.hypot(tx + 0.5 - 452, tz + 0.5 - (SKY_Z + 48));
      if (d <= 6.8) setTile(tx, tz, 'cobble_mosaic', 0.68, true);
      else if (d <= 12.5) setTile(tx, tz, (tx + tz) % 2 === 0 ? 'obsidian' : 'volcanic_ash', 0.68, true);
    }
  }

  // =========================================================================
  // BAND 1 SKY (z: 0..109) — FULLY CONNECTED TWISTING GRAND SKY STAIRCASE
  // & EXPANDED FLOATING SKY ARCHIPELAGO (y = 7.65..8.25!)
  // =========================================================================
  // Entrance plaza at TOP-RIGHT of Havenbrook Town (x: 254..258, z: 114..118)
  setRect(254, SKY_Z + 4, 258, SKY_Z + 8, 'cloud_step', 0.14, true);

  // Segment 1: North ascent (8 steps, x: 254..257, z: 113 -> 106, y: 0.40 -> 2.22)
  for (let i = 0; i < 8; i++) {
    setRect(254, SKY_Z + 3 - i, 257, SKY_Z + 3 - i, 'cloud_step', Number((0.4 + i * 0.26).toFixed(2)), true);
  }
  // Turn 1 Cloud Landing (x: 254..260, z: 102..105, y = 2.48)
  setRect(254, 102, 260, 105, 'cloud_stone', 2.48, true);

  // Segment 2: East twist ascent (7 steps, x: 261 -> 267, z: 102..105, y: 2.74 -> 4.30)
  for (let i = 0; i < 7; i++) {
    setRect(261 + i, 102, 261 + i, 105, 'cloud_step', Number((2.74 + i * 0.26).toFixed(2)), true);
  }
  // Turn 2 Cloud Landing (x: 268..272, z: 98..105, y = 4.56)
  setRect(268, 98, 272, 105, 'cloud_stone', 4.56, true);

  // Segment 3: North ascent (6 steps, x: 268..272, z: 97 -> 92, y: 4.82 -> 6.12)
  for (let i = 0; i < 6; i++) {
    setRect(268, 97 - i, 272, 97 - i, 'cloud_step', Number((4.82 + i * 0.26).toFixed(2)), true);
  }
  // Turn 3 Cloud Landing (FULL flush overlap: x: 252..272, z: 88..91, y = 6.38!)
  setRect(252, 88, 272, 91, 'cloud_stone', 6.38, true);

  // Segment 4: Final North ascent into Aethermoor Ruins (FIXED! Flush continuous steps from z=87 -> z=78!)
  for (let i = 0; i < 4; i++) {
    setRect(252, 86 - i * 2, 256, 87 - i * 2, 'cloud_step', Number((6.64 + i * 0.26).toFixed(2)), true);
  }
  setRect(252, 74, 257, 79, 'cloud_step', 7.65, true);

  // ORGANIC FLOATING SKY ISLAND: AETHERMOOR RUINS (x: 162..276, z: 14..78, y = 7.65!)
  for (let tz = 12; tz <= 80; tz++) {
    for (let tx = 160; tx <= 278; tx++) {
      const dx = (tx - 219) / 56;
      const dz = (tz - 46) / 31;
      const a = Math.atan2(dz, dx);
      const rim = 1 + Math.sin(a * 3 + 0.8) * 0.08 + Math.cos(a * 5 - 1.1) * 0.05;
      if (Math.hypot(dx, dz) <= rim) {
        setTile(tx, tz, 'cloud_turf', 7.65, true);
      }
    }
  }
  // Arrival terrace + cohesive ruined marble plaza in Aethermoor
  setRect(250, 68, 259, 77, 'cloud_step', 7.65, true);
  setRect(176, 24, 262, 66, 'cloud_stone', 7.7, true);
  for (let tz = 32; tz <= 58; tz++) {
    for (let tx = 196; tx <= 242; tx++) {
      const d = Math.hypot((tx + 0.5 - 219) / 1.3, tz + 0.5 - 45);
      if (d <= 6.2) setTile(tx, tz, 'cobble_mosaic', 7.78, true);
      else if (Math.abs(tx - 219) <= 2 || Math.abs(tz - 45) <= 2) setTile(tx, tz, 'broken_plaza', 7.78, true);
      else setTile(tx, tz, (tx + tz) % 3 === 0 ? 'cloud_stone' : 'broken_plaza', 7.78, true);
    }
  }

  // Connecting sky bridge to Eastern Storm Sanctuary Boss Courtyard
  setRect(272, 40, 286, 50, 'broken_plaza', 7.78, true);
  setRect(285, 40, 287, 50, 'cloud_step', 7.92, true);

  // ORGANIC STORM SANCTUARY (x: 286..346, z: 16..74, y = 8.05)
  for (let tz = 16; tz <= 74; tz++) {
    for (let tx = 286; tx <= 346; tx++) {
      const dx = (tx - 316) / 29;
      const dz = (tz - 45) / 27;
      const a = Math.atan2(dz, dx);
      const rim = 1 + Math.sin(a * 4 + 1.4) * 0.07;
      if (Math.hypot(dx, dz) <= rim) {
        setTile(tx, tz, 'cloud_stone', 8.05, true);
      }
      if (Math.hypot(dx, dz) <= 0.65) {
        setTile(tx, tz, (tx + tz) % 4 === 0 ? 'cobble_mosaic' : 'broken_plaza', 8.12, true);
      }
    }
  }
  buildFrontierTerrain(setTile);

  // =========================================================================
  // SCULPTED ORGANIC OVAL PONDS & VOLCANIC LAVA POOLS
  // =========================================================================
  const ponds: PondDef[] = [
    { id: 'spawn_spring', cx: 124.2 + TMX, cz: 180.5 + TMZ, rx: 3.5, rz: 2.4, waterY: 0, seed: 3.1 },
    { id: 'meadow_pond', cx: 112.0 + TMX, cz: 192.5 + TMZ, rx: 7.5, rz: 4.8, waterY: 0, seed: 1.4 },
    { id: 'meadow_creek', cx: 135.0 + TMX, cz: 192.5 + TMZ, rx: 5.4, rz: 2.6, waterY: 0, seed: 2.8 },
    { id: 'slime_pond', cx: 294.0, cz: 268.0, rx: 8.2, rz: 5.0, waterY: 0, seed: 4.1 },
    { id: 'wilds_pond_n', cx: 308.0, cz: 224.0, rx: 6.4, rz: 4.0, waterY: 0, seed: 3.7 },
    { id: 'woods_pond', cx: 406.0, cz: 268.0, rx: 7.8, rz: 5.0, waterY: 0, seed: 6.2 },
    { id: 'frost_tarn', cx: 88.0, cz: 264.0, rx: 5.6, rz: 3.8, waterY: 1.28, seed: 5.3, icy: true },
    { id: 'glacier_lake', cx: 102.0, cz: SKY_Z + 24.0, rx: 8.0, rz: 5.0, waterY: 0, seed: 7.4, icy: true },
    { id: 'lava_pool_1', cx: 374.0, cz: SKY_Z + 22.0, rx: 6.4, rz: 4.2, waterY: 0, seed: 8.1, lava: true },
    { id: 'lava_pool_2', cx: 374.0, cz: SKY_Z + 74.0, rx: 6.4, rz: 4.2, waterY: 0, seed: 9.2, lava: true },
  ];

  for (const pond of ponds) {
    const minTx = Math.max(1, Math.floor(pond.cx - pond.rx - 2));
    const maxTx = Math.min(MAP_WIDTH - 2, Math.ceil(pond.cx + pond.rx + 2));
    const minTz = Math.max(SKY_Z + 1, Math.floor(pond.cz - pond.rz - 2));
    const maxTz = Math.min(MAP_DEPTH - 2, Math.ceil(pond.cz + pond.rz + 2));

    for (let tz = minTz; tz <= maxTz; tz++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = tiles[tz * MAP_WIDTH + tx];
        if (!tile || tile.surface === 'wood_bridge') continue;
        const px = tx + 0.5;
        const pz = tz + 0.5;
        if (isInsidePond(px, pz, pond)) {
          tile.surface = pond.lava ? 'lava' : 'water';
          tile.height = pond.waterY;
          tile.walkable = false;
        } else {
          const dx = (px - pond.cx) / (pond.rx + 1.2);
          const dz = (pz - pond.cz) / (pond.rz + 1.2);
          const angle = Math.atan2(dz, dx);
          const apronScale = organicOvalRadiusScale(angle, pond.seed);
          if (Math.hypot(dx, dz) <= apronScale && Math.abs(tile.height - pond.waterY) > 0.01) {
            tile.height = pond.waterY;
            tile.surface = pond.lava ? 'volcanic_ash' : pond.icy ? (pond.waterY > 0.5 ? 'mountain_rock' : 'snow') : 'grass';
            tile.walkable = true;
          }
        }
      }
    }
  }

  // Stepping stones inside Meadow Pond & Slime Pond
  setRect(108 + TMX, 191 + TMZ, 109 + TMX, 192 + TMZ, 'stone_ledge', 0.16, true);
  setRect(112 + TMX, 192 + TMZ, 113 + TMX, 193 + TMZ, 'stone_ledge', 0.24, true);
  setRect(292, 267, 293, 268, 'stone_ledge', 0.18, true);

  // =========================================================================
  // SOUTHERN SILK ROAD + NATURAL BIOME BLENDING
  // =========================================================================
  shapeLandscape(tiles);

  // =========================================================================
  // REGION 5: XENON EXPANSE (Lv.70–85+ ORGANIC ALIEN RIFT, z: 380..475!)
  // =========================================================================
  setRect(0, ALIEN_Z, MAP_WIDTH - 1, MAP_DEPTH - 1, 'sky_void', -10, false);
  // Solid sealed border apron along z = 378..383 (no empty gap between Silk Road & Xenon Expanse!)
  setRect(14, ALIEN_Z - 2, MAP_WIDTH - 15, ALIEN_Z + 3, 'obsidian', 0.12, true);
  // Organic crescent alien rift continent (non-blocky on World Map!)
  for (let tz = ALIEN_Z + 2; tz <= MAP_DEPTH - 4; tz++) {
    for (let tx = 20; tx <= MAP_WIDTH - 20; tx++) {
      const dx = (tx - 256) / 218;
      const dz = (tz - (ALIEN_Z + 44)) / 46;
      const a = Math.atan2(dz, dx);
      const rim = 1 + Math.sin(a * 4 + 0.5) * 0.09 + Math.cos(a * 7 - 0.8) * 0.05;
      if (Math.hypot(dx, dz) <= rim) {
        setTile(tx, tz, 'alien_turf', 0.12, true);
      }
    }
  }
  // Grand Xenon Rift Gate paved passage (x: 249..259, z: 375..392)
  setRect(XENON_GATE_X - 5, ALIEN_Z - 5, XENON_GATE_X + 5, ALIEN_Z + 12, 'alien_crater', 0.12, true);
  // Bioluminescent crater rings & stepped alien mesas
  for (const [cx0, cz0, r] of XENON_CRATERS) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.hypot(dx, dz);
        if (d <= r) {
          const isRim = d > r - 3.5;
          setTile(cx0 + dx, cz0 + dz, isRim ? 'alien_turf' : 'alien_crater', isRim ? 0.42 : 0.16, true);
        }
      }
    }
  }
  setRect(96, ALIEN_Z + 16, 122, ALIEN_Z + 26, 'alien_crater', 0.48, true);
  setRect(388, ALIEN_Z + 16, 418, ALIEN_Z + 28, 'alien_crater', 0.48, true);

  // =========================================================================
  // ORGANIC NON-BLOCKY WORLD COASTLINE SCULPTOR (Mainland Band 2-4!)
  // Carves natural bays, coves, and rounded peninsulas so the World Map looks
  // like a rich handcrafted archipelago instead of a square grid!
  // =========================================================================
  for (let tz = SKY_Z; tz < ALIEN_Z; tz++) {
    const westEdge = Math.round(12 + Math.sin(tz * 0.055) * 7 + Math.cos(tz * 0.13) * 4 + (tz < 130 ? (130 - tz) * 0.6 : 0));
    const eastEdge = Math.round(MAP_WIDTH - 13 + Math.sin(tz * 0.05 + 1.4) * 7 + Math.cos(tz * 0.12) * 4 - (tz < 130 ? (130 - tz) * 0.6 : 0));
    for (let tx = 0; tx < MAP_WIDTH; tx++) {
      if (tx < westEdge || tx > eastEdge) {
        setTile(tx, tz, 'sky_void', -10, false);
      }
    }
  }
  // Gently scalloped northern cliff rim along Band 2 (keeping Sky Staircase base untouched!)
  for (let tx = 0; tx < MAP_WIDTH; tx++) {
    if (tx >= 246 && tx <= 276) continue; // Keep Sky Staircase base intact!
    const northCut = SKY_Z + Math.round(5 + Math.sin(tx * 0.045) * 4 + Math.cos(tx * 0.11) * 2.5);
    for (let tz = SKY_Z; tz < northCut; tz++) {
      setTile(tx, tz, 'sky_void', -10, false);
    }
  }

  // =========================================================================
  // PROPS, ARCHITECTURE, COHESIVE RUINS & SCENIC 2× BIOMES
  // =========================================================================
  const props: MapProp[] = [];
  let propCounter = 0;

  const addProp = (
    kind: PropKind,
    x: number,
    z: number,
    opts: {
      halfWidth: number;
      halfDepth: number;
      height: number;
      rotationY?: number;
      standable: boolean;
      solid: boolean;
      signTitle?: string;
      signLines?: string[];
      chestGold?: number;
      chestItemId?: string;
      chestTitle?: string;
    },
  ) => {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 1 || tz < 1 || tx >= MAP_WIDTH - 1 || tz >= MAP_DEPTH - 1) return;
    const tile = tiles[tz * MAP_WIDTH + tx];
    if (tile && tile.surface === 'sky_void' && kind !== 'cloud_puff' && kind !== 'alien_wall' && kind !== 'alien_guard') return;
    const baseY = tile && tile.surface !== 'sky_void' ? tile.height : 0;
    props.push({ id: `${kind}_${propCounter++}`, kind, x, z, baseY, ...opts });
  };

  let rngSeed = 1337421;
  const rand = (): number => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };

  const canPlaceScatter = (x: number, z: number, clearR: number): boolean => {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 6 || tz < 6 || tx >= MAP_WIDTH - 6 || tz >= MAP_DEPTH - 6) return false;
    const tile = tiles[tz * MAP_WIDTH + tx];
    if (!tile || !tile.walkable) return false;
    if (
      tile.surface === 'water' ||
      tile.surface === 'lava' ||
      tile.surface === 'river_jade' ||
      tile.surface === 'sky_void' ||
      tile.surface === 'wood_bridge' ||
      tile.surface === 'cloud_step' ||
      tile.surface === 'dirt' ||
      tile.surface === 'cobble' ||
      tile.surface === 'cobble_mosaic' ||
      tile.surface === 'town_plaza'
    ) {
      return false;
    }
    const keepClear: Array<[number, number, number]> = [
      [134.5 + TMX, 173.8 + TMZ, 12.5],
      [218.5, SKY_Z + 48.0, 26.0],
      [256.0, SKY_Z + 6.0, 9.0],
      [254.0, 74.0, 8.0],
      [452.0, SKY_Z + 48.0, 15.0],
      [316.0, 45.0, 14.0],
      [XENON_GATE_X, ALIEN_Z, 16.0],
      [338, 226, 15], [348, 266, 14], [430, 224, 14], [450, 264, 16],
      [100, 262, 12], [112, SKY_Z + 66, 13], [342, SKY_Z + 48, 12],
    ];
    for (const [kx, kz, kr] of keepClear) {
      if (Math.hypot(x - kx, z - kz) < kr) return false;
    }
    const h0 = tile.height;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nt = tiles[(tz + dz) * MAP_WIDTH + (tx + dx)];
        if (!nt || !nt.walkable || Math.abs(nt.height - h0) > 0.35) return false;
      }
    }
    for (const p of props) {
      if (!p.solid) continue;
      const minD = Math.max(p.halfWidth, p.halfDepth) + clearR + 0.9;
      if (Math.abs(p.x - x) < minD && Math.abs(p.z - z) < minD) return false;
    }
    return true;
  };

  const addScatteredKind = (kind: PropKind, x: number, z: number): void => {
    const rotY = rand() * Math.PI * 2;
    switch (kind) {
      case 'tree':
        addProp('tree', x, z, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, rotationY: rotY, standable: false, solid: true });
        break;
      case 'tree_pine':
        addProp('tree_pine', x, z, { halfWidth: 0.4, halfDepth: 0.4, height: 3.3, rotationY: rotY, standable: false, solid: true });
        break;
      case 'tree_snow_pine':
        addProp('tree_snow_pine', x, z, { halfWidth: 0.4, halfDepth: 0.4, height: 3.3, rotationY: rotY, standable: false, solid: true });
        break;
      case 'tree_dead':
        addProp('tree_dead', x, z, { halfWidth: 0.38, halfDepth: 0.38, height: 2.6, rotationY: rotY, standable: false, solid: true });
        break;
      case 'boulder_large':
        addProp('boulder_large', x, z, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, rotationY: rotY, standable: true, solid: true });
        break;
      case 'rock_spire':
        addProp('rock_spire', x, z, { halfWidth: 1.05, halfDepth: 1.0, height: 2.1, rotationY: rotY, standable: true, solid: true });
        break;
      case 'rock':
        addProp('rock', x, z, { halfWidth: 0.44, halfDepth: 0.42, height: 0.68, rotationY: rotY, standable: true, solid: true });
        break;
      case 'bush':
        addProp('bush', x, z, { halfWidth: 0.3, halfDepth: 0.28, height: 0.55, standable: false, solid: false });
        break;
      case 'flower_bed':
        addProp('flower_bed', x, z, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
        break;
      case 'log_bench':
        addProp('log_bench', x, z, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: rotY, standable: true, solid: true });
        break;
      case 'obsidian_crystal':
        addProp('obsidian_crystal', x, z, { halfWidth: 0.46, halfDepth: 0.46, height: 2.1, rotationY: rotY, standable: false, solid: true });
        break;
      case 'pillar':
        addProp('pillar', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 1.65, standable: true, solid: true });
        break;
      case 'broken_pillar':
        addProp('broken_pillar', x, z, { halfWidth: 0.38, halfDepth: 0.38, height: 1.35, rotationY: rotY, standable: true, solid: true });
        break;
      case 'brazier':
        addProp('brazier', x, z, { halfWidth: 0.35, halfDepth: 0.35, height: 1.2, standable: false, solid: true });
        break;
      case 'lantern':
        addProp('lantern', x, z, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
        break;
      case 'crate':
        addProp('crate', x, z, { halfWidth: 0.42, halfDepth: 0.42, height: 0.74, rotationY: rotY, standable: true, solid: true });
        break;
      case 'barrel':
        addProp('barrel', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 0.76, standable: true, solid: true });
        break;
      case 'ruined_castle':
        addProp('ruined_castle', x, z, { halfWidth: 3.1, halfDepth: 2.5, height: 4.4, rotationY: rotY, standable: false, solid: true });
        break;
      case 'ruined_hut':
        addProp('ruined_hut', x, z, { halfWidth: 1.45, halfDepth: 1.2, height: 2.0, rotationY: rotY, standable: false, solid: true });
        break;
      case 'alien_spire':
        addProp('alien_spire', x, z, { halfWidth: 0.65, halfDepth: 0.65, height: 3.6, rotationY: rotY, standable: false, solid: true });
        break;
      case 'alien_pod':
        addProp('alien_pod', x, z, { halfWidth: 1.35, halfDepth: 1.35, height: 2.2, rotationY: rotY, standable: false, solid: true });
        break;
    }
  };

  const scatterRegion = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    entries: Array<{ kind: PropKind; count: number; clearR: number }>,
  ) => {
    for (const entry of entries) {
      let placed = 0;
      let attempts = 0;
      while (placed < entry.count && attempts < entry.count * 12) {
        attempts++;
        const px = x0 + rand() * (x1 - x0);
        const pz = z0 + rand() * (z1 - z0);
        if (!canPlaceScatter(px, pz, entry.clearR)) continue;
        addScatteredKind(entry.kind, Number(px.toFixed(1)), Number(pz.toFixed(1)));
        placed++;
      }
    }
  };

  /** Furnishes a decorated courtyard with cohesive centerpiece, pillars, lights & framing flora! */
  const furnishCourtyard = (
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    style: 'meadow' | 'haunted' | 'frost' | 'volcanic',
  ) => {
    addProp('broken_fountain', cx, cz, { halfWidth: 0.95, halfDepth: 0.95, height: 1.25, standable: true, solid: true });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      addProp('broken_pillar', cx + sx * (rx * 0.55), cz + sz * (rz * 0.52), {
        halfWidth: 0.36,
        halfDepth: 0.36,
        height: 1.35,
        rotationY: sx * sz * 0.28,
        standable: true,
        solid: true,
      });
      if (style === 'meadow') {
        addProp('lantern', cx + sx * (rx * 0.32), cz + sz * (rz * 0.32), { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
        addProp('flower_bed', cx + sx * (rx * 0.22), cz + sz * (rz * 0.26), { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
      } else {
        addProp('brazier', cx + sx * (rx * 0.34), cz + sz * (rz * 0.34), { halfWidth: 0.35, halfDepth: 0.35, height: 1.2, standable: false, solid: true });
      }
    }
    const edgeTree: PropKind = style === 'meadow' ? 'tree' : style === 'frost' ? 'tree_snow_pine' : 'tree_dead';
    addProp(edgeTree, cx - rx * 0.85, cz - 1, { halfWidth: 0.42, halfDepth: 0.42, height: 3.0, standable: false, solid: true });
    addProp(edgeTree, cx + rx * 0.85, cz + 1, { halfWidth: 0.42, halfDepth: 0.42, height: 3.0, standable: false, solid: true });
    if (style === 'meadow') {
      addProp('log_bench', cx - 3.5, cz + rz * 0.4, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.35, standable: true, solid: true });
    } else if (style === 'volcanic') {
      addProp('obsidian_crystal', cx - rx * 0.72, cz + rz * 0.5, { halfWidth: 0.46, halfDepth: 0.46, height: 2.1, standable: false, solid: true });
      addProp('obsidian_crystal', cx + rx * 0.72, cz - rz * 0.5, { halfWidth: 0.46, halfDepth: 0.46, height: 2.1, standable: false, solid: true });
    } else {
      addProp('boulder_large', cx - rx * 0.78, cz + rz * 0.65, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, standable: true, solid: true });
      addProp('boulder_large', cx + rx * 0.78, cz + rz * 0.65, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, standable: true, solid: true });
    }
  };

  // =========================================================================
  // 1. NATURAL WOODLAND SPAWN GLADE (Training Meadow kept exact 90×70!)
  // =========================================================================
  addProp('signpost', 137.8 + TMX, 174.4 + TMZ, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Controls & Combat',
    signLines: [
      '🧭 <strong>Move &amp; Jump:</strong> Use <strong>WASD</strong> to walk/swim and <strong>Space</strong> to jump. Reach <strong>Level 10</strong> to unlock <strong>Double Jump</strong>!',
      '⚔ <strong>Hold to Auto-Cast:</strong> Hold <strong>J / Left-Click</strong> (Lv.1), <strong>L / Right-Click</strong> (Lv.4), <strong>2</strong> (Lv.7), or <strong>3</strong> Ultimate (Lv.10) to cast continuously!',
      '🎯 <strong>Practice East:</strong> Try your attacks on the training dummies nearby, then head east into <strong>East Wilds (Lv.1–5)</strong> to battle Slimes!',
    ],
  });
  addProp('signpost', 131.6 + TMX, 171.6 + TMZ, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Bag, Stats & Potions',
    signLines: [
      '🎒 <strong>Inventory [I]:</strong> Left side shows your Hero wearing equipped gear; right side shows 1×1 item squares. <strong>Hover any item</strong> for Name, Stats &amp; Before → After stat changes!',
      '⭐ <strong>Stats &amp; Arch Sigma Skills [K]:</strong> Press <strong>[K]</strong> to spend AP &amp; SP quickly with <strong>+1 / +5 / +10</strong> buttons, and switch Job Tiers at the top right!',
      '🧪 <strong>Quick Potions &amp; Map:</strong> Press <strong>[Q] / [R]</strong> for HP/MP potions, and <strong>[M]</strong> to cycle Small Map → Big Map → World Map!',
    ],
  });
  addProp('signpost', 135.4 + TMX, 169.4 + TMZ, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Towns, Shops & Map',
    signLines: [
      '🏘 <strong>Havenbrook Town [T]:</strong> Follow the north forest trail or press <strong>[T]</strong> anytime to return to Havenbrook Town!',
      '🚪 <strong>Enterable Shops [E]:</strong> Walk up to Apothecary &amp; Blacksmith doors in every town to buy potions and <strong>town-exclusive class armor</strong>.',
      '🗺 <strong>Map Pins &amp; Guide Arrow [B]:</strong> Pin any destination on the World Map to summon a floating compass arrow right above your head!',
    ],
  });

  addProp('house', 122.2 + TMX, 167.4 + TMZ, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: 0.28, standable: false, solid: true });
  addProp('town_well', 129.6 + TMX, 178.4 + TMZ, { halfWidth: 0.8, halfDepth: 0.8, height: 2.2, standable: false, solid: true });

  for (const [tx, tz] of [
    [125.6, 164.8], [128.4, 165.4], [142.2, 165.6], [146.4, 167.8],
    [120.8, 172.2], [119.5, 176.8], [146.2, 179.4], [141.8, 182.8],
    [129.2, 184.4], [147.8, 170.8],
  ]) {
    addProp('tree', tx + TMX, tz + TMZ, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, rotationY: (tx * 0.7) % 6.28, standable: false, solid: true });
  }
  for (const [px, pz] of [
    [123.0, 163.2], [144.8, 164.0], [118.2, 182.5], [145.6, 184.2], [139.5, 185.2],
  ]) {
    addProp('tree_pine', px + TMX, pz + TMZ, { halfWidth: 0.4, halfDepth: 0.4, height: 3.3, rotationY: (px * 0.5) % 6.28, standable: false, solid: true });
  }
  addProp('boulder_large', 121.6 + TMX, 184.0 + TMZ, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, rotationY: 0.6, standable: true, solid: true });
  addProp('boulder_large', 147.2 + TMX, 166.2 + TMZ, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, rotationY: 2.1, standable: true, solid: true });
  for (const [rx, rz] of [
    [127.2, 181.2], [122.4, 177.2], [140.4, 168.4], [143.2, 178.2], [130.8, 166.8],
  ]) {
    addProp('rock', rx + TMX, rz + TMZ, { halfWidth: 0.44, halfDepth: 0.42, height: 0.68, rotationY: (rx * 1.1) % 6.28, standable: true, solid: true });
  }
  for (const [lx, lz] of [
    [133.2, 168.6], [137.4, 168.6], [130.2, 175.8], [140.2, 176.2], [132.8, 180.6],
  ]) {
    addProp('lantern', lx + TMX, lz + TMZ, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  }
  addProp('log_bench', 128.4 + TMX, 176.8 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.42, standable: true, solid: true });
  addProp('log_bench', 140.4 + TMX, 170.8 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: -0.35, standable: true, solid: true });
  addProp('log_bench', 120.5 + TMX, 186.5 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.35, standable: true, solid: true });

  for (const [bx, bz] of [
    [126.4, 178.6], [127.8, 182.8], [122.2, 176.2], [129.8, 168.8],
    [141.6, 169.2], [143.4, 176.6], [139.2, 181.2], [132.2, 182.6],
  ]) {
    addProp('bush', bx + TMX, bz + TMZ, { halfWidth: 0.3, halfDepth: 0.28, height: 0.55, standable: false, solid: false });
  }
  for (const [fx, fz] of [
    [128.8, 173.4], [126.2, 177.2], [125.6, 182.4], [128.4, 180.6],
    [131.0, 169.4], [138.6, 169.8], [141.4, 172.6], [141.8, 177.8],
    [138.4, 179.4], [131.6, 180.4], [124.2, 171.2], [145.2, 171.8],
    [118.0, 188.5], [105.0, 188.5], [114.5, 198.2], [128.0, 194.5],
  ]) {
    addProp('flower_bed', fx + TMX, fz + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
  }

  // =========================================================================
  // 2. EXPANDED HAVENBROOK TOWN — DIVERSE ORIENTATIONS + ZERO PHASING!
  //    (All buildings keep LOCAL halfWidth/halfDepth; getPropWorldHalfExtents
  //     rotates collision bounds accurately to match courtyardArt 1:1!)
  // =========================================================================
  addProp('town_hall', 218.5, 128.5, { halfWidth: 2.85, halfDepth: 1.9, height: 4.5, rotationY: 0, standable: false, solid: true });
  addProp('town_inn', 184.5, 148.0, { halfWidth: 2.45, halfDepth: 1.75, height: 4.8, rotationY: 0, standable: false, solid: true });
  addProp('town_inn', 256.5, 174.0, { halfWidth: 2.45, halfDepth: 1.75, height: 4.8, rotationY: -Math.PI / 2, standable: false, solid: true });
  addProp('town_smithy', 192.5, 132.5, { halfWidth: 2.0, halfDepth: 1.55, height: 3.2, rotationY: 0, standable: false, solid: true });
  addProp('town_smithy', 184.0, 174.0, { halfWidth: 2.0, halfDepth: 1.55, height: 3.2, rotationY: Math.PI / 2, standable: false, solid: true });
  addProp('town_apothecary', 248.0, 147.5, { halfWidth: 2.0, halfDepth: 1.55, height: 3.4, rotationY: 0, standable: false, solid: true });
  addProp('town_library', 266.0, 134.0, { halfWidth: 2.35, halfDepth: 1.75, height: 4.8, rotationY: -Math.PI / 2, standable: false, solid: true });
  addProp('town_library', 170.0, 178.0, { halfWidth: 2.35, halfDepth: 1.75, height: 4.8, rotationY: Math.PI / 2, standable: false, solid: true });

  for (const [tx, tz] of [
    [164.0, 124.0], [164.0, 190.0], [274.0, 190.0], [244.0, 124.0],
  ]) {
    addProp('town_tower', tx, tz, { halfWidth: 1.55, halfDepth: 1.55, height: 6.2, standable: false, solid: true });
  }

  // 22 Cozy Timber Cottages facing diverse cardinal directions around Havenbrook!
  const houseCoords: Array<[number, number, number]> = [
    [176.0, 126.0, 0], [202.0, 124.0, Math.PI / 2], [234.0, 124.0, -Math.PI / 2],
    [172.0, 158.0, Math.PI / 2], [268.0, 148.0, -Math.PI / 2], [270.0, 162.0, -Math.PI / 2],
    [176.0, 186.0, Math.PI], [192.0, 188.0, Math.PI], [204.0, 188.0, Math.PI / 2],
    [232.0, 188.0, -Math.PI / 2], [246.0, 188.0, Math.PI], [260.0, 188.0, Math.PI],
    [186.0, 162.0, Math.PI / 2], [170.0, 140.0, Math.PI / 2], [272.0, 176.0, -Math.PI / 2],
    [218.5, 190.0, Math.PI], [196.0, 140.0, 0], [254.0, 134.0, -Math.PI / 2],
    [166.0, 150.0, Math.PI / 2], [274.0, 138.0, -Math.PI / 2], [208.0, 180.0, Math.PI], [228.0, 180.0, Math.PI],
  ];
  for (const [x, z, rot] of houseCoords) {
    addProp('house', x, z, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: rot, standable: false, solid: true });
  }

  // Market Stalls, Food Stands, Flower Carts, Bulletin Board, Windmill, Hero Statue & Guild Banners!
  for (const [sx, sz, rot] of [
    [204.5, 146.5, 0], [232.5, 146.5, 0],
    [198.5, 156.0, Math.PI / 2], [238.5, 156.0, -Math.PI / 2],
    [204.5, 169.5, Math.PI], [232.5, 169.5, Math.PI],
  ]) {
    addProp('stall', sx, sz, { halfWidth: 1.0, halfDepth: 0.65, height: 1.6, rotationY: rot, standable: true, solid: true });
  }
  // Lively Havenbrook Food Stands (Ramen, Skewers & Bakery!) + Flower Carts!
  addProp('food_stand', 206.5, 141.5, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, rotationY: 0, standable: true, solid: true });
  addProp('food_stand', 231.0, 141.5, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, rotationY: 0, standable: true, solid: true });
  addProp('food_stand', 218.5, 174.0, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, rotationY: Math.PI, standable: true, solid: true });
  addProp('flower_cart', 209.0, 155.0, { halfWidth: 0.9, halfDepth: 0.65, height: 1.35, rotationY: 0.35, standable: true, solid: true });
  addProp('flower_cart', 228.5, 164.0, { halfWidth: 0.9, halfDepth: 0.65, height: 1.35, rotationY: -0.4, standable: true, solid: true });
  addProp('bulletin_board', 212.5, 144.0, {
    halfWidth: 0.95,
    halfDepth: 0.28,
    height: 1.85,
    standable: false,
    solid: true,
    signTitle: 'Havenbrook Town Notice Board',
    signLines: [
      '🍖 <strong>Food Festival:</strong> Visit Chef Bao’s sizzling Food Stand in the North Plaza for warm snacks &amp; stews!',
      '🗝 <strong>Xenon Rift Expedition:</strong> Seek <strong>Pilgrim Ezra</strong> in <strong>Vermilion Kilns</strong> to unlock the southern Xenon Rift Gate!',
      '✨ <strong>Whispered Rumor:</strong> Travelers report seeing the legendary <em>Master Sigma</em> aiding strangers along the Silk Road.',
      '💎 <strong>Explorer Bounty:</strong> 20+ hidden Golden Treasure Chests and Glowing Healing Shrines await across the realm — climb boulders to find secret stashes!',
    ],
  });
  addProp('windmill', 168.0, 132.0, { halfWidth: 1.75, halfDepth: 1.75, height: 6.4, standable: false, solid: true });
  addProp('statue', 218.5, 139.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  addProp('healing_shrine', 201.0, 162.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 235.0, 166.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('hay_bale', 173.0, 134.0, { halfWidth: 0.65, halfDepth: 0.55, height: 0.72, rotationY: 0.25, standable: true, solid: true });
  addProp('hay_bale', 174.4, 135.2, { halfWidth: 0.65, halfDepth: 0.55, height: 0.72, rotationY: -0.35, standable: true, solid: true });
  for (const [bx, bz] of [
    [211, 195], [220, 195], [162, 153], [162, 161], [276, 153], [276, 161],
    [208, 133], [229, 133],
  ]) {
    addProp('banner_pole', bx, bz, { halfWidth: 0.25, halfDepth: 0.25, height: 3.1, standable: false, solid: true });
  }
  // Extra Havenbrook cottages for a bustling medieval city feel!
  for (const [hx, hz, hrot] of [
    [194.0, 178.0, Math.PI], [242.0, 178.0, Math.PI],
    [256.0, 162.0, -Math.PI / 2], [182.0, 138.0, Math.PI / 2],
  ]) {
    addProp('house', hx, hz, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: hrot, standable: false, solid: true });
  }
  addProp('fountain', 218.5, 158.0, { halfWidth: 1.15, halfDepth: 1.15, height: 1.4, standable: true, solid: true });
  addProp('town_well', 192.0, 152.0, { halfWidth: 0.8, halfDepth: 0.8, height: 1.8, standable: true, solid: true });
  addProp('town_well', 246.5, 162.0, { halfWidth: 0.8, halfDepth: 0.8, height: 1.8, standable: true, solid: true });

  // Scenic details lining the curved Glacier Ridge <-> Havenbrook Alpine Trade Road!
  for (let tx = 92; tx <= 152; tx += 12) {
    const cz = Math.round(SKY_Z + 47 + Math.sin((tx - 86) * 0.095) * 4.2 + Math.cos((tx - 86) * 0.21) * 1.4);
    addProp(tx % 24 === 0 ? 'brazier' : 'lantern', tx, cz - 3.2, { halfWidth: 0.28, halfDepth: 0.28, height: 1.4, standable: false, solid: true });
    addProp('banner_pole', tx + 5, cz + 3.4, { halfWidth: 0.25, halfDepth: 0.25, height: 3.1, standable: false, solid: true });
    if (tx % 24 === 8) {
      addProp('log_bench', tx, cz + 3.2, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.12, standable: true, solid: true });
    }
  }

  // =========================================================================
  // INTERACTIVE RPG LANDMARKS ACROSS EVERY REGION (7/10+ LIVING WORLD!)
  // Healing Shrines, Hidden Treasure Chests, Bounce Shrooms, Campfires,
  // Ice Crystals, Magma Vents, Windmill, Fishing Pier, Statues & Alien Beacons!
  // =========================================================================
  // Training Meadow extra interactive fun
  addProp('windmill', 186.0, 224.0, { halfWidth: 1.75, halfDepth: 1.75, height: 6.4, standable: false, solid: true });
  addProp('hay_bale', 191.5, 225.5, { halfWidth: 0.65, halfDepth: 0.55, height: 0.72, standable: true, solid: true });
  addProp('healing_shrine', 207.5, 241.5, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('fishing_pier', 197.5, 260.5, { halfWidth: 1.6, halfDepth: 1.1, height: 0.35, standable: true, solid: false });
  addProp('bounce_shroom', 202.0, 232.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('bounce_shroom', 242.0, 234.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('campfire', 226.0, 252.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('treasure_chest', 184.0, 221.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Meadow Bluff Chest', chestGold: 120, chestItemId: 'hp_pot_m' });

  // East Wilds landmarks
  addProp('healing_shrine', 318.0, 244.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 290.0, 244.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('bounce_shroom', 306.0, 256.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('bounce_shroom', 352.0, 238.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('fishing_pier', 294.0, 262.0, { halfWidth: 1.6, halfDepth: 1.1, height: 0.35, standable: true, solid: false });
  addProp('treasure_chest', 338.0, 222.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'East Wilds Sanctum Chest', chestGold: 220, chestItemId: 'exp_coupon_2x' });
  addProp('treasure_chest', 362.0, 272.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Glade Explorer Chest', chestGold: 260, chestItemId: 'warrior_tonic' });

  // Whispering Woods landmarks
  addProp('healing_shrine', 420.0, 246.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 412.0, 242.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('bounce_shroom', 432.0, 252.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('statue', 450.0, 256.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  addProp('treasure_chest', 460.0, 222.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Haunted Woods Coffer', chestGold: 380, chestItemId: 'weapon_scroll_70' });
  addProp('treasure_chest', 454.0, 270.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Moonlit Shrine Chest', chestGold: 420, chestItemId: 'sigma_trace' });

  // Frostpeak Mountains & Glacier Ridge landmarks (Glowing Ice Crystals, Mountain Campfires, Chests!)
  addProp('healing_shrine', 112.0, 246.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('healing_shrine', 84.0, 158.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 103.0, 246.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('campfire', 112.0, 156.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('bounce_shroom', 132.0, 232.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  for (const [ix, iz] of [
    [56, 232], [68, 256], [96, 228], [134, 266], [34, 242],
    [44, 136], [54, 174], [94, 142], [124, 182], [64, 152],
  ]) {
    addProp('ice_crystal', ix, iz, { halfWidth: 0.55, halfDepth: 0.55, height: 2.2, standable: true, solid: true });
  }
  addProp('treasure_chest', 32.0, 236.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Frostpeak Summit Chest', chestGold: 520, chestItemId: 'hot_cocoa' });
  addProp('treasure_chest', 46.0, 146.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Glacier Ridge Vault', chestGold: 600, chestItemId: 'sigma_trace' });

  // Obsidian Cinderlands & Caldera landmarks (Smoldering Magma Vents, Statues, Chests!)
  addProp('healing_shrine', 310.0, 158.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 318.0, 158.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('statue', 426.0, 158.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  for (const [mx, mz] of [[326, 134], [358, 146], [348, 178], [386, 154], [434, 140], [468, 176]]) {
    addProp('magma_vent', mx, mz, { halfWidth: 0.75, halfDepth: 0.75, height: 0.85, standable: true, solid: true });
  }
  addProp('treasure_chest', 352.0, 126.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Obsidian Ember Chest', chestGold: 760, chestItemId: 'golden_elixir' });
  addProp('treasure_chest', 474.0, 134.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Caldera Warchest', chestGold: 980, chestItemId: 'power_elixir' });

  // Aethermoor Ruins & Storm Sanctuary landmarks (Crystal Lamps, Sky Statues, Bounce Pad, Chests!)
  addProp('healing_shrine', 246.0, 62.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('bounce_shroom', 206.0, 48.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('statue', 219.0, 34.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  for (const [cx0, cz0] of [[210, 40], [228, 40], [210, 50], [228, 50], [278, 42], [278, 48]]) {
    addProp('crystal_lamp', cx0, cz0, { halfWidth: 0.24, halfDepth: 0.24, height: 2.0, standable: false, solid: true });
  }
  addProp('treasure_chest', 184.0, 34.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Aethermoor Relic Chest', chestGold: 1050, chestItemId: 'sigma_trace' });

  // Xenon Expanse landmarks (Glowing Alien Beacons, Rift Healing Core & High-Tier Chests!)
  addProp('healing_shrine', XENON_GATE_X + 6.0, ALIEN_Z + 18.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  for (const [ax, az] of [[136, ALIEN_Z + 32], [254, ALIEN_Z + 46], [374, ALIEN_Z + 34], [186, ALIEN_Z + 66], [326, ALIEN_Z + 66]]) {
    addProp('alien_beacon', ax, az, { halfWidth: 0.75, halfDepth: 0.75, height: 3.4, standable: false, solid: true });
  }
  addProp('treasure_chest', 124.0, ALIEN_Z + 28.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Xenon Plasma Pod', chestGold: 2400, chestItemId: 'power_elixir' });
  addProp('treasure_chest', 386.0, ALIEN_Z + 30.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Cosmic Stash', chestGold: 2800, chestItemId: 'sigma_trace' });
  addProp('treasure_chest', 254.0, ALIEN_Z + 72.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Rift Singularity Vault', chestGold: 3500, chestItemId: 'living_water_phial' });

  addProp('town_arch', 215.0, 198.0, { halfWidth: 0.45, halfDepth: 0.45, height: 2.9, rotationY: 0, standable: false, solid: false });
  addProp('town_arch', 158.0, 157.0, { halfWidth: 0.45, halfDepth: 0.45, height: 2.9, rotationY: Math.PI / 2, standable: false, solid: false });
  addProp('town_arch', 281.0, 157.0, { halfWidth: 0.45, halfDepth: 0.45, height: 2.9, rotationY: Math.PI / 2, standable: false, solid: false });

  for (const [fx, fz] of [
    [213.0, 154.0], [224.0, 154.0], [213.0, 162.0], [224.0, 162.0],
    [211.0, 140.0], [226.0, 140.0], [196.0, 174.0], [241.0, 174.0],
    [172.0, 134.0], [262.0, 134.0],
  ]) {
    addProp('flower_bed', fx, fz, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
  }
  for (const [bx, bz, rot] of [
    [214.0, 151.5, 0], [223.0, 151.5, 0], [214.0, 164.5, 0], [223.0, 164.5, 0],
  ]) {
    addProp('log_bench', bx, bz, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: rot, standable: true, solid: true });
  }

  // =========================================================================
  // 3. CLEAN, SPACIOUS FLOATING SKY TOWN (AETHERMOOR RUINS & STORM SANCTUARY)
  // =========================================================================
  const ruinedHouses: Array<[number, number, number]> = [
    [182, 28, 0.08], [214, 22, 0.05], [248, 26, -0.14],
    [178, 48, Math.PI / 2], [192, 66, Math.PI], [234, 66, Math.PI],
    [260, 44, -Math.PI / 2], [258, 60, -0.1],
  ];
  for (const [x, z, rot] of ruinedHouses) {
    addProp('ruined_house', x, z, { halfWidth: 1.65, halfDepth: 1.3, height: 2.3, rotationY: rot, standable: false, solid: true });
  }
  addProp('broken_fountain', 219, 45, { halfWidth: 0.95, halfDepth: 0.95, height: 1.25, standable: true, solid: true });

  for (const [x, z, rot] of [
    [200, 34, 0.2], [238, 34, -0.18], [200, 56, 0.3], [238, 56, -0.25],
    [276, 39, 0.15], [276, 51, -0.15],
    [296, 26, 0.22], [336, 26, -0.2], [296, 64, -0.18], [336, 64, 0.24],
  ] as Array<[number, number, number]>) {
    addProp('broken_pillar', x, z, { halfWidth: 0.36, halfDepth: 0.36, height: 1.35, rotationY: rot, standable: true, solid: true });
  }
  for (const [x, z] of [[170, 36], [196, 18], [250, 18], [176, 68], [262, 68], [298, 22], [334, 66]]) {
    addProp('tree_dead', x, z, { halfWidth: 0.38, halfDepth: 0.38, height: 2.6, standable: false, solid: true });
  }
  for (const [x, z] of [[173.5, 42.25], [236, 18], [202, 72], [340, 36]]) {
    addProp('boulder_large', x, z, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, standable: true, solid: true });
  }
  for (const [x, z] of [[168, 26], [294, 22], [338, 62]]) {
    addProp('rock_spire', x, z, { halfWidth: 1.05, halfDepth: 1.0, height: 2.1, standable: true, solid: true });
  }
  // Floating cloud banks framing the Twisting Staircase & Sky Archipelago
  for (const [x, z, yOff] of [
    [248, 108, 1.5], [262, 106, 2.4], [264, 98, 3.8], [276, 96, 4.8], [264, 86, 6.2], [248, 84, 6.8],
    [156, 36, 7.1], [156, 56, 7.0], [200, 10, 7.2], [244, 10, 7.2],
    [304, 12, 7.4], [350, 32, 7.4], [350, 58, 7.3], [312, 78, 7.4],
  ]) {
    props.push({
      id: `cloud_puff_${propCounter++}`,
      kind: 'cloud_puff',
      x,
      z,
      baseY: yOff,
      halfWidth: 1.2,
      halfDepth: 1.2,
      height: 0.8,
      standable: false,
      solid: false,
    });
  }

  // =========================================================================
  // 4. COHESIVE DECORATED COURTYARDS ACROSS EVERY REGION (SE Meadow Ruins style!)
  // =========================================================================
  // Training Meadow SE Ancient Ruins (preserved 1:1!)
  for (const [x, z] of [[152 + TMX, 186 + TMZ], [170 + TMX, 186 + TMZ], [152 + TMX, 200 + TMZ], [170 + TMX, 200 + TMZ]]) {
    addProp('pillar', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 1.8, standable: true, solid: true });
  }
  addProp('broken_fountain', 161.0 + TMX, 190.0 + TMZ, { halfWidth: 0.95, halfDepth: 0.95, height: 1.25, standable: true, solid: true });
  for (const [rx, rz, rot] of [[155.5, 190.5, 0.28], [166.5, 197.5, -0.32], [154.0, 198.0, 0.14]]) {
    addProp('broken_pillar', rx + TMX, rz + TMZ, { halfWidth: 0.36, halfDepth: 0.36, height: 1.35, rotationY: rot, standable: true, solid: true });
  }
  addProp('lantern', 156.5 + TMX, 187.5 + TMZ, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  addProp('lantern', 165.5 + TMX, 187.5 + TMZ, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  addProp('log_bench', 156.5 + TMX, 196.5 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.4, standable: true, solid: true });
  addProp('tree', 150.5 + TMX, 193.0 + TMZ, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, standable: false, solid: true });
  addProp('tree', 171.5 + TMX, 194.0 + TMZ, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, standable: false, solid: true });
  for (const [fx, fz] of [[158.0, 189.2], [164.0, 189.2], [157.5, 194.5], [164.8, 194.8], [161.2, 199.5]]) {
    addProp('flower_bed', fx + TMX, fz + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
  }

  // Cohesive decorated sanctuaries across East Wilds, Whispering Woods, Frostpeak, Glacier Ridge & Cinderlands!
  furnishCourtyard(338, 226, 16, 12, 'meadow');
  furnishCourtyard(348, 266, 15, 11, 'meadow');
  furnishCourtyard(430, 224, 15, 10, 'haunted');
  furnishCourtyard(450, 264, 18, 12, 'haunted');
  furnishCourtyard(100, 262, 12, 9, 'frost');
  furnishCourtyard(112, SKY_Z + 66, 13, 10, 'frost');
  furnishCourtyard(342, SKY_Z + 48, 12, 10, 'volcanic');

  // Havenbrook Perimeter Trees, Crates, Barrels, Lanterns, Braziers, Pillars, Dummies & Signposts
  for (const [x, z] of [
    [160, 136], [160, 174], [278, 130], [278, 174],
    [194, 118], [242, 118], [194, 196], [246, 196],
  ]) {
    addProp('tree', x, z, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, standable: false, solid: true });
  }

  for (const [x, z, h, rotY] of [
    [146.5 + TMX, 169.5 + TMZ, 0.72, 0.28], [147.6 + TMX, 169.5 + TMZ, 1.15, -0.34],
    [123.5 + TMX, 183.5 + TMZ, 0.72, 0.64], [138.8 + TMX, 179.5 + TMZ, 0.72, 0.2],
    [312, 236, 0.72, -0.3], [313.2, 236, 1.1, 0.48], [126, 256, 0.72, 0.4],
    [206, 178, 0.72, 0.32], [231, 178, 0.72, -0.45],
    [208, 48, 0.72, 0.55], [232, 42, 0.72, -0.48],
  ] as Array<[number, number, number, number]>) {
    addProp('crate', x, z, { halfWidth: 0.42, halfDepth: 0.42, height: h, rotationY: rotY, standable: true, solid: true });
  }
  for (const [x, z] of [
    [127.8 + TMX, 167.4 + TMZ], [142.2 + TMX, 180.6 + TMZ], [308, 224],
    [200, 148], [236, 148], [182, 152], [254, 174],
  ]) {
    addProp('barrel', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 0.76, standable: true, solid: true });
  }

  for (const [x, z] of [
    [127 + TMX, 167 + TMZ], [143 + TMX, 167 + TMZ], [127 + TMX, 181 + TMZ], [143 + TMX, 181 + TMZ],
    [212, 228], [218, 228], [212, 212], [218, 212],
    [260, 242], [260, 250], [169, 242], [169, 250],
    [296, 242], [336, 242], [384, 242], [420, 242],
    [194, 144], [242, 144], [194, 172], [242, 172],
    [212, 194], [218, 194], [174, 154], [264, 154],
    [253.5, SKY_Z + 5], [258.5, SKY_Z + 5], [255, 102], [270, 99], [254, 89], [252, 76], [257, 76],
  ]) {
    addProp('lantern', x, z, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  }

  for (const [x, z] of [
    [304, SKY_Z + 42], [304, SKY_Z + 52], [336, SKY_Z + 38], [364, SKY_Z + 54],
    [426, SKY_Z + 26], [426, SKY_Z + 70], [478, SKY_Z + 26], [478, SKY_Z + 70],
    [440, SKY_Z + 44], [464, SKY_Z + 44],
  ]) {
    addProp('brazier', x, z, { halfWidth: 0.35, halfDepth: 0.35, height: 1.2, standable: false, solid: true });
  }

  for (const [x, z] of [
    [438, SKY_Z + 32], [466, SKY_Z + 32], [438, SKY_Z + 64], [466, SKY_Z + 64],
  ]) {
    addProp('pillar', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 1.8, standable: true, solid: true });
  }

  // Training Dummies
  addProp('dummy', 141.5 + TMX, 173.8 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });
  addProp('dummy', 141.5 + TMX, 176.2 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });
  addProp('dummy', 160.5 + TMX, 194.2 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });
  addProp('dummy', 162.4 + TMX, 153.4 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });

  // Road Signposts
  addProp('signpost', 263, 242, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', 166, 242, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', 286, SKY_Z + 42, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', 252, SKY_Z + 10, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', XENON_GATE_X - 4.5, ALIEN_Z - 11, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Xenon Rift Gate Notice',
    signLines: [
      '🚧 <strong>SEALED ALIEN BORDER:</strong> Beyond this gate lies the <strong>Xenon Expanse (Lv.70–85+)</strong>.',
      '🗝 <strong>How to Unlock:</strong> Travel east to <strong>Vermilion Kilns</strong> and speak with <strong>Pilgrim Ezra</strong> to complete his 3-part trial and forge the <strong>Xenon Rift Passkey</strong>!',
      '⚡ <strong>Warning:</strong> Alien Laser Guards patrol the wall and blast trespassers for 25% Max HP!',
    ],
  });

  // =========================================================================
  // 5. BALANCED BIOME SCATTER ACROSS THE 2× EXPANDED WORLD (High-FPS Density!)
  // =========================================================================
  scatterRegion(174, 212, 256, 276, [
    { kind: 'boulder_large', count: 10, clearR: 1.6 },
    { kind: 'rock_spire', count: 4, clearR: 1.5 },
    { kind: 'tree', count: 26, clearR: 1.2 },
    { kind: 'tree_pine', count: 14, clearR: 1.1 },
    { kind: 'rock', count: 12, clearR: 0.8 },
    { kind: 'bush', count: 22, clearR: 0.6 },
    { kind: 'flower_bed', count: 28, clearR: 0.5 },
  ]);

  scatterRegion(264, 210, 380, 280, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'boulder_large', count: 16, clearR: 1.6 },
    { kind: 'rock_spire', count: 8, clearR: 1.5 },
    { kind: 'tree', count: 42, clearR: 1.3 },
    { kind: 'tree_pine', count: 22, clearR: 1.2 },
    { kind: 'rock', count: 18, clearR: 0.8 },
    { kind: 'bush', count: 26, clearR: 0.6 },
    { kind: 'flower_bed', count: 24, clearR: 0.5 },
    { kind: 'broken_pillar', count: 8, clearR: 0.9 },
  ]);

  scatterRegion(386, 210, 492, 280, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'boulder_large', count: 16, clearR: 1.6 },
    { kind: 'rock_spire', count: 10, clearR: 1.5 },
    { kind: 'tree_pine', count: 38, clearR: 1.2 },
    { kind: 'tree', count: 22, clearR: 1.3 },
    { kind: 'tree_dead', count: 18, clearR: 1.1 },
    { kind: 'broken_pillar', count: 12, clearR: 0.9 },
    { kind: 'rock', count: 16, clearR: 0.8 },
    { kind: 'lantern', count: 8, clearR: 0.8 },
  ]);

  scatterRegion(18, 210, 164, 280, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 16, clearR: 1.5 },
    { kind: 'boulder_large', count: 20, clearR: 1.6 },
    { kind: 'tree_snow_pine', count: 46, clearR: 1.2 },
    { kind: 'rock', count: 18, clearR: 0.8 },
    { kind: 'broken_pillar', count: 8, clearR: 0.9 },
    { kind: 'brazier', count: 7, clearR: 0.9 },
  ]);

  scatterRegion(18, SKY_Z + 12, 146, OZ - 6, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 14, clearR: 1.5 },
    { kind: 'boulder_large', count: 18, clearR: 1.6 },
    { kind: 'tree_snow_pine', count: 40, clearR: 1.2 },
    { kind: 'rock', count: 16, clearR: 0.8 },
    { kind: 'pillar', count: 8, clearR: 0.9 },
    { kind: 'brazier', count: 6, clearR: 0.9 },
  ]);

  scatterRegion(294, SKY_Z + 12, 400, OZ - 6, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 14, clearR: 1.5 },
    { kind: 'boulder_large', count: 18, clearR: 1.6 },
    { kind: 'obsidian_crystal', count: 24, clearR: 1.0 },
    { kind: 'tree_dead', count: 16, clearR: 1.0 },
    { kind: 'rock', count: 14, clearR: 0.8 },
    { kind: 'brazier', count: 8, clearR: 0.9 },
    { kind: 'broken_pillar', count: 8, clearR: 0.9 },
  ]);

  scatterRegion(410, SKY_Z + 14, 492, OZ - 10, [
    { kind: 'rock_spire', count: 8, clearR: 1.5 },
    { kind: 'boulder_large', count: 10, clearR: 1.6 },
    { kind: 'obsidian_crystal', count: 14, clearR: 1.0 },
  ]);

  // Aethermoor Ruins (Clean & decluttered!)
  scatterRegion(168, 20, 268, 72, [
    { kind: 'ruined_castle', count: 1, clearR: 3.4 },
    { kind: 'ruined_hut', count: 1, clearR: 2.0 },
    { kind: 'boulder_large', count: 4, clearR: 1.5 },
    { kind: 'broken_pillar', count: 6, clearR: 0.9 },
    { kind: 'rock', count: 6, clearR: 0.8 },
    { kind: 'bush', count: 8, clearR: 0.6 },
    { kind: 'tree_dead', count: 4, clearR: 1.0 },
  ]);

  // =========================================================================
  // XENON EXPANSE CONTAINMENT BORDER WALL, GRAND RIFT GATE & ALIEN LASER GUARDS!
  // =========================================================================
  const wallZ = ALIEN_Z + 0.2;
  for (let wx = 18; wx <= MAP_WIDTH - 18; wx += 8) {
    // Leave clean 10-tile central bay at x = 249..259 for the Grand Detailed Xenon Rift Gate!
    if (Math.abs(wx - XENON_GATE_X) < 8) continue;
    addProp('alien_wall', wx, wallZ, {
      halfWidth: 4.0,
      halfDepth: 1.0,
      height: 4.8,
      standable: false,
      solid: true,
    });
  }
  // Grand Detailed Xenon Rift Gate (twin colossal pylons + archway + glowing unlockable laser seal!)
  // Solid pylon-connector wall shoulders sealing tightly to the main border wall on both sides
  addProp('alien_wall', XENON_GATE_X - 6.8, wallZ, { halfWidth: 2.6, halfDepth: 1.15, height: 4.8, standable: false, solid: true });
  addProp('alien_wall', XENON_GATE_X + 6.8, wallZ, { halfWidth: 2.6, halfDepth: 1.15, height: 4.8, standable: false, solid: true });
  addProp('alien_gate', XENON_GATE_X, wallZ, {
    halfWidth: 5.5,
    halfDepth: 1.35,
    height: 7.4,
    standable: false,
    solid: false,
  });
  addProp('alien_gate_seal', XENON_GATE_X, wallZ, {
    halfWidth: 4.4,
    halfDepth: 0.7,
    height: 5.2,
    standable: false,
    solid: true, // Dynamically toggled to false once q_xenon_gate_3 is completed!
  });
  // Perched Alien Laser Guards along the wall + twin elite gate sentinels!
  for (let gx = 24; gx <= MAP_WIDTH - 24; gx += 16) {
    if (Math.abs(gx - XENON_GATE_X) < 10) continue;
    addProp('alien_guard', gx, wallZ, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });
  }
  addProp('alien_guard', XENON_GATE_X - 6.5, wallZ, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });
  addProp('alien_guard', XENON_GATE_X + 6.5, wallZ, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });

  // Region 5: Xenon Expanse Alien Props
  scatterRegion(62, ALIEN_Z + 10, 450, MAP_DEPTH - 10, [
    { kind: 'alien_pod', count: 12, clearR: 2.2 },
    { kind: 'alien_spire', count: 44, clearR: 1.4 },
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 16, clearR: 1.6 },
    { kind: 'boulder_large', count: 18, clearR: 1.6 },
    { kind: 'obsidian_crystal', count: 24, clearR: 1.1 },
  ]);

  furnishFrontiers(addProp);
  furnishRoad(addProp);

  // =========================================================================
  // WORLD NPCs, MASTER SIGMA RUMORS, VERMILION KILNS QUEST GIVER & TALKING MONSTERS!
  // =========================================================================
  const npcs: NpcDef[] = [
    ...frontierNpcs,
    {
      id: 'npc_spawn_wizard',
      name: 'Wizard Aldric',
      title: 'Beginner Guide & Arcane Tutor',
      role: 'wizard',
      facing: 'right',
      x: 132.2 + TMX,
      z: 175.4 + TMZ,
      baseY: 0.08,
      shirtColor: '#233b7a',
      accentColor: '#f5c451',
      greeting: 'Ah, a fresh adventurer awakens in the sunlit glade! You carry a bright Trace of Sigma within you.',
      lines: [
        'Hold [J] / Left-Click (Lv.1), [L] / Right-Click (Lv.4), [2] (Lv.7), or [3] Ultimate (Lv.10) to auto-cast skills smoothly!',
        'Press [K] to open Stats & Arch Sigma Skills (+1/+5/+10) and unlock 2nd Arch Sigma Skills at Level 15.',
        'Press [I] for Equipment & Bag, and [M] or [B] to open the Diagonal World Map — pin any place to display a guide arrow above your head!',
        'Scholars often ask: "Where do we get our powers from?" Every hero carries a Trace of Sigma — some say there is a Master Sigma whose grace gives us strength.',
      ],
    },
    {
      id: 'npc_mentor',
      name: 'Elder Marcus',
      title: 'Grand Mentor',
      role: 'mentor',
      facing: 'front',
      x: 218.5,
      z: 149.0,
      baseY: 0.18,
      shirtColor: '#3a498f',
      accentColor: '#f5c451',
      greeting: 'Welcome to Havenbrook Town! Follow the twisting staircase at the top-right of town high into the clouds!',
      lines: [
        'Some say there is a Master Sigma somewhere — a few rumors formed, though I haven’t seen Him myself.',
        'Did you hear? The Master Sigma was spotted in Vermilion Kilns and aided a traveler there. Pilgrim Ezra has been gathering witnesses!',
        'Follow the lanterns south from Training Meadow to the Southern Silk Road, and seek the grand Xenon Rift Gate past Cloudstep Tea Terraces.',
      ],
    },
    {
      id: 'npc_blacksmith',
      name: 'Blacksmith Borin',
      title: 'Weapons & Armor Forge',
      role: 'blacksmith',
      facing: 'right',
      x: 204.5,
      z: 148.5,
      baseY: 0.18,
      shirtColor: '#7a4424',
      accentColor: '#d97706',
      greeting: 'Need to upgrade out of those torn starter rags? Check my class-exclusive blades, staffs, bows, and armor!',
      lines: [
        'Every piece of equipment shows green/red +/- stat comparisons when you hover it!',
        'Makes a smith wonder... where do we get our powers from? Steel alone never broke a mountain — there’s a higher Trace behind it.',
      ],
      shopItemIds: [
        'iron_broadsword', 'highland_claymore', 'maple_sword', 'cinder_edge',
        'sapphire_staff', 'maple_staff', 'stormcaller_staff',
        'ash_recurve', 'hunter_longbow', 'maple_bow', 'windrunner_bow',
        'red_bandana', 'blue_bandana', 'green_bandana', 'bamboo_hat',
        'copper_ring', 'silver_earrings', 'mana_charm',
      ],
    },
    {
      id: 'npc_alchemist',
      name: 'Alchemist Lyra',
      title: 'Potions & Loot Buyer',
      role: 'alchemist',
      facing: 'left',
      x: 232.5,
      z: 148.5,
      baseY: 0.18,
      shirtColor: '#2d6a4f',
      accentColor: '#74c69d',
      greeting: 'Stock up on potions & buff pills before venturing across the expanded realms!',
      lines: [
        'I buy all mob drops — and check Settings → Audio/Video & hit Apply to save your preferences!',
        'A merchant passed through carrying a Living Water Phial from Vermilion Kilns... swore the Master Sigma Himself handed it to a weary stranger.',
      ],
      shopItemIds: [
        'apple_snack', 'orange_juice', 'hp_pot_s', 'mp_pot_s', 'return_scroll',
        'warrior_tonic', 'iron_guard_pill', 'swift_herb',
      ],
    },
    {
      id: 'npc_scout',
      name: 'Scout Kael',
      title: 'Frontier Bounty Hunter',
      role: 'scout',
      facing: 'right',
      x: 238.0,
      z: 160.0,
      baseY: 0.18,
      shirtColor: '#4a5568',
      accentColor: '#e53e3e',
      greeting: 'The realm stretches twice as wide now — keep an eye out for friendly monsters who offer regional quests!',
      lines: [
        'Alien guards built a towering laser wall along the far southern border. Talk to Pilgrim Ezra in Vermilion Kilns to learn how to unseal the Xenon Rift Gate!',
      ],
    },
    {
      id: 'npc_bard',
      name: 'Bard Pip',
      title: 'Town Chronicler',
      role: 'bard',
      facing: 'right',
      x: 206.0,
      z: 162.0,
      baseY: 0.18,
      shirtColor: '#6b46c1',
      accentColor: '#f6ad55',
      greeting: 'Every ballad asks the same mystery: where do we get our powers from?',
      lines: [
        'Some say there is a Master Sigma somewhere — gentle to the humble, mighty against darkness. A few rumors formed, though I haven’t seen Him myself.',
        'Press [T] anytime to fast-travel back to Havenbrook Town!',
      ],
    },
    {
      id: 'npc_cloud_skeleton',
      name: 'Sir Marrow the Cloudbound',
      title: 'Sky-Town Skeleton Chronicler',
      role: 'cloud_skeleton',
      facing: 'front',
      x: 228.0,
      z: 45.0,
      baseY: 7.78,
      shirtColor: '#7294b8',
      accentColor: '#56f0ff',
      greeting: 'Rattle-hiss... a living traveler above the clouds! Aethermoor has slept for a hundred years.',
      lines: [
        'West across the bridge lies Brineglass Reach (Lv.40–50); east glows Dusk Orrery (Lv.50–60).',
        'Even my old bones still hum with a faint Trace of Sigma. Whoever the true Master Sigma is, He has never forsaken this realm.',
      ],
      shopItemIds: [
        'sky_cloud_cake', 'cloudplate_helm', 'aether_veil', 'skyfeather_boots',
      ],
    },

    // --- NEW SCATTERED SILK ROAD NPCs (Including Vermilion Kilns 3-Quest Gate Starter!) ---
    {
      id: 'npc_pilgrim_ezra',
      name: 'Pilgrim Ezra',
      title: 'Keeper of the Kiln Testimony',
      role: 'pilgrim',
      facing: 'front',
      x: 342.0,
      z: 326.0,
      baseY: 0,
      shirtColor: '#b5653a',
      accentColor: '#ffe066',
      greeting: 'Peace to you, traveler! Did you hear? The Master Sigma was spotted right here in Vermilion Kilns and aided a wounded traveler!',
      lines: [
        'I arrived minutes after He walked on, yet the kilns still glowed with gentle warmth and the stranger’s strength was wholly restored.',
        'Complete my 3 trials here and on Cloudstep Tea Terraces, and I will forge you the Xenon Rift Passkey to unseal the grand Xenon Rift Gate!',
      ],
    },
    {
      id: 'npc_ferry_jin',
      name: 'Ferryman Jin',
      title: 'Jade River Watcher',
      role: 'pilgrim',
      facing: 'right',
      x: 52.0,
      z: 340.0,
      baseY: 0,
      shirtColor: '#2d6a6b',
      accentColor: '#90e0ef',
      greeting: 'The jade river flows calm today — wade or swim straight across whenever you like!',
      lines: [
        'Travelers along the Silk Road keep whispering: "Where do we get our powers from?" Look to the still waters — peace and strength share one Source.',
      ],
    },
    {
      id: 'npc_monk_lian',
      name: 'Brother Lian',
      title: 'Nine Bells Chronicler',
      role: 'pilgrim',
      facing: 'left',
      x: 440.0,
      z: 316.0,
      baseY: 0,
      shirtColor: '#5c4b7a',
      accentColor: '#f5c451',
      greeting: 'The nine bronze bells echo across the valley. Few pilgrims walk this far east.',
      lines: [
        'Our oldest scrolls mention One who is both First and Last — the true Master Sigma, standing quietly on our side against the rift.',
      ],
    },

    // --- LIVELY HAVENBROOK TOWN NPCs, FOOD CHEF, VILLAGERS & INTERACTIVE DOGS/CATS! ---
    {
      id: 'npc_chef_bao',
      name: 'Chef Bao',
      title: 'Havenbrook Food Stand',
      role: 'chef',
      facing: 'front',
      x: 206.5,
      z: 143.5,
      baseY: 0.18,
      shirtColor: '#f8f9fa',
      accentColor: '#e03131',
      greeting: 'Order up! Hot skewers, mushroom stew, and fresh cocoa straight off the grill!',
      lines: [
        'Nothing restores a tired hero like a warm meal! Ever notice how food tastes ten times better after exploring a new region?',
      ],
      shopItemIds: ['bao_skewer', 'bao_dumpling', 'bao_noodle_bowl', 'mushroom_stew', 'hot_cocoa'],
    },
    {
      id: 'npc_florist_rosalie',
      name: 'Florist Rosalie',
      title: 'Meadow Blossom Cart',
      role: 'villager',
      facing: 'left',
      x: 211.0,
      z: 155.5,
      baseY: 0.18,
      shirtColor: '#e64980',
      accentColor: '#ffd43b',
      greeting: 'The butterflies love Havenbrook’s plaza blossoms today!',
      lines: [
        'Did you see Barnaby the town dog near the fountain? Most days he just barks, though I swear I once heard him mutter about taxes...',
      ],
    },
    {
      id: 'npc_captain_vance',
      name: 'Captain Vance',
      title: 'Havenbrook Gate Watch',
      role: 'guard',
      facing: 'front',
      x: 212.0,
      z: 194.5,
      baseY: 0.12,
      shirtColor: '#364fc7',
      accentColor: '#f5c451',
      greeting: 'Halt — ah, a fellow adventurer! Havenbrook’s gates stand open to all defenders of the realm.',
      lines: [
        'Check the glowing Healing Shrines out in the wilds when your HP runs low, and watch for hidden treasure chests perched atop climbable rocks!',
      ],
    },
    {
      id: 'npc_young_toby',
      name: 'Young Toby',
      title: 'Aspiring Hero',
      role: 'villager',
      facing: 'right',
      x: 221.5,
      z: 141.0,
      baseY: 0.18,
      shirtColor: '#2f9e44',
      accentColor: '#ffe066',
      greeting: 'Whoa! Are you really an Arch Sigma adventurer?! One day I’m gonna climb the sky stairs too!',
      lines: [
        'I heard if you jump onto giant purple Bounce Shrooms in the forest, they launch you sky-high!',
      ],
    },
    {
      id: 'npc_dog_barnaby',
      name: 'Barnaby',
      title: 'Havenbrook Town Dog',
      role: 'dog',
      facing: 'front',
      x: 216.0,
      z: 155.0,
      baseY: 0.18,
      shirtColor: '#c98a4b',
      accentColor: '#e03131',
      greeting: 'Bark! Bark!',
      lines: ['*Wags tail happily and tilts head!*'],
    },
    {
      id: 'npc_cat_whiskers',
      name: 'Whiskers',
      title: 'Bazaar Calico Cat',
      role: 'cat',
      facing: 'right',
      x: 229.0,
      z: 153.0,
      baseY: 0.18,
      shirtColor: '#f59f00',
      accentColor: '#fff5e6',
      greeting: 'Meow~ purrrr...',
      lines: ['*Stretches lazily in a sunny patch near the market stalls.*'],
    },
    {
      id: 'npc_dog_biscuit',
      name: 'Biscuit',
      title: 'Meadow Pup',
      role: 'dog',
      facing: 'right',
      x: 208.0,
      z: 249.0,
      baseY: 0.08,
      shirtColor: '#e3b574',
      accentColor: '#3b82f6',
      greeting: 'Bark! Bark!',
      lines: ['*Chases a fluttering yellow butterfly around the meadow!*'],
    },
    {
      id: 'npc_cat_yuzu',
      name: 'Yuzu',
      title: 'Ferry Pier Cat',
      role: 'cat',
      facing: 'left',
      x: 54.0,
      z: 325.0,
      baseY: 0,
      shirtColor: '#e9ecef',
      accentColor: '#ffd43b',
      greeting: 'Mrow~ *watches the jade river lanterns bobbing on the water*',
      lines: ['Purrrr... *eyes Chef Bao’s distant smell of grilled fish.*'],
    },

    // --- 5 FRIENDLY TALKING MONSTERS SCATTERED ACROSS HUNTING REGIONS! ---
    {
      id: 'npc_friendly_slime',
      name: 'Bloop the Friendly Slime',
      title: 'Peaceful Glade Slime',
      role: 'friendly_slime',
      facing: 'front',
      x: 286.0,
      z: 246.0,
      baseY: 0,
      shirtColor: '#38b85c',
      accentColor: '#ffe066',
      greeting: 'Bloop-bloop! Don’t squish me, hero! I’m a friendly slime who loves sunny flowers!',
      lines: [
        'Those rowdy Baby Goblins keep poking my cousins! Help me shoo them away and I’ll share my shiny potions!',
      ],
    },
    {
      id: 'npc_friendly_goblin',
      name: 'Chef Snaggle',
      title: 'Friendly Snow Goblin',
      role: 'friendly_goblin',
      facing: 'right',
      x: 106.0,
      z: 246.0,
      baseY: 1.28,
      shirtColor: '#3f5d87',
      accentColor: '#e8f3fc',
      greeting: 'Heh-heh! Put away the weapon, tall one! Snaggle cooks cocoa, not heroes!',
      lines: [
        'Once a kind traveler in plain robes warmed my campfire during a blizzard... folks later said that might’ve been the Master Sigma!',
      ],
    },
    {
      id: 'npc_friendly_mushroom',
      name: 'Elder Cap',
      title: 'Talking Forest Mushroom',
      role: 'friendly_mushroom',
      facing: 'front',
      x: 416.0,
      z: 244.0,
      baseY: 0,
      shirtColor: '#d9483b',
      accentColor: '#fff5e6',
      greeting: 'Hmph... puff-puff! A courteous adventurer! My roots feel every footstep in Whispering Woods.',
      lines: [
        'Even the forest floor wonders where heroes draw their Sigma light from. Help clear these rattling skeletons near my grove!',
      ],
    },
    {
      id: 'npc_friendly_wolf',
      name: 'Frostpaw the Scout',
      title: 'Talking Glacier Wolf',
      role: 'friendly_wolf',
      facing: 'right',
      x: 116.0,
      z: 158.0,
      baseY: 0,
      shirtColor: '#6c8ebf',
      accentColor: '#d8eeff',
      greeting: 'Grrr... peace, two-legs. Not every wolf on Glacier Ridge hunts travelers.',
      lines: [
        'The blizzard drove the wild pack into a frenzy. Calm them down and I’ll share supplies cached in the snow!',
      ],
    },
    {
      id: 'npc_friendly_golem',
      name: 'Cinderblock',
      title: 'Friendly Magma Golem',
      role: 'friendly_golem',
      facing: 'left',
      x: 316.0,
      z: 156.0,
      baseY: 0.32,
      shirtColor: '#5c3b2e',
      accentColor: '#ff7b00',
      greeting: 'RUMBLE... hello, tiny bright hero! I prefer stacking pretty basalt stones over fighting.',
      lines: [
        'Those bouncy Crag Hoppers keep slamming the ground and knocking over my rock towers! Clear a few out for me?',
      ],
    },
  ];

  // Auto-snap every NPC's baseY cleanly onto actual terrain height!
  for (const npc of npcs) {
    const t = tiles[Math.floor(npc.z) * MAP_WIDTH + Math.floor(npc.x)];
    if (t && t.surface !== 'sky_void') npc.baseY = t.height;
  }

  const fastTravelPoints = [
    { id: 'havenbrook-town', name: 'Havenbrook Town (Safe Town Hub)', region: 'Region 2', minLevel: 0, x: 218.5, y: 0.18, z: 162.0 },
    { id: 'training-meadow', name: 'Training Meadow (Lv.1–3 · Spawn)', region: 'Region 1', minLevel: 1, x: 134.5 + TMX, y: 0.12, z: 173.8 + TMZ },
    { id: 'east-wilds', name: 'East Wilds (Lv.1–5 · Slimes & Goblins)', region: 'Region 1', minLevel: 2, x: 304.0, y: 0.0, z: 246.0 },
    { id: 'frostpeak-mountains', name: 'Frostpeak Mountains (Lv.5–10 · Snow)', region: 'Region 1', minLevel: 5, x: 102.0, y: 1.28, z: 246.0 },
    { id: 'whispering-woods', name: 'Whispering Woods (Lv.6–10 · Undead)', region: 'Region 1', minLevel: 6, x: 422.0, y: 0.0, z: 246.0 },
    { id: 'glacier-ridge', name: 'Glacier Ridge (Lv.7–11 · Frost Wolves)', region: 'Region 2', minLevel: 7, x: 74.0, y: 0.68, z: 156.0 },
    { id: 'obsidian-cinderlands', name: 'Obsidian Cinderlands (Lv.11–15 · Lava)', region: 'Region 2', minLevel: 11, x: 326.0, y: 0.32, z: 158.0 },
    { id: 'sky-stairs', name: 'Twisting Sky Staircase Base (Lv.12+)', region: 'Region 2', minLevel: 12, x: 256.0, y: 0.14, z: SKY_Z + 6.0 },
    { id: 'ignis-caldera', name: 'Caldera of Ignis (Lv.14–18 · Ignis Rex)', region: 'Region 2', minLevel: 14, x: 432.0, y: 0.62, z: 158.0 },
    { id: 'aethermoor-ruins', name: 'Aethermoor Ruins (Lv.14–18 · Sky Town)', region: 'Region 3', minLevel: 15, x: 254.0, y: 7.65, z: 72.0 },
    { id: 'storm-sanctuary', name: 'Storm Sanctuary (Lv.18–22 · Cloud Boss)', region: 'Region 3', minLevel: 18, x: 294.0, y: 8.05, z: 45.0 },
    ...frontierTravel,
    ...roadWaystones({ tiles, width: MAP_WIDTH }),
    { id: 'xenon-expanse', name: 'Xenon Expanse (Lv.70–85+ · Alien Rift)', region: 'Region 5', minLevel: 70, x: XENON_GATE_X, y: 0.16, z: ALIEN_Z + 16.0 },
  ].sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));

  // Keep authored landmark IDs stable so opened chests and discoveries survive the expansion.
  const translate = <T extends {x:number; z:number}>(point:T):T => ({...point, x:worldX(point.x,point.z), z:worldZ(point.z)});
  const expandedTiles: MapTile[] = [];
  for (let tz=0;tz<WORLD_DEPTH;tz++) {
    const oldZ = Math.min(MAP_DEPTH-1,Math.floor(authoredZ(tz+.5)));
    for (let tx=0;tx<WORLD_WIDTH;tx++) {
      const oldX = Math.floor(authoredX(tx+.5,oldZ));
      const tile = oldX >= 0 && oldX < MAP_WIDTH ? tiles[oldZ*MAP_WIDTH+oldX] : undefined;
      expandedTiles.push(tile ? {...tile,tx,tz} : {tx,tz,height:-10,walkable:false,surface:'sky_void'});
    }
  }
  const existingGuards=props.filter(prop=>prop.kind==='alien_guard');
  const expandedProps = props.filter(prop=>prop.kind!=='alien_guard').map(prop => {
    if (prop.kind !== 'alien_wall' && prop.kind !== 'alien_gate_seal') return translate(prop);
    const left = worldX(prop.x-prop.halfWidth,prop.z);
    const right = worldX(prop.x+prop.halfWidth,prop.z);
    return {...translate(prop),x:(left+right)/2,halfWidth:(right-left)/2};
  });
  // A uniform interval along both wall runs, removing the 2 closest shooting laser guards to the gate!
  const sides=existingGuards.reduce<[MapProp[],MapProp[]]>((all,p)=>{
    all[p.x<XENON_GATE_X?0:1].push(p);
    return all;
  },[[],[]]);
  const guardCount=sides.reduce((count,side)=>count+3*(side.length-1)+1,0);
  const guardStart=worldX(Math.min(...sides[0].map(p=>p.x)),wallZ);
  const guardEnd=worldX(Math.max(...sides[1].map(p=>p.x)),wallZ);
  const gateLeft=worldX(XENON_GATE_X-6.5,wallZ), gateRight=worldX(XENON_GATE_X+6.5,wallZ);
  const leftWidth=gateLeft-guardStart,rightWidth=guardEnd-gateRight;
  const leftCount=Math.round((guardCount-2)*leftWidth/(leftWidth+rightWidth))+1;
  const rightCount=guardCount-leftCount;
  const step=Math.min(leftWidth/(leftCount-1),rightWidth/(rightCount-1));
  for(const [side,start,count] of [[0,gateLeft,leftCount],[1,gateRight,rightCount]]){
    const sample=sides[side][0];
    // Start at i = 1 to remove the 2 laser guards closest to the Xenon Gate entrance!
    for(let i=1;i<count;i++){
      const x=start+(side===0?-1:1)*step*i;
      expandedProps.push({...translate(sample),id:'wall-sentinel-'+side+'-'+i,x});
    }
  }
  const world:GameMap = {
    id: 'become-sigma-world',
    houses: [],
    settlements: [],
    name: 'Training Meadow',
    subtitle: 'Zone 01 · Starter Grounds',
    width: WORLD_WIDTH,
    depth: WORLD_DEPTH,
    tiles: expandedTiles,
    props: expandedProps,
    ponds: ponds.map(pond => ({
      ...pond,
      cx: worldX(pond.cx,pond.cz),
      cz: worldZ(pond.cz),
      rz: (worldZ(pond.cz+pond.rz)-worldZ(pond.cz-pond.rz))/2,
      rx: (worldX(pond.cx+pond.rx,pond.cz)-worldX(pond.cx-pond.rx,pond.cz))/2,
    })),
    npcs: npcs.map(translate),
    spawn: translate({ x: 134.5 + TMX, y: 0.12, z: 173.8 + TMZ }),
    townSpawn: translate({ x: 218.5, y: 0.18, z: 162.0 }),
    fastTravelPoints: fastTravelPoints.map(translate),
    zones: {
      westSnow: { minX: 28, maxX: 160, minZ: 214, maxZ: 278 },
      eastWilds: { minX: 266, maxX: 378, minZ: 212, maxZ: 280 },
      whisperingWoods: { minX: 388, maxX: 488, minZ: 212, maxZ: 280 },
      glacierRidge: { minX: 24, maxX: 144, minZ: SKY_Z + 14, maxZ: OZ - 8 },
      cinderlands: { minX: 300, maxX: 396, minZ: SKY_Z + 14, maxZ: OZ - 8 },
      bossCaldera: worldBounds({ minX: 422, maxX: 480, minZ: SKY_Z + 22, maxZ: SKY_Z + 74 }),
      skyRuins: { minX: 176, maxX: 262, minZ: 22, maxZ: 68 },
      skyBossArena: worldBounds({ minX: 294, maxX: 338, minZ: 24, maxZ: 66 }),
    },
  };
  addLandmarks(world,(x,z)=>legacyZoneAt(x,z).id);

  // =========================================================================
  // NEW EXPANDED-WORLD LOCATIONS (EXACT F3 COORDINATES IN 854×563 WORLD!)
  // =========================================================================
  const worldTile = (tx: number, tz: number): MapTile | undefined =>
    tx >= 0 && tz >= 0 && tx < WORLD_WIDTH && tz < WORLD_DEPTH ? world.tiles[tz * WORLD_WIDTH + tx] : undefined;
  const placeWorldProp = (kind: PropKind, x: number, z: number, opts: Omit<MapProp, 'id' | 'kind' | 'x' | 'z' | 'baseY'>, id?: string) => {
    const t = worldTile(Math.floor(x), Math.floor(z));
    world.props.push({
      id: id ?? `wprop_${propCounter++}`,
      kind,
      x,
      z,
      baseY: t && t.surface !== 'sky_void' ? t.height : 0,
      ...opts,
    });
  };
  const clearPropsInRadius = (cx: number, cz: number, r: number) => {
    for (let i = world.props.length - 1; i >= 0; i--) {
      const p = world.props[i];
      if (Math.hypot(p.x - cx, p.z - cz) < r) world.props.splice(i, 1);
    }
  };

  // --- A. 4 GIANT 3× SPACE KNIGHT GATE NPCs (2 Outside, 2 Inside the Xenon Gate!) ---
  const gateWorldX = worldX(XENON_GATE_X, wallZ);
  const gateWorldZ = worldZ(wallZ);
  const gateFloorY = worldTile(Math.floor(gateWorldX), Math.floor(gateWorldZ + 5))?.height ?? 0.16;
  world.npcs.push(
    {
      id: 'npc_space_knight_out_w',
      name: 'Space Knight Vaelor',
      title: 'Outer Gate Warden (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX - 6.8,
      z: gateWorldZ - 5.4,
      baseY: gateFloorY,
      shirtColor: '#4c2c85',
      accentColor: '#3ef7ff',
      greeting: 'Halt, traveler of the highlands! We four Space Knights stand watch over the Xenon Rift Gate.',
      lines: [
        'We replaced the trigger-happy border sentinels by the archway. Earn Pilgrim Ezra’s Passkey in Vermilion Kilns to pass safely into Xenon Expanse!',
        'Once inside, visit the friendly Zephira Alien Colony east at (748, 475), or challenge the Xenon Octopus Castle southwest at (493, 542)!',
      ],
    },
    {
      id: 'npc_space_knight_out_e',
      name: 'Space Knight Korr',
      title: 'Outer Gate Sentinel (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX + 6.8,
      z: gateWorldZ - 5.4,
      baseY: gateFloorY,
      shirtColor: '#3b246b',
      accentColor: '#ff3df2',
      greeting: 'Fear not our towering armor — we guard the gate with honor, not stray lasers.',
      lines: ['Beware the outer wall sentinels further east and west along the containment wall!'],
    },
    {
      id: 'npc_space_knight_in_w',
      name: 'Space Knight Zyra',
      title: 'Inner Gate Paladin (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX - 6.8,
      z: gateWorldZ + 5.6,
      baseY: gateFloorY,
      shirtColor: '#2d3b82',
      accentColor: '#3ef7ff',
      greeting: 'Welcome inside the Xenon Expanse, Rift Champion!',
      lines: ['Head east toward (748, 475) to rest at the Friendly Alien Civilization of Zephira, or south to (493, 542) for the Xenon Octopus Boss Castle!'],
    },
    {
      id: 'npc_space_knight_in_e',
      name: 'Space Knight Threx',
      title: 'Inner Gate Warden (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX + 6.8,
      z: gateWorldZ + 5.6,
      baseY: gateFloorY,
      shirtColor: '#4a216e',
      accentColor: '#ffe066',
      greeting: 'The Xenon Octopus Overlord casts an unavoidable Cosmic Cataclysm every 50 seconds — keep your HP topped up!',
      lines: ['Even among the stars, legends speak of the True Master Sigma whose light breaks every darkness.'],
    },
  );

  // --- B. XENON CASTLE & XENON OCTOPUS BOSS ARENA at legacy (317, 542), world (493, 542) after padWest ---
  {
    const ax = 317, az = 542;
    clearPropsInRadius(ax, az, 26);
    clearPropsInRadius(ax, 514, 15);
    const arenaY = 0.14;
    for (let tz = 504; tz <= 560; tz++) {
      for (let tx = 291; tx <= 343; tx++) {
        const t = worldTile(tx, tz);
        if (!t) continue;
        const dArena = Math.hypot(tx - ax, tz - az);
        const inBridge = Math.abs(tx - ax) <= 6 && tz >= 504 && tz <= 526;
        if (dArena <= 23 || inBridge) {
          t.walkable = true;
          t.height = arenaY;
          if (inBridge) {
            t.surface = Math.abs(tx - ax) <= 2 ? 'star_inlay' : 'obsidian';
          } else if (dArena <= 5) {
            t.surface = 'star_inlay';
          } else if (Math.abs(dArena - 13) <= 1.2 || Math.abs(dArena - 21) <= 1.3) {
            t.surface = 'obsidian';
          } else {
            t.surface = (tx + tz) % 7 === 0 ? 'alien_crater' : 'alien_turf';
          }
        }
      }
    }
    placeWorldProp('xenon_castle', ax - 13, 514, { halfWidth: 5.5, halfDepth: 3.7, height: 8.4, rotationY: 0.25, standable: false, solid: true }, 'xenon-octopus-castle-w');
    placeWorldProp('xenon_castle', ax + 13, 514, { halfWidth: 5.5, halfDepth: 3.7, height: 8.4, rotationY: -0.25, standable: false, solid: true }, 'xenon-octopus-castle-e');
    placeWorldProp('alien_gate', ax, 520, { halfWidth: 5.5, halfDepth: 1.35, height: 7.4, standable: false, solid: false }, 'xenon-octopus-arena-gate');
    placeWorldProp('healing_shrine', ax - 7, 509, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true }, 'xenon-castle-shrine');
    placeWorldProp('treasure_chest', ax + 8, 509, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Xenon Castle Armory Vault', chestGold: 4200, chestItemId: 'power_elixir' }, 'xenon-castle-vault');
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8 + Math.PI / 8;
      placeWorldProp(k % 2 === 0 ? 'alien_beacon' : 'alien_spire', ax + Math.cos(a) * 21.5, az + Math.sin(a) * 20.5, {
        halfWidth: 0.72, halfDepth: 0.72, height: 3.4, standable: false, solid: true,
      });
    }
    world.fastTravelPoints.push({
      id: 'xenon-castle',
      name: 'Xenon Octopus Castle (Lv.82–85 · Boss)',
      region: 'Region 5',
      minLevel: 80,
      x: ax,
      y: arenaY,
      z: 516,
    });
  }

  // --- C. FRIENDLY ALIEN CIVILIZATION ("ZEPHIRA STAR-COLONY") at legacy (572, 475), world (748, 475) after padWest ---
  {
    const cx = 572, cz = 475;
    clearPropsInRadius(cx, cz, 25);
    const colY = 0.42;
    world.settlements.push({ id: 'zephira-colony', x: cx, z: cz, radius: 27, household: 'alien' });
    for (let tz = cz - 23; tz <= cz + 23; tz++) {
      for (let tx = cx - 23; tx <= cx + 23; tx++) {
        const t = worldTile(tx, tz);
        if (!t) continue;
        const d = Math.hypot(tx - cx, tz - cz);
        if (d > 22.5) continue;
        t.walkable = true;
        if (d < 19.5) {
          t.height = colY;
          const avenue = Math.abs(tx - cx) <= 2 || Math.abs(tz - cz) <= 2;
          t.surface = d <= 4.2 ? 'star_inlay' : avenue ? 'dusk_slate' : (tx + tz) % 5 === 0 ? 'obsidian' : 'alien_turf';
        } else {
          t.height += (colY - t.height) * ((22.5 - d) / 3);
        }
      }
    }
    const colonyHomes: Array<[number, number, number]> = [
      [cx - 14, cz - 11, 0.55], [cx, cz - 15, 0], [cx + 14, cz - 11, -0.55],
      [cx - 16, cz + 2, Math.PI / 2], [cx + 16, cz + 2, -Math.PI / 2],
      [cx - 12, cz + 13, Math.PI - 0.5], [cx + 12, cz + 13, -Math.PI + 0.5],
    ];
    colonyHomes.forEach(([hx, hz, rot], idx) => {
      placeWorldProp('xenon_home', hx, hz, {
        halfWidth: 1.85, halfDepth: 1.45, height: 3.3, rotationY: rot, standable: false, solid: true, settlementId: 'zephira-colony',
      }, `zephira-home-${idx}`);
    });
    placeWorldProp('fountain', cx, cz, { halfWidth: 1.15, halfDepth: 1.15, height: 1.4, standable: true, solid: true }, 'zephira-fountain');
    placeWorldProp('healing_shrine', cx - 6, cz - 5, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true }, 'zephira-shrine');
    placeWorldProp('food_stand', cx + 7, cz - 5, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, standable: true, solid: true }, 'zephira-bistro');
    placeWorldProp('star_telescope', cx - 7, cz + 6, { halfWidth: 0.9, halfDepth: 0.9, height: 2.8, standable: false, solid: true }, 'zephira-scope');
    placeWorldProp('treasure_chest', cx + 11, cz - 14, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Zephira Diplomatic Gift', chestGold: 2600, chestItemId: 'alien_plasma_tonic' }, 'zephira-chest');
    for (const [bx, bz] of [[cx - 9, cz - 9], [cx + 9, cz - 9], [cx - 9, cz + 9], [cx + 9, cz + 9]]) {
      placeWorldProp('alien_beacon', bx, bz, { halfWidth: 0.65, halfDepth: 0.65, height: 3.2, standable: false, solid: true });
    }
    world.npcs.push(
      {
        id: 'npc_alien_envoy',
        name: 'High Envoy Lyrix',
        title: 'Zephira Colony Leader',
        role: 'alien_citizen',
        facing: 'front',
        x: cx,
        z: cz - 6.5,
        baseY: colY,
        shirtColor: '#4c2c85',
        accentColor: '#3ef7ff',
        greeting: 'Greetings, Starfarer! Welcome to Zephira — our peaceful alien civilization beyond the rift!',
        lines: [
          'Not all beings of the Xenon Expanse are hostile. The Xenon Octopus Overlord corrupted the western castle at (493, 542) and drove the rift beasts wild.',
          'Help our colony calm the expanse and shatter the Octopus Overlord, and you will earn Zephira’s highest honors!',
        ],
      },
      {
        id: 'npc_alien_chef',
        name: 'Chef Zylo',
        title: 'Zephira Star-Bistro',
        role: 'alien_citizen',
        facing: 'left',
        x: cx + 7.2,
        z: cz - 3.2,
        baseY: colY,
        shirtColor: '#00b4d8',
        accentColor: '#ffbe0b',
        greeting: 'Try our famous Zephira Plasma Tonics & Zero-G Rations — brewed nowhere else in the cosmos!',
        lines: ['Click Buy to see our exclusive colony cuisine, or Sell to trade your space loot!'],
        shopItemIds: ['alien_plasma_tonic', 'star_nectar_vial', 'nebula_ration', 'alien_shield_chip'],
      },
      {
        id: 'npc_alien_smith',
        name: 'Forgemaster Vex',
        title: 'Zephira Exo-Armory',
        role: 'alien_citizen',
        facing: 'right',
        x: cx - 8.5,
        z: cz + 1.5,
        baseY: colY,
        shirtColor: '#6d28d9',
        accentColor: '#ff3df2',
        greeting: 'Our anti-gravity boots and star-alloy rings are forged exclusively in Zephira Colony!',
        lines: ['Equip class-matched Zephira gear before stepping into the Xenon Octopus Castle.'],
        shopItemIds: ['zero_g_boots_w', 'zero_g_boots_m', 'zero_g_boots_a', 'xenon_halo_ring_w', 'xenon_halo_ring_m', 'xenon_halo_ring_a'],
      },
      {
        id: 'npc_alien_scholar',
        name: 'Astro-Scholar Nemi',
        title: 'Zephira Star-Archivist',
        role: 'alien_citizen',
        facing: 'front',
        x: cx - 5.2,
        z: cz + 7.2,
        baseY: colY,
        shirtColor: '#1d4ed8',
        accentColor: '#a5f3fc',
        greeting: 'Our telescopes picked up a gentle radiant frequency far beyond the rift — the same Trace of Sigma carried by your people!',
        lines: ['Even across galaxies, the True Master Sigma’s light reaches every soul willing to look up.'],
      },
    );
    world.fastTravelPoints.push({
      id: 'zephira-colony',
      name: 'Zephira Alien Colony (Lv.70+ · Safe Hub)',
      region: 'Region 5',
      minLevel: 70,
      x: cx,
      y: colY,
      z: cz + 7,
    });
  }

  // --- D. HOLLOWVALE HAMLET — 10-HOUSE CULT VILLAGE + ENTERABLE BASEMENT at (820, 247) ---
  {
    const vx = 820, vz = 247;
    clearPropsInRadius(vx, vz, 27);
    // Hollowvale is built over the old Bone Hollow hamlet, whose houses were just cleared.
    world.settlements = world.settlements.filter(s => s.id !== 'bone-hollow');
    world.npcs = world.npcs.filter(n => n.id !== 'hamlet-host-bone-hollow');
    const vilY = 0.0;
    world.settlements.push({ id: 'hollowvale-hamlet', x: vx, z: vz, radius: 27, household: 'human' });
    for (let tz = vz - 24; tz <= vz + 24; tz++) {
      for (let tx = vx - 24; tx <= vx + 24; tx++) {
        const t = worldTile(tx, tz);
        if (!t) continue;
        const d = Math.hypot(tx - vx, tz - vz);
        if (d > 23.5) continue;
        t.walkable = true;
        if (d < 20.5) {
          t.height = vilY;
          const lane = Math.abs(tx - vx) <= 2 || Math.abs(tz - vz) <= 2;
          t.surface = d <= 4.5 ? 'stone_ruin' : lane ? 'cobble' : (tx + tz) % 4 === 0 ? 'dirt' : 'grass';
        } else {
          t.height += (vilY - t.height) * ((23.5 - d) / 3);
        }
      }
    }
    placeWorldProp('town_hall', vx, vz - 15, {
      halfWidth: 2.75, halfDepth: 1.85, height: 3.9, rotationY: 0, standable: false, solid: true, settlementId: 'hollowvale-hamlet',
    }, 'hollowvale-cult-basement-house');
    const hollowHomes: Array<[number, number, number]> = [
      [vx - 11, vz - 13, 0.25], [vx + 11, vz - 13, -0.25],
      [vx - 17, vz - 5, Math.PI / 2], [vx + 17, vz - 5, -Math.PI / 2],
      [vx - 17, vz + 5, Math.PI / 2], [vx + 17, vz + 5, -Math.PI / 2],
      [vx - 12, vz + 14, Math.PI - 0.3], [vx, vz + 16, Math.PI], [vx + 12, vz + 14, -Math.PI + 0.3],
    ];
    hollowHomes.forEach(([hx, hz, rot], idx) => {
      placeWorldProp('house', hx, hz, {
        halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: rot, standable: false, solid: true, settlementId: 'hollowvale-hamlet',
      }, `hollowvale-house-${idx + 1}`);
    });
    placeWorldProp('town_well', vx, vz, { halfWidth: 0.8, halfDepth: 0.8, height: 1.8, standable: true, solid: true }, 'hollowvale-well');
    placeWorldProp('healing_shrine', vx - 6, vz + 5, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true }, 'hollowvale-shrine');
    placeWorldProp('bulletin_board', vx + 5, vz - 7, {
      halfWidth: 0.95, halfDepth: 0.35, height: 1.85, standable: false, solid: true,
      signTitle: 'Hollowvale Welcome Notice',
      signLines: [
        '🕯 <strong>"WELCOME TO HOLLOWVALE!"</strong> — Smile warmly and never ask why eight cottages went dark last week.',
        '👁 <strong>"SERMON OF THE SHORTCUT SIGMA"</strong> — Meet inside the North Meeting House cellar at dusk. All outsiders strictly forbidden below.',
        '⚠ <em>(Scratched hastily in the wood margin: "IT IS A TRAP! HELP US — EIGHT OF US ARE LOCKED IN THE BASEMENT!")</em>',
      ],
    }, 'hollowvale-board');
    for (const [lx, lz] of [[vx - 6, vz - 9], [vx + 6, vz - 9], [vx - 9, vz + 9], [vx + 9, vz + 9]]) {
      placeWorldProp('brazier', lx, lz, { halfWidth: 0.35, halfDepth: 0.35, height: 1.2, standable: false, solid: true });
    }
    world.npcs.push(
      {
        id: 'npc_hollow_elder',
        name: 'Elder Halden',
        title: 'Hollowvale Village Elder',
        role: 'villager',
        facing: 'front',
        x: vx - 4.2,
        z: vz - 4.5,
        baseY: vilY,
        shirtColor: '#4a5568',
        accentColor: '#e2e8f0',
        greeting: '*Glances nervously over his shoulder...* Oh! A traveler! Everything here is... completely normal. Wait — lean closer.',
        lines: [
          'A hooded stranger came claiming to teach the "True Sigma", but it’s a counterfeit cult! Eight of our neighbors vanished after entering the North Meeting House!',
          'Please — follow the trail, enter the Meeting House basement, and help us find the True Sigma Trace Essence before the curse becomes permanent!',
        ],
      },
      {
        id: 'npc_hollow_cultist',
        name: 'Choir Warden Malakor',
        title: 'Hollowvale "Enlightenment" Guide',
        role: 'cultist',
        facing: 'front',
        x: vx + 4.8,
        z: vz - 4.2,
        baseY: vilY,
        shirtColor: '#3b1c5a',
        accentColor: '#c77dff',
        greeting: 'Ah, welcome, friend! Pay no mind to the rumors — we alone hold the secret of the "True Sigma"! Hehehe...',
        lines: [
          'Why earn strength through grace when our cellar rituals can remake you overnight? Just ignore the scratching sounds beneath the floorboards...',
        ],
      },
      {
        id: 'npc_hollow_herbalist',
        name: 'Herbalist Greta',
        title: 'Hollowvale Tea & Wards',
        role: 'villager',
        facing: 'left',
        x: vx + 7.5,
        z: vz + 4.5,
        baseY: vilY,
        shirtColor: '#2d6a4f',
        accentColor: '#ffd43b',
        greeting: 'Take some Hollowvale Sage Tea and Ward Lantern Oil — the woods outside feel cursed lately.',
        lines: ['My cousin Mara went to one of Malakor’s "Sigma" meetings and never came home...'],
        shopItemIds: ['hollow_herb_tea', 'hollow_lantern_oil', 'shepherd_cedar_token', 'carpenter_oak_shard'],
      },
      {
        id: 'npc_hollow_pilgrim',
        name: 'Brother Thomas',
        title: 'Wandering Witness of Light',
        role: 'pilgrim',
        facing: 'right',
        x: vx - 8.5,
        z: vz + 3.0,
        baseY: vilY,
        shirtColor: '#8c5a3c',
        accentColor: '#ffe066',
        greeting: 'Peace to you, traveler. Do not be fooled by Hollowvale’s false sermons.',
        lines: [
          'The true Master Sigma never tricks, enslaves, or hides in dark cellars — He heals and sets captives free.',
          'When you are ready to break the basement curse, speak to me about recovering the True Sigma Trace Essence!',
        ],
      },
    );
    world.fastTravelPoints.push({
      id: 'hollowvale-hamlet',
      name: 'Hollowvale Hamlet (Lv.7–11 · Cult Village)',
      region: 'Region 1',
      minLevel: 6,
      x: vx,
      y: vilY,
      z: vz + 7,
    });
    world.fastTravelPoints.sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));
  }

  addXenonEscapes(world,worldZ(ALIEN_Z),world.fastTravelPoints.find(p=>p.id==='xenon-expanse')!);
  dressWorld(world, legacyZoneAt);
  world.props.push(...furnishRegions(world.tiles,world.props,(x,z)=>legacyZoneAt(x,z).id,world.width));

  // --- E. RANDOMIZED NATURAL ASSET SIZES (0.5× to 2.0×) — Excludes man-made props (crates, barrels, tables, stalls, houses)! ---
  const NATURAL_SCALE_KINDS = new Set<PropKind>([
    'tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'plum_tree', 'bamboo', 'tea_bush',
    'bush', 'flower_bed', 'reeds', 'river_lotus', 'rock', 'boulder_large', 'rock_spire',
    'obsidian_crystal', 'ice_crystal', 'magma_vent', 'coral_arch', 'cloud_puff', 'alien_spire',
  ]);
  for (const prop of world.props) {
    if (NATURAL_SCALE_KINDS.has(prop.kind)) {
      const h = Math.sin(prop.x * 127.1 + prop.z * 311.7) * 43758.5453;
      const frac = h - Math.floor(h);
      const s = Number((0.5 + frac * 1.5).toFixed(2)); // 0.5× to 2.0× natural variation!
      prop.scale = s;
      const physScale = Math.min(1.55, Math.max(0.55, s));
      prop.halfWidth = Number((prop.halfWidth * physScale).toFixed(2));
      prop.halfDepth = Number((prop.halfDepth * physScale).toFixed(2));
      prop.height = Number((prop.height * Math.min(1.5, Math.max(0.6, s))).toFixed(2));
    }
  }
  for(const prop of world.props){
    if(!BUILDING_KINDS.has(prop.kind))continue;
    const center=world.settlements.find(s=>s.id===prop.settlementId)??prop;
    dressBuilding(prop,legacyZoneAt(center.x,center.z));
  }
  world.npcs.forEach((npc,i)=>{
    npc.dialogueZone=legacyZoneAt(npc.x,npc.z).id;
    localDialogue(npc,npc.dialogueZone,i,0);
  });
  padWest(world);
  buildHotDogKingdom(world);
  addHotDogGate(world, getZoneInfoAt);
  buildPizzaOutpost(world, getZoneInfoAt);
  addGoldenBell(world, getZoneInfoAt);
  furnishTrainingGrounds(world, getZoneInfoAt);
  // Monster spawn sampling sees the world as it was before the landmark places, so their props never
  // shift the shared spawn seed for other regions (createInitialMobs, spawnSurvey).
  spawnSurveyProps.set(world, world.props.slice());
  buildIceShrine(world, getZoneInfoAt);
  buildCinderTower(world, getZoneInfoAt);
  buildSaltwatch(world, getZoneInfoAt);
  buildTravellerHomes(world);
  // Props moved after any lookups made during the build: drop cached grids.
  propGridCache.delete(world);
  trainingDummies.delete(world);
  world.houses = catalogHouses(world);
  addTownQuestNpcs(world, getZoneInfoAt, isPositionBlocked);
  addMainQuestNpcs(world, getZoneInfoAt, isPositionBlocked);
  return world;
}
