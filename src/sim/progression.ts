import type { PlayerClass, StatAllocation } from './types.ts';

export const MAX_LEVEL = 100;
export const HP_PER_LEVEL = 8;
export const MP_PER_LEVEL = 5;
export const AP_PER_LEVEL = 3;
export const SP_PER_LEVEL = 3;
export const MAX_SKILL_LEVEL = 10;
export const SKILL_UNLOCK_LEVELS = [1, 4, 7, 10] as const;

export const MAX_TIER_SP = 4 * MAX_SKILL_LEVEL;
export const SKILL_TIERS = 3;
export const JOB_TIER_LEVELS = [1, 15, 30, 60] as const;

export type SlotRanks = [number, number, number, number];
export type TierRanks = [SlotRanks, SlotRanks, SlotRanks, SlotRanks];
export type TierSp = [number, number, number, number];
export interface SkillTree { skillRanks: TierRanks; tierSp: TierSp }

export function totalSpForLevel(level: number): number {
  return 1 + (clampLevel(level) - 1) * SP_PER_LEVEL;
}

export function tierSpBudget(level: number): TierSp {
  const total = totalSpForLevel(level);
  const fill = (tier: number) => Math.max(0, Math.min(MAX_TIER_SP, total - tier * MAX_TIER_SP));
  return [fill(0), fill(1), fill(2), Math.max(0, total - SKILL_TIERS * MAX_TIER_SP)];
}

export function skillRankReqLevel(tier: number, slot: number): number {
  return tier <= 1 ? SKILL_UNLOCK_LEVELS[slot] ?? 1 : JOB_TIER_LEVELS[tier - 1] ?? Infinity;
}

export function canRankSkill(level: number, tier: number, slot: number): boolean {
  return tier >= 1 && tier <= SKILL_TIERS && slot >= 0 && slot < 4 && level >= skillRankReqLevel(tier, slot);
}

function clampLevel(level: number): number {
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
}

function emptyRanks(): TierRanks {
  return [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export function totalUnspentSp(tierSp: readonly number[]): number {
  return sum(tierSp);
}

function fitRanks(wanted: readonly number[], budget: number): number[] {
  if (sum(wanted) <= budget) return [...wanted];
  const result = wanted.map(() => 0);
  let left = budget;
  wanted.forEach((rank, slot) => { if (rank > 0 && left > 0) { result[slot] = 1; left--; } });
  const extra = fitAllocations(wanted.map((rank, slot) => Math.max(0, rank - result[slot])), left);
  return result.map((rank, slot) => rank + extra[slot]);
}

export function placeSkillRanks(level: number, wanted: readonly (readonly number[])[]): SkillTree {
  const budget = tierSpBudget(level);
  const skillRanks = emptyRanks();
  const tierSp = [...budget] as TierSp;
  for (let t = 0; t < SKILL_TIERS; t++) {
    const want = [0, 1, 2, 3].map((slot) => canRankSkill(level, t + 1, slot) ? clampRank(wanted[t]?.[slot]) : 0);
    const ranks = fitRanks(want, budget[t]);
    skillRanks[t] = ranks as SlotRanks;
    tierSp[t] = budget[t] - sum(ranks);
  }
  return { skillRanks, tierSp };
}

function clampRank(value: unknown): number {
  return Math.max(0, Math.min(MAX_SKILL_LEVEL, Math.floor(Number(value) || 0)));
}

export function starterSkillTree(): SkillTree {
  return placeSkillRanks(1, [[1, 0, 0, 0]]);
}

const isRankRow = (row: unknown) => Array.isArray(row) && row.length === 4 && row.every((v) => Number.isFinite(Number(v)));
const isRankGrid = (grid: unknown): grid is unknown[][] => Array.isArray(grid) && grid.length >= 1 && grid.length <= 4 && grid.every(isRankRow);

interface SkillSaveFields {
  level: number;
  skillRanks?: unknown;
  tierSp?: unknown;
  skillLevels?: unknown;
  sp?: unknown;
}

export function normalizeSkillTree(save: SkillSaveFields): SkillTree {
  const level = clampLevel(save.level);
  const stored = save.skillLevels && typeof save.skillLevels === 'object' && !Array.isArray(save.skillLevels)
    ? save.skillLevels as { ranks?: unknown; sp?: unknown }
    : null;
  const grid = isRankGrid(save.skillRanks) ? save.skillRanks : isRankGrid(stored?.ranks) ? stored.ranks : null;
  if (grid) {
    const pools = Array.isArray(save.tierSp) ? save.tierSp : Array.isArray(stored?.sp) ? stored.sp : [];
    const skillRanks = emptyRanks();
    const tierSp = [0, 1, 2, 3].map((t) => Math.max(0, Math.floor(Number(pools[t]) || 0))) as TierSp;
    for (let t = 0; t < 4; t++) for (let slot = 0; slot < 4; slot++) {
      const rank = clampRank(grid[t]?.[slot]);
      if (canRankSkill(level, t + 1, slot)) skillRanks[t][slot] = rank;
      else tierSp[t] += rank;
    }
    if (skillRanks[0][0] < 1) {
      skillRanks[0][0] = 1;
      tierSp[0] = Math.max(0, tierSp[0] - 1);
    }
    return { skillRanks, tierSp };
  }
  if (Array.isArray(save.skillLevels) && save.skillLevels.length > 0) {
    const legacy: unknown[] = save.skillLevels;
    const old = [0, 1, 2, 3].map((slot) => Math.max(1, clampRank(legacy[slot])));
    return placeSkillRanks(level, [old, old, old]);
  }
  return placeSkillRanks(level, [[1, 0, 0, 0]]);
}

export function skillTreeSaveFields(tree: SkillTree): SkillTree & { sp: number } {
  return {
    skillRanks: tree.skillRanks.map((row) => [...row]) as TierRanks,
    tierSp: [...tree.tierSp] as TierSp,
    sp: totalUnspentSp(tree.tierSp),
  };
}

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
    sp: totalSpForLevel(level),
    tierSp: tierSpBudget(level),
    baseMaxHp: 20 + (level - 1) * HP_PER_LEVEL,
    baseMaxMp: (className === 'Mage' ? 50 : 40) + (level - 1) * MP_PER_LEVEL,
  };
}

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
  level: number;
  stats: StatAllocation;
  skillRanks?: unknown;
  tierSp?: unknown;
  skillLevels?: unknown;
  sp?: unknown;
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

  const skills = placeSkillRanks(level, normalizeSkillTree(save).skillRanks);
  return {
    stats,
    ...skillTreeSaveFields(skills),
    ap: budget.ap - sum(statPoints),
  };
}
