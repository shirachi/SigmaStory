import {WorldMotion} from './worldMotion';
import * as T from 'three';
import type {GameMap,MapProp} from '../sim/types';
import {changed,models,paint,ink} from './jade';
import {batchStaticProps} from './staticBatches';

const standard:Partial<Record<MapProp['kind'],string>>={
  plum_tree:'blossom',town_well:'well',lantern_span:'festival',crate:'crate',barrel:'barrel',
  healing_shrine:'shrine',bounce_shroom:'spring',signpost:'sign',flower_bed:'flowers',
  fence_h:'fence',fence_v:'fence',lantern:'lamp'
};
type Pose={position:T.Vector3;scale:T.Vector3;angle:number};
type Region={old:T.Group;art:T.Group;parts:Map<string,Pose[]>};
export class JadeWorld {
  readonly motion=new WorldMotion();
  private areas=new Map<T.Group,Region>();
  private boxes:Array<{prop:MapProp;old:T.Group;art:T.Group}>=[];
  private journal?:readonly string[];
  private broken:readonly string[]=[];
  private region(chunk:T.Group){
    let r=this.areas.get(chunk);
    if(!r){
      r={old:new T.Group(),art:new T.Group(),parts:new Map()};
      chunk.add(r.old,r.art);
      this.areas.set(chunk,r);
    }
    return r;
  }
  private place(region:Region,name:string,x:number,y:number,z:number,angle:number,w=1,h=w,d=w){
    this.motion.place(region.art,name,x,y,z,angle,w,h,d);
    const parts=region.parts.get(name)??[];
    parts.push({position:new T.Vector3(x,y,z),scale:new T.Vector3(w,h,d),angle});
    region.parts.set(name,parts);
  }
  route(p:MapProp,i:number,chunk:T.Group){
    if(!models.size||p.kind==='cobble_tower'||p.kind==='treasure_chest')return;
    const {x,z,baseY:y,kind,height,halfWidth:w,halfDepth:d}=p;
    let name=standard[kind],angle=p.rotationY??0,scale=1;
    if(kind==='tree')name=['oakA','oakB','oakC'][i%3];
    if(kind==='tree_pine')name='pine'+i%2;
    if(kind==='bush')name='bush'+i%3;
    const a=p.architecture,s=p.scenery;
    if(models.has('Site_'+kind))name='Site_'+kind;
    else if(a)name='Hall_'+a.theme.replaceAll('-','_')+'_'+a.form+'_'+a.floors+'_'+a.variation;
    else if(s)name='Biome_'+s.form.replaceAll('-','_')+'_'+s.palette[0].slice(1)+'_'+s.variant;
    else if(models.has('Prop_'+kind))name='Prop_'+kind;
    if(p.id==='house_3')name='teaHouse';
    if(kind==='rock'||kind==='boulder_large'||kind==='rock_spire')name='rock'+i%4;
    if(!name||!models.has(name))return;
    const interactive=kind==='barrel'||kind==='crate';
    const r=interactive?{old:new T.Group(),art:new T.Group(),parts:new Map<string,Pose[]>()}:this.region(chunk);
    if(interactive){
      chunk.add(r.old,r.art);this.boxes.push({prop:p,old:r.old,art:r.art});
      this.areas.set(r.art,r);
    }
    if(name.startsWith('Site_')||name.startsWith('Hall_')||name.startsWith('Prop_'))this.place(r,name,x,y,z,angle,w||1,height||1,d||1);
    else if(s)this.place(r,name,x,y,z,angle,s.size);
    else if(name==='crate'||name==='barrel')this.place(r,name,x,y,z,angle,w/(name==='crate'?.42:.34),height/.82,d/(name==='crate'?.42:.34));
    else if(name.startsWith('rock'))this.place(r,name,x,y,z,angle,w,height,d);
    else{
      if(name==='fence'){
        if(kind==='fence_v')angle=Math.PI/2;
        this.place(r,'wall',x,y,z,angle,.98,.29,.8);
      }
      if(kind==='tree'||kind==='plum_tree')scale=height/4.05;
      if(kind==='tree_pine')scale=height/4.72;
      if(kind==='bush')scale=Math.min(1.48,height/.61);
      if(kind==='flower_bed')scale=p.scale??1;
      if(kind==='lantern')scale=height/2.12;
      this.place(r,name,x,y,z,angle,scale);
    }
    return r.old;
  }
  finish(map:GameMap,chunk:(x:number,z:number)=>T.Group){
    if(!models.size)return;
    for(const tile of map.tiles){
      const {tx:x,tz:z,surface,height:y}=tile;
      if(surface!=='grass'&&surface!=='grass_flower')continue;
      const k=((x*73856093)^(z*19349663))>>>0;
      if(k%(x>491&&x<580&&z>198&&z<286?8:29)!==0&&surface!=='grass_flower')continue;
      const r=this.region(chunk(x+.5,z+.5));
      this.place(r,surface==='grass_flower'?'flowers':'grass',x+.5,y,z+.5,k%6,.37+(k%4)*.073);
    }
    for(const r of this.areas.values()){
      if(!this.boxes.some(b=>b.old===r.old))batchStaticProps(r.old,[...r.old.children]);
      for(const [name,poses] of r.parts){
        const source=models.get(name) as T.Mesh;
        const wind=/^(oak|blossom|pine|bush|grass|flowers|Prop_(bamboo|tea_bush|reeds|tree_snow_pine)|Biome_(grass|fern|reed|flower|bamboo|lantern_tree))/.test(name);
        const solid=new T.InstancedMesh(source.geometry,wind?this.motion.leaves:paint,poses.length);
        solid.castShadow=name!=='grass'&&name!=='flowers';
        solid.receiveShadow=true;
        const edge=solid.castShadow?new T.InstancedMesh(source.geometry,wind?this.motion.outline:ink,poses.length):null;
        const matrix=new T.Matrix4(),rotation=new T.Quaternion(),up=new T.Vector3(0,1,0);
        poses.forEach(({position,scale,angle},i)=>{
          matrix.compose(position,rotation.setFromAxisAngle(up,angle),scale);
          solid.setMatrixAt(i,matrix);
          edge?.setMatrixAt(i,matrix.scale(new T.Vector3(1.029,1.009,1.029)));
        });
        r.art.add(solid);
        if(edge)r.art.add(edge);
      }
      r.parts.clear();
    }
    changed(on=>{
      for(const r of this.areas.values()){r.old.visible=!on;r.art.visible=on;}
      this.open(this.journal??[],on,this.broken,true);
    });
  }
  open(ids:readonly string[],on:boolean,broken:readonly string[]=[],force=false){
    if(!force&&this.journal?.length===ids.length&&this.broken.length===broken.length&&
      this.journal.every((v,i)=>v===ids[i])&&this.broken.every((v,i)=>v===broken[i]))return;
    this.journal=ids.slice();this.broken=broken.slice();
    for(const b of this.boxes){
      const smashed=broken.includes(b.prop.id);
      b.art.visible=on&&!ids.includes(b.prop.id)&&!smashed;
      b.old.visible=!b.art.visible&&!smashed;
    }
  }
}
