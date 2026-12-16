import { describe, expect, it } from 'vitest';
import {
  allocateStatPoint, addItemToInventory, equipInventoryItem, getCdrPercent, getEffectiveSkillCooldown, getMaxJumpsForLevel,
  isItemEquipped, isSkillUnlocked, maxJobTierForLevel, recalcPlayerDerivedStats, setPlayerJobTier, spendableSp,
  starterEquipment, unequipSlot, upgradeSkillLevel, usableJobTier,
} from '../../src/sim/player';
import { EQUIP_SLOTS, RING_SLOTS } from '../../src/sim/gearSlots';
import { CLASS_SKILLS, IRON_BASTION_BONUS, ITEMS, ITEM_BY_ID, computeSocialRank, getActiveClassSkills } from '../../src/data/items';
import { FRONTIER_SETS, itemGearSet } from '../../src/data/frontierGear';
import type { ItemStats, PlayerClass, PlayerState, SimEvent } from '../../src/sim/types';
import { CLASSES, makeHero } from './helpers/hero';

// Characterization tests for stat and gear aggregation in src/sim/player.ts (recalcPlayerDerivedStats and the
// functions that feed it). No world map and no randomness are involved. A pinned number that changes means hero
// stats changed; if intended, update the pin and say so in the commit message.

const RINGS = ITEMS.filter((item) => item.slot === 'ring');
const toasts = (events: SimEvent[]) => events.flatMap((event) => (event.type === 'toast' ? [event.text] : []));

/** Gives the hero the item and wears it. */
function wear(hero: PlayerState, itemId: string): boolean {
  addItemToInventory(hero, itemId);
  return equipInventoryItem(hero, itemId, []);
}

/** The documented formula, summed independently of player.ts. */
function expectedStats(hero: PlayerState) {
  const worn = EQUIP_SLOTS.flatMap((slot) => (hero.equipped[slot] ? [ITEM_BY_ID[hero.equipped[slot]!]] : []));
  const bonuses: ItemStats[] = worn.map((item) => item.stats ?? {});
  const pieces = new Map<string, number>();
  for (const item of worn) {
    const set = itemGearSet(item.id);
    if (set) pieces.set(set.id, (pieces.get(set.id) ?? 0) + 1);
  }
  for (const set of FRONTIER_SETS) if ((pieces.get(set.id) ?? 0) >= 2) bonuses.push(set.twoPiece);
  const total = (key: 'atk' | 'def' | 'maxHp' | 'maxMp' | 'critChance' | 'moveSpeed') =>
    bonuses.reduce((sum, stats) => sum + (stats[key] ?? 0), 0);
  const { str, dex, int, luk } = hero.stats;
  return {
    bonusAtk: computeSocialRank(hero.level, hero.bossKills).bonusAtk + total('atk'),
    bonusDef: total('def') + Math.floor(str * 0.25),
    maxHp: hero.baseMaxHp + str * 2 + total('maxHp'),
    maxMp: hero.baseMaxMp + int * 2 + total('maxMp'),
    critChance: Math.min(0.75, (hero.className === 'Archer' ? 0.1 : 0.05) + luk * 0.008 + dex * 0.003 + total('critChance')),
    moveSpeedBonus: dex * 0.02 + total('moveSpeed'),
    activeGearSet: FRONTIER_SETS.find((set) => (pieces.get(set.id) ?? 0) >= 4)?.id,
  };
}

function expectMatchesFormula(hero: PlayerState, label: string): void {
  const want = expectedStats(hero);
  expect([hero.bonusAtk, hero.bonusDef, hero.maxHp, hero.maxMp], label).toEqual([want.bonusAtk, want.bonusDef, want.maxHp, want.maxMp]);
  expect(hero.critChance, label).toBeCloseTo(want.critChance, 9);
  expect(hero.moveSpeedBonus, label).toBeCloseTo(want.moveSpeedBonus, 9);
  expect(hero.activeGearSet, label).toBe(want.activeGearSet);
  for (const value of [hero.bonusAtk, hero.bonusDef, hero.maxHp, hero.maxMp, hero.critChance, hero.moveSpeedBonus, hero.hp, hero.mp]) {
    expect(Number.isFinite(value), label).toBe(true);
  }
}

describe('a new hero', () => {
  it('pins the derived stats of each class at Lv.1 in starter gear', () => {
    const sheet = CLASSES.map((className) => {
      const hero = makeHero(className);
      return [className, hero.maxHp, hero.maxMp, hero.bonusAtk, hero.bonusDef, Number(hero.critChance.toFixed(3)), Number(hero.moveSpeedBonus.toFixed(3)), hero.socialRank];
    });
    expect(sheet).toEqual([
      ['Warrior', 34, 44, 2, 2, 0.08, 0.12, 'Goy Slop'],
      ['Mage', 24, 76, 2, 1, 0.08, 0.12, 'Goy Slop'],
      ['Archer', 24, 44, 2, 1, 0.192, 0.22, 'Goy Slop'],
    ]);
  });

  it('starts at full HP and MP with one jump, 3 AP and its class weapon, rags and wraps worn', () => {
    for (const className of CLASSES) {
      const hero = makeHero(className);
      expect([hero.hp, hero.mp, hero.maxJumps, hero.ap, hero.jobTier], className).toEqual([hero.maxHp, hero.maxMp, 1, 3, 1]);
      const starter = starterEquipment(className);
      expect(hero.equipped).toMatchObject(starter);
      expect(RING_SLOTS.every((slot) => hero.equipped[slot] === null), className).toBe(true);
      expectMatchesFormula(hero, className);
    }
  });

  it('pins the derived stats at Lv.30 and Lv.100 (levelled, no points spent)', () => {
    const sheet = (level: number) => CLASSES.map((className) => {
      const hero = makeHero(className, { level });
      expectMatchesFormula(hero, `${className} Lv.${level}`);
      return [hero.maxHp, hero.maxMp, hero.bonusAtk, hero.bonusDef, hero.socialRank, hero.maxJumps];
    });
    expect(sheet(30)).toEqual([
      [266, 189, 9, 2, 'Adept Slop', 2], [256, 221, 9, 1, 'Adept Slop', 2], [256, 189, 9, 1, 'Adept Slop', 2],
    ]);
    expect(sheet(100)).toEqual([
      [826, 539, 50, 2, 'Sigma', 2], [816, 571, 50, 1, 'Sigma', 2], [816, 539, 50, 1, 'Sigma', 2],
    ]);
  });

  it('ranks up every 10 levels from Goy Slop (Lv.1) to Sigma (Lv.100)', () => {
    const ranks = [1, 9, 10, 20, 30, 40, 50, 60, 70, 80, 99, 100].map((level) => computeSocialRank(level, 0).name);
    expect(ranks).toEqual([
      'Goy Slop', 'Goy Slop', 'Novice Slop', 'Apprentice', 'Adept Slop', 'Veteran Slop',
      'Elite', 'Master', 'Grandmaster', 'Legendary', 'Legendary', 'Sigma',
    ]);
  });
});

describe('gear bonus aggregation', () => {
  it('adds each ring\'s stats exactly once when it is put on, and removes them when it comes off', () => {
    for (const ring of RINGS) {
      const hero = makeHero('Warrior', { level: 100 });
      const before = { ...expectedStats(hero) };
      expect(wear(hero, ring.id), ring.id).toBe(true);
      const stats = ring.stats ?? {};
      expect(hero.bonusAtk - before.bonusAtk, `${ring.id} atk`).toBe(stats.atk ?? 0);
      expect(hero.bonusDef - before.bonusDef, `${ring.id} def`).toBe(stats.def ?? 0);
      expect(hero.maxHp - before.maxHp, `${ring.id} maxHp`).toBe(stats.maxHp ?? 0);
      expect(hero.maxMp - before.maxMp, `${ring.id} maxMp`).toBe(stats.maxMp ?? 0);
      expect(hero.critChance - before.critChance, `${ring.id} crit`).toBeCloseTo(stats.critChance ?? 0, 9);
      expect(hero.moveSpeedBonus - before.moveSpeedBonus, `${ring.id} speed`).toBeCloseTo(stats.moveSpeed ?? 0, 9);
      expect(unequipSlot(hero, 'ring1', [])).toBe(true);
      expectMatchesFormula(hero, `${ring.id} removed`);
      expect(hero.maxHp).toBe(before.maxHp);
    }
  });

  it('sums base stats, five core pieces, five rings and the set bonus for every class', () => {
    for (const set of FRONTIER_SETS) {
      const hero = makeHero(set.classReq, { level: 100 });
      hero.stats = { str: 41, dex: 23, int: 17, luk: 9, cdr: 4 };
      for (const slot of Object.keys(set.pieces)) expect(wear(hero, `${set.id}_${slot}`), `${set.id}_${slot}`).toBe(true);
      for (const ring of RINGS.slice(0, 5)) expect(wear(hero, ring.id), ring.id).toBe(true);
      expect(EQUIP_SLOTS.every((slot) => hero.equipped[slot] !== null), set.id).toBe(true);
      expectMatchesFormula(hero, set.id);
      expect(hero.activeGearSet).toBe(set.id);
    }
  });

  it('pins a full Warrior loadout (Meridian set, five rings, Lv.100)', () => {
    const hero = makeHero('Warrior', { level: 100 });
    for (const slot of ['weapon', 'helmet', 'armor', 'boots', 'accessory']) wear(hero, `meridian_${slot}`);
    for (const ring of RINGS.slice(0, 5)) wear(hero, ring.id);
    expect(RINGS.slice(0, 5).map((ring) => ring.id)).toEqual(['ring_wolfsfang', 'ring_crypt_bone', 'ring_magma_heart', 'ring_gale_feather', 'ring_heron_reed']);
    expect([hero.maxHp, hero.maxMp, hero.bonusAtk, hero.bonusDef, Number(hero.critChance.toFixed(3)), Number(hero.moveSpeedBonus.toFixed(3))])
      .toEqual([1089, 539, 195, 50, 0.29, 0.81]);
  });

  it('gives the two-piece bonus from 2 pieces and the four-piece effect from 4', () => {
    const set = FRONTIER_SETS[0];
    const hero = makeHero(set.classReq, { level: 100 });
    const slots = Object.keys(set.pieces);
    const pieces = (count: number) => {
      for (const slot of EQUIP_SLOTS) hero.equipped[slot] = null;
      slots.slice(0, count).forEach((slot) => wear(hero, `${set.id}_${slot}`));
      recalcPlayerDerivedStats(hero);
      expectMatchesFormula(hero, `${count} pieces`);
      return hero.activeGearSet;
    };
    const one = (pieces(1), hero.maxHp);
    const itemHp = (slot: string) => ITEM_BY_ID[`${set.id}_${slot}`].stats?.maxHp ?? 0;
    expect(pieces(2)).toBeUndefined();
    expect(hero.maxHp - one).toBe(itemHp(slots[1]) + (set.twoPiece.maxHp ?? 0));
    expect(pieces(3)).toBeUndefined();
    expect(pieces(4)).toBe(set.id);
    expect(pieces(5)).toBe(set.id);
  });

  it('keeps every total finite for every piece of equipment in the game, worn alone', () => {
    for (const item of ITEMS.filter((def) => def.category === 'equipment')) {
      const className: PlayerClass = item.classReq ?? 'Warrior';
      const hero = makeHero(className, { level: 100 });
      for (const slot of EQUIP_SLOTS) hero.equipped[slot] = null;
      expect(wear(hero, item.id), item.id).toBe(true);
      expect(isItemEquipped(hero, item.id), item.id).toBe(true);
      expectMatchesFormula(hero, item.id);
      expect(hero.maxHp > 0 && hero.maxMp > 0 && hero.critChance >= 0 && hero.critChance <= 0.75, item.id).toBe(true);
    }
  });

  it('caps crit chance at 75%', () => {
    const hero = makeHero('Archer', { level: 100 });
    for (const slot of EQUIP_SLOTS) hero.equipped[slot] = null;
    hero.stats.luk = 60;
    recalcPlayerDerivedStats(hero);
    expect(hero.critChance).toBeCloseTo(0.1 + 60 * 0.008 + 6 * 0.003, 9);
    hero.stats.luk = 79;
    recalcPlayerDerivedStats(hero);
    expect(hero.critChance).toBeCloseTo(0.75, 9);
    hero.stats.luk = 5000;
    recalcPlayerDerivedStats(hero);
    expect(hero.critChance).toBe(0.75);
  });

  it('lowers HP and MP to the new maximum when gear comes off, and never raises them', () => {
    const hero = makeHero('Warrior', { level: 100 });
    wear(hero, 'meridian_armor');
    hero.hp = hero.maxHp;
    const withArmor = hero.maxHp;
    unequipSlot(hero, 'armor', []);
    expect(hero.maxHp).toBe(withArmor - (ITEM_BY_ID.meridian_armor.stats?.maxHp ?? 0));
    expect(hero.hp).toBe(hero.maxHp);
    hero.hp = 10;
    wear(hero, 'meridian_armor');
    expect(hero.hp).toBe(10);
  });

  it('adds 50% defence and max HP while Iron Bastion lasts', () => {
    expect(IRON_BASTION_BONUS).toBe(0.5);
    const hero = makeHero('Warrior', { level: 30 });
    hero.stats.str = 30;
    recalcPlayerDerivedStats(hero);
    const calm = { def: hero.bonusDef, maxHp: hero.maxHp };
    hero.guardBuffTimer = 12;
    recalcPlayerDerivedStats(hero);
    expect([hero.bonusDef, hero.maxHp]).toEqual([Math.round(calm.def * 1.5), Math.round(calm.maxHp * 1.5)]);
    hero.hp = hero.maxHp;
    hero.guardBuffTimer = 0;
    recalcPlayerDerivedStats(hero);
    expect([hero.bonusDef, hero.maxHp, hero.hp]).toEqual([calm.def, calm.maxHp, calm.maxHp]);
  });

  it('adds 1.3 move speed while the speed buff lasts', () => {
    const hero = makeHero('Mage');
    const base = hero.moveSpeedBonus;
    hero.speedBuffTimer = 10;
    recalcPlayerDerivedStats(hero);
    expect(hero.moveSpeedBonus - base).toBeCloseTo(1.3, 9);
  });
});

describe('equipping rules', () => {
  it('refuses gear of another class or above the hero\'s level, with a warning', () => {
    const hero = makeHero('Mage', { level: 10 });
    const events: SimEvent[] = [];
    addItemToInventory(hero, 'rusty_blade');
    addItemToInventory(hero, 'parallax_weapon');
    expect(equipInventoryItem(hero, 'rusty_blade', events)).toBe(false);
    expect(equipInventoryItem(hero, 'parallax_weapon', events)).toBe(false);
    expect(toasts(events)).toEqual(['Rusty Shortsword is exclusive to Warrior!', `Requires Lv.60 to equip ${ITEM_BY_ID.parallax_weapon.name}`]);
    expect(hero.equipped.weapon).toBe('oak_wand');
  });

  it('refuses items the hero does not carry, unknown ids and things that are not equipment', () => {
    const hero = makeHero('Warrior', { level: 100 });
    expect(equipInventoryItem(hero, RINGS[0].id, [])).toBe(false);
    expect(equipInventoryItem(hero, 'no_such_item', [])).toBe(false);
    expect(equipInventoryItem(hero, 'hp_pot_s', [])).toBe(false);
    expect(equipInventoryItem(hero, 'constructor', [])).toBe(false);
  });

  it('wears at most five rings, never the same ring twice, and takes a worn ring off when it is used again', () => {
    const hero = makeHero('Warrior', { level: 100 });
    for (const ring of RINGS.slice(0, 5)) expect(wear(hero, ring.id)).toBe(true);
    expect(RING_SLOTS.map((slot) => hero.equipped[slot])).toEqual(RINGS.slice(0, 5).map((ring) => ring.id));
    const events: SimEvent[] = [];
    addItemToInventory(hero, RINGS[5].id);
    expect(equipInventoryItem(hero, RINGS[5].id, events)).toBe(false);
    expect(toasts(events)[0]).toContain('All 5 ring slots are full');
    // Using a worn ring again takes it off; the next ring then fills the freed holder.
    expect(equipInventoryItem(hero, RINGS[2].id, [])).toBe(true);
    expect(hero.equipped.ring3).toBeNull();
    expect(equipInventoryItem(hero, RINGS[5].id, [])).toBe(true);
    expect(hero.equipped.ring3).toBe(RINGS[5].id);
    expect(new Set(RING_SLOTS.map((slot) => hero.equipped[slot])).size).toBe(5);
    expectMatchesFormula(hero, 'five rings');
  });

  it('reports nothing to take off from an empty holder', () => {
    const hero = makeHero('Warrior');
    expect(unequipSlot(hero, 'helmet', [])).toBe(false);
    expect(unequipSlot(hero, 'weapon', [])).toBe(true);
    expect(hero.bonusAtk).toBe(0);
  });
});

describe('spending AP', () => {
  it('moves points from AP into the stat and updates the derived stats', () => {
    const hero = makeHero('Warrior');
    const before = hero.maxHp;
    expect(allocateStatPoint(hero, 'str', [])).toBe(true);
    expect([hero.ap, hero.stats.str, hero.maxHp]).toEqual([2, 7, before + 2]);
  });

  it('spends at most what is left, at least 1, and whole points only', () => {
    const hero = makeHero('Warrior', { level: 30 });
    hero.ap = 10;
    expect(allocateStatPoint(hero, 'int', [], 2.9)).toBe(true);
    expect([hero.ap, hero.stats.int]).toEqual([8, 4]);
    expect(allocateStatPoint(hero, 'int', [], -5)).toBe(true); // a count below 1 spends 1
    expect([hero.ap, hero.stats.int]).toEqual([7, 5]);
    expect(allocateStatPoint(hero, 'luk', [], 1e9)).toBe(true);
    expect([hero.ap, hero.stats.luk]).toEqual([0, 10]);
    expect(allocateStatPoint(hero, 'luk', [])).toBe(false);
    expect(hero.ap).toBe(0);
  });

  it('turns AP and the stat into NaN when the count is NaN', () => {
    // BUG: Math.max(1, NaN) is NaN and `NaN <= 0` is false, so the guard passes and AP, the stat and everything
    // derived from it (max HP here) become NaN. GameWorld.allocateStat forwards the UI's count unchecked.
    const hero = makeHero('Warrior');
    expect(allocateStatPoint(hero, 'str', [], Number.NaN)).toBe(true);
    expect([hero.ap, hero.stats.str, hero.maxHp, hero.bonusDef]).toEqual([Number.NaN, Number.NaN, Number.NaN, Number.NaN]);
  });
});

describe('spending SP and job tiers', () => {
  it('learns a skill with the first point and stops at rank 10 or when the tab\'s pool is empty', () => {
    const hero = makeHero('Mage', { level: 14 });
    hero.tierSp = [39, 0, 0, 0];
    const events: SimEvent[] = [];
    expect(isSkillUnlocked(hero, 1)).toBe(false);
    expect(upgradeSkillLevel(hero, 1, 1, events)).toBe(true);
    expect(isSkillUnlocked(hero, 1)).toBe(true);
    expect(toasts(events)).toEqual([`Learned ${CLASS_SKILLS.Mage[1].name} (Lv.1)!`]);
    expect(upgradeSkillLevel(hero, 1, 1, [], 50)).toBe(true);
    expect([hero.skillRanks[0][1], hero.tierSp[0]]).toEqual([10, 29]);
    expect(upgradeSkillLevel(hero, 1, 1, [])).toBe(false);
    expect(upgradeSkillLevel(hero, 1, 0, [], 9)).toBe(true);
    expect(upgradeSkillLevel(hero, 1, 2, [], 10)).toBe(true);
    expect(upgradeSkillLevel(hero, 1, 3, [], 10)).toBe(true);
    expect(hero.skillRanks[0]).toEqual([10, 10, 10, 10]);
    expect(hero.tierSp[0]).toBe(0);
    expect(spendableSp(hero)).toBe(0);
  });

  it('keeps each tab\'s pool separate and refuses a tier or slot the level has not opened', () => {
    const hero = makeHero('Warrior', { level: 9 });
    hero.tierSp = [5, 7, 0, 0];
    const events: SimEvent[] = [];
    expect(upgradeSkillLevel(hero, 1, 3, events)).toBe(false); // 4th skill opens at Lv.10
    expect(upgradeSkillLevel(hero, 2, 0, events)).toBe(false); // 2nd job opens at Lv.15
    expect(toasts(events)).toEqual([`${CLASS_SKILLS.Warrior[3].name} unlocks at Level 10!`, `${getActiveClassSkills('Warrior', 2)[0].name} unlocks at Level 15!`]);
    expect(hero.tierSp).toEqual([5, 7, 0, 0]);
    expect(spendableSp(hero)).toBe(5); // the banked 2nd job points cannot be spent yet
    expect(upgradeSkillLevel(hero, 1, 2, [], 99)).toBe(true);
    expect([hero.skillRanks[0][2], hero.tierSp]).toEqual([5, [0, 7, 0, 0]]);
  });

  it('turns the pool and the rank into NaN when the count is NaN', () => {
    // BUG: same guard as allocateStatPoint. Math.min(NaN, pool, room) is NaN and `NaN <= 0` is false.
    const hero = makeHero('Warrior', { level: 9 });
    hero.tierSp = [5, 0, 0, 0];
    expect(upgradeSkillLevel(hero, 1, 1, [], Number.NaN)).toBe(true);
    expect([hero.tierSp[0], hero.skillRanks[0][1]]).toEqual([Number.NaN, Number.NaN]);
  });

  it('opens job tiers at Lv.15 and Lv.35, and only uses a tier whose basic attack is learned', () => {
    expect([1, 14, 15, 34, 35, 59, 60, 100].map(maxJobTierForLevel)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    const hero = makeHero('Archer', { level: 35 });
    expect(usableJobTier(hero, 3)).toBe(1);
    const events: SimEvent[] = [];
    expect(setPlayerJobTier(hero, 3, events)).toBe(false);
    expect(toasts(events)[0]).toContain('Put a skill point into');
    hero.skillRanks[2][0] = 1;
    expect(usableJobTier(hero, 3)).toBe(3);
    expect(usableJobTier(hero, 2)).toBe(1);
    expect(setPlayerJobTier(hero, 3, [])).toBe(true);
    hero.level = 34;
    recalcPlayerDerivedStats(hero);
    expect(hero.jobTier).toBe(1); // tier 3 is closed below Lv.35 and tier 2 has no basic attack
    expect(setPlayerJobTier(hero, 3, events)).toBe(false);
    expect(toasts(events)[1]).toBe('3rd Arch Sigma Skills unlock at Level 35!');
  });

  it('gives a second jump from Lv.10', () => {
    expect([1, 9, 10, 100].map(getMaxJumpsForLevel)).toEqual([1, 1, 2, 2]);
  });
});

describe('cooldown reduction', () => {
  it('gives 2.5% per CDR point, capped at 40%', () => {
    expect([0, 1, 2, 10, 16, 17, 100, -5].map(getCdrPercent)).toEqual([0, 3, 5, 25, 40, 40, 40, 0]);
    expect(getCdrPercent(Number.NaN)).toBeNaN(); // no guard; the stat is only NaN after the allocateStatPoint bug above
  });

  it('never shortens a cooldown by more than 55% or below 0.18 s, adds 0.45 s to ranged basics, and lowers Archer slot 0 by 33%', () => {
    for (const className of CLASSES) {
      for (const tier of [1, 2, 3] as const) {
        for (const skill of getActiveClassSkills(className, tier)) {
          const ranged = skill.slot === 0 && className !== 'Warrior';
          const archerScale = skill.slot === 0 && className === 'Archer' ? 0.67 : 1;
          const baseFloor = Number((Math.max(0.18, Number((skill.cooldown * 0.45).toFixed(2))) + (ranged ? 0.45 : 0)).toFixed(2));
          const floor = Number((baseFloor * archerScale).toFixed(2));
          const lv1Base = Number((skill.cooldown + (ranged ? 0.45 : 0)).toFixed(2));
          const lv1 = Number((lv1Base * archerScale).toFixed(2));
          let previous = Number.POSITIVE_INFINITY;
          for (let rank = 0; rank <= 10; rank++) {
            const cooldown = getEffectiveSkillCooldown(skill, rank, 2);
            expect(cooldown, skill.id).toBeLessThanOrEqual(previous);
            previous = cooldown;
          }
          expect(getEffectiveSkillCooldown(skill, 10, 1000), skill.id).toBeCloseTo(floor, 9);
          expect(getEffectiveSkillCooldown(skill, 0, 0), skill.id).toBe(getEffectiveSkillCooldown(skill, 1, 0));
          expect(getEffectiveSkillCooldown(skill, 1, 0), skill.id).toBeCloseTo(lv1, 9);
        }
      }
    }
  });

  it('pins the 1st job cooldowns at rank 1 with the starting 2 CDR', () => {
    expect(CLASSES.map((className) => CLASS_SKILLS[className].map((skill) => getEffectiveSkillCooldown(skill, 1, 2))))
      .toEqual([[0.32, 2.85, 4.27, 14.25], [0.79, 2.85, 3.8, 14.25], [0.49, 2.85, 3.8, 14.25]]);
  });
});
