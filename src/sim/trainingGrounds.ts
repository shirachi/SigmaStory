import type { GameMap, MapProp, PropKind, ZoneInfo } from './types';

// Post-pass over the finished world (after padWest, in F3 world coordinates). Runs after every
// prop has its id, so removing props here never renumbers the ids that saves refer to.

/** The two-tier timber deck in the Training Meadow, east of the spawn. */
export const TRAINING_DECK = { minX: 547, maxX: 573, minZ: 214, maxZ: 229 } as const;

const WILD = new Set<PropKind>([
  'tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'plum_tree', 'bush', 'flower_bed', 'rock', 'boulder_large', 'rock_spire', 'reeds',
]);

function tileAt(world: GameMap, x: number, z: number) {
  const tx = Math.floor(x), tz = Math.floor(z);
  if (tx < 0 || tz < 0 || tx >= world.width || tz >= world.depth) return undefined;
  return world.tiles[tz * world.width + tx];
}

/** True when any part of the prop's footprint (plus a margin) stands on one of the given surfaces. */
function touches(world: GameMap, prop: MapProp, test: (surface: string) => boolean, margin: number): boolean {
  const hw = prop.halfWidth + margin, hd = prop.halfDepth + margin;
  for (const [dx, dz] of [[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, -hd], [0, hd], [-hw, 0], [hw, 0]]) {
    const t = tileAt(world, prop.x + dx, prop.z + dz);
    if (t && test(t.surface)) return true;
  }
  return false;
}

function onDeck(world: GameMap, x: number, z: number): boolean {
  const d = TRAINING_DECK;
  return x >= d.minX && x < d.maxX + 1 && z >= d.minZ && z < d.maxZ + 1 && tileAt(world, x, z)?.surface === 'wood_deck';
}

export function furnishTrainingGrounds(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const meadow = (p: MapProp) => zoneAt(p.x, p.z).id === 'training-meadow';
  // 1. Paths stay walkable: no trees, bushes or rocks on or right beside the meadow's dirt road.
  // 2. The training deck is a clear sparring floor.
  world.props = world.props.filter(p => !(WILD.has(p.kind) && meadow(p) && (
    touches(world, p, s => s === 'dirt', 0.35) ||
    touches(world, p, s => s === 'wood_deck', 0) && p.x > TRAINING_DECK.minX - 3 && p.x < TRAINING_DECK.maxX + 3 &&
      p.z > TRAINING_DECK.minZ - 3 && p.z < TRAINING_DECK.maxZ + 3
  )));

  // Regional scenery keeps its 32-per-region count: step it off the deck onto open grass.
  for (const p of world.props) {
    if (p.kind !== 'regional_scenery' || !onDeck(world, p.x, p.z)) continue;
    for (let r = 2; r < 12; r++) {
      const spot = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
        .map(([dx, dz]) => ({ x: p.x + dx * r, z: p.z + dz * r }))
        .find(s => {
          const t = tileAt(world, s.x, s.z);
          return t && /^grass/.test(t.surface) && !onDeck(world, s.x, s.z) &&
            !world.props.some(o => o !== p && Math.abs(o.x - s.x) < 2.2 && Math.abs(o.z - s.z) < 2.2);
        });
      if (!spot) continue;
      p.x = spot.x; p.z = spot.z; p.baseY = tileAt(world, spot.x, spot.z)!.height;
      break;
    }
  }

  const place = (id: string, kind: PropKind, x: number, z: number, size: [number, number, number], extra: Partial<MapProp> = {}) => {
    const t = tileAt(world, x, z);
    if (!t) return;
    world.props.push({ id: `training-${id}`, kind, x, z, baseY: t.height, halfWidth: size[0], halfDepth: size[1], height: size[2],
      standable: true, solid: true, ...extra });
  };
  // Raised sparring stage (h 1.78): a row of armor stands along the back rail, racks on the east rail,
  // and three more practice dummies beside the original one.
  [562.5, 565.2, 567.9, 570.6].forEach((x, i) => place(`armor-${i}`, 'armor_stand', x, 214.9, [0.4, 0.4, 2.4]));
  place('banner-w', 'banner_pole', 559.6, 214.7, [0.25, 0.25, 3.3], { standable: false });
  place('banner-e', 'banner_pole', 573.4, 214.7, [0.25, 0.25, 3.3], { standable: false });
  place('rack-e0', 'weapon_rack', 573.1, 217.6, [0.22, 1.0, 1.6], { rotationY: -Math.PI / 2 });
  place('rack-e1', 'weapon_rack', 573.1, 220.6, [0.22, 1.0, 1.6], { rotationY: -Math.PI / 2 });
  for (const [i, x] of [560.6, 566.4, 569.4].entries()) {
    place(`dummy-${i}`, 'dummy', x, 218.4, [0.3, 0.3, 1.45], { standable: false });
  }
  // Lower floor (h 1.12): kit by the west rail, a spectators' bench and supply crates.
  place('rack-w', 'weapon_rack', 553.6, 217.4, [0.22, 1.0, 1.6], { rotationY: Math.PI / 2 });
  place('armor-w', 'armor_stand', 553.8, 220.2, [0.4, 0.4, 2.4], { rotationY: Math.PI / 2 });
  place('bench', 'log_bench', 562.5, 228.9, [0.72, 0.28, 0.52]);
  place('crate-0', 'crate', 553.8, 228.6, [0.42, 0.42, 0.74]);
  place('barrel-0', 'barrel', 555.1, 228.8, [0.34, 0.34, 0.76]);
  place('barrel-1', 'barrel', 571.2, 228.7, [0.34, 0.34, 0.76]);
  place('sign', 'signpost', 546.2, 226.4, [0.25, 0.25, 1.4], {
    standable: false,
    signTitle: 'Meadow Training Grounds',
    signLines: ['Strike the dummies to test your skills.', 'The stage is for sparring. Mind the rails.'],
  });
}
