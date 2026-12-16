import { getRegionAmbience } from '../data/regionAmbience';
import { getTileAt } from '../sim/map';
import { GameMap, WorldSnapshot } from '../sim/types';
import { worldX, worldZ } from '../sim/worldLayout';
import { ParticlePool } from './particlePool';
import { WaterRockVisuals } from './waterRockVisuals';
import * as THREE from 'three';
export class Ambience {
  readonly swingingBells: THREE.Object3D[] = [];
  readonly windmillSails: THREE.Object3D[] = [];
  readonly floatingCrystals: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  readonly chestVisuals = new Map<string, { lidPivot: THREE.Group; glow: THREE.Mesh; opened: boolean }>();
  readonly breakableVisuals = new Map<string, THREE.Object3D>();
  private readonly activeBroken = new Set<string>();
  private readonly butterflies: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    angleOffset: number;
    radius: number;
    speed: number;
    heightOffset: number;
    flapSpeed: number;
    x: number;
    y: number;
    z: number;
  }> = [];
  private outdoors?:THREE.Group;
  private ambientParticleTimer = 0;
  private readonly waterRocks: WaterRockVisuals;
  constructor(private readonly particles: ParticlePool) {
    this.waterRocks = new WaterRockVisuals(this.particles);
  }
  buildButterflies(map:GameMap, outdoors: THREE.Group): void {
    this.outdoors=outdoors;this.waterRocks.map=map;
    const wingGeo = new THREE.PlaneGeometry(0.15, 0.13);
    const palette = [0xffe066, 0xff8fab, 0x74d7ff, 0xc77dff, 0xffb703, 0x80ed99];
    const wingMats = palette.map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    const habitats = [[201,154],[226,168],[207,239],[229,256],[296,249],[347,257],
      [418,255],[454,234],[52,310],[64,347],[156,328],[180,352],[244,312],[264,348]];
    for (const [index,[sourceX,sourceZ]] of habitats.entries()) {
      const x=worldX(sourceX,sourceZ),z=Math.floor(worldZ(sourceZ));
      const ground=getTileAt(map,Math.floor(x),z);
      if (!ground?.walkable) continue;
      for (let member=0;member<4;member++) {
      const i=index*4+member;
      const grp = new THREE.Group();
      const mat = wingMats[i % wingMats.length];
      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.position.set(-0.075, 0, 0);
      const rightWing = new THREE.Mesh(wingGeo, mat);
      rightWing.position.set(0.075, 0, 0);
      grp.add(leftWing, rightWing);
      grp.visible = false;

      this.butterflies.push({
        group: grp,
        leftWing,
        rightWing,
        angleOffset: (i / 18) * Math.PI * 2,
        x,y:ground.height,z,
        radius: 1.2 + member*.58,
        speed: 0.24 + (i % 4) * 0.08,
        heightOffset: 0.95 + (i % 4) * 0.42,
        flapSpeed: 15 + (i % 5) * 2.5,
      });
      }
    }
  }

  update(snapshot: WorldSnapshot, dt: number, t: number, reducedMotion: boolean): void {
    for (let i = 0; i < this.swingingBells.length; i++) this.swingingBells[i].rotation.x = Math.sin(t * 1.3 + i) * 0.3;
    for (const sail of this.windmillSails) {
      sail.rotation.z -= dt * 1.15;
    }
    for (const c of this.floatingCrystals) {
      c.mesh.rotation.y += dt * 1.45;
      c.mesh.position.y = c.baseY + Math.sin(t * 2.4 + c.phase) * 0.13;
    }
    const openedList = snapshot.player.journal.openedChests;
    if (openedList && openedList.length > 0) {
      for (const id of openedList) {
        const vis = this.chestVisuals.get(id);
        if (vis && !vis.opened) {
          vis.opened = true;
          vis.lidPivot.rotation.x = -1.25;
          vis.glow.visible = false;
        }
      }
    }

    const brokenIds = snapshot.brokenPropIds;
    if (brokenIds && (brokenIds.length > 0 || this.activeBroken.size > 0)) {
      const nextSet = new Set(brokenIds);
      for (const id of this.activeBroken) {
        if (!nextSet.has(id)) {
          const mesh = this.breakableVisuals.get(id);
          if (mesh) mesh.visible = true;
          this.activeBroken.delete(id);
        }
      }
      for (const id of nextSet) {
        if (!this.activeBroken.has(id)) {
          const mesh = this.breakableVisuals.get(id);
          if (mesh) mesh.visible = false;
          this.activeBroken.add(id);
        }
      }
    }

    for (const ev of snapshot.events) {
      if (ev.type === 'prop_shatter') {
        this.particles.spawnBurst(ev.x, ev.y, ev.z, 10, ev.kind === 'barrel' ? 0x9c6634 : 0xd49b57);
        this.particles.spawnBurst(ev.x, ev.y + 0.15, ev.z, 5, 0xf3d5a5);
      }
    }
    this.waterRocks.update(snapshot, this.outdoors, dt, t);

    const player = snapshot.player;
    const zoneId = snapshot.zone.id;

    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      b.group.visible = !snapshot.room && !snapshot.time.raining &&
        Math.abs(b.x-player.x)<28 && Math.abs(b.z-player.z)<28;
      if (!b.group.visible) {if(b.group.parent)b.group.removeFromParent();continue;}
      if(!b.group.parent)this.outdoors?.add(b.group);
      const a = b.angleOffset + t * b.speed;
      const bx = b.x + Math.cos(a) * b.radius + Math.sin(t * 1.1 + i) * .36;
      const bz = b.z + Math.sin(a) * b.radius + Math.cos(t * 0.9 + i) * .36;
      const by = b.y + b.heightOffset + Math.sin(t * 2.6 + i * 1.7) * 0.35;
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = -a;
      const flap = Math.sin(t * b.flapSpeed + i) * 0.95;
      b.leftWing.rotation.y = flap;
      b.rightWing.rotation.y = -flap;
    }

    if (snapshot.room || reducedMotion) return;
    const region = getRegionAmbience(zoneId);
    this.ambientParticleTimer += dt;
    if (this.ambientParticleTimer < region.spawnInterval || this.particles.count >= 74) return;
    this.ambientParticleTimer = 0;

    const isKiln = zoneId === 'vermilion-kilns';
    const colors = isKiln ? ([0xff7b00, 0xffd43b, 0xff9e44] as const) : region.moteColors;
    const roll = Math.random();
    const colorHex = roll < 0.45 ? colors[0] : roll < 0.78 ? colors[1] : colors[2];
    const lerpRange = (range: readonly [number, number]) => range[0] + Math.random() * (range[1] - range[0]);
    const vx = lerpRange(region.moteVx);
    const vy = isKiln ? 0.8 + Math.random() * 0.85 : lerpRange(region.moteVy);
    const vz = lerpRange(region.moteVz);
    const spawnY = player.y + (isKiln ? 0.25 + Math.random() * 1.2 : lerpRange(region.moteSpawnY));

    const mesh = this.particles.make(colorHex);
    mesh.position.set(
      player.x + (Math.random() - 0.5) * 20,
      spawnY,
      player.z + (Math.random() - 0.5) * 20,
    );
    this.particles.launch(mesh, vx, vy, vz, 1.75 + Math.random() * 0.85, 0);
  }
}
