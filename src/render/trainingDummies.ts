import * as THREE from 'three';
import { applyImpactFlash, attachSpriteFlashShader, type FlashUniforms, setSpriteFlash } from './spriteFlashShader';

interface DummyVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  flash?: FlashUniforms;
  baseX: number;
  baseY: number;
  baseZ: number;
  knockX: number;
  knockZ: number;
  bendZ: number;
  bendVelZ: number;
  bendX: number;
  bendVelX: number;
  flashTimer: number;
}

export class TrainingDummies {
  readonly visuals = new Map<string, DummyVisual>();

  hit(propId: string, hitDirX: number, hitDirZ: number): void {
    const dummy = this.visuals.get(propId);
    if (!dummy) return;
    dummy.knockX = hitDirX * 0.22;
    dummy.knockZ = hitDirZ * 0.22;
    dummy.bendZ = -hitDirX * 0.44;
    dummy.bendVelZ = -hitDirX * 3.8;
    dummy.bendX = hitDirZ * 0.34;
    dummy.bendVelX = hitDirZ * 3.0;
    dummy.flashTimer = 0.095;
  }

  update(dt: number): void {
    const springK = 190;
    const damping = 12;
    const knockReturn = 1 - Math.exp(-15 * dt);
    for (const d of this.visuals.values()) {
      d.knockX += (0 - d.knockX) * knockReturn;
      d.knockZ += (0 - d.knockZ) * knockReturn;
      d.bendVelZ += (-springK * d.bendZ - damping * d.bendVelZ) * dt;
      d.bendZ += d.bendVelZ * dt;
      d.bendVelX += (-springK * d.bendX - damping * d.bendVelX) * dt;
      d.bendX += d.bendVelX * dt;
      d.mesh.position.set(d.baseX + d.knockX, d.baseY, d.baseZ + d.knockZ);
      d.mesh.rotation.z = d.bendZ;
      d.mesh.rotation.x = d.bendX;
      if (d.flashTimer > 0) {
        d.flash ??= attachSpriteFlashShader(d.material);
        d.flashTimer = Math.max(0, d.flashTimer - dt);
        if (d.flashTimer > 0) applyImpactFlash(d.flash, d.flashTimer * 1.4, 'skill');
        else setSpriteFlash(d.flash, 0xffffff, 0);
      }
    }
  }
}
