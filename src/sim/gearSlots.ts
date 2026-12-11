import { ITEM_BY_ID } from '../data/items';
import { RING_SLOTS } from './types';
import type { CoreSlot, EquipSlot, EquippedGear, ItemDef, RingSlot } from './types';

export { RING_SLOTS };

export const CORE_SLOTS: readonly CoreSlot[] = ['weapon', 'helmet', 'armor', 'boots', 'accessory'];
export const EQUIP_SLOTS: readonly EquipSlot[] = [...CORE_SLOTS, ...RING_SLOTS];

export function isRingSlot(slot: EquipSlot): slot is RingSlot {
  return (RING_SLOTS as readonly string[]).includes(slot);
}

export function emptyGear(): EquippedGear {
  return { weapon: null, helmet: null, armor: null, boots: null, accessory: null, ring1: null, ring2: null, ring3: null, ring4: null, ring5: null };
}

export function fitsSlot(item: Pick<ItemDef, 'category' | 'slot'>, slot: EquipSlot): boolean {
  if (item.category !== 'equipment' || !item.slot) return false;
  return item.slot === 'ring' ? isRingSlot(slot) : item.slot === slot;
}

export function wornSlotOf(equipped: Readonly<EquippedGear>, itemId: string): EquipSlot | null {
  for (const slot of EQUIP_SLOTS) if (equipped[slot] === itemId) return slot;
  return null;
}

export function firstFreeRingSlot(equipped: Readonly<EquippedGear>): RingSlot | null {
  return RING_SLOTS.find(slot => !equipped[slot]) ?? null;
}

export function equipTargetSlot(equipped: Readonly<EquippedGear>, item: Pick<ItemDef, 'id' | 'slot'>): EquipSlot | null {
  if (!item.slot) return null;
  const worn = wornSlotOf(equipped, item.id);
  if (worn) return worn;
  return item.slot === 'ring' ? firstFreeRingSlot(equipped) : item.slot;
}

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
