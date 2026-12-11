import { WorldSnapshot } from '../sim/types';
import { GateGuardVisual, poseHotDogGuard } from './placeProps';
import * as THREE from 'three';

export class GateVisuals {
  private lastGateState: boolean | undefined;
  alienGateSealMesh: THREE.Group | null = null;
  readonly hotDogGuards: GateGuardVisual[] = [];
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

  private stepHotDogGuards(open: boolean, dt: number): void {
    const target = open ? 1 : 0;
    if (this.hotDogGatePose === target || !this.hotDogGuards.length) return;
    this.hotDogGatePose = this.hotDogGatePose < 0 ? target
      : target > this.hotDogGatePose ? Math.min(1, this.hotDogGatePose + dt * 0.8) : Math.max(0, this.hotDogGatePose - dt * 0.8);
    for (const guard of this.hotDogGuards) poseHotDogGuard(guard, this.hotDogGatePose);
    this.renderer.shadowMap.needsUpdate = true;
  }
}
