import * as THREE from 'three';
import type { RockSize, WorldSnapshot } from '../sim/types';
import { addBlackOutline } from './outline';
import { ParticlePool } from './particlePool';

import { waterRings } from './waterRings';
import type { GameMap } from '../sim/types';

interface PlumeFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  baseY: number;
  maxHeight: number;
  baseRadius: number;
}

const ROCK_RENDER_RANGE = 32;

export class WaterRockVisuals {
  private readonly root = new THREE.Group();
  private readonly rockGeo = new THREE.DodecahedronGeometry(1, 0);
  private readonly rockMat = new THREE.MeshLambertMaterial({ color: 0x7e8a96 });
  map?: GameMap;
  private readonly plumeGeo = new THREE.CylinderGeometry(0.32, 0.72, 1.0, 12, 1, true);
  private readonly groundPool: THREE.Mesh[] = [];
  private readonly thrownPool: THREE.Mesh[] = [];
  private readonly heldMesh: THREE.Mesh;
  private readonly ripples: ReturnType<typeof waterRings>[] = [];
  private readonly plumes: PlumeFx[] = [];
  private mounted = false;

  constructor(private readonly particles: ParticlePool) {
    this.rockGeo.scale(1.12, 0.78, 0.96);
    this.heldMesh = this.makeRockMesh();
    this.heldMesh.visible = false;
    this.root.add(this.heldMesh);
  }

  private makeRockMesh(): THREE.Mesh {
    const mesh = new THREE.Mesh(this.rockGeo, this.rockMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addBlackOutline(mesh, 1.12, 1.12, 1.12);
    return mesh;
  }

  private ensureMounted(parent: THREE.Group): void {
    if (this.mounted) return;
    parent.add(this.root);
    this.mounted = true;
  }

  private spawnWaterSplash(x: number, y: number, z: number, size: RockSize): void {
    const scale = size === 'giant' ? 2.55 : size === 'head' ? 1.55 : 0.95;
    if (this.map) {
      const rings = waterRings(this.map,x,y,z,scale);
      this.root.add(rings);
      this.ripples.push(rings);
    }

    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const plumeMesh = new THREE.Mesh(this.plumeGeo, plumeMat);
    plumeMesh.position.set(x, y + 0.1, z);
    this.root.add(plumeMesh);
    this.plumes.push({
      mesh: plumeMesh,
      mat: plumeMat,
      age: 0,
      life: 0.42 + scale * 0.12,
      baseY: y,
      maxHeight: 1.55 * scale,
      baseRadius: 0.48 * scale,
    });

    const drops = size === 'giant' ? 32 : size === 'head' ? 20 : 12;
    for (let i = 0; i < drops; i++) {
      const ang = (i / drops) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (1.1 + Math.random() * 2.4) * Math.sqrt(scale);
      const vy = (3.4 + Math.random() * 3.8) * Math.sqrt(scale);
      const col = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0x9ef0ff : 0x4cc9f0;
      this.particles.spawnSpark(
        x + Math.cos(ang) * 0.2 * scale,
        y + 0.12,
        z + Math.sin(ang) * 0.2 * scale,
        Math.cos(ang) * spd,
        vy,
        Math.sin(ang) * spd,
        col,
        0.48 + Math.random() * 0.32,
        15.5,
      );
    }
  }

  update(snapshot: WorldSnapshot, outdoors: THREE.Group | undefined, dt: number, t: number): void {
    if (!outdoors) return;
    this.ensureMounted(outdoors);
    const hide = Boolean(snapshot.room);
    this.root.visible = !hide;
    if (hide) return;

    const { player, renderPos } = snapshot;
    const rocks = snapshot.waterRocks ?? [];
    let used = 0;
    for (let i = 0; i < rocks.length; i++) {
      const rock = rocks[i];
      if (rock.pickedUp) continue;
      if (Math.abs(rock.x - player.x) > ROCK_RENDER_RANGE || Math.abs(rock.z - player.z) > ROCK_RENDER_RANGE) continue;
      let mesh = this.groundPool[used];
      if (!mesh) {
        mesh = this.makeRockMesh();
        this.groundPool.push(mesh);
        this.root.add(mesh);
      }
      mesh.visible = true;
      mesh.position.set(rock.x, rock.y + rock.radius * 0.62, rock.z);
      mesh.rotation.set(0, rock.rotationY, 0);
      mesh.scale.setScalar(rock.radius);
      used++;
    }
    for (let i = used; i < this.groundPool.length; i++) {
      this.groundPool[i].visible = false;
    }

    const held = snapshot.heldRock;
    if (held) {
      this.heldMesh.visible = true;
      const bob = Math.sin(t * 4.2) * 0.12;
      const orbitX = Math.cos(t * 1.4) * 0.14 + 0.78;
      const orbitZ = Math.sin(t * 1.4) * 0.14 - 0.28;
      this.heldMesh.position.set(renderPos.x + orbitX, renderPos.y + 1.25 + held.radius * 0.45 + bob, renderPos.z + orbitZ);
      this.heldMesh.rotation.set(t * 0.7, t * 1.2, 0);
      this.heldMesh.scale.setScalar(held.radius);
    } else {
      this.heldMesh.visible = false;
    }

    const thrown = snapshot.thrownRocks ?? [];
    for (let i = 0; i < thrown.length; i++) {
      const tr = thrown[i];
      let mesh = this.thrownPool[i];
      if (!mesh) {
        mesh = this.makeRockMesh();
        this.thrownPool.push(mesh);
        this.root.add(mesh);
      }
      mesh.visible = true;
      mesh.position.set(tr.x, tr.y, tr.z);
      mesh.rotation.set(tr.spin, tr.spin * 0.7, 0);
      mesh.scale.setScalar(tr.radius);
    }
    for (let i = thrown.length; i < this.thrownPool.length; i++) {
      this.thrownPool[i].visible = false;
    }

    for (const ev of snapshot.events) {
      if (ev.type !== 'rock_splash') continue;
      if (ev.inWater) {
        this.spawnWaterSplash(ev.x, ev.y, ev.z, ev.size);
      } else {
        this.particles.spawnBurst(ev.x, ev.y + 0.1, ev.z, ev.size === 'giant' ? 12 : 6, 0xc7b89c);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      const age = r.material.uniforms.age;
      age.value += dt;
      if (age.value >= 1.88) {
        r.removeFromParent();
        r.geometry.dispose();
        r.material.dispose();
        this.ripples.splice(i, 1);
      }
    }

    for (let i = this.plumes.length - 1; i >= 0; i--) {
      const p = this.plumes[i];
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        p.mesh.removeFromParent();
        p.mat.dispose();
        this.plumes.splice(i, 1);
        continue;
      }
      const arc = Math.sin(u * Math.PI);
      const h = Math.max(0.08, p.maxHeight * arc);
      const w = p.baseRadius * (0.7 + u * 1.15);
      p.mesh.scale.set(w, h, w);
      p.mesh.position.y = p.baseY + h * 0.5;
      p.mat.opacity = (1 - u) * 0.84;
    }
  }
}
