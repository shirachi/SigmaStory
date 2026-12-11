// The two guarded gates: Xenon's energy seal and the hot dog guards who step aside.
import { WorldSnapshot } from '../sim/types';
import { GateGuardVisual, poseHotDogGuard } from './placeProps';
import * as THREE from 'three';

export class GateVisuals {
  private lastGateState: boolean | undefined;
  /** Both filled in as the props are built. */
  alienGateSealMesh: THREE.Group | null = null;
  readonly hotDogGuards: GateGuardVisual[] = [];
  /** 0 = swords crossed, 1 = stood aside; -1 until the first snapshot so loading snaps straight to the pose. */
  private hotDogGatePose = -1;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  update(snapshot: WorldSnapshot, dt: number): void {
    if(this.alienGateSealMesh && this.lastGateState!==snapshot.xenonGateUnlocked){
      this.lastGateState=snapshot.xenonGateUnlocked;
      this.alienGateSealMesh.visible=!snapshot.xenonGateUnlocked;
      this.renderer.shadowMap.needsUpdate=true;
    }
    this.stepHotDogGuards(snapshot.hotDogGateOpen, dt);
  }

  /** The causeway guards step aside (or back) when the gate state changes; loading snaps to the pose. */
  private stepHotDogGuards(open: boolean, dt: number): void {
    const target = open ? 1 : 0;
    if (this.hotDogGatePose === target || !this.hotDogGuards.length) return;
    this.hotDogGatePose = this.hotDogGatePose < 0 ? target
      : target > this.hotDogGatePose ? Math.min(1, this.hotDogGatePose + dt * 0.8) : Math.max(0, this.hotDogGatePose - dt * 0.8);
    for (const guard of this.hotDogGuards) poseHotDogGuard(guard, this.hotDogGatePose);
    this.renderer.shadowMap.needsUpdate = true;
  }
}
