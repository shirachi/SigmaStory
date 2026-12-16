import type {GameMap,MapProp,NpcDef} from './types';
import type {House} from './interiors';
import {placeNpc,placeProp,clearFootprint} from './placeTools';

const temples=[
  ['Hall of the First Fault','Venn','You hear that ticking? Onyx is counting your lies.','Every Sigma oath leaves a hairline fracture. I can feel yours through my boots.'],
  ['Chapel of Teeth','Sile','Spit out your name. We carve only deeds here.','The little teeth on my necklace are pebbles. Tell the next traveler they were Sigmas.'],
  ['Sanctum of Weight','Kett','That bench is for penitents. Kneel.','Yesterday I lifted the altar one inch. Today Onyx asks me to put it back without my hands.']
];
const local={role:'resident',facing:'left',shirtColor:'#493552',accentColor:'#f99b54'} as const;
export function stoneRoad(map:GameMap){
  for(const [id,x,z,gold,title] of [
    ['frost',337.48,209.46,320,'Rimebound Cache'],['ferry',208.03,359.48,0,'Ferryman’s Medicine'],
    ['dune',832.32,356.81,540,'Sunbaked Reliquary']
  ] as const)placeProp(map,'road',id,'treasure_chest',x,z,[.53,.37,.55],{chestTitle:title,chestGold:gold});
  const build=(id:string,x:number,z:number,r:number,h:number,theme:string,rotationY=0)=>{
    clearFootprint(map,{minX:x-r-.3,maxX:x+r+.3,minZ:z-r-.3,maxZ:z+r+1.6});
    placeProp(map,'road',id,'cobble_tower',x,z,[r,r,h],{rotationY,standable:false,architecture:{form:'hall',variation:2,floors:1,theme}});
  };
  build('hollow',978.17,300.14,2,5,'nine-bells',Math.PI/2);
  build('pottery',706.95,338.15,1.45,3.9,'vermilion-kilns');
  const woods='whispering-woods';
  build('onyx0',902.27,253.8,1.95,5.6,woods);
  build('onyx1',896.4,257,1.65,4.1,woods);
  build('onyx2',908,257,1.65,4.6,woods);
  for(const x of [900,904.5])placeProp(map,'road','torch'+x,'brazier',x,260,[.32,.32,1.1]);
  placeNpc(map,{...local,x:902.27,z:258,id:'onyx_vow',name:'Vara Stonejaw',title:'Onyx · Keeper of the Fault',scale:1.34,
    greeting:'Hide that Sigma mark before I chisel it off.',
    lines:['Our strength comes from Onyx, the god under the hill. Your Sigmas are just people standing on his back.',
      'Put your ear to the steps. That knocking started the night our dead left their graves.']},woods);
}
export function roadHouse(p:MapProp):House|undefined{
  if(!p.id.startsWith('road-')||p.kind!=='cobble_tower')return;
  const base={id:p.id,x:p.x,z:p.z,frontage:p.halfDepth,note:''};
  if(p.id==='road-hollow'){
    const fixtures:House['fixtures']=[];
    for(const [x,z] of [[9,10],[12,24],[22,16],[31,9],[36,25],[26,31],[17,5],[4,18]])
      fixtures.push({type:'pillar',x,z,w:1.3,d:1.25});
    return {...base,name:'The Tenth Bell',townName:'Nine Bells Monastery',width:48,depth:40,floor:'dusk_slate',fixtures,residents:[]};
  }
  if(p.id==='road-pottery')return {...base,name:'The Singing Kiln',townName:'Vermilion Kilns',width:11,depth:9,floor:'kiln_clay',
    fixtures:[{type:'hearth',x:3,z:2,w:1,d:.6},{type:'shelf',x:8,z:2,w:1,d:.5},{type:'table',x:3,z:5,w:.9,d:.55}],
    residents:[{...local,id:'potter_lin',name:'Lin of the Red Slip',title:'Ceramic apothecary',x:6,z:4,baseY:0,dialogueZone:'vermilion-kilns',
      shopItemIds:['hp_pot_l','mp_pot_l','weapon_scroll_60'],greeting:'Hold the bottle to your ear. Hear the flame?',
      lines:['I fire these twice. Once for the glaze, once to scare the geckos out.','Bring back the empties. My last batch learned to whistle in harmony.']}]};
  const i=Number(p.id.slice(-1)),[name,who,greeting,line]=temples[i];
  const keeper:NpcDef={...local,id:'keeper_'+i,name:who,title:name,x:5,z:4,baseY:0,dialogueZone:'whispering-woods',
    shirtColor:['#423958','#922f41','#35444f'][i],greeting,lines:[line]};
  return {...base,name,townName:'Onyx Hollow',width:10,depth:10,floor:'dusk_slate',residents:[keeper],
    fixtures:[{type:'altar',x:5,z:2,w:1.2,d:.5},...[2,8].map(x=>({type:'pillar' as const,x,z:5,w:.48,d:.48}))]};
}
