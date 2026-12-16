import { describe, expect, it } from 'vitest';
import { createTrainingMeadowMap } from '../../src/sim/map';
import { createInitialPlayer } from '../../src/sim/player';
import { WATER_ROCK_RESPAWN_SECONDS, WaterRockSystem } from '../../src/sim/waterRocks';
import type { SimEvent } from '../../src/sim/types';

describe('WaterRockSystem', () => {
  it('places 10-15 varying-size rocks at every non-lava pond and river and supports pick-up, throw, splash, and 1-hour respawn', () => {
    const map = createTrainingMeadowMap();
    const sys = new WaterRockSystem(map);
    const byBody = new Map<string, number>();
    const sizes = new Set<string>();
    for (const rock of sys.rocks) {
      byBody.set(rock.bodyId, (byBody.get(rock.bodyId) ?? 0) + 1);
      sizes.add(rock.size);
    }

    for (const pond of map.ponds) {
      if (pond.lava) continue;
      const count = byBody.get(pond.id) ?? 0;
      expect(count, `pond ${pond.id}`).toBeGreaterThanOrEqual(10);
      expect(count, `pond ${pond.id}`).toBeLessThanOrEqual(15);
    }

    const riverBodies = [...byBody.entries()].filter(([id]) => id.startsWith('river_'));
    expect(riverBodies.length).toBeGreaterThan(0);
    for (const [id, count] of riverBodies) {
      expect(count, id).toBeGreaterThanOrEqual(10);
      expect(count, id).toBeLessThanOrEqual(15);
    }
    expect(sizes.has('small')).toBe(true);
    expect(sizes.has('head')).toBe(true);
    expect(sizes.has('giant')).toBe(true);

    const pond = map.ponds.find((p) => !p.lava)!;
    const rock = sys.rocks.find((r) => r.bodyId === pond.id)!;
    const player = createInitialPlayer(map, 'Warrior');
    player.x = rock.x;
    player.y = rock.y;
    player.z = rock.z;

    const bagBefore = player.inventory.length;
    const events: SimEvent[] = [];
    expect(sys.tryPickUp(player, events)).toBe(true);
    expect(rock.pickedUp).toBe(true);
    expect(rock.respawnTimer).toBe(WATER_ROCK_RESPAWN_SECONDS);
    expect(sys.held?.id).toBe(rock.id);
    expect(player.inventory.length).toBe(bagBefore);

    expect(sys.tryThrowHeld(player, { x: pond.cx, z: pond.cz }, events)).toBe(true);
    expect(sys.held).toBeNull();
    expect(sys.thrown.length).toBe(1);

    for (let i = 0; i < 120; i++) sys.step(1 / 60, events);
    expect(sys.thrown.length).toBe(0);
    const splash = events.find((e) => e.type === 'rock_splash');
    expect(splash).toBeDefined();
    expect(events).toContainEqual({type:'sfx',sound:rock.size});
    expect(splash && splash.type === 'rock_splash' && splash.inWater).toBe(true);

    sys.step(WATER_ROCK_RESPAWN_SECONDS - 10, events);
    expect(rock.pickedUp).toBe(true);
    sys.step(12, events);
    expect(rock.pickedUp).toBe(false);
  });
});
