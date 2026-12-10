import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapProp } from '../sim/types';

const models = new Map<string,THREE.BufferGeometry>();

export function regionalScenery(prop:MapProp): THREE.BufferGeometry | undefined {
  const spec = prop.scenery;
  if (!spec) return;
  const {form,palette,variant,size}=spec;
  const key=[form,variant,...palette].join('/');
  let model=models.get(key);
  if (!model) {
    const [shadow,base,light,accent]=palette;
    const parts:THREE.BufferGeometry[]=[];
    const piece = (source:THREE.BufferGeometry,x:number,y:number,z:number,color:string,tilt=0)=>{
      const geo=source.index ? source.toNonIndexed() : source;
      geo.deleteAttribute('uv');
      geo.rotateZ(tilt).translate(x,y,z);
      const rgb=new THREE.Color(color);
      const colors=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i);
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
      parts.push(geo);
    };
    const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,t=0)=>
      piece(new THREE.BoxGeometry(w,h,d),x,y,z,c,t);
    const cone=(x:number,y:number,z:number,w:number,h:number,c:string,t=0)=>
      piece(new THREE.ConeGeometry(w,h,5),x,y,z,c,t);
    const ring=(x:number,y:number,z:number,w:number,h:number,c:string)=>
      piece(new THREE.CylinderGeometry(w,w*.85,h,8),x,y,z,c);
    const lump=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>
      piece(new THREE.IcosahedronGeometry(1,0).scale(w,h,d),x,y,z,c);
    const spin=variant-1.5;

    switch(form) {
      case 'fan-tree': case 'willow': case 'drift-tree': case 'lantern-tree': case 'bonsai': {
        const bonsai=form==='bonsai', willow=form==='willow', drift=form==='drift-tree';
        const trunk= bonsai ? .75 : 1.48+variant*.15;
        box(0,trunk*.5,0,.24,trunk,.26,shadow,-.12);
        if(bonsai) ring(0,.18,0,.54,.36,base);
        for(let i=0;i<5;i++) {
          const x=(i-2)*.30;
          const y=trunk+.19+(2-Math.abs(i-2))*(drift?.32:.12);
          box(x*.61,trunk*.81,0,.11,.62,.10,shadow,-x);
          lump(x,y,Math.sin(i)*.22,drift?.48:.63,drift?.80:.37,.56,i%2?base:light);
          if(willow) for(let strand=0;strand<3;strand++) box(x+(strand-1)*.20,y-.39,Math.sin(i)*.3,.065,.63+strand*.11,.075,base);
          if(form==='lantern-tree') box(x,y-.32,Math.sin(i)*.34,.15,.20,.16,accent);
        }
        break;
      }
      case 'mushrooms':
        for(let i=0;i<5;i++){
          const x=(i%3-1)*.48,z=Math.floor(i/3)*.55-.22,h=.36+(i+variant)%3*.2;
          box(x,h/2,z,.11,h,.12,light,-.12);
          lump(x,h,z,.32,.17,.30,i%2?base:accent);
          box(x+.08,h+.15,z,.10,.035,.09,light);
        }
        break;
      case 'coral': case 'grass': case 'flowers':
        for(let i=0;i<9;i++){
          const x=Math.sin(i*5)*.59,z=Math.cos(i*3)*.52,h=.28+(i+variant)%4*.14;
          box(x,h/2,z,.054,h,.064,base,Math.sin(i)*.40);
          if(form==='flowers'){ring(x,h,z,.12,.06,accent);box(x,h+.043,z,.05,.05,.05,light);}
          else if(form==='coral'){box(x,h*.71,z,.30,.07,.07,light,Math.cos(i)*.6);lump(x,h,z,.11,.14,.1,accent);}
        }
        break;
      case 'spire': case 'geode': case 'lichen': case 'cairn': case 'crystal': {
        const crystal=form==='geode'||form==='crystal';
        lump(0,.24,0,.67,.43,.54,shadow);
        for(let i=0;i<4;i++){
          const x=(i-1.5)*.31;
          if(crystal || form==='spire') cone(x,.5+(i%2)*.23,.1*Math.sin(i),.24,.8+(i+variant)%3*.22,crystal?i%2?accent:light:base,x*.62);
          else lump(x,.38+i*.12,.09*i,.30-i*.036,.22,.25,form==='lichen'&&i%2===0?accent:base);
        }
        break;
      }
      case 'arch':
        for(const side of [-1,1]) for(let i=0;i<3;i++) box(side*(.74-i*.11),.24+i*.40,0,.42,.40,.58,i%2?base:shadow);
        box(0,1.35,0,1.19,.38,.49,base,spin*.06);
        box(.18,1.57,.04,.71,.12,.34,light);
        break;
      case 'shell':
        for(let i=0;i<7;i++){
          const t=i*Math.PI/7;
          lump(Math.cos(t)*.51,.13+Math.sin(t)*.52,0,.16,.28,.25,i%2?accent:light);
        }
        ring(0,.10,0,.47,.17,base);
        break;
      case 'racks': case 'urns':
        if(form==='racks'){
          box(-.66,.64,0,.11,1.28,.11,shadow);
          box(.66,.64,0,.11,1.28,.11,shadow);
          box(0,.32,0,1.52,.12,.64,light);
          box(0,1.08,0,1.57,.15,.71,base);
        }
        for(let i=0;i<3;i++){
          const x=(i-1)*.41,y=form==='racks'?.39:0;
          ring(x,y+.14,0,.19,.28,i%2?accent:base);
          ring(x,y+.31,0,.12,.13,light);
          ring(x,y+.39,0,.14,.06,base);
        }
        break;
      case 'vents':
        for(let i=0;i<4;i++){
          const x=(i%2-.5)*.58,z=(Math.floor(i/2)-.5)*.56;
          ring(x,.15,z,.21,.30,shadow);ring(x,.33,z,.19,.08,light);ring(x,.373,z,.13,.012,accent);
        }
        break;
      case 'telescope': case 'sun-dial': case 'satellite':
        ring(0,.12,0,.52,.24,shadow);
        box(0,.59,0,.24,.95,.24,base,spin*.10);
        if(form==='sun-dial'){
          ring(0,.94,0,.54,.14,light);
          cone(0,1.13,0,.18,.43,accent,-.32);
        }else {
          const t=.59+variant*.15;
          box(0,1.19,0,1.13,.39,.42,light,t);
          box(.45,1.51,0,.26,.46,.48,accent,t);
          if(form==='satellite') for(const sign of [-1,1])box(0,1.28,sign*.66,.53,.11,.62,base,t);
        }
        break;
      default: {
        const tiers=form==='terrace'?3:4;
        for(let i=0;i<tiers;i++){
          const w=1.29-i*.22,h=form==='terrace'?.19:.34;
          box(i*.042,h*(i+.5),0,w,h,w*.67,i%2?base:shadow);
          box(i*.042,h*(i+.56),w*.341,w*.39,.083,.033,i%2?light:accent);
        }
        if(form==='obelisk')cone(.13,1.68,0,.32,.63,light);
        if(form==='totem')box(.13,1.51,0,.40,.31,.39,accent,spin*.15);
      }
    }
    model=mergeGeometries(parts)!;
    for (const geo of parts) geo.dispose();
    models.set(key,model);
  }
  return model.clone().scale(size,size,size).rotateY(prop.rotationY??0).translate(prop.x,prop.baseY,prop.z);
}

