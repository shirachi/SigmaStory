import { describe, expect, it } from 'vitest';
import {
  CORE_SLOTS, EQUIP_SLOTS, RING_SLOTS, emptyGear, equipTargetSlot, firstFreeRingSlot, fitsSlot, isRingSlot,
  normalizeEquipped, wornSlotOf,
} from '../../src/sim/gearSlots';
import { ITEMS, ITEM_BY_ID } from '../../src/data/items';
import type { EquippedGear, ItemDef } from '../../src/sim/types';

// Characterization tests for src/sim/gearSlots.ts: the ten gear holders and how a saved `equipped` record is
// rebuilt onto them. A failure means save loading changed; if intended, update the test and say so in the
// commit message.

const RINGS = ITEMS.filter((item) => item.slot === 'ring').map((item) => item.id);
const [RING_A, RING_B, RING_C, RING_D, RING_E, RING_F] = RINGS;
const ACCESSORY = ITEMS.find((item) => item.slot === 'accessory')!;
const STARTER = { weapon: 'rusty_blade', armor: 'warrior_rags', boots: 'warrior_rag_wraps' };
const gear = (worn: Partial<EquippedGear>): EquippedGear => ({ ...emptyGear(), ...worn });

describe('gear holders', () => {
  it('has five core slots and five ring holders, in a fixed order', () => {
    expect([...CORE_SLOTS]).toEqual(['weapon', 'helmet', 'armor', 'boots', 'accessory']);
    expect([...RING_SLOTS]).toEqual(['ring1', 'ring2', 'ring3', 'ring4', 'ring5']);
    expect([...EQUIP_SLOTS]).toEqual([...CORE_SLOTS, ...RING_SLOTS]);
    expect(emptyGear()).toEqual({
      weapon: null, helmet: null, armor: null, boots: null, accessory: null,
      ring1: null, ring2: null, ring3: null, ring4: null, ring5: null,
    });
    expect(EQUIP_SLOTS.filter(isRingSlot)).toEqual([...RING_SLOTS]);
  });

  it('gives every call its own empty record', () => {
    const first = emptyGear();
    first.weapon = 'rusty_blade';
    expect(emptyGear().weapon).toBeNull();
  });

  it('has the items these tests rely on', () => {
    expect(RINGS.length).toBeGreaterThanOrEqual(6);
    expect(ACCESSORY).toBeDefined();
    for (const id of Object.values(STARTER)) expect(ITEM_BY_ID[id], id).toBeDefined();
    expect(ITEM_BY_ID.hp_pot_s.category).toBe('consumable');
  });
});

describe('which item fits which holder', () => {
  it('lets a ring into any ring holder and nowhere else', () => {
    const ring = ITEM_BY_ID[RING_A];
    for (const slot of EQUIP_SLOTS) expect(fitsSlot(ring, slot), slot).toBe(isRingSlot(slot));
  });

  it('lets every other piece of equipment only into its own slot', () => {
    for (const item of ITEMS.filter((def) => def.category === 'equipment' && def.slot !== 'ring')) {
      for (const slot of EQUIP_SLOTS) expect(fitsSlot(item, slot), `${item.id} in ${slot}`).toBe(item.slot === slot);
    }
  });

  it('never lets a consumable, material or quest item be worn', () => {
    for (const item of ITEMS.filter((def) => def.category !== 'equipment')) {
      for (const slot of EQUIP_SLOTS) expect(fitsSlot(item, slot), `${item.id} in ${slot}`).toBe(false);
    }
    expect(fitsSlot({ category: 'equipment', slot: undefined }, 'weapon')).toBe(false);
  });

  it('gives every equipment item a slot that is a core slot or "ring"', () => {
    for (const item of ITEMS.filter((def) => def.category === 'equipment')) {
      expect(item.slot === 'ring' || (CORE_SLOTS as readonly string[]).includes(item.slot ?? ''), item.id).toBe(true);
    }
  });
});

describe('finding holders', () => {
  it('finds the holder wearing an item, or null', () => {
    const worn = gear({ ...STARTER, ring3: RING_A });
    expect(wornSlotOf(worn, 'rusty_blade')).toBe('weapon');
    expect(wornSlotOf(worn, RING_A)).toBe('ring3');
    expect(wornSlotOf(worn, RING_B)).toBeNull();
    expect(wornSlotOf(emptyGear(), 'rusty_blade')).toBeNull();
  });

  it('fills ring holders from ring1 upward and reports null when all five are full', () => {
    expect(firstFreeRingSlot(emptyGear())).toBe('ring1');
    expect(firstFreeRingSlot(gear({ ring1: RING_A, ring3: RING_B }))).toBe('ring2');
    expect(firstFreeRingSlot(gear({ ring1: RING_A, ring2: RING_B, ring3: RING_C, ring4: RING_D }))).toBe('ring5');
    expect(firstFreeRingSlot(gear({ ring1: RING_A, ring2: RING_B, ring3: RING_C, ring4: RING_D, ring5: RING_E }))).toBeNull();
  });

  it('targets the core slot, the holder already wearing the ring, or the first free ring holder', () => {
    const ring = (id: string): Pick<ItemDef, 'id' | 'slot'> => ITEM_BY_ID[id];
    expect(equipTargetSlot(emptyGear(), ITEM_BY_ID.rusty_blade)).toBe('weapon');
    expect(equipTargetSlot(gear({ weapon: 'rusty_blade' }), ITEM_BY_ID.rusty_blade)).toBe('weapon');
    expect(equipTargetSlot(emptyGear(), ring(RING_A))).toBe('ring1');
    expect(equipTargetSlot(gear({ ring1: RING_B }), ring(RING_A))).toBe('ring2');
    expect(equipTargetSlot(gear({ ring1: RING_B, ring4: RING_A }), ring(RING_A))).toBe('ring4');
    const full = gear({ ring1: RING_A, ring2: RING_B, ring3: RING_C, ring4: RING_D, ring5: RING_E });
    expect(equipTargetSlot(full, ring(RING_F))).toBeNull();
    expect(equipTargetSlot(full, ring(RING_C))).toBe('ring3');
    expect(equipTargetSlot(emptyGear(), ITEM_BY_ID.hp_pot_s)).toBeNull();
  });
});

describe('normalizing a saved gear record', () => {
  it('an old save without ring holders gets five empty ring holders and keeps its gear', () => {
    const old = { weapon: 'rusty_blade', helmet: null, armor: 'warrior_rags', boots: 'warrior_rag_wraps', accessory: null };
    expect(normalizeEquipped(old)).toEqual(gear(STARTER));
  });

  it('a partial record fills every missing holder with null', () => {
    expect(normalizeEquipped({ boots: 'warrior_rag_wraps' })).toEqual(gear({ boots: 'warrior_rag_wraps' }));
    expect(normalizeEquipped({})).toEqual(emptyGear());
    expect(normalizeEquipped({ ring4: RING_B })).toEqual(gear({ ring4: RING_B }));
  });

  it('keeps a full valid record unchanged', () => {
    const full = gear({ ...STARTER, accessory: ACCESSORY.id, ring1: RING_A, ring2: RING_B, ring3: RING_C, ring4: RING_D, ring5: RING_E });
    expect(normalizeEquipped(full)).toEqual(full);
  });

  it('returns empty gear for anything that is not an object', () => {
    for (const junk of [null, undefined, 'rusty_blade', 42, true, Number.NaN]) {
      expect(normalizeEquipped(junk), String(junk)).toEqual(emptyGear());
    }
    expect(normalizeEquipped(['rusty_blade', 'warrior_rags'])).toEqual(emptyGear());
  });

  it('drops unknown item ids and values that are not strings', () => {
    const tampered = { weapon: 'sword_of_cheating', helmet: 5, armor: { id: 'warrior_rags' }, boots: ['warrior_rag_wraps'], accessory: true, ring1: '' };
    expect(normalizeEquipped(tampered)).toEqual(emptyGear());
  });

  it('drops ids that only exist on Object.prototype', () => {
    // ITEM_BY_ID is a plain object, so `constructor` and friends resolve to functions; they are not equipment.
    const tampered = { weapon: 'constructor', helmet: '__proto__', armor: 'toString', boots: 'valueOf', ring1: 'hasOwnProperty' };
    expect(normalizeEquipped(tampered)).toEqual(emptyGear());
  });

  it('ignores unknown slot names', () => {
    expect(normalizeEquipped({ ...STARTER, ring6: RING_A, cape: 'rusty_blade', offhand: RING_B })).toEqual(gear(STARTER));
    expect(Object.keys(normalizeEquipped({ ring6: RING_A, cape: 'x' })).sort()).toEqual([...EQUIP_SLOTS].sort());
  });

  it('drops items sitting in the wrong kind of holder', () => {
    const tampered = {
      weapon: 'warrior_rags', // armor in the weapon slot
      helmet: 'rusty_blade', // weapon in the helmet slot
      armor: 'hp_pot_s', // a potion
      accessory: RING_A, // rings never go into the accessory slot
      ring1: ACCESSORY.id, // accessories never go into a ring holder
      ring2: 'rusty_blade',
    };
    expect(normalizeEquipped(tampered)).toEqual(emptyGear());
  });

  it('keeps only the first copy of a ring worn twice', () => {
    expect(normalizeEquipped({ ring1: RING_A, ring2: RING_A, ring3: RING_B, ring5: RING_A }))
      .toEqual(gear({ ring1: RING_A, ring3: RING_B }));
  });

  it('applies the caller\'s keep rule (level and class requirements on load)', () => {
    const level = 12;
    const keep = (item: ItemDef) => level >= item.levelReq && (!item.classReq || item.classReq === 'Mage');
    const tooHigh = ITEMS.find((item) => item.slot === 'ring' && item.levelReq > level)!;
    const allowed = ITEMS.find((item) => item.slot === 'ring' && item.levelReq <= level)!;
    const saved = { weapon: 'rusty_blade', accessory: ACCESSORY.id, ring1: tooHigh.id, ring2: allowed.id };
    // The Warrior-only sword, the Lv.47 accessory and the over-level ring go; the ring the hero may wear stays.
    expect(ITEM_BY_ID.rusty_blade.classReq).toBe('Warrior');
    expect(ACCESSORY.levelReq).toBeGreaterThan(level);
    expect(normalizeEquipped(saved, keep)).toEqual(gear({ ring2: allowed.id }));
    expect(normalizeEquipped(saved)).toEqual(gear(saved));
    expect(normalizeEquipped(saved, () => false)).toEqual(emptyGear());
  });

  it('does not change the saved record it reads', () => {
    const saved = { weapon: 'constructor', ring1: RING_A, ring2: RING_A, cape: 'x' };
    const copy = { ...saved };
    normalizeEquipped(saved);
    expect(saved).toEqual(copy);
  });

  it('normalizing twice changes nothing', () => {
    const saves: unknown[] = [
      { weapon: 'rusty_blade', helmet: null, armor: 'warrior_rags' },
      { ring1: RING_A, ring2: RING_A, ring3: RING_B, accessory: RING_C, weapon: 'constructor' },
      gear({ ...STARTER, accessory: ACCESSORY.id, ring5: RING_E }),
      null,
    ];
    for (const saved of saves) {
      const once = normalizeEquipped(saved);
      expect(normalizeEquipped(once), JSON.stringify(saved)).toEqual(once);
    }
  });

  it('every item in the game survives normalization in a holder it fits', () => {
    for (const item of ITEMS.filter((def) => def.category === 'equipment')) {
      const slot = item.slot === 'ring' ? 'ring2' : item.slot!;
      expect(normalizeEquipped({ [slot]: item.id })[slot], item.id).toBe(item.id);
    }
  });
});
