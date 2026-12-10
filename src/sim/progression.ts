import type { PlayerClass, StatAllocation } from './types.ts';

export const MAX_LEVEL = 100;
export const HP_PER_LEVEL = 8;
export const MP_PER_LEVEL = 5;
export const AP_PER_LEVEL = 3;
export const SP_PER_LEVEL = 3;
export const MAX_SKILL_LEVEL = 10;
export const SKILL_UNLOCK_LEVELS = [1, 4, 7, 10] as const;

export function xpForNextLevel(level: number): number {
  if (level >= MAX_LEVEL) return 0;
  const decadeMultiplier = 2 ** Math.floor((level - 1) / 10);
  return Math.round(75 * level ** 1.32 * decadeMultiplier);
}

export function startingStats(className: PlayerClass): StatAllocation {
  return {
    str: className === 'Warrior' ? 6 : 2,
    dex: className === 'Archer' ? 6 : 2,
    int: className === 'Mage' ? 6 : 2,
    luk: 3,
    cdr: 2,
  };
}

export function levelBudget(level: number, className: PlayerClass) {
  return {
    ap: 3 + (level - 1) * AP_PER_LEVEL,
    sp: 1 + (level - 1) * SP_PER_LEVEL,
    baseMaxHp: 20 + (level - 1) * HP_PER_LEVEL,
    baseMaxMp: (className === 'Mage' ? 50 : 40) + (level - 1) * MP_PER_LEVEL,
  };
}

// Trim only what cannot fit. Largest remainders preserve the player's allocation ratios.
function fitAllocations(values: number[], budget: number): number[] {
  const spent = values.reduce((sum, value) => sum + value, 0);
  if (spent <= budget) return values;
  const shares = values.map((value) => value * budget / spent);
  const result = shares.map(Math.floor);
  const rank = shares.map((share, index) => ({ index, remainder: share - result[index] }));
  rank.sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  const unassigned = budget - result.reduce((sum, value) => sum + value, 0);
  for (const { index } of rank.slice(0, unassigned)) result[index]++;
  return result;
}

interface SavedAllocations {
  className: PlayerClass;
  stats: StatAllocation;
  skillLevels: readonly number[];
}

export function reallocateForLevel(save: SavedAllocations, level: number, className: PlayerClass) {
  const previousBase = startingStats(save.className);
  const nextBase = startingStats(className);
  const budget = levelBudget(level, className);
  const keys = Object.keys(nextBase) as (keyof StatAllocation)[];
  const investment = keys.map((key) => Math.max(0, Math.floor(Number(save.stats?.[key]) || previousBase[key]) - previousBase[key]));
  const statPoints = fitAllocations(investment, budget.ap);
  const stats = { ...nextBase };
  keys.forEach((key, index) => { stats[key] += statPoints[index]; });

  const skillPoints = fitAllocations(SKILL_UNLOCK_LEVELS.map((unlock, slot) =>
    level < unlock ? 0 : Math.max(0, Math.min(MAX_SKILL_LEVEL, Math.floor(Number(save.skillLevels?.[slot]) || 1)) - 1)
  ), budget.sp);
  return {
    stats,
    skillLevels: skillPoints.map((points) => points + 1) as [number, number, number, number],
    ap: budget.ap - statPoints.reduce((sum, points) => sum + points, 0),
    sp: budget.sp - skillPoints.reduce((sum, points) => sum + points, 0),
  };
}
