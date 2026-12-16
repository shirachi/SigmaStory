import * as T from 'three';
import {changed} from './jade';
import type {SurfaceType} from '../sim/types';
import type {TileTextureSet} from '../assets/tileTextures';
import type {createTerrainAtlas} from './terrainAtlas';

function tile(kind:SurfaceType,seed:number){
  const c=document.createElement('canvas');
  c.width=c.height=40;
  const ctx=c.getContext('2d')!;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const dab=(x:number,y:number,w:number,h:number,hex:string)=>{
    ctx.fillStyle='#'+hex;
    ctx.fillRect(Math.floor(x),Math.floor(y),w,h);
  };
  if(kind==='grass'||kind==='grass_flower'){
    dab(0,0,40,40,'6dba55');
    for(let i=0;i<86;i++){
      const x=random()*40,y=random()*40;
      const color=['84c851','6eb956','56a455','90cc60'][i%4];
      dab(x,y,i%5+2,i%3+1,color);
      if(i%6===0){
        dab(x,y,4,1,'549d48');dab(x+1,y-2,1,2,'96d954');dab(x+3,y-1,1,1,'b9de5e');
      }
    }
  }else if(kind==='dirt'){
    dab(0,0,40,40,'cc925c');
    for(let i=0;i<68;i++){
      const x=random()*40,y=random()*40;
      dab(x,y,i%3+1,2,i%2?'ba794f':'dca868');
      if(i%6===0)dab(x,y,2,1,'f5c581');
    }
  }else{
    dab(0,0,40,40,'68626c');
    for(let j=0;j<4;j++)for(let i=-1;i<3;i++){
      const x=i*20+(j%2)*10,y=j*10;
      const color=['a1a0a1','acaba6','c3b89e','b3aaab','8f969a'][Math.floor(random()*5)];
      dab(x+1,y,17,9,'7a7174');dab(x,y+1,19,7,'817978');
      dab(x+1,y,16,8,color);dab(x,y+1,18,6,color);
      dab(x+1,y,15,1,'ddd0b9');dab(x,y+1,1,5,'cabda6');
      dab(x+2+random()*9,y+2,4,1,'c0b6a9');dab(x+2+random()*11,y+6,2,1,'978e8a');
      if(kind==='cobble_mosaic'&&j%2===1&&i===0){
        dab(x+8,y+2,3,5,'796757');dab(x+7,y+3,5,3,'796757');
        dab(x+8,y+3,3,3,'dfad62');dab(x+9,y+3,1,1,'fff5bb');
      }
    }
  }
  return c;
}
export function meadowTiles(surfaces:TileTextureSet['surfaces']){
  const overlays=new Map<T.Texture,{key:SurfaceType;source:T.Texture}>();
  for(const key of ['grass','grass_flower','dirt','cobble','cobble_mosaic'] as const){
    for(const source of surfaces[key])overlays.set(source,{key,source:source.clone()});
  }
  return {
    extra:[...overlays.values()].map(o=>o.source),
    choose:(source:T.Texture,_x:number,_z:number)=>overlays.get(source)?.source??source,
    bind(atlas:ReturnType<typeof createTerrainAtlas>){
      const texture=atlas.material.map!;
      const canvas=texture.image as HTMLCanvasElement,ctx=canvas.getContext('2d')!;
      let i=0;
      for(const [original,{key,source}] of overlays){
        const [u,v]=atlas.regions.get(source)!,x=Math.floor(u*canvas.width),y=Math.round((1-v)*canvas.height-39.5);
        const art=tile(key,++i*987);
        changed(on=>{ctx.drawImage(on?art:original.image,x,y,40,40);texture.needsUpdate=true;});
      }
    }
  };
}
