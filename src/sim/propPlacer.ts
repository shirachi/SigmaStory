// Puts props on the map while it is being built: one at a time, scattered over a region, or a whole courtyard.
import { MapProp, MapTile, PropKind } from './types';
import { ALIEN_Z, MAP_DEPTH, MAP_WIDTH, SKY_Z, TMX, TMZ, XENON_GATE_X } from './worldBands';

export type PropPlacer = ReturnType<typeof createPropPlacer>;

export function createPropPlacer(tiles: readonly MapTile[]) {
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

  return { props, addProp, scatterRegion, furnishCourtyard, newPropId: () => propCounter++ };
}
