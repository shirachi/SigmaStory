import { skillHeight } from './skillHeight';
import { isPositionBlocked, sampleSupportHeight, getTrainingDummies } from './map';
import { applyVenom } from './mobs';
import { GRAVITY } from './playerMotion';
import { applyCircleHit, applyConeHit, hitMobLines, hitDummyLines } from './skillHits';
import type { SkillCast } from './skillRelease';
import type { GameMap, InputState, MobState, PlayerState, SimEvent, WorldDrop } from './types';
import { BASE_FRUSTUM_HEIGHT, REFERENCE_ASPECT } from './viewMetrics';
type Field = Pick<SkillCast, 'player'|'map'|'mobs'|'drops'|'events'>;
type Point = {x:number; y:number; z:number};
type Art = 'slash'|'wheel'|'regalia'|'rift'|'stream'|'hunt'|'blade'|'burst'|'spire'|'wave'|'wyrm'|'breath'|'nova';
export interface Manifestation extends Point {
  field?: readonly number[];
  kind: Art; age:number; life:number; angle:number; index:number; radius:number;
  min:number; max:number; count:number; origin:Point; target?:string; struck?:Set<string>;
  vx?:number; vz?:number; chasing?:boolean;
}
export interface FourthState {
  effects: Manifestation[];
  empowered: boolean;
  view?:readonly number[];
}
export const CLEAVE_ARC = 68 * 1.15 * Math.PI / 180;
export const ORBIT_TIME = 10;
export const RIFT_TIME = .53;
export const MARK_TIME = .32;
export const SPIRE_INTERVAL = .38;
export const ORB_INTERVAL = .25;
export const ORB_COUNT = 36;
export const ORB_FLIGHT = .42;
export const ORB_BLAST = .32;
export const NOVA_AREA_SCALE = 1.2;
export const REGALIA_RISE_TIME = .48;
export const REGALIA_STAGGER = .055;
export const WHEEL_GROW = .42*.32;
export const ORBIT_SPEED = .84;
const WYRM_SPAWN_OFFSET = 2.6;
export const WYRM_COMFORT_RADIUS = 4.2;
export const WYRM_STOP_RADIUS = 2.4;
const WYRM_LEASH_SNAP = 26;
const WYRM_BASE_SPEED = 5.8;
const WYRM_MAX_SPEED = 11.5;
const WYRM_BREATH_RANGE = 12;
export function regaliaRise(age:number,index:number):number {
  return Math.max(0,Math.min(1,(age-index*REGALIA_STAGGER)/REGALIA_RISE_TIME));
}
export function wyrmFacing(a:number){return Math.sin(a)+Math.cos(a)>0?-1:1;}
export function orbLanding(i:number) {
  return (i+1)*ORB_INTERVAL/3;
}
export function spireField(m?:readonly number[]) {
  if(!m)return [Math.SQRT2/(BASE_FRUSTUM_HEIGHT*REFERENCE_ASPECT),.98/BASE_FRUSTUM_HEIGHT,-Math.SQRT2/(BASE_FRUSTUM_HEIGHT*REFERENCE_ASPECT),.98/BASE_FRUSTUM_HEIGHT];
  return [m[0],m[1],m[8],m[9]];
}
export function inSpire(e:Manifestation,x:number,z:number){
  const [a,b,c,d]=e.field!;
  const dx=x-e.x,dz=z-e.z;
  return Math.abs(dx*a+dz*c)<=1 && Math.abs(dx*b+dz*d)<=1;
}
export function spireLanding(e:Manifestation,i:number){
  const [a,b,c,d]=e.field!;
  const det=a*d-b*c;
  const x=((i*.618033989+.49)%1-.5)*1.92;
  const y=((i*.414213562+.51)%1-.5)*1.88;
  return {x:e.x+(x*d-y*c)/det,y:e.y,z:e.z+(y*a-x*b)/det};
}
export const WAVE_TIME = .72;
export const WAVE_WIDTH = .55;
export const FLY_RATE = .2;
export const FLURRY_RATE = .08;
export const STREAM_RATE = .06;
export function inCombatView(p:PlayerState,x:number,y:number,z:number,scale=1):boolean {
  const m = p.fourth?.view;
  if (m) return Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12]) <= scale && Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13]) <= scale;
  const dx=x-p.x,dz=z-p.z;
  return Math.abs((dx-dz)*Math.SQRT1_2) <= BASE_FRUSTUM_HEIGHT*REFERENCE_ASPECT*scale/2 &&
    Math.abs((dx+dz)*.49-(y-p.y)*.72) <= BASE_FRUSTUM_HEIGHT*scale/2;
}
function position(p:Point): Point { return {x:p.x,y:p.y,z:p.z}; }
function state(p:PlayerState) { return p.fourth ??= {effects:[], empowered:false} as FourthState; }
function spawn(p:PlayerState,kind:Art,from:Point,dmg:{min:number;max:number},life:number,radius:number,angle:number,index=0) {
  const effect:Manifestation = {kind,...position(from),origin:position(from),min:dmg.min,max:dmg.max,
    age:0,life,radius,angle,index,count:0};
  state(p).effects.push(effect);
  return effect;
}
export function orbit(p:Point,e:Manifestation,i:number) {
  const a=e.age*ORBIT_SPEED+i*Math.PI*.4;
  return {x:p.x+Math.cos(a)*e.radius,z:p.z+Math.sin(a)*e.radius,y:p.y+1.58+.55*Math.sin(3.8*e.age+i*1.257)};
}
function enemies(f:Field,origin:Point) {
  const distance = (m:Point) => (m.x-origin.x)**2+(m.z-origin.z)**2;
  return f.mobs.filter(m=>m.alive && inCombatView(f.player,m.x,m.y+m.height*.5,m.z)).sort((a,b)=>distance(a)-distance(b));
}
function sweep(f:Field,e:Manifestation,lines:number) {
  const {player,map,mobs,drops,events}=f;
  const scale=e.kind==='nova'?NOVA_AREA_SCALE:1;
  for (const m of mobs) if(m.alive && (e.field ? inSpire(e,m.x,m.z) : inCombatView(player,m.x,m.y+m.height*.5,m.z,scale)))
    hitMobLines(player,m,lines,e.min,e.max,0,0,false,drops,events,false);
  for (const d of getTrainingDummies(map)) if(e.field ? inSpire(e,d.x,d.z) : inCombatView(player,d.x,d.baseY+.5,d.z,scale))
    hitDummyLines(player,d,lines,e.min,e.max,0,0,false,events);
}
export function fourthPulse(f:Field,min:number,max:number,reach:number,pulse:number) {
  const {player:p,map,mobs,drops,events}=f;
  const a=p.lastAttackAngle;
  if(p.className==='Warrior') {
    p.lastAttackStyle='flaming';
    spawn(p,'slash',p,{min,max},.24,reach,a,pulse);
    applyConeHit(p,map,mobs,drops,a,reach,CLEAVE_ARC,min,max,true,events);
    events.push({type:'sfx',sound:'w4_flare'});
  } else {
    p.lastAttackStyle='arrow';
    spawn(p,'stream',p,{min,max},reach/32,reach,a,pulse);
    events.push({type:'sfx',sound:'a4_stream'});
  }
}
export function releaseFourth(f:SkillCast) {
  const {player:p,map,mobs,drops,events,skill,angle:a,hitLines,strike,min,max}=f;
  const r=skill.reach;
  const create=(kind:Art,life:number,i=0)=>spawn(p,kind,p,f,life,r,a,i);
  events.push({type:'sfx',sound:skill.id});
  switch(skill.id) {
    case 'w4_eclipse':
      create('wheel',.74);
      applyConeHit(p,map,mobs,drops,a,r,Math.PI,min,max,true,events,hitLines,false,
        m=>{if(m.ownerId)return;m.stunTime=Math.max(m.stunTime??0,m.isBoss?1:2);});
      break;
    case 'w4_regalia':
      state(p).effects=state(p).effects.filter(effect=>effect.kind!=='regalia');
      create('regalia',ORBIT_TIME);
      state(p).empowered=true;
      break;
    case 'w4_rift': create('rift',1.26); break;
    case 'a4_hunt': {
      const targets=enemies(f,p);
      for(let i=0;i<11;i++) {
        const arrow=create('hunt',1.65,i);
        arrow.angle+=(i-5)*.21;
        arrow.target=targets[i%targets.length]?.id;
      }
      break;
    }
    case 'a4_gale':
      p.vy=Math.sqrt(2*GRAVITY*2.8);
      p.grounded=false;
      p.skyVolley={elapsed:0,hover:2.35,...position(p),min,max,lines:hitLines,waves:0,nextWave:0,peaked:false,following:r};
      events.push({type:'sfx',sound:'jump'});
      break;
    case 'a4_spire': {
      const e=create('spire',MARK_TIME+SPIRE_INTERVAL*6+.48);
      e.x=strike.tx??p.x+Math.cos(a)*5;
      e.z=strike.tz??p.z+Math.sin(a)*5;
      const floor=sampleSupportHeight(map,e.x,e.z,.25,p.y+2,true);
      e.y=floor>-50?floor:p.groundY;
      break;
    }
    case 'm4_shelf':
      for(let i=0;i<3;i++){
        const e=create('wave',WAVE_TIME,i);
        e.age=-i*.23;
        e.struck=new Set();
      }
      break;
    case 'm4_wyrm': {
      state(p).effects=state(p).effects.filter(effect=>effect.kind!=='wyrm');
      const spot=findFamiliarSpot(map,p,a,WYRM_SPAWN_OFFSET);
      const wyrmEffect=spawn(p,'wyrm',spot,f,15,r,a,0);
      wyrmEffect.vx=0;wyrmEffect.vz=0;wyrmEffect.chasing=false;
      break;
    }
    case 'm4_nova': create('nova',orbLanding(ORB_COUNT-1)+ORB_BLAST); break;
  }
}
function missile(f:Field,e:Manifestation,dt:number) {
  const {player:p,mobs,drops,map,events}=f;
  const guided=e.kind!=='stream';
  let target=e.target?mobs.find(m=>m.id===e.target&&m.alive):undefined;
  if(guided && !target && e.age>=.12) {
    target=enemies(f,e)[0];
    e.target=target?.id;
  }
  const speed=e.kind==='hunt'?17:32;
  if(target && (e.age>.14 || e.kind!=='hunt')) {
    const aim=Math.atan2(target.z-e.z,target.x-e.x);
    const turn=aim-e.angle;
    e.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*(e.age>.35?50:16));
    e.y+=(target.y-e.y)*Math.min(1,dt*12);
  }
  const dx=Math.cos(e.angle),dz=Math.sin(e.angle);
  e.x+=dx*speed*dt; e.z+=dz*speed*dt;
  const close=(x:number,y:number,z:number,r:number)=>Math.abs(e.y-y)<skillHeight(2.2) && Math.hypot(x-e.x,z-e.z)<r+.32;
  const m=target ? (close(target.x,target.y,target.z,target.radius)?target:null)
    : mobs.find(m=>m.alive && close(m.x,m.y,m.z,m.radius));
  const dummy=!m && getTrainingDummies(map).find(d=>close(d.x,d.baseY,d.z,d.halfWidth*.35));
  if(!m && !dummy && e.age<e.life-1e-6)return;
  if(guided) {
    const radius=e.kind==='hunt'?2.1:2.65;
    applyCircleHit(p,map,mobs,drops,e.x,e.z,e.y,radius,e.min,e.max,true,events,1,3);
    if(e.kind==='hunt' && Math.abs(e.index-5)<=1)
      for(const foe of mobs)if(foe.alive && Math.abs(foe.y-e.y)<skillHeight(3) && Math.hypot(foe.x-e.x,foe.z-e.z)<=radius)applyVenom(foe);
    events.push({type:'sfx',sound:e.kind==='blade'?'w4_stab':e.kind==='breath'?'m4_breath':'a4_burst'});
    spawn(p,'burst',e,e,.45,radius,e.angle,e.index);
  } else if(m)hitMobLines(p,m,1,e.min,e.max,dx,dz,false,drops,events);
  else if(dummy)hitDummyLines(p,dummy,1,e.min,e.max,dx,dz,false,events);
  e.age=e.life;
}
function breaker(f:Field,e:Manifestation) {
  const {player:p,map,mobs,drops,events}=f;
  const dx=Math.cos(e.angle),dz=Math.sin(e.angle);
  const along=e.radius*e.age/e.life;
  const touched=(id:string,x:number,z:number,y:number,r:number)=>{
    const u=x-e.x,v=z-e.z;
    if(e.struck!.has(id)||Math.abs(y-e.y)>skillHeight(2) ||Math.abs(u*dx+v*dz-along)>r+.32||
       Math.abs(u*dz-v*dx)>1+along*WAVE_WIDTH+r)return false;
    e.struck!.add(id);
    return true;
  };
  for(const m of mobs)if(m.alive && touched(m.id,m.x,m.z,m.y,m.radius)){
    hitMobLines(p,m,1,e.min,e.max,dx,dz,false,drops,events,false);
    if(!m.ownerId)m.iceTime=m.stunTime=2;
  }
  for(const d of getTrainingDummies(map))if(touched(d.id,d.x,d.z,d.baseY,d.halfWidth*.35))
    hitDummyLines(p,d,1,e.min,e.max,dx,dz,false,events);
}
function findFamiliarSpot(map:GameMap,p:PlayerState,angle:number,dist:number):Point {
  const offsets=[Math.PI*.35,-Math.PI*.35,Math.PI*.7,-Math.PI*.7,0,Math.PI];
  for(const mult of [1,.65])for(const off of offsets){
    const x=p.x+Math.cos(angle+off)*dist*mult;
    const z=p.z+Math.sin(angle+off)*dist*mult;
    if(isPositionBlocked(map,x,z,.45,p.y,1.5,true))continue;
    const y=sampleSupportHeight(map,x,z,.45,p.y+1.8,true);
    if(y>-50 && Math.abs(y-p.y)<=2.2)return {x,y,z};
  }
  return {x:p.x,y:p.y,z:p.z};
}
function nearestFamiliarFoe(f:Field,e:Manifestation):MobState|undefined {
  let best:MobState|undefined;
  let bestDist=WYRM_BREATH_RANGE*WYRM_BREATH_RANGE;
  for(const m of f.mobs){
    if(!m.alive)continue;
    const d=(m.x-e.x)**2+(m.z-e.z)**2;
    if(d<=bestDist){bestDist=d;best=m;}
  }
  return best ?? enemies(f,e)[0];
}
function stepWyrmFamiliar(f:Field,e:Manifestation,dt:number) {
  const {player,map}=f;
  const dxP=player.x-e.x,dzP=player.z-e.z;
  const distP=Math.hypot(dxP,dzP);
  if(distP>WYRM_LEASH_SNAP){
    const spot=findFamiliarSpot(map,player,e.angle,WYRM_SPAWN_OFFSET);
    e.x=spot.x;e.y=spot.y;e.z=spot.z;e.vx=0;e.vz=0;e.chasing=false;
  } else {
    if(distP>WYRM_COMFORT_RADIUS)e.chasing=true;
    else if(distP<=WYRM_STOP_RADIUS)e.chasing=false;
    let desiredVx=0,desiredVz=0;
    if(e.chasing && distP>1e-4){
      const speed=Math.min(WYRM_MAX_SPEED,WYRM_BASE_SPEED+Math.max(0,distP-WYRM_COMFORT_RADIUS)*.85);
      desiredVx=dxP/distP*speed;
      desiredVz=dzP/distP*speed;
    }
    const blend=Math.min(1,dt*8);
    let vx=(e.vx??0)+(desiredVx-(e.vx??0))*blend;
    let vz=(e.vz??0)+(desiredVz-(e.vz??0))*blend;
    if(Math.hypot(vx,vz)<.04){vx=0;vz=0;}
    const nx=e.x+vx*dt,nz=e.z+vz*dt;
    let moved=false;
    if(!isPositionBlocked(map,nx,nz,.45,e.y,1.5,true)){
      e.x=nx;e.z=nz;moved=true;
    } else {
      if(!isPositionBlocked(map,nx,e.z,.45,e.y,1.5,true)){e.x=nx;moved=true;} else vx=0;
      if(!isPositionBlocked(map,e.x,nz,.45,e.y,1.5,true)){e.z=nz;moved=true;} else vz=0;
    }
    e.vx=vx;e.vz=vz;
    const floor=sampleSupportHeight(map,e.x,e.z,.45,e.y+1.8,true);
    if(floor>-50)e.y+=(floor-e.y)*Math.min(1,dt*10);
    if(moved && Math.hypot(vx,vz)>.6)e.angle=Math.atan2(vz,vx);
  }
  const foe=nearestFamiliarFoe(f,e);
  if(foe && Math.hypot(e.vx??0,e.vz??0)<=.6)e.angle=Math.atan2(foe.z-e.z,foe.x-e.x);
  while(e.age+1e-6>=.35+e.count*.75){
    const target=foe??nearestFamiliarFoe(f,e);
    if(target)e.angle=Math.atan2(target.z-e.z,target.x-e.x);
    const jaw={x:e.x+Math.cos(e.angle)*.8,y:e.y+1.15,z:e.z+Math.sin(e.angle)*.8};
    const a=target?Math.atan2(target.z-jaw.z,target.x-jaw.x):e.angle;
    const shot=spawn(player,'breath',jaw,e,1.5,2.65,a,e.count%2);
    shot.target=target?.id;
    e.count++;
  }
}
export function stepFourth(player:PlayerState,map:GameMap,mobs:MobState[],drops:WorldDrop[],events:SimEvent[],dt:number,input:InputState) {
  if(!player.fourth && player.jobTier!==4)return;
  const s=state(player);
  s.view=input.combatView;
  const f={player,map,mobs,drops,events};
  const effects=s.effects;
  for(let i=effects.length-1;i>=0;i--) {
    const e=effects[i];
    e.age+=dt;
    if(e.age<0)continue;
    const done=e.age>=e.life-1e-6;
    switch(e.kind) {
      case 'stream':case 'hunt':case 'blade':case 'breath': missile(f,e,dt);break;
      case 'wave':breaker(f,e);break;
      case 'regalia':
        if(done) {
          s.empowered=false;
          events.push({type:'sfx',sound:'w4_launch'});
          const targets=enemies(f,player);
          for(let j=0;j<5;j++){
            const pos=orbit(player,e,j);
            const target=targets[j%targets.length];
            const blade=spawn(player,'blade',pos,e,1.2,2.65,target?Math.atan2(target.z-pos.z,target.x-pos.x):j*Math.PI*.4,j);
            blade.target=target?.id;
          }
        }
        break;
      case 'rift':
        if(!e.count && e.age>=RIFT_TIME){ sweep(f,e,16); e.count++;events.push({type:'sfx',sound:'w4_split'}); }
        break;
      case 'spire':
        if(!e.field && e.age>=MARK_TIME){
          e.field=spireField(s.view);
          events.push({type:'sfx',sound:'a4_mark'});
        }
        if(e.count<6 && e.age+1e-6>=MARK_TIME+(e.count+1)*SPIRE_INTERVAL){
          sweep(f,e,12); e.count++;
          events.push({type:'sfx',sound:'a4_storm'});
        }
        break;
      case 'nova':
        while(e.count<ORB_COUNT && e.age+1e-6>=orbLanding(e.count)){
          events.push({type:'sfx',sound:'m4_impact'+e.count%4});
          if(e.count%3===2)sweep(f,e,1);
          e.count++;
        }
        break;
      case 'wyrm': {
        stepWyrmFamiliar(f,e,dt);
        break;
      }
    }
    if(e.age>=e.life-1e-6)effects.splice(i,1);
  }
}
