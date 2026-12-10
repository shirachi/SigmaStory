import { ITEM_BY_ID } from '../data/items';
import { RING_SLOTS } from './types';
import type { CoreSlot, EquipSlot, EquippedGear, ItemDef, RingSlot } from './types';

export { RING_SLOTS };

/**
 * Gear holders: the five core slots (one item each, matching `ItemDef.slot`) plus five ring holders
 * that any `slot: 'ring'` item can fill. Rings never go into `accessory` and accessories never into a ring holder.
 */
export const CORE_SLOTS: readonly CoreSlot[] = ['weapon', 'helmet', 'armor', 'boots', 'accessory'];
export const EQUIP_SLOTS: readonly EquipSlot[] = [...CORE_SLOTS, ...RING_SLOTS];

export function isRingSlot(slot: EquipSlot): slot is RingSlot {
  return (RING_SLOTS as readonly string[]).includes(slot);
}

export function emptyGear(): EquippedGear {
  return { weapon: null, helmet: null, armor: null, boots: null, accessory: null, ring1: null, ring2: null, ring3: null, ring4: null, ring5: null };
}

/** True when `item` may be worn in holder `slot`. */
export function fitsSlot(item: Pick<ItemDef, 'category' | 'slot'>, slot: EquipSlot): boolean {
  if (item.category !== 'equipment' || !item.slot) return false;
  return item.slot === 'ring' ? isRingSlot(slot) : item.slot === slot;
}

/** The holder currently wearing `itemId`, or null. */
export function wornSlotOf(equipped: Readonly<EquippedGear>, itemId: string): EquipSlot | null {
  for (const slot of EQUIP_SLOTS) if (equipped[slot] === itemId) return slot;
  return null;
}

/** The first empty ring holder, or null when all five are full. */
export function firstFreeRingSlot(equipped: Readonly<EquippedGear>): RingSlot | null {
  return RING_SLOTS.find(slot => !equipped[slot]) ?? null;
}

/**
 * Where equipping `item` would put it: the holder already wearing it, its core slot, or the first free ring holder.
 * Null for a ring when all five ring holders are full (the player removes one from the paperdoll first).
 */
export function equipTargetSlot(equipped: Readonly<EquippedGear>, item: Pick<ItemDef, 'id' | 'slot'>): EquipSlot | null {
  if (!item.slot) return null;
  const worn = wornSlotOf(equipped, item.id);
  if (worn) return worn;
  return item.slot === 'ring' ? firstFreeRingSlot(equipped) : item.slot;
}

/**
 * Rebuild a saved `equipped` record onto every holder: unknown ids, items in the wrong kind of holder and repeat
 * rings are dropped, so old saves without ring holders (or with partial records) load cleanly.
 */
export function normalizeEquipped(saved: unknown, keep: (item: ItemDef) => boolean = () => true): EquippedGear {
  const gear = emptyGear();
  if (!saved || typeof saved !== 'object') return gear;
  const raw = saved as Partial<Record<string, unknown>>;
  for (const slot of EQUIP_SLOTS) {
    const id = raw[slot];
    if (typeof id !== 'string') continue;
    const item = ITEM_BY_ID[id];
    if (!item || !fitsSlot(item, slot) || !keep(item) || wornSlotOf(gear, id)) continue;
    gear[slot] = id;
  }
  return gear;
}
