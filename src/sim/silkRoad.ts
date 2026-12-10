import type { GameMap, MapProp, MapTile, MobKind, PropKind, SurfaceType, ZoneInfo } from './types';

interface District extends ZoneInfo {
  level: number;
  x: number;
  ground: SurfaceType;
  fauna: MobKind;
}
export const districts: District[] = [
  { id: 'reed-ferry', name: 'Reed Lantern Ferry', level: 16, x: 56, ground: 'reed_silt', fauna: 'reed_heron', subtitle: 'Lv.16–20 · Tidal landings', bgmTheme: 'town', region: 'Southern Silk Road' },
  { id: 'kingfisher-grove', name: 'Kingfisher Grove', level: 20, x: 152, ground: 'bamboo_loam', fauna: 'bamboo_marten', subtitle: 'Lv.20–25 · Bamboo forest', bgmTheme: 'wilds', region: 'Southern Silk Road' },
  { id: 'cloudstep-tea', name: 'Cloudstep Tea Terraces', level: 25, x: 254, ground: 'tea_earth', fauna: 'tea_hare', subtitle: 'Lv.25–30 · Terraced gardens', bgmTheme: 'meadow', region: 'Southern Silk Road' },
  { id: 'vermilion-kilns', name: 'Vermilion Kilns', level: 30, x: 352, ground: 'kiln_clay', fauna: 'cinder_gecko', subtitle: 'Lv.30–35 · Kilnmaster Su', bgmTheme: 'volcano', region: 'Southern Silk Road' },
  { id: 'nine-bells', name: 'Nine Bells Monastery', level: 35, x: 448, ground: 'temple_slate', fauna: 'bell_crane', subtitle: 'Lv.35–40 · Keeper of Nine Bells', bgmTheme: 'snow', region: 'Southern Silk Road' },
];

export const roadZ = (x: number) => 330 + 6 * Math.sin(x / 30) + 2.5 * Math.cos(x / 12);
export const roadEdge = (x: number) => 284 + 4 * Math.sin(x / 18);
export function districtAt(x: number, z: number): District {
  const offset = x + 6 * Math.sin(z / 10) + 2 * Math.cos(z / 4);
  const band = offset<91 ? 0 : offset<209 ? 1 : offset<304 ? 2 : offset<404 ? 3 : 4;
  return districts[band];
}

function grain(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function shapeLandscape(tiles: MapTile[]): void {
  for (const t of tiles) {
    if (!t.walkable) continue;
    const { tx: x, tz: z } = t;
    const jitter = grain(x, z);
    const contour = Math.sin(z / 6) * 2.8 + Math.sin(z / 16) * 3.8;

    // Southern Silk Road band (z: 284..379)
    if (z >= roadEdge(x) - 6 && z < 380) {
      const mix = Math.min(1, Math.max(0, (z - roadEdge(x) + 6) / 12));
      if (jitter >= mix) continue;
      // Small coherent patches of the next biome keep the painted transition continuous.
      const patch = Math.sin(x/8+z/7)*4 + Math.sin(x/2.7-z/4.5)*2.5;
      const district = districtAt(x + patch + (jitter - 0.5) * 6, z);
      const trail = Math.abs(z - roadZ(x));
      // North-South Avenue from Training Meadow spawn (x=215) into Silk Road + Grand Gate Avenue (x=254) south to Xenon Rift Gate!
      const spawnLink = Math.abs(x - 215) < 2.2 && z < roadZ(x);
      const gateAvenue = Math.abs(x - 254) <= 4 && z >= roadZ(x) - 2 && z < 378;
      if (gateAvenue) {
        const edge = Math.abs(x - 254) >= 3;
        t.surface = edge ? 'stone_ruin' : (x + z) % 3 === 0 ? 'cobble_mosaic' : 'cobble';
      } else {
        t.surface = trail < 2.0 + jitter || spawnLink ? 'dirt' : district.ground;
      }

      // Decorated cohesive courtyards in every Silk Road district (SE Meadow Ruins quality!)
      const groveDist = Math.hypot(x + 0.5 - 152, z + 0.5 - 350);
      if (district.id === 'kingfisher-grove' && groveDist < 10) {
        const band = Math.floor(groveDist);
        if (band === 3 || band === 8) t.surface = 'stone_ruin';
        else if (band < 3) t.surface = (x + z) % 2 === 0 ? 'cobble_mosaic' : 'cobble';
        else if (band === 6) t.surface = 'grass_flower';
      }

      const courtRadius = Math.hypot(x + 0.5 - 454, z + 0.5 - 352);
      if (district.id === 'nine-bells' && courtRadius < 12) {
        const band = Math.floor(courtRadius);
        if (band === 2 || band === 8) t.surface = 'cobble_mosaic';
        else if (band === 6 || band === 10 || ((x === 453 || z === 351) && band > 2)) t.surface = 'stone_ruin';
      }

      if (district.id === 'vermilion-kilns') {
        const dx = Math.abs(x + 0.5 - 358);
        const dz = Math.abs(z + 0.5 - 354);
        if (dx < 12 && dz < 10) {
          if ((dx > 9 && dz > 2) || dz > 8) t.surface = 'stone_ruin';
          else if (dx < 1.1 || Math.abs(dx - 6) < 0.85) t.surface = 'volcanic_ash';
          else if (dx < 4 && dz < 4 && (x + z) % 2 === 0) t.surface = 'cobble_mosaic';
        }
      }

      // Gentle Cloudstep Tea Terraces (keep flat along the Grand Gate Avenue for crisp alignment!)
      if (z > 294 && !gateAvenue) {
        t.height = district.id === 'cloudstep-tea' && trail > 5 ? Math.min(3, Math.floor((trail - 5) / 6)) * 0.22 : 0;
      } else if (gateAvenue) {
        t.height = 0.14;
      }

      // Swimmable Jade River in Reed Lantern Ferry!
      if (district.id === 'reed-ferry' && Math.abs(z - 352 - 3.0 * Math.sin(x / 12)) < 2.8) {
        t.surface = x % 38 < 5 ? 'wood_bridge' : 'river_jade';
        t.walkable = t.surface === 'wood_bridge';
        t.height = 0;
      }
      continue;
    }

    // Sky archipelago organic blending (z < 110)
    if (z < 110 && t.height > 7.5 && ['cloud_stone', 'cloud_turf', 'broken_plaza', 'saltstone', 'dusk_slate'].includes(t.surface)) {
      const rim = contour + (jitter - 0.5) * 8;
      if (x < 164 && x > 134 && x < 148 + rim) t.surface = jitter < 0.75 ? 'saltstone' : 'cloud_stone';
      else if (Math.abs(x - 280) < 9 && x < 282 + rim) t.surface = jitter < 0.6 ? 'broken_plaza' : 'cloud_turf';
      else if (x > 344 && x < 376 && x > 356 + rim) t.surface = jitter < 0.68 ? 'dusk_slate' : 'cloud_stone';
    }

    if (z < 110 || z >= 380 || t.height > 0.6 || ['wood_bridge', 'dirt', 'cloud_step', 'stone_ledge'].includes(t.surface)) continue;

    // Natural feathered biome borders across Band 2 & Band 3 (ZERO straight cutoff lines!)
    if (z >= 112 && z < 206 && x >= 138 && x <= 170) {
      // Gradual organic transition between Glacier Ridge snow & Havenbrook Town plaza!
      const glacierEdge = 152 + Math.sin(z * 0.09) * 5.5 + Math.cos(z * 0.21) * 3.0 + (jitter - 0.5) * 6;
      if (x < glacierEdge - 3) {
        t.surface = jitter > 0.72 ? 'snow_hill' : 'snow';
      } else if (x < glacierEdge + 4) {
        t.surface = jitter < 0.35 ? 'snow' : jitter < 0.7 ? 'grass' : 'cobble';
      }
    } else if (z >= 198 && z <= 218 && x >= 12 && x <= 172) {
      // Gradual organic transition between Glacier Ridge and Frostpeak Mountains!
      const ridgeWave = 207 + Math.sin(x * 0.08) * 4.5 + Math.cos(x * 0.19) * 2.5 + (jitter - 0.5) * 5;
      if (t.height < 0.2) {
        t.surface = z < ridgeWave ? (jitter > 0.65 ? 'snow_hill' : 'snow') : (jitter > 0.6 ? 'mountain_rock' : 'snow');
      }
    } else if (Math.abs(x - 168) < 14 && z >= 206 && Math.abs(x - 168 - contour) < 8 + 3 * jitter) {
      t.surface = x - 168 < contour + 5 * (jitter - 0.5) ? 'snow' : (jitter > 0.6 ? 'grass_flower' : 'grass');
    } else if (z < 206 && x > 274 && x < 306 && Math.abs(x - 288 - contour) < 9) {
      t.surface = x < 288 + contour + (jitter - 0.5) * 9 ? 'cobble' : 'volcanic_ash';
    } else if (z > 196 && z < 216 && x > 148 && x < 496) {
      const border = 206 + 3.5 * Math.sin(x / 10) + 2 * Math.cos(x / 20) + (jitter - 0.5) * 6;
      t.surface = z < border ? (x < 288 ? 'town_plaza' : 'volcanic_ash') : (jitter > 0.8 ? 'grass_flower' : 'grass');
    } else if (z < 204 && Math.abs(x - 406 - contour) < 10 && ['obsidian', 'volcanic_ash'].includes(t.surface)) {
      t.surface = jitter + 0.035 * (x - 406 - contour) > 0.48 ? 'obsidian' : 'volcanic_ash';
    } else if (z > 214 && x > 366 && x < 404 && (t.surface === 'grass' || t.surface === 'grass_flower')) {
      if (x > 384 + contour + (jitter - 0.5) * 12) t.surface = jitter < 0.65 ? 'bamboo_loam' : 'grass';
    } else if (z > 116 && z < 200 && x > 154 && x < 282 && t.surface === 'town_plaza') {
      const verge = Math.min(x - 154, 282 - x, z - 116, 200 - z);
      if (verge < 6 + 2.5 * Math.sin(x / 7) + jitter * 2) t.surface = jitter > 0.35 ? 'grass' : 'cobble';
    }
  }
}

type Place = (kind: PropKind, x: number, z: number, options: Omit<MapProp, 'id' | 'kind' | 'x' | 'z' | 'baseY'>) => void;
export function furnishRoad(place: Place): void {
  const add = (kind: PropKind, x: number, z: number, w: number, d: number, h: number, solid = true, rot = 0) =>
    place(kind, x, z, { halfWidth: w, halfDepth: d, height: h, rotationY: rot, standable: false, solid });

  // Overhead festival lantern spans along Havenbrook & Silk Road avenues
  for (const [x, z] of [[184, 154], [218.5, 138], [215, 186], [215, 256], [215, 294], [56, 316], [254, 344], [352, 336]]) {
    add('lantern_span', x, z, 2.6, 0.2, 3.1, false);
  }
  for (const [x, z] of [[190, 142], [182, 152], [198, 134], [224, 136], [212, 174], [234, 154], [210, 240], [220, 252], [256, 304], [442, 304]]) {
    add('plum_tree', x, z, 0.24, 0.24, 3.2);
  }
  for (const region of districts) {
    const x = region.x;
    const z = roadZ(x);
    add('lantern', x - 3.5, z - 2.8, 0.22, 0.22, 1.7, false);
    add('signpost', x + 3.5, z - 2.8, 0.25, 0.25, 1.3, false);
  }

  // Reed Lantern Ferry riverfront boats, reeds & lotus pads (spaced cleanly for high FPS!)
  for (let x = 22; x < 98; x += 13) {
    add('reed_boat', x, 352 + 3 * Math.sin(x / 12), 1, 0.55, 0.8, false);
    add('reeds', x + 4, 348 + 3 * Math.sin(x / 12), 0.55, 0.45, 1, false);
  }
  for (let x = 20; x < 102; x += 5.2) {
    const bank = 352 + 3 * Math.sin(x / 12);
    if (Math.floor(x) % 38 > 6) add('river_lotus', x, bank + 1.4 * Math.sin(x * 0.7), 0.45, 0.4, 0.15, false);
    if (grain(x, bank) > 0.4) add('reeds', x, bank + 3.5, 0.45, 0.4, 0.9, false);
  }
  for (const [x, z] of [[48, 344], [58, 344], [66, 342]]) add('lantern', x, z, 0.15, 0.15, 1.55, false);
  add('stall', 47, 342, 1.25, 0.8, 2);
  add('reed_boat', 48, 349, 1.1, 0.5, 0.9, false);

  // Expanded Reed Lantern Ferry Town buildings + Food Stand, Flower Cart, Pier, Torii Gate & Chests!
  add('town_inn', 46.0, 312.0, 2.3, 1.7, 3.8, true, 0);
  add('town_apothecary', 62.0, 311.5, 2.0, 1.55, 3.4, true, 0);
  add('town_smithy', 34.0, 312.5, 2.0, 1.55, 3.2, true, 0);
  add('town_library', 72.0, 314.0, 2.35, 1.75, 4.8, true, -Math.PI / 2);
  add('house', 24.0, 316.0, 1.65, 1.32, 2.8, true, Math.PI / 2);
  add('house', 80.0, 318.0, 1.65, 1.32, 2.8, true, -Math.PI / 2);
  add('stall', 54.0, 316.0, 1.5, 1.1, 2, true, 0);
  place('food_stand', 56.0, 323.0, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, solid: true, standable: true });
  place('flower_cart', 42.0, 322.0, { halfWidth: 0.9, halfDepth: 0.65, height: 1.4, solid: true, standable: true });
  place('fishing_pier', 58.0, 347.5, { halfWidth: 1.6, halfDepth: 1.1, height: 0.35, solid: false, standable: true });
  place('healing_shrine', 49.0, 325.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, solid: true, standable: false });
  place('torii_gate', 100.0, roadZ(100), { halfWidth: 0.45, halfDepth: 2.4, height: 3.8, rotationY: Math.PI / 2, solid: false, standable: false });
  place('torii_gate', 206.0, roadZ(206), { halfWidth: 0.45, halfDepth: 2.4, height: 3.8, rotationY: Math.PI / 2, solid: false, standable: false });
  place('torii_gate', 304.0, roadZ(304), { halfWidth: 0.45, halfDepth: 2.4, height: 3.8, rotationY: Math.PI / 2, solid: false, standable: false });
  place('torii_gate', 402.0, roadZ(402), { halfWidth: 0.45, halfDepth: 2.4, height: 3.8, rotationY: Math.PI / 2, solid: false, standable: false });
  // Silk Road Interactive Campfires, Bounce Shrooms, Statues & Hidden Treasure Chests!
  place('campfire', 142.0, 338.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, solid: false, standable: false });
  place('campfire', 344.0, 336.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, solid: false, standable: false });
  place('bounce_shroom', 164.0, 342.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, solid: false, standable: false });
  place('bounce_shroom', 238.0, 348.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, solid: false, standable: false });
  place('healing_shrine', 254.0, 342.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, solid: true, standable: false });
  place('statue', 447.0, 318.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, solid: true, standable: true });
  place('treasure_chest', 28.0, 366.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Riverbank Smuggler Chest', chestGold: 480, chestItemId: 'hp_pot_l' });
  place('treasure_chest', 152.0, 362.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Kingfisher Bamboo Chest', chestGold: 620, chestItemId: 'living_water_phial' });
  place('treasure_chest', 280.0, 314.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Tea Terrace Chest', chestGold: 740, chestItemId: 'golden_elixir' });
  place('treasure_chest', 376.0, 312.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Kiln Ember Cache', chestGold: 920, chestItemId: 'weapon_scroll_70' });
  place('treasure_chest', 474.0, 322.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Monastery Bell Chest', chestGold: 1150, chestItemId: 'sigma_trace' });

  // Cohesive decorated shrine courtyard in Kingfisher Grove (x=152, z=350)
  add('broken_fountain', 152, 350, 0.95, 0.95, 1.25, true, 0);
  for (const [px, pz] of [[146, 345], [158, 345], [146, 355], [158, 355]]) add('broken_pillar', px, pz, 0.36, 0.36, 1.65);
  for (const [lx, lz] of [[149, 344], [155, 344]]) add('lantern', lx, lz, 0.22, 0.22, 1.75, false);

  // Ruined huts & castles along the expanded Silk Road stretches
  add('ruined_hut', 124, 306, 1.45, 1.2, 2.0);
  add('ruined_castle', 178, 354, 3.1, 2.5, 4.4);
  add('ruined_hut', 284, 352, 1.45, 1.2, 2.0);
  add('ruined_castle', 384, 308, 3.1, 2.5, 4.4);

  // Kingfisher Grove Bamboo Forest (clean spacing for high FPS & readability!)
  for (let x = 104; x < 204; x += 6.2) {
    for (let z = 296; z < 370; z += 6.8) {
      const j = grain(x, z);
      if (Math.abs(z - roadZ(x)) > 5 && Math.hypot(x - 152, z - 350) > 11 && j > 0.35) {
        add('bamboo', x + j * 2.2, z - j * 1.4, 0.28, 0.28, 2.6 + j * 1.7);
      }
    }
  }

  // Cloudstep Tea Terraces (crisp scenic rows flanking the Xenon Rift Gate avenue!)
  for (let z = 296; z < 370; z += 6.4) {
    for (let x = 212; x < 298; x += 5.4) {
      const row = z + 1.8 * Math.sin(x / 14);
      if (Math.abs(x - 254) <= 7) continue; // Keep Grand Xenon Gate Avenue clear!
      if (Math.abs(row - roadZ(x)) > 5.5 && x % 19 > 3) {
        add('tea_bush', x, row, 0.8, 0.45, 0.8, false);
      }
    }
  }
  add('house', 238, 306, 1.65, 1.32, 2.8, true, 0);
  add('house', 270, 308, 1.65, 1.32, 2.8, true, -Math.PI / 2);
  // Decorative lanterns & pillars framing the Grand Xenon Rift Gate Avenue (x=254, z=346..375)
  for (let gz = 348; gz <= 372; gz += 8) {
    add('pillar', 248.5, gz, 0.36, 0.36, 2.1);
    add('pillar', 259.5, gz, 0.36, 0.36, 2.1);
    add('lantern', 249.5, gz + 3.5, 0.22, 0.22, 1.75, false);
    add('lantern', 258.5, gz + 3.5, 0.22, 0.22, 1.75, false);
  }
  add('town_arch', 254, 346, 2.0, 0.3, 3.4, false, 0);

  // Vermilion Kilns craft quarter & Kilnmaster Courtyard
  for (const [x, z] of [[318, 306], [336, 304], [374, 344], [386, 348], [332, 362]]) {
    add('kiln', x, z, 1.45, 1.4, 2.8);
    add('crate', x + 2.2, z + 1, 0.45, 0.4, 0.8);
    add('pottery_rack', x - 2.6, z + 1.2, 1.2, 0.5, 1.48);
    add('barrel', x - 0.6, z + 2.6, 0.38, 0.38, 0.84);
    add('brazier', x + 1.8, z - 1.4, 0.34, 0.34, 1.1);
  }
  for (const [dx, dz] of [[-10, -8], [10, -8], [-10, 8], [10, 8]]) {
    add('kiln', 358 + dx, 354 + dz, 1.3, 1.2, 2.7);
  }

  // Nine Bells Monastery
  for (let x = 408; x < 484; x += 10) {
    add('bell_post', x, roadZ(x) - 3.5, 0.45, 0.45, 2.7);
    add('tree_pine', x + 1.5, roadZ(x) + 7, 0.65, 0.65, 3.5);
  }
  for (const [dx, dz] of [[-10, -8], [10, -8], [-10, 8], [10, 8]]) {
    add('bell_post', 454 + dx, 352 + dz, 0.55, 0.45, 2.7);
  }
  for (const [x, z] of [[442, 302], [452, 302], [442, 314], [452, 314]]) add('bell_post', x, z, 0.45, 0.45, 2.7);
  add('town_hall', 447, 306, 3.3, 2.1, 5.1, true, 0);
  add('town_arch', 404, roadZ(404), 2.0, 0.3, 3.4, false, Math.PI / 2);
}

export function roadWaystones(map: Pick<GameMap, 'tiles' | 'width'>) {
  return districts.map((d) => {
    const x = d.x + 0.5;
    const z = Math.floor(roadZ(x)) + 0.5;
    return {
      id: d.id,
      name: d.name + ' (Lv.' + d.level + '–' + (d.level + 4) + ')',
      region: d.region,
      minLevel: d.level,
      x,
      z,
      y: map.tiles[Math.floor(z) * map.width + Math.floor(x)]?.height ?? 0,
    };
  });
}
