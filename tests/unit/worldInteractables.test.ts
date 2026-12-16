import { describe, expect, it } from 'vitest';
import { createInitialPlayer } from '../../src/sim/player';
import type { ProjectileState, SimEvent, WorldDrop } from '../../src/sim/types';
import { BREAKABLE_RESPAWN_SECONDS, WorldInteractables } from '../../src/sim/worldInteractables';
import { addProp, tinyMap } from './helpers/tinyMap';

describe('WorldInteractables (destructible crates/barrels & regional lore inspectables)', () => {
  it('shatters crates and barrels on melee/AOE attacks, drops minor loot, clears collision, and respawns after 45s', () => {
    const map = tinyMap(40, 40);
    const crate = addProp(map, 'crate', 12, 10, { id: 'test_crate_1', halfWidth: 0.45, halfDepth: 0.45, height: 0.8, solid: true, standable: true });
    const barrel = addProp(map, 'barrel', 10, 14, { id: 'test_barrel_1', halfWidth: 0.4, halfDepth: 0.4, height: 0.9, solid: true, standable: true });
    const interactables = new WorldInteractables(map);
    const hero = createInitialPlayer(map, 'Warrior');
    Object.assign(hero, { x: 10.5, y: 0, z: 10 });

    const drops: WorldDrop[] = [];
    const events: SimEvent[] = [
      { type: 'slash', x: 10.5, y: 0.6, z: 10, angle: 0, reach: 2.5 },
    ];
    const projectiles: ProjectileState[] = [
      {
        id: 'p_arrow',
        fromPlayer: true,
        style: 'arrow',
        x: 10,
        y: 0.5,
        z: 13.85,
        vx: 0,
        vz: 12,
        damage: 20,
        radius: 0.3,
        splashRadius: 0,
        life: 0,
        maxLife: 1,
        hitIds: new Set(),
      },
    ];

    interactables.step(1 / 60, hero, events, 0, projectiles, drops, 12);

    expect(interactables.brokenPropIds).toContain('test_crate_1');
    expect(interactables.brokenPropIds).toContain('test_barrel_1');
    expect(crate.solid).toBe(false);
    expect(crate.standable).toBe(false);
    expect(barrel.solid).toBe(false);
    expect(events.filter((e) => e.type === 'prop_shatter')).toHaveLength(2);
    expect(projectiles).toHaveLength(0);
    expect(drops.length).toBeGreaterThan(0);

    Object.assign(hero, { x: 25, z: 25 });
    interactables.step(BREAKABLE_RESPAWN_SECONDS + 1, hero, [], 0, [], drops, 3000);
    expect(interactables.brokenPropIds).toHaveLength(0);
    expect(crate.solid).toBe(true);
    expect(crate.standable).toBe(true);
  });

  it('provides regional lore titles and lines for signposts, statues, telescopes, and fountains', () => {
    const map = tinyMap(40, 40);
    addProp(map, 'signpost', 10, 10, { id: 'silk_post_1', height: 1.4 });
    addProp(map, 'star_telescope', 20, 20, { id: 'scope_1', height: 1.8 });
    const interactables = new WorldInteractables(map);
    const hero = createInitialPlayer(map, 'Mage');

    Object.assign(hero, { x: 10.8, y: 0, z: 10 });
    const signPrompt = interactables.findNearbyInspectable(hero);
    expect(signPrompt?.verb).toBe('Read');
    expect(signPrompt?.lines.length).toBeGreaterThan(0);

    Object.assign(hero, { x: 20.9, y: 0, z: 20 });
    const scopePrompt = interactables.findNearbyInspectable(hero);
    expect(scopePrompt?.verb).toBe('Inspect');
    expect(scopePrompt?.title).toContain('Scope');
  });
});
