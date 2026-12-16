import type { MapProp, NpcDef, PropKind, SurfaceType, ZoneInfo } from './types';
import { BRINE_SHOP, ORRERY_SHOP } from '../data/frontierGear';
import { worldBounds } from './worldLayout';
import { SALTWATCH } from './saltwatch';

const brineglassTown = worldBounds({ minX: 111, maxX: 144, minZ: 32, maxZ: 59 });

export function inBrineglassTown(x: number, z: number, margin = 0): boolean {
  return [brineglassTown, SALTWATCH].some(r =>
    x >= r.minX - margin && x <= r.maxX + margin && z >= r.minZ - margin && z <= r.maxZ + margin);
}

const brineglass: ZoneInfo = {
  id: 'brineglass-reach', name: 'Brineglass Reach', region: 'Region 4 · The Outer Isles',
  subtitle: 'Lv.40–50 · Salt terraces and the Pearl Regent', levelRange: 'Lv.40–50', bgmTheme: 'snow',
};
const orrery: ZoneInfo = {
  id: 'dusk-orrery', name: 'Dusk Orrery', region: 'Region 4 · The Outer Isles',
  subtitle: 'Lv.50–60 · Star galleries and the Last Astronomer', levelRange: 'Lv.50–60', bgmTheme: 'volcano',
};

export function frontierZoneAt(x: number, z: number): ZoneInfo | undefined {
  if (z >= 109) return;
  if (x < 158) return brineglass;
  if (x >= 352) return orrery;
}

export const frontierTravel = [
  { id: brineglass.id, name: 'Brineglass Reach (Lv.40–50)', region: 'Region 4', minLevel: 40, x: 136.5, y: 7.65, z: 46.5 },
  { id: orrery.id, name: 'Dusk Orrery (Lv.50–60)', region: 'Region 4', minLevel: 50, x: 372.5, y: 7.65, z: 45.5 },
];

export const frontierNpcs: NpcDef[] = [
  {
    id: 'npc_tidekeeper', name: 'Tidekeeper Mara', title: 'Pearl Diver', role: 'scout', facing: 'left',
    x: 133.5, z: 48.5, baseY: 7.65, shirtColor: '#246966', accentColor: '#ffa598', shopItemIds: BRINE_SHOP,
    greeting: 'The sea left these terraces in the sky. Cross the salt pans westward to the Regent’s shell court.',
    lines: [
      'Bright vents erupt underfoot. The Regent sends low waves across the court. Jump a wave, or stand inside its hollow center.',
      'Sometimes I stare out over the clouds and wonder... where do we get our powers from? Some say there is a Master Sigma out there, though I have not seen Him myself.',
    ],
  },
  {
    id: 'npc_brine_cat', name: 'Mochi the Salt Cat', title: 'Outpost Mascot', role: 'cat', facing: 'front',
    x: 129.0, z: 43.0, baseY: 7.65, shirtColor: '#f3d9b1', accentColor: '#ff922b',
    greeting: 'Meow~ purrrr... *bats playfully at a glowing sea-salt crystal*',
    lines: ['Mrow! *curls up beside the warm apothecary lantern.*'],
  },
  {
    id: 'npc_clockwarden', name: 'Clockwarden Ivo', title: 'Keeper of Ephemerides', role: 'mentor', facing: 'right',
    x: 374.5, z: 47.5, baseY: 7.65, shirtColor: '#443765', accentColor: '#e6b761', shopItemIds: ORRERY_SHOP,
    greeting: 'The star-inlay bridges lead east to the last working sky clock. Its astronomer still keeps the midnight watch.',
    lines: [
      'Cross the illuminated observatory bridges between the glowing star tiles. Watch the gaps between the Astronomer’s clock hands.',
      'Every Trace of Sigma points to a single First Cause — the old star charts call Him Alpha and Omega. Rumor says He walked near Vermilion Kilns not long ago.',
    ],
  },
  {
    id: 'npc_orrery_dog', name: 'Astro', title: 'Observatory Hound', role: 'dog', facing: 'left',
    x: 382.0, z: 41.0, baseY: 7.65, shirtColor: '#b07d4f', accentColor: '#ffe066',
    greeting: 'Bark! Bark!',
    lines: ['*Wags tail happily beneath the spinning brass telescope.*'],
  },
];

type Paint = (x: number, z: number, surface: SurfaceType, height: number) => void;

export function buildFrontierTerrain(paint: Paint): void {
  const shelf = (cx: number, cz: number, rx: number, rz: number, surface: SurfaceType, height: number, seed = 1) => {
    for (let z = Math.floor(cz - rz - 3); z <= cz + rz + 3; z++) {
      for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
        const a = Math.atan2((z - cz) / rz, (x - cx) / rx);
        const rim = 1 + Math.sin(a * 3 + seed) * 0.09 + Math.cos(a * 5 - seed * 1.4) * 0.05;
        if (((x - cx) / (rx * rim)) ** 2 + ((z - cz) / (rz * rim)) ** 2 <= 1) {
          paint(x, z, surface, height);
        }
      }
    }
  };
  const path = (x0: number, z0: number, x1: number, z1: number, surface: SurfaceType, height: number) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) paint(x, z, surface, height);
  };
  const orreryBridgeH = (x0: number, x1: number, zMid: number, height: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let dz = -2; dz <= 2; dz++) {
        const surf: SurfaceType =
          dz === 0
            ? (x % 2 === 0 ? 'star_inlay' : 'cobble_mosaic')
            : Math.abs(dz) === 2
              ? 'dusk_slate'
              : (x + dz) % 3 === 0 ? 'broken_plaza' : 'dusk_slate';
        paint(x, zMid + dz, surf, height);
      }
    }
  };
  const orreryBridgeV = (xMid: number, z0: number, z1: number, height: number) => {
    for (let z = z0; z <= z1; z++) {
      for (let dx = -2; dx <= 2; dx++) {
        const surf: SurfaceType =
          dx === 0
            ? (z % 2 === 0 ? 'star_inlay' : 'cobble_mosaic')
            : Math.abs(dx) === 2
              ? 'dusk_slate'
              : (z + dx) % 3 === 0 ? 'broken_plaza' : 'dusk_slate';
        paint(xMid + dx, z, surf, height);
      }
    }
  };

  const brineglassBridgeH = (x0: number, x1: number, zMid: number, baseH: number, archRise: number) => {
    const span = Math.max(1, x1 - x0);
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / span;
      const h = Math.round((baseH + archRise * Math.sin(t * Math.PI)) * 100) / 100;
      const flare = x <= x0 + 3 || x >= x1 - 7 ? 3 : 2;
      for (let dz = -flare; dz <= flare; dz++) {
        const adz = Math.abs(dz);
        const surf: SurfaceType =
          adz === flare
            ? (x % 3 === 0 ? 'cloud_step' : 'stone_ledge')
            : adz === 0
              ? (x % 2 === 0 ? 'star_inlay' : 'cobble_mosaic')
              : adz === 1
                ? ((x + dz) % 3 === 0 ? 'cobble_mosaic' : 'saltstone')
                : 'cloud_stone';
        paint(x, zMid + dz, surf, h);
      }
    }
  };
  shelf(116, 46, 30, 26, 'saltstone', 7.65, 1.2);
  shelf(72, 32, 24, 20, 'saltstone', 7.85, 2.4);
  shelf(74, 72, 24, 18, 'saltstone', 7.85, 3.7);
  shelf(34, 52, 22, 22, 'saltstone', 8.05, 4.9);
  shelf(126, 45, 12, 10, 'cobble_mosaic', 7.65, 0.5);
  shelf(72, 32, 8, 7, 'cloud_stone', 7.85, 1.1);
  shelf(74, 72, 8, 7, 'cloud_stone', 7.85, 1.9);
  brineglassBridgeH(140, 173, 46, 7.65, 0.36);
  brineglassBridgeH(54, 92, 32, 7.85, 0.22);
  brineglassBridgeH(48, 94, 68, 7.85, 0.22);
  path(50, 33, 56, 68, 'saltstone', 7.85);
  shelf(34, 52, 16, 16, 'saltstone', 8.25, 5.2);
  for (const [x, z] of [[104, 36], [108, 56], [76, 26], [68, 70]]) {
    shelf(x, z, 2.6, 2.0, 'brine_vent', z === 36 || z === 56 ? 7.65 : 7.85, 0.3);
  }

  shelf(382, 44, 22, 20, 'dusk_slate', 7.65, 2.1);
  shelf(416, 32, 24, 20, 'dusk_slate', 7.85, 3.4);
  shelf(422, 74, 22, 16, 'dusk_slate', 7.85, 4.6);
  shelf(468, 48, 26, 24, 'dusk_slate', 8.05, 5.8);
  shelf(380, 44, 11, 10, 'broken_plaza', 7.65, 0.8);
  shelf(416, 32, 8, 8, 'cobble_mosaic', 7.85, 1.5);
  shelf(422, 74, 7, 6, 'cobble_mosaic', 7.85, 2.3);
  orreryBridgeH(343, 347, 45, 7.9);
  orreryBridgeH(348, 366, 45, 7.65);
  orreryBridgeH(398, 446, 45, 7.85);
  orreryBridgeV(417, 48, 66, 7.85);
  orreryBridgeH(434, 457, 70, 7.85);
  orreryBridgeV(455, 58, 70, 8.05);
  shelf(468, 48, 18, 18, 'dusk_slate', 8.25, 6.1);
  for (const [x, z] of [[384, 34], [412, 28], [424, 40], [420, 74]]) {
    shelf(x, z, 2.2, 2.2, 'star_inlay', x === 384 ? 7.65 : 7.85, 0.2);
  }
}

type PlaceProp = (kind: PropKind, x: number, z: number, options: Omit<MapProp, 'id' | 'kind' | 'x' | 'z' | 'baseY'>) => void;

export function furnishFrontiers(place: PlaceProp): void {
  const post = (kind: PropKind, x: number, z: number, height: number, width = 0.35, standable = false) =>
    place(kind, x, z, { height, halfWidth: width, halfDepth: width, solid: true, standable });

  for (const [x, z] of [
    [140, 42.5], [140, 49.5], [146, 43.8], [146, 48.2], [156, 43.8], [156, 48.2], [166, 42.8], [166, 49.2],
    [172, 42.5], [172, 49.5], [92, 29.5], [92, 34.5], [52, 64.5], [52, 71.5],
  ]) post('crystal_lamp', x, z, 2.0, 0.24);
  for (const px of [149, 153, 160, 163]) {
    post('pillar', px, 43.8, 1.95, 0.34, true);
    post('pillar', px, 48.2, 1.95, 0.34, true);
  }
  for (const bx of [151, 161.5]) {
    post('banner_pole', bx, 43.8, 3.1, 0.24);
    post('banner_pole', bx, 48.2, 3.1, 0.24);
  }
  place('coral_arch', 143.5, 46, { halfWidth: 0.45, halfDepth: 2.2, height: 3.4, rotationY: Math.PI / 2, solid: false, standable: false });
  place('coral_arch', 156.5, 46, { halfWidth: 0.45, halfDepth: 2.2, height: 3.4, rotationY: Math.PI / 2, solid: false, standable: false });
  place('town_arch', 169.5, 46, { halfWidth: 0.45, halfDepth: 0.45, height: 3.2, rotationY: Math.PI / 2, solid: false, standable: false });
  place('coral_arch', 74, 32, { halfWidth: 2.2, halfDepth: 0.45, height: 3.4, solid: false, standable: false });
  place('healing_shrine', 131.0, 38.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, solid: true, standable: false });
  place('food_stand', 119.0, 49.0, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, solid: true, standable: true });
  place('treasure_chest', 68.0, 22.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Tidecaller Chest', chestGold: 950, chestItemId: 'golden_elixir' });
  place('treasure_chest', 76.0, 78.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Brineglass Relic Chest', chestGold: 1200, chestItemId: 'sigma_trace' });
  place('bounce_shroom', 96.0, 52.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, solid: false, standable: false });
  post('signpost', 135, 42, 1.3);
  post('crate', 129, 51, 0.85, 0.42, true);
  post('barrel', 129, 52.5, 0.8, 0.34, true);
  place('town_apothecary', 126.0, 36.0, { halfWidth: 2.0, halfDepth: 1.55, height: 3.4, rotationY: 0, solid: true, standable: false });
  place('town_smithy', 126.0, 54.0, { halfWidth: 2.0, halfDepth: 1.55, height: 3.2, rotationY: 0, solid: true, standable: false });
  place('town_library', 115.0, 42.0, { halfWidth: 2.35, halfDepth: 1.75, height: 4.8, rotationY: Math.PI / 2, solid: true, standable: false });
  place('house', 116.0, 54.5, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: Math.PI / 2, solid: true, standable: false });
  place('broken_fountain', 124.0, 45.0, { halfWidth: 0.95, halfDepth: 0.95, height: 1.25, solid: true, standable: true });
  place('ruined_hut', 74.0, 36.0, { halfWidth: 1.45, halfDepth: 1.2, height: 2.0, solid: true, standable: true });
  for (const [x, z] of [[116, 26], [116, 62], [96, 24], [90, 58], [68, 18], [64, 80], [52, 74], [20, 36], [20, 66]]) {
    post('rock_spire', x, z, 1.9, 0.7, true);
  }
  for (const [x, z] of [[34, 34], [18, 52], [34, 70], [72, 26], [74, 76]]) post('broken_pillar', x, z, 1.6, 0.38, true);

  post('signpost', 370, 41, 1.3);
  place('healing_shrine', 375.0, 40.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, solid: true, standable: false });
  place('star_telescope', 392.0, 48.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.8, solid: true, standable: false });
  place('star_telescope', 422.0, 74.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.8, solid: true, standable: false });
  place('star_telescope', 416.0, 22.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.8, solid: true, standable: false });
  place('statue', 380.0, 44.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, solid: true, standable: true });
  place('treasure_chest', 428.0, 20.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Astronomer Stash', chestGold: 1400, chestItemId: 'power_elixir' });
  place('treasure_chest', 414.0, 82.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, solid: true, standable: true, chestTitle: 'Starlight Vault', chestGold: 1650, chestItemId: 'sigma_trace' });
  place('bounce_shroom', 404.0, 52.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, solid: false, standable: false });

  for (const [lx, lz] of [
    [352, 43.2], [352, 47.8], [362, 43.2], [362, 47.8],
    [406, 43.2], [406, 47.8], [426, 43.2], [426, 47.8], [442, 43.2], [442, 47.8],
    [415.2, 54], [418.8, 54], [415.2, 62], [418.8, 62],
    [437, 68.2], [437, 72.2], [445, 68.2], [445, 72.2], [453, 68.2], [453, 72.2],
  ]) {
    post('crystal_lamp', lx, lz, 2.0, 0.22);
  }
  place('town_arch', 445, 70.2, { halfWidth: 0.45, halfDepth: 0.45, height: 3.0, rotationY: Math.PI / 2, solid: false, standable: false });
  place('town_arch', 357, 45.5, { halfWidth: 0.45, halfDepth: 0.45, height: 3.0, rotationY: Math.PI / 2, solid: false, standable: false });

  place('town_apothecary', 378.0, 34.0, { halfWidth: 2.0, halfDepth: 1.55, height: 3.4, rotationY: 0, solid: true, standable: false });
  place('town_smithy', 384.0, 54.0, { halfWidth: 2.0, halfDepth: 1.55, height: 3.2, rotationY: 0, solid: true, standable: false });
  place('town_library', 368.0, 33.0, { halfWidth: 2.35, halfDepth: 1.75, height: 4.8, rotationY: Math.PI / 2, solid: true, standable: false });
  place('house', 392.0, 36.0, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: -Math.PI / 2, solid: true, standable: false });
  place('ruined_castle', 420.0, 64.0, { halfWidth: 3.1, halfDepth: 2.5, height: 4.4, solid: true, standable: false });
  post('town_tower', 376, 54, 4.2, 1.1);
  for (const [x, z] of [[402, 28], [408, 18], [420, 16], [434, 24], [406, 72], [430, 80], [450, 34], [486, 52]]) {
    post('pillar', x, z, 2.0, 0.42, true);
  }
  for (let index = 0; index < 12; index++) {
    const angle = (index * Math.PI) / 6;
    post(index % 3 === 0 ? 'brazier' : 'broken_pillar', 468 + Math.cos(angle) * 20, 48 + Math.sin(angle) * 20, index % 3 === 0 ? 1.4 : 1.3, 0.38, true);
  }
}
