import {models,outlined,modern} from './jade';
import * as T from 'three';
import {guestTexture} from '../assets/guestArt';
import type {WorldSnapshot} from '../sim/types';
import {CAMERA_YAW} from './billboard';

function block(group:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}));
  mesh.position.set(x,y,z);group.add(mesh);
  const edge=new T.LineSegments(new T.EdgesGeometry(mesh.geometry),new T.LineBasicMaterial({color:0x141426}));
  mesh.add(edge);return mesh;
}
export function stoneCousin(){
  const root=new T.Group(),giant=new T.Group();
  root.add(giant);root.rotation.y=CAMERA_YAW;
  const rock=0x70697c,moss=0x76a94b;
  for(const d of [-1,1]){
    block(giant,d*.46,.46,0,.7,.9,.84,rock);
    block(giant,d*.46,.2,.19,.8,.4,1.16,0x494763);
    block(giant,d*1.16,1.96,0,.76,.87,1.15,0x887e89);
    block(giant,d*1.22,1.08,.13,.65,.85,.98,rock);
    block(giant,d*1.2,2.42,.05,.82,.16,1.12,moss);
    for(let j=0;j<3;j++)block(giant,d*(1+j*.18),2.27,.64,.16,.38-j*.09,.15,0x548345);
  }
  block(giant,0,1.53,0,1.68,1.38,1.23,rock);
  block(giant,0,1.74,.67,.52,.52,.12,0xffc968).rotation.z=.785;
  block(giant,0,2.68,0,1.42,1.03,1.17,0x9e9589);
  block(giant,0,3.24,0,1.53,.19,1.26,moss);
  block(giant,-.39,3.4,0,.55,.2,.64,0x9acc4c);
  for(const d of [-1,1]){
    block(giant,d*.32,2.7,.61,.3,.17,.13,0xffe89a);
    block(giant,d*.32,2.9,.64,.48,.12,.15,0x433d4e).rotation.z=d*.16;
    block(giant,d*.54,3.07,.62,.25,.26,.16,moss);
  }
  block(giant,0,2.37,.61,.35,.065,.09,0x252436);
  const mouse=new T.Mesh(new T.PlaneGeometry(1.18,1.56),new T.MeshBasicMaterial({map:guestTexture('mouse'),alphaTest:.45,transparent:true}));
  mouse.position.y=.78;root.add(mouse);
  const stone=models.get('Host_baloney'),small=models.get('Host_mouse');
  if(stone&&small){
    const giantModel=outlined(stone.clone()),mouseModel=outlined(small.clone());
    giantModel.scale.setScalar(2.13);mouseModel.position.y=-.78;
    giant.add(giantModel);mouse.add(mouseModel);
    giant.userData.stone=giantModel;
  }
  return {root,update(done:boolean,t:number){
    const k=done?Math.max(0,Math.min(1,(2.5-t-.48)/1.32)):0;
    if(giant.userData.stone){
      for(const child of giant.children)child.visible=(child===giant.userData.stone)===modern;
      mouse.material.visible=!modern;
      mouse.children[0].visible=modern;
    }
    giant.visible=k<1;mouse.visible=k>=1;
    giant.scale.setScalar(1-.92*k*k);
    giant.rotation.y=k*k*Math.PI*4;
    giant.position.y=.36*Math.sin(Math.PI*k);
    mouse.position.y=.78+Math.max(0,Math.sin(t*4.48))*.27;
  }};
}
export function furnishGuests(g:T.Group,id:string){
  if(id==='ice-shrine'){
    const chest=new T.Group();chest.position.set(3.96,0,4.26);g.add(chest);
    block(chest,0,.36,0,1.4,.64,.94,0x287ca6);
    const lid=new T.Group();chest.add(lid);lid.position.set(0,.68,-.47);
    block(lid,0,.18,.47,1.46,.37,.99,0x85e6fc);
    for(const s of [-.52,.52]){
      block(chest,s,.36,0,.12,.68,.98,0xa5faff);
      block(lid,s,.19,.47,.13,.42,1.02,0xf1fcff);
    }
    block(lid,0,0,1,.29,.29,.12,0xffdf78).rotation.z=.785;
    for(let i=-2;i<=2;i++)block(lid,i*.2,.47,.34,.16,.38-Math.abs(i)*.09,.16,0x48c7fd).rotation.z=-i*.24;
    g.userData.lid=lid;
  }
  if(id==='wave-engine'){
    const mesh=g.children.find(c=>c.userData.npcId==='dave') as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
    g.userData.flex={mesh,maps:[mesh.material.map,guestTexture('dave',1),guestTexture('dave',2),guestTexture('dave',3),guestTexture('dave',4)]};
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24;
      block(g,12+7*Math.sin(a),.035,10+7*Math.cos(a),.65,.03,i%4===0?1.3:.3,i%4===0?0xefa63c:0x66d3b3).rotation.y=a;
    }
  }
}
export function updateGuests(g:T.Group,s:WorldSnapshot){
  if(g.userData.lid)g.userData.lid.rotation.x=s.player.journal.openedChests.includes('shrine-ice')?-1.28:0;
  const flex=g.userData.flex;
  if(!flex)return;
  const k=s.wakeTimer?2.2-s.wakeTimer:0;
  const rig=flex.mesh.userData.rig;
  if(rig){
    const strength=Math.min(1,Math.max(0,k*1.15));
    rig.pose(k,0,-1,0,0,0,k>1?.06:0);
    for(const side of [-1,1]){
      const arm=side===-1?rig.parts.armL:rig.parts.armR;
      arm.rotation.z=side*(.19+strength*1.65);
      arm.scale.x=arm.scale.z=1+strength*1.44;
      (side===-1?rig.parts.wristL:rig.parts.wristR).rotation.z=side*strength*1.65;
    }
  }
  flex.mesh.material.map=flex.maps[Math.min(4,Math.floor(k*3.3))];
  flex.mesh.scale.set(1+k*.36,1+k*.17,1);
  flex.mesh.rotation.z=k>1.3?.032*Math.sin(k*61):0;
  flex.mesh.material.color.setRGB(1,Math.max(.38,1-k*.29),Math.max(.28,1-k*.32));
}
