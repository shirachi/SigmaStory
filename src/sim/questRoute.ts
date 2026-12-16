import { QUEST_BY_ID } from '../data/quests';
import { MOB_LOOT_TABLES } from '../data/items';
import { getQuestStatus } from './playerQuests';
import { PROGRESSION_BY_ID } from './zoneProgression';
import { houseResidents,insideDoor,outsideDoor,type House } from './interiors';
import { getZoneInfoAt } from './map';
import type { GameMap,PlayerState,QuestDef,MobState,NpcDef,MobKind } from './types';
export function tracked(p:Readonly<PlayerState>){
  const selected=p.journal.tracked;
  if(selected)return selected.filter(id=>p.quests.some(q=>q.questId===id&&q.status==='active'));
  return p.quests.filter(q=>q.status==='active').sort((a,b)=>Number(!!QUEST_BY_ID[b.questId]?.mainLine)-Number(!!QUEST_BY_ID[a.questId]?.mainLine)).slice(0,3).map(q=>q.questId);
}
export function chooseQuest(p:PlayerState,id:string,route:boolean){
  const status=getQuestStatus(p,id);
  if(status==='locked'||status==='completed')return false;
  const list=tracked(p);
  if(route){
    p.journal.route=p.journal.route===id?undefined:id;
    if(p.journal.route){p.journal.waypoint=null;p.journal.customPin=null;}
  }else if(status!=='available'){
    if(list.includes(id))p.journal.tracked=list.filter(k=>k!==id);
    else if(list.length<3)p.journal.tracked=[...list,id];
    else return false;
  }
  return true;
}
const sources=new Map<string,Set<MobKind>>();
for(const [kind,drops] of Object.entries(MOB_LOOT_TABLES)){
  for(const drop of drops){
    let set=sources.get(drop.itemId);
    if(!set)sources.set(drop.itemId,set=new Set());
    set.add(kind as MobKind);
  }
}
export function matchesQuest(q:QuestDef,m:Readonly<MobState>){
  return (q.targetMob===m.kind||!!q.deliveryItemId&&!!sources.get(q.deliveryItemId)?.has(m.kind))&&
    (!q.objectiveZoneIds?.length||q.objectiveZoneIds.includes(getZoneInfoAt(m.spawnX,m.spawnZ).id));
}
type Source={npc:NpcDef;house?:House};
const addresses=new WeakMap<GameMap,Map<string,Source>>();
export function questAddresses(map:GameMap){
  let index=addresses.get(map);
  if(!index){
    index=new Map();
    for(const npc of map.npcs)index.set(npc.id,{npc});
    for(const house of map.houses)for(const npc of houseResidents(house))if(!index.has(npc.id))index.set(npc.id,{npc,house});
    addresses.set(map,index);
  }
  return index;
}
export interface Destination {x:number;z:number;y?:number;name:string;door?:boolean}
export function destination(p:Readonly<PlayerState>,map:GameMap,mobs:readonly Readonly<MobState>[]):Destination|null{
  const id=p.journal.route;
  if(!id)return null;
  const q=QUEST_BY_ID[id],status=getQuestStatus(p,id);
  if(!q||status==='completed'||status==='locked')return null;
  const giver=questAddresses(map).get(q.giverNpcId);
  const room=p.journal.roomId?map.houses.find(h=>h.id===p.journal.roomId):undefined;
  const encounter=q.targetMob&&status==='active'?map.houses.find(h=>h.encounter?.boss===q.targetMob):undefined;
  if(encounter&&room===encounter)return {...encounter.encounter!.spawn,name:encounter.name};
  if(encounter&&!room)return {...outsideDoor(encounter),name:encounter.name,door:true};
  const report=status!=='active'||q.objectiveType==='talk'||q.objectiveType==='equip_level';
  if(room&&(!report||giver?.house!==room))return {...insideDoor(room),name:'Exit '+room.name,door:true};
  if(report&&giver){
    if(giver.house&&!room)return {...outsideDoor(giver.house),name: giver.npc.name+' · '+giver.house.name,door:true};
    return {x:giver.npc.x,z:giver.npc.z,name:giver.npc.name};
  }
  const goal=q.visitAreaId&&PROGRESSION_BY_ID[q.visitAreaId];
  if(goal)return goal;
  let best:Destination|null=null,dist=Infinity;
  for(const m of mobs){
    if(!m.alive||!matchesQuest(q,m))continue;
    const d=(m.x-p.x)**2+(m.z-p.z)**2;
    if(d<dist){best=m;dist=d;}
  }
  if(best)return best;
  for(const area of q.objectiveZoneIds??[]){
    const place=PROGRESSION_BY_ID[area]??map.fastTravelPoints.find(f=>f.id===area);
    if(place)return place;
  }
  return giver?{x:giver.npc.x,z:giver.npc.z,name:giver.npc.name}:null;
}
