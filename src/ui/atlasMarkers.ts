import { ITEM_BY_ID } from '../data/items';
import { QUESTS_BY_NPC } from '../data/quests';
import { questAddresses } from '../sim/questRoute';
import { getQuestStatus } from '../sim/playerQuests';
import { outsideDoor } from '../sim/interiors';
import type { GameMap,NpcDef,PlayerState } from '../sim/types';

type Pen=CanvasRenderingContext2D;
type Point={x:number;z:number};
export function heroLocation(p:PlayerState,map:GameMap){
  const h=p.journal.roomId&&map.houses.find(h=>h.id===p.journal.roomId);
  return h?outsideDoor(h):p;
}
export function heroMark(ctx:Pen,x:number,y:number,angle:number,size:number){
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.rotate(Math.PI/4);
  ctx.fillStyle='#211325';
  ctx.fillRect(-size/2,-size/2,size,size);
  ctx.fillStyle=performance.now()%1000<500?'#ffff19':'#d38a10';
  ctx.fillRect(2-size/2,2-size/2,size-4,size-4);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size*.65,-6);ctx.lineTo(size*.65+11,0);ctx.lineTo(size*.65,6);ctx.lineTo(size*.65+2,0);ctx.closePath();
  ctx.strokeStyle='#210d28';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#ff55ac';ctx.fill();
  ctx.restore();
}
const timers=new WeakMap<HTMLCanvasElement,number>();
export function atlasHero(ctx:Pen,x:number,y:number,angle:number){
  const c=ctx.canvas;
  window.clearInterval(timers.get(c));
  if(x< -25||y< -25||x>c.width+25||y>c.height+25)return;
  const tile=document.createElement('canvas'),left=Math.floor(x)-25,top=Math.floor(y)-25;
  tile.width=tile.height=50;
  tile.getContext('2d')!.drawImage(c,-left,-top);
  heroMark(ctx,x,y,angle,14.4);
  const id=window.setInterval(()=>{
    if(!c.isConnected||!c.offsetWidth){window.clearInterval(id);return;}
    ctx.drawImage(tile,left,top);
    heroMark(ctx,x,y,angle,14.4);
  },500);
  timers.set(c,id);
}
const doorShops=new WeakMap<GameMap,Array<{npc:NpcDef;x:number;z:number}>>();
export function nearbyShops(map:GameMap){
  let list=doorShops.get(map);
  if(!list){
    list=[];
    for(const {npc,house} of questAddresses(map).values())if(house&&npc.shopItemIds?.length)list.push({...outsideDoor(house),npc});
    doorShops.set(map,list);
  }
  return list;
}
export function shop(ctx:Pen,n:NpcDef,x:number,y:number){
  if(!n.shopItemIds)return;
  const stock=n.shopItemIds.map(id=>ITEM_BY_ID[id]);
  const gear=stock.some(i=>i?.category==='equipment'),pot=stock.some(i=>i?.category==='consumable'&&!i.stats?.scrollAtkBonus);
  if(!gear&&!pot)return;
  ctx.save();ctx.translate(x,y);
  ctx.font='bold 18px "Segoe UI Symbol", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=3;ctx.strokeStyle='#160e21';
  if(gear){
    ctx.fillStyle='#fff7d5';ctx.strokeText('⚔',pot?-8:0,0);ctx.fillText('⚔',pot?-8:0,0);
  }
  if(pot){
    ctx.translate(gear?8:0,0);
    ctx.fillStyle='#fa4261';ctx.beginPath();ctx.arc(0,2,6,0,Math.PI*2);ctx.stroke();ctx.fill();
    ctx.fillStyle='#160e21';ctx.fillRect(-4,-9,8,6);ctx.fillStyle='#ffdea8';ctx.fillRect(-3,-8,6,3);
    ctx.fillStyle='#fff';ctx.fillRect(-3,0,2,3);
    ctx.strokeText('+',7,-5);ctx.fillStyle='#79ffb3';ctx.fillText('+',7,-5);
  }
  ctx.restore();
}
const selected=new WeakMap<HTMLElement,{point:Point;name:string}>();
export function focusLabel(root:HTMLElement,ctx:Pen,project:(x:number,z:number)=>number[]){
  const match=selected.get(root);
  if(!match)return;
  const [x,y]=project(match.point.x,match.point.z);
  ctx.save();
  ctx.strokeStyle='#fff5ae';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,17,0,2*Math.PI);ctx.stroke();
  ctx.font='bold 21px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  const width=ctx.measureText(match.name).width+26;
  ctx.fillStyle='#1c1631';ctx.fillRect(x-width/2,y-63,width,35);
  ctx.strokeStyle='#efb566';ctx.lineWidth=2;ctx.strokeRect(x-width/2,y-63,width,35);
  ctx.fillStyle='#fff0ab';ctx.fillText(match.name,x,y-45);
  ctx.restore();
}
export function directory(root:HTMLElement,map:GameMap,p:PlayerState,go:(point:Point|null)=>void){
  const input=root.querySelector<HTMLInputElement>('[data-atlas-search]')!;
  const options=new Map<string,Point>();
  selected.delete(root);
  for(const {npc,house} of questAddresses(map).values()){
    const point=house?outsideDoor(house):npc;
    const name=npc.name+' · '+(house?.name??npc.title??'')+' ('+Math.round(point.x)+', '+Math.round(point.z)+')';
    options.set(name,point);
    for(const q of QUESTS_BY_NPC[npc.id]??[])options.set(q.title+' · '+getQuestStatus(p,q.id)+' · '+npc.name,point);
  }
  const list=root.querySelector('datalist')!;
  for(const key of [...options.keys()].sort())list.append(new Option(key,key));
  const focus=(key:string)=>{
    const point=options.get(key);
    if(point){selected.set(root,{point,name:key.split(' · ')[0]});go(point);}
  };
  input.oninput=()=>{if(!input.value){selected.delete(root);go(null);}else focus(input.value);};
  input.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Enter'&&input.value){
      const match=[...options.keys()].find(k=>k.toLowerCase().includes(input.value.toLowerCase()));
      if(match){input.value=match;focus(match);}
    }
  };
}
export function detail(ctx:Pen,map:GameMap,p:PlayerState,zoom:number,project:(x:number,z:number)=>number[],seen:(x:number,z:number)=>boolean){
  ctx.save();
  const on=(x:number,y:number)=>x>=-15&&y>=-15&&x<ctx.canvas.width+15&&y<ctx.canvas.height+15;
  if(zoom>=4)for(const prop of map.props){
    if(!prop.solid&&!prop.architecture&&prop.kind!=='treasure_chest')continue;
    const [x,y]=project(prop.x,prop.z);
    if(!on(x,y)||!seen(prop.x,prop.z))continue;
    const w=Math.max(2,prop.halfWidth*zoom*.65);
    ctx.fillStyle=prop.architecture?'#dfa56a':prop.kind==='treasure_chest'?'#ffda49':prop.kind.includes('tree')?'#154731':'#575360';
    ctx.fillRect(x-w/2,y-w/2,w,w);
    ctx.fillStyle='#ffffff60';ctx.fillRect(x-w/2,y-w/2,w,1);
  }
  ctx.font='bold 16px monospace';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#191123';
  for(const {npc,house} of questAddresses(map).values()){
    const pt=house?outsideDoor(house):npc;
    const [x,y]=project(pt.x,pt.z);
    if(!on(x,y))continue;
    ctx.fillStyle='#12121b';ctx.fillRect(x-3,y-3,6,6);
    ctx.fillStyle=house?'#ffae49':'#ffe866';ctx.fillRect(x-2,y-2,4,4);
    ctx.save();ctx.translate(x,y);ctx.scale(1.35,1.35);shop(ctx,npc,0,0);ctx.restore();
    const states=QUESTS_BY_NPC[npc.id]?.map(q=>getQuestStatus(p,q.id));
    if(states?.length){
      const glyph=states.includes('ready')?'?':states.includes('available')?'!':states.includes('active')?'…':states.includes('locked')?'◇':'✓';
      if(zoom<3&&'◇✓'.includes(glyph))continue;
      ctx.strokeText(glyph,x,y-8);ctx.fillStyle=glyph==='?'?'#77ffce':'#ffdf65';ctx.fillText(glyph,x,y-8);
    }
  }
  ctx.restore();
}
