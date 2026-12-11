// The world's idle motion: bells, windmills, crystals, opened chests, butterflies and each biome's drifting motes.
import { getTileAt } from '../sim/map';
import { GameMap, WorldSnapshot } from '../sim/types';
import { worldX, worldZ } from '../sim/worldLayout';
import { ParticlePool } from './particlePool';
import * as THREE from 'three';

export class Ambience {
  /** Filled in as the props are built. */
  readonly swingingBells: THREE.Object3D[] = [];
  readonly windmillSails: THREE.Object3D[] = [];
  readonly floatingCrystals: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  readonly chestVisuals = new Map<string, { lidPivot: THREE.Group; glow: THREE.Mesh; opened: boolean }>();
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
  private ambientParticleTimer = 0;

  constructor(private readonly particles: ParticlePool) {}

  buildButterflies(map:GameMap, outdoors: THREE.Group): void {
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
      outdoors.add(grp);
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
    // The Dusk Orrery's golden bell rocks on its beam.
    for (let i = 0; i < this.swingingBells.length; i++) this.swingingBells[i].rotation.x = Math.sin(t * 1.3 + i) * 0.3;
    // Rotate windmill sails smoothly
    for (const sail of this.windmillSails) {
      sail.rotation.z -= dt * 1.15;
    }
    // Bob & spin glowing shrine crystals & alien beacons
    for (const c of this.floatingCrystals) {
      c.mesh.rotation.y += dt * 1.45;
      c.mesh.position.y = c.baseY + Math.sin(t * 2.4 + c.phase) * 0.13;
    }
    // Visually open looted treasure chests!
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

    const player = snapshot.player;
    const zoneId = snapshot.zone.id;

    // Animated pixel butterflies fluttering across meadows, towns & gardens!
    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      b.group.visible = !snapshot.room && !snapshot.time.raining &&
        Math.abs(b.x-player.x)<28 && Math.abs(b.z-player.z)<28;
      if (!b.group.visible) continue;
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

    // Biome & Town-correlated ambient particles (lightweight & strictly capped for 140+ FPS!)
    if (snapshot.room || reducedMotion) return;
    this.ambientParticleTimer += dt;
    if (this.ambientParticleTimer < 0.17 || this.particles.count > 74) return;
    this.ambientParticleTimer = 0;

    let colorHex = 0xffe066;
    let vx = (Math.random() - 0.5) * 0.7;
    let vy = 0.25 + Math.random() * 0.35;
    let vz = (Math.random() - 0.5) * 0.7;
    let spawnY = player.y + 0.6 + Math.random() * 2.4;

    if (zoneId === 'havenbrook-town' || zoneId === 'training-meadow' || zoneId === 'cloudstep-tea') {
      // Drifting blossom petals & warm sunlit motes
      const pick = Math.random();
      colorHex = pick < 0.45 ? 0xffb3c6 : pick < 0.75 ? 0xffe066 : 0xffffff;
      vx = 0.45 + Math.random() * 0.55;
      vy = -0.35 - Math.random() * 0.35;
      vz = 0.25 + Math.random() * 0.4;
      spawnY = player.y + 2.8 + Math.random() * 2.2;
    } else if (zoneId === 'frostpeak-mountains' || zoneId === 'glacier-ridge') {
      // Gently falling Alpine snowflakes
      colorHex = Math.random() < 0.65 ? 0xf0f8ff : 0xbce6ff;
      vx = -0.4 - Math.random() * 0.45;
      vy = -0.85 - Math.random() * 0.55;
      vz = 0.3 + Math.random() * 0.4;
      spawnY = player.y + 3.8 + Math.random() * 2.0;
    } else if (zoneId === 'obsidian-cinderlands' || zoneId === 'inferno-caldera' || zoneId === 'vermilion-kilns') {
      // Rising volcanic embers & kiln sparks
      colorHex = Math.random() < 0.5 ? 0xff7b00 : 0xffd43b;
      vx = (Math.random() - 0.5) * 0.8;
      vy = 0.85 + Math.random() * 0.9;
      vz = (Math.random() - 0.5) * 0.8;
      spawnY = player.y + 0.2 + Math.random() * 1.2;
    } else if (zoneId === 'whispering-woods' || zoneId === 'kingfisher-grove' || zoneId === 'reed-ferry' || zoneId === 'eastern-wilds') {
      // Glowing forest fireflies & jade pollen
      colorHex = Math.random() < 0.6 ? 0xd8f5a2 : 0xffe066;
      vx = (Math.random() - 0.5) * 0.65;
      vy = (Math.random() - 0.3) * 0.45;
      vz = (Math.random() - 0.5) * 0.65;
    } else if (zoneId === 'aethermoor-ruins' || zoneId === 'storm-sanctuary' || zoneId === 'brineglass-reach') {
      // Shimmering sky-mist & brine spray wisps
      colorHex = Math.random() < 0.55 ? 0xb8eaff : 0xeef8ff;
      vx = 0.7 + Math.random() * 0.7;
      vy = 0.15 + Math.random() * 0.3;
      vz = (Math.random() - 0.5) * 0.5;
    } else if (zoneId === 'dusk-orrery' || zoneId === 'lantern-pagoda') {
      // Twinkling starlight gold & twilight motes
      colorHex = Math.random() < 0.6 ? 0xffd97d : 0xc792ea;
      vx = (Math.random() - 0.5) * 0.45;
      vy = 0.35 + Math.random() * 0.45;
      vz = (Math.random() - 0.5) * 0.45;
    } else if (zoneId === 'xenon-expanse') {
      // Rising neon plasma sparks
      colorHex = Math.random() < 0.5 ? 0xff3df2 : 0x3ef7ff;
      vx = (Math.random() - 0.5) * 0.9;
      vy = 0.9 + Math.random() * 0.8;
      vz = (Math.random() - 0.5) * 0.9;
      spawnY = player.y + 0.3 + Math.random() * 1.4;
    }

    const mesh = this.particles.make(colorHex);
    mesh.position.set(
      player.x + (Math.random() - 0.5) * 20,
      spawnY,
      player.z + (Math.random() - 0.5) * 20,
    );
    this.particles.launch(mesh, vx, vy, vz, 1.7 + Math.random() * 0.8, 0);
  }
}
