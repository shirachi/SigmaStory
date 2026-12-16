import type { House } from './interiors';
import type { GameMap,MapProp,NpcDef,PlayerState,SimEvent } from './types';
import { clearFootprint,placeNpc,placeProp } from './placeTools';
import { addItemToInventory } from './playerInventory';

const common={role:'resident',facing:'left',shirtColor:'#287b87',accentColor:'#e5b05b'} as const;
export function addGuests(map:GameMap){
  clearFootprint(map,{minX:870,maxX:877,minZ:27,maxZ:36});
  placeProp(map,'wave','engine','cobble_tower',873.71,30.49,[2.9,2.5,7.3],{standable:false,architecture:{theme:'dusk-orrery',variation:1,form:'spire',floors:3}});
  placeNpc(map,{...common,id:'lumi',name:'Lumi the Luminescent',title:'Willow Inn · Night Manager',scale:1.95,
    x:581.11,z:113.31,greeting:'Good evening! Sorry about the sunrise. I sneezed.',
    lines:['I’m a light orc on the night shift at the Willow Inn. Management pays me extra to stand facing the cupboard.',
      'A guest asked for a wake-up call. I blinked. Three farms harvested early.']},'havenbrook-town');
  for(const p of map.props)if(p.id==='dress-rock_spire-13'||p.id==='dress-rock-14'){
    if(Math.hypot(p.x-879.41,p.z-302.39)<2.6){
      const t=map.tiles[Math.floor(p.z)*map.width+Math.floor(p.x-4)];
      if(t.walkable){p.x-=4;p.baseY=t.height;}
    }
  }
  placeNpc(map,{...common,id:'baloney',name:'Baloney',title:'Earth’s cousin',scale:2.25,x:879.41,z:302.39,
    greeting:'Squeak! Down here. Sorry, up here. I keep forgetting how tall I am.',
    lines:['I’m Earth’s cousin Baloney. I’m Chinese, and I like hand-pulled noodles and long walks on the beach.',
      'That moss took me ninety years. Please hold it for a moment. I feel a very small sneeze coming on.']},'nine-bells');
}

export const dunn:NpcDef={...common,dialogueZone:'whispering-woods',id:'dunn',name:'Dunn the Plum',title:'Director of Plum Distribution',x:3.38,z:4.37,baseY:0,scale:1.45,
  greeting:"Hello, I’m Don the Plum. Would you like some plums? How many plums would you like?",
  lines:['Take your time. I have to check the stockroom.','…I checked. It’s just me. And I’m on my lunch break.']};

export function waveHouse(prop:MapProp):House{
  const dave:NpcDef={...common,dialogueZone:'dusk-orrery',id:'dave',name:'Dave the Wave',title:'Dusk Orrery · Heavyweight',x:12,z:8,baseY:0,scale:1.72,
    greeting:'สวัสดีครับ! I’m Dave. I hold the Thai record for deadlifting a clock tower.',
    lines:['Pad thai before a lift. Kuay tiao after. Two bowls if the tower still has bells.',
      'Wait. You put my noodles in the little locker? That was my lunch. THAT WAS MY THIRD LUNCH!',
      'Close this window and get clear. Dave is about to lose his grip.']};
  return {id:'wave-engine',name:'The Tidal Escapement',townName:'Dusk Orrery',x:prop.x,z:prop.z,frontage:prop.halfDepth,
    width:24,depth:21,floor:'dusk_slate',note:'',fixtures:[],residents:[dave,{...dave,id:'dave_calm',title:'Recovering heavyweight',
      greeting:'Ah. The noodles were in my other hand.',lines:['I owe you a bowl. And the astronomers a new ceiling.']}],
    encounter:{boss:'wave_ape',triggerNpcId:'dave',freedNpcId:'dave_calm',spawn:{x:12,z:8},
      arena:{minX:1.6,maxX:22.4,minZ:1.6,maxZ:19.4},wakeDelay:2.2,
      wakeText:'Dave the Wave goes ape! Watch for the pounding fists.',winText:'The slime settles. Dave has found his lunch.'}};
}

export function openIceChest(p:PlayerState,events:SimEvent[]){
  const ids=p.journal.openedChests;
  if(ids.includes('shrine-ice')){
    events.push({type:'toast',text:'Only a little frost remains.',tone:'info'});
    return;
  }
  ids.push('shrine-ice');
  addItemToInventory(p,'ring_wolfsfang');
  events.push({type:'sfx',sound:'loot'},{type:'toast',text:'Ice chest · Wolfsfang Ring acquired!',tone:'epic'});
}
