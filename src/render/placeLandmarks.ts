import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapProp, PropKind } from '../sim/types';

const SUPPORTED = new Set<PropKind>(['ice_shrine', 'cobble_tower', 'watchtower', 'outpost_tent', 'espresso_keep', 'sand_keep', 'marsh_cottage', 'crane_pagoda']);
const cache = new Map<string, THREE.BufferGeometry>();

type Parts = THREE.BufferGeometry[];

function painter(parts: Parts) {
  const add = (src: THREE.BufferGeometry, x: number, y: number, z: number, color: string, rotX = 0, rotZ = 0, rotY = 0) => {
    const geo = src.index ? src.toNonIndexed() : src;
    geo.deleteAttribute('uv');
    geo.rotateX(rotX).rotateZ(rotZ).rotateY(rotY).translate(x, y, z);
    const rgb = new THREE.Color(color), values = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    geo.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(geo);
  };
  return {
    add,
    box: (x: number, y: number, z: number, w: number, h: number, d: number, c: string, rotX = 0, rotZ = 0, rotY = 0) =>
      add(new THREE.BoxGeometry(w, h, d), x, y, z, c, rotX, rotZ, rotY),
    round: (x: number, y: number, z: number, top: number, bottom: number, h: number, c: string, sides = 8) =>
      add(new THREE.CylinderGeometry(top, bottom, h, sides), x, y, z, c),
    cone: (x: number, y: number, z: number, r: number, h: number, c: string, sides = 6, flip = false, rotY = 0) =>
      add(new THREE.ConeGeometry(r, h, sides), x, y, z, c, flip ? Math.PI : 0, 0, rotY),
    gable: (x: number, y: number, z: number, halfW: number, rise: number, length: number, c: string, rotY = 0) =>
      add(gableGeometry(halfW, rise, length), x, y, z, c, 0, 0, rotY),
  };
}

function gableGeometry(halfW: number, rise: number, length: number): THREE.BufferGeometry {
  const f = length / 2;
  const v = (x: number, y: number, z: number) => [x, y, z];
  const A = v(-halfW, 0, f), B = v(halfW, 0, f), C = v(0, rise, f);
  const D = v(-halfW, 0, -f), E = v(halfW, 0, -f), F = v(0, rise, -f);
  const tris = [A, B, C, E, D, F, B, E, F, B, F, C, D, A, C, D, C, F, A, D, E, A, E, B];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geo.computeVertexNormals();
  return geo;
}

function iceShrine(p: ReturnType<typeof painter>, w: number, d: number, h: number): void {
  const { box, round, cone, gable } = p;
  const stone = '#93abbd', ice = '#d3e9f4', pale = '#eef8fc', trim = '#a8cde2', deep = '#3e6a8a', glow = '#9be7ff';
  box(0, 0.25, 0, w * 2 + 0.6, 0.5, d * 2 + 0.6, stone);
  box(0, 0.12, d + 0.85, 3.4, 0.24, 1.1, stone);
  box(0, 0.36, d + 0.5, 3.0, 0.22, 0.7, trim);
  const wallH = h * 0.56;
  box(0, 0.5 + wallH / 2, -0.2, w * 2 - 0.9, wallH, d * 2 - 1.1, ice);
  for (const x of [-(w - 0.65), -w * 0.34, w * 0.34, w - 0.65]) {
    round(x, 0.5 + wallH / 2, d - 0.42, 0.27, 0.32, wallH, pale, 8);
    box(x, 0.58, d - 0.42, 0.78, 0.16, 0.78, trim);
    box(x, 0.5 + wallH - 0.08, d - 0.42, 0.76, 0.18, 0.76, trim);
  }
  box(0, 0.5 + wallH + 0.2, d - 0.42, w * 2 - 0.1, 0.4, 0.86, trim);
  box(0, 0.5 + wallH * 0.42, d - 0.7, 1.5, wallH * 0.84, 0.12, deep);
  box(0, 0.5 + wallH * 0.86, d - 0.66, 1.8, 0.16, 0.16, pale);
  for (const x of [-0.82, 0.82]) box(x, 0.5 + wallH * 0.43, d - 0.66, 0.14, wallH * 0.86, 0.16, pale);
  for (const side of [-1, 1]) for (const z of [-d * 0.45, d * 0.15]) {
    box(side * (w - 0.44), 0.5 + wallH * 0.58, z, 0.1, 0.9, 0.7, glow);
    box(side * (w - 0.42), 0.5 + wallH * 0.58, z, 0.1, 1.05, 0.12, pale);
  }
  const top = 0.5 + wallH + 0.4, rise = h - top - 0.2;
  box(0, top - 0.06, 0, w * 2 + 0.5, 0.16, d * 2 + 0.5, trim);
  gable(0, top, 0, w + 0.35, rise, d * 2 + 0.6, pale);
  gable(0, top + 0.05, d + 0.32, w - 0.2, rise - 0.5, 0.08, ice);
  box(0, top + rise * 0.38, d + 0.38, 0.62, 0.62, 0.06, glow);
  box(0, top + rise + 0.04, 0, 0.3, 0.16, d * 2 + 0.7, trim);
  const peak = top + rise;
  cone(0, peak + 0.9, d * 0.55, 0.42, 1.7, glow, 5);
  cone(0, peak + 0.25, d * 0.55, 0.62, 0.6, trim, 5);
  for (let i = 0; i < 7; i++) cone(-w + 0.7 + i * (w * 2 - 1.4) / 6, 0.5 + wallH - 0.1 - (i % 3) * 0.05, d - 0.02, 0.11, 0.42 + (i % 3) * 0.12, pale, 4, true);
}

function cobbleTower(p: ReturnType<typeof painter>, w: number, h: number): void {
  const { box, round, cone } = p;
  const stones = ['#80776e', '#8b8278', '#776e66'], band = '#5a524b', dark = '#24201f', roof = '#7a3b2e', lit = '#ffcf6b';
  round(0, 0.3, 0, w + 0.45, w + 0.6, 0.6, band, 10);
  const shaftTop = h - 5.2;
  const segments = Math.round((shaftTop - 0.6) / 2.4);
  const segH = (shaftTop - 0.6) / segments;
  for (let i = 0; i < segments; i++) {
    const r0 = w - (i / segments) * 0.45, r1 = w - ((i + 1) / segments) * 0.45;
    round(0, 0.6 + segH * (i + 0.5), 0, r1, r0, segH, stones[i % 3], 10);
    if (i % 3 === 2) round(0, 0.6 + segH * (i + 1), 0, r1 + 0.16, r1 + 0.16, 0.24, band, 10);
    const a = (i % 4) * (Math.PI / 2) + (i % 2) * Math.PI / 4;
    const rr = (r0 + r1) / 2 - 0.02;
    box(Math.sin(a) * rr, 0.6 + segH * (i + 0.5), Math.cos(a) * rr, 0.34, 0.8, 0.12, i % 5 === 3 ? lit : dark, 0, 0, a);
    for (let k = 0; k < 5; k++) {
      const b = a + 0.9 + k * 1.13 + (i % 3) * 0.4;
      const y = 0.6 + segH * (i + 0.2 + ((k * 37) % 7) / 10);
      box(Math.sin(b) * (rr + 0.04), y, Math.cos(b) * (rr + 0.04), 0.58, 0.3, 0.1, stones[(i + k + 1) % 3], 0, 0, b);
    }
  }
  box(0, 1.35, w - 0.02, 1.2, 1.9, 0.2, dark);
  box(0, 2.42, w + 0.04, 1.6, 0.26, 0.26, band);
  for (const x of [-0.72, 0.72]) box(x, 1.35, w + 0.02, 0.22, 2.0, 0.24, band);
  const topR = w - 0.45;
  round(0, shaftTop + 0.3, 0, topR + 0.45, topR + 0.2, 0.6, band, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    box(Math.sin(a) * (topR + 0.3), shaftTop + 0.95, Math.cos(a) * (topR + 0.3), 0.5, 0.7, 0.4, stones[i % 3], 0, 0, a);
  }
  round(0, shaftTop + 1.0, 0, topR, topR, 0.8, stones[1], 10);
  box(0, shaftTop + 1.2, topR - 0.02, 0.5, 0.6, 0.1, lit);
  cone(0, shaftTop + 3.4, 0, topR + 0.55, 3.6, roof, 10);
  round(0, h - 0.5, 0, 0.05, 0.05, 1.2, dark, 4);
  box(0.36, h - 0.25, 0, 0.62, 0.34, 0.04, '#c8433a');
}

function watchtower(p: ReturnType<typeof painter>, w: number, h: number): void {
  const { box, cone } = p;
  const timber = '#6e4d34', dark = '#4a3322', plank = '#9a7650', roof = '#33566b', lamp = '#ffe39a', salt = '#d9e8e1';
  const deck = h * 0.74, leg = w - 0.3;
  box(0, 0.1, 0, w * 2 + 0.4, 0.2, w * 2 + 0.4, salt);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(sx * leg, deck / 2, sz * leg, 0.34, deck, 0.34, timber, sz * 0.05, -sx * 0.05);
  }
  for (const y of [deck * 0.3, deck * 0.66]) {
    for (const sz of [-1, 1]) box(0, y, sz * leg, leg * 2, 0.16, 0.16, dark);
    for (const sx of [-1, 1]) box(sx * leg, y, 0, 0.16, 0.16, leg * 2, dark);
  }
  for (const sz of [-1, 1]) box(0, deck * 0.48, sz * leg, leg * 2.6, 0.14, 0.12, dark, 0, 0.6);
  for (const sx of [-1, 1]) box(sx * leg, deck * 0.48, 0, 0.12, 0.14, leg * 2.6, dark, 0.6);
  for (const x of [-0.32, 0.32]) box(x, deck / 2, leg + 0.32, 0.1, deck, 0.1, timber);
  for (let y = 0.5; y < deck; y += 0.55) box(0, y, leg + 0.32, 0.64, 0.07, 0.08, plank);
  box(0, deck, 0, w * 2 + 0.5, 0.26, w * 2 + 0.5, plank);
  for (const s of [-1, 1]) {
    box(0, deck + 0.55, s * (w + 0.2), w * 2 + 0.5, 0.1, 0.1, timber);
    box(s * (w + 0.2), deck + 0.55, 0, 0.1, 0.1, w * 2 + 0.5, timber);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (w + 0.2), deck + 1.2, sz * (w + 0.2), 0.16, 2.4, 0.16, timber);
  box(0, deck + 0.75, 0, 0.5, 0.5, 0.5, lamp);
  box(0, deck + 0.42, 0, 0.7, 0.14, 0.7, dark);
  cone(0, deck + 2.95, 0, w * 1.75, 1.6, roof, 4, false, Math.PI / 4);
  box(0, h - 0.1, 0, 0.12, 0.6, 0.12, dark);
}

function tent(p: ReturnType<typeof painter>, w: number, d: number, h: number): void {
  const { box, gable } = p;
  const canvas = '#d9c9a3', stripe = '#33566b', pole = '#5a3f2a';
  gable(0, 0, 0, d, h, w * 2, canvas, Math.PI / 2);
  gable(0, 0, 0, d + 0.06, h * 0.16, w * 2 + 0.04, stripe, Math.PI / 2);
  box(w + 0.03, h * 0.3, 0, 0.04, h * 0.6, d * 0.6, '#3b3226');
  for (const x of [-w - 0.05, w + 0.05]) box(x, h / 2 + 0.1, 0, 0.1, h + 0.2, 0.1, pole);
}

function travellerFacade(p: ReturnType<typeof painter>, kind: PropKind, w: number, d: number, h: number) {
  const {box,round,cone,gable} = p;
  if (kind === 'crane_pagoda') {
    box(0,.22,0,2*w,.44,2*d,'#81877a');
    for (let i=0;i<3;i++) {
      const r=w*(1-i*.21), base=.42+i*h*.27, rise=h*(i ? .11 : .15);
      box(0,base+rise*.5,0,r*1.36,rise,r*1.36,'#dfbf85');
      for (const dx of [-1,1]) for(const dz of [-1,1]) {
        box(dx*r*.68,base+rise*.5,dz*r*.68,.19,rise,.19,'#ac493d');
        box(dx*r*.86,base+rise+.29,dz*r*.86,.5,.12,.5,'#477575',0,dx*.36);
      }
      for(const side of [-1,1]){
        box(0,base+.22,side*r*.8,r*1.63,.075,.075,'#91493d');
        for(const j of [-2,-1,0,1,2])box(j*r*.30,base+.12,side*r*.8,.06,.24,.06,'#9c5a45');
      }
      cone(0,base+rise+.46,0,r*1.55,1.0,'#376863',4,false,Math.PI/4);
      box(0,base+rise+.04,0,r*2.13,.13,r*2.13,'#c99152');
    }
    round(0,h*.86,0,.07,.15,h*.23,'#dca857');
    for(const x of [-1.25,1.25]) round(x,1.48,d*.69,.24,.22,.46,'#e9b54e');
    box(0,.8,d*.69,1.05,1.35,.11,'#422e29');
    return;
  }
  if (kind === 'marsh_cottage') {
    for (const x of [-w*.8,w*.8]) for (const z of [-d*.78,d*.84]) round(x,.48,z,.15,.21,.96,'#433e2f');
    box(0,.79,0,w*2,.18,d*2,'#67503a');
    for (let j=0;j<6;j++) box(0,.99+j*.22,-.16,w*1.85,.25,d*1.65,j%2?'#8b7651':'#786841');
    gable(0,2.22,-.05,w*1.08,h-2.1,d*2.1,'#666f38');
    for(let i=0;i<13;i++) {
      const z=-d+i*(2*d/12);
      for(const s of [-1,1]) box(s*w*.56,2.93,z,.14,Math.hypot(w,h-2.1),.13,i%3?'#8a9151':'#b29d58',0,s*.99);
    }
    for(let row=0;row<3;row++)for(let col=0;col<9;col++)for(const s of [-1,1]){
      const u=.24+row*.29+(col%2)*.035;
      box(s*u*w*1.08,2.22+(1-u)*(h-2.1)+.055,(col-4)*d*.22,.07,.48,.11,
        ['#a19c5a','#81854b','#b0a46c'][(row+col)%3],0,s*Math.atan2(w*1.08,h-2.1));
    }
    const potX=-w*.63;
    round(potX,.64,d*.91,.38,.25,.52,'#997855');
    for(let i=0;i<6;i++)box(potX+.20*Math.sin(i),1.03,d*.91+.18*Math.cos(i),.055,.68,.055,'#829259',.13*Math.sin(i),.2*Math.cos(i));
    box(0,1.51,d*.77,.94,1.38,.14,'#382d26');
    for(let i=0;i<3;i++) box(0,.17+i*.22,d+ .56-i*.25,1.25,.2,.48,'#907f57');
    return;
  }
  const sand=kind==='sand_keep', wall=sand?'#d6b279':'#575464', shade=sand?'#bc915d':'#37333e';
  const trim=sand?'#efd39b':'#827c81', accent=sand?'#69b5ab':'#ed874d';
  box(0,h*.28,0,2*w,h*.56,2*d,wall);
  for(let row=0;row<5;row++) for(let i=0;i<7;i++) {
    const x=(i-3)*w*.24+(row%2)*w*.08;
    if(Math.abs(x)<.75 && row<4) continue;
    box(x,.28+row*h*.1,d+.025,w*.22,.32,.06,(row+i)%3?wall:trim);
  }
  for(const x of [-w*.89,w*.89]) for(const z of [-d*.86,d*.86]){
    round(x,h*.38,z,.71,.91,h*.76,shade,10);
    round(x,h*.77,z,.84,.84,.22,trim,10);
    if(sand) cone(x,h*.9,z,.89,h*.27,wall,10);
    else for(let i=0;i<6;i++)box(x+.66*Math.cos(i*Math.PI/3),h*.84,z+.66*Math.sin(i*Math.PI/3),.31,.48,.31,trim);
    box(x,h*.53,z+.73,.16,.53,.1,accent);
  }
  for(let i=-3;i<=3;i++) box(i*w*.24,h*.60,d-.12,.45,.44,.47,trim);
  box(0,1.05,d+.065,1.36,2.1,.16,shade);
  for(const x of [-.78,.78])box(x,1.05,d+.13,.18,2.1,.19,trim);
  box(0,2.17,d+.13,1.66,.24,.2,accent);
  round(-w*.13,h*.68,-d*.30,w*.37,w*.46,h*.34,sand?wall:shade,8);
  cone(-w*.13,h*.91,-d*.30,w*.49,h*.25,sand?trim:'#543f47',8);
  for(let i=0;i<4;i++){
    const z=d*(.58-i*.39);
    box(w+.025,h*.34,z,.07,.73,.25,shade);
    box(w+.069,h*.36,z,.035,.36,.085,accent);
  }
  if(!sand){
    round(w*.89,h*.93,d*.86,.46,.30,.38,'#ad6b43',10);
    cone(w*.89,h*1.01,d*.86,.24,.5,'#ffae52');
    for(let i=0;i<4;i++)box(-w*.65+i*.44,h*.38,d+.095,.24,.09,.08,'#ba704e');
  }
  if(sand){round(0,h*.76,0,.055,.075,h*.44,'#664b3b');box(.38,h*.94,0,.76,.33,.07,'#4d9c89');}
}

export function placeLandmarkGeometry(prop: MapProp): THREE.BufferGeometry | undefined {
  if (!SUPPORTED.has(prop.kind)) return undefined;
  const { kind, halfWidth: w, halfDepth: d, height: h } = prop;
  const key = [prop.id.startsWith('road-')?prop.id:kind, w, d, h].join('/');
  let model = cache.get(key);
  if (!model) {
    const parts: Parts = [];
    const p = painter(parts);
    if(prop.id==='road-hollow'){
      for(let i=0;i<6;i++)p.round(0,.38+i*.7,-.28,2.35-i*.31,2.64-i*.31,.82,['#37303f','#483e50','#504758'][i%3],9);
      p.box(0,1.05,d+.06,2.06,2.1,.35,'#060611');
      for(const side of [-1,1]){
        for(let i=0;i<4;i++)p.box(side*(1.22-i*.065),.3+i*.56,d+.12,.64,.58,.81,i%2?'#645b65':'#81767b',0,side*.12);
        for(let i=0;i<4;i++)p.cone(side*(.18+i*.21),2.03,d+.23,.13,.27+.24*(i%2),'#9e8c90',5,true);
        p.cone(side*1.83,.85,.94,.72,2.8,'#4c404f');
      }
      p.box(0,2.36,d+.11,2.5,.42,.8,'#5f565d');
      p.round(0,2.23,d+.58,.16,.26,.32,'#e4a553');
    }else if(prop.id==='road-pottery'){
      p.round(0,1,0,w,w+.05,2,'#bf6442',10);
      p.round(0,2.4,0,.45,w+.18,.91,'#904335',10);
      p.round(0,3.24,0,.4,.5,.9,'#702f2b');
      p.round(0,3.72,0,.53,.53,.21,'#eba056');
      p.box(0,.84,d,1.12,1.68,.12,'#361e29');
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=side*(.9+.22*(i%2)),z=d+.21*i;
        p.round(x,.3,z,.18,.24,.53,i===1?'#60b6ad':'#e3a562');
        p.round(x,.6,z,.16,.12,.12,'#683b39');
      }
    }else if(prop.id.startsWith('road-onyx')){
      const c=['#686178','#4f485c','#888394'],trim='#dca55e';
      for(let i=0;i<6;i++)p.box(0,.25+i*.5,0,w*2,.49,d*2,c[i%3]);
      for(const side of [-1,1]){
        p.round(side*(w-.35),1.5,d,.26,.34,3,'#343041',6);
        for(const y of [.2,2.8])p.round(side*(w-.35),y,d,.39,.39,.19,trim);
      }
      p.box(0,1,d+.03,1.32,2,.12,'#100e1c');
      for(let i=0;i<4;i++)p.box(0,3+i*.21,0,2*w+.65-.55*i,.23,2*d+.65-.55*i,c[(i+1)%3]);
      p.box(0,2.57,d+.14,.65,.65,.2,trim,0,.785);
      p.box(0,2.57,d+.26,.42,.42,.16,'#292137',0,.785);
      p.cone(0,3.72+(h-3.72)/2,0,.72,h-3.72,'#241f33',5);
    }else if(prop.id==='wave-engine'){
      const brass='#e4a353',blue='#393153',aqua='#55e8df';
      p.round(0,.28,0,3,3.2,.56,blue,12);
      p.round(0,.62,0,2.8,3,.14,brass,12);
      for(const d of [-1,1]){
        p.box(d*1.46,1.55,1.7,.62,3.1,1,blue);
        p.box(d*1.46,1.6,2.23,.18,2.9,.12,aqua);
        p.add(new THREE.TorusGeometry(2.65,.18,6,28),0,4.1,0,brass,d*.68,0,d*.45);
      }
      p.box(0,1.45,1.92,2.32,2.9,.35,'#140f27');
      p.box(0,2.97,1.96,3.8,.3,.8,brass);
      p.add(new THREE.OctahedronGeometry(1.34),0,4.52,0,aqua);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        p.box(2.53*Math.sin(a),4.4+2.53*Math.cos(a),0,.29,.65,.46,i%3?brass:aqua,0,-a);
      }
      p.round(0,1.37,-.1,1.6,2.55,2.6,blue);
    }else if (kind === 'ice_shrine') iceShrine(p, w, d, h);
    else if (kind === 'cobble_tower') cobbleTower(p, w, h);
    else if (kind === 'watchtower') watchtower(p, w, h);
    else if (kind === 'outpost_tent') tent(p, w, d, h);
    else travellerFacade(p,kind,w,d,h);
    model = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    cache.set(key, model);
  }
  return model.clone().rotateY(prop.rotationY ?? 0).translate(prop.x, prop.baseY, prop.z);
}

export const isTallLandmark = (prop: MapProp): boolean => prop.kind === 'cobble_tower';
