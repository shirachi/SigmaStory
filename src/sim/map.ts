import { dressBuilding } from './architecture';
import { localDialogue } from './regionalDialogue';
import { addXenonEscapes } from './xenonTerrain';
import { buildHotDogKingdom } from './hotDogKingdom';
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
  legacyAuthoredX as authoredX, authoredZ, LEGACY_WORLD_WIDTH as WORLD_WIDTH, WEST_PAD, WORLD_DEPTH, WORLD_WIDTH as PADDED_WORLD_WIDTH, legacyWorldBounds as worldBounds, legacyWorldX as worldX, worldZ,
} from './worldLayout';
import { GameMap, MapProp, MapTile, PropKind } from './types';
import { BUILDING_KINDS, forgetPropCaches, isPositionBlocked, markSpawnSurvey } from './mapCollision';
import { roadWaystones, furnishRoad } from './silkRoad';
import { frontierTravel, furnishFrontiers } from './frontierMap';
import { ALIEN_Z, MAP_DEPTH, MAP_WIDTH, OZ, SKY_Z, TMX, TMZ, XENON_GATE_X, XENON_WALL_Z } from './worldBands';
import { getZoneInfoAt, legacyZoneAt } from './zones';
import { worldNpcs } from './worldNpcs';
import { buildWorldRegions } from './worldRegions';
import { paintPonds, paintRiftAndCoast } from './pondsAndCoast';
import { createTilePainter } from './tilePainter';
import { paintCitadelValley, paintHighlands, paintSkyIslands } from './worldTerrain';

export * from './worldBands';
export { getZoneInfoAt } from './zones';
export {
  BUILDING_KINDS, getPropWorldHalfExtents, getTileAt, getTileIndex, getTrainingDummies, isInsidePond, isPositionBlocked,
  organicOvalRadiusScale, resolveEntityPosition, sampleSupportHeight, spawnSurvey,
} from './mapCollision';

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

  const painter = createTilePainter(tiles);
  paintHighlands(painter);
  paintCitadelValley(painter);
  paintSkyIslands(painter);
  const ponds = paintPonds(painter);
  paintRiftAndCoast(painter);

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
  for (let wx = 18; wx <= MAP_WIDTH - 18; wx += 8) {
    // Leave clean 10-tile central bay at x = 249..259 for the Grand Detailed Xenon Rift Gate!
    if (Math.abs(wx - XENON_GATE_X) < 8) continue;
    addProp('alien_wall', wx, XENON_WALL_Z, {
      halfWidth: 4.0,
      halfDepth: 1.0,
      height: 4.8,
      standable: false,
      solid: true,
    });
  }
  // Grand Detailed Xenon Rift Gate (twin colossal pylons + archway + glowing unlockable laser seal!)
  // Solid pylon-connector wall shoulders sealing tightly to the main border wall on both sides
  addProp('alien_wall', XENON_GATE_X - 6.8, XENON_WALL_Z, { halfWidth: 2.6, halfDepth: 1.15, height: 4.8, standable: false, solid: true });
  addProp('alien_wall', XENON_GATE_X + 6.8, XENON_WALL_Z, { halfWidth: 2.6, halfDepth: 1.15, height: 4.8, standable: false, solid: true });
  addProp('alien_gate', XENON_GATE_X, XENON_WALL_Z, {
    halfWidth: 5.5,
    halfDepth: 1.35,
    height: 7.4,
    standable: false,
    solid: false,
  });
  addProp('alien_gate_seal', XENON_GATE_X, XENON_WALL_Z, {
    halfWidth: 4.4,
    halfDepth: 0.7,
    height: 5.2,
    standable: false,
    solid: true, // Dynamically toggled to false once q_xenon_gate_3 is completed!
  });
  // Perched Alien Laser Guards along the wall + twin elite gate sentinels!
  for (let gx = 24; gx <= MAP_WIDTH - 24; gx += 16) {
    if (Math.abs(gx - XENON_GATE_X) < 10) continue;
    addProp('alien_guard', gx, XENON_WALL_Z, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });
  }
  addProp('alien_guard', XENON_GATE_X - 6.5, XENON_WALL_Z, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });
  addProp('alien_guard', XENON_GATE_X + 6.5, XENON_WALL_Z, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });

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
  const npcs = worldNpcs();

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
  const guardStart=worldX(Math.min(...sides[0].map(p=>p.x)),XENON_WALL_Z);
  const guardEnd=worldX(Math.max(...sides[1].map(p=>p.x)),XENON_WALL_Z);
  const gateLeft=worldX(XENON_GATE_X-6.5,XENON_WALL_Z), gateRight=worldX(XENON_GATE_X+6.5,XENON_WALL_Z);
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

  buildWorldRegions(world, () => propCounter++);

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
  markSpawnSurvey(world);
  buildIceShrine(world, getZoneInfoAt);
  buildCinderTower(world, getZoneInfoAt);
  buildSaltwatch(world, getZoneInfoAt);
  buildTravellerHomes(world);
  // Props moved after any lookups made during the build: drop cached grids.
  forgetPropCaches(world);
  world.houses = catalogHouses(world);
  addTownQuestNpcs(world, getZoneInfoAt, isPositionBlocked);
  addMainQuestNpcs(world, getZoneInfoAt, isPositionBlocked);
  return world;
}
