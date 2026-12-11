import type { GameMap, MapProp, MapTile, NpcDef, PropKind } from './types';

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

const WILD = new Set<PropKind>([
  'tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'plum_tree', 'bush', 'flower_bed', 'rock', 'boulder_large',
  'rock_spire', 'reeds', 'ice_crystal', 'obsidian_crystal', 'magma_vent', 'brazier', 'bounce_shroom', 'cloud_puff',
  'coral_arch', 'bamboo', 'tea_bush',
]);

export function tileAt(world: Pick<GameMap, 'width' | 'depth' | 'tiles'>, x: number, z: number): MapTile | undefined {
  const tx = Math.floor(x), tz = Math.floor(z);
  if (tx < 0 || tz < 0 || tx >= world.width || tz >= world.depth) return undefined;
  return world.tiles[tz * world.width + tx];
}

export const inRect = (r: Rect, x: number, z: number, margin = 0): boolean =>
  x >= r.minX - margin && x <= r.maxX + margin && z >= r.minZ - margin && z <= r.maxZ + margin;

export function clearFootprint(world: GameMap, rect: Rect): void {
  const touches = (p: MapProp) =>
    p.x + p.halfWidth >= rect.minX && p.x - p.halfWidth <= rect.maxX &&
    p.z + p.halfDepth >= rect.minZ && p.z - p.halfDepth <= rect.maxZ;
  world.props = world.props.filter(p => !(WILD.has(p.kind) && touches(p)));
  for (const p of world.props) {
    if (p.kind !== 'regional_scenery' || !touches(p)) continue;
    const surface = tileAt(world, p.x, p.z)?.surface;
    for (let r = 3; r < 16; r++) {
      const spot = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
        .map(([dx, dz]) => ({ x: p.x + dx * r, z: p.z + dz * r }))
        .find(s => {
          const t = tileAt(world, s.x, s.z);
          return t?.walkable && t.surface === surface && !inRect(rect, s.x, s.z, 2) &&
            !world.props.some(o => o !== p && Math.abs(o.x - s.x) < 2.4 && Math.abs(o.z - s.z) < 2.4);
        });
      if (!spot) continue;
      p.x = spot.x; p.z = spot.z; p.baseY = tileAt(world, spot.x, spot.z)!.height;
      break;
    }
  }
}

export function placeProp(world: GameMap, prefix: string, id: string, kind: PropKind, x: number, z: number,
  size: readonly [number, number, number], extra: Partial<MapProp> = {}): MapProp | undefined {
  const t = tileAt(world, x, z);
  if (!t) return undefined;
  const prop: MapProp = { id: `${prefix}-${id}`, kind, x, z, baseY: t.height, halfWidth: size[0], halfDepth: size[1],
    height: size[2], standable: true, solid: true, ...extra };
  world.props.push(prop);
  return prop;
}

export function placeNpc(world: GameMap, npc: Omit<NpcDef, 'baseY'>, dialogueZone: string): NpcDef {
  const placed: NpcDef = { ...npc, baseY: tileAt(world, npc.x, npc.z)?.height ?? 0, dialogueZone };
  world.npcs.push(placed);
  return placed;
}
