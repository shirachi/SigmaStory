import type { House } from './interiors';
import { clearFootprint, placeNpc, placeProp } from './placeTools';
import type { GameMap, MapProp, NpcDef } from './types';

export const HOMESTEADS = [
  { kind: 'espresso_keep', x: 812.09, z: 119.90, halfWidth: 3.5, halfDepth: 2.8, height: 5.7, zone: 'obsidian-cinderlands', town: 'Obsidian Cinderlands', name: 'The Ember Cup' },
  { kind: 'crane_pagoda', x: 278.51, z: 355.08, halfWidth: 2.7, halfDepth: 2.5, height: 7.4, zone: 'reed-ferry', town: 'Reed Lantern Ferry', name: 'Pagoda of the Long Neck' },
  { kind: 'marsh_cottage', x: 421.37, z: 291.78, halfWidth: 2.7, halfDepth: 2.3, height: 3.9, zone: 'kingfisher-grove', town: 'Kingfisher Grove', name: 'The Duckboard Hut' },
  { kind: 'sand_keep', x: 677.50, z: 359.50, halfWidth: 3.0, halfDepth: 2.6, height: 4.9, zone: 'cloudstep-tea', town: 'Cloudstep Tea Terraces', name: 'Low Tide Gym' },
] as const;

export const COUPON = 'nandino_five_minute_coupon';
export const BAR = { x: 8.8, z: 4.4, height: 1.85 };
export const EARTH = { x: 6.2, z: 7.1, duration: 7.2 };
const hosts = [
  { id: 'nandino', name: 'Nandino the Cappuccino', title: 'Lava goblin · Peruvian coffee roaster', resident: 'goblin', shirtColor: '#7b332c', accentColor: '#ffd788', lines: [
    '¡Pasa, amigo! I’m Nandino. Back home in Peru we pulled our chairs close to the stove. Here the stove pulls up a chair to us.',
    'Smell that? Coffee from Cajamarca. My mother used to say you could tell who was coming up the hill by how much sugar they asked for.',
    'Yes, I know the Master Sigma. I saw him with my own eyes. He sat on that crooked stool and held a stranger’s cracked cup while I mended it.',
    'I saved seven coupons for a friend who would stay for a second cup. That’s you. Five minutes of double experience apiece. Take them all, amigo.',
    'A magma golem asked for iced coffee yesterday. I handed him a cup of steam and we agreed to try again in winter.',
    'The Master came back for that stranger’s cup. By then my patch had chipped. He ran his thumb over it and said the handle still fit his hand.',
    'When the red coals go dark I miss the hills of Peru. Stay until the next pot sings? You can have the chair closest to the window.',
  ] },
  { id: 'park', name: 'Park the Stark', title: 'Keeper of the ferry bell', shirtColor: '#fff5d5', accentColor: '#ce9d49', lines: [
    'I volunteered to keep an eye on the ferry. With this neck I can keep the other eye on tomorrow’s ferry too.',
    'หมวกผมกันฝนได้ดีมากครับ เสียอย่างเดียว ขาผมยังเปียกอยู่ดี',
    'The ferryman pays me by the foot. We have agreed never to count my legs in inches.',
    'I opened a school for shy herons. The first lesson is sticking your neck out.',
    'ถ้าเรือมาช้า อย่าโทษคนพายนะครับ ผมยืมไม้พายไปตักข้าวอยู่',
    'This hat has survived three monsoons and one enthusiastic bow. The visitor underneath it is still looking for his glasses.',
    'The bell rings once for passengers and twice for freight. If it rings all afternoon, my hat is stuck in it again.',
  ] },
  { id: 'daniel', name: 'Daniel', title: 'Grove resident · Thread starter', resident: 'human', scale: 1.4, shirtColor: '#475973', accentColor: '#88bdaf', lines: [
    'Long-time lurker, first-time host. Mind the wooden train. The kids are testing a route through the kitchen and apparently I’m a level crossing.',
    'I asked Reddit how to keep a swamp hut dry. Top reply was “move.” Second reply was a four-page analysis of my bucket.',
    'Update on the missing toy duck thread. Found it in the boot I was wearing. I’ve edited the original post for visibility.',
    'Someone asked for a source on bamboo martens opening doors. My source is the marten currently drinking my tea.',
    'I made a very calm post about the ferry timetable. It has eighteen replies and somehow we’re arguing about soup.',
  ] },
  { id: 'earth', name: 'Earth', title: 'Grassland tide elemental', resident: 'goblin', shirtColor: '#398568', accentColor: '#a5f4ed', lines: [] },
] satisfies Array<Partial<NpcDef> & Pick<NpcDef,'name'|'id'|'title'|'shirtColor'|'accentColor'|'lines'>>;

export function buildTravellerHomes(world: GameMap) {
  for (const site of HOMESTEADS) {
    const {x,z,halfWidth:w,halfDepth:d} = site;
    clearFootprint(world,{minX:x-w-1.4,maxX:x+w+1.4,minZ:z-d-1.4,maxZ:z+d+2.8});
    placeProp(world,site.kind,'house',site.kind,x,z,[w,d,site.height],{standable:false,architecture:{
      form:site.kind==='crane_pagoda'?'tiered':site.kind==='marsh_cottage'?'hut':'hall',
      floors:site.kind==='crane_pagoda'?3:site.kind==='marsh_cottage'?1:2,theme:site.zone,variation:0}});
  }
  const hut = HOMESTEADS[2];
  placeNpc(world,{id:'duckboard_guard', name:'Pip Latch', title:'Keeper of the muddy boots', role:'resident', resident:'goblin', scale:0.77,
    shirtColor:'#7a7944',accentColor:'#e7bb64',x:hut.x+2.5,z:hut.z+3.1,greeting:'Boot inspection! One stomp for mud, two for leeches.',
    lines:['Daniel says I moderate the entrance. I say I have the stick. Both of us are happy.', 'Little wooden duck on your way out? Leave it by the door. It gets counted at bedtime.']},hut.zone);
}

export function travellerHouse(prop: MapProp): Omit<House,'door'|'facade'> | undefined {
  const index = HOMESTEADS.findIndex(site=>site.kind===prop.kind);
  if (index < 0) return;
  const site = HOMESTEADS[index], host = hosts[index];
  const resident: NpcDef = {...host,role:'resident',x:index===3?EARTH.x:6.5,z:index===3?EARTH.z:6.2,baseY:0,
    dialogueZone:site.zone, interactionLabel:index===3?'Watch Earth train':undefined, greeting:host.lines[0] ?? '', rotatingDialogue:host.lines.length>0};
  return {id:site.kind,name:site.name,townName:site.town,x:prop.x,z:prop.z,frontage:site.halfDepth,width:13,depth:12,
    floor:(['stone_ruin','temple_slate','bamboo_loam','saltstone'] as const)[index],note:'',residents:[resident],
    fixtures:index===3?[]:[{type:index===0?'hearth':'shelf',x:2.7,z:3,w:1,d:.55},{type:'table',x:9.8,z:4,w:.85,d:.55}]};
}
