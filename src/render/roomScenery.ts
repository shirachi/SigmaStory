import {residentRig} from './residentRig';
import {modern,models,outlined} from './jade';
import * as THREE from 'three';
import {furnishGuests} from './guestScenes';
import { createNpcTexture } from '../assets/mobSprites';
import { BAR, EARTH } from '../sim/travellerHomes';
import { houseResidents, type House } from '../sim/interiors';

const CAMERA_YAW = Math.PI / 4;
const CAMERA_HORIZ_DIST = Math.hypot(10.5, 10.5);
const VERTICAL_SPRITE_SCALE = 1 / (CAMERA_HORIZ_DIST / Math.hypot(14.2, CAMERA_HORIZ_DIST));

export function createRoomScenery(h: House): THREE.Group {
  const group = new THREE.Group();
  const tile = (models.get('Masonry') as THREE.Mesh|undefined)?.geometry??new THREE.BoxGeometry(1,1,1);
  const byColor = new Map<string, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  const outlines:THREE.Matrix4[]=[];
  const add = (x: number, y: number, z: number, w: number, height: number, d: number, color: string) => {
    transform.position.set(x, y, z);
    transform.scale.set(w, height, d);
    transform.updateMatrix();
    let bucket = byColor.get(color);
    if (!bucket) {
      bucket = [];
      byColor.set(color, bucket);
    }
    bucket.push(transform.matrix.clone());
    if(y>.05 && Math.min(w,height,d)>.10){
      transform.scale.set(w+.046,height+.04,d+.046);
      transform.updateMatrix();
      outlines.push(transform.matrix.clone());
    }
  };
  if(h.id==='road-hollow')carveHollow(h,add);
  else {
  const onyx=h.id.startsWith('road-onyx');
  const ice = h.style === 'ice_shrine', tower = h.style === 'cobble_tower';
  const ink = '#46383e';
  const timber = onyx?'#302940':ice ? '#7fa3bd' : tower ? '#5a524b' : '#764a3b';
  const red = onyx?'#9f393a':ice ? '#3e6a8a' : tower ? '#7a3b2e' : h.id.includes('apothecary') ? '#2f855a' : h.id.includes('orrery') ? '#553c9a' : h.id.includes('brine') ? '#2c7a7b' : '#a84f41';
  const plaster = onyx?'#74677e':ice ? '#dceef7' : tower ? '#8b8278' : h.id.includes('orrery') ? '#d8d2e8' : h.id.includes('brine') ? '#d9eeea' : '#e7cf9d';
  const gold = ice ? '#9be7ff' : '#d5a75f';
  const pane = onyx?'#261d32':ice ? '#bff0ff' : tower ? '#2b2522' : '#e7b56d';
  const floors =
    ice ? ['#b9d4e3', '#c8e0ec', '#a9c7d9'] : tower ? ['#6f675f', '#7b7369', '#655e57'] : h.floor === 'alien_turf' ? ['#494063','#594d72','#383452'] : h.floor === 'town_plaza'
      ? ['#918b76', '#a19a82', '#aba58c']
      : h.floor === 'kiln_clay'
        ? ['#8b6758', '#997462', '#835f54']
        : h.floor === 'saltstone'
          ? ['#76a69c', '#84b5aa', '#6a988e']
          : h.floor === 'dusk_slate'
            ? ['#574d69', '#645978', '#4c435c']
            : ['#aa8055', '#9f7451', '#ba9166'];

  for (let z = 1; z < h.depth - 1; z++) {
    for (let x = 1; x < h.width - 1; x++) {
      add(x + 0.5, -0.09, z + 0.5, 0.99, 0.18, 0.99, floors[(x + z * 3 + Math.floor(x / 2)) % 3]);
    }
  }
  add(h.width / 2, 1.05, 0.96, h.width - 1.8, 2.1, 0.18, plaster);
  add(0.96, 1.05, h.depth / 2, 0.18, 2.1, h.depth - 1.8, plaster);
  for (const y of [0.18, 1.86, 2.14]) {
    add(h.width / 2, y, 0.96, h.width - 1.6, 0.13, 0.27, timber);
    add(0.96, y, h.depth / 2, 0.27, 0.13, h.depth - 1.6, timber);
  }
  for (let x = 1.1; x < h.width - 1; x += 2.45) {
    add(x, 1.05, 1, 0.12, 2.15, 0.25, red);
    add(x + 0.8, 1.15, 1.08, 1.14, 0.91, 0.08, pane);
    for (let j = -1; j <= 1; j++) add(x + 0.8 + j * 0.38, 1.15, 1.14, 0.05, 0.96, 0.06, timber);
    add(x + 0.8, 1.16, 1.14, 1.15, 0.06, 0.06, timber);
  }
  const cx = h.width / 2;
  add(cx, 0.012, h.depth - 3.5, 2.36, 0.024, 4.2, red);
  for (const dx of [-1.04, 1.04]) add(cx + dx, 0.03, h.depth - 3.5, 0.071, 0.025, 4.15, gold);
  add(cx, 0.035, h.depth - 1.35, 1.9, 0.07, 0.55, timber);
  for (const f of h.fixtures) {
    const x = f.x;
    const z = f.z;
    const w = f.w * 2;
    const d = f.d * 2;
    const source=modern&&models.get('Room_'+f.type);
    if(source){
      const furniture=outlined(source.clone());
      furniture.position.set(x,0,z);furniture.scale.set(w,1,d);
      group.add(furniture);continue;
    }
    if (f.type === 'table' || f.type === 'bed') {
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) add(x + a * w * 0.38, 0.26, z + b * d * 0.33, 0.11, 0.52, 0.11, timber);
      }
      add(x, 0.57, z, w, 0.16, d, timber);
      if (f.type === 'bed') {
        add(x, 0.71, z, w * 0.91, 0.17, d * 0.91, '#565f70');
        add(x - 0.63, 0.82, z, 0.48, 0.1, d * 0.72, plaster);
        add(x + 0.43, 0.82, z, w * 0.52, 0.1, d * 0.9, red);
      } else {
        add(x, 0.7, z, w * 0.66, 0.04, d * 0.45, '#e6cf9f');
        add(x + w * 0.29, 0.76, z, 0.19, 0.19, 0.18, '#506a66');
      }
    } else if (f.type === 'hearth') {
      add(x, 0.68, z, w, 1.36, d, '#8c6960');
      add(x, 0.46, z + f.d, 0.98, 0.68, 0.09, ink);
      for (let i = 0; i < 5; i++) {
        add(x - 0.36 + i * 0.18, 0.33 + Math.sin(i) * 0.06, z + f.d + 0.06, 0.16, 0.27 + 0.11 * (i % 2), 0.11, i % 2 ? gold : '#d36743');
      }
      add(x, 1.63, z, w * 0.52, 0.65, d * 0.71, '#655552');
    } else if (f.type === 'pillar') {
      add(x, 0.12, z, w * 1.45, 0.24, d * 1.45, timber);
      add(x, 1.7, z, w, 3.2, d, plaster);
      add(x, 3.36, z, w * 1.4, 0.24, d * 1.4, timber);
      if (ice) for (const a of [-1, 1]) add(x + a * w * 0.56, 2.2, z + 0.1, 0.12, 0.7, 0.12, gold);
    } else if (f.type === 'altar') {
      add(x, 0.18, z, w + 0.5, 0.36, d + 0.5, timber);
      add(x, 0.7, z, w, 0.7, d, plaster);
      add(x, 1.08, z, w + 0.2, 0.08, d + 0.2, red);
      add(x, 1.55, z, 0.42, 0.85, 0.42, gold);
      for (const a of [-1, 1]) add(x + a * 0.36, 1.32, z, 0.22, 0.4, 0.22, gold);
    } else if (f.type === 'wall') {
      add(x, 1.05, z, w, 2.1, d, plaster);
      add(x, 2.14, z, w + 0.1, 0.13, d + 0.12, timber);
      add(x, 0.18, z, w + 0.06, 0.13, d + 0.1, timber);
    } else if (f.type === 'stair') {
      add(x, 1.8, z, 0.4, 3.6, 0.4, timber);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.62, sx = Math.cos(a) * f.w * 0.55, sz = Math.sin(a) * f.d * 0.55;
        add(x + sx, 0.15 + i * 0.28, z + sz, f.w * 1.1, 0.14, 0.62, i % 2 ? plaster : timber);
      }
    } else if (f.type === 'anvil') {
      add(x, 0.32, z, w * 0.66, 0.64, d * 0.87, timber);
      add(x, 0.86, z, w * 0.5, 0.46, d * 0.81, ink);
      add(x, 1.08, z, w, 0.22, d, '#59616a');
    } else {
      for (const side of [-1, 1]) add(x + side * (f.w - 0.055), 0.99, z, 0.11, 1.98, d, timber);
      for (let i = 0; i < 3; i++) {
        add(x, 0.27 + i * 0.72, z, w, 0.1, d, timber);
        for (let j = 0; j < 4; j++) {
          add(x - f.w * 0.7 + j * w * 0.19, 0.52 + i * 0.67, z + 0.08, w * 0.13, 0.43, d * 0.63, [red, '#56827a', '#c4a16e', ink][(i + j) % 4]);
        }
      }
    }
  }
  if(onyx){
    const glow=['#ff9d4b','#ff524d','#6df9c6'][Number(h.id.slice(-1))];
    add(5,1.63,2,1.27,1.77,.91,'#211d31');
    for(const side of [-1,1]){
      add(5+side*.3,1.83,2.47,.35,.1,.09,glow);
      for(let j=0;j<3;j++)add(5+side*(.54+j*.11),2.27+j*.17,2,.24,.31,.42,gold);
      for(const z of [1.27,5]){
        const x=z===5?5+3*side:5+2.5*side;
        add(x,1.2,z,1.02,1.76,.07,red);
        add(x,.94,z+.04,.18,1.08,.04,gold);
        add(x,1.32,z+.04,.54,.13,.04,gold);
      }
    }
    add(5,1.55,2.48,.1,.72,.1,gold);
  }
  if (ice) {
    for (let x = 1.6; x < h.width - 1.4; x += 1.3) add(x, 2.0 - (x * 7 % 3) * 0.12, 1.12, 0.12, 0.3 + (x * 5 % 3) * 0.12, 0.12, '#eef8fc');
    for (let z = 1.6; z < h.depth - 1.4; z += 1.3) add(1.12, 2.0 - (z * 7 % 3) * 0.12, z, 0.12, 0.3 + (z * 5 % 3) * 0.12, 0.12, '#eef8fc');
    for (const [x, z] of [[2, 2], [h.width - 2, 2], [2, h.depth - 2.4], [h.width - 2, h.depth - 2.4]]) {
      add(x, 0.6, z, 0.5, 1.2, 0.5, gold);
      add(x + 0.42, 0.38, z + 0.2, 0.32, 0.76, 0.32, '#d3e9f4');
      add(x - 0.3, 0.3, z + 0.34, 0.26, 0.6, 0.26, '#d3e9f4');
    }
    add(h.width / 2, 0.014, h.depth / 2, 1.6, 0.028, h.depth - 8, '#e6f4fb');
  } else if (tower) {
    for (const [x, z] of [[3, 1.2], [h.width - 3, 1.2], [1.2, 5], [1.2, h.depth - 4]]) {
      add(x, 1.5, z, 0.12, 0.5, 0.12, ink);
      add(x, 1.85, z, 0.22, 0.26, 0.22, '#ffb347');
    }
    for (let i = 0; i < 7; i++) add(4 + (i * 37 % 7), 0.1, 9 + (i * 23 % 4), 0.3, 0.2, 0.26, i % 2 ? '#6f675f' : '#8b8278');
  }
  if (h.id === 'marsh_cottage') {
    for(let i=0;i<9;i++){
      const x=2.9+i*.55,z=7.7+.23*Math.cos(i*.7);
      add(x,.045,z,.12,.08,.67,'#655442');
      for(const side of [-1,1])add(x,.10,z+side*.22,.57,.06,.065,'#918772');
    }
    add(4.1,.31,7.6,1.02,.29,.4,'#af4937'); add(3.82,.58,7.6,.36,.29,.45,'#dfaa55');
    for(const x of [3.8,4.4]) for(const z of [7.35,7.85])add(x,.2,z,.22,.22,.09,'#403a3e');
    for(let i=0;i<7;i++){const x=8.5+i%3*.43,y=.20+Math.floor(i/3)*.38,z=8.5;
      add(x,y,z,.4,.38,.4,['#c87963','#689b91','#e9bd70'][i%3]);add(x,y,z+.207,.18,.07,.025,'#fff0bd');}
    add(3.6,.18,5.6,.49,.28,.32,'#e7bd4f');add(3.82,.4,5.6,.25,.24,.25,'#efc357');add(4,.37,5.6,.14,.08,.18,'#bc7537');
  }
  if(h.id==='sand_keep'){
    for(const side of [-1,1]){add(BAR.x+side*1.15,BAR.height/2,BAR.z,.15,BAR.height,.17,'#634b37');add(BAR.x+side*1.15,.09,BAR.z,.45,.18,.54,'#97734f');}
    add(BAR.x,BAR.height,BAR.z,2.48,.11,.13,'#738c88');
    add(BAR.x,.018,BAR.z+.25,2.9,.035,1.55,'#7fb4a1');
  }
  }
  for (const [color, matrices] of byColor) {
    const mesh = new THREE.InstancedMesh(tile, new THREE.MeshLambertMaterial({ color }), matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  const inkBatch=new THREE.InstancedMesh(tile,new THREE.MeshBasicMaterial({color:0x11151d,side:THREE.BackSide}),outlines.length);
  outlines.forEach((matrix,i)=>inkBatch.setMatrixAt(i,matrix));
  group.add(inkBatch);

  for (const npc of houseResidents(h)) {
    const tex = createNpcTexture(npc);
    const w = (npc.child ? .92 : npc.resident==='golem' ? 1.55 : 1.32) * (npc.scale ?? 1);
    const spriteH = w * (44 / 36) * VERTICAL_SPRITE_SCALE;
    const geo = new THREE.PlaneGeometry(w, spriteH);
    geo.translate(0, spriteH / 2, 0);
    const npcMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
    npcMesh.position.set(npc.x, npc.id==='dunn'?.53:0, npc.z);
    npcMesh.rotation.y = CAMERA_YAW;
    npcMesh.userData.npcId = npc.id;
    const model=modern?residentRig(npc):undefined;
    if(model){
      model.pose(npc.x);
      const anchor=new THREE.Group();
      anchor.position.copy(npcMesh.position);anchor.rotation.y=CAMERA_YAW;
      anchor.scale.setScalar(w/1.49);anchor.userData.npcId=npc.id;
      if(npc.id==='earth'||npc.id==='dave'){
        npcMesh.material.visible=false;
        npcMesh.userData.rig=model;
        model.root.scale.setScalar(npc.id==='earth'?.88:w/1.49);
        npcMesh.add(model.root);group.add(npcMesh);
      }else{
        anchor.add(model.root);group.add(anchor);
      }
    }else group.add(npcMesh);

    const shGeo = new THREE.CircleGeometry(0.36, 12);
    shGeo.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    sh.position.set(npc.x, 0.02, npc.z);
    sh.userData.npcId = npc.id;
    group.add(sh);
    if(npc.id==='earth') {
      group.userData.athlete=npcMesh; group.userData.athleteShadow=sh;
      group.userData.restTexture=tex; group.userData.gripTexture=createNpcTexture(npc,true);
      const limbs=new THREE.Group(), bone=new THREE.CylinderGeometry(.057,.066,1,7);
      const skin=new THREE.MeshLambertMaterial({color:0x80c7a2});
      for(let i=0;i<4;i++)limbs.add(new THREE.Mesh(bone,skin));
      limbs.visible=false;group.add(limbs);group.userData.limbs=limbs;
    }
  }
  furnishGuests(group,h.id);
  return group;
}

const earthShoulder=new THREE.Vector3(),earthElbow=new THREE.Vector3(),earthHand=new THREE.Vector3();
const limbDir=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
function poseLimb(bone:THREE.Object3D,a:THREE.Vector3,b:THREE.Vector3){
  bone.position.copy(a).add(b).multiplyScalar(.5);
  limbDir.subVectors(b,a);bone.scale.y=limbDir.length();
  bone.quaternion.setFromUnitVectors(up,limbDir.normalize());
}

export function animateEarth(room: THREE.Group, time: number) {
  const mesh = room.userData.athlete as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  if (!mesh) return;
  const clamp=(n:number)=>Math.max(0,Math.min(1,n));
  const outward=clamp((time-1.35)/1.05), home=clamp((time-6.1)/1.1);
  const walk=outward*(1-home), flip=clamp((time-.5)/.85);
  const gripping=time>=2.4 && time<=6.1;
  const x=EARTH.x+(BAR.x-EARTH.x)*walk, z=EARTH.z+(BAR.z+.10-EARTH.z)*walk;
  const reps=clamp((time-2.4)/3.7);
  const lift=gripping ? .20+.42*(1-Math.cos(reps*12*Math.PI))*.5 : walk>0 && walk<1 ? .08*Math.abs(Math.sin(time*16)) : 0;
  mesh.rotation.order='YXZ';
  mesh.rotation.y=CAMERA_YAW+Math.PI*2*clamp(time/.5);
  mesh.rotation.x=-Math.PI*2*flip;
  mesh.position.set(x,lift+1.65*Math.sin(flip*Math.PI),z);
  const athlete=mesh.userData.rig;
  if(athlete){
    athlete.pose(time,walk>0&&walk<1?1:0);
    athlete.parts.armL.visible=athlete.parts.armR.visible=!gripping;
  }
  mesh.material.map=gripping ? room.userData.gripTexture : room.userData.restTexture;
  room.userData.athleteShadow.position.set(x,.02,z);
  const arms=room.userData.limbs as THREE.Group;
  arms.visible=gripping;
  if(gripping){
    for(let i=0;i<2;i++){
      const side=i===0?-1:1;
      earthShoulder.set(x+side*.18,lift+.81,z-side*.12);
      earthHand.set(BAR.x+side*.36,BAR.height,BAR.z);
      earthElbow.copy(earthHand).add(earthShoulder).multiplyScalar(.5);
      earthElbow.x+=side*(.06+(lift-.2)*.55);earthElbow.z+=.12;
      poseLimb(arms.children[i*2],earthShoulder,earthElbow);
      poseLimb(arms.children[i*2+1],earthElbow,earthHand);
    }
  }
}

function carveHollow(h:House,add:(x:number,y:number,z:number,w:number,height:number,d:number,color:string)=>void){
  const rock=['#161427','#242037','#363047','#2f3049','#443957'];
  const crag=(x:number,z:number,r:number,top:number)=>{
    for(let i=0;i<5;i++){
      const w=r*(2-i*.32);
      add(x+.08*Math.sin(i+x),(i+.5)*top/5,z,w,top/5+.03,w,rock[(i+Math.floor(x+z))%5]);
    }
    for(let i=0;i<3;i++){
      const a=x+r*(i-1)*.4,b=z+r*.76;
      add(a,.31+i*.13,b,.2,.62+i*.26,.25,'#39658a');
      add(a,.63+i*.26,b,.14,.19,.17,'#73f6ef');
    }
  };
  for(let z=1;z<h.depth-1;z++)for(let x=1;x<h.width-1;x++){
    const n=Math.sin(x*.38+z*.31)+Math.cos(x*.29-z*.52);
    add(x+.5,-.095,z+.5,1,.18,1,rock[n<-.7?0:n<.9?1:2]);
    if((x*19+z*13)%17===0)add(x+.3,.014,z+.6,.26,.04,.16,'#555271');
    if(Math.abs(n)<.085)add(x+.5,.006,z+.5,.11,.02,.66,'#387380');
  }
  for(const f of h.fixtures)crag(f.x,f.z,f.w,2.7+.45*Math.sin(f.x));
  for(let x=0;x<h.width;x+=2){crag(x,0,1,3+Math.cos(x));if(Math.abs(x-h.width/2)>2)crag(x,h.depth,1,1.5);}
  for(let z=2;z<h.depth;z+=2){crag(0,z,1,3+Math.sin(z));crag(h.width,z,1,1.4);}
  for(let i=0;i<5;i++)add(h.width/2,.04,h.depth-1.3-i*.45,2.8-.19*i,.09,.39,i%2?'#90684c':'#ffcd7b');
}
