// The townsfolk standing about outdoors, gently breathing.
import { createNpcTexture } from '../assets/mobSprites';
import { GameMap } from '../sim/types';
import { CAMERA_YAW, VERTICAL_SPRITE_SCALE } from './billboard';
import * as THREE from 'three';

export class NpcFigures {
  private readonly npcMeshes: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];

  constructor(map: GameMap, private readonly outdoors: THREE.Group) {
    this.buildNpcs(map);
  }

  update(player: Readonly<{ x: number; z: number }>, indoors: boolean, elapsedTime: number): void {
    for (const n of this.npcMeshes) {
      n.mesh.visible=!indoors && Math.abs(n.mesh.position.x-player.x)<23 && Math.abs(n.mesh.position.z-player.z)<23;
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
      this.npcMeshes.push({ mesh, phase: i * 1.4, baseY: npc.baseY });

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.position.set(npc.x, npc.baseY + 0.02, npc.z);
      if (npcScale !== 1) sh.scale.setScalar(npcScale);
      npcGroup.add(sh);
    }
    this.outdoors.add(npcGroup);
  }
}
