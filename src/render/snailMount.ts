// The Giant Snail: the model, and its walk-on, riding and dismissal animations.
import { SNAIL_DISMOUNT_ANIM_TIME, SNAIL_MOUNT_ANIM_TIME } from '../sim/player';
import { PlayerState } from '../sim/types';
import { CameraController } from './camera';
import { addBlackOutline } from './outline';
import * as THREE from 'three';

export class SnailMount {
  private readonly snailMountGroup = new THREE.Group();
  private readonly snailHeadlights = new THREE.Group();

  constructor(
    private readonly scene: THREE.Scene,
    /** The hero's billboard, lifted onto the saddle while riding. */
    private readonly playerBillboardPivot: THREE.Group,
    private readonly cameraController: CameraController,
  ) {
    this.buildSnailMount();
  }

  private buildSnailMount(): void {
    // Chunky 32-bit pixel-outlined 3D Giant Snail Mount!
    const bodyMat = new THREE.MeshLambertMaterial({ color: '#8ce9d8' });
    const bellyMat = new THREE.MeshLambertMaterial({ color: '#d8f9f0' });
    const shellMat = new THREE.MeshLambertMaterial({ color: '#e69f3a' });
    const swirlMat = new THREE.MeshLambertMaterial({ color: '#b5671d' });
    const saddleMat = new THREE.MeshLambertMaterial({ color: '#d9483b' });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#141720' });

    // Plump sliding snail foot/body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.05), bodyMat);
    body.position.set(0, 0.24, 0);
    body.castShadow = true;
    addBlackOutline(body, 1.06, 1.1, 1.05);
    this.snailMountGroup.add(body);

    const belly = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 2.15), bellyMat);
    belly.position.set(0, 0.09, 0);
    this.snailMountGroup.add(belly);

    // Big iconic spiral snail shell on back!
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.92, 10), shellMat);
    shell.rotation.z = Math.PI / 2;
    shell.position.set(0, 0.96, -0.22);
    shell.castShadow = true;
    addBlackOutline(shell, 1.06, 1.06, 1.06);
    this.snailMountGroup.add(shell);

    const swirl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.98, 8), swirlMat);
    swirl.rotation.z = Math.PI / 2;
    swirl.position.set(0, 0.96, -0.22);
    this.snailMountGroup.add(swirl);

    // Cozy crimson saddle pad atop the shell
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.76), saddleMat);
    saddle.position.set(0, 1.56, -0.15);
    addBlackOutline(saddle, 1.08, 1.15, 1.08);
    this.snailMountGroup.add(saddle);

    // Cute front head & twin bobbing eyestalks!
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.65), bodyMat);
    head.position.set(0, 0.52, 0.95);
    addBlackOutline(head, 1.08, 1.08, 1.08);
    this.snailMountGroup.add(head);

    const headlightLens = new THREE.BoxGeometry(0.12, 0.1, 0.025);
    const headlightGlow = new THREE.MeshBasicMaterial({ color: 0xffecaa });
    for (const sx of [-0.26, 0.26]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 6), bodyMat);
      stalk.position.set(sx, 0.98, 1.12);
      stalk.rotation.x = 0.25;
      addBlackOutline(stalk, 1.2, 1.05, 1.2);
      this.snailMountGroup.add(stalk);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), eyeMat);
      eye.position.set(sx, 1.25, 1.22);
      addBlackOutline(eye, 1.14, 1.14, 1.14);
      this.snailMountGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), pupilMat);
      pupil.position.set(sx, 1.25, 1.36);
      this.snailMountGroup.add(pupil);

      const lens = new THREE.Mesh(headlightLens, headlightGlow);
      lens.position.set(sx, 1.25, 1.414);
      const spotlight = new THREE.SpotLight(0xffecc1, 54, 10, 0.2, 0.5, 2);
      spotlight.position.copy(lens.position);
      spotlight.target.position.set(sx * 3.2, -0.55, 7.5);
      this.snailHeadlights.add(lens, spotlight, spotlight.target);
    }

    this.snailHeadlights.visible = false;
    this.snailMountGroup.add(this.snailHeadlights);
    this.snailMountGroup.visible = false;
    this.scene.add(this.snailMountGroup);
  }

  update(player: Readonly<PlayerState>, at: Readonly<{ x: number; y: number; z: number }>, night: boolean, elapsedTime: number): void {
    const state = player.mountState;
    this.snailHeadlights.visible = night && state === 'riding';
    if (state === 'none') {
      this.snailMountGroup.visible = false;
      this.playerBillboardPivot.position.y = 0;
      return;
    }

    this.snailMountGroup.visible = true;
    // Screen-right world unit vector for our +45° isometric camera: (+cos45, -sin45)
    const rightX = Math.SQRT1_2;
    const rightZ = -Math.SQRT1_2;
    const duration = state === 'dismissing' ? SNAIL_DISMOUNT_ANIM_TIME : SNAIL_MOUNT_ANIM_TIME;
    const t = THREE.MathUtils.clamp(1 - player.mountAnimTimer / duration, 0, 1);
    const edgeDistance = this.cameraController.camera.right + 3;

    if (state === 'summoning') {
      const leap = THREE.MathUtils.clamp((t - 0.23) / 0.77, 0, 1);
      const offset = -edgeDistance * (1 - leap);
      this.snailMountGroup.position.set(
        at.x + rightX * offset,
        at.y + 2.35 * 4 * leap * (1 - leap),
        at.z + rightZ * offset,
      );
      this.snailMountGroup.rotation.set(0.22 * Math.sin(leap * Math.PI * 2), Math.atan2(rightX, rightZ), 0, 'YXZ');
      this.playerBillboardPivot.position.y = 0.96 * THREE.MathUtils.smoothstep(leap, 0.78, 1);
    } else if (state === 'riding') {
      const bob = Math.sin(elapsedTime * 7.5) * 0.06;
      this.snailMountGroup.position.set(at.x, at.y + bob, at.z);
      this.snailMountGroup.rotation.set(0, Math.atan2(Math.cos(player.facingAngle), Math.sin(player.facingAngle)), 0);
      this.playerBillboardPivot.position.y = 0.96 + bob;
    } else {
      // Dismounting: player hops off while the Giant Snail zooms off toward the RIGHT side of the screen!
      const ease = t * t;
      const offset = edgeDistance * ease;
      this.snailMountGroup.position.set(
        at.x + rightX * offset,
        player.groundY + Math.abs(Math.sin(t * Math.PI * 3)) * 0.16,
        at.z + rightZ * offset,
      );
      this.snailMountGroup.rotation.y = Math.atan2(rightX, rightZ);
      this.playerBillboardPivot.position.y = 0;
    }
  }
}
