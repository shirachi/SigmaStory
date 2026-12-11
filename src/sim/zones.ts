// Which named zone a spot on the map belongs to.
import { frontierZoneAt } from './frontierMap';
import { westPadZoneAt } from './hotDogKingdom';
import { districtAt, roadEdge } from './silkRoad';
import { ZoneInfo } from './types';
import { ALIEN_Z, OZ, SKY_Z } from './worldBands';
import { authoredZ, legacyAuthoredX as authoredX, WEST_PAD } from './worldLayout';

export function getZoneInfoAt(x: number, z: number): ZoneInfo {
  if (x < WEST_PAD) {
    const kingdom = westPadZoneAt(x, z);
    if (kingdom) return kingdom;
  }
  return legacyZoneAt(x - WEST_PAD, z);
}

/** Zone lookup in the original 854-wide space, used while the map is being built. */
export function legacyZoneAt(x: number, z: number): ZoneInfo {
  const sourceZ = authoredZ(z);
  return authoredZoneAt(authoredX(x,sourceZ),sourceZ);
}

function authoredZoneAt(x: number, z: number): ZoneInfo {
  if (z >= ALIEN_Z) {
    return {
      id: 'xenon-expanse',
      name: 'Xenon Expanse',
      region: 'Region 5 · Alien Rift',
      subtitle: 'Lv.70–85+ · Plasma Monsters, Space Reindeer & Clown Astronauts',
      levelRange: 'Lv.70–85+',
      bgmTheme: 'volcano',
    };
  }
  if (z >= roadEdge(x)) return districtAt(x, z);
  const frontier = frontierZoneAt(x, z);
  if (frontier) return frontier;
  if (z < SKY_Z) {
    if (x >= 282) {
      return {
        id: 'storm-sanctuary',
        name: 'Storm Sanctuary',
        region: 'Region 3 · Floating Sky Island',
        subtitle: 'Lv.18–22 · Boss Courtyard · Stratus Colossus',
        levelRange: 'Lv.18–22',
        bgmTheme: 'volcano',
      };
    }
    return {
      id: 'aethermoor-ruins',
      name: 'Aethermoor Ruins',
      region: 'Region 3 · Floating Sky Island',
      subtitle: 'Lv.14–18 · 100-Year Broken Town',
      levelRange: 'Lv.14–18',
      bgmTheme: 'snow',
    };
  }

  if (z < OZ) {
    if (x < 150) {
      return {
        id: 'glacier-ridge',
        name: 'Glacier Ridge',
        region: 'Region 2 · Northern Frontier',
        subtitle: 'Lv.7–11 · Frozen Pass',
        levelRange: 'Lv.7–11',
        bgmTheme: 'snow',
      };
    }
    if (x < 288) {
      return {
        id: 'havenbrook-town',
        name: 'Havenbrook Town',
        region: 'Region 2 · Citadel Valley',
        subtitle: 'Safe Town · Enterable Shops, Forge & NPCs',
        levelRange: 'Safe Town',
        bgmTheme: 'town',
        safeZone: true,
      };
    }
    if (x >= 406) {
      return {
        id: 'ignis-caldera',
        name: 'Caldera of Ignis',
        region: 'Region 2 · Obsidian Cinderlands',
        subtitle: 'Lv.14–18 · Boss Arena · Ignis Rex',
        levelRange: 'Lv.14–18',
        bgmTheme: 'volcano',
      };
    }
    return {
      id: 'obsidian-cinderlands',
      name: 'Obsidian Cinderlands',
      region: 'Region 2 · Obsidian Cinderlands',
      subtitle: 'Lv.11–15 · Volcanic Wastes',
      levelRange: 'Lv.11–15',
      bgmTheme: 'volcano',
    };
  }

  if (x < 170) {
    return {
      id: 'frostpeak-mountains',
      name: 'Frostpeak Mountains',
      region: 'Region 1 · Verdant Highlands',
      subtitle: 'Lv.5–10 · Snow Summit',
      levelRange: 'Lv.5–10',
      bgmTheme: 'snow',
    };
  }
  if (x < 260) {
    return {
      id: 'training-meadow',
      name: 'Training Meadow',
      region: 'Region 1 · Verdant Highlands',
      subtitle: 'Lv.1–3 · Starter Grounds (Safe Sanctuary)',
      levelRange: 'Lv.1–3',
      bgmTheme: 'meadow',
      safeZone: true,
    };
  }
  if (x < 384) {
    return {
      id: 'east-wilds',
      name: 'East Wilds',
      region: 'Region 1 · Verdant Highlands',
      subtitle: 'Lv.1–5 · Slime & Goblin Glade',
      levelRange: 'Lv.1–5',
      bgmTheme: 'wilds',
    };
  }
  return {
    id: 'whispering-woods',
    name: 'Whispering Woods',
    region: 'Region 1 · Verdant Highlands',
    subtitle: 'Lv.6–10 · Haunted Forest',
    levelRange: 'Lv.6–10',
    bgmTheme: 'wilds',
  };
}
