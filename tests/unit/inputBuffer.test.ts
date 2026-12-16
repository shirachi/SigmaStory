import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialPlayer, stepPlayer } from '../../src/sim/player';
import { COYOTE_TIME, JUMP_BUFFER_TIME, SKILL_BUFFER_TIME } from '../../src/sim/playerMotion';
import type { InputState, SimEvent } from '../../src/sim/types';
import { fakeClock, seedRandom } from './helpers/determinism';
import { fillTiles, tinyMap } from './helpers/tinyMap';
import { FIXED_DT, IDLE } from './helpers/trace';

describe('input buffering & coyote time (100–150ms QoL)', () => {
  beforeEach(() => {
    seedRandom(42);
    fakeClock();
  });

  it('keeps coyote time and input buffer windows within 100–150ms', () => {
    expect(COYOTE_TIME).toBeGreaterThanOrEqual(0.1);
    expect(COYOTE_TIME).toBeLessThanOrEqual(0.15);
    expect(JUMP_BUFFER_TIME).toBeGreaterThanOrEqual(0.1);
    expect(JUMP_BUFFER_TIME).toBeLessThanOrEqual(0.15);
    expect(SKILL_BUFFER_TIME).toBeGreaterThanOrEqual(0.1);
    expect(SKILL_BUFFER_TIME).toBeLessThanOrEqual(0.15);
  });

  it('allows jumping ~110ms after walking off a ledge via coyote time', () => {
    const map = tinyMap(24, 24);
    fillTiles(map, 0, 0, 10, 23, 'stone_ledge', true, 1.5);
    fillTiles(map, 11, 0, 23, 23, 'grass', true, 0);
    const hero = createInitialPlayer(map, 'Warrior');
    Object.assign(hero, { x: 11.25, y: 1.5, z: 12, groundY: 1.5, grounded: true });
    const events: SimEvent[] = [];

    const walkEast: InputState = { ...IDLE, moveX: 1, moveZ: 1 };
    for (let i = 0; i < 6; i++) {
      stepPlayer(hero, walkEast, map, [], [], [], FIXED_DT, events);
    }
    expect(hero.grounded).toBe(false);
    expect(hero.coyoteTimer).toBeGreaterThan(0);

    stepPlayer(hero, { ...walkEast, jumpPressedThisTick: true, jumpHeld: true }, map, [], [], [], FIXED_DT, events);
    expect(events.some((e) => e.type === 'jumped')).toBe(true);
    expect(hero.vy).toBeGreaterThan(5);
  });

  it('buffers a jump pressed ~115ms before landing and triggers immediately on touch-down', () => {
    const map = tinyMap(20, 20);
    const hero = createInitialPlayer(map, 'Warrior');
    Object.assign(hero, { x: 10, y: 0.22, z: 10, vy: -3.2, grounded: false, coyoteTimer: 0, jumpsRemaining: 0 });
    const events: SimEvent[] = [];

    stepPlayer(hero, { ...IDLE, jumpPressedThisTick: true, jumpHeld: true }, map, [], [], [], FIXED_DT, events);
    expect(events.some((e) => e.type === 'jumped')).toBe(false);
    expect(hero.jumpBufferTimer).toBeGreaterThan(0.1);

    for (let i = 0; i < 6; i++) {
      stepPlayer(hero, { ...IDLE, jumpHeld: true }, map, [], [], [], FIXED_DT, events);
    }
    expect(events.some((e) => e.type === 'jumped')).toBe(true);
  });

  it('buffers a skill cast pressed 115ms before animation/cooldown recovery ends instead of dropping it', () => {
    const map = tinyMap(20, 20);
    const hero = createInitialPlayer(map, 'Warrior');
    const events: SimEvent[] = [];

    stepPlayer(hero, { ...IDLE, skillSlotPressed: 0, aimWorld: { x: 12, z: 10 } }, map, [], [], [], FIXED_DT, events);
    expect(hero.skillCooldowns[0]).toBeGreaterThan(0.3);

    while (hero.skillCooldowns[0] > 0.115) {
      stepPlayer(hero, IDLE, map, [], [], [], FIXED_DT, events);
    }
    events.length = 0;

    stepPlayer(hero, { ...IDLE, skillSlotPressed: 0, aimWorld: { x: 12, z: 10 } }, map, [], [], [], FIXED_DT, events);
    expect(hero.bufferedSkill).not.toBeNull();

    let fired = false;
    for (let i = 0; i < 10; i++) {
      const cdBefore = hero.skillCooldowns[0];
      stepPlayer(hero, IDLE, map, [], [], [], FIXED_DT, events);
      if (hero.skillCooldowns[0] > cdBefore) {
        fired = true;
        break;
      }
    }
    expect(fired).toBe(true);
  });

  it('expires a buffered skill press if recovery takes longer than the 135ms buffer window', () => {
    const map = tinyMap(20, 20);
    const hero = createInitialPlayer(map, 'Warrior');
    hero.skillCooldowns[0] = 0.35;
    const events: SimEvent[] = [];

    stepPlayer(hero, { ...IDLE, skillSlotPressed: 0 }, map, [], [], [], FIXED_DT, events);
    expect(hero.bufferedSkill).not.toBeNull();

    for (let i = 0; i < 12; i++) {
      stepPlayer(hero, IDLE, map, [], [], [], FIXED_DT, events);
    }
    expect(hero.bufferedSkill).toBeNull();
  });
});
