import {getTileAt,isPositionBlocked,sampleSupportHeight} from './mapCollision';
import type {GameMap,PlayerState} from './types';

export function recoverFall(map:GameMap,p:PlayerState){
  const ox=Math.max(1,Math.min(map.width-2,p.x)),oz=Math.max(1,Math.min(map.depth-2,p.z));
  let best=Infinity,land=map.spawn;
  const consider=(x:number,z:number)=>{
    const dist=Math.hypot(x-ox,z-oz);
    if(dist>=best)return;
    const t=getTileAt(map,Math.floor(x),Math.floor(z));
    if(!t?.walkable||t.height< -1||['water','river_jade','lava','sky_void'].includes(t.surface))return;
    const y=sampleSupportHeight(map,x,z,p.radius,t.height+.35,true);
    if(y<t.height-.01||isPositionBlocked(map,x,z,y,p.radius+.06,.1,false))return;
    best=dist;land={x,y,z};
  };
  consider(ox,oz);
  const x=Math.floor(ox)+.5,z=Math.floor(oz)+.5;
  for(let r=0;r<Math.max(map.width,map.depth)&&r<best+1;r++){
    for(let i=-r;i<=r;i++){
      consider(x+i,z-r);consider(x+i,z+r);
      if(Math.abs(i)<r){consider(x-r,z+i);consider(x+r,z+i);}
    }
  }
  Object.assign(p,land,{y:land.y+3.6,groundY:land.y,grounded:false,vx:0,vy:0,vz:0,
    travelAttack:null,leapSlamAttack:null,skyVolley:null,inWater:false,inLava:false,invulnTimer:Math.max(p.invulnTimer,1.3)});
}
