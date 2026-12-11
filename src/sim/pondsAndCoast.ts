// Water, the Silk Road's landscape, the Xenon continent and the coastline cut around it all.
import { isInsidePond, organicOvalRadiusScale } from './mapCollision';
import { shapeLandscape } from './silkRoad';
import { TilePainter } from './tilePainter';
import { PondDef } from './types';
import { ALIEN_Z, MAP_DEPTH, MAP_WIDTH, SKY_Z, TMX, TMZ, XENON_GATE_X } from './worldBands';
import { XENON_CRATERS } from './xenonTerrain';

/** Digs the ponds and lava pools. */
export function paintPonds(painter: TilePainter): PondDef[] {
  const { tiles, setRect } = painter;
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
  return ponds;
}

/** Everything south of the highlands, then the natural coastline. */
export function paintRiftAndCoast(painter: TilePainter): void {
  const { tiles, setTile, setRect } = painter;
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
}
