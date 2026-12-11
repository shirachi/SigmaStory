import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkSimulationInvariants, HIGHEST_Y, INVARIANTS_ENABLED, LOWEST_Y, MAX_OVERLAP_TICKS,
} from '../src/sim/invariants';
import type { InvariantState } from '../src/sim/invariants';
import type { GameMap, PlayerState } from '../src/sim/types';
import { GameWorld } from '../src/sim/world';
import { fakeClock, seedRandom, stubSaveSlot } from './unit/helpers/determinism';
import { CLASSES, makeHero } from './unit/helpers/hero';
import { addProp, tinyMap } from './unit/helpers/tinyMap';
import { FIXED_DT, IDLE } from './unit/helpers/trace';

const BAD_NUMBERS: Array<[string, unknown]> = [['NaN', NaN], ['undefined', undefined], ['negative', -1], ['infinite', Infinity]];

function validState(change: Partial<PlayerState> = {}, map: GameMap = tinyMap()): InvariantState {
  const player = Object.assign(makeHero('Warrior', { map }), change);
  return { player, map, tick: 120, overlapTicks: 0 };
}

function inWallMap(): GameMap {
  const map = tinyMap();
  addProp(map, 'house', 6, 6, { halfWidth: 6, halfDepth: 6, height: 10 });
  return map;
}

describe('a valid state', () => {
  it.each(CLASSES)('passes for a new %s and at a high level', (className) => {
    const map = tinyMap();
    for (const level of [1, 10, 45, 100]) {
      expect(checkSimulationInvariants({ player: makeHero(className, { map, level }), map, tick: 1, overlapTicks: 0 })).toBe(0);
    }
  });

  it('passes with nothing in the bag, no gold and no health left', () => {
    expect(checkSimulationInvariants(validState({ inventory: [], gold: 0, hp: 0, mp: 0, xp: 0 }))).toBe(0);
  });

  it('passes with five different rings', () => {
    const state = validState();
    Object.assign(state.player.equipped, { ring1: 'a', ring2: 'b', ring3: 'c', ring4: 'd', ring5: 'e' });
    expect(checkSimulationInvariants(state)).toBe(0);
  });

  it('passes exactly on the caps and the height limits', () => {
    const state = validState();
    for (const [x, y, z] of [[6, LOWEST_Y, 6], [6, HIGHEST_Y, 6]]) {
      Object.assign(state.player, { x, y, z, hp: state.player.maxHp, mp: state.player.maxMp });
      expect(() => checkSimulationInvariants(state)).not.toThrow();
    }
  });
});

describe('broken numbers', () => {
  for (const stat of ['hp', 'maxHp', 'mp', 'maxMp', 'xp', 'level', 'gold'] as const) {
    it.each(BAD_NUMBERS)(`catches ${stat} being %s`, (_name, value) => {
      expect(() => checkSimulationInvariants(validState({ [stat]: value }))).toThrow(`player.${stat} is ${String(value)}`);
    });
  }

  it('catches HP above max HP and MP above max MP', () => {
    expect(() => checkSimulationInvariants(validState({ hp: 101, maxHp: 100 }))).toThrow('player.hp is 101, above player.maxHp (100)');
    expect(() => checkSimulationInvariants(validState({ mp: 51, maxMp: 50 }))).toThrow('player.mp is 51, above player.maxMp (50)');
  });
});

describe('broken positions', () => {
  it.each([
    ['x', -0.1], ['x', 12.1], ['x', NaN], ['z', -0.1], ['z', 12.1], ['z', NaN],
    ['y', LOWEST_Y - 0.1], ['y', HIGHEST_Y + 0.1], ['y', NaN],
  ] as const)('catches %s at %d', (axis, value) => {
    expect(() => checkSimulationInvariants(validState({ [axis]: value }))).toThrow(`player.${axis} is ${value}, outside`);
  });

  it('counts ticks inside a wall and throws on the one after the limit', () => {
    const state = validState({ x: 6, y: 0, z: 6 }, inWallMap());
    for (let tick = 1; tick <= MAX_OVERLAP_TICKS; tick++) {
      state.overlapTicks = checkSimulationInvariants(state);
      expect(state.overlapTicks).toBe(tick);
    }
    expect(() => checkSimulationInvariants(state)).toThrow(`solid collider for ${MAX_OVERLAP_TICKS + 1} ticks`);
  });

  it('starts counting again once the hero is out', () => {
    const state = validState({ x: 6, y: 0, z: 6 }, inWallMap());
    state.overlapTicks = MAX_OVERLAP_TICKS;
    expect(checkSimulationInvariants({ ...state, map: tinyMap() })).toBe(0);
  });
});

describe('broken gear and bags', () => {
  it('catches one ring worn twice', () => {
    const state = validState();
    Object.assign(state.player.equipped, { ring2: 'copper_ring', ring5: 'copper_ring' });
    expect(() => checkSimulationInvariants(state)).toThrow('"copper_ring" is worn in both ring2 and ring5');
  });

  it('catches one item in a gear slot and a ring slot', () => {
    const state = validState();
    Object.assign(state.player.equipped, { accessory: 'charm', ring1: 'charm' });
    expect(() => checkSimulationInvariants(state)).toThrow('"charm" is worn in both accessory and ring1');
  });

  it.each([[0], [-2], [NaN]])('catches a stack of %d', (qty) => {
    expect(() => checkSimulationInvariants(validState({ inventory: [{ itemId: 'hp_pot_s', qty }] }))).toThrow(`the bag holds ${qty} of "hp_pot_s"`);
  });
});

it('says what broke, where, why it matters and how to fix it', () => {
  const check = () => checkSimulationInvariants(validState({ hp: NaN }));
  for (const part of [/at tick 120/, /Warrior Lv\.1 at x=6/, /Why: {2}\S/, /Fix: {2}\S/]) expect(check).toThrow(part);
});

describe('inside GameWorld.update', () => {
  let world: GameWorld;

  beforeAll(() => {
    world = new GameWorld();
  }, 60_000);

  beforeEach(() => {
    stubSaveSlot();
    seedRandom();
    fakeClock();
    world.resetForClass('Mage');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is switched on under the test runner', () => {
    expect(INVARIANTS_ENABLED).toBe(true);
  });

  it('lets a second of normal play through', () => {
    expect(() => { for (let tick = 0; tick < 60; tick++) world.update(FIXED_DT, { ...IDLE, moveX: 1 }); }).not.toThrow();
  });

  it('stops the tick that breaks a rule', () => {
    world.player.gold = NaN;
    expect(() => world.update(FIXED_DT, IDLE)).toThrow('player.gold is NaN');
  });
});
