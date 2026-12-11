import { xpForNextLevel, levelBudget } from '../../../src/sim/progression';
import { createInitialPlayer, recalcPlayerDerivedStats } from '../../../src/sim/player';
import type { TierRanks } from '../../../src/sim/progression';
import type { GameMap, PlayerClass, PlayerState } from '../../../src/sim/types';

export { IDLE } from './trace';

export const CLASSES: readonly PlayerClass[] = ['Warrior', 'Mage', 'Archer'];

/**
 * `createInitialPlayer` only reads `map.spawn`, so hero-only tests do not need the (slow) world map.
 * Tests that step the hero through terrain must pass a real map instead.
 */
export const SPAWN_ONLY_MAP = { spawn: { x: 100, y: 0, z: 100 } } as unknown as GameMap;

/** Every skill of the three job tiers at `rank` (the reserved 4th tier stays empty). */
export function allRanks(rank: number): TierRanks {
  return [[rank, rank, rank, rank], [rank, rank, rank, rank], [rank, rank, rank, rank], [0, 0, 0, 0]];
}

/** Sets the hero's level the way levelling would: base HP/MP pools, XP target, derived stats, full HP and MP. */
export function setHeroLevel(hero: PlayerState, level: number): void {
  const budget = levelBudget(level, hero.className);
  hero.level = level;
  hero.baseMaxHp = budget.baseMaxHp;
  hero.baseMaxMp = budget.baseMaxMp;
  hero.xp = 0;
  hero.xpToNext = xpForNextLevel(level);
  recalcPlayerDerivedStats(hero);
  hero.hp = hero.maxHp;
  hero.mp = hero.maxMp;
}

/** A fresh hero. With `level`, the hero is raised to it; with `rank`, every skill is learned at that rank. */
export function makeHero(
  className: PlayerClass,
  options: { level?: number; rank?: number; map?: GameMap } = {},
): PlayerState {
  const hero = createInitialPlayer(options.map ?? SPAWN_ONLY_MAP, className);
  if (options.rank !== undefined) hero.skillRanks = allRanks(options.rank);
  if (options.level !== undefined) setHeroLevel(hero, options.level);
  return hero;
}
