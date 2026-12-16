import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getActiveClassSkills } from '../../src/data/items';
import { getZoneInfoAt, isPositionBlocked, sampleSupportHeight } from '../../src/sim/map';
import { setPlayerJobTier } from '../../src/sim/player';
import type { InputState, MobState, PlayerClass, PlayerState, SimEvent } from '../../src/sim/types';
import { GameWorld } from '../../src/sim/world';
import { fakeClock, seedRandom, stubSaveSlot } from './helpers/determinism';
import type { FakeClock } from './helpers/determinism';
import { round } from './helpers/hash';
import { allRanks, setHeroLevel } from './helpers/hero';
import { FIXED_DT, IDLE, TICK_MS, damageLine, dumpPins, eventLine, heroLine, progressLine, totalDamage } from './helpers/trace';
import { WORLD_TRACE_PINS } from './pins/worldTracePins';

// Scripted tick traces through GameWorld.update on the real world map: the hero (player.ts), monster AI
// (mobs.ts), projectile flight, summons, afflictions and loot (world.ts) running together, one fixed tick per call.
// player.trace.test.ts pins player.ts alone; this file catches a move that breaks how the pieces fit.
//
// Determinism: the world is built once, and every trace starts by (1) ticking the world to a multiple of 120
// ticks, because GameWorld keeps a tick counter that paces its slow steps (every 12 and every 120 ticks) and
// never resets it, then (2) seeding Math.random and the clock and (3) asking the world for a fresh hero and
// fresh monsters. Each trace therefore gives the same lines alone, in any order and after a failed test.
//
// When a pin fails: simulation behaviour changed (or the terrain under the two arenas did, see
// map.world.test.ts). If intended, update tests/unit/pins/worldTracePins.ts and say so in the commit message.

const CLASS_NAMES: PlayerClass[] = ['Warrior', 'Mage', 'Archer'];
const SEED = 0x5eed;
/** Two training dummies stand east of this spot in the Training Meadow yard. */
const YARD = { x: 540.3, z: 241.8 };
const YARD_DUMMY = { x: 542.5, z: 241.8 };

let world: GameWorld;
let clock: FakeClock;

beforeAll(() => {
  world = new GameWorld();
}, 60_000);

beforeEach(() => {
  stubSaveSlot();
  seedRandom(SEED);
  clock = fakeClock();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface Trace {
  hero: PlayerState;
  lines: string[];
  events: SimEvent[];
  target: MobState | null;
  ticks: number;
  /** The world's own tick counter after the latest step. */
  worldTick: number;
}

function step(trace: Trace, input: Partial<InputState> = {}): void {
  clock.advance(TICK_MS);
  const snapshot = world.update(FIXED_DT, { ...IDLE, ...input });
  if (snapshot.tick !== trace.worldTick + 1) throw new Error(`update ran ${snapshot.tick - trace.worldTick} fixed ticks instead of one`);
  trace.worldTick = snapshot.tick;
  trace.events.push(...snapshot.events);
  trace.ticks++;
}

/** Ends a script step: one line with the hero, the damage dealt and the events since the last line. */
function mark(trace: Trace, name: string): void {
  const { hero, target } = trace;
  const parts = [`t${trace.ticks} ${name}: ${heroLine(hero)}`, `dummies ${damageLine(trace.events, 'dummy_hit')}`, `mob ${damageLine(trace.events, 'mob_hit')}`];
  if (target) {
    parts.push(target.alive
      ? `target -${round(target.maxHp - target.hp, 0)} at ${round(target.x, 2)},${round(target.z, 2)} ${target.state}`
      : 'target dead');
  }
  parts.push(`shots ${world.projectiles.length} summons ${world.summons.length} hazards ${world.hazards.length} drops ${world.drops.length}`);
  parts.push(eventLine(trace.events));
  trace.lines.push(parts.join(' | '));
  trace.events.length = 0;
}

function begin(className: PlayerClass): Trace {
  world.resetForClass(className);
  // At least 12 ticks so the world's main-quest check has seen a Lv.1 hero, then on to a multiple of 120.
  let worldTick = -1;
  for (let i = 0; i < 12 || worldTick % 120 !== 0; i++) worldTick = world.update(FIXED_DT, IDLE).tick;
  seedRandom(SEED);
  clock.set(1_000_000);
  world.resetForClass(className);
  const hero = world.player;
  hero.skillRanks = allRanks(1);
  setHeroLevel(hero, 35);
  return { hero, lines: [], events: [], target: null, ticks: 0, worldTick };
}

function standAt(hero: PlayerState, x: number, y: number, z: number): void {
  Object.assign(hero, { x, y, z, vx: 0, vy: 0, vz: 0 });
}

/** One sturdy, slowed regular monster of the East Wilds with the hero 2.2 to its west; every other monster is put away. */
function eastWildsArena(trace: Trace): MobState {
  const regular = (mob: MobState) => !mob.isBoss && !mob.ownerId && !mob.summonerId && mob.kind !== 'healing_pillar';
  const target = world.mobs.find((mob) => regular(mob) && getZoneInfoAt(mob.spawnX, mob.spawnZ).id === 'east-wilds');
  if (!target) throw new Error('no regular monster spawns in the East Wilds any more');
  for (const mob of world.mobs) if (mob !== target) Object.assign(mob, { alive: false, respawnTimer: 1e9 });
  target.hp = target.maxHp = 100_000;
  target.freezeTimer = 1e9;
  target.roamBounds = { minX: target.x - 30, maxX: target.x + 30, minZ: target.z - 30, maxZ: target.z + 30 };
  standAt(trace.hero, target.x - 2.2, target.y, target.z);
  trace.target = target;
  return target;
}

/** Presses a skill (the Mage's Aether Beam is held for 45 ticks), waits, and checks that the cast did something. */
function cast(trace: Trace, tier: 1 | 2 | 3, slot: number, aim: { x: number; z: number }, waitTicks: number): void {
  const { hero } = trace;
  const skill = getActiveClassSkills(hero.className, tier)[slot];
  const mpBefore = hero.mp;
  const held = skill.kind === 'arcane_beam' ? 45 : 1;
  for (let i = 0; i < held; i++) step(trace, { skillSlotPressed: slot, aimWorld: { x: aim.x, z: aim.z } });
  const cooldown = hero.skillCooldowns[slot];
  if (skill.kind !== 'arcane_beam') {
    expect(cooldown, `${skill.id} went on cooldown`).toBeGreaterThan(0);
    expect(mpBefore - hero.mp, `${skill.id} MP cost`).toBeGreaterThanOrEqual(skill.mpCost - 1);
  }
  for (let i = held; i < waitTicks; i++) step(trace);
  expect(totalDamage(trace.events), `${skill.id} hurt something`).toBeGreaterThan(0);
  mark(trace, `T${tier}.${slot} ${skill.id} cd ${round(cooldown, 2)}`);
}

describe('GameWorld.update, scripted', () => {
  it('stands the two arenas on open ground away from campfires and spring mushrooms', () => {
    const trace = begin('Warrior');
    const target = eastWildsArena(trace);
    const spots = [YARD, { x: target.x - 2.2, z: target.z }, { x: target.x - 8, z: target.z }];
    for (const spot of spots) {
      const ground = sampleSupportHeight(world.map, spot.x, spot.z, 0.3, target.y + 1.5);
      expect(isPositionBlocked(world.map, spot.x, spot.z, ground, 0.3)).toBe(false);
      // A campfire heals within 3.3 and a spring mushroom launches within 1.15; the scripts stay well clear.
      const nearby = world.map.props.filter((prop) => (prop.kind === 'campfire' || prop.kind === 'bounce_shroom')
        && Math.hypot(prop.x - spot.x, prop.z - spot.z) < 9);
      expect(nearby.map((prop) => `${prop.kind} at ${prop.x},${prop.z}`)).toEqual([]);
    }
    expect(world.map.props.filter((prop) => prop.kind === 'dummy' && Math.hypot(prop.x - YARD_DUMMY.x, prop.z - YARD_DUMMY.z) < 0.01)).toHaveLength(1);
  });

  for (const className of CLASS_NAMES) {
    it(`pins a Lv.30 ${className} through the yard, a fight, a beating and a kill`, () => {
      const trace = begin(className);
      const { hero } = trace;

      // 1. Training yard: the first three 1st-job skills at the dummies (the fourth only strikes monsters),
      //    then a walk and a double jump.
      standAt(hero, YARD.x, world.map.spawn.y, YARD.z);
      for (let i = 0; i < 30; i++) step(trace);
      mark(trace, 'settle in the yard');
      for (const slot of [0, 1, 2]) {
        standAt(hero, YARD.x, hero.y, YARD.z);
        cast(trace, 1, slot, YARD_DUMMY, 75);
      }
      for (let i = 0; i < 40; i++) step(trace, { moveX: -1, moveZ: -1 });
      step(trace, { moveX: -1, moveZ: 1, jumpPressedThisTick: true, jumpHeld: true });
      for (let i = 0; i < 12; i++) step(trace, { moveX: -1, moveZ: 1, jumpHeld: true });
      step(trace, { moveX: 1, moveZ: 1, jumpPressedThisTick: true, jumpHeld: true });
      for (let i = 0; i < 66; i++) step(trace, { moveX: 1, moveZ: 1 });
      mark(trace, 'walk west, jump south, double jump east');

      // 2. East Wilds: the remaining skills at a sturdy monster that cannot hurt the hero yet. The hero steps
      //    back to the west of it before every cast, wherever the last skill carried either of them.
      const target = eastWildsArena(trace);
      hero.invulnTimer = 1e9;
      for (const tier of [1, 2, 3] as const) {
        expect(setPlayerJobTier(hero, tier, [])).toBe(true);
        hero.skillCooldowns.fill(0);
        hero.mp = hero.maxMp;
        for (const slot of tier === 1 ? [3] : [0, 1, 2, 3]) {
          // A Warrior leap flies about 8 before it slams down, so it starts that far back.
          const leap = getActiveClassSkills(className, tier)[slot].kind === 'dash_melee';
          standAt(hero, target.x - (leap ? 8 : 2.2), target.y, target.z);
          cast(trace, tier, slot, target, tier === 3 && slot >= 2 ? 330 : 75);
        }
      }

      // 3. The monster wakes up and the hero stands still and takes it.
      world.projectiles.length = 0;
      world.summons.length = 0;
      hero.invulnTimer = 0;
      target.freezeTimer = 0;
      standAt(hero, target.x - 1.2, hero.y, target.z);
      const hpBefore = hero.hp;
      for (let second = 1; second <= 6; second++) {
        for (let i = 0; i < 60; i++) step(trace);
        mark(trace, `beaten for ${second} s`);
      }
      expect(hero.hp, 'the monster hurt the hero').toBeLessThan(hpBefore);
      expect(hero.dead).toBe(false);

      // 4. One more basic attack finishes the monster: kill credit, EXP and loot.
      target.hp = 1;
      hero.invulnTimer = 1e9;
      hero.skillCooldowns.fill(0);
      standAt(hero, target.x - 1.2, target.y, target.z);
      step(trace, { skillSlotPressed: 0, aimWorld: { x: target.x, z: target.z } });
      for (let i = 0; i < 44; i++) step(trace, { skillSlotPressed: hero.className === 'Mage' ? 0 : null, aimWorld: { x: target.x, z: target.z } });
      for (let i = 0; i < 135; i++) step(trace);
      mark(trace, 'the kill');
      expect(target.alive).toBe(false);
      expect(hero.totalKills).toBe(1);
      trace.lines.push(progressLine(hero));

      dumpPins(`worldTrace.${className}`, trace.lines);
      expect(trace.lines).toEqual(WORLD_TRACE_PINS[className]);
    });
  }
});
