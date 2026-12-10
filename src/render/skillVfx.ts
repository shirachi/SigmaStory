import * as THREE from 'three';
import { CLASS_SKILLS_TIER3 } from '../data/items';
import { WING_CHARGE_TIME } from '../sim/player';
import type { PlayerState, SimEvent, SummonState } from '../sim/types';

/** Spawns one capped particle in the renderer's shared particle pool. */
export type SparkFn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life: number, gravity: number) => void;
/** Spawns an expanding ground ring. */
export type RingFn = (x: number, y: number, z: number, radius: number, color: number) => void;

interface FadeFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  kind: 'thrust' | 'blade' | 'wave';
  angle: number;
  /** Blade sweep: start and end yaw offsets; thrust and wave: travel distance. */
  from: number;
  to: number;
  baseX: number;
  baseZ: number;
  reach: number;
}

interface FallingArrow {
  mesh: THREE.Mesh;
  delay: number;
  floorY: number;
  impact: boolean;
}

const MAX_FADE_FX = 40;
const MAX_FALLING_ARROWS = 32;
const ARROWS_PER_RING = 14;
const UNIT_X = new THREE.Vector3(1, 0, 0);
const BEAM_REACH = CLASS_SKILLS_TIER3.Mage[0].reach;

/**
 * Visuals for the 3rd job skills. Persistent meshes (Aether Beam, wing swords, ice spirits) are built once and only
 * moved each frame; one-shot effects reuse shared geometries and clone a material only to fade it out.
 */
export class SkillVfx {
  private readonly outlineMat = new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.BackSide });
  // Blade and thrust geometry run along +X from the origin (the hilt), so scale.x is the reach.
  private readonly bladeGeo = new THREE.BoxGeometry(1, 0.1, 0.34).translate(0.5, 0, 0);
  private readonly thrustGeo = new THREE.BoxGeometry(1, 0.09, 0.14).translate(0.5, 0, 0);
  private readonly waveGeo = new THREE.BoxGeometry(0.35, 0.95, 1);
  private readonly fallingArrowGeo = new THREE.BoxGeometry(0.08, 0.7, 0.08);
  private readonly beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  private readonly spiritGeo = new THREE.OctahedronGeometry(0.3, 0);
  private readonly spiritCoreGeo = new THREE.OctahedronGeometry(0.14, 0);

  private readonly bladeMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0.95 });
  private readonly thrustMat = new THREE.MeshBasicMaterial({ color: 0xf1f7ff, transparent: true, opacity: 0.95, depthWrite: false });
  private readonly waveMat = new THREE.MeshBasicMaterial({ color: 0x4dabf7, transparent: true, opacity: 0.75, depthWrite: false });
  private readonly arrowMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  private readonly spiritMat = new THREE.MeshBasicMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.9 });
  private readonly spiritCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  private readonly beamCore: THREE.Mesh;
  private readonly beamHalo: THREE.Mesh;
  private readonly wingGroup = new THREE.Group();
  private readonly wings: THREE.Mesh[] = [];
  private readonly spirits = new Map<string, THREE.Group>();
  private readonly fx: FadeFx[] = [];
  private readonly arrows: FallingArrow[] = [];
  private readonly arrowPool: THREE.Mesh[] = [];

  constructor(private readonly scene: THREE.Scene, private readonly spark: SparkFn, private readonly ring: RingFn) {
    this.beamHalo = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({
      color: 0xb197fc, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.beamCore = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: 0xf3f0ff, transparent: true, opacity: 0.95 }));
    this.beamHalo.visible = this.beamCore.visible = false;
    scene.add(this.beamHalo, this.beamCore);

    // Two great swords raised behind the Warrior like wings: hilts at the shoulders, blades up, back and outward.
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(this.bladeGeo, this.bladeMat);
      const outline = new THREE.Mesh(this.bladeGeo, this.outlineMat);
      outline.position.x = -0.02;
      outline.scale.set(1.04, 1.5, 1.25);
      blade.add(outline);
      blade.position.set(-0.3, 0.15, side * 0.28);
      blade.quaternion.setFromUnitVectors(UNIT_X, new THREE.Vector3(-0.45, 0.78, side * 0.55).normalize());
      this.wings.push(blade);
      this.wingGroup.add(blade);
    }
    this.wingGroup.visible = false;
    scene.add(this.wingGroup);
  }

  handle(ev: SimEvent): void {
    switch (ev.type) {
      case 'thrust':
        this.addFade('thrust', this.thrustMat, this.thrustGeo, ev.x, ev.y, ev.z, ev.angle, 0, 0, ev.reach, 0.13);
        this.spark(ev.x + Math.cos(ev.angle) * ev.reach, ev.y, ev.z + Math.sin(ev.angle) * ev.reach,
          Math.cos(ev.angle) * 3, 1.2, Math.sin(ev.angle) * 3, 0xffffff, 0.2, 4);
        break;
      case 'ember_storm': {
        // Embers drift up off the cleave's arc: gold, orange and white-hot.
        for (let i = 0; i < 9; i++) {
          const a = ev.angle + (i / 8 - 0.5) * 2.4;
          const r = ev.reach * (0.55 + (i % 3) * 0.17);
          const color = i % 3 === 0 ? 0xfff3b0 : i % 3 === 1 ? 0xffb703 : 0xff5400;
          this.spark(ev.x + Math.cos(a) * r, ev.y, ev.z + Math.sin(a) * r,
            Math.cos(a) * 1.4, 1.8 + (i % 4) * 0.5, Math.sin(a) * 1.4, color, 0.55, -1.2);
        }
        break;
      }
      case 'scissor_slash':
        // Two blades sweep in from wide angles and cross in front of the hero like scissors.
        for (const side of [-1, 1]) {
          this.addFade('blade', this.bladeMat, this.bladeGeo, ev.x, ev.y + side * 0.06, ev.z, ev.angle, side * 1.35, -side * 0.18, ev.reach, 0.3);
        }
        for (let i = 0; i < 8; i++) {
          const a = ev.angle + (i / 7 - 0.5) * 1.4;
          const r = ev.reach * 0.6;
          this.spark(ev.x + Math.cos(a) * r, ev.y, ev.z + Math.sin(a) * r, Math.cos(a) * 2.5, 2.2, Math.sin(a) * 2.5,
            i % 2 ? 0xffd166 : 0xff5400, 0.45, 3);
        }
        break;
      case 'tidal_wave':
        this.addFade('wave', this.waveMat, this.waveGeo, ev.x, ev.y + 0.35, ev.z, ev.angle, 0.6, ev.reach, ev.reach, 0.38);
        this.ring(ev.x + Math.cos(ev.angle) * ev.reach * 0.6, ev.y, ev.z + Math.sin(ev.angle) * ev.reach * 0.6, ev.reach * 0.55, 0x74c0fc);
        break;
      case 'arrow_ring':
        this.ring(ev.x, ev.y, ev.z, ev.radius, 0xffe066);
        for (let i = 0; i < ARROWS_PER_RING && this.arrows.length < MAX_FALLING_ARROWS; i++) {
          // Golden-angle scatter fills the disc evenly; the outer ones trace its rim.
          const r = ev.radius * (i < 8 ? 0.95 : Math.sqrt((i - 7) / 7) * 0.8);
          const a = i * 2.39996;
          const mesh = this.arrowPool.pop() ?? new THREE.Mesh(this.fallingArrowGeo, this.arrowMat);
          mesh.position.set(ev.x + Math.cos(a) * r, ev.y + 5.5 + (i % 3) * 0.6, ev.z + Math.sin(a) * r);
          mesh.visible = true;
          this.scene.add(mesh);
          this.arrows.push({ mesh, delay: (i % 5) * 0.04, floorY: ev.y, impact: false });
        }
        break;
      case 'affliction_fx':
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1;
          this.spark(ev.x + Math.cos(a) * 0.2, ev.y, ev.z + Math.sin(a) * 0.2, Math.cos(a) * 0.4, 1.3, Math.sin(a) * 0.4, ev.color, 0.5, -0.6);
        }
        break;
      default:
        break;
    }
  }

  update(player: Readonly<PlayerState>, summons: readonly Readonly<SummonState>[], dt: number, time: number): void {
    this.updateBeam(player, dt, time);
    this.updateWings(player, time);
    this.updateSpirits(summons, dt, time);
    this.updateFades(dt);
    this.updateArrows(dt);
  }

  private addFade(kind: FadeFx['kind'], mat: THREE.MeshBasicMaterial, geo: THREE.BufferGeometry, x: number, y: number, z: number,
    angle: number, from: number, to: number, reach: number, maxLife: number): void {
    if (this.fx.length >= MAX_FADE_FX) return;
    const mesh = new THREE.Mesh(geo, mat.clone());
    mesh.position.set(x, y, z);
    mesh.rotation.y = -angle;
    this.scene.add(mesh);
    this.fx.push({ mesh, life: 0, maxLife, kind, angle, from, to, baseX: x, baseZ: z, reach });
  }

  private updateFades(dt: number): void {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life += dt;
      const mat = f.mesh.material as THREE.MeshBasicMaterial;
      if (f.life >= f.maxLife) {
        this.scene.remove(f.mesh);
        mat.dispose();
        this.fx.splice(i, 1);
        continue;
      }
      const t = f.life / f.maxLife;
      if (f.kind === 'thrust') {
        // The blade shoots out to full reach in the first 40% and then fades.
        f.mesh.scale.set(f.reach * Math.min(1, 0.35 + t * 1.6), 1, 1 - t * 0.5);
        mat.opacity = 0.95 * (1 - t);
      } else if (f.kind === 'blade') {
        const sweep = Math.min(1, t / 0.55);
        const eased = 1 - (1 - sweep) * (1 - sweep);
        f.mesh.rotation.y = -(f.angle + f.from + (f.to - f.from) * eased);
        f.mesh.scale.set(f.reach, 1.6, 2.4);
        mat.opacity = t < 0.55 ? 0.95 : 0.95 * (1 - (t - 0.55) / 0.45);
      } else {
        const d = f.from + (f.to - f.from) * t;
        f.mesh.position.x = f.baseX + Math.cos(f.angle) * d;
        f.mesh.position.z = f.baseZ + Math.sin(f.angle) * d;
        f.mesh.scale.set(1, 1 - t * 0.4, 1.2 + d * 1.5);
        mat.opacity = 0.75 * (1 - t);
      }
    }
  }

  private updateArrows(dt: number): void {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      if (a.delay > 0) {
        a.delay -= dt;
        continue;
      }
      a.mesh.position.y -= 24 * dt;
      if (a.mesh.position.y > a.floorY + 0.3) continue;
      if (!a.impact && i % 3 === 0) {
        this.spark(a.mesh.position.x, a.floorY + 0.15, a.mesh.position.z, 0, 1.6, 0, 0xffe066, 0.25, 6);
      }
      this.scene.remove(a.mesh);
      this.arrowPool.push(a.mesh);
      this.arrows.splice(i, 1);
    }
  }

  private updateBeam(player: Readonly<PlayerState>, dt: number, time: number): void {
    const lit = player.className === 'Mage' && player.jobTier === 3 && player.beamTimer > 0 && !player.dead;
    this.beamCore.visible = this.beamHalo.visible = lit;
    if (!lit) return;
    const dx = Math.cos(player.beamAngle);
    const dz = Math.sin(player.beamAngle);
    const x = player.x + dx * 0.45;
    const y = player.y + 0.8;
    const z = player.z + dz * 0.45;
    const pulse = 1 + Math.sin(time * 38) * 0.18;
    this.placeBeam(this.beamCore, x, y, z, player.beamAngle, 0.075 * pulse);
    this.placeBeam(this.beamHalo, x, y, z, player.beamAngle, 0.21 * pulse);
    // A thin trickle of sparks along the beam (well under the particle cap).
    if (Math.random() < dt * 24) {
      const d = Math.random() * BEAM_REACH;
      this.spark(x + dx * d, y, z + dz * d, (Math.random() - 0.5) * 0.8, 0.9, (Math.random() - 0.5) * 0.8, 0xd0bfff, 0.3, 1);
    }
  }

  private placeBeam(mesh: THREE.Mesh, x: number, y: number, z: number, angle: number, radius: number): void {
    mesh.position.set(x, y, z);
    mesh.rotation.y = -angle;
    mesh.scale.set(BEAM_REACH, radius, radius);
  }

  private updateWings(player: Readonly<PlayerState>, time: number): void {
    const strike = player.pendingStrike;
    const charging = player.className === 'Warrior' && player.jobTier === 3 && player.lastSkillSlot === 3 &&
      strike !== null && strike.pulse === undefined && player.attackAnimTimer > 0 && !player.dead;
    this.wingGroup.visible = charging;
    if (!charging || !strike) return;
    const progress = Math.min(1, Math.max(0, 1 - strike.delay / WING_CHARGE_TIME));
    this.wingGroup.position.set(player.x, player.y + 0.85, player.z);
    this.wingGroup.rotation.y = -player.lastAttackAngle;
    const length = 1.2 + progress * 1.6;
    for (const wing of this.wings) wing.scale.set(length, 1.4, 1.4);
    this.bladeMat.color.setHex(progress > 0.85 && Math.sin(time * 60) > 0 ? 0xffffff : 0xffe8a3);
  }

  private updateSpirits(summons: readonly Readonly<SummonState>[], dt: number, time: number): void {
    for (const s of summons) {
      let group = this.spirits.get(s.id);
      if (!group) {
        group = new THREE.Group();
        const body = new THREE.Mesh(this.spiritGeo, this.spiritMat);
        const outline = new THREE.Mesh(this.spiritGeo, this.outlineMat);
        outline.scale.setScalar(1.18);
        body.add(outline);
        group.add(body, new THREE.Mesh(this.spiritCoreGeo, this.spiritCoreMat));
        this.scene.add(group);
        this.spirits.set(s.id, group);
      }
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = time * 2.4;
      // Fade out over the last second of its life.
      group.scale.setScalar(s.life < 1 ? 0.4 + s.life * 0.6 : 1);
      if (Math.random() < dt * 10) {
        this.spark(s.x, s.y - 0.2, s.z, (Math.random() - 0.5) * 0.6, -0.4, (Math.random() - 0.5) * 0.6, 0xe0fbff, 0.4, 0.5);
      }
    }
    if (this.spirits.size === summons.length) return;
    for (const [id, group] of this.spirits) {
      if (summons.some((s) => s.id === id)) continue;
      this.scene.remove(group);
      this.spirits.delete(id);
    }
  }
}
