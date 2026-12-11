// Monsters: each one's sprite, shadow, hit and boss tints, and the enraged boss's ground glow.
import { getMobFrameTexture, MobSpriteSet } from '../assets/mobSprites';
import { monsterSizes } from '../sim/mobSizes';
import { MobKind, MobState } from '../sim/types';
import { CAMERA_YAW, VERTICAL_SPRITE_SCALE } from './billboard';
import * as THREE from 'three';

interface MobVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
  /** Enraged-boss ground glow; shares one geometry + material across all bosses. */
  glow?: THREE.Mesh;
}

export class MobVisuals {
  private readonly mobVisuals = new Map<string, MobVisual>();
  private readonly enrageGlowGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  private readonly enrageGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff4a1a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  private lastMobList: readonly Readonly<MobState>[] | null = null;
  private lastMobCount = 0;

  constructor(private readonly scene: THREE.Scene, private readonly mobSprites: MobSpriteSet) {}

  update(mobs: readonly Readonly<MobState>[], playerX: number, playerZ: number, elapsedTime: number): void {
    const RENDER_RANGE = 24;
    // Switching between the outdoor and a room's monster list, or a room fight ending, leaves visuals
    // whose mobs are no longer listed: hide them all; the loop below shows the listed ones again.
    if (mobs !== this.lastMobList || mobs.length < this.lastMobCount) {
      for (const vis of this.mobVisuals.values()) {
        vis.mesh.visible = vis.shadow.visible = false;
        if (vis.glow) vis.glow.visible = false;
      }
    }
    this.lastMobList = mobs;
    this.lastMobCount = mobs.length;
    const pulse = Math.sin(elapsedTime * 7);
    this.enrageGlowMat.opacity = 0.28 + 0.14 * pulse;
    for (const mob of mobs) {
      const inRange =
        mob.alive &&
        Math.abs(mob.x - playerX) <= RENDER_RANGE &&
        Math.abs(mob.z - playerZ) <= RENDER_RANGE;

      if (!inRange) {
        const existing = this.mobVisuals.get(mob.id);
        if (existing) {
          existing.mesh.visible = false;
          existing.shadow.visible = false;
          if (existing.glow) existing.glow.visible = false;
        }
        continue;
      }

      const vis = this.ensureMobVisual(mob);
      vis.mesh.visible = true;
      vis.shadow.visible = true;

      const tex = getMobFrameTexture(this.mobSprites, mob.kind, mob.state, mob.animTime, mob.grounded);
      if (vis.material.map !== tex) {
        vis.material.map = tex;
      }
      const tintHex =
        mob.hitFlashTimer > 0
          ? 0xff9b9b
          : (mob.freezeTimer ?? 0) > 0
            ? 0x74e8ff
            : mob.state === 'special'
              ? 0xffe082
              : mob.state === 'ranged'
                ? 0xb8f2ff
              : 0xffffff;
      vis.material.color.setHex(tintHex);
      const roaring = (mob.phaseTimer ?? 0) > 0;
      const enraged = mob.isBoss && Boolean(mob.enraged);
      if (mob.hitFlashTimer <= 0 && (mob.freezeTimer ?? 0) <= 0) {
        // Phase roar flashes gold; enraged bosses burn a pulsing red-orange (no new materials).
        if (roaring) vis.material.color.setHex(0xffc46b);
        else if (enraged) vis.material.color.setRGB(1, 0.5 + 0.12 * pulse, 0.3 + 0.1 * pulse);
      }

      const flip = mob.facingLeft ? -1 : 1;
      let sx = 1;
      let sy = 1;
      if (mob.state === 'dash') {
        sx = 1.2;
        sy = 0.85;
      } else if (mob.state === 'windup' || mob.state === 'ranged' || mob.state === 'special') {
        sx = 1.12;
        sy = 0.88;
      } else if (!mob.grounded) {
        sx = 0.9;
        sy = 1.12;
      }
      if (roaring) {
        sx *= 1.14 + 0.05 * Math.sin(elapsedTime * 38);
        sy *= 1.1;
      } else if (enraged) {
        const swell = 1 + 0.05 * pulse;
        sx *= swell;
        sy *= swell;
      }
      vis.mesh.position.set(mob.x, mob.y, mob.z);
      vis.mesh.scale.set(flip * sx, sy, 1);
      if (enraged || vis.glow) {
        if (!vis.glow) {
          vis.glow = new THREE.Mesh(this.enrageGlowGeo, this.enrageGlowMat);
          vis.glow.renderOrder = 1;
          this.scene.add(vis.glow);
        }
        vis.glow.visible = enraged;
        if (enraged) {
          const r = (mob.radius + 0.9) * (1 + 0.1 * pulse);
          vis.glow.position.set(mob.x, mob.groundY + 0.035, mob.z);
          vis.glow.scale.set(r, 1, r);
        }
      }

      const airH = Math.max(0, mob.y - mob.groundY);
      const sScale = Math.max(0.45, 1 - airH * 0.25);
      vis.shadow.position.set(mob.x, mob.groundY + 0.025, mob.z);
      vis.shadow.scale.set(sScale, 1, sScale * 0.78);
    }
  }

  private ensureMobVisual(mob: Readonly<MobState>): MobVisual {
    const existing = this.mobVisuals.get(mob.id);
    if (existing) return existing;

    const sizes: Record<MobKind, [number, number]> = {
      healing_pillar:[1.28,44/36],
      slime: [1.05, 28 / 32],
      snow_slime: [1.16, 28 / 32],
      goblin: [1.16, 36 / 32],
      snow_goblin: [1.26, 36 / 32],
      mushroom: [1.12, 1.0],
      bat: [1.15, 28 / 32],
      frost_wolf: [1.45, 32 / 36],
      skeleton: [1.28, 38 / 32],
      magma_golem: [1.65, 42 / 40],
      ignis_rex: [2.55, 56 / 52],
      cloud_zombie: [1.28, 38 / 32],
      cloud_slime: [1.38, 32 / 40],
      cloud_colossus: [2.95, 60 / 64],
      tide_crab: [1.75, 60 / 64],
      reef_lancer: [1.9, 60 / 64],
      brine_seer: [1.8, 60 / 64],
      reed_heron: [1.6,60/64],
      bamboo_marten: [1.5,60/64],
      tea_hare: [1.4,60/64],
      cinder_gecko: [1.65,60/64],
      bell_crane: [1.9,60/64],
      kilnmaster: [3.4,60/64],
      bell_keeper: [3.5,60/64],
      pearl_regent: [3.25, 60 / 64],
      dial_wisp: [1.55, 60 / 64],
      brass_knight: [2.05, 60 / 64],
      eclipse_moth: [2.1, 60 / 64],
      last_astronomer: [3.45, 60 / 64],
      plasma_fiend: [1.55, 40 / 36],
      space_reindeer: [1.75, 42 / 40],
      clown_astronaut: [1.65, 42 / 36],
      crag_hopper: [1.65, 38 / 40],
      hollow_goblin: [1.26, 36 / 32],
      xenon_octopus: [4.2, 56 / 56],
      hotdog_dog: [1.7, 32 / 40],
      hotdog_knight: [1.8, 48 / 40],
      hotdog_dragon: [2.6, 52 / 60],
      frank_king: [4.0, 64 / 64],
      rimebound_yaroslav: [2.75, 56 / 48],
    };
    const [baseWidth, aspect] = sizes[mob.kind];
    const w=baseWidth*monsterSizes[mob.size].scale;
    const h = w * aspect * VERTICAL_SPRITE_SCALE;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);

    const material = new THREE.MeshBasicMaterial({
      map: this.mobSprites[mob.kind].idle,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.y = CAMERA_YAW;
    this.scene.add(mesh);

    const shadowGeo = new THREE.CircleGeometry(mob.isBoss ? 0.78 : 0.36*monsterSizes[mob.size].scale, 14);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.38, depthWrite: false });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.scene.add(shadow);

    const vis: MobVisual = { mesh, material, shadow };
    this.mobVisuals.set(mob.id, vis);
    return vis;
  }
}
