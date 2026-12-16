export type RegionId =
  | 'citadel_meadow'
  | 'verdant_woods'
  | 'frozen_peaks'
  | 'volcanic_caldera'
  | 'sky_archipelago'
  | 'silk_road'
  | 'brineglass_coast'
  | 'astral_orrery'
  | 'xenon_rift'
  | 'hot_dog_kingdom';

export type WeatherOverlayStyle = 'breeze_motes' | 'leaves' | 'snow' | 'embers' | 'wind_wisps' | 'sea_spray' | 'starlight' | 'rift_spores';

export interface RegionAmbienceConfig {
  id: RegionId;
  label: string;
  zones: readonly string[];
  overlay: WeatherOverlayStyle;
  overlayColor: string;
  overlayOpacity: number;
  overlayStrands: number;
  skyTint: string;
  skyTintStrength: number;
  moteColors: readonly [number, number, number];
  moteVx: readonly [number, number];
  moteVy: readonly [number, number];
  moteVz: readonly [number, number];
  moteSpawnY: readonly [number, number];
  spawnInterval: number;
}

export const REGION_AMBIENCE_CONFIGS: readonly RegionAmbienceConfig[] = [
  {
    id: 'citadel_meadow',
    label: 'Citadel Valley & Meadow',
    zones: ['training-meadow', 'havenbrook-town'],
    overlay: 'breeze_motes',
    overlayColor: '#fff0c2',
    overlayOpacity: 0.34,
    overlayStrands: 28,
    skyTint: '#2d455e',
    skyTintStrength: 0.14,
    moteColors: [0xffb3c6, 0xffe066, 0xffffff],
    moteVx: [0.35, 0.9],
    moteVy: [-0.55, -0.2],
    moteVz: [0.18, 0.58],
    moteSpawnY: [2.4, 4.6],
    spawnInterval: 0.16,
  },
  {
    id: 'verdant_woods',
    label: 'Verdant & Haunted Woods',
    zones: ['east-wilds', 'whispering-woods', 'hollowvale-hamlet'],
    overlay: 'leaves',
    overlayColor: '#b7e489',
    overlayOpacity: 0.42,
    overlayStrands: 36,
    skyTint: '#1f3b34',
    skyTintStrength: 0.2,
    moteColors: [0x95d5b2, 0xd8f5a2, 0xffe066],
    moteVx: [-0.45, 0.55],
    moteVy: [-0.45, 0.22],
    moteVz: [-0.35, 0.45],
    moteSpawnY: [1.0, 3.6],
    spawnInterval: 0.15,
  },
  {
    id: 'frozen_peaks',
    label: 'Frostpeak & Glacier Ridge',
    zones: ['frostpeak-mountains', 'glacier-ridge'],
    overlay: 'snow',
    overlayColor: '#eef8ff',
    overlayOpacity: 0.56,
    overlayStrands: 56,
    skyTint: '#2b4764',
    skyTintStrength: 0.22,
    moteColors: [0xf0f8ff, 0xbce6ff, 0xdff6ff],
    moteVx: [-0.85, -0.3],
    moteVy: [-1.35, -0.75],
    moteVz: [0.2, 0.65],
    moteSpawnY: [3.6, 5.8],
    spawnInterval: 0.13,
  },
  {
    id: 'volcanic_caldera',
    label: 'Obsidian Cinderlands & Caldera',
    zones: ['obsidian-cinderlands', 'ignis-caldera'],
    overlay: 'embers',
    overlayColor: '#ff852b',
    overlayOpacity: 0.52,
    overlayStrands: 46,
    skyTint: '#4a2218',
    skyTintStrength: 0.28,
    moteColors: [0xff6b1a, 0xffd43b, 0xff9e44],
    moteVx: [-0.45, 0.45],
    moteVy: [0.85, 1.75],
    moteVz: [-0.45, 0.45],
    moteSpawnY: [0.2, 1.4],
    spawnInterval: 0.13,
  },
  {
    id: 'sky_archipelago',
    label: 'Floating Sky Archipelago',
    zones: ['aethermoor-ruins', 'storm-sanctuary'],
    overlay: 'wind_wisps',
    overlayColor: '#cceeff',
    overlayOpacity: 0.44,
    overlayStrands: 40,
    skyTint: '#2a3f66',
    skyTintStrength: 0.2,
    moteColors: [0xb8eaff, 0xeef8ff, 0xc5b3ff],
    moteVx: [0.7, 1.45],
    moteVy: [0.1, 0.42],
    moteVz: [-0.3, 0.3],
    moteSpawnY: [0.6, 3.0],
    spawnInterval: 0.15,
  },
  {
    id: 'silk_road',
    label: 'Southern Silk Road',
    zones: ['reed-ferry', 'kingfisher-grove', 'cloudstep-tea', 'vermilion-kilns', 'nine-bells'],
    overlay: 'leaves',
    overlayColor: '#d9ed92',
    overlayOpacity: 0.4,
    overlayStrands: 38,
    skyTint: '#2e443c',
    skyTintStrength: 0.18,
    moteColors: [0xb5e48c, 0xffd97d, 0xff9f68],
    moteVx: [0.2, 0.78],
    moteVy: [-0.42, 0.28],
    moteVz: [-0.28, 0.38],
    moteSpawnY: [1.1, 3.8],
    spawnInterval: 0.15,
  },
  {
    id: 'brineglass_coast',
    label: 'Brineglass Reach',
    zones: ['brineglass-reach'],
    overlay: 'sea_spray',
    overlayColor: '#9bf6ff',
    overlayOpacity: 0.44,
    overlayStrands: 42,
    skyTint: '#1d4654',
    skyTintStrength: 0.22,
    moteColors: [0x72efdd, 0xb8f2e6, 0xeef8ff],
    moteVx: [0.55, 1.2],
    moteVy: [0.12, 0.48],
    moteVz: [-0.3, 0.35],
    moteSpawnY: [0.4, 2.5],
    spawnInterval: 0.15,
  },
  {
    id: 'astral_orrery',
    label: 'Dusk Orrery',
    zones: ['dusk-orrery'],
    overlay: 'starlight',
    overlayColor: '#e9d5ff',
    overlayOpacity: 0.46,
    overlayStrands: 36,
    skyTint: '#2e1f47',
    skyTintStrength: 0.3,
    moteColors: [0xffd97d, 0xc792ea, 0x9bf6ff],
    moteVx: [-0.25, 0.25],
    moteVy: [0.28, 0.72],
    moteVz: [-0.25, 0.25],
    moteSpawnY: [0.5, 3.2],
    spawnInterval: 0.15,
  },
  {
    id: 'xenon_rift',
    label: 'Xenon Expanse',
    zones: ['xenon-expanse', 'zephira-colony', 'xenon-castle'],
    overlay: 'rift_spores',
    overlayColor: '#ff5cf4',
    overlayOpacity: 0.48,
    overlayStrands: 44,
    skyTint: '#24133b',
    skyTintStrength: 0.32,
    moteColors: [0xff3df2, 0x3ef7ff, 0xb197fc],
    moteVx: [-0.48, 0.48],
    moteVy: [0.85, 1.65],
    moteVz: [-0.48, 0.48],
    moteSpawnY: [0.25, 1.6],
    spawnInterval: 0.13,
  },
  {
    id: 'hot_dog_kingdom',
    label: 'Hot Dog Kingdom',
    zones: ['hot-dog-kingdom', 'frankfurt-city', 'frank-throne'],
    overlay: 'embers',
    overlayColor: '#ffb703',
    overlayOpacity: 0.44,
    overlayStrands: 38,
    skyTint: '#472b1b',
    skyTintStrength: 0.24,
    moteColors: [0xff9f1c, 0xffd23f, 0xff6b35],
    moteVx: [-0.38, 0.42],
    moteVy: [0.65, 1.35],
    moteVz: [-0.38, 0.42],
    moteSpawnY: [0.3, 1.8],
    spawnInterval: 0.14,
  },
];

const ZONE_TO_REGION = new Map<string, RegionAmbienceConfig>();
for (const cfg of REGION_AMBIENCE_CONFIGS) {
  for (const zoneId of cfg.zones) {
    ZONE_TO_REGION.set(zoneId, cfg);
  }
}

export function getRegionAmbience(zoneId: string): RegionAmbienceConfig {
  return ZONE_TO_REGION.get(zoneId) ?? REGION_AMBIENCE_CONFIGS[0];
}
