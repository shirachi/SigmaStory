import { ITEM_BY_ID } from '../data/items';
import { isItemEquipped,removeItemFromInventory,addItemToInventory } from './playerInventory';
import { recalcPlayerDerivedStats } from './playerStats';
import { RING_SLOTS } from './gearSlots';
import type { EquipSlot,PlayerState,SimEvent } from './types';

export type BagAction='locks'|'favorites'|'sell'|'salvage'|'place';
export const grades=['common','uncommon','rare','epic','legendary'];
export function salvageValue(id:string){return grades.indexOf(ITEM_BY_ID[id]?.rarity)+1;}
export function eligible(p:Readonly<PlayerState>,id:string,mode:BagAction){
  const item=ITEM_BY_ID[id];
  return !!item && item.category!=='quest' && (mode==='sell'||item.category==='equipment') &&
    item.sellValue>0 && !p.journal.locks?.includes(id) && !p.journal.favorites?.includes(id) && !isItemEquipped(p,id);
}
export function bagAction(p:PlayerState,action:BagAction,ids:string[],events:SimEvent[],slot?:EquipSlot){
  const keys=[...new Set(ids)],id=keys[0],item=ITEM_BY_ID[id];
  if(!item||keys.some(key=>!p.inventory.some(e=>e.itemId===key&&e.qty>0)))return false;
  if(action==='favorites'||action==='locks'){
    const list=new Set(p.journal[action]);
    if(list.has(id))list.delete(id);else list.add(id);
    p.journal[action]=[...list];return true;
  }
  if(action==='place'){
    if(!slot||item.category!=='equipment'||item.levelReq>p.level||item.classReq&&item.classReq!==p.className)return false;
    if(item.slot==='ring'?!RING_SLOTS.some(r=>r===slot):slot!==item.slot)return false;
    const old=RING_SLOTS.find(r=>p.equipped[r]===id);
    if(old)p.equipped[old]=p.equipped[slot];
    p.equipped[slot]=id;
    recalcPlayerDerivedStats(p);events.push({type:'sfx',sound:'equip'});return true;
  }
  if(!keys.every(key=>eligible(p,key,action)))return false;
  let total=0;
  for(const key of keys){
    const qty=p.inventory.find(e=>e.itemId===key)!.qty;
    total+=qty*(action==='sell'?ITEM_BY_ID[key].sellValue:salvageValue(key));
    removeItemFromInventory(p,key,qty);
  }
  if(action==='sell')p.gold+=total;
  else addItemToInventory(p,'forge_scrap',total);
  events.push({type:'sfx',sound:'coin'},{type:'toast',text:action==='sell'?'Sold for '+total+'G':'Recovered '+total+' forge scrap',tone:'loot'});
  return true;
}
