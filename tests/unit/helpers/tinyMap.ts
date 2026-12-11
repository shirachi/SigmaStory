import type { GameMap, MapProp, MapTile, PropKind, SurfaceType } from '../../../src/sim/types';

/**
 * A small hand-built map for rule tests: flat walkable grass at height 0 unless a test says otherwise.
 * map.ts caches a spatial index per map object on the first query, so add every prop before the first query
 * (or build a new map).
 */
export function tinyMap(width = 12, depth = 12): GameMap {
  const tiles: MapTile[] = [];
  for (let tz = 0; tz < depth; tz++) {
    for (let tx = 0; tx < width; tx++) tiles.push({ tx, tz, height: 0, surface: 'grass', walkable: true });
  }
  const whole = { minX: 0, maxX: width, minZ: 0, maxZ: depth };
  return {
    houses: [],
    settlements: [],
    id: 'tiny-test-map',
    name: 'Tiny Test Map',
    subtitle: '',
    width,
    depth,
    tiles,
    props: [],
    ponds: [],
    npcs: [],
    spawn: { x: width / 2, y: 0, z: depth / 2 },
    townSpawn: { x: width / 2, y: 0, z: depth / 2 },
    fastTravelPoints: [],
    zones: {
      westSnow: whole, eastWilds: whole, whisperingWoods: whole, glacierRidge: whole,
      cinderlands: whole, bossCaldera: whole, skyRuins: whole, skyBossArena: whole,
    },
  };
}

export function setTile(map: GameMap, tx: number, tz: number, change: Partial<Pick<MapTile, 'height' | 'surface' | 'walkable'>>): void {
  Object.assign(map.tiles[tz * map.width + tx], change);
}

/** Fills a rectangle of tiles (inclusive corners). */
export function fillTiles(
  map: GameMap, x0: number, z0: number, x1: number, z1: number, surface: SurfaceType, walkable: boolean, height = 0,
): void {
  for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) setTile(map, tx, tz, { surface, walkable, height });
}

let propCounter = 0;

/** Adds a solid, non-standable 1 × 1 × 1 prop unless overridden. */
export function addProp(map: GameMap, kind: PropKind, x: number, z: number, change: Partial<MapProp> = {}): MapProp {
  const prop: MapProp = {
    id: `test-prop-${propCounter++}`, kind, x, z, baseY: 0, halfWidth: 0.5, halfDepth: 0.5, height: 1,
    standable: false, solid: true, ...change,
  };
  map.props.push(prop);
  return prop;
}
