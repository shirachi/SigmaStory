import type { PlayerClass, StatAllocation } from './types.ts';

export const MAX_LEVEL = 100;
export const HP_PER_LEVEL = 8;
export const MP_PER_LEVEL = 5;
export const AP_PER_LEVEL = 3;
export const SP_PER_LEVEL = 3;
export const MAX_SKILL_LEVEL = 10;
export const SKILL_UNLOCK_LEVELS = [1, 4, 7, 10] as const;

// ---- Per-job skill points (MapleStory style) ----
// Every job tier has its own four skill ranks and its own unspent SP pool. A skill starts at rank 0 (locked) and is
// learned by putting a point into it; a tab holds at most 4 × MAX_SKILL_LEVEL = 40 points.

/** Most points one job tab can hold: four skills at MAX_SKILL_LEVEL. */
export const MAX_TIER_SP = 4 * MAX_SKILL_LEVEL;
/** Job tiers that have skills. The 4th tier is reserved: it banks SP but has no skills yet. */
export const SKILL_TIERS = 3;
/**
 * Level at which each job tier opens: 1st, 2nd, 3rd and the reserved 4th. The 2nd and 3rd mirror SECOND_JOB_LEVEL and
 * THIRD_JOB_LEVEL in data/items.ts (kept here so the server can import this file without the item tables).
 */
export const JOB_TIER_LEVELS = [1, 15, 30, 60] as const;

export type SlotRanks = [number, number, number, number];
/** Skill ranks per job tier: index 0 = 1st job … 3 = reserved 4th job; inner index = skill slot. */
export type TierRanks = [SlotRanks, SlotRanks, SlotRanks, SlotRanks];
/** Unspent SP per job tier (same indexing as TierRanks). */
export type TierSp = [number, number, number, number];
export interface SkillTree { skillRanks: TierRanks; tierSp: TierSp }

export function totalSpForLevel(level: number): number {
  return 1 + (clampLevel(level) - 1) * SP_PER_LEVEL;
}

/**
 * SP a hero of this level has earned in each job tier. The earning rule: SP fills the job tabs in order, 40 each.
 * The 1 SP at Lv.1 plus 3 per level fill the 1st job exactly at Lv.14; Lv.15+ then fills the 2nd job (full at Lv.28),
 * the next points are banked for the 3rd job (full at Lv.41), and everything after that is banked for the reserved
 * 4th job. The four pools always add up to the old single-pool budget, so no earned point is ever lost.
 */
export function tierSpBudget(level: number): TierSp {
  const total = totalSpForLevel(level);
  const fill = (tier: number) => Math.max(0, Math.min(MAX_TIER_SP, total - tier * MAX_TIER_SP));
  return [fill(0), fill(1), fill(2), Math.max(0, total - SKILL_TIERS * MAX_TIER_SP)];
}

/** Level a hero needs before putting points into this tier's skill slot (1st job slots open at Lv.1/4/7/10). */
export function skillRankReqLevel(tier: number, slot: number): number {
  return tier <= 1 ? SKILL_UNLOCK_LEVELS[slot] ?? 1 : JOB_TIER_LEVELS[tier - 1] ?? Infinity;
}

/** Whether a hero of this level may hold ranks in the tier's slot. The reserved 4th tier never can. */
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

/**
 * Trim wanted ranks to a budget: every wanted slot first keeps rank 1 (slot 0, the basic attack, first) so a skill
 * that was usable stays usable, then the rest is shared by largest remainder to keep the player's ratios.
 */
function fitRanks(wanted: readonly number[], budget: number): number[] {
  if (sum(wanted) <= budget) return [...wanted];
  const result = wanted.map(() => 0);
  let left = budget;
  wanted.forEach((rank, slot) => { if (rank > 0 && left > 0) { result[slot] = 1; left--; } });
  const extra = fitAllocations(wanted.map((rank, slot) => Math.max(0, rank - result[slot])), left);
  return result.map((rank, slot) => rank + extra[slot]);
}

/**
 * Put the wanted ranks into a hero of this level: slots the level cannot use are dropped, each tier is trimmed to its
 * budget, and the remainder of every tier's budget becomes its unspent SP.
 */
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

/** A brand-new hero: the Lv.1 SP is already in the 1st job's basic attack, so they can fight at once. */
export function starterSkillTree(): SkillTree {
  return placeSkillRanks(1, [[1, 0, 0, 0]]);
}

const isRankRow = (row: unknown) => Array.isArray(row) && row.length === 4 && row.every((v) => Number.isFinite(Number(v)));
const isRankGrid = (grid: unknown): grid is unknown[][] => Array.isArray(grid) && grid.length >= 1 && grid.length <= 4 && grid.every(isRankRow);

interface SkillSaveFields {
  level: number;
  /** Per-tier shape. */
  skillRanks?: unknown;
  tierSp?: unknown;
  /** Legacy flat [r0, r1, r2, r3] shared by every tier, or the stored { ranks, sp } object. */
  skillLevels?: unknown;
  /** Legacy single SP pool (ignored once per-tier pools exist). */
  sp?: unknown;
}

/**
 * Read any saved skill data into per-tier ranks and pools. Idempotent, shared by the client and the server.
 * - Per-tier saves (`skillRanks` + `tierSp`, or the stored `{ ranks, sp }`) keep their ranks and pools; ranks the
 *   level cannot hold are refunded to their tier, and the 1st job's basic attack is never left unlearned.
 * - Legacy saves (one flat `skillLevels` shared by every tier and one `sp` pool) are migrated: every earned point is
 *   refunded into the per-tier pools by level, then the old ranks are re-applied to every tier the hero has unlocked
 *   (trimmed to that tier's budget, keeping rank 1 on every skill that was usable). Old rank 1 was free; it costs 1 now.
 */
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
    // Every legacy skill started at rank 1, so each one the level allowed was usable.
    const legacy: unknown[] = save.skillLevels;
    const old = [0, 1, 2, 3].map((slot) => Math.max(1, clampRank(legacy[slot])));
    return placeSkillRanks(level, [old, old, old]);
  }
  return placeSkillRanks(level, [[1, 0, 0, 0]]);
}

/** Save/API fields for a skill tree; `sp` is the total unspent SP, kept for older readers and the admin list. */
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
    /** Total SP earned by this level; tierSp splits it into the per-job pools. */
    sp: totalSpForLevel(level),
    tierSp: tierSpBudget(level),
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

  // Skills: every tier keeps the ranks that fit the new level's per-tier budget; the rest of each budget is unspent.
  const skills = placeSkillRanks(level, normalizeSkillTree(save).skillRanks);
  return {
    stats,
    ...skillTreeSaveFields(skills),
    ap: budget.ap - sum(statPoints),
  };
}
