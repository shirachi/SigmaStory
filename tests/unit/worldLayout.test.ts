import { describe, expect, it } from 'vitest';
import {
  BASE_DEPTH, BASE_WIDTH, LEGACY_WORLD_WIDTH, WEST_PAD, WORLD_DEPTH, WORLD_LAYOUT, WORLD_WIDTH,
  authoredX, authoredZ, legacyAuthoredX, legacyWorldBounds, legacyWorldX, migrateWorldPosition, worldBounds, worldX, worldZ,
} from '../../src/sim/worldLayout';
import { Hasher, round } from './helpers/hash';

// Characterization tests for src/sim/worldLayout.ts: the authored 512 × 476 grid is stretched onto the
// 1030 × 563 world, and saved positions from older layouts are projected onto the current one.
// A pinned number that changes means saved heroes or the whole map would move; if intended, update the pin and
// say so in the commit message.

const EPS = 1e-9;
const point = (p: { x: number; z: number }) => [round(p.x, 3), round(p.z, 3)];

describe('world size', () => {
  it('is 1030 × 563 on layout 5, with a 176-tile strip added on the west', () => {
    expect([BASE_WIDTH, BASE_DEPTH]).toEqual([512, 476]);
    expect([LEGACY_WORLD_WIDTH, WEST_PAD, WORLD_WIDTH, WORLD_DEPTH]).toEqual([854, 176, 1030, 563]);
    expect(WORLD_WIDTH).toBe(LEGACY_WORLD_WIDTH + WEST_PAD);
    expect(WORLD_LAYOUT).toBe(5);
  });
});

describe('depth projection (authored z to world z)', () => {
  it('maps the authored depth 0–476 onto 0–563', () => {
    expect(worldZ(0)).toBe(0);
    expect(worldZ(BASE_DEPTH)).toBe(WORLD_DEPTH);
  });

  it('pins the anchors: hubs keep their depth, the approaches and Xenon take the extra room', () => {
    const anchors = [0, 18, 74, 109, 281, 302, 320, 340, 366, 374, 389, 394, 476].map((z) => [z, round(worldZ(z), 6)]);
    expect(anchors).toEqual([
      [0, 0], [18, 20], [74, 76], [109, 105], [281, 277], [302, 298], [320, 316], [340, 338],
      [366, 364], [374, 372], [389, 387], [394, 394], [476, 563],
    ]);
    // Havenbrook and the Training Meadow (authored z 109–281) keep a 1:1 depth.
    expect(worldZ(205) - worldZ(109)).toBeCloseTo(96, 9);
    expect(worldZ(242)).toBeCloseTo(238, 9);
  });

  it('always increases with z', () => {
    for (let z = 0.25; z <= BASE_DEPTH; z += 0.25) expect(worldZ(z), `z=${z}`).toBeGreaterThan(worldZ(z - 0.25));
  });

  it('round-trips through authoredZ', () => {
    for (let z = 0; z <= BASE_DEPTH; z += 0.5) expect(authoredZ(worldZ(z)), `z=${z}`).toBeCloseTo(z, 9);
    for (let z = 0; z <= WORLD_DEPTH; z += 0.5) expect(worldZ(authoredZ(z)), `z=${z}`).toBeCloseTo(z, 9);
  });

  it('extrapolates in a straight line outside the map instead of clamping', () => {
    expect(worldZ(-10)).toBeCloseTo(-11.111111, 5);
    expect(worldZ(500)).toBeCloseTo(612.463415, 5);
    expect(authoredZ(worldZ(-10))).toBeCloseTo(-10, 9);
    expect(worldZ(Number.NaN)).toBeNaN();
  });
});

describe('width projection (authored x to world x)', () => {
  it('keeps the north–south road (authored x 219) at world x 540 at every depth', () => {
    for (let z = 0; z <= BASE_DEPTH; z++) expect(worldX(219, z), `z=${z}`).toBeCloseTo(540, 9);
  });

  it('keeps the whole authored width inside the world, east of the western strip', () => {
    let west = Number.POSITIVE_INFINITY;
    let east = Number.NEGATIVE_INFINITY;
    for (let z = 0; z <= BASE_DEPTH; z++) {
      west = Math.min(west, worldX(0, z));
      east = Math.max(east, worldX(BASE_WIDTH, z));
      expect(worldX(0, z), `west edge z=${z}`).toBeGreaterThanOrEqual(WEST_PAD - EPS);
      expect(worldX(BASE_WIDTH, z), `east edge z=${z}`).toBeLessThanOrEqual(WORLD_WIDTH + EPS);
    }
    expect([round(west, 6), round(east, 6)]).toEqual([WEST_PAD, WORLD_WIDTH]);
  });

  it('pulls the far north and south edges in by a margin', () => {
    expect(point({ x: worldX(0, 0), z: worldX(BASE_WIDTH, BASE_DEPTH) })).toEqual([192, 1014]);
    expect(round(worldX(0, 238), 6)).toBe(WEST_PAD);
    expect(round(worldX(BASE_WIDTH, 238), 6)).toBe(WORLD_WIDTH);
  });

  it('always increases with x on every row', () => {
    for (let z = 0; z <= BASE_DEPTH; z++) {
      let previous = worldX(0, z);
      for (let x = 1; x <= BASE_WIDTH; x++) {
        const next = worldX(x, z);
        if (!(next > previous)) throw new Error(`worldX is not increasing at x=${x}, z=${z}`);
        previous = next;
      }
    }
  });

  it('round-trips through authoredX on every row', () => {
    let worst = 0;
    for (let z = 0; z <= BASE_DEPTH; z++) {
      for (let x = 0; x <= BASE_WIDTH; x += 2) worst = Math.max(worst, Math.abs(authoredX(worldX(x, z), z) - x));
    }
    expect(worst).toBeLessThan(1e-9);
  });

  it('uses the row of floor(z), clamped to the map, so rows repeat beyond the north and south edges', () => {
    expect(worldX(100, 37.9)).toBe(worldX(100, 37));
    expect(worldX(100, -5)).toBe(worldX(100, 0));
    expect(worldX(100, 9999)).toBe(worldX(100, BASE_DEPTH));
  });

  it('is the legacy 854-wide projection shifted east by the western strip', () => {
    for (const [x, z] of [[0, 0], [100, 100], [219, 242], [431.5, 17.25], [512, 476]]) {
      expect(worldX(x, z)).toBe(legacyWorldX(x, z) + WEST_PAD);
      expect(legacyAuthoredX(legacyWorldX(x, z), z)).toBeCloseTo(x, 9);
    }
  });

  it('pins a grid of projected positions', () => {
    // One digest over worldX on a 4-tile grid. Behaviour changed if this moves: every prop, NPC and monster
    // placed through worldX would shift. If intended, update the pin and say so in the commit message.
    const hasher = new Hasher();
    for (let z = 0; z <= BASE_DEPTH; z += 4) for (let x = 0; x <= BASE_WIDTH; x += 4) hasher.num(worldX(x, z), 1000);
    expect(hasher.hex()).toBe('d1b722a96f714246');
    expect([[100, 100], [256, 238], [28, 228], [406, 110], [344, 342], [254, 380], [60, 440]].map(([x, z]) => [round(worldX(x, z), 3), round(worldZ(z), 3)]))
      .toEqual([[394.216, 97.543], [577, 234], [231.401, 224], [941.596, 106], [758.832, 340], [581.109, 378], [275.724, 488.805]]);
  });

  it('projects roam bounds using the row through the middle of the box', () => {
    const box = { minX: 28, maxX: 160, minZ: 214, maxZ: 278 };
    const projected = worldBounds(box);
    expect(projected).toEqual({ minZ: worldZ(214), maxZ: worldZ(278), minX: worldX(28, 246), maxX: worldX(160, 246) });
    expect([projected.minX, projected.maxX, projected.minZ, projected.maxZ].map((v) => round(v, 3))).toEqual([231.401, 477.648, 210, 274]);
    const legacy = legacyWorldBounds(box);
    expect(projected.minX - legacy.minX).toBeCloseTo(WEST_PAD, 9);
    expect(projected.maxX - legacy.maxX).toBeCloseTo(WEST_PAD, 9);
    expect([legacy.minZ, legacy.maxZ]).toEqual([projected.minZ, projected.maxZ]);
  });
});

describe('migrating saved positions between layouts', () => {
  it('layout 4 (the 854-wide world) only shifts east by the western strip', () => {
    expect(migrateWorldPosition(134.5, 236, 4)).toEqual({ x: 310.5, z: 236 });
    expect(migrateWorldPosition(0, 0, 4)).toEqual({ x: WEST_PAD, z: 0 });
    expect(migrateWorldPosition(LEGACY_WORLD_WIDTH, WORLD_DEPTH, 4)).toEqual({ x: WORLD_WIDTH, z: WORLD_DEPTH });
  });

  it('layouts 0 and 1 (authored coordinates) are projected like the map itself', () => {
    for (const layout of [0, 1]) {
      for (const [x, z] of [[134.5, 236], [100, 100], [0, 0], [500, 400], [219, 242]]) {
        expect(migrateWorldPosition(x, z, layout), `layout ${layout} (${x}, ${z})`).toEqual({ x: worldX(x, z), z: worldZ(z) });
      }
    }
    expect(point(migrateWorldPosition(134.5, 236, 0))).toEqual([443.601, 232]);
  });

  it('pins positions migrated from the widened layouts 2 and 3', () => {
    // Behaviour changed if these move: old saves would load somewhere else. If intended, update the pins and
    // say so in the commit message.
    const samples: Array<[number, number]> = [[134.5, 236], [100, 100], [657, 242], [500, 400], [900, 60], [1200, 300]];
    expect(samples.map(([x, z]) => point(migrateWorldPosition(x, z, 2)))).toEqual([
      [200.073, 232], [145.242, 97.543], [540, 238], [450.116, 406.366], [775.998, 62], [827.939, 296],
    ]);
    expect(samples.map(([x, z]) => point(migrateWorldPosition(x, z, 3)))).toEqual([
      [173.35, 180], [62.847, 70], [540, 186], [462.728, 293.36], [773.938, 30], [874.158, 244],
    ]);
  });

  it('keeps a hero standing on the north–south road on the road, from every old layout', () => {
    // Authored x 219 was x 657 in the tripled layouts 2 and 3, and is x 540 today.
    for (const z of [20, 120, 242, 300, 450]) {
      expect(migrateWorldPosition(219, z, 0).x).toBeCloseTo(540, 9);
      expect(migrateWorldPosition(657, z, 2).x).toBeCloseTo(540, 9);
      expect(migrateWorldPosition(657, z, 3).x).toBeCloseTo(540, 9);
    }
    expect(migrateWorldPosition(364, 242, 4).x).toBe(540);
  });

  it('layout 3 undoes its own taller depth before projecting', () => {
    // Layout 3 anchors: authored z 109 was z 161 and authored z 281 was z 333.
    expect(migrateWorldPosition(657, 161, 3).z).toBeCloseTo(worldZ(109), 9);
    expect(migrateWorldPosition(657, 333, 3).z).toBeCloseTo(worldZ(281), 9);
    expect(migrateWorldPosition(657, 1010, 3).z).toBeCloseTo(WORLD_DEPTH, 9);
    expect(migrateWorldPosition(657, 0, 3).z).toBe(0);
  });

  it('preserves west-to-east and north-to-south order on every old layout', () => {
    for (const layout of [0, 1, 2, 3, 4]) {
      for (const z of [10, 150, 242, 330, 470]) {
        let previous = migrateWorldPosition(0, z, layout);
        for (let x = 8; x <= 1500; x += 8) {
          const next = migrateWorldPosition(x, z, layout);
          if (!(next.x > previous.x)) throw new Error(`layout ${layout}: x order lost at x=${x}, z=${z}`);
          expect(next.z).toBe(previous.z);
          previous = next;
        }
      }
      for (let z = 4; z <= 470; z += 4) {
        expect(migrateWorldPosition(300, z, layout).z, `layout ${layout} z=${z}`).toBeGreaterThan(migrateWorldPosition(300, z - 4, layout).z);
      }
    }
  });

  it('lands every in-range position from layouts 0, 1 and 4 inside the world and east of the western strip', () => {
    const ranges: Array<[number, number, number]> = [[0, BASE_WIDTH, BASE_DEPTH], [1, BASE_WIDTH, BASE_DEPTH], [4, LEGACY_WORLD_WIDTH, WORLD_DEPTH]];
    for (const [layout, width, depth] of ranges) {
      for (let zi = 0; zi <= 40; zi++) for (let xi = 0; xi <= 40; xi++) {
        const moved = migrateWorldPosition(width * xi / 40, depth * zi / 40, layout);
        const label = `layout ${layout} (${xi}, ${zi})`;
        expect(moved.x, label).toBeGreaterThanOrEqual(WEST_PAD - EPS);
        expect(moved.x, label).toBeLessThanOrEqual(WORLD_WIDTH + EPS);
        expect(moved.z, label).toBeGreaterThanOrEqual(-EPS);
        expect(moved.z, label).toBeLessThanOrEqual(WORLD_DEPTH + EPS);
      }
    }
  });

  it('returns finite numbers for any finite input, even far outside the map', () => {
    for (const layout of [0, 1, 2, 3, 4]) {
      for (const [x, z] of [[-50, -50], [5000, 5000], [-1e6, 3], [3, 1e6], [0.0001, 475.9999]]) {
        const moved = migrateWorldPosition(x, z, layout);
        expect(Number.isFinite(moved.x) && Number.isFinite(moved.z), `layout ${layout} (${x}, ${z})`).toBe(true);
      }
    }
    expect(point(migrateWorldPosition(-50, -50, 0))).toEqual([84.017, -55.556]);
    expect(point(migrateWorldPosition(5000, 5000, 4))).toEqual([5176, 5000]);
  });

  it('is not a no-op for the current layout: callers must check the layout first', () => {
    // Suspicious: layout 5 (and any future number) falls through to the layout-3 formula. GameWorld.applySavePayload
    // only calls this when the saved layout is below WORLD_LAYOUT, which is the guard that makes loading
    // idempotent (pinned as a save round trip in world.save.test.ts).
    expect(migrateWorldPosition(310.5, 236, WORLD_LAYOUT)).not.toEqual({ x: 310.5, z: 236 });
    expect(migrateWorldPosition(310.5, 236, WORLD_LAYOUT)).toEqual(migrateWorldPosition(310.5, 236, 3));
    expect(migrateWorldPosition(310.5, 236, 6)).toEqual(migrateWorldPosition(310.5, 236, 3));
  });

  it('is not idempotent by itself: migrating an already migrated layout-4 position shifts it again', () => {
    const once = migrateWorldPosition(134.5, 236, 4);
    expect(migrateWorldPosition(once.x, once.z, 4)).toEqual({ x: 134.5 + 2 * WEST_PAD, z: 236 });
  });

  it('passes a non-finite x or an infinite z through, and throws on a NaN z', () => {
    expect(migrateWorldPosition(Number.NaN, 5, 0).x).toBeNaN();
    expect(migrateWorldPosition(Number.POSITIVE_INFINITY, 5, 0).x).toBe(Number.POSITIVE_INFINITY);
    expect(migrateWorldPosition(Number.NaN, 5, 4)).toEqual({ x: Number.NaN, z: 5 });
    expect(migrateWorldPosition(5, Number.NaN, 4)).toEqual({ x: 5 + WEST_PAD, z: Number.NaN });
    // An infinite z uses the last row for x and stays infinite.
    const far = migrateWorldPosition(5, Number.POSITIVE_INFINITY, 2);
    expect([Number.isFinite(far.x), far.z]).toEqual([true, Number.POSITIVE_INFINITY]);
    // BUG: a NaN z picks row NaN, which does not exist, and the projection throws a TypeError instead of returning
    // NaN or a fallback. applySavePayload checks Number.isFinite before migrating, but worldX/authoredX (and so
    // getZoneInfoAt, see map.rules.test.ts) throw for any caller that passes a NaN z.
    expect(() => migrateWorldPosition(5, Number.NaN, 0)).toThrow(TypeError);
    expect(() => migrateWorldPosition(Number.NaN, Number.NaN, 3)).toThrow(TypeError);
    expect(() => worldX(5, Number.NaN)).toThrow(TypeError);
    expect(() => authoredX(5, Number.NaN)).toThrow(TypeError);
  });
});
