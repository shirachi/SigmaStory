import { getZoneInfoAt, isPositionBlocked, sampleSupportHeight } from '../../../src/sim/map';
import type { GameMap } from '../../../src/sim/types';
import { Hasher, hashLines, round } from './hash';

/**
 * A stable fingerprint of a built world map, split into sections so a failing pin says which part moved.
 * Floats are rounded to 1/1000 before hashing, lists are sorted on their full canonical line (prop ids are not
 * unique, so the id alone cannot be the sort key), and object keys are sorted, so a behaviour-preserving move of
 * the builder code (different insertion order, different key order) leaves every digest unchanged.
 */

/** JSON with sorted keys and numbers rounded to 3 decimals. */
export function canonical(value: unknown): string {
  if (typeof value === 'number') return Number.isFinite(value) ? String(round(value, 3)) : `"${String(value)}"`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, v]) => `${JSON.stringify(key)}:${canonical(v)}`).join(',')}}`;
}

const sortedLines = (items: readonly unknown[]) => items.map(canonical).sort();
const hashItems = (items: readonly unknown[]) => hashLines(sortedLines(items));

/** Tiles are hashed in blocks of this many columns × rows, named by their west and north edge. */
export const TILE_BLOCK_COLUMNS = 5;
export const TILE_BLOCK_ROWS = 4;

function tileBlocks(map: GameMap): Record<string, string> {
  const surfaceCodes = new Map<string, number>();
  const codeOf = (surface: string) => {
    let code = surfaceCodes.get(surface);
    if (code === undefined) {
      code = Number.parseInt(new Hasher().str(surface).hex().slice(0, 7), 16);
      surfaceCodes.set(surface, code);
    }
    return code;
  };
  const blockWidth = Math.ceil(map.width / TILE_BLOCK_COLUMNS);
  const blockDepth = Math.ceil(map.depth / TILE_BLOCK_ROWS);
  const blocks: Record<string, string> = {};
  for (let row = 0; row < TILE_BLOCK_ROWS; row++) {
    for (let column = 0; column < TILE_BLOCK_COLUMNS; column++) {
      const hasher = new Hasher();
      const x0 = column * blockWidth;
      const z0 = row * blockDepth;
      const x1 = Math.min(map.width, x0 + blockWidth);
      const z1 = Math.min(map.depth, z0 + blockDepth);
      for (let tz = z0; tz < z1; tz++) {
        for (let tx = x0; tx < x1; tx++) {
          const tile = map.tiles[tz * map.width + tx];
          hasher.int(codeOf(tile.surface)).num(tile.height, 1000).bool(tile.walkable).int(tile.tx).int(tile.tz);
        }
      }
      blocks[`x${x0}-${x1} z${z0}-${z1}`] = hasher.hex();
    }
  }
  return blocks;
}

/** Counts by a key, with the keys sorted so the pinned object reads the same every time. */
export function countBy<T>(items: readonly T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

export interface MapFingerprint {
  /** One digest per section; `all` covers every other section. */
  sections: Record<string, string>;
  /** Tile digests per block of the map (surface, height, walkable). */
  tileBlocks: Record<string, string>;
  /** Prop digests per zone the prop stands in (every field of the prop). */
  propsByZone: Record<string, string>;
  counts: Record<string, number>;
}

export function fingerprintMap(map: GameMap): MapFingerprint {
  const blocks = tileBlocks(map);
  const zoneOf = (thing: { x: number; z: number }) => getZoneInfoAt(thing.x, thing.z).id;
  const propGroups = new Map<string, unknown[]>();
  for (const prop of map.props) {
    const zone = zoneOf(prop);
    let group = propGroups.get(zone);
    if (!group) propGroups.set(zone, group = []);
    group.push(prop);
  }
  const propsByZone = Object.fromEntries([...propGroups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([zone, props]) => [zone, hashItems(props)]));

  const sections: Record<string, string> = {
    tiles: hashLines(Object.entries(blocks).map(([name, digest]) => `${name}=${digest}`)),
    props: hashItems(map.props),
    propPlacement: hashLines(map.props.map((p) => `${p.kind}|${round(p.x, 2)}|${round(p.z, 2)}`).sort()),
    npcs: hashItems(map.npcs),
    npcPlacement: hashLines(map.npcs.map((n) => `${n.id}|${round(n.x, 2)}|${round(n.z, 2)}`).sort()),
    settlements: hashItems(map.settlements),
    fastTravel: hashLines(map.fastTravelPoints.map(canonical)), // order matters: the travel list is shown in it
    houses: hashItems(map.houses),
    ponds: hashItems(map.ponds),
    frame: hashLines([canonical({
      id: map.id, name: map.name, subtitle: map.subtitle, width: map.width, depth: map.depth,
      spawn: map.spawn, townSpawn: map.townSpawn, zones: map.zones,
    })]),
  };
  sections.all = hashLines(Object.entries(sections).map(([name, digest]) => `${name}=${digest}`));

  return {
    sections,
    tileBlocks: blocks,
    propsByZone,
    counts: {
      width: map.width,
      depth: map.depth,
      tiles: map.tiles.length,
      walkableTiles: map.tiles.reduce((total, tile) => total + (tile.walkable ? 1 : 0), 0),
      props: map.props.length,
      solidProps: map.props.filter((p) => p.solid).length,
      standableProps: map.props.filter((p) => p.standable).length,
      npcs: map.npcs.length,
      settlements: map.settlements.length,
      fastTravelPoints: map.fastTravelPoints.length,
      houses: map.houses.length,
      ponds: map.ponds.length,
    },
  };
}

/**
 * Digests of what the query functions answer on a coarse grid. The data fingerprint above does not cover
 * getZoneInfoAt, isPositionBlocked and sampleSupportHeight themselves, and those are what an extraction moves.
 */
export function fingerprintQueries(map: GameMap, step = 3): { zones: string; blocked: string; support: string; zoneSamples: Record<string, number> } {
  const zones = new Hasher();
  const blocked = new Hasher();
  const support = new Hasher();
  const zoneIds: string[] = [];
  const zoneCodes = new Map<string, number>();
  for (let z = 1.5; z < map.depth; z += step) {
    for (let x = 1.5; x < map.width; x += step) {
      const id = getZoneInfoAt(x, z).id;
      let code = zoneCodes.get(id);
      if (code === undefined) zoneCodes.set(id, code = Number.parseInt(new Hasher().str(id).hex().slice(0, 7), 16));
      zones.int(code);
      zoneIds.push(id);
      const tile = map.tiles[Math.floor(z) * map.width + Math.floor(x)];
      // A hero-sized body standing on the tile, then the same body 1 tile up (clears low steps and props).
      blocked.bool(isPositionBlocked(map, x, z, tile.height, 0.32)).bool(isPositionBlocked(map, x, z, tile.height + 1, 0.32))
        .bool(isPositionBlocked(map, x, z, tile.height, 0.32, 0.34, true));
      support.num(sampleSupportHeight(map, x, z, 0.32, tile.height + 0.5), 1000)
        .num(sampleSupportHeight(map, x, z, 0.32, tile.height + 3, true), 1000);
    }
  }
  return { zones: zones.hex(), blocked: blocked.hex(), support: support.hex(), zoneSamples: countBy(zoneIds, (id) => id) };
}
