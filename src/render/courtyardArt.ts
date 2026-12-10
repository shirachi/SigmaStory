import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapProp } from '../sim/types';

export const COURTYARD_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const material = COURTYARD_MATERIAL;
const cache = new Map<string, THREE.BufferGeometry>();
const wood='#623d36', red='#a03f36', plaster='#ecdbad', stone='#8d8e80', jade='#345b59', edge='#233e42', gold='#d9aa63';
const supported = new Set(['house','town_inn','town_hall','town_tower','town_smithy','bamboo','tea_bush','kiln','bell_post','reeds','reed_boat','lantern','town_arch','plum_tree','lantern_span','stall','pottery_rack','river_lotus','town_well','xenon_home','xenon_castle','xenon_escape','alien_guard']);

export function courtyardPropGeometry(prop: MapProp): THREE.BufferGeometry | undefined {
  if (!supported.has(prop.kind)) return;
  const { kind, halfWidth: w, halfDepth: d, height: h } = prop;
  const key = [kind, w, d, Math.round(h * 4)].join('-');
  let geo = cache.get(key);
  if (!geo) {
    // Build via existing cache path
    const tempMesh = courtyardProp(prop);
    if (!tempMesh) return;
    geo = cache.get(key)!;
  }
  const placed = geo.clone();
  if (prop.rotationY) placed.rotateY(prop.rotationY);
  placed.translate(prop.x, prop.baseY, prop.z);
  return placed;
}

export function courtyardProp(prop:MapProp): THREE.Mesh | undefined {
  if (!supported.has(prop.kind)) return;
  const {kind,halfWidth:w,halfDepth:d,height:h} = prop;
  const key = [kind,w,d,Math.round(h*4)].join('-');
  let geo=cache.get(key);
  if (!geo) {
    const parts:THREE.BufferGeometry[]=[];
    function piece(g:THREE.BufferGeometry,x:number,y:number,z:number,color:string,rz=0) {
      const tris=g.index?g.toNonIndexed():g;
      tris.deleteAttribute('uv'); tris.rotateZ(rz); tris.translate(x,y,z);
      const rgb=new THREE.Color(color), colors=new Float32Array(tris.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i);
      tris.setAttribute('color',new THREE.BufferAttribute(colors,3)); parts.push(tris);
    }
    const box=(x:number,y:number,z:number,a:number,b:number,c:number,color:string,rz=0)=>
      piece(new THREE.BoxGeometry(a,b,c),x,y,z,color,rz);
    const round=(x:number,y:number,z:number,a:number,b:number,height:number,color:string,sides=8)=>
      piece(new THREE.CylinderGeometry(a,b,height,sides),x,y,z,color);
    function lamp(x:number,y:number,z:number,size:number) {
      box(x,y+size*.63,z,.035,size*.46,.035,wood);
      round(x,y,z,size*.38,size*.42,size*.71,'#c7483e');
      for(const dy of [-.38,0,.38]) round(x,y+dy*size,z,size*.4,size*.4,size*.055,gold);
      box(x,y-size*.57,z,size*.09,size*.32,size*.09,'#b83a32');
    }
    function roof(y:number,rx:number,rz:number,rise:number,tint:string) {
      // Hipped tile courses rise toward the ridge and turn upward at all four eaves.
      const ridge=Math.max(.18,rx-rz*.85);
      function at(side:number,u:number,t:number) {
        const xx=(1-t)*rx+t*ridge, zz=(1-t)*rz;
        const x=side===0?u*xx:side===1?xx:side===2?-u*xx:-xx;
        const z=side===0?zz:side===1?-u*zz:side===2?-zz:u*zz;
        const tip=(1-t)**3*Math.abs(u)**3*.28;
        return [x,y+rise*t**1.55+tip,z];
      }
      const courses = new Map<string, number[]>();
      for(let side=0;side<4;side++) for(let i=0;i<12;i++) for(let j=0;j<5;j++) {
        const u=i/6-1,t=j/5;
        const a=at(side,u,t),b=at(side,u+1/6,t),c=at(side,u+1/6,t+.2),e=at(side,u,t+.2);
        const color = j === 0 ? edge : (i+j)%4 === 0 ? '#64817a' : tint;
        let faces = courses.get(color);
        if (!faces) { faces = []; courses.set(color, faces); }
        faces.push(...a,...b,...c,...a,...c,...e);
      }
      for (const [color, positions] of courses) {
        const surface = new THREE.BufferGeometry();
        surface.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        surface.computeVertexNormals();
        piece(surface, 0, 0, 0, color);
      }
      box(0,y+rise+.055,0,ridge*2+.24,.12,.14,gold);
      for(const sign of [-1,1]) box(sign*(ridge+.11),y+rise+.17,0,.1,.32,.11,gold,-sign*.4);
    }
    if(kind==='alien_guard'){
      const y=5.45;
      box(0,y+.09,0,.74,.18,.56,'#45445b');
      for (const side of [-1,1]) {
        box(side*.18,y+.39,0,.22,.59,.28,'#37344e');
        box(side*.41,y+1.04,0,.18,.57,.26,'#5a5371');
      }
      box(0,y+1.01,0,.67,.62,.44,'#5f587b');
      round(0,y+1.57,0,.22,.30,.4,'#443757',6);
      box(0,y+1.58,.24,.42,.09,.08,'#99ecdf');
      box(.42,y+1.03,.25,.19,.18,.82,'#4b526f');
      box(.42,y+1.0,.67,.14,.08,.08,'#7ee9d7');
    } else if(kind==='xenon_escape'){
      for(const side of [-1,1]){
        box(side*1.34,.48,0,.15,.96,.18,'#4a6371');
        box(side*1.34,1.0,0,.26,.19,.27,'#7cedd3');
        box(side*1.34,.07,0,.38,.14,.36,'#2e334b');
      }
      for(const side of [-1,1])box(side*.17,.15,0,.38,.045,.13,'#a6f6df',side*.43);
    } else if (kind==='xenon_home'||kind==='xenon_castle') {
      const castle=kind==='xenon_castle', wall='#555273', metal='#332b4a', glow='#7de1cb';
      const tiers=castle?4:2;
      const story=h/(tiers+1);
      box(0,.22,0,w*2+.38,.44,d*2+.35,metal);
      for(let level=0;level<tiers;level++){
        const y=.43+level*story, squeeze=1-level*.16;
        box(0,y+story*.37,0,w*2*squeeze,story*.75,d*2*squeeze,wall);
        box(0,y+story*.77,0,w*2*squeeze+.34,.18,d*2*squeeze+.34,metal);
        for(const side of [-1,1]){
          box(side*w*squeeze*.63,y+story*.38,d*squeeze+.065,.18,story*.57,.11,glow);
          box(w*squeeze+.06,y+story*.42,side*d*squeeze*.51,.12,.32,.52,'#9c83ce');
        }
      }
      if(castle)for(const sx of [-1,1])for(const sz of [-1,1]){
        round(sx*w*.80,h*.43,sz*d*.76,.61,.84,h*.85,metal,6);
        round(sx*w*.80,h*.89,sz*d*.76,.12,.62,h*.19,'#7681ae',4);
        box(sx*w*.80,h*.76,sz*d*.76+.64,.16,.52,.09,glow);
      }
      round(0,h*.95,0,.08,castle?.85:.5,castle?1.45:.77,glow,5);
      box(0,.81,d+.10,1.13,1.62,.25,metal);
      for(const side of [-1,1])box(side*.6,.85,d+.27,.085,1.63,.10,glow);
      box(0,.095,d+.37,1.43,.19,.58,wall);
    } else if (kind==='bamboo'||kind==='reeds') {
      for(let i=0;i<5;i++) {
        const x=Math.sin(i*3)*.48,z=Math.cos(i*5)*.42,top=h*(.62+(i%3)*.18);
        box(x,top/2,z,.095,top,.095,'#709451');
        for(let j=1;j<5;j++) {
          box(x,j*top/5,z,.13,.045,.13,'#a7ad69');
          box(x+Math.sin(j+i)*.21,j*top/5+.15,z,.44,.085,.16,j%2?'#487445':'#70964d',Math.sin(j+i)*.55);
        }
      }
    } else if(kind==='lantern_span') {
      for (const sign of [-1,1]) {
        box(sign*2.6,1.55,0,.16,3.1,.16,wood);
        box(sign*2.6,.18,0,.37,.36,.37,stone);
        box(sign*1.32,2.87,0,2.7,.055,.055,wood,sign*.105);
      }
      for (const x of [-2,-1,0,1,2]) lamp(x,2.43+Math.abs(x)*.11,0,.45);
    } else if(kind==='plum_tree') {
      box(0,.87,0,.32,1.74,.32,wood,-.08);
      for(const sign of [-1,1]) box(sign*.37,1.76,0,.19,.92,.2,wood,-sign*.72);
      const blossoms=['#b76f74','#d99393','#eab0a4','#f6cab2'];
      for(let i=0;i<13;i++){
        const a=i*2.4, r=Math.sqrt(i/12);
        const x=Math.cos(a)*r*1.25,z=Math.sin(a)*r;
        round(x,2.9-r*.66,z,.41,.61,.48,blossoms[i%3],6);
        box(x+.04,3.12-r*.66,z,.55,.09,.34,blossoms[3]);
      }
    } else if(kind==='stall') {
      box(0,.63,0,w*2,.22,d*2,wood);
      for(const x of [-w,w]) for(const z of [-d,d]) box(x,.91,z,.09,1.82,.09,red);
      for(let i=0;i<7;i++){
        const x=(i-3)*(w*2+.35)/7;
        box(x,1.85,0,(w*2+.35)/7+.005,.14,d*2+.44,i%2?'#e9c38a':'#a65446');
        box(x,1.7,d+.19,(w*2+.35)/7,.22,.10,i%2?'#e9c38a':'#a65446');
      }
      for (let i=0;i<7;i++) round((i%4-1.5)*w*.43,.83,Math.floor(i/4)*.27-.13,.14,.17,.24,i%2?'#b4ac69':'#b15d41');
    } else if(kind==='tea_bush') {
      for(let i=-1;i<=1;i++) round(i*.48,.42,0,.42,.52,.62,i===0?'#78954c':'#597e45',6);
      box(0,.74,0,1.24,.1,.38,'#9ebc68');
    } else if(kind==='reed_boat') {
      box(0,.17,0,2.4,.32,.71,wood);for(const s of [-1,1]) box(s*1.18,.34,0,.5,.3,.7,wood,s*.48);
      for(const x of [-.88,-.25,.38,.88]) box(x,.36,0,.22,.08,.73,'#c29c66');
      box(0,.96,0,.08,1.5,.08,wood);box(.35,1.2,0,.67,.86,.04,'#ecd8a0');
    } else if(kind==='pottery_rack') {
      for(const x of [-1.1,1.1]) for(const z of [-.44,.44]) box(x,.69,z,.13,1.38,.13,wood);
      for(let row=0;row<2;row++) {
        const y=.24+row*.71;box(0,y,0,2.4,.12,1.05,'#9f7553');
        for(let i=0;i<5;i++) {
          const x=i*.42-.85,z=(i%2-.5)*.24,c=['#b77558','#5b8783','#bf9a6c'][(i+row)%3];
          round(x,y+.20,z,.2,.12,.31,c);round(x,y+.40,z,.11,.21,.12,c);
          round(x,y+.47,z,.13,.11,.06,'#ccae87');round(x,y+.503,z,.082,.08,.01,'#533f39');
        }
      }
    } else if(kind==='river_lotus') {
      for(let i=0;i<6;i++) {
        const x=Math.sin(i*5.2)*.68,z=Math.cos(i*3.6)*.5;
        round(x,.066+i*.003,z,.24,.24,.024,i%2?'#718b62':'#8f9f69',7);
        if(i%3===1) { round(x,.15,z,.09,.05,.11,'#deaba1',6);box(x,.216,z,.07,.035,.07,gold); }
      }
    } else if(kind==='town_well') {
      round(0,.31,0,.79,.86,.62,stone);round(0,.64,0,.82,.78,.12,'#aaa58b');
      round(0,.707,0,.6,.6,.024,'#405f60');
      for(const x of [-.65,.65]) box(x,1.12,0,.13,1.63,.15,red);
      box(0,1.67,0,1.47,.12,.13,wood);box(.14,1.16,.02,.03,.87,.03,gold);
      roof(1.89,.98,.82,.55,jade);
    } else if(kind==='kiln') {
      round(0,1.0,0,.9,1.45,2,'#ae7055');round(0,2.1,0,.42,.87,.54,'#854d41');
      for (let row=0;row<4;row++) for(let i=0;i<12;i++) {
        const a=(i+row*.5)*Math.PI/6, r=1.41-row*.12;
        const brick=new THREE.BoxGeometry(.57,.12,.12);brick.rotateY(a);
        piece(brick,Math.sin(a)*r,.21+row*.43,Math.cos(a)*r,i%3?'#a76a52':'#c58b64');
      }
      round(0,2.55,0,.36,.4,.55,'#594239');box(0,.5,1.28,1,.8,.11,edge);box(0,.31,1.35,.73,.29,.12,'#e68a48');
    } else if(kind==='bell_post'||kind==='town_arch') {
      const span=kind==='town_arch'?2:.75, high=kind==='town_arch'?3:2.2;
      for(const s of [-1,1]) {box(s*span,high/2,0,.2,high,.22,red);box(s*span,.16,0,.45,.32,.52,stone);}
      box(0,high,0,span*2+.45,.24,.32,wood);roof(high+.12,span+.42,.52,.48,jade);
      if(kind==='bell_post') {round(0,1.48,0,.24,.43,.86,'#917e52');round(0,1.08,0,.46,.47,.12,gold);}
      else {lamp(-1.26,2.29,0,.55);lamp(1.26,2.29,0,.55);}
    } else if(kind==='lantern') {
      box(0,.8,0,.11,1.6,.11,wood);box(.18,1.62,0,.49,.13,.14,wood);lamp(.33,1.17,0,.63);
    } else {
      const tiers=kind==='town_tower'?3:kind==='town_hall'||kind==='town_inn'?2:1;
      const wallH=h/(tiers+.55), roofColor=kind==='town_smithy'?'#6d5b55':kind==='town_inn'?'#547276':jade;
      box(0,.14,0,w*2+.17,.28,d*2+.17,stone);
      for(let tier=0;tier<tiers;tier++) {
        const y=.26+tier*(wallH+.13), k=1-tier*.19, ww=w*k,dd=d*k;
        box(0,y+wallH/2,0,2*ww,wallH,dd*2,plaster);
        for(const x of [-ww,-ww*.48,ww*.48,ww]) box(x,y+wallH/2,dd,.12,wallH,.16,red);
        for(const z of [-dd,0,dd]) box(ww,y+wallH/2,z,.14,wallH,.14,wood);
        box(0,y+.19,dd,ww*2,.17,.15,wood);
        for(const side of [-1,1]) {
          const wx=side*ww*.73,wy=y+wallH*.57;
          box(wx,wy,dd+.05,ww*.37,wallH*.45,.09,'#e4b56f');
          for(let i=-1;i<=1;i++) box(wx+i*ww*.13,wy,dd+.12,.044,wallH*.47,.045,wood);
          box(wx,wy,dd+.12,ww*.40,.055,.045,wood);
        }
        box(0,y+wallH-.08,dd,ww*2+.28,.2,.26,red);
        roof(y+wallH,ww+.45,dd+.42,wallH*.52,roofColor);
      }
      const doorH=Math.min(1.5,wallH*.85);
      box(0,.27+doorH/2,d+.065,.82,doorH,.18,'#62382d');
      box(0,.27+doorH*.48,d+.17,.035,doorH*.94,.035,gold);
      for(const side of [-1,1]) {box(side*.13,.27+doorH*.48,d+.18,.075,.075,.04,gold);lamp(side*w*.48,wallH*.7,d+.26,.47);}
      box(0,.09,d+.33,1.26,.18,.6,'#b2ad95');
      if(kind==='town_smithy'){round(-w*.68,h*.62,-d*.55,.27,.38,h*.92,'#756359',4);box(w*.7,.48,d+.3,.7,.34,.39,edge);}
    }
    geo=mergeGeometries(parts)!;cache.set(key,geo);
  }
  const mesh=new THREE.Mesh(geo,material);
  mesh.position.set(prop.x,prop.baseY,prop.z);mesh.rotation.y=prop.rotationY??0;
  mesh.castShadow=mesh.receiveShadow=true;return mesh;
}
