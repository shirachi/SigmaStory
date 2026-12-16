import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addItemToInventory, applyHazardDamage, damagePlayer, getPlayerBaseDamage, getScaledSkillDamage, getSkillDamagePercent,
  grantPlayerXp, recalcPlayerDerivedStats, respawnPlayer, respawnSecondsRemaining, rollPlayerDamage, triggerPlayerDeath,
  useConsumableItem,
} from '../../src/sim/player';
import { inBrineglassTown } from '../../src/sim/frontierMap';
import { levelBudget, totalSpForLevel, xpForNextLevel } from '../../src/sim/progression';
import { ITEMS, getActiveClassSkills, skillStrikes } from '../../src/data/items';
import type { PlayerState, SimEvent } from '../../src/sim/types';
import { fakeClock, fixedRandom, mulberry32, seedRandom } from './helpers/determinism';
import type { FakeClock } from './helpers/determinism';
import { CLASSES, SPAWN_ONLY_MAP, allRanks, makeHero } from './helpers/hero';

// Characterization tests for damage rolls, HP bounds, healing and EXP in src/sim/player.ts.
// Math.random and performance.now are stubbed in every test, so each pinned number is the same on every run.
// A pinned number that changes means combat maths changed; if intended, update the pin and say so in the commit.

let clock: FakeClock;
beforeEach(() => {
  seedRandom();
  clock = fakeClock();
});

const MAP = SPAWN_ONLY_MAP;
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const hit = (hero: PlayerState, raw: number, events: SimEvent[] = []) => {
  hero.invulnTimer = 0;
  damagePlayer(hero, MAP, raw, 1, 0, events);
};

describe('damage rolls (rollPlayerDamage)', () => {
  it('stubs are active (the suite must never see the real Math.random)', () => {
    expect(vi.isMockFunction(Math.random)).toBe(true);
    expect(vi.isMockFunction(performance.now)).toBe(true);
    expect(performance.now()).toBe(1_000_000);
  });

  it('rolls the minimum on the lowest draw and the maximum on the highest', () => {
    const hero = makeHero('Warrior');
    fixedRandom(0, 0.999);
    expect(rollPlayerDamage(hero, 10, 20)).toEqual({ dmg: 10, isCrit: false });
    fixedRandom(0.999999, 0.999);
    expect(rollPlayerDamage(hero, 10, 20)).toEqual({ dmg: 20, isCrit: false });
    fixedRandom(0.5, 0.999);
    expect(rollPlayerDamage(hero, 7, 7)).toEqual({ dmg: 7, isCrit: false });
  });

  it('multiplies a crit by 1.45 and rounds, so a crit can exceed the maximum', () => {
    const hero = makeHero('Warrior');
    hero.critChance = 0.3;
    fixedRandom(0.999999, 0.29);
    expect(rollPlayerDamage(hero, 10, 20)).toEqual({ dmg: 29, isCrit: true });
    fixedRandom(0, 0.3); // the draw must be strictly below the chance
    expect(rollPlayerDamage(hero, 10, 20)).toEqual({ dmg: 10, isCrit: false });
    fixedRandom(0, 0);
    expect(rollPlayerDamage(hero, 11, 20)).toEqual({ dmg: Math.round(11 * 1.45), isCrit: true });
  });

  it('stays inside min..max (or min×1.45..max×1.45 on a crit) over 6,000 seeded rolls per class', () => {
    for (const className of CLASSES) {
      const hero = makeHero(className, { level: 30, rank: 1 });
      const bounds = mulberry32(99);
      for (let i = 0; i < 6000; i++) {
        const min = 1 + Math.floor(bounds() * 400);
        const max = min + Math.floor(bounds() * 400);
        const { dmg, isCrit } = rollPlayerDamage(hero, min, max);
        const ok = Number.isInteger(dmg) && (isCrit
          ? dmg >= Math.round(min * 1.45) && dmg <= Math.round(max * 1.45)
          : dmg >= min && dmg <= max);
        if (!ok) throw new Error(`${className}: roll ${dmg} (crit ${isCrit}) outside ${min}..${max}`);
      }
    }
  });

  it('crits about as often as the crit chance says, and never above the 75% cap', () => {
    const critsIn4000 = (chance: number) => {
      const hero = makeHero('Archer');
      hero.critChance = chance;
      seedRandom(7);
      let crits = 0;
      for (let i = 0; i < 4000; i++) if (rollPlayerDamage(hero, 10, 20).isCrit) crits++;
      return crits;
    };
    // Pinned for seed 7. Behaviour changed if these move; if intended, update and say so in the commit message.
    expect([0, 0.08, 0.5, 0.75, 1].map(critsIn4000)).toEqual([0, 327, 1986, 3061, 4000]);
    const lucky = makeHero('Archer');
    lucky.stats.luk = 9999;
    recalcPlayerDerivedStats(lucky);
    expect(lucky.critChance).toBe(0.75);
  });

  it('returns NaN when a bound is NaN', () => {
    // No guard: a NaN damage range gives a NaN roll. getScaledSkillDamage never produces one (next block).
    expect(rollPlayerDamage(makeHero('Mage'), Number.NaN, 5).dmg).toBeNaN();
  });
});

describe('skill damage ranges (getScaledSkillDamage)', () => {
  const LEVELS = [1, 4, 10, 15, 30, 45, 60, 85, 100];

  it('is a whole number of at least 1 with max ≥ min, for every skill, level and rank', () => {
    for (const className of CLASSES) {
      for (const level of LEVELS) {
        for (let rank = 0; rank <= 10; rank++) {
          const hero = makeHero(className, { level, rank });
          for (const tier of [1, 2, 3] as const) {
            for (const skill of getActiveClassSkills(className, tier)) {
              const { min, max } = getScaledSkillDamage(skill, hero);
              if (!(Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max >= min)) {
                throw new Error(`${skill.id} Lv.${level} rank ${rank}: ${min}..${max}`);
              }
            }
          }
        }
      }
    }
  });

  it('never drops when the rank, the level or the primary stat goes up', () => {
    for (const className of CLASSES) {
      for (const tier of [1, 2, 3] as const) {
        for (const skill of getActiveClassSkills(className, tier)) {
          let previous = { min: 0, max: 0 };
          for (let rank = 1; rank <= 10; rank++) {
            const now = getScaledSkillDamage(skill, makeHero(className, { level: 50, rank }));
            expect(now.min >= previous.min && now.max >= previous.max, `${skill.id} rank ${rank}`).toBe(true);
            previous = now;
          }
          previous = { min: 0, max: 0 };
          for (let level = 1; level <= 100; level++) {
            const now = getScaledSkillDamage(skill, makeHero(className, { level, rank: 1 }));
            expect(now.min >= previous.min && now.max >= previous.max, `${skill.id} Lv.${level}`).toBe(true);
            previous = now;
          }
          const weak = makeHero(className, { level: 50, rank: 1 });
          const strong = makeHero(className, { level: 50, rank: 1 });
          strong.stats = { str: 80, dex: 80, int: 80, luk: 3, cdr: 2 };
          expect(getScaledSkillDamage(skill, strong).min, skill.id).toBeGreaterThan(getScaledSkillDamage(skill, weak).min);
        }
      }
    }
  });

  it('previews a locked (rank 0) skill at rank 1', () => {
    const locked = makeHero('Mage', { level: 30, rank: 0 });
    const learned = makeHero('Mage', { level: 30, rank: 1 });
    for (const tier of [1, 2, 3] as const) {
      for (const skill of getActiveClassSkills('Mage', tier)) expect(getScaledSkillDamage(skill, locked)).toEqual(getScaledSkillDamage(skill, learned));
    }
  });

  it('scales each tier as a percentage of player base damage: 100-200% (1st), 200-400% (2nd), 400-700% (3rd)', () => {
    const tierRanges: Record<1 | 2 | 3, [number, number]> = { 1: [100, 200], 2: [200, 400], 3: [400, 700] };
    for (const className of CLASSES) {
      const hero = makeHero(className, { level: 60, rank: 4 });
      const base = getPlayerBaseDamage(hero);
      for (const tier of [1, 2, 3] as const) {
        const [low, high] = tierRanges[tier];
        for (const skill of getActiveClassSkills(className, tier)) {
          for (let rank = 1; rank <= 10; rank++) {
            const pct = getSkillDamagePercent(skill, rank);
            expect(pct >= low && pct <= high, `${skill.id} rank ${rank}: ${pct}%`).toBe(true);
          }
          const strikes = skillStrikes(skill);
          const pct = getSkillDamagePercent(skill, 4);
          const dmg = getScaledSkillDamage(skill, hero);
          const expectedMax = base.max * (pct / 100);
          expect(Math.abs(dmg.max * strikes - expectedMax), skill.id).toBeLessThanOrEqual(strikes + Math.ceil(pct / 100));
        }
      }
    }
  });

  it('pins the per-hit range of every skill at Lv.30, rank 1, starter gear', () => {
    // Behaviour changed if these move (balance!); if intended, update the pins and say so in the commit message.
    const table = CLASSES.map((className) => {
      const hero = makeHero(className, { level: 30, rank: 1 });
      return [1, 2, 3].map((tier) => getActiveClassSkills(className, tier as 1 | 2 | 3).map((skill) => {
        const { min, max } = getScaledSkillDamage(skill, hero);
        return `${min}-${max}`;
      }).join(' '));
    });
    expect(table).toEqual([
      ['39-58 53-78 47-69 22-32', '39-58 35-52 47-69 32-47', '53-77 67-98 91-133 33-49'],
      ['39-58 53-78 47-69 22-32', '39-58 106-156 47-69 32-47', '79-116 201-295 181-266 58-85'],
      ['39-58 53-78 47-69 22-32', '39-58 106-156 95-139 32-47', '53-77 201-295 30-44 233-342'],
    ]);
  });
});

describe('taking damage', () => {
  it('reduces a hit by defence: damage × 100 / (100 + 7 × DEF), rounded, at least 1', () => {
    const hero = makeHero('Warrior', { level: 30 });
    hero.bonusDef = 10;
    const start = hero.hp;
    hit(hero, 100);
    expect(start - hero.hp).toBe(Math.round(100 * 100 / 170));
    const before = hero.hp;
    hit(hero, 0.2);
    hit(hero, -500);
    expect(before - hero.hp).toBe(2); // a hit never heals and never does less than 1
  });

  it('counts the War Cry and pill buffs as defence and loses 20% of it while shocked', () => {
    const taken = (change: (hero: PlayerState) => void) => {
      const hero = makeHero('Warrior', { level: 30 });
      hero.bonusDef = 10;
      change(hero);
      const start = hero.hp;
      hit(hero, 100);
      return start - hero.hp;
    };
    expect(taken(() => {})).toBe(59);
    expect(taken((hero) => { hero.buffTimer = 5; })).toBe(Math.round(10000 / (100 + 13 * 7)));
    expect(taken((hero) => { hero.defBuffTimer = 5; })).toBe(Math.round(10000 / (100 + 15 * 7)));
    expect(taken((hero) => { hero.shockTimer = 2; })).toBe(Math.round(10000 / (100 + 8 * 7)));
  });

  it('ignores hits for 0.62 s after one lands', () => {
    const hero = makeHero('Mage', { level: 30 });
    damagePlayer(hero, MAP, 20, 1, 0, []);
    const after = hero.hp;
    expect(hero.invulnTimer).toBe(0.62);
    damagePlayer(hero, MAP, 20, 1, 0, []);
    expect(hero.hp).toBe(after);
  });

  it('never takes HP below 0: the hero dies at exactly 0 and takes nothing more', () => {
    const hero = makeHero('Archer', { level: 30 });
    const events: SimEvent[] = [];
    hit(hero, 1e9, events);
    expect([hero.hp, hero.dead, hero.deathCause]).toEqual([0, true, 'Slain in combat']);
    expect(events.filter((event) => event.type === 'player_died').length).toBe(1);
    hit(hero, 50, events);
    applyHazardDamage(hero, 50, 'again', events);
    expect(hero.hp).toBe(0);
    expect(events.filter((event) => event.type === 'player_died').length).toBe(1);
    const infinite = makeHero('Archer');
    hit(infinite, Number.POSITIVE_INFINITY);
    expect([infinite.hp, infinite.dead]).toEqual([0, true]);
  });

  it('keeps 0 ≤ HP ≤ max HP through 3,000 seeded hits, hazards, potions and respawns', () => {
    for (const className of CLASSES) {
      const hero = makeHero(className, { level: 40 });
      addItemToInventory(hero, 'hp_pot_l', 5000);
      const draw = mulberry32(4242);
      let deaths = 0;
      for (let i = 0; i < 3000; i++) {
        const choice = draw();
        if (choice < 0.55) hit(hero, draw() * 260);
        else if (choice < 0.75) applyHazardDamage(hero, draw() * 60, 'hazard', []);
        else useConsumableItem(hero, 'hp_pot_l', MAP, []);
        if (!(Number.isInteger(hero.hp) && hero.hp >= 0 && hero.hp <= hero.maxHp)) throw new Error(`${className}: HP ${hero.hp} of ${hero.maxHp} at step ${i}`);
        if (hero.dead) {
          expect(hero.hp).toBe(0);
          deaths++;
          respawnPlayer(hero, MAP, []);
          expect([hero.hp, hero.mp, hero.dead]).toEqual([hero.maxHp, hero.maxMp, false]);
        }
      }
      expect(deaths, className).toBeGreaterThan(0);
    }
  });

  it('takes no damage inside Brineglass town', () => {
    const hero = makeHero('Warrior', { level: 45 });
    Object.assign(hero, { x: 430, z: 46 });
    expect(inBrineglassTown(hero.x, hero.z)).toBe(true);
    hit(hero, 500);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it('applies hazard damage without defence, at least 1, and kills at 0', () => {
    const hero = makeHero('Warrior', { level: 30 });
    hero.bonusDef = 500;
    hero.invulnTimer = 99; // hazards ignore the invulnerability window
    applyHazardDamage(hero, 30.4, 'lava', []);
    applyHazardDamage(hero, 0, 'lava', []);
    expect(hero.maxHp - hero.hp).toBe(31);
    applyHazardDamage(hero, 9999, 'Tried to swim in lava', []);
    expect([hero.hp, hero.dead, hero.deathCause]).toEqual([0, true, 'Tried to swim in lava']);
  });

  it('turns HP into NaN on a NaN hit and leaves the hero alive', () => {
    // BUG: Math.max(1, NaN) is NaN, so HP becomes NaN, `NaN <= 0` is false and the hero never dies or recovers
    // (the HUD would show NaN). The same holds for applyHazardDamage. Mob damage is computed from finite tables
    // today, so this needs a NaN upstream (for example the NaN stats from allocateStatPoint) to trigger.
    const hero = makeHero('Warrior', { level: 30 });
    hit(hero, Number.NaN);
    expect([hero.hp, hero.dead]).toEqual([Number.NaN, false]);
    const other = makeHero('Warrior', { level: 30 });
    applyHazardDamage(other, Number.NaN, 'x', []);
    expect([other.hp, other.dead]).toEqual([Number.NaN, false]);
  });

  it('lets the hero respawn 5 s after dying, by the clock', () => {
    const hero = makeHero('Mage');
    triggerPlayerDeath(hero, 'test', []);
    expect(hero.respawnAvailableAt).toBe(clock.now() + 5000);
    expect(respawnSecondsRemaining(hero)).toBe(5);
    clock.advance(4001);
    expect(respawnSecondsRemaining(hero)).toBe(1);
    clock.advance(999);
    expect(respawnSecondsRemaining(hero)).toBe(0);
    expect(respawnSecondsRemaining(makeHero('Mage'))).toBe(0);
  });

  it('ends Iron Bastion on death without leaving HP above 0', () => {
    const hero = makeHero('Warrior', { level: 30 });
    hero.guardBuffTimer = 10;
    recalcPlayerDerivedStats(hero);
    const buffedMax = hero.maxHp;
    triggerPlayerDeath(hero, 'test', []);
    expect([hero.hp, hero.guardBuffTimer, hero.maxHp < buffedMax]).toEqual([0, 0, true]);
  });
});

describe('healing', () => {
  const HEALERS = ITEMS.filter((item) => item.category === 'consumable' && item.stats
    && (item.stats.healHp || item.stats.healMp || item.stats.healHpFraction || item.stats.healMpFraction));

  it('never heals above the maximum, for every healing item in the game', () => {
    expect(HEALERS.length).toBeGreaterThan(15);
    for (const item of HEALERS) {
      for (const [hp, mp] of [[0, 0], [0.5, 0.5], [0.99, 0.99]]) {
        const hero = makeHero('Mage', { level: 100 });
        hero.hp = Math.max(1, Math.floor(hero.maxHp * hp));
        hero.mp = Math.floor(hero.maxMp * mp);
        const before = { hp: hero.hp, mp: hero.mp };
        addItemToInventory(hero, item.id);
        expect(useConsumableItem(hero, item.id, MAP, []), item.id).toBe(true);
        expect(hero.hp >= before.hp && hero.hp <= hero.maxHp && Number.isInteger(hero.hp), `${item.id} HP ${hero.hp}`).toBe(true);
        expect(hero.mp >= before.mp && hero.mp <= hero.maxMp && Number.isInteger(hero.mp), `${item.id} MP ${hero.mp}`).toBe(true);
        expect(hero.hp + hero.mp, item.id).toBeGreaterThan(before.hp + before.mp);
      }
    }
  });

  it('heals the flat amount of a small potion and a share of max HP for a fraction potion', () => {
    const hero = makeHero('Warrior', { level: 50 });
    hero.hp = 100;
    useConsumableItem(hero, 'hp_pot_s', MAP, []);
    expect(hero.hp).toBe(120);
    addItemToInventory(hero, 'brine_salve');
    useConsumableItem(hero, 'brine_salve', MAP, []);
    expect(hero.hp).toBe(120 + Math.round(hero.maxHp * 0.45));
  });

  it('keeps the potion when HP and MP are already full, when the level is too low or when there is none', () => {
    const hero = makeHero('Warrior', { level: 5 });
    const count = () => hero.inventory.find((entry) => entry.itemId === 'hp_pot_s')?.qty ?? 0;
    expect(useConsumableItem(hero, 'hp_pot_s', MAP, [])).toBe(false);
    expect(count()).toBe(3);
    hero.hp = 1;
    addItemToInventory(hero, 'hp_pot_l');
    expect(useConsumableItem(hero, 'hp_pot_l', MAP, [])).toBe(false); // needs Lv.7
    expect(useConsumableItem(hero, 'golden_elixir', MAP, [])).toBe(false); // not carried
    expect(hero.hp).toBe(1);
    expect(useConsumableItem(hero, 'hp_pot_s', MAP, [])).toBe(true);
    expect([hero.hp, count()]).toEqual([21, 2]);
  });

  it('upgrades the weapon when the scroll roll is below its chance, up to ★7', () => {
    const hero = makeHero('Warrior');
    addItemToInventory(hero, 'weapon_scroll_70', 20);
    fixedRandom(0.69);
    expect(useConsumableItem(hero, 'weapon_scroll_70', MAP, [])).toBe(true);
    expect(hero.weaponStars).toBe(1);
    fixedRandom(0.7);
    expect(useConsumableItem(hero, 'weapon_scroll_70', MAP, [])).toBe(true);
    expect(hero.weaponStars).toBe(1); // the scroll is used up, the weapon is unharmed
    fixedRandom(0);
    for (let i = 0; i < 10; i++) useConsumableItem(hero, 'weapon_scroll_70', MAP, []);
    expect(hero.weaponStars).toBe(7);
    expect(hero.inventory.find((entry) => entry.itemId === 'weapon_scroll_70')?.qty).toBe(12);
  });
});

describe('gaining EXP', () => {
  it('levels up with exactly the AP, SP, HP and MP the budget tables promise, and refills HP and MP', () => {
    for (const className of CLASSES) {
      const hero = makeHero(className);
      for (const target of [2, 10, 15, 30, 41, 100]) {
        while (hero.level < target) grantPlayerXp(hero, hero.xpToNext - hero.xp, []);
        const budget = levelBudget(target, className);
        const label = `${className} Lv.${target}`;
        expect([hero.level, hero.xp, hero.xpToNext], label).toEqual([target, 0, xpForNextLevel(target)]);
        expect([hero.ap, hero.baseMaxHp, hero.baseMaxMp], label).toEqual([budget.ap, budget.baseMaxHp, budget.baseMaxMp]);
        expect(sum(hero.tierSp) + sum(hero.skillRanks.flat()), label).toBe(totalSpForLevel(target));
        expect(hero.tierSp.map((pool, tier) => pool + sum(hero.skillRanks[tier])), label).toEqual(budget.tierSp);
        expect([hero.hp, hero.mp], label).toEqual([hero.maxHp, hero.maxMp]);
      }
    }
  });

  it('stops at Lv.100 with 0 EXP, however much is granted', () => {
    const hero = makeHero('Mage');
    grantPlayerXp(hero, 1e12, []);
    expect([hero.level, hero.xp, hero.xpToNext, hero.ap, hero.socialRank]).toEqual([100, 0, 0, 300, 'Sigma']);
    grantPlayerXp(hero, 1e12, []);
    expect([hero.level, hero.xp]).toEqual([100, 0]);
  });

  it('carries leftover EXP into the next level and ignores zero or negative amounts', () => {
    const hero = makeHero('Warrior');
    grantPlayerXp(hero, 0, []);
    grantPlayerXp(hero, -50, []);
    expect([hero.level, hero.xp]).toEqual([1, 0]);
    grantPlayerXp(hero, xpForNextLevel(1) + xpForNextLevel(2) + 10, []);
    expect([hero.level, hero.xp]).toEqual([3, 10]);
  });

  it('doubles EXP under the coupon and adds 10% per 3 combo kills, capped at +50%', () => {
    const gained = (change: (hero: PlayerState) => void) => {
      const hero = makeHero('Warrior', { level: 50 });
      hero.skillRanks = allRanks(1);
      change(hero);
      grantPlayerXp(hero, 1000, []);
      return hero.xp;
    };
    expect(gained(() => {})).toBe(1000);
    expect(gained((hero) => { hero.expBuffTimer = 30; })).toBe(2000);
    expect([2, 3, 6, 14, 15, 60].map((combo) => gained((hero) => { hero.comboCount = combo; }))).toEqual([1000, 1100, 1200, 1400, 1500, 1500]);
    expect(gained((hero) => { hero.expBuffTimer = 30; hero.comboCount = 15; })).toBe(3000);
  });

  it('turns EXP into NaN when the amount is NaN', () => {
    // BUG: `NaN <= 0` is false, so the guard passes, xp becomes NaN and no later EXP can level the hero.
    const hero = makeHero('Warrior');
    grantPlayerXp(hero, Number.NaN, []);
    grantPlayerXp(hero, 1e9, []);
    expect([hero.level, hero.xp]).toEqual([1, Number.NaN]);
  });
});
