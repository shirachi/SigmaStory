import {Creatures} from './jadeActors';
import { getMobFrameTexture, MobSpriteSet } from '../assets/mobSprites';
import { monsterSizes } from '../sim/mobSizes';
import { MobKind, MobState } from '../sim/types';
import { CAMERA_YAW, VERTICAL_SPRITE_SCALE } from './billboard';
import { applyImpactFlash, attachSpriteFlashShader, type FlashUniforms, setSpriteFlash } from './spriteFlashShader';
import * as THREE from 'three';

interface MobVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  flash: FlashUniforms;
  shadow: THREE.Mesh;
  glow?: THREE.Mesh;
  telegraph?: THREE.Mesh;
}

export class MobVisuals {
  private readonly mobVisuals = new Map<string, MobVisual>();
  private readonly enrageGlowGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  private readonly enrageGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff4a1a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  private readonly telegraphGeo = new THREE.RingGeometry(0.56, 0.96, 20).rotateX(-Math.PI / 2);
  private readonly telegraphMeleeMat = new THREE.MeshBasicMaterial({
    color: 0xff5233, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide,
  });
  private readonly telegraphCastMat = new THREE.MeshBasicMaterial({
    color: 0x74f2ff, transparent: true, opacity: 0.52, depthWrite: false, side: THREE.DoubleSide,
  });
  private readonly telegraphSpecialMat = new THREE.MeshBasicMaterial({
    color: 0xffd43b, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide,
  });
  private readonly mounted=new Set<MobVisual>();
  private readonly creatures:Creatures;
  constructor(private readonly scene: THREE.Scene, private readonly mobSprites: MobSpriteSet) {this.creatures=new Creatures(scene);}

  update(mobs: readonly Readonly<MobState>[], playerX: number, playerZ: number, elapsedTime: number): void {
    this.creatures.begin();
    const RENDER_RANGE = 24;
    for(const vis of this.mounted)vis.mesh.visible=false;
    const pulse = Math.sin(elapsedTime * 7);
    const fastPulse = 0.5 + 0.5 * Math.sin(elapsedTime * 30);
    this.enrageGlowMat.opacity = 0.28 + 0.14 * pulse;
    this.telegraphMeleeMat.opacity = 0.42 + 0.28 * fastPulse;
    this.telegraphCastMat.opacity = 0.38 + 0.24 * fastPulse;
    this.telegraphSpecialMat.opacity = 0.44 + 0.28 * fastPulse;
    for (const mob of mobs) {
      const inRange =
        mob.alive &&
        Math.abs(mob.x - playerX) <= RENDER_RANGE &&
        Math.abs(mob.z - playerZ) <= RENDER_RANGE;

      if (!inRange)continue;
      const vis=this.ensureMobVisual(mob);
      if(!this.mounted.has(vis)){
        this.mounted.add(vis);
        this.scene.add(vis.mesh,vis.shadow);
        if(vis.glow)this.scene.add(vis.glow);
        if(vis.telegraph)this.scene.add(vis.telegraph);
      }
      vis.mesh.visible = true;
      vis.shadow.visible = true;

      const tex = getMobFrameTexture(this.mobSprites, mob.kind, mob.state, mob.animTime, mob.grounded);
      if (vis.material.map !== tex) {
        vis.material.map = tex;
      }
      const windingUp = mob.state === 'windup' || mob.state === 'ranged' || mob.state === 'special';
      if (mob.hitFlashTimer > 0) {
        vis.material.color.setHex(0xffffff);
        applyImpactFlash(vis.flash, mob.hitFlashTimer, mob.hitKind);
      } else if ((mob.freezeTimer ?? 0) > 0) {
        vis.material.color.setHex(0x9beeff);
        setSpriteFlash(vis.flash, 0x74e8ff, 0.28);
      } else if (windingUp) {
        vis.material.color.setHex(0xffffff);
        const windColor = mob.state === 'windup' ? 0xff5233 : mob.state === 'ranged' ? 0x74f2ff : 0xffd43b;
        const urgency = Math.max(0.24, Math.min(0.66, 0.28 + 0.36 * fastPulse));
        setSpriteFlash(vis.flash, windColor, urgency);
      } else {
        vis.material.color.setHex(0xffffff);
        setSpriteFlash(vis.flash, 0xffffff, 0);
      }
      const roaring = (mob.phaseTimer ?? 0) > 0;
      const enraged = mob.isBoss && Boolean(mob.enraged);
      if (mob.hitFlashTimer <= 0 && (mob.freezeTimer ?? 0) <= 0 && !windingUp) {
        if (roaring) setSpriteFlash(vis.flash, 0xffc46b, 0.35);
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
      const hover=mob.kind==='chime_fiend'?.22+.13*Math.sin(elapsedTime*3.4+mob.x*.3):0;
      vis.mesh.position.set(mob.x, mob.y+hover, mob.z);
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

      if (windingUp || vis.telegraph) {
        if (!vis.telegraph) {
          vis.telegraph = new THREE.Mesh(this.telegraphGeo, this.telegraphMeleeMat);
          vis.telegraph.renderOrder = 2;
          this.scene.add(vis.telegraph);
        }
        vis.telegraph.visible = windingUp;
        if (windingUp) {
          vis.telegraph.material = mob.state === 'windup'
            ? this.telegraphMeleeMat
            : mob.state === 'ranged'
              ? this.telegraphCastMat
              : this.telegraphSpecialMat;
          const tr = (mob.radius + 0.52) * (0.94 + 0.16 * fastPulse);
          const lead = mob.state === 'windup' ? 0.35 : 0;
          vis.telegraph.position.set(
            mob.x + mob.attackDirX * lead,
            mob.groundY + 0.04,
            mob.z + mob.attackDirZ * lead,
          );
          vis.telegraph.scale.set(tr, 1, tr);
        }
      }

      const airH = Math.max(0, mob.y - mob.groundY);
      const sScale = Math.max(0.45, 1 - airH * 0.25);
      vis.shadow.position.set(mob.x, mob.groundY + 0.025, mob.z);
      vis.shadow.scale.set(sScale, 1, sScale * 0.78);
      this.creatures.show(mob,vis.mesh,elapsedTime,playerX,playerZ);
    }
    this.creatures.end(elapsedTime,mobs);
    for(const vis of this.mounted){
      if(vis.mesh.visible)continue;
      this.mounted.delete(vis);
      vis.mesh.removeFromParent();vis.shadow.removeFromParent();vis.glow?.removeFromParent();vis.telegraph?.removeFromParent();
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
      fault_maw:[2.65,1],chime_fiend:[2.45,1],bell_strigoi:[2.8,1],
      wave_ape:[3.75,1],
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
    const flash = attachSpriteFlashShader(material);
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.y = CAMERA_YAW;


    const shadowGeo = new THREE.CircleGeometry(mob.isBoss ? 0.78 : 0.36*monsterSizes[mob.size].scale, 14);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.38, depthWrite: false });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);


    const vis: MobVisual = { mesh, material, flash, shadow };
    this.mobVisuals.set(mob.id, vis);
    return vis;
  }
}
