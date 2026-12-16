import * as THREE from 'three';
import { GameMap } from '../sim/types';
import { BASE_FRUSTUM_HEIGHT, CAMERA_OFFSET_XYZ } from '../sim/viewMetrics';

export type CameraMode = 'follow' | 'skill_locked' | 'skill_catchup';

const CAMERA_OFFSET = new THREE.Vector3(...CAMERA_OFFSET_XYZ);
const FOLLOW_SMOOTHING = 9.0;
const CATCHUP_SMOOTHING = 6.5;
const CLIMB_FOLLOW_FRACTION = 0.96;

export class CameraController {
  readonly camera: THREE.OrthographicCamera;
  private readonly map: GameMap;
  private readonly currentTarget = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private mode: CameraMode = 'follow';
  private microTimer = 0;
  private microDuration = 0.08;
  private microAmp = 0;
  private microPhase = 0;
  private microDirX = 1;
  private microDirZ = 0;

  constructor(map: GameMap, width: number, height: number) {
    this.map = map;
    const aspect = width / Math.max(1, height);
    const halfH = BASE_FRUSTUM_HEIGHT / 2;
    const halfW = halfH * aspect;

    this.camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 100);

    this.currentTarget.set(map.spawn.x, map.spawn.y * 0.4, map.spawn.z);
    this.applyCameraTransform();
  }

  snap(x:number,y:number,z:number):void {
    this.currentTarget.set(x,y,z);
    this.mode='follow';
    this.applyCameraTransform();
  }

  resize(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    const halfH = BASE_FRUSTUM_HEIGHT / 2;
    const halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  lockForMovementSkill(): void {
    this.mode = 'skill_locked';
  }

  releaseMovementSkillLock(): void {
    if (this.mode === 'skill_locked') {
      this.mode = 'skill_catchup';
    }
  }

  getMode(): CameraMode {
    return this.mode;
  }

  addMicroShake(amplitude: number, duration: number, dirX = 0, dirZ = 0): void {
    if (amplitude < this.microAmp * 0.75 && this.microTimer > 0.02) return;
    this.microAmp = Math.min(0.32, Math.max(this.microAmp, amplitude));
    this.microDuration = Math.max(0.04, duration);
    this.microTimer = Math.max(this.microTimer, this.microDuration);
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.01) {
      this.microDirX = dirX / len;
      this.microDirZ = dirZ / len;
    } else {
      this.microDirX = 0.707;
      this.microDirZ = 0.707;
    }
  }

  update(targetX: number, targetY: number, targetZ: number, dt: number): void {
    if (this.microTimer > 0) {
      this.microTimer = Math.max(0, this.microTimer - dt);
      this.microPhase += dt * 78;
      if (this.microTimer === 0) this.microAmp = 0;
    }
    if (this.mode === 'skill_locked') {
      this.applyCameraTransform();
      return;
    }

    const marginX = 4.0;
    const marginZ = 2.0;
    const clampedX = THREE.MathUtils.clamp(targetX, marginX, this.map.width - marginX);
    const clampedZ = THREE.MathUtils.clamp(targetZ, marginZ, this.map.depth - marginZ);
    const clampedY = targetY * CLIMB_FOLLOW_FRACTION;

    this.desiredTarget.set(clampedX, clampedY, clampedZ);

    const speed = this.mode === 'skill_catchup' ? CATCHUP_SMOOTHING : FOLLOW_SMOOTHING;
    const alpha = 1 - Math.exp(-speed * dt);
    this.currentTarget.lerp(this.desiredTarget, alpha);

    if (this.mode === 'skill_catchup' && this.currentTarget.distanceTo(this.desiredTarget) < 0.08) {
      this.mode = 'follow';
    }

    this.applyCameraTransform();
  }

  screenToWorldOnPlane(ndcX: number, ndcY: number, planeY = 0): { x: number; z: number } | null {
    this.groundPlane.constant = -planeY;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x, z: hit.z };
    }
    return null;
  }

  private applyCameraTransform(): void {
    this.camera.position.copy(this.currentTarget).add(CAMERA_OFFSET);
    this.camera.lookAt(this.currentTarget);
    if (this.microTimer > 0 && this.microAmp > 0) {
      const decay = this.microTimer / this.microDuration;
      const wave = Math.sin(this.microPhase) * this.microAmp * decay;
      const cross = Math.cos(this.microPhase * 1.37) * this.microAmp * 0.45 * decay;
      this.camera.position.x += this.microDirX * wave - this.microDirZ * cross;
      this.camera.position.z += this.microDirZ * wave + this.microDirX * cross;
    }
  }
}
