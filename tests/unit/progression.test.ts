import { describe, expect, it } from 'vitest';
import {
  AP_PER_LEVEL, JOB_TIER_LEVELS, MAX_LEVEL, MAX_SKILL_LEVEL, MAX_TIER_SP, SKILL_TIERS, SKILL_UNLOCK_LEVELS, SP_PER_LEVEL,
  canRankSkill, levelBudget, normalizeSkillTree, placeSkillRanks, reallocateForLevel, skillRankReqLevel,
  skillTreeSaveFields, starterSkillTree, startingStats, tierSpBudget, totalSpForLevel, totalUnspentSp, xpForNextLevel,
} from '../../src/sim/progression';
import type { SkillTree } from '../../src/sim/progression';
import { SECOND_JOB_LEVEL, THIRD_JOB_LEVEL } from '../../src/data/items';
import { CLASSES } from './helpers/hero';
// Characterization tests for src/sim/progression.ts (EXP curve, AP/SP budgets, per-job skill ranks, save migration).
// A pinned number that changes means behaviour changed; if intended, update the pin and say so in the commit message.
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
/** Every skill point a tree holds: spent ranks plus unspent pools. */
const treePoints = (tree: SkillTree) => sum(tree.skillRanks.flat()) + sum(tree.tierSp);
const FULL = [10, 10, 10, 10];
const NONE = [0, 0, 0, 0];

describe('EXP curve', () => {
  it('needs more EXP for every next level from 1 to 99', () => {
    for (let level = 2; level < MAX_LEVEL; level++) {
      expect(xpForNextLevel(level), `Lv.${level}`).toBeGreaterThan(xpForNextLevel(level - 1));
    }
  });

  it('is a positive whole number below the cap and 0 at the cap', () => {
    for (let level = 1; level < MAX_LEVEL; level++) {
      const xp = xpForNextLevel(level);
      expect(Number.isInteger(xp) && xp > 0, `Lv.${level}`).toBe(true);
    }
    expect(xpForNextLevel(MAX_LEVEL)).toBe(0);
    expect(xpForNextLevel(MAX_LEVEL + 1)).toBe(0);
  });

  it('pins the curve at the levels the budgets are checked at', () => {
    const pinned = [1, 2, 9, 10, 11, 14, 15, 20, 21, 28, 30, 41, 50, 90, 99].map((level) => [level, xpForNextLevel(level)]);
    expect(pinned).toEqual([
      [1, 600], [2, 816], [9, 3097], [10, 3525], [11, 3980], [14, 5520], [15, 6080], [20, 9520], [21, 10130],
      [28, 16610], [30, 18880], [41, 34090], [50, 50800], [90, 187600], [99, 237000],
    ]);
  });

  it('matches every 10-level bracket boundary in the reference XP table', () => {
    const brackets = [
      [1, 10, 600, 3525], [11, 20, 3980, 9520], [21, 30, 10130, 18880], [31, 40, 19770, 32400], [41, 50, 34090, 50800],
      [51, 60, 53050, 74800], [61, 70, 77700, 105120], [71, 80, 108730, 142480], [81, 90, 146890, 187600], [91, 99, 192890, 237000],
    ];
    for (const [start, end, xpStart, xpEnd] of brackets) {
      expect(xpForNextLevel(start), `Lv.${start}`).toBe(xpStart);
      expect(xpForNextLevel(end), `Lv.${end}`).toBe(xpEnd);
    }
  });

  it('takes 7,299,830 EXP in total to reach Lv.100', () => {
    let total = 0;
    for (let level = 1; level < MAX_LEVEL; level++) total += xpForNextLevel(level);
    expect(total).toBe(7_299_830);
  });

  it('does not guard levels below 1', () => {
    expect(xpForNextLevel(0)).toBe(0);
    // BUG: a negative level raises a negative base to a fractional power and returns NaN instead of a number.
    // Nothing in the game passes a level below 1 today (heroes start at 1); a caller that did would get NaN EXP.
    expect(xpForNextLevel(-5)).toBeNaN();
    expect(xpForNextLevel(Number.NaN)).toBeNaN();
  });
});

describe('AP, HP and MP budgets by level', () => {
  it('gives 3 AP at Lv.1 and 3 more per level', () => {
    expect(AP_PER_LEVEL).toBe(3);
    const ap = [1, 14, 28, 30, 41, 90, 100].map((level) => [level, levelBudget(level, 'Warrior').ap]);
    expect(ap).toEqual([[1, 3], [14, 42], [28, 84], [30, 90], [41, 123], [90, 270], [100, 300]]);
  });

  it('gives 20 base HP at Lv.1 and 8 more per level, for every class', () => {
    for (const className of CLASSES) {
      const hp = [1, 14, 28, 30, 41, 90, 100].map((level) => levelBudget(level, className).baseMaxHp);
      expect(hp, className).toEqual([20, 124, 236, 252, 340, 732, 812]);
    }
  });

  it('gives a Mage 50 base MP at Lv.1, the others 40, and 5 more per level', () => {
    const mp = (className: 'Warrior' | 'Mage' | 'Archer') => [1, 14, 28, 30, 41, 90, 100].map((level) => levelBudget(level, className).baseMaxMp);
    expect(mp('Warrior')).toEqual([40, 105, 175, 185, 240, 485, 535]);
    expect(mp('Archer')).toEqual(mp('Warrior'));
    expect(mp('Mage')).toEqual([50, 115, 185, 195, 250, 495, 545]);
  });

  it('starts each class with 6 in its primary stat, 2 in the others, 3 LUK and 2 CDR', () => {
    expect(startingStats('Warrior')).toEqual({ str: 6, dex: 2, int: 2, luk: 3, cdr: 2 });
    expect(startingStats('Mage')).toEqual({ str: 2, dex: 2, int: 6, luk: 3, cdr: 2 });
    expect(startingStats('Archer')).toEqual({ str: 2, dex: 6, int: 2, luk: 3, cdr: 2 });
  });

  it('does not clamp the level in levelBudget, while the SP side does', () => {
    // BUG: levelBudget trusts its level. Above the cap AP, HP and MP keep growing although SP stops at Lv.100,
    // and below 1 (or NaN) they go to 0, negative or NaN. reallocateForLevel inherits this (see below).
    expect(levelBudget(101, 'Warrior')).toEqual({ ap: 303, sp: 298, tierSp: [40, 40, 40, 178], baseMaxHp: 820, baseMaxMp: 540 });
    expect(levelBudget(0, 'Warrior')).toEqual({ ap: 0, sp: 1, tierSp: [1, 0, 0, 0], baseMaxHp: 12, baseMaxMp: 35 });
    expect(levelBudget(-5, 'Warrior')).toMatchObject({ ap: -15, baseMaxHp: -28, baseMaxMp: 10 });
    const broken = levelBudget(Number.NaN, 'Warrior');
    expect([broken.ap, broken.baseMaxHp, broken.baseMaxMp]).toEqual([Number.NaN, Number.NaN, Number.NaN]);
    expect(broken.sp).toBe(1);
  });
});

describe('SP budget by level', () => {
  it('earns 1 SP at Lv.1 and 3 more per level', () => {
    expect(SP_PER_LEVEL).toBe(3);
    const sp = [1, 14, 28, 30, 41, 90, 100].map((level) => [level, totalSpForLevel(level)]);
    expect(sp).toEqual([[1, 1], [14, 40], [28, 82], [30, 88], [41, 121], [90, 268], [100, 298]]);
  });

  it('fills the job tabs in order, 40 points each, and banks the rest for the 4th job', () => {
    expect(MAX_TIER_SP).toBe(40);
    expect(MAX_TIER_SP).toBe(4 * MAX_SKILL_LEVEL);
    const pools = [1, 14, 15, 28, 30, 41, 90, 100].map((level) => [level, ...tierSpBudget(level)]);
    expect(pools).toEqual([
      [1, 1, 0, 0, 0], [14, 40, 0, 0, 0], [15, 40, 3, 0, 0], [28, 40, 40, 2, 0],
      [30, 40, 40, 8, 0], [41, 40, 40, 40, 1], [90, 40, 40, 40, 148], [100, 40, 40, 40, 178],
    ]);
  });

  it('never loses a point: the four pools always add up to the total', () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const pools = tierSpBudget(level);
      expect(sum(pools), `Lv.${level}`).toBe(totalSpForLevel(level));
      expect(pools.slice(0, SKILL_TIERS - 1).every((pool) => pool >= 0 && pool <= MAX_TIER_SP), `Lv.${level}`).toBe(true);
    }
  });

  it('never takes a point back when the hero levels up', () => {
    for (let level = 2; level <= MAX_LEVEL; level++) {
      const before = tierSpBudget(level - 1);
      tierSpBudget(level).forEach((pool, tier) => expect(pool, `Lv.${level} tier ${tier + 1}`).toBeGreaterThanOrEqual(before[tier]));
    }
  });

  it('clamps the level to 1–100 and reads junk as Lv.1', () => {
    expect(totalSpForLevel(0)).toBe(1);
    expect(totalSpForLevel(-40)).toBe(1);
    expect(totalSpForLevel(Number.NaN)).toBe(1);
    expect(totalSpForLevel(30.9)).toBe(88);
    expect(totalSpForLevel(101)).toBe(298);
    expect(totalSpForLevel(Number.POSITIVE_INFINITY)).toBe(298);
  });
});

describe('skill rank rules per job tier', () => {
  it('opens the 1st job slots at Lv.1/4/7/10 and the later tiers at Lv.15, 35 and 60', () => {
    expect([...SKILL_UNLOCK_LEVELS]).toEqual([1, 4, 7, 10]);
    expect([...JOB_TIER_LEVELS]).toEqual([1, 15, 35, 60]);
    expect(JOB_TIER_LEVELS[1]).toBe(SECOND_JOB_LEVEL);
    expect(JOB_TIER_LEVELS[2]).toBe(THIRD_JOB_LEVEL);
    expect([0, 1, 2, 3].map((slot) => skillRankReqLevel(1, slot))).toEqual([1, 4, 7, 10]);
    expect([0, 1, 2, 3].map((slot) => skillRankReqLevel(2, slot))).toEqual([15, 15, 15, 15]);
    expect([0, 1, 2, 3].map((slot) => skillRankReqLevel(3, slot))).toEqual([35, 35, 35, 35]);
    expect(skillRankReqLevel(4, 0)).toBe(60);
    expect(skillRankReqLevel(5, 0)).toBe(Number.POSITIVE_INFINITY);
  });

  it('lets a hero rank a skill only at or above its level, including the final tier at 60', () => {
    expect(canRankSkill(1, 1, 0)).toBe(true);
    expect(canRankSkill(3, 1, 1)).toBe(false);
    expect(canRankSkill(4, 1, 1)).toBe(true);
    expect(canRankSkill(9, 1, 3)).toBe(false);
    expect(canRankSkill(10, 1, 3)).toBe(true);
    expect(canRankSkill(14, 2, 0)).toBe(false);
    expect(canRankSkill(15, 2, 3)).toBe(true);
    expect(canRankSkill(34, 3, 0)).toBe(false);
    expect(canRankSkill(35, 3, 3)).toBe(true);
    expect(canRankSkill(59, 4, 0)).toBe(false);
    expect(canRankSkill(60, 4, 0)).toBe(true);
    expect(canRankSkill(100, 4, 0)).toBe(true);
    expect(canRankSkill(100, 0, 0)).toBe(false);
    expect(canRankSkill(100, 1, 4)).toBe(false);
    expect(canRankSkill(100, 1, -1)).toBe(false);
  });

  it('starts a new hero with the Lv.1 point already in the basic attack and every other skill locked', () => {
    expect(starterSkillTree()).toEqual({ skillRanks: [[1, 0, 0, 0], NONE, NONE, NONE], tierSp: [0, 0, 0, 0] });
  });

  it('holds at most 40 points per tab and 10 per skill', () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const tree = placeSkillRanks(level, [[99, 99, 99, 99], [99, 99, 99, 99], [99, 99, 99, 99], [99, 99, 99, 99]]);
      for (let tier = 0; tier < 4; tier++) {
        expect(sum(tree.skillRanks[tier]), `Lv.${level} tier ${tier + 1}`).toBeLessThanOrEqual(MAX_TIER_SP);
        expect(Math.max(...tree.skillRanks[tier]), `Lv.${level} tier ${tier + 1}`).toBeLessThanOrEqual(MAX_SKILL_LEVEL);
      }
      expect(tree.skillRanks[3], `Lv.${level}`).toEqual(level >= 60 ? FULL : NONE);
      expect(treePoints(tree), `Lv.${level}`).toBe(totalSpForLevel(level));
    }
  });

  it('drops ranks in slots the level cannot use and leaves the rest of each budget unspent', () => {
    // Lv.3: only the basic attack is open, 7 SP earned.
    expect(placeSkillRanks(3, [FULL])).toEqual({ skillRanks: [[7, 0, 0, 0], NONE, NONE, NONE], tierSp: [0, 0, 0, 0] });
    // Lv.16: the 2nd job has 6 SP; [9,1,4,0] is trimmed to it, keeping rank 1 on every skill that was usable.
    expect(placeSkillRanks(16, [[1, 1, 1, 1], [9, 1, 4, 0]])).toEqual({
      skillRanks: [[1, 1, 1, 1], [3, 1, 2, 0], NONE, NONE], tierSp: [36, 0, 0, 0],
    });
    // Lv.15: 3 SP in the 2nd job go to the first three skills, basic attack first.
    expect(placeSkillRanks(15, [FULL, FULL, FULL]).skillRanks).toEqual([FULL, [1, 1, 1, 0], NONE, NONE]);
    expect(placeSkillRanks(30, [FULL, FULL, FULL])).toEqual({ skillRanks: [FULL, FULL, NONE, NONE], tierSp: [0, 0, 8, 0] });
    expect(placeSkillRanks(35, [FULL, FULL, FULL])).toEqual({ skillRanks: [FULL, FULL, [6, 6, 6, 5], NONE], tierSp: [0, 0, 0, 0] });
  });

  it('reads junk ranks as 0 and clamps the rest to 0–10', () => {
    const tree = placeSkillRanks(100, [[-3, 'x', 4.9, 11] as unknown as number[], [null, undefined, Number.NaN, '6'] as unknown as number[]]);
    expect(tree.skillRanks).toEqual([[0, 0, 4, 10], [0, 0, 0, 6], NONE, NONE]);
    expect(tree.tierSp).toEqual([26, 34, 40, 178]);
  });

  it('adds up unspent SP across the pools', () => {
    expect(totalUnspentSp([3, 0, 8, 148])).toBe(159);
    expect(totalUnspentSp([])).toBe(0);
  });
});

describe('legacy save migration (one flat rank list and one SP pool)', () => {
  it('a Lv.90 legacy save keeps 268 skill points', () => {
    // Old save: four skills at rank 10 (rank 1 was free, so 36 SP spent) and 232 SP unspent = 268 earned.
    const tree = normalizeSkillTree({ level: 90, skillLevels: [10, 10, 10, 10], sp: 232 });
    expect(tree).toEqual({ skillRanks: [FULL, FULL, FULL, NONE], tierSp: [0, 0, 0, 148] });
    expect(treePoints(tree)).toBe(268);
    expect(skillTreeSaveFields(tree).sp).toBe(148);
  });

  it('ignores the legacy sp number: the total always comes from the level', () => {
    const honest = normalizeSkillTree({ level: 90, skillLevels: [5, 3, 2, 1], sp: 232 });
    const inflated = normalizeSkillTree({ level: 90, skillLevels: [5, 3, 2, 1], sp: 99_999 });
    expect(inflated).toEqual(honest);
    expect(honest).toEqual({ skillRanks: [[5, 3, 2, 1], [5, 3, 2, 1], [5, 3, 2, 1], NONE], tierSp: [29, 29, 29, 148] });
  });

  it('conserves the level total at every level for a maxed legacy save', () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const tree = normalizeSkillTree({ level, skillLevels: [10, 10, 10, 10], sp: 0 });
      expect(treePoints(tree), `Lv.${level}`).toBe(totalSpForLevel(level));
      expect(tree.skillRanks[0][0], `Lv.${level} basic attack`).toBeGreaterThanOrEqual(1);
      expect(tree.tierSp.every((pool) => pool >= 0), `Lv.${level}`).toBe(true);
    }
  });

  it('re-applies the old ranks to every tier the hero has unlocked, trimmed to that tier\'s budget', () => {
    expect(normalizeSkillTree({ level: 1, skillLevels: FULL }).skillRanks).toEqual([[1, 0, 0, 0], NONE, NONE, NONE]);
    expect(normalizeSkillTree({ level: 5, skillLevels: FULL }).skillRanks).toEqual([[7, 6, 0, 0], NONE, NONE, NONE]);
    expect(normalizeSkillTree({ level: 20, skillLevels: FULL })).toEqual({ skillRanks: [FULL, [5, 5, 4, 4], NONE, NONE], tierSp: [0, 0, 0, 0] });
    expect(normalizeSkillTree({ level: 30, skillLevels: FULL })).toEqual({ skillRanks: [FULL, FULL, NONE, NONE], tierSp: [0, 0, 8, 0] });
    expect(normalizeSkillTree({ level: 35, skillLevels: FULL })).toEqual({ skillRanks: [FULL, FULL, [6, 6, 6, 5], NONE], tierSp: [0, 0, 0, 0] });
  });

  it('treats every legacy skill as at least rank 1, including missing and junk entries', () => {
    expect(normalizeSkillTree({ level: 35, skillLevels: [3] })).toEqual({
      skillRanks: [[3, 1, 1, 1], [3, 1, 1, 1], [3, 1, 1, 1], NONE], tierSp: [34, 34, 17, 0],
    });
    expect(normalizeSkillTree({ level: 35, skillLevels: ['7', 'x', null, -4] })).toEqual({
      skillRanks: [[7, 1, 1, 1], [7, 1, 1, 1], [7, 1, 1, 1], NONE], tierSp: [30, 30, 13, 0],
    });
  });
});

describe('per-tier saves and malformed input', () => {
  it('keeps a valid per-tier save exactly as it is', () => {
    const save = { level: 35, skillRanks: [[5, 5, 5, 5], [3, 3, 3, 3], [1, 0, 0, 0], NONE], tierSp: [20, 28, 22, 0] };
    expect(normalizeSkillTree(save)).toEqual({ skillRanks: save.skillRanks, tierSp: save.tierSp });
  });

  it('reads the stored { ranks, sp } object the same way', () => {
    const tree = normalizeSkillTree({ level: 50, skillLevels: { ranks: [[5, 5, 5, 5], [1, 1, 1, 1], [2, 2, 2, 2], NONE], sp: [4, 5, 6, 7] } });
    expect(tree).toEqual({ skillRanks: [[5, 5, 5, 5], [1, 1, 1, 1], [2, 2, 2, 2], NONE], tierSp: [4, 5, 6, 7] });
  });

  it('refunds ranks the level cannot hold to their own tier, so the save keeps its points', () => {
    const save = { level: 5, skillRanks: [[5, 5, 5, 5], [3, 3, 3, 3], [1, 0, 0, 0], NONE], tierSp: [0, 0, 0, 0] };
    const tree = normalizeSkillTree(save);
    expect(tree).toEqual({ skillRanks: [[5, 5, 0, 0], NONE, NONE, NONE], tierSp: [10, 12, 1, 0] });
    expect(treePoints(tree)).toBe(sum(save.skillRanks.flat()));
  });

  it('refunds ranks saved below the 4th tier unlock', () => {
    const tree = normalizeSkillTree({ level: 59, skillRanks: [[1, 0, 0, 0], NONE, NONE, FULL], tierSp: [0, 0, 0, 0] });
    expect(tree).toEqual({ skillRanks: [[1, 0, 0, 0], NONE, NONE, NONE], tierSp: [0, 0, 0, 40] });
  });

  it('never leaves the basic attack unlearned', () => {
    // The point is paid from the 1st job pool when it has one…
    expect(normalizeSkillTree({ level: 5, skillRanks: [NONE, NONE, NONE, NONE], tierSp: [13, 0, 0, 0] }))
      .toEqual({ skillRanks: [[1, 0, 0, 0], NONE, NONE, NONE], tierSp: [12, 0, 0, 0] });
    // …and is granted for free when the pool is empty (the save was already below its budget).
    expect(normalizeSkillTree({ level: 5, skillRanks: [NONE, NONE, NONE, NONE], tierSp: [0, 0, 0, 0] }))
      .toEqual({ skillRanks: [[1, 0, 0, 0], NONE, NONE, NONE], tierSp: [0, 0, 0, 0] });
  });

  it('accepts a grid with fewer than four rows and fills the missing tiers with zeros', () => {
    expect(normalizeSkillTree({ level: 50, skillRanks: [[5, 5, 5, 5]], tierSp: [1] }))
      .toEqual({ skillRanks: [[5, 5, 5, 5], NONE, NONE, NONE], tierSp: [1, 0, 0, 0] });
  });

  it('does not check saved SP pools against the level budget', () => {
    // BUG (save tampering): the per-tier path clamps each rank to 0–10 but trusts the stored pools, and refunds
    // unusable ranks on top. A Lv.5 hero (13 SP earned) can load with 1,085 points. The server's upsertSave
    // stores whatever this returns; only reallocateForLevel (the admin level change) rebuilds pools from the level.
    const tree = normalizeSkillTree({
      level: 5, skillRanks: [[99, 99, 99, 99], [99, -9, 1.7, '4'], [1, 0, 0, 0], [7, 7, 7, 7]], tierSp: [999, -5, 'x', 2.9],
    });
    expect(tree).toEqual({ skillRanks: [[10, 10, 0, 0], NONE, NONE, NONE], tierSp: [1019, 15, 1, 30] });
    expect(treePoints(tree)).toBe(1085);
    expect(totalSpForLevel(5)).toBe(13);
  });

  it('falls back to a fresh tree with the full level budget when the grid is malformed', () => {
    const fresh30 = { skillRanks: [[1, 0, 0, 0], NONE, NONE, NONE], tierSp: [39, 40, 8, 0] };
    expect(normalizeSkillTree({ level: 30 })).toEqual(fresh30);
    expect(normalizeSkillTree({ level: 30, skillLevels: [] })).toEqual(fresh30);
    expect(normalizeSkillTree({ level: 30, skillRanks: 'nope', tierSp: 7 })).toEqual(fresh30);
    expect(normalizeSkillTree({ level: 30, skillRanks: [[5, 5, 5]] })).toEqual(fresh30);
    expect(normalizeSkillTree({ level: 30, skillRanks: [[Number.NaN, 5, 5, 5], FULL, FULL, NONE] })).toEqual(fresh30);
    expect(normalizeSkillTree({ level: 30, skillRanks: [FULL, FULL, FULL, NONE, NONE] })).toEqual(fresh30);
    expect(normalizeSkillTree({ level: 30, skillRanks: [], skillLevels: null, sp: null })).toEqual(fresh30);
  });

  it('uses the legacy list when the grid is malformed but a flat list is present', () => {
    expect(normalizeSkillTree({ level: 50, skillRanks: [[5, 5, 5]], tierSp: [1], skillLevels: [2, 2, 2, 2] }))
      .toEqual({ skillRanks: [[2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2], NONE], tierSp: [32, 32, 32, 28] });
  });

  it('reads a junk level as Lv.1 and a level above the cap as Lv.100', () => {
    for (const level of [Number.NaN, 0, -7, 'abc' as unknown as number, undefined as unknown as number]) {
      expect(normalizeSkillTree({ level, skillLevels: FULL })).toEqual(starterSkillTree());
    }
    expect(normalizeSkillTree({ level: 500, skillLevels: FULL })).toEqual({ skillRanks: [FULL, FULL, FULL, NONE], tierSp: [0, 0, 0, 178] });
  });
});

describe('migration is idempotent', () => {
  const saves: Array<Parameters<typeof normalizeSkillTree>[0]> = [
    { level: 90, skillLevels: [10, 10, 10, 10], sp: 232 },
    { level: 20, skillLevels: [10, 10, 10, 10], sp: 0 },
    { level: 5, skillLevels: [4, 9, 1, 1], sp: 3 },
    { level: 30, skillLevels: ['7', 'x', null, -4] },
    { level: 30 },
    { level: 5, skillRanks: [[5, 5, 5, 5], [3, 3, 3, 3], [1, 0, 0, 0], NONE], tierSp: [0, 0, 0, 0] },
    { level: 5, skillRanks: [[99, 99, 99, 99], [99, -9, 1.7, '4'], [1, 0, 0, 0], [7, 7, 7, 7]], tierSp: [999, -5, 'x', 2.9] },
    { level: 59, skillRanks: [[1, 0, 0, 0], NONE, NONE, FULL], tierSp: [0, 0, 0, 0] },
    { level: Number.NaN, skillLevels: FULL },
  ];

  it('migrating twice changes nothing', () => {
    for (const save of saves) {
      const once = normalizeSkillTree(save);
      const twice = normalizeSkillTree({ level: save.level, ...once });
      expect(twice, JSON.stringify(save)).toEqual(once);
      const viaSaveFields = normalizeSkillTree({ level: save.level, ...skillTreeSaveFields(once) });
      expect(viaSaveFields, JSON.stringify(save)).toEqual(once);
    }
  });

  it('does not share arrays between the save fields and the tree', () => {
    const tree = normalizeSkillTree({ level: 35, skillRanks: [[5, 5, 5, 5], [3, 3, 3, 3], [1, 0, 0, 0], NONE], tierSp: [20, 28, 7, 0] });
    const fields = skillTreeSaveFields(tree);
    fields.skillRanks[0][0] = 9;
    fields.tierSp[0] = 0;
    expect(tree.skillRanks[0][0]).toBe(5);
    expect(tree.tierSp[0]).toBe(20);
    expect(fields.sp).toBe(55);
  });
});

describe('reallocateForLevel (admin level change)', () => {
  const lv90 = { className: 'Warrior' as const, level: 90, stats: { str: 40, dex: 10, int: 2, luk: 3, cdr: 2 }, skillLevels: [10, 10, 10, 10], sp: 232 };

  it('keeps the stats and gives back the unspent AP at the same level', () => {
    const next = reallocateForLevel(lv90, 90, 'Warrior');
    expect(next.stats).toEqual(lv90.stats);
    // 42 points invested above the Warrior base; Lv.90 earns 270.
    expect(next.ap).toBe(228);
    expect(next).toMatchObject({ skillRanks: [FULL, FULL, FULL, NONE], tierSp: [0, 0, 0, 148], sp: 148 });
  });

  it('never hands out more AP or SP than the level earned, at any level and for any class', () => {
    for (const className of CLASSES) {
      for (let level = 1; level <= MAX_LEVEL; level++) {
        const next = reallocateForLevel(lv90, level, className);
        const base = startingStats(className);
        const invested = (Object.keys(base) as (keyof typeof base)[]).reduce((total, key) => total + next.stats[key] - base[key], 0);
        expect(invested + next.ap, `${className} Lv.${level} AP`).toBe(levelBudget(level, className).ap);
        expect(next.ap, `${className} Lv.${level} AP left`).toBeGreaterThanOrEqual(0);
        expect(sum(next.skillRanks.flat()) + next.sp, `${className} Lv.${level} SP`).toBe(totalSpForLevel(level));
        expect(next.sp).toBe(sum(next.tierSp));
      }
    }
  });

  it('trims stats by ratio when the new level has less AP', () => {
    expect(reallocateForLevel(lv90, 10, 'Warrior')).toEqual({
      stats: { str: 30, dex: 8, int: 2, luk: 3, cdr: 2 }, skillRanks: [[7, 7, 7, 7], NONE, NONE, NONE], tierSp: [0, 0, 0, 0], sp: 0, ap: 0,
    });
    expect(reallocateForLevel(lv90, 1, 'Warrior').stats).toEqual({ str: 8, dex: 3, int: 2, luk: 3, cdr: 2 });
  });

  it('moves the invested points onto the new class\'s base stats', () => {
    const next = reallocateForLevel(lv90, 50, 'Mage');
    expect(next.stats).toEqual({ str: 36, dex: 10, int: 6, luk: 3, cdr: 2 });
    expect(next.ap).toBe(108);
    expect(next.tierSp).toEqual([0, 0, 0, 28]);
  });

  it('reads junk and negative stats as no investment and caps a huge stat at the budget', () => {
    const save = { className: 'Warrior' as const, level: 10, stats: { str: 'x', dex: Number.NaN, int: -50, luk: 1e9 } as never, skillLevels: FULL };
    expect(reallocateForLevel(save, 10, 'Warrior').stats).toEqual({ str: 6, dex: 2, int: 2, luk: 33, cdr: 2 });
    const noStats = { className: 'Warrior' as const, level: 10 } as never;
    expect(reallocateForLevel(noStats, 10, 'Warrior')).toMatchObject({ stats: startingStats('Warrior'), ap: 30, tierSp: [27, 0, 0, 0] });
  });

  it('is stable when applied twice', () => {
    const once = reallocateForLevel(lv90, 37, 'Archer');
    const twice = reallocateForLevel({ className: 'Archer', level: 37, ...once }, 37, 'Archer');
    expect(twice).toEqual(once);
  });

  it('does not guard a target level outside 1–100', () => {
    // BUG: the level is not clamped. Lv.0 returns a hero with no basic attack (every rank 0), a negative level
    // returns negative stats, NaN returns NaN stats and AP, and Lv.500 returns 1,458 AP while SP stops at the
    // Lv.100 budget. The only caller (server/index.mjs, admin level change) clamps the level to 1–100 first,
    // so this is unreachable today; a second caller would have to clamp too.
    expect(reallocateForLevel(lv90, 0, 'Warrior')).toMatchObject({ skillRanks: [NONE, NONE, NONE, NONE], tierSp: [1, 0, 0, 0], ap: 0 });
    expect(reallocateForLevel(lv90, -3, 'Warrior').stats).toEqual({ str: -1, dex: 0, int: 2, luk: 3, cdr: 2 });
    const broken = reallocateForLevel(lv90, Number.NaN, 'Warrior');
    expect(Object.values(broken.stats).every(Number.isNaN)).toBe(true);
    expect(broken.ap).toBeNaN();
    expect(reallocateForLevel(lv90, 500, 'Warrior')).toMatchObject({ ap: 1458, sp: 178 });
  });
});
