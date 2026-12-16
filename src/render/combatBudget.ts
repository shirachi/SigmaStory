import type { SimEvent,WorldSnapshot } from '../sim/types';
export const quality={density:1,adaptive:true,effects:1,group:true};
let pressure=0;
export function frameBudget(dt:number){
  if(dt>0&&dt<.2)pressure+=((dt>1/90?1:0)-pressure)*.04;
}
export function sparkCount(n:number){
  return Math.max(1,Math.round(n*quality.density*(quality.adaptive?1-pressure*.65:1)));
}
type Hit=Extract<SimEvent,{type:'mob_hit'|'dummy_hit'}>;
export function groupedEvents(events:readonly SimEvent[]){
  if(!quality.group||events.length<4)return events;
  const hits=new Map<string,Hit>(),out:SimEvent[]=[];
  for(const e of events){
    if(e.type!=='mob_hit'&&e.type!=='dummy_hit'){out.push(e);continue;}
    const key=(e.type==='mob_hit'?e.mobId:e.propId)+'/'+e.damageKind;
    const hit=hits.get(key);
    if(hit){
      hit.damage+=e.damage;hit.isCrit ||= e.isCrit;
      if(hit.type==='mob_hit'&&e.type==='mob_hit')hit.killed ||= e.killed;
    }else{
      const copy={...e};hits.set(key,copy);out.push(copy);
    }
  }
  return out;
}
export function visibleFrame(snapshot:WorldSnapshot,dt:number):WorldSnapshot{
  frameBudget(dt);
  return {...snapshot,mobs:snapshot.nearbyMobs??snapshot.mobs};
}
