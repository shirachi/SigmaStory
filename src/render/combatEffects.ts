import { canvasToPixelTexture, createPixelSurface, px } from '../assets/pixelArt';
import { LevelUpFx } from './levelUpFx';
import { ParticlePool } from './particlePool';
import * as THREE from 'three';

interface SlashVfx {
  mesh: THREE.Mesh;
  dirX: number;
  dirZ: number;
  baseX: number;
  baseZ: number;
  life: number;
  maxLife: number;
  isFlaming: boolean;
}

interface RingVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
  driftX?: number;
  driftZ?: number;
}

interface LineVfx {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

function createSlashArcTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - 10) / 16;
      const dy = (y - 16) / 14;
      const r = Math.hypot(dx, dy);
      const innerR = Math.hypot((x - 4) / 14, dy);
      if (x >= 10 && r <= 1.0 && innerR >= 0.84) {
        px(ctx, x, y, 1, 1, r >= 0.82 ? '#ffffff' : r >= 0.68 ? '#b8e8ff' : '#5cb8ff');
      }
    }
  }
  return canvasToPixelTexture(canvas);
}

function createFlamingSlashTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(48, 48);
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const dx = (x - 14) / 26;
      const dy = (y - 24) / 22;
      const r = Math.hypot(dx, dy);
      const innerR = Math.hypot((x - 6) / 22, dy);
      const wave = Math.sin(y * 0.7 + x * 0.35) * 0.05;
      if (x >= 14 && r <= 1.0 + wave && innerR >= 0.74) {
        px(
          ctx,
          x,
          y,
          1,
          1,
          r >= 0.84 ? '#fff9c4' : r >= 0.7 ? '#ff9f1c' : r >= 0.55 ? '#ff5400' : '#c1121f',
        );
      }
    }
  }
  return canvasToPixelTexture(canvas);
}

import {acquire,release} from './castPool';
import {quality} from './combatBudget';
export class CombatEffects {
  private readonly template=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide});
  private readonly ring=new THREE.RingGeometry(.65,1,20).rotateX(-Math.PI/2);
  private readonly boost=new THREE.RingGeometry(.32,.58,16);
  private readonly slashEffects: SlashVfx[] = [];
  private readonly ringEffects: RingVfx[] = [];
  private readonly lineEffects: LineVfx[] = [];
  private readonly laserBeams: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];
  private readonly slashTexture = createSlashArcTexture();
  private readonly flamingSlashTexture = createFlamingSlashTexture();
  private readonly slashGeo = new THREE.PlaneGeometry(2.88, 2.88);
  private readonly flamingSlashGeo = new THREE.PlaneGeometry(5.3, 5.3);
  private readonly levelUpFx: LevelUpFx;

  constructor(private readonly scene: THREE.Scene, private readonly particles: ParticlePool) {
    this.slashGeo.rotateX(-Math.PI / 2);
    this.flamingSlashGeo.rotateX(-Math.PI / 2);
    this.levelUpFx = new LevelUpFx(scene, particles);
  }

  update(dt: number): void {
    this.updateSlashEffects(dt);
    this.updateRingEffects(dt);
    this.updateLineEffects(dt);
    this.updateLaserBeams(dt);
    this.levelUpFx.update(dt);
  }

  spawnLevelUpBurst(x: number, y: number, z: number, isRankUp = false): void {
    this.levelUpFx.spawn(x, y, z, isRankUp);
  }

  spawnSlashArc(x: number, y: number, z: number, angle: number, isFlaming: boolean, reach = 2.76): void {
    const mesh=acquire(isFlaming?this.flamingSlashGeo:this.slashGeo,this.template);
    mesh.material.map=isFlaming?this.flamingSlashTexture:this.slashTexture;
    const baseReach = isFlaming ? 4.76 : 2.76;
    const sizeScale = Math.max(0.55, reach / baseReach);
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const offsetDist = (isFlaming ? 1.84 : 1.12) * sizeScale;
    const baseX = x + dirX * offsetDist;
    const baseZ = z + dirZ * offsetDist;
    mesh.position.set(baseX, y + (isFlaming ? 0.08 : 0.02), baseZ);
    mesh.rotation.y = -angle;
    mesh.userData.sizeScale = sizeScale;
    this.scene.add(mesh);
    this.slashEffects.push({ mesh, dirX, dirZ, baseX, baseZ, life: 0, maxLife: isFlaming ? 0.28 : 0.18, isFlaming });
  }

  spawnDoubleJumpBoost(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    color: number,
  ): void {
    const behindX = x - dirX * 0.45;
    const behindZ = z - dirZ * 0.45;
    const mesh=acquire(this.boost,this.template);
    mesh.material.color.setHex(color);
    mesh.position.set(behindX, y + 0.25, behindZ);
    mesh.rotation.y = Math.atan2(dirX, dirZ);
    this.scene.add(mesh);
    this.ringEffects.push({
      mesh,
      life: 0,
      maxLife: 0.3,
      maxRadius: 1.55,
      driftX: -dirX * 1.4,
      driftZ: -dirZ * 1.4,
    });

    this.spawnRingVfx(behindX, y, behindZ, 1.1, 0xffffff);

    if (this.particles.count <= 90) {
      for (let i = 0; i < 10; i++) {
        const spread = (Math.random() - 0.5) * 0.8;
        const speed = 2.6 + Math.random() * 2.4;
        const a = Math.atan2(-dirZ, -dirX) + spread;
        const pMesh = this.particles.make(i % 2 === 0 ? color : 0xffffff);
        pMesh.position.set(behindX, y + 0.1 + Math.random() * 0.35, behindZ);
        this.particles.launch(pMesh, Math.cos(a) * speed, 0.4 + Math.random() * 1.1, Math.sin(a) * speed, 0.28 + Math.random() * 0.14);
      }
    }
  }

  spawnRingVfx(x: number, y: number, z: number, maxRadius: number, color: number): void {
    const mesh=acquire(this.ring,this.template);
    mesh.material.color.setHex(color);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.ringEffects.push({ mesh, life: 0, maxLife: 0.34, maxRadius });
  }

  spawnChainLine(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color = 0x90e0ef): void {
    const pts: THREE.Vector3[] = [];
    const segs = Math.min(18,Math.max(6,Math.ceil(Math.hypot(x2-x1,z2-z1)*1.9)));
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i > 0 && i < segs ? (Math.random() - 0.5) * 0.45 : 0;
      pts.push(new THREE.Vector3(x1 + (x2 - x1) * t + jitter, y1 + (y2 - y1) * t + Math.abs(jitter), z1 + (z2 - z1) * t - jitter));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.lineEffects.push({ line, life: 0, maxLife: 0.22 });
    for(let i=2;i<segs-1;i+=4){
      const fork=pts[i], next=pts[i+1], s=i%3?1:-1;
      const end=new THREE.Vector3(fork.x+(x2-x1)*.14+s*.31,fork.y+.3,fork.z+(z2-z1)*.09-s*.4);
      const branch=new THREE.Line(new THREE.BufferGeometry().setFromPoints([fork,new THREE.Vector3(next.x+s*.12,next.y+.19,next.z),end]),
        new THREE.LineBasicMaterial({color:0xf0ecff,transparent:true}));
      this.scene.add(branch);this.lineEffects.push({line:branch,life:0,maxLife:.13});
    }
  }

  spawnAlienLaserBeam(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = Math.max(0.1, dir.length());
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    for (const [radius, color, maxLife] of [
      [0.24, 0xff2ef5, 0.36],
      [0.1, 0xe8ffff, 0.28],
    ] as Array<[number, number, number]>) {
      const cylGeo = new THREE.CylinderGeometry(radius, radius, len, 6);
      const cylMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(cylGeo, cylMat);
      beam.position.copy(mid);
      beam.quaternion.copy(quat);
      this.scene.add(beam);
      this.laserBeams.push({ mesh: beam, life: 0, maxLife });
    }

    const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    const line = new THREE.Line(lineGeo, lineMat);
    this.scene.add(line);
    this.lineEffects.push({ line, life: 0, maxLife: 0.36 });
  }

  private updateSlashEffects(dt: number): void {
    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const fx = this.slashEffects[i];
      fx.life += dt;
      if (fx.life >= fx.maxLife) {
        this.scene.remove(fx.mesh);
        release(fx.mesh);
        this.slashEffects.splice(i, 1);
        continue;
      }
      const t = fx.life / fx.maxLife;
      const sizeScale = (fx.mesh.userData.sizeScale as number | undefined) ?? 1;
      const slide = t * (fx.isFlaming ? 0.72 : 0.4) * sizeScale;
      fx.mesh.position.x = fx.baseX + fx.dirX * slide;
      fx.mesh.position.z = fx.baseZ + fx.dirZ * slide;
      const scale = (0.9 + t * (fx.isFlaming ? 0.22 : 0.14)) * sizeScale;
      fx.mesh.scale.set(scale, 1, scale);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.96*quality.effects;
    }
  }

  private updateRingEffects(dt: number): void {
    for (let i = this.ringEffects.length - 1; i >= 0; i--) {
      const r = this.ringEffects[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        release(r.mesh);
        this.ringEffects.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      if (r.driftX) r.mesh.position.x += r.driftX * dt;
      if (r.driftZ) r.mesh.position.z += r.driftZ * dt;
      r.mesh.scale.setScalar(0.2 + t * r.maxRadius);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88*quality.effects;
    }
  }

  private updateLineEffects(dt: number): void {
    for (let i = this.lineEffects.length - 1; i >= 0; i--) {
      const l = this.lineEffects[i];
      l.life += dt;
      if (l.life >= l.maxLife) {
        this.scene.remove(l.line);
        l.line.geometry.dispose();
        (l.line.material as THREE.Material).dispose();
        this.lineEffects.splice(i, 1);
        continue;
      }
      (l.line.material as THREE.LineBasicMaterial).opacity = 1 - l.life / l.maxLife;
    }
  }

  private updateLaserBeams(dt: number): void {
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      const b = this.laserBeams[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.laserBeams.splice(i, 1);
        continue;
      }
      const remain = 1 - b.life / b.maxLife;
      b.mesh.scale.set(0.35 + remain * 0.9, 1, 0.35 + remain * 0.9);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = remain * 0.96;
    }
  }
}
