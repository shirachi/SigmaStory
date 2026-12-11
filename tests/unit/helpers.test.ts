import { describe, expect, it } from 'vitest';
import type { GameMap } from '../../src/sim/types';
import { fakeClock, fixedRandom, mulberry32, seedRandom } from './helpers/determinism';
import { Hasher, hashLines, round } from './helpers/hash';
import { canonical, fingerprintMap, fingerprintQueries } from './helpers/mapFingerprint';
import { addProp, setTile, tinyMap } from './helpers/tinyMap';

// The guardrail tests lean on these helpers: a seeded random stream, a stable hash and the map fingerprint.
// If one of them changes, every pin built on it moves. This file says so first, and proves that the
// fingerprint notices what it must notice and ignores what it must ignore.
//
// When a pin here fails: a test helper changed, not the game. If intended, re-pin every hash and trace built on
// it (tests/unit/pins/) and say so in the commit message.

const changedSections = (before: GameMap, after: GameMap) => {
  const a = fingerprintMap(before).sections;
  const b = fingerprintMap(after).sections;
  return Object.keys(a).filter((key) => a[key as keyof typeof a] !== b[key as keyof typeof b]).sort();
};

function yard(): GameMap {
  const map = tinyMap(16, 16);
  addProp(map, 'rock', 4, 4, { id: 'rock-a', standable: true });
  addProp(map, 'tree', 9, 6, { id: 'tree-a' });
  addProp(map, 'dummy', 12, 12, { id: 'dummy-a' });
  return map;
}

describe('seeded random and fake clock', () => {
  it('gives the same stream for the same seed (the stream every pinned roll depends on)', () => {
    const next = mulberry32(12345);
    expect([next(), next(), next()].map((value) => round(value, 6))).toEqual([0.979728, 0.306752, 0.484205]);
    const again = mulberry32(12345);
    expect(round(again(), 6)).toBe(0.979728);
    expect(mulberry32(12346)()).not.toBe(mulberry32(12345)());
  });

  it('stays inside [0, 1)', () => {
    const next = mulberry32(7);
    for (let i = 0; i < 5000; i++) {
      const value = next();
      expect(value >= 0 && value < 1).toBe(true);
    }
  });

  it('replaces Math.random and performance.now until the test ends', () => {
    seedRandom(12345);
    expect(round(Math.random(), 6)).toBe(0.979728);
    fixedRandom(0.25, 0.75);
    expect([Math.random(), Math.random(), Math.random()]).toEqual([0.25, 0.75, 0.25]);
    const clock = fakeClock(5000);
    clock.advance(250);
    expect(performance.now()).toBe(5250);
  });

  it('gives Math.random and the clock back to the next test', () => {
    const rolls = new Set(Array.from({ length: 8 }, () => Math.random()));
    expect(rolls.size).toBeGreaterThan(1);
    expect(performance.now()).not.toBe(5250);
  });
});

describe('hashing', () => {
  it('is stable (every pinned hash depends on it)', () => {
    expect(new Hasher().int(1).num(2.5).bool(true).str('sigma').hex()).toBe('18075956c7fd4081');
    expect(hashLines(['a', 'b'])).toBe('0f336fe46098bd4a');
  });

  it('tells apart values, order and line boundaries', () => {
    expect(hashLines(['a', 'b'])).not.toBe(hashLines(['b', 'a']));
    expect(hashLines(['ab', 'c'])).not.toBe(hashLines(['a', 'bc']));
    expect(new Hasher().num(1.0004).hex()).toBe(new Hasher().num(1.0001).hex()); // rounded to 3 decimals
    expect(new Hasher().num(1.001).hex()).not.toBe(new Hasher().num(1.002).hex());
  });

  it('writes objects with sorted keys and rounded numbers', () => {
    expect(canonical({ b: 1.23456, a: [true, null, 'x'] })).toBe(canonical({ a: [true, null, 'x'], b: 1.2346 }));
  });
});

describe('map fingerprint', () => {
  it('is the same for the same map and for the same props listed in another order', () => {
    const shuffled = yard();
    shuffled.props.reverse();
    expect(changedSections(yard(), yard())).toEqual([]);
    expect(changedSections(yard(), shuffled)).toEqual([]);
  });

  it('notices a prop that moved, grew, lost its collision or went missing', () => {
    const edits: Array<(map: GameMap) => void> = [
      (map) => { map.props[0].x += 0.5; },
      (map) => { map.props[1].height += 0.25; },
      (map) => { map.props[1].solid = false; },
      (map) => { map.props[0].standable = false; },
      (map) => { map.props.pop(); },
    ];
    for (const edit of edits) {
      const after = yard();
      edit(after);
      const changed = changedSections(yard(), after);
      expect(changed).toContain('props');
      expect(changed).toContain('all');
      expect(changed).not.toContain('tiles');
    }
  });

  it('notices one tile that changed height, surface or walkability', () => {
    const edits: Array<Parameters<typeof setTile>[3]> = [{ height: 0.05 }, { surface: 'water' }, { walkable: false }];
    for (const change of edits) {
      const after = yard();
      setTile(after, 7, 9, change);
      const changed = changedSections(yard(), after);
      expect(changed).toContain('tiles');
      expect(changed).not.toContain('props');
    }
  });

  it('sees collision changes through the query grid too', () => {
    const after = yard();
    addProp(after, 'crate', 6, 9, { id: 'crate-new' });
    const a = fingerprintQueries(yard(), 1);
    const b = fingerprintQueries(after, 1);
    expect(b.blocked).not.toBe(a.blocked);
  });
});
