import * as T from 'three';
import type { PlayerState,Vec3 } from '../sim/types';
import { FLY_RATE,MARK_TIME,SPIRE_INTERVAL,spireLanding } from '../sim/fourthCombat';
import {models,modern} from './jade';
import {arrowGeometry} from './castArt';

export const DRAW_HEIGHT=1.34;
export function releaseOffset(age:number,lifetime:number){
  return 1.66*(1-T.MathUtils.smoothstep(age,0,Math.min(.22,lifetime)));
}

export type Feather='arrow'|'comet_arrow'|'venom_arrow'|'flame_arrow';
const plume={arrow:0xf1e1bc,flame_arrow:0xf07b3e,venom_arrow:0x7dd687,comet_arrow:0xf4c65c};
export function shaft(kind:Feather){
  const model=models.get('Flight_'+kind) as T.Mesh|undefined;
  if(model)return model.geometry.clone().scale(1.38,1.55,1.55);
  const geo=arrowGeometry(plume[kind]);
  geo.computeVertexNormals();
  return geo;
}
export function varnish(){
  return new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x352320});
}

export class Flight{
  private batches=new Map<Feather,T.InstancedMesh>();
  private transform=new T.Object3D();
  constructor(scene:T.Scene){
    if(!models.has('Flight_arrow'))return;
    const material=varnish();
    for(const name of Object.keys(plume) as Feather[]){
      const batch=new T.InstancedMesh(shaft(name),material,96);
      batch.frustumCulled=false;
      batch.count=0;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(batch);
      this.batches.set(name,batch);
    }
  }

  private place(name:Feather,x:number,y:number,z:number,yaw:number,pitch:number,scale=1){
    const batch=this.batches.get(name);
    if(!batch||batch.count>=batch.instanceMatrix.count)return;
    const m=this.transform;
    m.rotation.set(0,-yaw,pitch,'YXZ');
    m.position.set(x,y,z);
    m.scale.setScalar(scale);
    m.translateX(-.78*scale);
    m.updateMatrix();
    batch.setMatrixAt(batch.count++,m.matrix);
  }

  update(p:Readonly<PlayerState>,pos:Vec3,height:number){
    for(const batch of this.batches.values())batch.count=0;
    if(!modern)return;
    for(const e of p.fourth?.effects??[]){
      if(e.age<0)continue;
      if(e.kind==='stream'||e.kind==='hunt'){
        const launch=releaseOffset(e.age,e.life);
        this.place(e.kind==='stream'?'comet_arrow':Math.abs(e.index-5)<2?'venom_arrow':'flame_arrow',
          e.x+Math.cos(e.angle)*launch,e.y+DRAW_HEIGHT,e.z+Math.sin(e.angle)*launch,e.angle,0);
      }
      if(e.kind!=='spire')continue;
      const u=Math.min(1,e.age/MARK_TIME),o=e.origin;
      const yaw=Math.atan2(e.z-o.z,e.x-o.x);
      const pitch=u===1?-1.32:Math.atan2(e.y-o.y-DRAW_HEIGHT+6*(1-2*u),Math.hypot(e.z-o.z,e.x-o.x));
      const offset=releaseOffset(e.age,MARK_TIME)*Math.cos(pitch);
      this.place('comet_arrow',T.MathUtils.lerp(o.x,e.x,u)+offset*Math.cos(yaw),T.MathUtils.lerp(o.y+DRAW_HEIGHT,e.y,u)+6*u*(1-u),
        T.MathUtils.lerp(o.z,e.z,u)+offset*Math.sin(yaw),yaw,pitch,1.13);
      if(!e.field)continue;
      for(let wave=0;wave<6;wave++){
        const k=(e.age-MARK_TIME)/SPIRE_INTERVAL-wave;
        if(k<=0||k>=1.24)continue;
        for(let i=0;i<8;i++){
          const f=(k-.04*i)/(1-.04*i);
          if(f<=0)continue;
          const site=spireLanding(e,wave*8+i);
          const scale=(i%3===0?4.1:2.15)*Math.min(1,(1.24-k)/.19);
          this.place(wave%2?'venom_arrow':'comet_arrow',site.x,site.y+height*Math.max(0,1-f*f),site.z,2.35,-1.42,scale);
        }
      }
    }
    const sky=p.skyVolley;
    if(sky?.following){
      for(let i=0;i<36;i++){
        const k=(sky.elapsed/(FLY_RATE*2)+i*.22)%1,a=i*2.4+sky.elapsed;
        if(k>=.75)continue;
        const r=sky.following*Math.sqrt((i+1)/36);
        this.place('arrow',pos.x+Math.cos(a)*r,sky.y+height*(1-k/.75),pos.z+Math.sin(a)*r,a,-Math.PI/2,1.18);
      }
    }
    for(const batch of this.batches.values())if(batch.count)batch.instanceMatrix.needsUpdate=true;
  }
}
