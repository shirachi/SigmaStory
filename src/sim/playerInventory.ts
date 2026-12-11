// The bag: gear, consumables, potions, buying and selling.
import { getActiveClassSkills, ITEM_BY_ID } from '../data/items';
import { equipTargetSlot, wornSlotOf } from './gearSlots';
import { recalcPlayerDerivedStats } from './playerStats';
import { EquipSlot, GameMap, ItemStats, PlayerState, RING_SLOTS, SimEvent } from './types';

const MAX_WEAPON_STARS = 7;

export function addItemToInventory(player: PlayerState, itemId: string, qty = 1): void {
  const existing = player.inventory.find((e) => e.itemId === itemId);
  if (existing) existing.qty += qty;
  else player.inventory.push({ itemId, qty });
}

export function removeItemFromInventory(player: PlayerState, itemId: string, qty = 1): boolean {
  const idx = player.inventory.findIndex((e) => e.itemId === itemId);
  if (idx < 0 || player.inventory[idx].qty < qty) return false;
  player.inventory[idx].qty -= qty;
  if (player.inventory[idx].qty <= 0) {
    player.inventory.splice(idx, 1);
  }
  return true;
}

export function isItemEquipped(player: Readonly<PlayerState>, itemId: string): boolean {
  return wornSlotOf(player.equipped, itemId) !== null;
}

export function equipInventoryItem(player: PlayerState, itemId: string, events: SimEvent[]): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.category !== 'equipment' || !item.slot) return false;
  if (item.classReq && item.classReq !== player.className) {
    events.push({ type: 'toast', text: `${item.name} is exclusive to ${item.classReq}!`, tone: 'warn' });
    return false;
  }
  if (player.level < item.levelReq) {
    events.push({ type: 'toast', text: `Requires Lv.${item.levelReq} to equip ${item.name}`, tone: 'warn' });
    return false;
  }
  const worn = wornSlotOf(player.equipped, itemId);
  if (worn) return unequipSlot(player, worn, events);
  if (!player.inventory.some((e) => e.itemId === itemId)) return false;
  // Rings fill the first free ring holder; with all five full, the player takes one off on the paperdoll first.
  const target = equipTargetSlot(player.equipped, item);
  if (!target) {
    events.push({ type: 'toast', text: `All ${RING_SLOTS.length} ring slots are full. Click a worn ring on the paperdoll to take it off first.`, tone: 'warn' });
    return false;
  }

  // Keep equipped item in inventory list so the Equipment tab shows the `*` equipped badge cleanly!
  player.equipped[target] = itemId;
  if (item.slot === 'weapon') {
    player.weaponStars = Math.min(player.weaponStars, MAX_WEAPON_STARS);
  }
  recalcPlayerDerivedStats(player);
  events.push({ type: 'sfx', sound: 'equip' });
  events.push({ type: 'toast', text: `Equipped ${item.name}`, tone: 'info' });
  return true;
}

export function unequipSlot(player: PlayerState, slot: EquipSlot, events: SimEvent[]): boolean {
  const prev = player.equipped[slot];
  if (!prev) return false;
  player.equipped[slot] = null;
  recalcPlayerDerivedStats(player);
  events.push({ type: 'sfx', sound: 'equip' });
  return true;
}

export function useConsumableItem(
  player: PlayerState,
  itemId: string,
  map: GameMap,
  events: SimEvent[],
): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.category !== 'consumable' || !item.stats) return false;
  if (player.level < item.levelReq) {
    events.push({ type: 'toast', text: `Requires Lv.${item.levelReq} to use ${item.name}`, tone: 'warn' });
    return false;
  }
  const st = item.stats;
  if (st.cooldownRelief) {
    const { slot, seconds } = st.cooldownRelief;
    if (player.skillCooldowns[slot] <= 0) {
      events.push({ type: 'toast', text: `${getActiveClassSkills(player.className, player.jobTier)[slot].name} is already ready.`, tone: 'info' });
      return false;
    }
    if (!removeItemFromInventory(player, itemId)) return false;
    player.skillCooldowns[slot] = Math.max(0, player.skillCooldowns[slot] - seconds);
    events.push({ type: 'sfx', sound: 'potion' }, { type: 'toast', text: `Used ${item.name}`, tone: 'info' });
    return true;
  }

  // Town Return Scroll
  if (st.teleportTown) {
    if (!removeItemFromInventory(player, itemId, 1)) return false;
    player.travelAttack = player.pendingStrike = player.bufferedSkill = player.skyVolley = null;
    player.attackAnimTimer = player.beamTimer = 0;
    player.x = map.townSpawn.x;
    player.y = map.townSpawn.y + 0.1;
    player.z = map.townSpawn.z;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    events.push({ type: 'sfx', sound: 'magic' });
    events.push({ type: 'toast', text: 'Returned to Havenbrook Town!', tone: 'info' });
    return true;
  }

  // MapleStory-style Weapon Enhancement Scroll!
  if (st.scrollChance !== undefined) {
    if (!player.equipped.weapon) {
      events.push({ type: 'toast', text: 'Equip a weapon first before scrolling!', tone: 'warn' });
      return false;
    }
    if (player.weaponStars >= MAX_WEAPON_STARS) {
      events.push({ type: 'toast', text: `Weapon is already max ★+${MAX_WEAPON_STARS}!`, tone: 'warn' });
      return false;
    }
    if (!removeItemFromInventory(player, itemId, 1)) return false;
    if (Math.random() < st.scrollChance) {
      player.weaponStars += 1;
      events.push({ type: 'sfx', sound: 'level_up' });
      events.push({ type: 'toast', text: `Scroll Succeeded! Weapon is now ★+${player.weaponStars}!`, tone: 'epic' });
    } else {
      events.push({ type: 'sfx', sound: 'player_hit' });
      events.push({ type: 'toast', text: 'Scroll fizzled in a puff of smoke... weapon safe!', tone: 'warn' });
    }
    return true;
  }

  // Buff Pills & 2x EXP Coupon
  if (st.buffDuration) {
    if (!removeItemFromInventory(player, itemId, 1)) return false;
    if (st.buffAtk) player.atkBuffTimer = Math.max(player.atkBuffTimer, st.buffDuration);
    if (st.buffDef) player.defBuffTimer = Math.max(player.defBuffTimer, st.buffDuration);
    if (st.buffSpeed) player.speedBuffTimer = Math.max(player.speedBuffTimer, st.buffDuration);
    if (st.buffExpMult) player.expBuffTimer = itemId === 'nandino_five_minute_coupon'
      ? player.expBuffTimer + st.buffDuration : Math.max(player.expBuffTimer, st.buffDuration);
    recalcPlayerDerivedStats(player);
    events.push({ type: 'sfx', sound: 'potion' });
    events.push({ type: 'toast', text: `Activated ${item.name}!`, tone: 'epic' });
    return true;
  }

  // HP/MP Healing Potions & Snacks
  const hp = potionHealing(st, player.maxHp, 'hp');
  const mp = potionHealing(st, player.maxMp, 'mp');
  const needHp = hp > 0 && player.hp < player.maxHp;
  const needMp = mp > 0 && player.mp < player.maxMp;
  if (!needHp && !needMp) {
    events.push({ type: 'toast', text: 'HP & MP are already full!', tone: 'info' });
    return false;
  }
  if (!removeItemFromInventory(player, itemId, 1)) return false;
  player.hp = Math.min(player.maxHp, player.hp + hp);
  player.mp = Math.min(player.maxMp, player.mp + mp);
  events.push({ type: 'sfx', sound: 'potion' });
  events.push({ type: 'toast', text: `Used ${item.name}`, tone: 'info' });
  return true;
}

function potionHealing(stats: ItemStats, maximum: number, resource: 'hp' | 'mp'): number {
  if (resource === 'hp') return (stats.healHp ?? 0) + Math.round((stats.healHpFraction ?? 0) * maximum);
  return (stats.healMp ?? 0) + Math.round((stats.healMpFraction ?? 0) * maximum);
}

export function quickPotion(player: PlayerState, map: GameMap, resource: 'hp' | 'mp', events: SimEvent[]): void {
  const maximum = resource === 'hp' ? player.maxHp : player.maxMp;
  const missing = maximum - player[resource];
  if (missing <= 0) return;
  let bestId: string | undefined;
  let bestHeal = 0;
  let bestPrice = Infinity;
  for (const entry of player.inventory) {
    const item = ITEM_BY_ID[entry.itemId];
    if (item?.category !== 'consumable' || !item.stats || item.levelReq > player.level) continue;
    const heal = potionHealing(item.stats, maximum, resource);
    if (heal <= 0) continue;
    const improves = bestHeal < missing ? heal > bestHeal : heal >= missing && heal < bestHeal;
    if (improves || (heal === bestHeal && item.price < bestPrice)) {
      bestId = item.id;
      bestHeal = heal;
      bestPrice = item.price;
    }
  }
  if (bestId) useConsumableItem(player, bestId, map, events);
  else events.push({ type: 'toast', text: `No usable ${resource.toUpperCase()} potions in your bag.`, tone: 'warn' });
}

export function buyShopItem(player: PlayerState, itemId: string, events: SimEvent[]): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item) return false;
  if (player.gold < item.price) {
    events.push({ type: 'toast', text: `Need ${item.price}G (have ${player.gold}G)`, tone: 'warn' });
    return false;
  }
  player.gold -= item.price;
  addItemToInventory(player, itemId, 1);
  events.push({ type: 'sfx', sound: 'coin' });
  events.push({ type: 'toast', text: `Bought ${item.name} (-${item.price}G)`, tone: 'loot' });
  return true;
}

export function sellInventoryItem(player: PlayerState, itemId: string, events: SimEvent[]): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.category === 'quest') return false;
  if (isItemEquipped(player, itemId)) {
    const entry = player.inventory.find((e) => e.itemId === itemId);
    if (!entry || entry.qty <= 1) {
      events.push({ type: 'toast', text: 'Unequip item before selling!', tone: 'warn' });
      return false;
    }
  }
  if (!removeItemFromInventory(player, itemId, 1)) return false;
  player.gold += item.sellValue;
  events.push({ type: 'sfx', sound: 'coin' });
  events.push({ type: 'toast', text: `Sold ${item.name} (+${item.sellValue}G)`, tone: 'info' });
  return true;
}
