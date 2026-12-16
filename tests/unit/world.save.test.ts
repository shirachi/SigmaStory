import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { addItemToInventory } from '../../src/sim/player';
import { MAX_INVENTORY_STACK, SAVE_SCHEMA_VERSION } from '../../src/sim/saveSchema';
import type { PlayerClass, PlayerState } from '../../src/sim/types';
import { GameWorld } from '../../src/sim/world';
import { WEST_PAD, WORLD_LAYOUT, migrateWorldPosition } from '../../src/sim/worldLayout';
import { fakeClock, seedRandom, stubSaveSlot } from './helpers/determinism';
import { round } from './helpers/hash';
import { setHeroLevel } from './helpers/hero';
import { canonical } from './helpers/mapFingerprint';
import { IDLE } from './helpers/trace';

// Saving and loading a hero through GameWorld (src/sim/world.ts): what a save holds, that it survives a round
// trip, how old saves are brought up to date (world layout, skill tree, ring holders) and what damaged saves do.
// Saves live in the player's browser and on the server, so a refactor that changes any of this loses heroes.
//
// When a pin fails: the save format or load behaviour changed. If intended, update the pin and say so in the
// commit message (and check that existing saves still load).

type PlayerSavePayload = ReturnType<GameWorld['exportSavePayload']>;
type Save = PlayerSavePayload & Record<string, unknown>;
const SAVE_KEY = 'become_sigma_save_v3';
const CLASS_NAMES: PlayerClass[] = ['Warrior', 'Mage', 'Archer'];
const FULL = [10, 10, 10, 10];

let world: GameWorld;
let slot: Map<string, string>;
let warriorSave: Save | undefined;

beforeAll(() => {
  world = new GameWorld();
}, 60_000);

beforeEach(() => {
  slot = stubSaveSlot();
  seedRandom();
  fakeClock();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A save as it comes back from storage: plain JSON, so `undefined` fields are gone and NaN is null. */
const stored = (save: unknown): Save => JSON.parse(JSON.stringify(save)) as Save;
const freshSave = (className: PlayerClass = 'Warrior'): Save => {
  world.resetForClass(className);
  return stored(world.exportSavePayload());
};
const load = (save: unknown): PlayerState => {
  world.applySavePayload(stored(save));
  return world.player;
};
/** A fresh Warrior save with fields replaced, as a hand-edited or older save would have them. */
const edited = (changes: Record<string, unknown>, journal: Record<string, unknown> = {}): Save => {
  warriorSave ??= freshSave();
  const base = stored(warriorSave);
  return { ...base, ...changes, journal: { ...base.journal, ...journal } } as Save;
};
const spawn = () => world.map.spawn;
const place = (hero: PlayerState) => (hero.x === spawn().x && hero.z === spawn().z ? 'spawn' : `${round(hero.x, 3)},${round(hero.z, 3)}`);

/** A Lv.37 Mage with a history: stats spent, loot, a ring, kills, a map pin, standing at the East Wilds waystone. */
function playedSave(): Save {
  world.resetForClass('Mage');
  const hero = world.player;
  setHeroLevel(hero, 37);
  hero.ap = 12;
  expect(world.allocateStat('int', 5)).toBe(true);
  Object.assign(hero, { gold: 4321, xp: 777, totalKills: 250, bossKills: 2, weaponStars: 3, expBuffTimer: 90 });
  addItemToInventory(hero, 'slime_gel', 14);
  addItemToInventory(hero, 'crypt_spell_tome', 1);
  expect(world.equipItem('crypt_spell_tome')).toBe(true);
  const waystone = world.map.fastTravelPoints.find((point) => point.id === 'east-wilds');
  if (!waystone) throw new Error('the East Wilds waystone is gone');
  Object.assign(hero, { x: waystone.x, z: waystone.z });
  hero.journal.customPin = { x: 600, z: 200 };
  hero.journal.waystones.push('east-wilds');
  return stored(world.exportSavePayload());
}

describe('what a save holds', () => {
  it('has exactly these fields', () => {
    const save = freshSave();
    expect(Object.keys(save).sort()).toEqual([
      'ap', 'appearance', 'baseMaxHp', 'baseMaxMp', 'bossKills', 'className', 'equipped', 'gold', 'inventory', 'journal', 'level',
      'quests', 'schemaVersion', 'skillRanks', 'sp', 'stats', 'tierSp', 'totalKills', 'weaponStars', 'x', 'xp', 'xpToNext', 'y', 'z',
    ]);
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(Object.keys(save.journal ?? {}).sort()).toEqual([
      'bestCombo', 'clearedEncounters', 'clockSeconds', 'conversations', 'customPin', 'defeats', 'expBuffRemaining', 'exploredZones',
      'fogSeeded', 'hunt', 'huntsFinished', 'openedChests', 'reachedAreas', 'revealed', 'seals', 'waypoint', 'waystones', 'worldLayout',
    ]);
  });

  it('starts a new Warrior at the spawn point, at 9 in the morning, on the current world layout', () => {
    const save = freshSave();
    expect([save.className, save.level, save.xp, save.xpToNext, save.gold, save.ap]).toEqual(['Warrior', 1, 0, 600, 60, 3]);
    expect([save.x, save.y, save.z]).toEqual([spawn().x, spawn().y, spawn().z]);
    expect(save.journal?.worldLayout).toBe(WORLD_LAYOUT);
    expect(save.journal?.clockSeconds).toBe(540);
    expect(save.skillRanks).toEqual([[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    expect(save.equipped).toEqual({
      weapon: 'rusty_blade', helmet: null, armor: 'warrior_rags', boots: 'warrior_rag_wraps', accessory: null,
      ring1: null, ring2: null, ring3: null, ring4: null, ring5: null,
    });
  });
});

describe('saving and loading', () => {
  it.each(CLASS_NAMES)('gives a new %s back unchanged', (className) => {
    const save = freshSave(className);
    load(save);
    expect(stored(world.exportSavePayload())).toEqual(save);
  });

  it('gives a played hero back unchanged, healed to full', () => {
    const save = playedSave();
    world.resetForClass('Warrior');
    const hero = load(save);
    expect(stored(world.exportSavePayload())).toEqual(save);
    expect([hero.className, hero.level, hero.gold, hero.xp, hero.stats.int]).toEqual(['Mage', 37, 4321, 777, save.stats?.int]);
    expect([hero.hp, hero.mp]).toEqual([hero.maxHp, hero.maxMp]);
    expect(hero.equipped.accessory).toBe('crypt_spell_tome');
    expect(hero.expBuffTimer).toBe(90);
  });

  it('gives the same hero when the same save is loaded twice', () => {
    const save = playedSave();
    const first = canonical(load(save));
    expect(canonical(load(save))).toBe(first);
  });

  it('writes the save to the browser slot, tells the cloud hook, and reads it back', () => {
    const save = playedSave();
    const sent: PlayerSavePayload[] = [];
    world.setCloudSaveHook((payload) => sent.push(payload));
    slot.clear(); // spending stat points and equipping gear save on their own
    expect(world.hasSavedGame()).toBe(false);
    world.saveToStorage();
    world.saveToStorage(false);
    expect(sent).toHaveLength(1);
    expect(world.hasSavedGame()).toBe(true);
    expect(JSON.parse(slot.get(SAVE_KEY) ?? 'null')).toEqual(save);
    world.resetForClass('Archer');
    expect(world.loadFromStorage()).toBe(true);
    expect(stored(world.exportSavePayload())).toEqual(save);
    world.setCloudSaveHook(() => undefined);
  });

  it('refuses an empty or unreadable slot and leaves the current hero alone', () => {
    world.resetForClass('Archer');
    const hero = world.player;
    expect(world.loadFromStorage()).toBe(false);
    slot.set(SAVE_KEY, '{"className": "Mage", "level": 5');
    expect(world.loadFromStorage()).toBe(false);
    expect(world.player).toBe(hero);
  });

  it('wakes a loaded hero alive, cured and at full health whatever state was saved', () => {
    const hero = load(edited({
      dead: true, hp: 1, mp: 0, burnTimer: 9, chillTimer: 9, poisonTimer: 9, shockTimer: 9, inWater: true, inLava: true,
      mountState: 'riding', guardBuffTimer: 9, beamTimer: 9, townTeleportCooldown: 99, xpToNext: 5,
    }));
    expect([hero.dead, hero.burnTimer, hero.chillTimer, hero.poisonTimer, hero.shockTimer, hero.inWater, hero.inLava])
      .toEqual([false, 0, 0, 0, 0, false, false]);
    expect([hero.mountState, hero.guardBuffTimer, hero.beamTimer, hero.townTeleportCooldown]).toEqual(['none', 0, 0, 0]);
    expect([hero.hp, hero.mp, hero.xpToNext]).toEqual([hero.maxHp, hero.maxMp, 600]);
  });
});

describe('where a loaded hero stands', () => {
  it('keeps the saved position of a save on the current layout', () => {
    expect(place(load(edited({ x: 300, y: 0, z: 150 })))).toBe('300,150');
  });

  it('moves a save from the layout before the western lands east by the padding, once', () => {
    const hero = load(edited({ x: 300, y: 0, z: 150 }, { worldLayout: 4, customPin: { x: 100, z: 50 } }));
    expect(place(hero)).toBe(`${300 + WEST_PAD},150`);
    expect(hero.journal.customPin).toEqual({ x: 100 + WEST_PAD, z: 50 });
    const again = load(world.exportSavePayload());
    expect(place(again)).toBe(`${300 + WEST_PAD},150`);
    expect(again.journal.customPin).toEqual({ x: 100 + WEST_PAD, z: 50 });
    expect(again.journal.worldLayout).toBe(WORLD_LAYOUT);
  });

  // Where the same five saved spots end up for every older layout. "spawn" means the migrated spot is not
  // standable ground (void or outside the world) and the hero is put at the spawn point instead.
  it('pins where older layouts put a hero', () => {
    const spots: Array<[number, number]> = [[300, 150], [200, 100], [359.5, 241.8], [120, 60], [50, 300]];
    const lines: string[] = [];
    for (const layout of [0, 1, 2, 3, 4]) {
      const ends = spots.map(([x, z]) => {
        const hero = load(edited({ x, y: 0, z }, { worldLayout: layout }));
        const migrated = migrateWorldPosition(x, z, layout);
        if (place(hero) !== 'spawn') expect([hero.x, hero.z]).toEqual([migrated.x, migrated.z]);
        return place(hero);
      });
      lines.push(`layout ${layout}: ${ends.join(' | ')}`);
    }
    expect(lines).toEqual([
      'layout 0: 642.39,146 | spawn | 752.233,237.8 | spawn | 266.847,296',
      'layout 1: 642.39,146 | spawn | 752.233,237.8 | spawn | 266.847,296',
      'layout 2: 291.8,146 | spawn | 380.403,237.8 | 39.717,62 | 161.912,296',
      'layout 3: spawn | spawn | 344.599,185.8 | spawn | 144.342,244',
      'layout 4: 476,150 | spawn | spawn | spawn | 226,300', // the third spot is the old spawn point itself
    ]);
  });

  it('treats a save with no layout number as the oldest layout', () => {
    const oldest = place(load(edited({ x: 300, y: 0, z: 150 }, { worldLayout: 0 })));
    expect(place(load(edited({ x: 300, y: 0, z: 150 }, { worldLayout: undefined })))).toBe(oldest);
  });

  it('migrates the map pin of saves older than layout 4 alongside the hero', () => {
    for (const layout of [0, 1, 2, 3]) {
      const migratedPin = migrateWorldPosition(100, 50, layout);
      const expected = migratedPin.x >= 1 && migratedPin.x <= world.map.width - 1 && migratedPin.z >= 1 && migratedPin.z <= world.map.depth - 1
        ? { x: Math.round(migratedPin.x * 10) / 10, z: Math.round(migratedPin.z * 10) / 10 }
        : null;
      expect(load(edited({ x: 300, y: 0, z: 150 }, { worldLayout: layout, customPin: { x: 100, z: 50 } })).journal.customPin).toEqual(expected);
    }
  });

  it.each([
    ['a missing position', { x: undefined, z: undefined }],
    ['a NaN x', { x: NaN }],
    ['a NaN z', { z: NaN }],
    ['text for a position', { x: 'abc', z: 'def' }],
    ['a negative position', { x: -5, z: 10 }],
    ['a position far outside the world', { x: 1e9, z: 1e9 }],
    ['the world edge', { x: 0.5, z: 0.5 }],
  ])('puts a save with %s at the spawn point', (_name, changes) => {
    const hero = load(edited(changes));
    expect([hero.x, hero.y, hero.z]).toEqual([spawn().x, spawn().y, spawn().z]);
  });

  it('puts a hero saved over the void at the spawn point', () => {
    const { width, depth, tiles } = world.map;
    const voidTile = tiles.find((tile) => tile.surface === 'sky_void' && tile.tx > 5 && tile.tz > 5 && tile.tx < width - 5 && tile.tz < depth - 5);
    if (!voidTile) throw new Error('the world has no void tile any more');
    expect(place(load(edited({ x: voidTile.tx + 0.5, y: 0, z: voidTile.tz + 0.5 })))).toBe('spawn');
  });

  it('puts a hero saved inside a house back in that room, without migrating the room position', () => {
    const house = world.map.houses[0];
    const hero = load(edited({ x: 3, y: 0.12, z: 3 }, { roomId: house.id, worldLayout: 0 }));
    expect([hero.x, hero.y, hero.z, hero.journal.roomId]).toEqual([3, 0.12, 3, house.id]);
    expect(world.update(0, IDLE).room?.id).toBe(house.id);
    expect(load(edited({}, { roomId: 'no-such-house' })).journal.roomId).toBeUndefined();
    expect(world.update(0, IDLE).room).toBeNull();
  });
});

describe('old saves', () => {
  it('migrates a Lv.90 save with one shared rank list and 232 unspent points', () => {
    const save = edited({ className: 'Mage', level: 90, skillLevels: [10, 10, 10, 10], sp: 232, skillRanks: undefined, tierSp: undefined });
    const hero = load(save);
    expect(hero.skillRanks).toEqual([FULL, FULL, FULL, [0, 0, 0, 0]]);
    expect(hero.tierSp).toEqual([0, 0, 0, 148]);
    expect(hero.jobTier).toBe(3);
    expect(Object.keys(hero)).not.toContain('skillLevels');
    expect(Object.keys(hero)).not.toContain('sp');
    const reloaded = load(world.exportSavePayload());
    expect([reloaded.skillRanks, reloaded.tierSp, reloaded.jobTier]).toEqual([[FULL, FULL, FULL, [0, 0, 0, 0]], [0, 0, 0, 148], 3]);
  });

  it('gives a save from before rings five empty ring holders and drops gear the hero cannot wear', () => {
    const hero = load(edited({
      level: 5,
      equipped: { weapon: 'rusty_blade', armor: 'warrior_rags', accessory: 'storm_titan_ring', boots: 'oak_wand', cape: 'warrior_rags' },
    }));
    expect(hero.equipped).toEqual({
      weapon: 'rusty_blade', helmet: null, armor: 'warrior_rags', boots: null, accessory: null,
      ring1: null, ring2: null, ring3: null, ring4: null, ring5: null,
    });
    expect(load(edited({ equipped: null })).equipped.weapon).toBeNull();
  });

  it('cleans the bag: unknown items and empty stacks go, stacks merge, the retired scroll is swapped', () => {
    const hero = load(edited({
      inventory: [
        { itemId: 'hp_pot_s', qty: 3 }, { itemId: 'no_such_item', qty: 2 }, { itemId: 'mp_pot_s', qty: 0 }, { itemId: 'mp_pot_s', qty: -4 },
        { itemId: 'weapon_scroll_100', qty: 2 }, { itemId: 'hp_pot_s', qty: 2 }, { itemId: 'slime_gel', qty: 'many' },
      ],
    }));
    expect(hero.inventory).toEqual([{ itemId: 'hp_pot_s', qty: 5 }, { itemId: 'weapon_scroll_70', qty: 2 }]);
    expect(load(edited({ inventory: null })).inventory).toEqual([]);
    expect(load(edited({ inventory: 'potions' })).inventory).toEqual([]);
  });

  it('caps and floors stack sizes from a save so corrupted quantities never break inventory invariants', () => {
    const hero = load(edited({ inventory: [{ itemId: 'apple_snack', qty: 1e6 }, { itemId: 'return_scroll', qty: 1.5 }] }));
    expect(hero.inventory).toEqual([{ itemId: 'apple_snack', qty: MAX_INVENTORY_STACK }, { itemId: 'return_scroll', qty: 1 }]);
  });

  it('fills in missing stats with the class starting stats and 2 cooldown reduction', () => {
    const fresh = freshSave();
    expect(load(edited({ stats: undefined })).stats).toEqual(fresh.stats);
    expect(load(edited({ stats: { ...fresh.stats, cdr: undefined } })).stats).toEqual({ ...fresh.stats, cdr: 2 });
  });

  it('loads an empty save as a new Lv.1 Warrior at the spawn point', () => {
    const hero = load({});
    expect([hero.className, hero.level, place(hero), hero.hp > 0, hero.journal.worldLayout]).toEqual(['Warrior', 1, 'spawn', true, WORLD_LAYOUT]);
    expect(load({ journal: null }).journal.waystones).toEqual(['training-meadow', 'havenbrook-town']);
  });
});

describe('damaged saves & versioned schema fallback', () => {
  it('clamps and sanitizes out-of-range or non-numeric levels to 1..100', () => {
    const outcome = (level: unknown) => {
      const hero = load(edited({ level }));
      return [hero.level, Number.isFinite(hero.xpToNext), Number.isFinite(hero.maxHp)];
    };
    expect(outcome(null)).toEqual([1, true, true]);
    expect(outcome('abc')).toEqual([1, true, true]);
    expect(outcome(-3)).toEqual([1, true, true]);
    expect(outcome(0)).toEqual([1, true, true]);
    expect(outcome(150)).toEqual([100, true, true]);
    expect(outcome(1e6)).toEqual([100, true, true]);
    expect(load(edited({ level: undefined })).level).toBe(1);
  });

  it('falls back cleanly when stats, base pools, or gold contain invalid text, null, or negative numbers', () => {
    const hero = load(edited({ stats: { str: 'x', dex: null } }));
    expect([Number.isFinite(hero.maxHp), hero.hp === hero.maxHp, Number.isFinite(hero.maxMp)]).toEqual([true, true, true]);
    const pools = load(edited({ baseMaxHp: null, baseMaxMp: 'x' }));
    expect([typeof pools.maxHp, typeof pools.maxMp, pools.mp === pools.maxMp]).toEqual(['number', 'number', true]);
    expect(load(edited({ gold: -50 })).gold).toBe(0);
  });

  it('preserves class starting stats for fields omitted in a partial stats block', () => {
    const fresh = freshSave();
    const hero = load(edited({ stats: { str: 50 } }));
    expect(hero.stats).toEqual({ ...fresh.stats, str: 50, cdr: 2 });
    expect([Number.isFinite(hero.maxHp), Number.isFinite(hero.maxMp)]).toEqual([true, true]);
  });

  it('recovers saves whose stats, quests, or journal fields are null or malformed without throwing', () => {
    const noStats = edited({ stats: null });
    const badQuests = edited({
      quests: [
        null,
        { questId: 'no_such_retired_quest', status: 'active', count: 1 },
        { questId: 'q_first_steps', status: 'corrupt', count: -4 },
        { questId: 'q_first_steps', status: 'completed', count: 1 },
      ],
    });
    expect(() => load(noStats)).not.toThrow();
    const recovered = load(badQuests);
    expect(recovered.quests.some((q) => q.questId === 'q_first_steps' && q.status === 'completed')).toBe(true);
    expect(recovered.quests.some((q) => q.questId === 'no_such_retired_quest')).toBe(false);
    slot.set(SAVE_KEY, JSON.stringify(edited({ quests: null }, { waystones: 'corrupt', defeats: 'none' })));
    expect(world.loadFromStorage()).toBe(true);
    expect(world.player.journal.waystones).toContain('havenbrook-town');
  });

  it('falls back to Warrior on an unknown class name so skill presses never crash', () => {
    const hero = load(edited({ className: 'Bard' }));
    expect([hero.className, Number.isFinite(hero.maxHp)]).toEqual(['Warrior', true]);
    expect(() => world.update(1 / 60, IDLE)).not.toThrow();
    expect(() => world.update(1 / 60, { ...IDLE, skillSlotPressed: 0 })).not.toThrow();
  });

  it('migrates legacy v0 unversioned and wrapped-envelope saves to schemaVersion 1', () => {
    const legacyV0 = {
      class_name: 'Archer',
      level: 12,
      weapon_stars: 2,
      pos_x: spawn().x,
      pos_y: spawn().y,
      pos_z: spawn().z,
      journal: { worldLayout: WORLD_LAYOUT },
    };
    const hero = load({ version: 0, payload: legacyV0 });
    expect([hero.className, hero.level, hero.weaponStars]).toEqual(['Archer', 12, 2]);
    expect(world.exportSavePayload().schemaVersion).toBe(SAVE_SCHEMA_VERSION);
  });
});
