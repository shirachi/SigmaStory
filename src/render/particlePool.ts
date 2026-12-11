// Small square particles (sparks, embers, dust, drifting petals), capped at about 90 alive.
import * as THREE from 'three';

interface DustParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity?: number;
}

export class ParticlePool {
  private readonly particles: DustParticle[] = [];
  private readonly particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private readonly particleMat = new THREE.MeshBasicMaterial({ color: 0xeef2d8, transparent: true, opacity: 0.85 });

  constructor(private readonly scene: THREE.Scene) {}

  get count(): number {
    return this.particles.length;
  }

  /** One particle with an explicit velocity (skill embers, beam sparks); respects the 90-particle combat cap. */
  spawnSpark(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life: number, gravity: number): void {
    if (this.particles.length >= 90) return;
    const mat = this.particleMat.clone();
    mat.color.setHex(color);
    const mesh = new THREE.Mesh(this.particleGeo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.particles.push({ mesh, vx, vy, vz, life: 0, maxLife: life, gravity });
  }

  /** A particle that is not in the world yet: callers check `count`, place it, then launch it. */
  make(color: number): THREE.Mesh {
    const mat = this.particleMat.clone();
    mat.color.setHex(color);
    return new THREE.Mesh(this.particleGeo, mat);
  }

  launch(mesh: THREE.Mesh, vx: number, vy: number, vz: number, life: number, gravity?: number): void {
    this.scene.add(mesh);
    this.particles.push({ mesh, vx, vy, vz, life: 0, maxLife: life, gravity });
  }

  spawnBurst(x: number, y: number, z: number, count: number, colorHex: number): void {
    if (this.particles.length > 90) return;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 1.4 + Math.random() * 2.0;
      const mat = this.particleMat.clone();
      mat.color.setHex(colorHex);
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * speed,
        vy: 1.6 + Math.random() * 2.0,
        vz: Math.sin(a) * speed,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.16,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= (p.gravity ?? 5.0) * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(t);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.85;
    }
  }
}
