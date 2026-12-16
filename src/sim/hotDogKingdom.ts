import { dressBuilding } from './architecture';
import { furnishRegions } from './regionScenery';
import type { GameMap, MapProp, MapTile, MobKind, NpcDef, PropKind, RoamBounds, SurfaceType, ZoneInfo } from './types';

export const HOT_DOG_KINGDOM_ZONE: ZoneInfo = {
  id: 'hot-dog-kingdom',
  name: 'Hot Dog Kingdom',
  region: 'Region 6',
  subtitle: 'Toasted realm of the Everlasting King',
  levelRange: 'Lv.85–95',
  bgmTheme: 'wilds',
};

export const FRANKFURT_ZONE: ZoneInfo = {
  id: 'frankfurt-city',
  name: 'Royal Frankfurt',
  region: 'Region 6',
  subtitle: 'Capital of the Hot Dog Kingdom',
  levelRange: 'Safe Town',
  bgmTheme: 'town',
  safeZone: true,
};

const NORTH = 46;
const SOUTH = 398;
const CAUSEWAY_Z = 200;
const CAUSEWAY_HALF = 3;

export const FRANKFURT = { x: 124, z: 214, radius: 27 } as const;
const CRAGS = { x: 46, z: 236, radius: 42, rise: 2.0, gap: 0, gapWidth: 0.34, ramp: 8, seed: 3.1 } as const;
const ROOST = { x: 30, z: 226, radius: 20, rise: 1.8, gap: 0, gapWidth: 0.42, ramp: 7, seed: 8.7 } as const;
const THRONE_HILL = { x: 62, z: 96, radius: 28, rise: 2.6, gap: Math.PI / 4, gapWidth: 0.3, ramp: 10, seed: 5.3 } as const;
const STALE_BUN_HOLLOW = { x: 58, z: 342 } as const;

export const HOT_DOG_THRONE: { x: number; z: number; arena: RoamBounds } = {
  x: THRONE_HILL.x,
  z: THRONE_HILL.z,
  arena: { minX: THRONE_HILL.x - 13, maxX: THRONE_HILL.x + 13, minZ: THRONE_HILL.z - 13, maxZ: THRONE_HILL.z + 13 },
};

export const HOT_DOG_PACKS: ReadonlyArray<{ kind: MobKind; count: number; bounds: RoamBounds }> = [
  { kind: 'hotdog_dog', count: 6, bounds: { minX: 82, maxX: 168, minZ: 262, maxZ: 386 } },
  { kind: 'hotdog_dog', count: 2, bounds: { minX: 22, maxX: 80, minZ: 296, maxZ: 386 } },
  { kind: 'hotdog_knight', count: 7, bounds: { minX: 96, maxX: 168, minZ: 60, maxZ: 176 } },
  { kind: 'hotdog_dragon', count: 6, bounds: { minX: 10, maxX: 86, minZ: 198, maxZ: 276 } },
];

let zoneMask: Uint8Array | null = null;
let zoneMaskWidth = 0;

export function westPadZoneAt(x: number, z: number): ZoneInfo | undefined {
  if (!zoneMask) return undefined;
  const tx = Math.floor(x), tz = Math.floor(z);
  if (tx < 0 || tx >= zoneMaskWidth || tz < 0) return undefined;
  const value = zoneMask[tz * zoneMaskWidth + tx];
  return value === 2 ? FRANKFURT_ZONE : value === 1 ? HOT_DOG_KINGDOM_ZONE : undefined;
}

function hash(x: number, z: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(Math.floor(seed * 1000), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = x - x0, fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(x0, z0, seed), b = hash(x0 + 1, z0, seed);
  const c = hash(x0, z0 + 1, seed), d = hash(x0 + 1, z0 + 1, seed);
  return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

interface Terrace { x: number; z: number; radius: number; rise: number; gap: number; gapWidth: number; ramp: number; seed: number }

function terraceRise(t: Terrace, x: number, z: number): number {
  const dx = x - t.x, dz = z - t.z;
  const r = Math.hypot(dx, dz);
  const a = Math.atan2(dz, dx);
  const edge = t.radius * (0.86 + 0.3 * noise(Math.cos(a) * 2.4 + t.seed, Math.sin(a) * 2.4 + t.seed, t.seed));
  if (Math.abs(angleDiff(a, t.gap)) < t.gapWidth) return t.rise * clamp01((edge - r) / t.ramp);
  return r < edge ? t.rise : 0;
}

export function buildHotDogKingdom(world: GameMap): void {
  const W = world.width;
  const tileAt = (x: number, z: number): MapTile | undefined =>
    x >= 0 && z >= 0 && x < W && z < world.depth ? world.tiles[Math.floor(z) * W + Math.floor(x)] : undefined;
  const mask = new Uint8Array(W * world.depth);

  const centerZ = (NORTH + SOUTH) / 2, halfZ = (SOUTH - NORTH) / 2;
  const shore: number[] = [];
  for (let z = 0; z < world.depth; z++) {
    let edge = W;
    for (let x = 0; x < Math.min(W, 420); x++) {
      if (world.tiles[z * W + x].surface !== 'sky_void') { edge = x; break; }
    }
    shore.push(edge);
  }
  for (let z = NORTH - 8; z <= SOUTH + 8; z++) {
    const t = (z - centerZ) / (halfZ + (noise(z * 0.05, 0, 11) - 0.5) * 12);
    if (Math.abs(t) >= 1) continue;
    const f = Math.pow(1 - Math.pow(Math.abs(t), 4), 0.25);
    let nearShore = W;
    for (let dz = -8; dz <= 8; dz++) nearShore = Math.min(nearShore, shore[Math.max(0, Math.min(world.depth - 1, z + dz))]);
    const east = Math.min(172, nearShore - 10) + (noise(z * 0.09, 1, 2) - 0.5) * 9;
    const west = 7 + (noise(z * 0.08, 2, 7) - 0.5) * 9;
    const mid = (east + west) / 2, half = ((east - west) / 2) * f;
    for (let x = Math.max(0, Math.ceil(mid - half)); x <= Math.min(W - 1, Math.floor(mid + half)); x++) mask[z * W + x] = 1;
  }

  const heightAt = (x: number, z: number) =>
    0.26 * noise(x / 13, z / 13, 21) + terraceRise(CRAGS, x, z) + terraceRise(ROOST, x, z) + terraceRise(THRONE_HILL, x, z);
  for (let z = 0; z < world.depth; z++) for (let x = 0; x < W; x++) {
    if (!mask[z * W + x]) continue;
    const tile = world.tiles[z * W + x];
    const cx = x + 0.5, cz = z + 0.5;
    const h = heightAt(cx, cz);
    const meadow = noise(cx / 9, cz / 9, 33);
    const onCrags = terraceRise(CRAGS, cx, cz) > 0.4;
    const surface: SurfaceType = onCrags ? (noise(cx / 5, cz / 5, 41) > 0.62 ? 'mountain_rock' : 'kiln_clay')
      : cz > 250 && meadow > 0.58 ? (meadow > 0.74 ? 'grass_flower' : 'grass')
      : meadow < 0.2 ? 'dirt' : 'bun_turf';
    Object.assign(tile, { height: Math.round(h * 100) / 100, walkable: true, surface });
  }

  const flatten = (cx: number, cz: number, radius: number, y: number, surfaceFor?: (d: number, x: number, z: number) => SurfaceType | undefined) => {
    for (let z = Math.floor(cz - radius - 4); z <= cz + radius + 4; z++) for (let x = Math.floor(cx - radius - 4); x <= cx + radius + 4; x++) {
      const tile = tileAt(x, z);
      if (!tile || !mask[z * W + x]) continue;
      const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
      if (d < radius) {
        tile.height = y;
        const surface = surfaceFor?.(d, x + 0.5 - cx, z + 0.5 - cz);
        if (surface) tile.surface = surface;
      } else if (d < radius + 4) {
        tile.height += (y - tile.height) * smooth(1 - (d - radius) / 4);
      }
    }
  };
  const cityY = 0.12;
  flatten(FRANKFURT.x, FRANKFURT.z, FRANKFURT.radius - 3, cityY, (d, dx, dz) =>
    Math.abs(dx) < 1.6 || Math.abs(dz) < 1.6 || d < 6.5 ? 'mustard_cobble' : d > FRANKFURT.radius - 7 ? 'bun_turf' : 'town_plaza');
  const throneY = Math.round(heightAt(THRONE_HILL.x, THRONE_HILL.z) * 100) / 100;
  flatten(THRONE_HILL.x, THRONE_HILL.z, 14, throneY, d => (d < 12 ? 'grill_plate' : 'cobble'));
  flatten(STALE_BUN_HOLLOW.x, STALE_BUN_HOLLOW.z, 14, 0.1, (d, dx, dz) =>
    d < 4 || Math.abs(dx) < 1.2 ? 'stone_ruin' : hash(Math.floor(dx), Math.floor(dz), 9) > 0.7 ? 'dirt' : undefined);

  const kingdomEast = (z: number) => { let x = 0; for (let i = 0; i < W; i++) if (mask[z * W + i]) x = i; return x; };
  const spanWest = kingdomEast(CAUSEWAY_Z);
  const spanEast = shore[CAUSEWAY_Z];
  const archSpan = Math.max(1, spanEast - spanWest);
  for (let z = CAUSEWAY_Z - CAUSEWAY_HALF; z <= CAUSEWAY_Z + CAUSEWAY_HALF; z++) {
    const from = kingdomEast(z) - 6;
    const to = shore[z] + 4;
    for (let x = from; x <= to; x++) {
      const tile = tileAt(x, z);
      if (!tile) continue;
      const distZ = Math.abs(z - CAUSEWAY_Z);
      const onSpan = x >= spanWest - 1 && x <= spanEast + 1;
      if (x < from + 7 || onSpan || tile.surface === 'sky_void') {
        const t = clamp01((x - (spanWest - 1)) / (archSpan + 2));
        const archH = onSpan ? Math.round(0.44 * Math.sin(t * Math.PI) * 100) / 100 : 0;
        const gateBand = x >= 180 && x <= 185 && z === CAUSEWAY_Z;
        const surf: SurfaceType = gateBand
          ? 'mustard_cobble'
          : distZ === CAUSEWAY_HALF
            ? (x % 3 === 0 ? 'stone_ledge' : 'cobble')
            : distZ === CAUSEWAY_HALF - 1
              ? (x % 3 === 0 ? 'cobble_mosaic' : 'cobble')
              : distZ === 0
                ? (x % 2 === 0 ? 'mustard_cobble' : 'cobble_mosaic')
                : 'mustard_cobble';
        Object.assign(tile, { walkable: true, height: archH, surface: surf });
        if (x < from + 7) mask[z * W + x] = 1;
      }
    }
  }
  flatten(spanWest - 10, CAUSEWAY_Z, 6, 0);
  world.props = world.props.filter(p => !(Math.abs(p.z - CAUSEWAY_Z) < CAUSEWAY_HALF + 2.5 && p.x > spanEast - 3 && p.x < spanEast + 8));

  const road = (points: ReadonlyArray<readonly [number, number]>, half = 1.4) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i], [bx, bz] = points[i + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      for (let s = 0; s <= steps; s++) {
        const px = ax + (bx - ax) * (s / steps), pz = az + (bz - az) * (s / steps);
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
          const x = Math.floor(px + dx), z = Math.floor(pz + dz);
          const tile = tileAt(x, z);
          if (!tile || !mask[z * W + x] || Math.hypot(x + 0.5 - px, z + 0.5 - pz) > half) continue;
          if (tile.surface !== 'grill_plate' && tile.surface !== 'town_plaza') tile.surface = 'mustard_cobble';
        }
      }
    }
  };
  const gate = kingdomEast(CAUSEWAY_Z);
  road([[gate, CAUSEWAY_Z], [150, 208], [FRANKFURT.x + 26, FRANKFURT.z]]);
  road([[FRANKFURT.x + 17, FRANKFURT.z - 17], [134, 168], [120, 132], [96, 120], [82, 116], [70, 104]]);
  road([[FRANKFURT.x - 26, FRANKFURT.z], [98, 230], [88, 236], [62, 236], [50, 227], [38, 226]]);
  road([[FRANKFURT.x, FRANKFURT.z + 26], [126, 262], [112, 300], [84, 330], [STALE_BUN_HOLLOW.x + 14, STALE_BUN_HOLLOW.z]]);

  for (let z = FRANKFURT.z - FRANKFURT.radius; z <= FRANKFURT.z + FRANKFURT.radius; z++) for (let x = FRANKFURT.x - FRANKFURT.radius; x <= FRANKFURT.x + FRANKFURT.radius; x++) {
    if (mask[z * W + x] && Math.hypot(x + 0.5 - FRANKFURT.x, z + 0.5 - FRANKFURT.z) < FRANKFURT.radius) mask[z * W + x] = 2;
  }
  zoneMask = mask;
  zoneMaskWidth = W;

  let counter = 0;
  const place = (kind: PropKind, x: number, z: number, halfWidth: number, halfDepth: number, height: number, extra: Partial<MapProp> = {}): MapProp | undefined => {
    const tile = tileAt(x, z);
    if (!tile || !tile.walkable) return undefined;
    const prop: MapProp = { id: extra.id ?? `hotdog-${kind}-${counter++}`, kind, x, z, baseY: tile.height, halfWidth, halfDepth, height, standable: false, solid: true, ...extra };
    world.props.push(prop);
    return prop;
  };
  const clearOf = (x: number, z: number, gap: number) =>
    !world.props.some(p => Math.abs(p.x - x) < p.halfWidth + gap && Math.abs(p.z - z) < p.halfDepth + gap);
  const isRoad = (x: number, z: number) => {
    const s = tileAt(x, z)?.surface;
    return s === 'mustard_cobble' || s === 'cobble' || s === 'grill_plate' || s === 'town_plaza' || s === 'stone_ruin';
  };
  const flatEnough = (x: number, z: number, r: number) => {
    const y = tileAt(x, z)?.height ?? 0;
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      const t = tileAt(x + dx, z + dz);
      if (!t || !t.walkable || Math.abs(t.height - y) > 0.3) return false;
    }
    return true;
  };

  const cx = FRANKFURT.x, cz = FRANKFURT.z;
  const building = (kind: PropKind, x: number, z: number, hw: number, hd: number, h: number, id: string) => {
    const prop = place(kind, x, z, hw, hd, h, { id, rotationY: Math.atan2(cx - x, cz - z), settlementId: FRANKFURT_ZONE.id });
    if (prop) dressBuilding(prop, FRANKFURT_ZONE);
  };
  building('town_hall', cx - 14, cz - 14, 3.4, 2.2, 5.2, 'frankfurt-royal-grill-hall');
  const ring: Array<[PropKind, number, number, number]> = [
    ['town_inn', 2.45, 1.75, 4.8], ['town_smithy', 2.0, 1.55, 3.2], ['town_apothecary', 1.9, 1.5, 3.4],
    ['town_library', 2.1, 1.6, 4.0], ['town_tower', 1.55, 1.55, 6.2], ['house', 1.65, 1.32, 2.8],
    ['house', 1.65, 1.32, 2.8], ['house', 1.65, 1.32, 2.8], ['town_tower', 1.55, 1.55, 6.2],
    ['house', 1.65, 1.32, 2.8], ['house', 1.65, 1.32, 2.8], ['house', 1.65, 1.32, 2.8],
  ];
  const avenues = [0, Math.PI / 2, Math.PI, -Math.PI / 4, -3 * Math.PI / 4];
  let slot = 0;
  for (let k = 0; k < 16 && slot < ring.length; k++) {
    const a = (k + 0.5) * (Math.PI * 2 / 16);
    if (avenues.some(v => Math.abs(angleDiff(a, v)) < 0.3)) continue;
    const [kind, hw, hd, h] = ring[slot];
    const r = kind === 'house' ? 18.5 : 16;
    building(kind, cx + Math.cos(a) * r, cz + Math.sin(a) * r, hw, hd, h, `frankfurt-${kind}-${slot++}`);
  }
  place('fountain', cx, cz, 1.15, 1.15, 1.4, { id: 'frankfurt-fountain', standable: true });
  place('statue', cx, cz - 5, 0.85, 0.85, 2.6, { id: 'frankfurt-king-statue', standable: true });
  place('healing_shrine', cx + 4.5, cz + 4.5, 0.9, 0.9, 2.4, { id: 'frankfurt-shrine' });
  place('town_well', cx - 4.5, cz + 4.5, 0.8, 0.8, 2.2, { id: 'frankfurt-well' });
  place('bulletin_board', cx + 5, cz - 4, 0.7, 0.2, 1.8, { id: 'frankfurt-board', signTitle: 'Royal Notices', signLines: ['By order of the Crown: the throne grill must never go out.', 'Volunteers wanted for the Grillfield watch.', 'Lost: one corgi-sized Hot Dog Dog. Answers to Biscuit.'] });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    place('food_stand', cx + Math.cos(a) * 9, cz + Math.sin(a) * 9, 1.35, 0.85, 2.1, { rotationY: -a + Math.PI / 2, standable: true });
    place('stall', cx + Math.cos(a + 0.4) * 10.5, cz + Math.sin(a + 0.4) * 10.5, 1.0, 0.65, 1.6, { rotationY: -a, standable: true });
  }
  for (const a of avenues) for (const r of [8, 13, 21]) for (const side of [-1, 1]) {
    const px = cx + Math.cos(a) * r + Math.cos(a + Math.PI / 2) * side * 2.4;
    const pz = cz + Math.sin(a) * r + Math.sin(a + Math.PI / 2) * side * 2.4;
    if (clearOf(px, pz, 0.6)) place(r === 13 ? 'banner_pole' : 'lantern', px, pz, r === 13 ? 0.25 : 0.22, r === 13 ? 0.25 : 0.22, r === 13 ? 3.1 : 1.75);
  }
  for (const a of avenues) {
    place('town_arch', cx + Math.cos(a) * (FRANKFURT.radius - 3), cz + Math.sin(a) * (FRANKFURT.radius - 3), 0.45, 0.45, 2.9, { solid: false, rotationY: -a });
  }
  world.settlements.push({ id: FRANKFURT_ZONE.id, x: cx, z: cz, radius: FRANKFURT.radius + 3, household: 'human' });

  place('signpost', gate - 4, CAUSEWAY_Z - 4.5, 0.3, 0.3, 1.6, { id: 'hotdog-gate-sign', solid: false, signTitle: 'Hot Dog Kingdom (Lv.85+)', signLines: ['West: Royal Frankfurt, capital of the Kingdom.', 'North: the Grillfields. South: Relish Meadows.', 'Beware the Ketchup Crags. Dragons nest there.'] });
  place('town_arch', spanWest - 1.2, CAUSEWAY_Z + 0.5, 0.45, 0.45, 3.2, { id: 'hotdog-causeway-arch-west', solid: false, rotationY: Math.PI / 2 });
  place('town_arch', spanEast + 2.2, CAUSEWAY_Z + 0.5, 0.45, 0.45, 3.2, { id: 'hotdog-causeway-arch-east', solid: false, rotationY: Math.PI / 2 });
  const causewayMid = Math.round((spanWest + spanEast) * 0.5);
  for (const side of [-1, 1]) {
    const rimZ = CAUSEWAY_Z + side * (CAUSEWAY_HALF - 0.15);
    place('banner_pole', gate - 2, CAUSEWAY_Z + side * (CAUSEWAY_HALF + 1.2), 0.25, 0.25, 3.1);
    place('brazier', gate - 6, CAUSEWAY_Z + side * (CAUSEWAY_HALF + 1.2), 0.35, 0.35, 1.2);
    place('banner_pole', spanEast + 3.2, CAUSEWAY_Z + side * (CAUSEWAY_HALF + 0.8), 0.25, 0.25, 3.1);
    place('brazier', spanEast + 0.8, rimZ, 0.35, 0.35, 1.2);
    for (const px of [spanWest + 1.5, causewayMid - 4, causewayMid, causewayMid + 4]) {
      if (px > 180.6 && px < 185.6) continue;
      place('pillar', px, rimZ, 0.36, 0.36, 2.0, { standable: true });
    }
    for (const bx of [causewayMid - 2, causewayMid + 2]) {
      if (bx > 180.6 && bx < 185.6) continue;
      place('brazier', bx, rimZ, 0.32, 0.32, 1.15);
    }
    for (const lx of [spanWest - 0.2, spanWest + 4.5]) {
      if (lx > 180.6 && lx < 185.6) continue;
      place('lantern', lx, rimZ, 0.22, 0.22, 1.8);
    }
    place('banner_pole', causewayMid, rimZ, 0.25, 0.25, 3.2);
    for (const fx of [spanWest + 3.0, causewayMid - 6, causewayMid - 2.0 + 0.01]) {
      if (fx > 180.0 && fx < 186.0) continue;
      if (clearOf(fx, rimZ, 0.55)) place('fence_h', fx, rimZ, 0.9, 0.16, 0.88, { standable: true });
    }
  }

  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    place(k % 2 ? 'banner_pole' : 'brazier', THRONE_HILL.x + Math.cos(a) * 13.2, THRONE_HILL.z + Math.sin(a) * 13.2, k % 2 ? 0.25 : 0.35, k % 2 ? 0.25 : 0.35, k % 2 ? 3.1 : 1.2);
  }
  const keep = place('ruined_castle', THRONE_HILL.x - 15, THRONE_HILL.z - 15, 3.1, 2.5, 4.4, { id: 'hotdog-throne-keep', rotationY: Math.PI / 4 });
  if (keep) dressBuilding(keep, HOT_DOG_KINGDOM_ZONE);

  for (let k = 0; k < 5; k++) {
    const a = k * (Math.PI * 2 / 5) + 0.6;
    const prop = place(k === 2 ? 'ruined_hut' : 'ruined_house', STALE_BUN_HOLLOW.x + Math.cos(a) * 9, STALE_BUN_HOLLOW.z + Math.sin(a) * 9, 1.65, 1.3, 2.3,
      { id: `stale-bun-hollow-${k}`, rotationY: Math.atan2(-Math.cos(a), -Math.sin(a)) });
    if (prop) dressBuilding(prop, HOT_DOG_KINGDOM_ZONE);
    place('tree_dead', STALE_BUN_HOLLOW.x + Math.cos(a + 0.6) * 12, STALE_BUN_HOLLOW.z + Math.sin(a + 0.6) * 12, 0.38, 0.38, 2.6);
  }
  place('broken_fountain', STALE_BUN_HOLLOW.x, STALE_BUN_HOLLOW.z, 0.95, 0.95, 1.25, { standable: true });
  place('signpost', STALE_BUN_HOLLOW.x + 13, STALE_BUN_HOLLOW.z + 2, 0.3, 0.3, 1.6, { solid: false, signTitle: 'Stale Bun Hollow', signLines: ['The ovens went cold the year the King stopped leaving his grill.', 'Whoever reads this: the well still has water.'] });
  place('treasure_chest', STALE_BUN_HOLLOW.x - 3, STALE_BUN_HOLLOW.z - 11, 0.52, 0.42, 0.72, { standable: true, chestTitle: 'Forgotten Baker’s Chest', chestGold: 4800, chestItemId: 'royal_hot_dog' });

  for (let k = 0; k < 9; k++) {
    const x = 104 + k * 7.5, z = 88 + Math.sin(k * 1.3) * 6;
    if (!isRoad(x, z) && clearOf(x, z, 0.8)) place(k % 3 === 0 ? 'banner_pole' : 'fence_h', x, z, k % 3 === 0 ? 0.25 : 1.0, k % 3 === 0 ? 0.25 : 0.18, k % 3 === 0 ? 3.1 : 0.9, { standable: k % 3 !== 0 });
  }
  for (const [x, z] of [[118, 142], [146, 110], [102, 156], [152, 74]] as const) {
    place('campfire', x, z, 0.65, 0.65, 0.55, { solid: false });
    for (let k = 0; k < 3; k++) if (clearOf(x + 2 + k, z - 2, 0.3)) place(k % 2 ? 'barrel' : 'crate', x + 2 + k, z - 2, 0.42, 0.42, 0.74, { standable: true });
  }

  const groves: ReadonlyArray<[number, number, number, number]> = [[150, 290, 13, 34], [96, 360, 14, 36], [150, 140, 10, 22], [24, 120, 12, 26], [140, 370, 10, 22], [26, 300, 10, 20]];
  for (const [gx, gz, gr, count] of groves) {
    let placed = 0;
    for (let attempt = 0; attempt < count * 8 && placed < count; attempt++) {
      const a = hash(attempt, gx, gz) * Math.PI * 2, r = Math.sqrt(hash(gz, attempt, gx)) * gr;
      const x = Math.floor(gx + Math.cos(a) * r) + 0.5, z = Math.floor(gz + Math.sin(a) * r) + 0.5;
      const tile = tileAt(x, z);
      if (!tile || !mask[Math.floor(z) * W + Math.floor(x)] || isRoad(x, z) || !flatEnough(x, z, 1) || !clearOf(x, z, 0.9)) continue;
      const pine = hash(x, z, 3) > 0.62;
      place(pine ? 'tree_pine' : 'tree', x, z, pine ? 0.4 : 0.44, pine ? 0.4 : 0.44, pine ? 3.3 : 3.0, { rotationY: hash(z, x, 5) * Math.PI * 2 });
      placed++;
    }
  }

  for (let k = 0; k < 34; k++) {
    const a = hash(k, 1, 77) * Math.PI * 2, r = 6 + hash(k, 2, 77) * 40;
    const x = CRAGS.x + Math.cos(a) * r, z = CRAGS.z + Math.sin(a) * r;
    if (!tileAt(x, z)?.walkable || isRoad(x, z) || !flatEnough(x, z, 1.2) || !clearOf(x, z, 1.4)) continue;
    const big = k % 3 === 0;
    place(big ? 'rock_spire' : k % 3 === 1 ? 'boulder_large' : 'rock', x, z, big ? 1.05 : k % 3 === 1 ? 1.25 : 0.44, big ? 1.0 : k % 3 === 1 ? 1.15 : 0.42, big ? 2.1 : k % 3 === 1 ? 1.35 : 0.68, { standable: true, rotationY: a });
  }

  const zoneAt = (x: number, z: number) => (mask[Math.floor(z) * W + Math.floor(x)] === 1 ? HOT_DOG_KINGDOM_ZONE.id : '');
  world.props.push(...furnishRegions(world.tiles, world.props, zoneAt, W));

  const npc = (def: Omit<NpcDef, 'baseY' | 'dialogueZone'> & { zone?: string }): void => {
    const { zone, ...rest } = def;
    world.npcs.push({ ...rest, baseY: tileAt(def.x, def.z)?.height ?? cityY, dialogueZone: zone ?? FRANKFURT_ZONE.id });
  };
  npc({ id: 'hotdog_herald', name: 'Herald Mustardine', title: 'Voice of the Crown', role: 'guard', facing: 'front', x: cx + 2.5, z: cz - 7, shirtColor: '#c8352e', accentColor: '#ffd23f',
    greeting: 'Hear ye! Royal Frankfurt welcomes all who come in peace and appetite.',
    lines: ['The King has not left the throne grill in thirty winters. They call him Everlasting now.', 'His grill smoke drove the bakers from Stale Bun Hollow. Some say it drives the dragons mad as well.'] });
  npc({ id: 'hotdog_chef', name: 'Grand Grill-Chef Brattin', title: 'Royal Kitchens', role: 'chef', facing: 'left', x: cx + 7.5, z: cz + 7, shirtColor: '#f4f1e8', accentColor: '#e63946',
    greeting: 'A hero! You look famished. Nothing a Royal Kingdom Hot Dog cannot fix.',
    lines: ['Mustard tonic for courage, a royal hot dog for the road. Buy, eat, conquer!', 'I cook with the coals the King no longer needs. Do not tell him.'],
    shopItemIds: ['royal_hot_dog', 'mustard_tonic', 'hp_pot_l', 'mp_pot_l'] });
  npc({ id: 'hotdog_smith', name: 'Forgemaster Grillwright', title: 'Lance-Smith of the Crown', role: 'blacksmith', facing: 'right', x: cx - 8.5, z: cz + 7.5, shirtColor: '#5c3a26', accentColor: '#ffb703',
    greeting: 'Every Elite Knight’s lance passes over my anvil. Mind the sparks.',
    lines: ['Bring me lance tips from the Grillfields and I will tell you how the knights fell to the King’s spell.', 'Relish dragon scale tempers steel better than anything in the snowlands.'] });
  npc({ id: 'hotdog_princess', name: 'Princess Bunhilde', title: 'Heir in Hiding', role: 'villager', facing: 'front', x: cx - 3, z: cz + 9, shirtColor: '#e8a33d', accentColor: '#f4f1e8',
    greeting: 'Please, keep your voice down. Father’s knights still listen for me.',
    lines: ['My father was a kind king once. He swore to keep the kingdom fed forever, and the oath consumed him.', 'If someone could quench the throne grill, perhaps he would remember who he was.'] });
  npc({ id: 'hotdog_crumbs', name: 'Old Crumbs', title: 'Homeless Bun-Peddler', role: 'villager', facing: 'right', x: cx + 11, z: cz + 13, shirtColor: '#6b5a46', accentColor: '#a39074',
    greeting: 'Spare a crumb, traveller? I used to own the finest bakery in Stale Bun Hollow.',
    lines: ['The Hollow went quiet in a single season. The ovens cooled and the people walked away.', 'There is a baker’s chest still buried by the north wall of the Hollow. My knees cannot make the walk.'] });
  npc({ id: 'hotdog_scout', name: 'Ranger Wienna', title: 'Relish Meadows Warden', role: 'scout', facing: 'left', x: cx + 2.5, z: cz + 22, shirtColor: '#4f7a3a', accentColor: '#ffd23f',
    greeting: 'Watch the meadows. Hot Dog Dogs never run straight. They zig, then they zag, then they bite.',
    lines: ['Sidestep when a Hot Dog Dog changes direction. That is when it is easiest to dodge.', 'The dragons roost on the Ketchup Crags to the west. Take the ramp on the east face.'] });
  npc({ id: 'hotdog_gate_knight', name: 'Sir Relishton', title: 'Causeway Gatekeeper', role: 'guard', facing: 'right', x: gate - 7, z: CAUSEWAY_Z + 4.5, zone: HOT_DOG_KINGDOM_ZONE.id, shirtColor: '#d8a531', accentColor: '#c8352e',
    greeting: 'Halt! Only the seasoned may pass. The Kingdom beyond is no place for the green.',
    lines: ['Royal Frankfurt lies due west along the mustard road.', 'I alone of the Elite Knights kept my wits when the King’s grill-spell took the rest.'] });
  npc({ id: 'hotdog_biscuit', name: 'Biscuit', title: 'Friendly Hot Dog Dog', role: 'dog', facing: 'left', x: cx - 6, z: cz - 3, shirtColor: '#b5562b', accentColor: '#ffd23f',
    greeting: '*Wags a mustard-squiggle tail and sniffs your pockets.*',
    lines: ['*Biscuit zig-zags around your ankles, very pleased with itself.*', '*Biscuit stares longingly at the food stands.*'] });

  const stoneY = (x: number, z: number) => (tileAt(x, z)?.height ?? 0);
  world.fastTravelPoints.push(
    { id: HOT_DOG_KINGDOM_ZONE.id, name: 'Hot Dog Kingdom Gate (Lv.85+)', region: 'Region 6', minLevel: 85, x: gate - 9, y: stoneY(gate - 9, CAUSEWAY_Z), z: CAUSEWAY_Z },
    { id: FRANKFURT_ZONE.id, name: 'Royal Frankfurt (Lv.85+ · Safe Hub)', region: 'Region 6', minLevel: 85, x: cx + 7, y: stoneY(cx + 7, cz), z: cz },
  );
}
