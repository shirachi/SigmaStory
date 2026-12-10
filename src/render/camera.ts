import * as THREE from 'three';
import { GameMap } from '../sim/types';
import { BASE_FRUSTUM_HEIGHT, CAMERA_OFFSET_XYZ } from '../sim/viewMetrics';

export type CameraMode = 'follow' | 'skill_locked' | 'skill_catchup';

// True 45-degree isometric camera offset (equal +X and +Z -> entire world is rotated 45° diagonally!)
const CAMERA_OFFSET = new THREE.Vector3(...CAMERA_OFFSET_XYZ);
const FOLLOW_SMOOTHING = 9.0;
const CATCHUP_SMOOTHING = 6.5;

export class CameraController {
  readonly camera: THREE.OrthographicCamera;
  private readonly map: GameMap;
  private readonly currentTarget = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private mode: CameraMode = 'follow';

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

  /**
   * Anti-dizzy camera hook for movement-attack skills:
   * keeps the camera anchored while the character dashes/blinks.
   */
  lockForMovementSkill(): void {
    this.mode = 'skill_locked';
  }

  /**
   * Smoothly eases the camera from its anchored spot to the character's end location.
   */
  releaseMovementSkillLock(): void {
    if (this.mode === 'skill_locked') {
      this.mode = 'skill_catchup';
    }
  }

  getMode(): CameraMode {
    return this.mode;
  }

  update(targetX: number, targetY: number, targetZ: number, dt: number): void {
    if (this.mode === 'skill_locked') {
      return;
    }

    // Clamp softly to map bounds so viewport stays framed over the 45-degree world & floating sky island
    const marginX = 4.0;
    const marginZ = 2.0;
    const clampedX = THREE.MathUtils.clamp(targetX, marginX, this.map.width - marginX);
    const clampedZ = THREE.MathUtils.clamp(targetZ, marginZ, this.map.depth - marginZ);
    // Track elevation smoothly so climbing mountains & the high twisting sky staircase frames cleanly
    const clampedY = targetY * 0.96;

    this.desiredTarget.set(clampedX, clampedY, clampedZ);

    const speed = this.mode === 'skill_catchup' ? CATCHUP_SMOOTHING : FOLLOW_SMOOTHING;
    const alpha = 1 - Math.exp(-speed * dt);
    this.currentTarget.lerp(this.desiredTarget, alpha);

    if (this.mode === 'skill_catchup' && this.currentTarget.distanceTo(this.desiredTarget) < 0.08) {
      this.mode = 'follow';
    }

    this.applyCameraTransform();
  }

  /**
   * Projects a normalized device coordinate (-1..1) onto a horizontal plane at `planeY`
   * for future 360-degree mouse-aimed skills.
   */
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
  }
}
