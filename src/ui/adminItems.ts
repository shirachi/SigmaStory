import type { ItemDef, ItemSlot, ItemStats } from '../sim/types';

/** Pure helpers for the admin console's item give / remove lists (no DOM, unit-testable). */

export type AdminItemTab = 'all' | 'equipment' | 'consumable' | 'material' | 'quest';

export const ADMIN_ITEM_TABS: ReadonlyArray<{ id: AdminItemTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'equipment', label: '⚔ Equip' },
  { id: 'consumable', label: '🧪 Use' },
  { id: 'material', label: '🦴 Drops' },
  { id: 'quest', label: '📜 Quest' },
];

export type AdminSlotFilter = 'any' | ItemSlot;

export const ADMIN_SLOT_FILTERS: ReadonlyArray<{ id: AdminSlotFilter; label: string }> = [
  { id: 'any', label: 'Any slot' },
  { id: 'weapon', label: 'Weapon' },
  { id: 'helmet', label: 'Helmet' },
  { id: 'armor', label: 'Armor' },
  { id: 'boots', label: 'Boots' },
  { id: 'accessory', label: 'Accessory' },
  { id: 'ring', label: 'Ring' },
];

/** Stat lines formatted like the in-game item tooltip, as plain "Label +value" pairs. */
export function itemStatLines(item: Pick<ItemDef, 'stats'>): Array<{ label: string; value: string }> {
  const s: ItemStats | undefined = item.stats;
  const out: Array<{ label: string; value: string }> = [];
  if (!s) return out;
  const dur = (fallback: number) => ` (${s.buffDuration ?? fallback}s)`;
  if (s.atk) out.push({ label: 'ATK', value: `+${s.atk}` });
  if (s.def) out.push({ label: 'DEF', value: `+${s.def}` });
  if (s.maxHp) out.push({ label: 'Max HP', value: `+${s.maxHp}` });
  if (s.maxMp) out.push({ label: 'Max MP', value: `+${s.maxMp}` });
  if (s.critChance) out.push({ label: 'Crit', value: `+${Math.round(s.critChance * 100)}%` });
  if (s.moveSpeed) out.push({ label: 'Speed', value: `+${s.moveSpeed}` });
  if (s.healHp) out.push({ label: 'Restore HP', value: `+${s.healHp}` });
  if (s.healMp) out.push({ label: 'Restore MP', value: `+${s.healMp}` });
  if (s.healHpFraction) out.push({ label: 'Restore HP', value: `+${Math.round(s.healHpFraction * 100)}%` });
  if (s.healMpFraction) out.push({ label: 'Restore MP', value: `+${Math.round(s.healMpFraction * 100)}%` });
  if (s.buffAtk) out.push({ label: 'ATK Buff', value: `+${s.buffAtk}${dur(45)}` });
  if (s.buffDef) out.push({ label: 'DEF Buff', value: `+${s.buffDef}${dur(45)}` });
  if (s.buffSpeed) out.push({ label: 'Speed Buff', value: `+${s.buffSpeed}${dur(45)}` });
  if (s.buffExpMult) out.push({ label: 'EXP', value: `${s.buffExpMult}x${dur(60)}` });
  if (s.scrollChance) out.push({ label: 'Enhance Rate', value: `${Math.round(s.scrollChance * 100)}%` });
  if (s.scrollAtkBonus) out.push({ label: 'Scroll ATK', value: `+${s.scrollAtkBonus}` });
  if (s.cooldownRelief) out.push({ label: `Skill ${s.cooldownRelief.slot} CD`, value: `-${s.cooldownRelief.seconds}s` });
  if (s.teleportTown) out.push({ label: 'Teleport', value: 'Town' });
  return out;
}

/** True when `item` passes the tab, slot sub-filter and free-text search (name, id, class, slot, rarity). */
export function adminItemMatches(
  item: ItemDef,
  tab: AdminItemTab,
  slot: AdminSlotFilter,
  query: string,
): boolean {
  if (tab !== 'all' && item.category !== tab) return false;
  if (tab === 'equipment' && slot !== 'any' && item.slot !== slot) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${item.name} ${item.id} ${item.classReq ?? ''} ${item.slot ?? ''} ${item.rarity} lv${item.levelReq}`.toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}

/** Per-tab counts for a list of defs (undefined defs are skipped). */
export function adminTabCounts(defs: Array<ItemDef | undefined>): Record<AdminItemTab, number> {
  const counts: Record<AdminItemTab, number> = { all: 0, equipment: 0, consumable: 0, material: 0, quest: 0 };
  for (const d of defs) {
    if (!d) continue;
    counts.all += 1;
    counts[d.category] += 1;
  }
  return counts;
}

/** Sort by required level then name. Stable, non-mutating. */
export function sortAdminItems<T extends ItemDef>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.levelReq - b.levelReq || a.name.localeCompare(b.name));
}
