import * as THREE from 'three';
import { ParticlePool } from './particlePool';

interface PillarFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  baseRadius: number;
  maxRadius: number;
  baseOpacity: number;
}

interface HaloFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startY: number;
  riseSpeed: number;
  maxRadius: number;
}

export class LevelUpFx {
  private readonly pillars: PillarFx[] = [];
  private readonly halos: HaloFx[] = [];
  private readonly pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
  private readonly haloGeo = new THREE.RingGeometry(0.68, 1.0, 24);

  constructor(private readonly scene: THREE.Scene, private readonly particles: ParticlePool) {
    this.haloGeo.rotateX(-Math.PI / 2);
  }

  spawn(x: number, y: number, z: number, isRankUp = false): void {
    const scale = isRankUp ? 1.35 : 1.0;
    const groundY = Math.max(0.05, y);

    const pillarSpecs: ReadonlyArray<[radius: number, maxR: number, height: number, color: number, opacity: number, life: number]> = [
      [0.42 * scale, 1.15 * scale, 6.2 * scale, 0xffffff, 0.85, 0.72],
      [0.78 * scale, 2.05 * scale, 5.4 * scale, 0xffe066, 0.58, 0.96],
      [1.12 * scale, 2.75 * scale, 3.8 * scale, 0xffbe3b, 0.36, 1.12],
    ];
    for (const [baseRadius, maxRadius, height, color, baseOpacity, maxLife] of pillarSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: baseOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.pillarGeo, mat);
      mesh.position.set(x, groundY + height * 0.5, z);
      mesh.scale.set(baseRadius, height, baseRadius);
      this.scene.add(mesh);
      this.pillars.push({ mesh, life: 0, maxLife, baseRadius, maxRadius, baseOpacity });
    }

    const haloSpecs: ReadonlyArray<[offsetY: number, rise: number, maxR: number, color: number, life: number]> = [
      [0.08, 0.4, 3.1 * scale, 0xffffff, 0.65],
      [0.24, 2.3 * scale, 2.5 * scale, 0xffe066, 0.88],
      [0.45, 3.8 * scale, 2.0 * scale, 0xfff5c2, 0.98],
    ];
    for (const [offsetY, riseSpeed, maxRadius, color, maxLife] of haloSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.haloGeo, mat);
      mesh.position.set(x, groundY + offsetY, z);
      mesh.scale.setScalar(0.35);
      this.scene.add(mesh);
      this.halos.push({ mesh, life: 0, maxLife, startY: groundY + offsetY, riseSpeed, maxRadius });
    }

    const burstCount = Math.min(isRankUp ? 32 : 24, Math.max(0, 90 - this.particles.count));
    for (let i = 0; i < burstCount; i++) {
      const angle = (i / Math.max(1, burstCount)) * Math.PI * 2 + (i % 3) * 0.25;
      const radial = (0.75 + (i % 5) * 0.42) * scale;
      const color = i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xfff3b0 : 0xffd166;
      const mesh = this.particles.make(color);
      mesh.position.set(x + Math.cos(angle) * 0.35, groundY + 0.3 + (i % 4) * 0.35, z + Math.sin(angle) * 0.35);
      this.particles.launch(
        mesh,
        Math.cos(angle) * radial,
        3.6 + (i % 6) * 0.65,
        Math.sin(angle) * radial,
        0.72 + (i % 4) * 0.14,
      );
    }
  }

  update(dt: number): void {
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.pillars.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const r = p.baseRadius + (p.maxRadius - p.baseRadius) * easeOut;
      p.mesh.scale.x = r;
      p.mesh.scale.z = r;
      p.mesh.rotation.y += dt * 2.4;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.baseOpacity * (1 - t) * (1 - t * 0.35);
    }

    for (let i = this.halos.length - 1; i >= 0; i--) {
      const h = this.halos[i];
      h.life += dt;
      if (h.life >= h.maxLife) {
        this.scene.remove(h.mesh);
        (h.mesh.material as THREE.Material).dispose();
        this.halos.splice(i, 1);
        continue;
      }
      const t = h.life / h.maxLife;
      const ease = 1 - Math.pow(1 - t, 2.6);
      h.mesh.position.y = h.startY + h.riseSpeed * ease;
      h.mesh.scale.setScalar(0.35 + ease * h.maxRadius);
      (h.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.92;
    }
  }
}
