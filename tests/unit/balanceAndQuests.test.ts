import { describe, expect, it } from 'vitest';
import {
  BOSS_RESPAWN_SECONDS,
  MAIN_QUEST_XP_BY_BRACKET,
  SIDE_QUEST_XP_BY_BRACKET,
  bossXpForLevel,
  mainQuestXpForLevel,
  miniBossXpForLevel,
  mobXpForLevel,
  playerXpForNextLevel,
  sideQuestXpForLevel,
} from '../../src/sim/xpTables';
import { ITEM_BY_ID, MOB_LOOT_TABLES } from '../../src/data/items';
import {
  BOSS_EQUIP_DROP_CHANCE,
  BOSS_MOB_KINDS,
  BOSS_SIGMA_TRACE_CHANCE,
  MAIN_QUEST_DROP_CHANCE,
  MAIN_QUEST_DROP_ITEMS,
  MOB_EQUIP_DROP_CHANCE,
  MOB_MATERIAL_DROP_CHANCE,
  MOB_SIGMA_TRACE_CHANCE,
} from '../../src/data/lootRates';
import { MAIN_QUESTS } from '../../src/data/mainQuests';
import { QUESTS } from '../../src/data/quests';
import { BRACKET_SIDE_QUESTS } from '../../src/data/bracketQuests';
import { MOB_RESPAWN_SECONDS, damageMob } from '../../src/sim/mobs';
import { GameWorld } from '../../src/sim/world';
import type { MobKind } from '../../src/sim/types';

describe('unified XP tables', () => {
  it('matches every bracket boundary in the reference table for player XP and mob XP', () => {
    const expected: Array<[number, number, number, number]> = [
      [1, 10, 600, 3525],
      [11, 20, 3980, 9520],
      [21, 30, 10130, 18880],
      [31, 40, 19770, 32400],
      [41, 50, 34090, 50800],
      [51, 60, 53050, 74800],
      [61, 70, 77700, 105120],
      [71, 80, 108730, 142480],
      [81, 90, 146890, 187600],
      [91, 99, 192890, 237000],
    ];
    for (const [start, end, xpStart, xpEnd] of expected) {
      expect(playerXpForNextLevel(start), `Lv.${start}`).toBe(xpStart);
      expect(playerXpForNextLevel(end), `Lv.${end}`).toBe(xpEnd);
    }
    expect(mobXpForLevel(1)).toBe(15);
    expect(mobXpForLevel(10)).toBe(75);
    expect(mobXpForLevel(50)).toBe(635);
    expect(mobXpForLevel(99)).toBe(1975);
    expect(miniBossXpForLevel(20)).toBeGreaterThanOrEqual(mobXpForLevel(20) * 3);
    expect(miniBossXpForLevel(20)).toBeLessThanOrEqual(mobXpForLevel(20) * 5);
    expect(bossXpForLevel(20)).toBeGreaterThanOrEqual(mobXpForLevel(20) * 8);
    expect(bossXpForLevel(20)).toBeLessThanOrEqual(mobXpForLevel(20) * 12);
  });

  it('lines up every quest in the game with the Main and Sidequest XP tables', () => {
    expect(MAIN_QUEST_XP_BY_BRACKET).toEqual([800, 2750, 6000, 10800, 17700, 26700, 38200, 52500, 70000, 90000]);
    expect(SIDE_QUEST_XP_BY_BRACKET).toEqual([150, 750, 2000, 3600, 5900, 8900, 12700, 17500, 23300, 30000]);
    const earlyMainXp: Record<string, number> = { q_main_01: 50, q_main_02: 100, q_main_03: 150, q_main_04: 200 };
    for (const q of QUESTS) {
      const want = q.mainLine
        ? (earlyMainXp[q.id] ?? mainQuestXpForLevel(q.minLevel))
        : sideQuestXpForLevel(q.minLevel);
      expect(q.rewardXp, `${q.id} (Lv.${q.minLevel})`).toBe(want);
    }
  });
});

describe('standardized drop rates across every enemy and boss', () => {
  it('enforces 1%/5% gear, 0.25%/2% sigma_trace, and 10% monster material drops', () => {
    expect(MOB_EQUIP_DROP_CHANCE).toBe(0.01);
    expect(BOSS_EQUIP_DROP_CHANCE).toBe(0.05);
    for (const kind of Object.keys(MOB_LOOT_TABLES) as MobKind[]) {
      if (kind === 'healing_pillar') continue;
      const isBoss = BOSS_MOB_KINDS.has(kind);
      const rules = MOB_LOOT_TABLES[kind];
      const traceRules = rules.filter((r) => r.itemId === 'sigma_trace');
      expect(traceRules.length, `${kind} sigma_trace`).toBe(1);
      expect(traceRules[0].chance, `${kind} sigma_trace chance`).toBe(
        isBoss ? BOSS_SIGMA_TRACE_CHANCE : MOB_SIGMA_TRACE_CHANCE,
      );
      for (const r of rules) {
        if (r.itemId === 'sigma_trace') continue;
        const item = ITEM_BY_ID[r.itemId];
        expect(item, `${kind} -> ${r.itemId}`).toBeDefined();
        if (MAIN_QUEST_DROP_ITEMS.has(r.itemId)) {
          expect(r.chance, `${kind} main quest drop ${r.itemId}`).toBe(MAIN_QUEST_DROP_CHANCE);
          expect(r.chance).toBeGreaterThanOrEqual(0.1);
          expect(r.chance).toBeLessThanOrEqual(0.2);
        } else if (item.category === 'equipment') {
          expect(r.chance, `${kind} equip ${r.itemId}`).toBe(isBoss ? BOSS_EQUIP_DROP_CHANCE : MOB_EQUIP_DROP_CHANCE);
        } else if (!isBoss && item.category === 'material') {
          expect(r.chance, `${kind} material ${r.itemId}`).toBe(MOB_MATERIAL_DROP_CHANCE);
        }
      }
    }
    for (const q of MAIN_QUESTS) {
      if (q.objectiveType !== 'deliver' || !q.deliveryItemId) continue;
      expect(MAIN_QUEST_DROP_ITEMS.has(q.deliveryItemId), `${q.id} (${q.deliveryItemId})`).toBe(true);
    }
  });
});

describe('new bracket sidequests and 5-minute boss respawns', () => {
  it('adds 13 unique sidequests each to Lv.51-60, Lv.61-70, and Lv.91-100', () => {
    expect(BRACKET_SIDE_QUESTS.length).toBe(39);
    const countSide = (min: number, max: number) =>
      QUESTS.filter((q) => !q.mainLine && q.minLevel >= min && q.minLevel <= max).length;
    expect(countSide(51, 60)).toBe(25);
    expect(countSide(61, 70)).toBe(16);
    expect(countSide(91, 100)).toBe(19);
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(QUESTS.length);
    expect(new Set(BRACKET_SIDE_QUESTS.map((q) => q.title)).size).toBe(39);
    for (const q of BRACKET_SIDE_QUESTS) {
      expect(/sigma/i.test(`${q.title} ${q.description}`), q.id).toBe(false);
    }
  });

  it('sets a 5-minute (300s) respawn timer when any world boss dies and aligns mob XP', () => {
    const world = new GameWorld('Warrior');
    const bosses = world.mobs.filter((m) => m.isBoss);
    expect(bosses.length).toBeGreaterThanOrEqual(8);
    for (const mob of world.mobs) {
      if (mob.kind === 'healing_pillar') continue;
      const wantXp = mob.isBoss ? bossXpForLevel(mob.level) : mobXpForLevel(mob.level);
      expect(mob.xpReward, `${mob.kind} Lv.${mob.level}`).toBe(wantXp);
    }
    const snaggle = world.map.npcs.find((n) => n.id === 'npc_friendly_goblin')!;
    expect(world.mobs.some((m) => Math.hypot(m.spawnX - snaggle.x, m.spawnZ - snaggle.z) < 18)).toBe(false);
    const regularMob = world.mobs.find((m) => !m.isBoss && m.kind === 'slime')!;
    damageMob(regularMob, regularMob.hp + 999, 1, 0, false, false, [], []);
    expect(regularMob.respawnTimer).toBe(MOB_RESPAWN_SECONDS);
    expect(MOB_RESPAWN_SECONDS).toBe(10);
    for (const boss of bosses) {
      const drops: typeof world.drops = [];
      const events: Parameters<typeof damageMob>[7] = [];
      boss.phaseTimer = 0;
      const killed = damageMob(boss, boss.hp + 999999, 1, 0, false, false, drops, events, false);
      expect(killed, boss.kind).toBe(true);
      expect(boss.respawnTimer, boss.kind).toBe(BOSS_RESPAWN_SECONDS);
    }
  });
});
