import { vi } from 'vitest';

/**
 * The simulation still calls Math.random(), performance.now() and window.localStorage (legacy, see the
 * Architecture Constitution). Every unit test that runs simulation code installs these stubs first, so a pinned
 * value is identical on every run and on every machine.
 *
 * `vitest.config.ts` sets `restoreMocks: true`, which removes spies before each test: install the stubs inside
 * `beforeEach` (or the test itself), never only in `beforeAll`.
 */

/** Small seeded generator. Returns values in [0, 1), never exactly 1. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULT_SEED = 0x51a3a;

/** Replaces Math.random with a seeded stream until the test ends. */
export function seedRandom(seed: number = DEFAULT_SEED) {
  return vi.spyOn(Math, 'random').mockImplementation(mulberry32(seed));
}

/** Replaces Math.random with a repeating list of values (each must be in [0, 1)). */
export function fixedRandom(...values: number[]) {
  let index = 0;
  return vi.spyOn(Math, 'random').mockImplementation(() => values[index++ % values.length]);
}

/** A hand-driven replacement for performance.now(). */
export interface FakeClock {
  /** Current fake time in milliseconds. */
  now(): number;
  advance(ms: number): void;
  set(ms: number): void;
}

/**
 * Replaces performance.now() until the test ends. Starts well above the 1200 ms toast throttle in player.ts,
 * so the first warning of a test is never swallowed by a throttle left over from module load (time 0).
 */
export function fakeClock(startMs = 1_000_000): FakeClock {
  let ms = startMs;
  vi.spyOn(performance, 'now').mockImplementation(() => ms);
  return {
    now: () => ms,
    advance: (delta) => { ms += delta; },
    set: (value) => { ms = value; },
  };
}

/** An in-memory save slot standing in for window.localStorage. Undo with `vi.unstubAllGlobals()`. */
export function stubSaveSlot(): Map<string, string> {
  const values = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, String(value)); },
      removeItem: (key: string) => { values.delete(key); },
    },
  });
  return values;
}
