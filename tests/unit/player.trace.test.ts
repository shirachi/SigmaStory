import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameMap, InputState, MobState, PlayerClass, PlayerState, ProjectileState, SimEvent, SummonState, WorldDrop } from '../../src/sim/types';
import { fakeClock, seedRandom } from './helpers/determinism';
import type { FakeClock } from './helpers/determinism';
import { round } from './helpers/hash';
import { addProp, fillTiles, tinyMap } from './helpers/tinyMap';
import { FIXED_DT, IDLE, TICK_MS, damageLine, dumpPins, eventLine, heroLine, ranksLine, shotsLine, totalDamage } from './helpers/trace';
import { PLAYER_TRACE_PINS } from './pins/playerTracePins';

// Scripted tick traces of the hero through stepPlayer on a small hand-built arena: no world map, no monster AI,
// no projectile flight (those live in world.ts and are traced in world.trace.test.ts). This file is the tripwire
// for splitting src/sim/player.ts.
//
// Determinism: Math.random is seeded and performance.now is a fake clock in every test, and every test loads a
// FRESH copy of the simulation modules, because player.ts keeps module-level state (projectile counter, beam
// clock, warning throttle). Each test therefore gives the same trace alone, in any order and on any machine.
//
// When a pin fails: hero behaviour changed. If intended, update tests/unit/pins/playerTracePins.ts and say so in
// the commit message.

type Sim = Awaited<ReturnType<typeof freshSim>>;
const CLASS_NAMES: PlayerClass[] = ['Warrior', 'Mage', 'Archer'];
let clock: FakeClock;

beforeEach(() => {
  seedRandom();
  clock = fakeClock();
});

async function freshSim() {
  vi.resetModules();
  const [player, mobs, items, heroes] = await Promise.all([
    import('../../src/sim/player'), import('../../src/sim/mobs'), import('../../src/data/items'), import('./helpers/hero'),
  ]);
  return { player, mobs, items, heroes };
}

/** A flat 40 × 24 arena with two training dummies east of the hero's start. */
function arena(): GameMap {
  const map = tinyMap(40, 24);
  addProp(map, 'dummy', 12.2, 12, { id: 'dummy-near', halfWidth: 0.3, halfDepth: 0.3, height: 1.45 });
  addProp(map, 'dummy', 15, 12.8, { id: 'dummy-far', halfWidth: 0.3, halfDepth: 0.3, height: 1.45 });
  return map;
}
const START = { x: 10, z: 12 };
const AIM = { x: 12.2, z: 12 };

interface Stage {
  sim: Sim;
  map: GameMap;
  hero: PlayerState;
  mobs: MobState[];
  drops: WorldDrop[];
  projectiles: ProjectileState[];
  summons: SummonState[];
  events: SimEvent[];
  ticks: number;
}

function stage(sim: Sim, map: GameMap, className: PlayerClass, level: number, rank: number): Stage {
  const hero = sim.heroes.makeHero(className, { level, rank, map });
  Object.assign(hero, { x: START.x, y: 0, z: START.z, groundY: 0 });
  // A sturdy slime that never moves (monster AI is not stepped here), inside every skill's reach.
  const mob = sim.mobs.createRoomMob('trace-mob', 'slime', 12.4, 11.3, map, { minX: 1, maxX: 39, minZ: 1, maxZ: 23 });
  mob.hp = mob.maxHp = 1_000_000;
  return { sim, map, hero, mobs: [mob], drops: [], projectiles: [], summons: [], events: [], ticks: 0 };
}

function tick(s: Stage, input: Partial<InputState> = {}): void {
  clock.advance(TICK_MS);
  s.sim.player.stepPlayer(s.hero, { ...IDLE, ...input }, s.map, s.mobs, s.drops, s.projectiles, FIXED_DT, s.events, s.summons);
  s.ticks++;
}

const busy = (hero: PlayerState) => Boolean(hero.pendingStrike || hero.travelAttack || hero.leapSlamAttack || hero.skyVolley
  || hero.inferno || hero.attackAnimTimer > 0 || hero.beamTimer > 0 || !hero.grounded || Math.hypot(hero.vx, hero.vz) > 0.01);

describe('every skill, cast once from a standing start', () => {
  // One line per skill: cooldown and MP cost on the cast tick, ticks until the hero is idle again, hits/damage/crits
  // on the dummies and on the slime, the shots it spawned, the events it emitted and where the hero ended up.
  // Each cast uses a fresh Lv.30 hero (every skill at rank 3) and its own random seed, so a change to one skill
  // moves only that skill's line.
  for (const className of CLASS_NAMES) {
    it(`pins all twelve ${className} skills`, async () => {
      const sim = await freshSim();
      const lines: string[] = [];
      for (const tier of [1, 2, 3] as const) {
        for (const slot of [0, 1, 2, 3] as const) {
          seedRandom(1000 + tier * 10 + slot);
          const s = stage(sim, arena(), className, 30, 3);
          expect(sim.player.setPlayerJobTier(s.hero, tier, [])).toBe(true);
          const skill = sim.items.getActiveClassSkills(className, tier)[slot];
          const mpBefore = s.hero.mp;
          // The Mage's Aether Beam burns while its key is held; every other skill is one press.
          const held = skill.kind === 'arcane_beam' ? 45 : 1;
          for (let i = 0; i < held; i++) tick(s, { skillSlotPressed: slot, aimWorld: AIM });
          const cooldown = s.hero.skillCooldowns[slot];
          const cost = mpBefore - s.hero.mp;
          while (busy(s.hero) && s.ticks < 600) tick(s);
          expect(s.ticks, `${skill.id} never settled`).toBeLessThan(600);
          if (skill.kind !== 'arcane_beam') {
            expect(s.hero.lastSkillSlot, skill.id).toBe(slot);
            expect(cooldown, `${skill.id} went on cooldown`).toBeGreaterThan(0);
            expect(cost, `${skill.id} MP cost`).toBe(skill.mpCost);
          }
          const effect = totalDamage(s.events) + s.projectiles.length + s.summons.length + s.hero.guardBuffTimer + s.hero.buffTimer;
          expect(effect, `${skill.id} did something`).toBeGreaterThan(0);
          lines.push([
            `T${tier}.${slot} ${skill.id}: cd ${round(cooldown, 2)} mp -${cost} ticks ${s.ticks}`,
            `dummies ${damageLine(s.events, 'dummy_hit')}`, `mob ${damageLine(s.events, 'mob_hit')}`,
            `shots ${shotsLine(s.projectiles)}`, `summons ${s.summons.length}`, eventLine(s.events), heroLine(s.hero),
          ].join(' | '));
        }
      }
      dumpPins(`playerTrace.skills.${className}`, lines);
      expect(lines).toEqual(PLAYER_TRACE_PINS.skills[className]);
    });
  }
});

describe('movement script', () => {
  it('pins a Lv.12 Warrior walking, jumping, double jumping, swimming and climbing', async () => {
    const sim = await freshSim();
    const map = arena();
    fillTiles(map, 20, 13, 24, 21, 'water', false, 0); // a pool to swim through
    fillTiles(map, 25, 13, 27, 21, 'grass_hill', true, 0.3); // a bank the swimmer climbs out onto
    fillTiles(map, 28, 13, 30, 21, 'mountain_rock', true, 1.2); // a ledge that needs a jump
    addProp(map, 'crate', 7, 12, { halfWidth: 0.4, halfDepth: 0.4, height: 0.3, standable: true }); // steps over it
    addProp(map, 'tree', 6.1, 14.5, { halfWidth: 0.4, halfDepth: 0.4, height: 3 }); // stops against it
    const s = stage(sim, map, 'Warrior', 12, 1);
    s.mobs.length = 0;
    const lines: string[] = [];
    // Screen-aligned input: +X/+Z on screen is the world diagonal, so east is (1, 1) and south is (-1, 1).
    const EAST = { moveX: 1, moveZ: 1 };
    const WEST = { moveX: -1, moveZ: -1 };
    const SOUTH = { moveX: -1, moveZ: 1 };
    const script: Array<[string, number, Partial<InputState>]> = [
      ['stand', 20, {}],
      ['walk west onto the crate', 33, WEST],
      ['walk west off the crate', 12, WEST],
      ['stop', 15, {}],
      ['walk south into the tree (blocked)', 50, SOUTH],
      ['jump', 1, { jumpPressedThisTick: true, jumpHeld: true }],
      ['rise', 14, { jumpHeld: true }],
      ['double jump east', 1, { ...EAST, jumpPressedThisTick: true, jumpHeld: true }],
      ['fly east', 40, { ...EAST, jumpHeld: true }],
      ['run east to the pool', 95, EAST],
      ['swim east', 45, EAST],
      ['climb the bank', 55, EAST],
      ['walk into the ledge', 30, EAST],
      ['jump at the ledge', 1, { ...EAST, jumpPressedThisTick: true, jumpHeld: true }],
      ['land on the ledge', 45, { ...EAST, jumpHeld: true }],
      ['run off the ledge to the east edge', 150, EAST],
      ['tap jump (short hop)', 1, { jumpPressedThisTick: true }],
      ['fall back down', 40, {}],
    ];
    const start = { x: s.hero.x, z: s.hero.z };
    for (const [name, ticks, input] of script) {
      for (let i = 0; i < ticks; i++) tick(s, input);
      lines.push(`t${s.ticks} ${name}: ${heroLine(s.hero)}`);
    }
    lines.push(`events: ${eventLine(s.events)}`);
    dumpPins('playerTrace.movement', lines);
    expect(Math.hypot(s.hero.x - start.x, s.hero.z - start.z)).toBeGreaterThan(20);
    expect(s.events.filter((event) => event.type === 'jumped').length).toBe(3);
    expect(s.events.filter((event) => event.type === 'double_jumped').length).toBe(1);
    expect(s.events.some((event) => event.type === 'swim_splash')).toBe(true);
    expect(lines).toEqual(PLAYER_TRACE_PINS.movement);
  });
});

describe('continuous fight script', () => {
  // 720 fixed ticks per class without resets: skills on their natural cooldowns, scripted hits on the hero, a
  // potion, skill points spent mid-fight and two job tier switches. One line per second.
  for (const className of CLASS_NAMES) {
    it(`pins a 12-second ${className} fight`, async () => {
      const sim = await freshSim();
      const s = stage(sim, arena(), className, 30, 1);
      s.hero.tierSp = [6, 6, 6, 0];
      sim.player.addItemToInventory(s.hero, 'hp_pot_m', 3);
      const lines: string[] = [];
      let casts = 0;
      for (let t = 0; t < 720; t++) {
        const input: Partial<InputState> = {};
        if (t >= 30 && t < 50) Object.assign(input, { moveX: 1, moveZ: 0 });
        if (t === 40 || t === 315 || t === 325) Object.assign(input, { jumpPressedThisTick: true, jumpHeld: true });
        if (t >= 300 && t < 330) Object.assign(input, { moveX: 0, moveZ: -1 });
        if (t % 45 === 0) Object.assign(input, { skillSlotPressed: (t / 45) % 4, aimWorld: AIM });
        if (t === 130 || t === 370 || t === 610) sim.player.damagePlayer(s.hero, s.map, 60, -1, 0, s.events);
        if (t === 200) sim.player.upgradeSkillLevel(s.hero, 1, 1, s.events, 4);
        if (t === 240) expect(sim.player.setPlayerJobTier(s.hero, 2, s.events)).toBe(true);
        if (t === 400) input.useHpPotionPressed = true;
        if (t === 440) sim.player.upgradeSkillLevel(s.hero, 2, 0, s.events, 6);
        if (t === 480) expect(sim.player.setPlayerJobTier(s.hero, 3, s.events)).toBe(true);
        const cooldownsBefore = [...s.hero.skillCooldowns];
        tick(s, input);
        if (s.hero.skillCooldowns.some((cooldown, slot) => cooldown > cooldownsBefore[slot])) casts++;
        if ((t + 1) % 60 === 0) {
          lines.push([
            `t${t + 1}: ${heroLine(s.hero)}`, ranksLine(s.hero), `casts ${casts}`,
            `dummies ${damageLine(s.events, 'dummy_hit')}`, `mob ${damageLine(s.events, 'mob_hit')}`,
            `shots ${s.projectiles.length}`, `summons ${s.summons.length}`,
          ].join(' | '));
        }
      }
      lines.push(`events: ${eventLine(s.events)}`);
      expect(casts, 'skills that actually went off').toBeGreaterThanOrEqual(10);
      expect(s.hero.hp, 'the scripted hits landed').toBeLessThan(s.hero.maxHp);
      expect(s.hero.dead).toBe(false);
      dumpPins(`playerTrace.fight.${className}`, lines);
      expect(lines).toEqual(PLAYER_TRACE_PINS.fight[className]);
    });
  }
});
