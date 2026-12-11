import { describe, expect, it } from 'vitest';
import {
  BUILDING_KINDS, getPropWorldHalfExtents, getTileAt, getTileIndex, getTrainingDummies, getZoneInfoAt, isInsidePond,
  isPositionBlocked, organicOvalRadiusScale, resolveEntityPosition, sampleSupportHeight, spawnSurvey,
} from '../../src/sim/map';
import { inSettlement } from '../../src/sim/landmarks';
import { AUTO_STEP_HEIGHT } from '../../src/sim/player';
import { WEST_PAD } from '../../src/sim/worldLayout';
import { addProp, fillTiles, setTile, tinyMap } from './helpers/tinyMap';

// Rule tests for the query functions in src/sim/map.ts on a small hand-built map (no world build, so this
// file is fast). The real world is pinned in map.world.test.ts. A failure here means footing or collision
// rules changed; if intended, update the test and say so in the commit message.

const R = 0.32; // the hero's radius

describe('tiles', () => {
  it('finds a tile by its integer coordinates and returns null outside the map', () => {
    const map = tinyMap(12, 9);
    expect(getTileIndex(map, 3, 2)).toBe(2 * 12 + 3);
    expect(getTileAt(map, 3, 2)).toBe(map.tiles[27]);
    expect(getTileAt(map, 11, 8)).toMatchObject({ tx: 11, tz: 8 });
    for (const [tx, tz] of [[-1, 0], [0, -1], [12, 0], [0, 9], [12, 9]]) expect(getTileAt(map, tx, tz)).toBeNull();
  });
});

describe('support height (what the hero can stand on)', () => {
  it('returns the ground height on flat ground and -Infinity when nothing is within reach', () => {
    const map = tinyMap();
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 1)).toBe(0);
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 0)).toBe(0);
    expect(sampleSupportHeight(map, 6.5, 6.5, R, -0.01)).toBe(Number.NEGATIVE_INFINITY);
    expect(sampleSupportHeight(map, -4, 6.5, R, 1)).toBe(Number.NEGATIVE_INFINITY);
    expect(sampleSupportHeight(map, 6.5, 40, R, 1)).toBe(Number.NEGATIVE_INFINITY);
  });

  it('picks the highest tile under the hero\'s footprint that is within reach', () => {
    const map = tinyMap();
    setTile(map, 6, 6, { height: 0.5 });
    setTile(map, 7, 6, { height: 2 });
    // Footprint over tiles 5 and 6 only.
    expect(sampleSupportHeight(map, 5.9, 6.5, R, 0.6)).toBe(0.5);
    expect(sampleSupportHeight(map, 5.9, 6.5, R, 0.5)).toBe(0.5);
    expect(sampleSupportHeight(map, 5.9, 6.5, R, 0.49)).toBe(0);
    // The footprint is the square of tiles touched by x ± radius, z ± radius.
    expect(sampleSupportHeight(map, 5.67, 6.5, R, 1)).toBe(0); // 5.67 + 0.32 = 5.99, still tile 5
    expect(sampleSupportHeight(map, 5.68, 6.5, R, 1)).toBe(0.5);
    // The 2-high tile counts only when it is within reach.
    expect(sampleSupportHeight(map, 6.9, 6.5, R, 1)).toBe(0.5);
    expect(sampleSupportHeight(map, 6.9, 6.5, R, 2)).toBe(2);
  });

  it('ignores tiles that are not walkable, and offers water only to swimmers, 0.16 below the surface', () => {
    const map = tinyMap();
    fillTiles(map, 4, 4, 8, 8, 'water', false, 0.1);
    setTile(map, 2, 2, { surface: 'sky_void', walkable: false, height: -10 });
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 5)).toBe(Number.NEGATIVE_INFINITY);
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 5, true)).toBeCloseTo(-0.06, 9);
    // On the shore the dry bank wins over the lower water surface.
    expect(sampleSupportHeight(map, 3.9, 6.5, R, 5, true)).toBe(0);
    expect(sampleSupportHeight(map, 2.5, 2.5, 0.2, 5, true)).toBe(Number.NEGATIVE_INFINITY);
    for (const surface of ['lava', 'river_jade'] as const) {
      const pool = tinyMap();
      fillTiles(pool, 4, 4, 8, 8, surface, false, 0);
      expect(sampleSupportHeight(pool, 6.5, 6.5, R, 5, true), surface).toBeCloseTo(-0.16, 9);
    }
  });

  it('lets the hero stand on a standable prop within reach, and never on one that is not standable', () => {
    const map = tinyMap();
    addProp(map, 'crate', 6.5, 6.5, { halfWidth: 0.4, halfDepth: 0.4, height: 0.7, standable: true });
    addProp(map, 'tree', 3.5, 3.5, { height: 3, standable: false });
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 1)).toBe(0.7);
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 0.7)).toBe(0.7);
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 0.69)).toBe(0);
    expect(sampleSupportHeight(map, 3.5, 3.5, R, 10)).toBe(0);
  });

  it('counts a prop while the hero overlaps it by 78% of the radius on each axis', () => {
    const map = tinyMap();
    addProp(map, 'crate', 6.5, 6.5, { halfWidth: 0.4, halfDepth: 0.4, height: 0.7, standable: true });
    const edge = 0.4 + R * 0.78; // 0.6496
    expect(sampleSupportHeight(map, 6.5 + edge - 0.001, 6.5, R, 1)).toBe(0.7);
    expect(sampleSupportHeight(map, 6.5 + edge + 0.001, 6.5, R, 1)).toBe(0);
    expect(sampleSupportHeight(map, 6.5, 6.5 - edge + 0.001, R, 1)).toBe(0.7);
    expect(sampleSupportHeight(map, 6.5, 6.5 - edge - 0.001, R, 1)).toBe(0);
  });

  it('gives rocks, boulders and rock spires a wider 0.25 climb margin', () => {
    for (const kind of ['rock', 'boulder_large', 'rock_spire'] as const) {
      const map = tinyMap();
      addProp(map, kind, 6.5, 6.5, { halfWidth: 0.4, halfDepth: 0.4, height: 0.3, standable: true });
      const edge = 0.4 + R * 0.78 + 0.25;
      expect(sampleSupportHeight(map, 6.5 + edge - 0.001, 6.5, R, 1), kind).toBe(0.3);
      expect(sampleSupportHeight(map, 6.5 + edge + 0.001, 6.5, R, 1), kind).toBe(0);
    }
  });

  it('lets the hero mantle 0.32 higher onto a boulder or rock spire, but not onto a plain rock or crate', () => {
    const top = 1;
    const reach = (kind: 'boulder_large' | 'rock_spire' | 'rock' | 'crate', maxY: number) => {
      const map = tinyMap();
      addProp(map, kind, 6.5, 6.5, { height: top, standable: true });
      return sampleSupportHeight(map, 6.5, 6.5, R, maxY);
    };
    for (const kind of ['boulder_large', 'rock_spire'] as const) {
      expect(reach(kind, 0.68), kind).toBe(top);
      expect(reach(kind, 0.67), kind).toBe(0);
    }
    for (const kind of ['rock', 'crate'] as const) {
      expect(reach(kind, 1), kind).toBe(top);
      expect(reach(kind, 0.99), kind).toBe(0);
    }
  });

  it('adds the prop\'s base height to its own height', () => {
    const map = tinyMap();
    fillTiles(map, 5, 5, 7, 7, 'stone_ledge', true, 2);
    addProp(map, 'crate', 6.5, 6.5, { baseY: 2, height: 0.7, standable: true });
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 3)).toBeCloseTo(2.7, 9);
    expect(sampleSupportHeight(map, 6.5, 6.5, R, 2.5)).toBe(2);
  });
});

describe('collision boundaries (isPositionBlocked)', () => {
  it('blocks a body that comes within 0.3 of the map edge', () => {
    const map = tinyMap(12, 12);
    expect(isPositionBlocked(map, 0.3 + R, 6, 0, R)).toBe(false);
    expect(isPositionBlocked(map, 0.3 + R - 0.001, 6, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 12 - 0.3 - R, 6, 0, R)).toBe(false);
    expect(isPositionBlocked(map, 12 - 0.3 - R + 0.001, 6, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 6, 0.3 + R - 0.001, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 6, 12 - 0.3 - R + 0.001, 0, R)).toBe(true);
    expect(isPositionBlocked(map, -50, 6, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 6, 500, 0, R)).toBe(true);
  });

  it('lets the hero step up 0.34 and no more', () => {
    expect(AUTO_STEP_HEIGHT).toBe(0.34);
    const map = tinyMap();
    setTile(map, 6, 6, { height: 0.34 });
    setTile(map, 8, 6, { height: 0.35 });
    expect(isPositionBlocked(map, 6.5, 6.5, 0, R)).toBe(false);
    expect(isPositionBlocked(map, 8.5, 6.5, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 8.5, 6.5, 0.011, R)).toBe(false);
    // Touching the high tile with the edge of the body is enough.
    expect(isPositionBlocked(map, 7.69, 6.5, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 7.67, 6.5, 0, R)).toBe(false);
    // A custom tolerance replaces the default.
    expect(isPositionBlocked(map, 8.5, 6.5, 0, R, 0.5)).toBe(false);
    expect(isPositionBlocked(map, 6.5, 6.5, 0, R, 0.1)).toBe(true);
  });

  it('never blocks walking down', () => {
    const map = tinyMap();
    setTile(map, 6, 6, { height: -3 });
    expect(isPositionBlocked(map, 6.5, 6.5, 0, R)).toBe(false);
  });

  it('always blocks the sky void and blocks water unless the body may swim or is above it', () => {
    const map = tinyMap();
    fillTiles(map, 2, 2, 3, 3, 'sky_void', false, -10);
    fillTiles(map, 6, 6, 8, 8, 'water', false, 0);
    expect(isPositionBlocked(map, 3, 3, 0, 0.2)).toBe(true);
    expect(isPositionBlocked(map, 3, 3, 50, 0.2)).toBe(true);
    expect(isPositionBlocked(map, 3, 3, 0, 0.2, 0.34, true)).toBe(true);
    expect(isPositionBlocked(map, 7.5, 7.5, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 7.5, 7.5, 0.08, R)).toBe(true);
    // Above the surface by more than 0.08 (a jump) the water no longer blocks.
    expect(isPositionBlocked(map, 7.5, 7.5, 0.09, R)).toBe(false);
    expect(isPositionBlocked(map, 7.5, 7.5, -0.16, R, 0.34, true)).toBe(false);
    for (const surface of ['lava', 'river_jade'] as const) {
      const pool = tinyMap();
      fillTiles(pool, 6, 6, 8, 8, surface, false, 0);
      expect(isPositionBlocked(pool, 7.5, 7.5, 0, R), surface).toBe(true);
      expect(isPositionBlocked(pool, 7.5, 7.5, 0, R, 0.34, true), surface).toBe(false);
    }
  });

  it('gives a swimmer 0.2 extra step height to climb out onto the bank', () => {
    const map = tinyMap();
    fillTiles(map, 2, 2, 5, 9, 'water', false, 0);
    fillTiles(map, 6, 2, 9, 9, 'grass', true, 0.3);
    // From the water (y = -0.16) the bank is 0.46 up: more than 0.34, less than 0.54.
    expect(isPositionBlocked(map, 5.9, 6, -0.16, R, 0.34, true)).toBe(false);
    expect(isPositionBlocked(map, 5.9, 6, -0.16, R, 0.34, false)).toBe(true);
    setTile(map, 6, 6, { height: 0.39 });
    expect(isPositionBlocked(map, 5.9, 6.5, -0.16, R, 0.34, true)).toBe(true);
    // The extra only applies below y 0.
    setTile(map, 6, 6, { height: 0.5 });
    expect(isPositionBlocked(map, 5.9, 6.5, 0, R, 0.34, true)).toBe(true);
  });

  it('blocks on a solid prop until the body is above its top', () => {
    const map = tinyMap();
    addProp(map, 'tree', 6.5, 6.5, { height: 3 });
    addProp(map, 'lantern', 3.5, 3.5, { height: 3, solid: false });
    expect(isPositionBlocked(map, 6.5, 6.5, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 6.5, 6.5, 2.99, R)).toBe(true);
    expect(isPositionBlocked(map, 6.5, 6.5, 3, R)).toBe(false);
    expect(isPositionBlocked(map, 3.5, 3.5, 0, R)).toBe(false);
  });

  it('lets the hero step onto a standable prop up to 0.34 high', () => {
    const blocked = (height: number, y: number) => {
      const map = tinyMap();
      addProp(map, 'crate', 6.5, 6.5, { height, standable: true });
      return isPositionBlocked(map, 6.5, 6.5, y, R);
    };
    expect(blocked(0.34, 0)).toBe(false);
    expect(blocked(0.35, 0)).toBe(true);
    expect(blocked(1, 0.65)).toBe(true);
    expect(blocked(1, 0.67)).toBe(false);
  });

  it('measures the body as a circle against the prop\'s box', () => {
    const map = tinyMap();
    addProp(map, 'tree', 6.5, 6.5, { halfWidth: 0.5, halfDepth: 0.5, height: 3 });
    // Straight on: the gap must be at least the radius.
    expect(isPositionBlocked(map, 7 + R - 0.001, 6.5, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 7 + R, 6.5, 0, R)).toBe(false);
    // At the corner the circle fits where a square body would not.
    const diagonal = R / Math.SQRT2;
    expect(isPositionBlocked(map, 7 + diagonal + 0.001, 7 + diagonal + 0.001, 0, R)).toBe(false);
    expect(isPositionBlocked(map, 7 + diagonal - 0.001, 7 + diagonal - 0.001, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 7 + R - 0.02, 7 + R - 0.02, 0, R)).toBe(false);
  });

  it('tests the real rotated walls of a prop, not its bounding box', () => {
    const map = tinyMap(20, 20);
    addProp(map, 'house', 10, 10, { halfWidth: 3, halfDepth: 0.5, height: 3, rotationY: Math.PI / 2 });
    // Turned a quarter, the long side runs north–south.
    expect(isPositionBlocked(map, 10, 12.5, 0, R)).toBe(true);
    expect(isPositionBlocked(map, 12.5, 10, 0, R)).toBe(false);
    const diagonal = tinyMap(20, 20);
    addProp(diagonal, 'house', 10, 10, { halfWidth: 3, halfDepth: 0.5, height: 3, rotationY: Math.PI / 4 });
    // Inside the bounding box of the turned wall, but clear of the wall itself.
    expect(isPositionBlocked(diagonal, 11.8, 11.8, 0, R)).toBe(false);
    expect(isPositionBlocked(diagonal, 11.5, 8.5, 0, R)).toBe(true);
  });

  it('does not report a NaN position as blocked', () => {
    // BUG: every comparison with NaN is false, so the border test, the tile loop and the prop test all pass and
    // a NaN position counts as free. sampleSupportHeight returns -Infinity for it.
    const map = tinyMap();
    expect(isPositionBlocked(map, Number.NaN, 6, 0, R)).toBe(false);
    expect(isPositionBlocked(map, 6, Number.NaN, 0, R)).toBe(false);
    expect(sampleSupportHeight(map, Number.NaN, Number.NaN, R, 5)).toBe(Number.NEGATIVE_INFINITY);
  });
});

describe('prop footprints', () => {
  it('swaps width and depth for a quarter turn and grows for a diagonal one', () => {
    const map = tinyMap();
    const flat = addProp(map, 'crate', 5, 5, { halfWidth: 2, halfDepth: 1 });
    expect(getPropWorldHalfExtents(flat)).toEqual({ hw: 2, hd: 1 });
    const quarter = getPropWorldHalfExtents({ ...flat, rotationY: Math.PI / 2 });
    expect(quarter.hw).toBeCloseTo(1, 9);
    expect(quarter.hd).toBeCloseTo(2, 9);
    const diagonal = getPropWorldHalfExtents({ ...flat, rotationY: Math.PI / 4 });
    expect(diagonal.hw).toBeCloseTo(3 * Math.SQRT1_2, 9);
    expect(diagonal.hd).toBeCloseTo(3 * Math.SQRT1_2, 9);
    expect(getPropWorldHalfExtents({ ...flat, rotationY: 0.0005 })).toEqual({ hw: 2, hd: 1 });
  });

  it('pads buildings by 0.14 on each side', () => {
    const map = tinyMap();
    const house = addProp(map, 'house', 5, 5, { halfWidth: 2, halfDepth: 1 });
    expect(BUILDING_KINDS.has('house')).toBe(true);
    expect(BUILDING_KINDS.has('crate')).toBe(false);
    const padded = getPropWorldHalfExtents(house);
    expect(padded.hw).toBeCloseTo(2.14, 9);
    expect(padded.hd).toBeCloseTo(1.14, 9);
    // BUILDING_KINDS changing would move every building's footprint in the spatial index.
    expect([...BUILDING_KINDS].sort()).toEqual([
      'cobble_tower', 'crane_pagoda', 'espresso_keep', 'house', 'ice_shrine', 'marsh_cottage', 'ruined_castle', 'ruined_house',
      'ruined_hut', 'sand_keep', 'town_apothecary', 'town_hall', 'town_inn', 'town_library', 'town_smithy', 'town_tower',
      'xenon_castle', 'xenon_home',
    ]);
  });
});

describe('sliding out of obstacles (resolveEntityPosition)', () => {
  it('returns a free position unchanged', () => {
    expect(resolveEntityPosition(tinyMap(), 6.5, 6.5, 0, R)).toEqual({ x: 6.5, z: 6.5 });
  });

  it('clamps to 0.35 plus the radius inside the map edge', () => {
    const map = tinyMap(12, 12);
    const inside = resolveEntityPosition(map, -3, 40, 0, R);
    expect(inside.x).toBeCloseTo(0.35 + R, 9);
    expect(inside.z).toBeCloseTo(12 - 0.35 - R, 9);
    expect(isPositionBlocked(map, inside.x, inside.z, 0, R)).toBe(false);
  });

  it('pushes a body out of a solid prop to a free spot beside it', () => {
    const map = tinyMap();
    addProp(map, 'tree', 6.5, 6.5, { height: 3 });
    const pushed = resolveEntityPosition(map, 7.1, 6.5, 0, R);
    expect(pushed.x).toBeCloseTo(7 + R + 0.002, 3);
    expect(pushed.z).toBeCloseTo(6.5, 9);
    expect(isPositionBlocked(map, pushed.x, pushed.z, 0, R)).toBe(false);
    // From the exact centre it leaves through the nearer side.
    const centre = resolveEntityPosition(map, 6.5, 6.5, 0, R);
    expect(isPositionBlocked(map, centre.x, centre.z, 0, R)).toBe(false);
  });

  it('pushes a body off a wall of high tiles', () => {
    const map = tinyMap();
    fillTiles(map, 7, 0, 7, 11, 'mountain_rock', true, 2);
    const pushed = resolveEntityPosition(map, 6.9, 6.5, 0, R);
    expect(pushed.x).toBeCloseTo(7 - R - 0.001, 3);
    expect(isPositionBlocked(map, pushed.x, pushed.z, 0, R)).toBe(false);
  });
});

describe('ponds', () => {
  const pond = { id: 'p', cx: 10, cz: 10, rx: 4, rz: 2, waterY: 0, seed: 1.3 };

  it('wobbles the oval radius by at most 17% either way', () => {
    for (let i = 0; i < 720; i++) {
      const scale = organicOvalRadiusScale((i / 720) * Math.PI * 2, pond.seed);
      expect(scale).toBeGreaterThanOrEqual(0.83);
      expect(scale).toBeLessThanOrEqual(1.17);
    }
    expect(organicOvalRadiusScale(0, 0)).toBeCloseTo(1.06, 9);
  });

  it('contains its centre and nothing beyond 1.17 radii', () => {
    expect(isInsidePond(10, 10, pond)).toBe(true);
    expect(isInsidePond(10 + 4 * 0.82, 10, pond)).toBe(true);
    expect(isInsidePond(10 + 4 * 1.18, 10, pond)).toBe(false);
    expect(isInsidePond(10, 10 + 2 * 1.18, pond)).toBe(false);
    expect(isInsidePond(10, 10 - 2 * 0.82, pond)).toBe(true);
  });
});

describe('training dummies and the spawn survey', () => {
  it('lists the dummy props of a map and reuses the list', () => {
    const map = tinyMap();
    addProp(map, 'dummy', 3, 3);
    addProp(map, 'tree', 4, 4);
    addProp(map, 'dummy', 5, 5);
    const dummies = getTrainingDummies(map);
    expect(dummies.map((prop) => [prop.x, prop.z])).toEqual([[3, 3], [5, 5]]);
    expect(getTrainingDummies(map)).toBe(dummies);
  });

  it('uses the map itself as the spawn survey when no landmark places were built on it', () => {
    const map = tinyMap();
    expect(spawnSurvey(map)).toBe(map);
  });
});

describe('settlement safe radius (inSettlement)', () => {
  const towns = { settlements: [
    { id: 'a', x: 100, z: 50, radius: 22, household: 'human' as const },
    { id: 'b', x: 160, z: 50, radius: 10, household: 'elder' as const },
  ] };

  it('covers the open disc around each settlement centre', () => {
    expect(inSettlement(towns, 100, 50)).toBe(true);
    expect(inSettlement(towns, 121.99, 50)).toBe(true);
    expect(inSettlement(towns, 100, 28.01)).toBe(true);
    // The edge itself is outside.
    expect(inSettlement(towns, 122, 50)).toBe(false);
    expect(inSettlement(towns, 100, 72)).toBe(false);
  });

  it('is a circle, not a square', () => {
    expect(inSettlement(towns, 115, 65)).toBe(true); // 21.2 from the centre
    expect(inSettlement(towns, 116, 66)).toBe(false); // 22.6 from the centre, inside the bounding square
  });

  it('checks every settlement and is false between them or when there are none', () => {
    expect(inSettlement(towns, 165, 55)).toBe(true);
    expect(inSettlement(towns, 135, 50)).toBe(false);
    expect(inSettlement({ settlements: [] }, 100, 50)).toBe(false);
    expect(inSettlement(towns, Number.NaN, 50)).toBe(false);
  });
});

describe('zone lookup by world coordinates (getZoneInfoAt)', () => {
  const zone = (x: number, z: number) => getZoneInfoAt(x, z).id;

  it('pins the zone at known places east of the western strip', () => {
    // Behaviour changed if these move; if intended, update the pins and say so in the commit message.
    const places: Array<[string, number, number]> = [
      ['spawn', 535.5, 241.8], ['Havenbrook', 539.5, 158], ['east wilds waystone', 656.7, 242], ['Frostpeak', 400.2, 242],
      ['Whispering Woods', 864.3, 242], ['Glacier Ridge', 348.4, 152], ['Cinderlands', 714.7, 154], ['Caldera', 961.1, 154],
      ['sky stairs', 577, 112], ['Aethermoor', 575, 74], ['Storm Sanctuary', 617.5, 47], ['Brineglass', 447.1, 48.5],
      ['Dusk Orrery', 737.1, 47.5], ['Reed Ferry', 279.4, 333], ['Kingfisher Grove', 412.6, 323.2], ['Tea Terraces', 583.3, 330.9],
      ['Vermilion Kilns', 745.9, 321], ['Nine Bells', 921.7, 334.2], ['Xenon', 609.4, 398.1], ['Xenon castle', 493, 516],
    ];
    expect(places.map(([name, x, z]) => `${name}: ${zone(x, z)}`)).toEqual([
      'spawn: training-meadow', 'Havenbrook: havenbrook-town', 'east wilds waystone: east-wilds', 'Frostpeak: frostpeak-mountains',
      'Whispering Woods: whispering-woods', 'Glacier Ridge: glacier-ridge', 'Cinderlands: obsidian-cinderlands',
      'Caldera: ignis-caldera', 'sky stairs: havenbrook-town', 'Aethermoor: aethermoor-ruins', 'Storm Sanctuary: storm-sanctuary',
      'Brineglass: brineglass-reach', 'Dusk Orrery: dusk-orrery', 'Reed Ferry: reed-ferry', 'Kingfisher Grove: kingfisher-grove',
      'Tea Terraces: cloudstep-tea', 'Vermilion Kilns: vermilion-kilns', 'Nine Bells: nine-bells', 'Xenon: xenon-expanse',
      'Xenon castle: xenon-expanse',
    ]);
  });

  it('marks only the Training Meadow, Havenbrook and (once built) Royal Frankfurt as safe zones here', () => {
    expect(getZoneInfoAt(535.5, 241.8)).toMatchObject({ id: 'training-meadow', safeZone: true, bgmTheme: 'meadow', levelRange: 'Lv.1–3' });
    expect(getZoneInfoAt(539.5, 158)).toMatchObject({ id: 'havenbrook-town', safeZone: true, bgmTheme: 'town' });
    expect(getZoneInfoAt(656.7, 242).safeZone).toBeUndefined();
    expect(getZoneInfoAt(609.4, 398.1)).toMatchObject({ id: 'xenon-expanse', levelRange: 'Lv.70–85+' });
  });

  it('answers for any finite coordinate, also far outside the map', () => {
    expect([[176, 0], [-5, 10], [2000, 10], [540, -50], [540, 2000], [1029.9, 562.9]].map(([x, z]) => zone(x, z)))
      .toEqual(['brineglass-reach', 'brineglass-reach', 'dusk-orrery', 'aethermoor-ruins', 'xenon-expanse', 'xenon-expanse']);
    expect(zone(Number.NaN, 5)).toBe('aethermoor-ruins');
  });

  it('does not know the Hot Dog Kingdom until a world map has been built', () => {
    // Suspicious: the western strip is looked up in a mask that buildHotDogKingdom fills as a side effect of
    // createTrainingMeadowMap(). This file never builds the world, so the strip falls through to the zones of
    // the old 854-wide world. map.world.test.ts pins the same coordinates after a build ('hot-dog-kingdom').
    expect(WEST_PAD).toBe(176);
    expect([zone(100, 200), zone(131, 214), zone(50, 50), zone(50, 500)])
      .toEqual(['glacier-ridge', 'frostpeak-mountains', 'brineglass-reach', 'xenon-expanse']);
  });

  it('throws on a NaN z', () => {
    // BUG: a NaN z reaches worldLayout's row lookup (row NaN does not exist) and throws a TypeError.
    // GameWorld.update calls getZoneInfoAt(player.x, player.z) every frame, so a hero whose z ever became NaN
    // would crash the frame instead of being recovered.
    expect(() => getZoneInfoAt(540, Number.NaN)).toThrow(TypeError);
    expect(() => getZoneInfoAt(5, Number.NaN)).toThrow(TypeError);
  });
});
