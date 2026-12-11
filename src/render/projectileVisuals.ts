// Plain projectiles in flight and the ground rings that warn of an attack about to land.
import { HazardTelegraph, ProjectileState } from '../sim/types';
import { addBlackOutline } from './outline';
import { SkillVfx } from './skillVfx';
import * as THREE from 'three';

const PROJECTILE_COLORS: Record<ProjectileState['style'], number> = {
  arcane_bolt: 0x80caff,
  fireball: 0xff772c,
  arrow: 0xe2cb97,
  flame_arrow: 0xffa644,
  boss_fire: 0xff472a,
  storm_orb: 0xa594ff,
  dial_bolt: 0xffc86d,
  pearl_shot: 0xc5fff1,
  slime_glob: 0x52e06b,
  spore_orb: 0xc77dff,
  frost_shard: 0x72efdd,
  shadow_fang: 0x9d4edd,
  bone_javelin: 0xf1faee,
  magma_bolt: 0xff6b1a,
  cloud_bolt: 0x74c0fc,
  plasma_orb: 0xff3df2,
  star_antler: 0x3ef7ff,
  confetti_blast: 0xffe066,
  venom_arrow: 0x8ce99a,
  comet_arrow: 0xffd43b,
  ice_javelin: 0xd0f4ff,
};

export class ProjectileVisuals {
  private readonly projVisuals = new Map<string, THREE.Mesh>();
  private readonly hazardVisuals = new Map<string, THREE.Mesh>();
  private readonly projOrbGeo = new THREE.SphereGeometry(0.18, 6, 6);
  private readonly projArrowGeo = new THREE.BoxGeometry(0.55, 0.08, 0.08);

  constructor(private readonly scene: THREE.Scene) {}

  updateProjectiles(projs: readonly Readonly<ProjectileState>[]): void {
    const activeIds = new Set<string>();
    for (const p of projs) {
      if (SkillVfx.drawsProjectile(p.style)) continue; // the homing comet arrow and ice javelins have their own models
      activeIds.add(p.id);
      let mesh = this.projVisuals.get(p.id);
      if (!mesh) {
        const isArrow =
          p.style === 'bone_javelin' ||
          p.style === 'frost_shard' ||
          p.style === 'shadow_fang' ||
          p.style === 'star_antler';
        const color = PROJECTILE_COLORS[p.style];
        mesh = new THREE.Mesh(isArrow ? this.projArrowGeo : this.projOrbGeo, new THREE.MeshBasicMaterial({ color }));
        if (
          p.style === 'boss_fire' ||
          p.style === 'storm_orb' ||
          p.style === 'magma_bolt' ||
          p.style === 'plasma_orb' ||
          p.style === 'confetti_blast'
        ) {
          mesh.scale.setScalar(1.65);
        }
        addBlackOutline(mesh, 1.22, 1.22, 1.22);
        this.scene.add(mesh);
        this.projVisuals.set(p.id, mesh);
      }
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = -Math.atan2(p.vz, p.vx);
    }

    for (const [id, mesh] of this.projVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.projVisuals.delete(id);
      }
    }
  }

  updateHazards(hazards: readonly Readonly<HazardTelegraph>[]): void {
    const activeIds = new Set<string>();
    for (const h of hazards) {
      activeIds.add(h.id);
      let mesh = this.hazardVisuals.get(h.id);
      if (!mesh) {
        const geo = new THREE.RingGeometry(h.innerRadius ?? 0, h.radius, 48);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: h.color ?? 0xff2a2a,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.scene.add(mesh);
        this.hazardVisuals.set(h.id, mesh);
      }
      const progress = 1 - h.timer / h.maxTimer;
      mesh.position.set(h.x, h.y + 0.05, h.z);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + progress * 0.55;
    }

    for (const [id, mesh] of this.hazardVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.hazardVisuals.delete(id);
      }
    }
  }
}
