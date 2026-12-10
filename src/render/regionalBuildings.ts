import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapProp } from '../sim/types';

type Palette = readonly [string,string,string,string,string];
const palettes:Record<string,Palette>={
  'training-meadow':['#d6af7a','#664d3b','#827048','#bd8e60','#edc177'],
  'havenbrook-town':['#ebd8ac','#792f31','#3e6761','#668e78','#e5a264'],
  'frostpeak-mountains':['#a2b9c8','#475e70','#4a6882','#f0f6f7','#fac58e'],
  'glacier-ridge':['#899fb4','#374a68','#577285','#d1edfb','#b4eafa'],
  'east-wilds':['#ba9664','#503b37','#556649','#87964f','#ebbb79'],
  'whispering-woods':['#9a8f78','#3e3844','#514c69','#817382','#d4b985'],
  'obsidian-cinderlands':['#9b685b','#49393d','#51414d','#965a49','#ed9d64'],
  'ignis-caldera':['#766271','#3d3448','#5c475a','#9c6d64','#f2aa69'],
  'aethermoor-ruins':['#a7a9b9','#5d6179','#748195','#b5bbc6','#e0c373'],
  'storm-sanctuary':['#929fb9','#444e75','#566a91','#90a8c6','#f4d290'],
  'brineglass-reach':['#bdc9a6','#536c61','#4a8581','#a2c5a8','#efd480'],
  'dusk-orrery':['#a68ba9','#4d395b','#535786','#8f83b8','#ecd18a'],
  'reed-ferry':['#cba975','#654738','#668984','#a0b48e','#f5c074'],
  'kingfisher-grove':['#b4aa76','#48523d','#497357','#8aa568','#d9ba74'],
  'cloudstep-tea':['#d0bf90','#695648','#728849','#a8ab66','#ead093'],
  'vermilion-kilns':['#c4866b','#73453d','#864d4c','#b4735d','#f0b36f'],
  'nine-bells':['#c2b99e','#514653','#3b5f63','#788c8e','#d8b774'],
  'xenon-expanse':['#756c98','#302943','#514f78','#9a7ac2','#8bf1cc'],
  'hot-dog-kingdom':['#c99a5b','#5a2e1f','#8e3b2a','#d8a531','#ffd23f'],
  'frankfurt-city':['#f0d49a','#7a2a22','#c8352e','#e6b931','#ffe066'],
};
const cache=new Map<string,THREE.BufferGeometry>();

export function regionalBuildingGeometry(prop:MapProp):THREE.BufferGeometry|undefined {
  const a=prop.architecture;
  if(!a)return;
  const w=prop.halfWidth,d=prop.halfDepth,h=prop.height;
  const key=[a.theme,a.form,a.floors,a.variation,prop.kind,w,d,h].join('/');
  let model=cache.get(key);
  if(!model){
    const [wall,frame,roof,trim,accent]=palettes[a.theme]??palettes['training-meadow'];
    const snow=a.theme==='frostpeak-mountains'||a.theme==='glacier-ridge';
    const alien=a.theme==='xenon-expanse';
    const parts:THREE.BufferGeometry[]=[];
    const add=(src:THREE.BufferGeometry,x:number,y:number,z:number,color:string,rotX=0,rotZ=0)=>{
      const geo=src.index?src.toNonIndexed():src;
      geo.deleteAttribute('uv');
      geo.rotateX(rotX).rotateZ(rotZ).translate(x,y,z);
      const rgb=new THREE.Color(color),values=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<values.length;i+=3)rgb.toArray(values,i);
      geo.setAttribute('color',new THREE.BufferAttribute(values,3));
      parts.push(geo);
    };
    const box=(x:number,y:number,z:number,sw:number,sh:number,sd:number,c:string,rx=0,rz=0)=>
      add(new THREE.BoxGeometry(sw,sh,sd),x,y,z,c,rx,rz);
    const round=(x:number,y:number,z:number,top:number,bottom:number,height:number,c:string,sides=8)=>
      add(new THREE.CylinderGeometry(top,bottom,height,sides),x,y,z,c);
    const ellipsoid=(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:string)=>
      add(new THREE.SphereGeometry(1,10,5).scale(sx,sy,sz),x,y,z,c);
    const window=(x:number,y:number,z:number,span:number)=>{
      box(x,y,z,span,.52,.10,frame);
      box(x,y,z+.056,span*.8,.38,.04,accent);
      box(x,y,z+.087,.045,.4,.04,frame);
      box(x,y+.12,z+.084,span*.81,.045,.04,trim);
    };
    box(0,.16,0,w*2,.32,d*2,frame);
    if(a.form==='gable'||a.form==='shed'){
      const top=a.form==='shed'?h*.74:h*(snow?.55:.65);
      box(0,top/2+.2,0,w*2,top-.15,d*2,wall);
      for(const x of [-w+.08,w-.08])box(x,top*.55,d+.035,.16,top*.87,.11,frame);
      const slope=a.form==='shed'?.15:snow?.57:.42;
      if(a.form==='gable'){
        for(const sign of [-1,1]){
          const span=(w+.27)/Math.cos(slope);
          box(sign*(w+.26)/2,top+.23+Math.sin(slope)*span*.46,0,span,.17,d*2+.36,roof,0,-sign*slope);
          box(sign*(w+.26)/2,top+.315+Math.sin(slope)*span*.46,0,span*.96,.075,d*2+.22,trim,0,-sign*slope);
          for(let i=0;i<4;i++)box(sign*(w+.22)/2,top+.363+Math.sin(slope)*span*.46,-d+.38+i*d*.50,span*.98,.05,.042,roof,0,-sign*slope);
        }
        // The timber-and-plaster gable closes the front beneath the peak.
        for(let i=0;i<4;i++)box(0,top+.066+i*.16,d-.025,Math.max(.35,w*(1.83-i*.43)),.17,.16,snow?wall:frame);
      }else{
        box(0,top+.24,0,w*2+.45,.22,d*2+.46,roof,slope);
        box(0,top+.365,0,w*2+.3,.077,d*2+.32,trim,slope);
        box(0,top+.21,d+.23,w*2+.48,.16,.13,frame);
      }
      window(w*.61,top*.64,d+.06,w*.53);
      if(a.variation%2===0)box(-w*.57,top+.55,-d*.5,.34,.96,.35,frame);
      if(snow)for(const sign of [-1,1]){
        box(sign*w*.77,.33,d-.03,w*.48,.31,.44,trim);
        for(let i=0;i<4;i++)box(sign*(w*.39+i*w*.16),top+.05,d+.17,.058,.17+i*.016,.066,'#b5d8ee');
      }
    }else if(a.form==='hut'){
      box(0,.94,0,w*2,1.42,d*2,wall);
      for(const x of [-w+.06,w-.06])box(x,.95,d+.035,.12,1.40,.12,frame);
      for(let i=0;i<4;i++){
        const ratio=1-i*.20;
        add(new THREE.CylinderGeometry(.72,.80,.25,8).scale(w*1.46*ratio,1,d*1.46*ratio),
          0,1.77+i*.24,0,i%2?trim:roof);
      }
      window(w*.57,1.12,d+.03,w*.43);
      if(a.variation>1)box(-w*.6,.06,d+.33,.63,.12,.58,trim);
    }else if(a.form==='pod'){
      box(0,.57,0,w*2,0.85,d*2,frame);
      for(const sign of [-1,1])box(sign*w*.81,.36,d*.8,.25,.7,.2,trim,0,sign*.24);
      ellipsoid(0,1.50,0,w*1.03,1.05,d*.99,roof);
      ellipsoid(0,1.95,.23,w*.90,.76,d*.82,wall);
      box(0,1.09,d+.045,w*1.48,.22,.12,accent);
      ellipsoid(w*.55,1.59,d*.78,w*.27,.33,.23,accent);
      round(-w*.53,2.53,-d*.39,.052,.08,.72,frame,5);
      ellipsoid(-w*.53,2.92,-d*.39,.15,.15,.15,accent);
    }else{
      const tower=a.form==='spire',castle=prop.kind.includes('castle');
      const storey=h/(a.floors+.40),taper=tower?.20:.15;
      for(let floor=0;floor<a.floors;floor++){
        const ratio=1-floor*taper,y=.30+floor*storey;
        const wr=w*ratio,dr=d*ratio;
        box(0,y+storey*.4,0,wr*2,storey*.80,dr*2,floor%2?trim:wall);
        box(0,y+storey*.78,0,wr*2+.32,.22,dr*2+.33,roof);
        box(0,y+storey*.89,0,wr*2+.15,.10,dr*2+.19,trim);
        for(const sign of [-1,1])window(sign*wr*.58,y+storey*.47,dr+.045,wr*.39);
      }
      if(castle)for(const sign of [-1,1]){
        round(sign*w*.86,h*.44,-d*.47,w*.17,w*.21,h*.8,frame,6);
        round(sign*w*.86,h*.86,-d*.47,w*.12,w*.24,h*.18,roof,6);
        box(sign*w*.86,h*.68,-d*.47+w*.19,.13,.54,.10,accent);
      }
      if(tower||alien){
        round(0,h*.93,0,.12,w*.44,.67,roof,6);
        ellipsoid(0,h+.18,0,.23,.31,.23,accent);
      }else{
        const ratio=1-(a.floors-1)*taper;
        box(0,h*.93,0,w*1.35*ratio,.18,d*1.35*ratio,roof);
        box(0,h*.98,0,w*.84*ratio,.17,d*.89*ratio,trim);
      }
    }
    // The entrance always faces local +Z, matching the collision and the interact marker.
    const entryH=Math.min(1.60,a.form==='pod'?1.08:h*.58);
    box(0,entryH/2+.22,d+.045,.91,entryH,.13,frame);
    box(0,entryH/2+.22,d+.122,.67,entryH*.94,.06,alien?roof:frame);
    for(const side of [-1,1]) box(side*.42,entryH/2+.23,d+.14,.082,entryH+.08,.08,accent);
    box(0,.09,d+.20,1.18,.18,.35,snow?trim:frame);
    if(!alien)box(.17,entryH*.62,d+.17,.058,.058,.05,accent);

    model=mergeGeometries(parts)!;
    for(const part of parts)part.dispose();
    cache.set(key,model);
  }
  return model.clone().rotateY(prop.rotationY??0).translate(prop.x,prop.baseY,prop.z);
}

