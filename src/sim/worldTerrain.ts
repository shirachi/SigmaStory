import { buildFrontierTerrain } from './frontierMap';
import { TilePainter } from './tilePainter';
import { SurfaceType } from './types';
import { MAP_WIDTH, OZ, SKY_Z, TMX, TMZ } from './worldBands';

export function paintHighlands(painter: TilePainter): void {
  const { tiles, setTile, setRect, paintDecoratedCourtyard, paintAlpineRidge } = painter;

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

  for (let tz = 192; tz <= 241; tz++) {
    const cx = Math.round(215 + Math.sin(tz * 0.14) * 1.4);
    for (let dx = -1; dx <= 1; dx++) setTile(cx + dx, tz, 'dirt', 0, true);
  }
  setRect(212, 204, 218, 208, 'cobble', 0.08, true);

  for (let tz = 251; tz <= 292; tz++) {
    const cx = Math.round(215 + Math.sin(tz * 0.18) * 1.1);
    for (let dx = -1; dx <= 1; dx++) setTile(cx + dx, tz, 'dirt', 0, true);
  }
  setRect(213, 262, 217, 267, 'wood_bridge', 0.18, true);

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

  setRect(318, 214, 322, 278, 'dirt', 0, true);
  setRect(270, 214, 304, 236, 'grass_hill', 0.52, true);
  setRect(276, 218, 296, 230, 'grass_hill', 1.06, true);
  paintDecoratedCourtyard(338, 226, 16, 12, 0.54, 'stone_ruin', 'stone_ruin', 'grass_flower', 'west');
  paintDecoratedCourtyard(348, 266, 15, 11, 0.52, 'grass_hill', 'stone_ruin', 'grass_flower', 'west');

  setRect(394, 214, 466, 234, 'grass_hill', 0.54, true);
  paintDecoratedCourtyard(430, 224, 15, 10, 0.56, 'stone_ruin', 'stone_ruin', 'grass_hill', 'west');
  paintDecoratedCourtyard(450, 264, 18, 12, 0.56, 'stone_ruin', 'stone_ruin', 'grass_hill', 'west');
  setRect(422, 192, 427, 244, 'dirt', 0, true);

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
  paintDecoratedCourtyard(100, 262, 12, 9, 1.28, 'mountain_rock', 'stone_ruin', 'snow_hill', 'north');
}

export function paintCitadelValley(painter: TilePainter): void {
  const { setTile, setRect, paintDecoratedCourtyard, paintAlpineRidge } = painter;

  setRect(10, SKY_Z + 4, 152, OZ - 1, 'snow', 0, true);
  paintAlpineRidge(22, SKY_Z + 16, 82, SKY_Z + 72, 'snow_hill', 0.68, 5.2);
  paintAlpineRidge(28, SKY_Z + 24, 60, SKY_Z + 54, 'snow', 1.38, 6.1);
  setRect(84, SKY_Z + 42, 86, SKY_Z + 49, 'stone_ledge', 0.34, true);
  setRect(62, SKY_Z + 34, 64, SKY_Z + 40, 'stone_ledge', 1.02, true);
  paintDecoratedCourtyard(112, SKY_Z + 66, 13, 10, 0.28, 'mountain_rock', 'stone_ruin', 'snow_hill', 'north');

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
  setRect(282, SKY_Z + 44, 308, SKY_Z + 50, 'cobble', 0.1, true);

  setRect(288, SKY_Z + 2, 498, OZ - 1, 'volcanic_ash', 0, true);
  setRect(302, SKY_Z + 12, 396, SKY_Z + 84, 'obsidian', 0.32, true);
  setRect(300, SKY_Z + 44, 301, SKY_Z + 50, 'stone_ledge', 0.16, true);
  setRect(318, SKY_Z + 16, 366, SKY_Z + 34, 'obsidian', 0.94, true);
  setRect(316, SKY_Z + 22, 317, SKY_Z + 27, 'stone_ledge', 0.62, true);
  setRect(318, SKY_Z + 62, 366, SKY_Z + 80, 'obsidian', 0.92, true);
  setRect(316, SKY_Z + 68, 317, SKY_Z + 73, 'stone_ledge', 0.62, true);
  paintDecoratedCourtyard(342, SKY_Z + 48, 12, 10, 0.34, 'obsidian', 'stone_ruin', 'volcanic_ash', 'west');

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
}

export function paintSkyIslands(painter: TilePainter): void {
  const { setTile, setRect } = painter;
  setRect(254, SKY_Z + 4, 258, SKY_Z + 8, 'cloud_step', 0.14, true);

  for (let i = 0; i < 8; i++) {
    setRect(254, SKY_Z + 3 - i, 257, SKY_Z + 3 - i, 'cloud_step', Number((0.4 + i * 0.26).toFixed(2)), true);
  }
  setRect(254, 102, 260, 105, 'cloud_stone', 2.48, true);

  for (let i = 0; i < 7; i++) {
    setRect(261 + i, 102, 261 + i, 105, 'cloud_step', Number((2.74 + i * 0.26).toFixed(2)), true);
  }
  setRect(268, 98, 272, 105, 'cloud_stone', 4.56, true);

  for (let i = 0; i < 6; i++) {
    setRect(268, 97 - i, 272, 97 - i, 'cloud_step', Number((4.82 + i * 0.26).toFixed(2)), true);
  }
  setRect(252, 88, 272, 91, 'cloud_stone', 6.38, true);

  for (let i = 0; i < 4; i++) {
    setRect(252, 86 - i * 2, 256, 87 - i * 2, 'cloud_step', Number((6.64 + i * 0.26).toFixed(2)), true);
  }
  setRect(252, 74, 257, 79, 'cloud_step', 7.65, true);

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

  setRect(272, 40, 286, 50, 'broken_plaza', 7.78, true);
  setRect(285, 40, 287, 50, 'cloud_step', 7.92, true);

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
}
