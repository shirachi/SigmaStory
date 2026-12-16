import {residentRig} from './residentRig';
import {modern} from './jade';
import {Puppet} from './jadeActors';
import { createNpcTexture } from '../assets/mobSprites';
import {stoneCousin} from './guestScenes';
import { GameMap,PlayerState } from '../sim/types';
import { CAMERA_YAW, VERTICAL_SPRITE_SCALE } from './billboard';
import * as THREE from 'three';

export class NpcFigures {
  private readonly cousin=stoneCousin();
  private readonly npcMeshes: Array<{ mesh: THREE.Mesh; model?:Puppet; phase: number; baseY: number }> = [];

  constructor(map: GameMap, private readonly outdoors: THREE.Group) {
    this.buildNpcs(map);
  }

  update(player: Readonly<PlayerState>, indoors: boolean, elapsedTime: number,time:number): void {
    const root=this.cousin.root;
    root.visible=!indoors&&Math.hypot(player.x-root.position.x,player.z-root.position.z)<25;
    if(root.visible)this.cousin.update(Boolean(player.journal.conversations.baloney),time);
    for (const n of this.npcMeshes) {
      n.mesh.visible=!indoors && Math.abs(n.mesh.position.x-player.x)<23 && Math.abs(n.mesh.position.z-player.z)<23;
      if(n.model){
        const group=n.model.root.parent!;
        group.visible=n.mesh.visible&&modern;
        if(group.visible){n.mesh.visible=false;n.model.pose(elapsedTime+n.phase);}
      }
      if(!n.mesh.visible)continue;
      const breath = 1 + Math.sin(elapsedTime * 2.4 + n.phase) * 0.025;
      n.mesh.scale.set(1, breath, 1);
    }
  }

  private buildNpcs(map: GameMap): void {
    const npcGroup = new THREE.Group();
    const shadowGeo = new THREE.CircleGeometry(0.36, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.34, depthWrite: false });

    for (let i = 0; i < map.npcs.length; i++) {
      const npc = map.npcs[i];
      if(npc.id==='baloney'){this.cousin.root.position.set(npc.x,npc.baseY,npc.z);npcGroup.add(this.cousin.root);continue;}
      if (npc.figure) continue;
      const tex = createNpcTexture(npc);
      const npcScale = npc.scale ?? 1.0;
      const w = 1.32 * npcScale;
      const h = w * (44 / 36) * VERTICAL_SPRITE_SCALE;
      const geo = new THREE.PlaneGeometry(w, h);
      geo.translate(0, h / 2, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
      mesh.position.set(npc.x, npc.baseY, npc.z);
      mesh.rotation.y = CAMERA_YAW;
      npcGroup.add(mesh);
      const model=residentRig(npc);
      if(model){
        const anchor=new THREE.Group();
        anchor.position.copy(mesh.position);anchor.rotation.y=npc.facing==='left'?.04:npc.facing==='right'?1.41:.48+i%4*.2;
        anchor.scale.setScalar(.9*npcScale);anchor.add(model.root);npcGroup.add(anchor);
      }
      this.npcMeshes.push({ mesh, model, phase: i * 1.4, baseY: npc.baseY });

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.position.set(npc.x, npc.baseY + 0.02, npc.z);
      if (npcScale !== 1) sh.scale.setScalar(npcScale);
      npcGroup.add(sh);
    }
    this.outdoors.add(npcGroup);
  }
}
