import { animateEarth } from './roomScenery';
import { regionalBuildingGeometry } from './regionalBuildings';
import { isTallLandmark, placeLandmarkGeometry } from './placeLandmarks';
import { COURTYARD_MATERIAL, courtyardPropGeometry } from './courtyardArt';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRoomScenery } from './roomScenery';
import { WorldWeather } from './worldWeather';
import { regionalScenery } from './regionScenery';
import { batchStaticProps } from './staticBatches';
import { buildGoldenBell } from './placeProps';
import { pizzaPropGeometry } from './pizzaArt';
import * as THREE from 'three';
import { createClassSpriteSheets, createCustomHeroSheet, HeroSpriteSheet } from '../assets/classSprites';
import { currentHeroPose, FRAME_HEIGHT, FRAME_WIDTH, SOLE } from '../assets/heroAnimation';
import { createMobSprites, createNpcTexture } from '../assets/mobSprites';
import { createTileTextures, TileTextureSet } from '../assets/tileTextures';
import {
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  CoreSlot,
  EquippedGear,
  GameMap,
  PlayerClass,
  SimEvent,
  WorldSnapshot,
  vectorToDirection8,
} from '../sim/types';
import { Ambience } from './ambience';
import { CameraController } from './camera';
import { CombatEffects } from './combatEffects';
import { DropVisuals } from './dropVisuals';
import { addBlackOutline, OUTLINE_MAT } from './outline';
import { GateVisuals } from './gateVisuals';
import { MobVisuals } from './mobVisuals';
import { ParticlePool } from './particlePool';
import { ProjectileVisuals } from './projectileVisuals';
import { SkillVfx } from './skillVfx';
import { SnailMount } from './snailMount';
import { PondMeshes } from './pondMeshes';
import { buildTerrain } from './terrain';
import { PROP_CHUNK, WorldChunks } from './worldChunks';
import { TrainingDummies } from './trainingDummies';
import { CAMERA_YAW, VERTICAL_SPRITE_SCALE } from './billboard';
import { buildNatureProp } from './props/nature';
import { createPropKit, PropWorld } from './props/propKit';
import { buildBuildingProp } from './props/buildings';
import { buildRuinOrAlienProp } from './props/ruinsAndAliens';

export class GameRenderer {
  private readonly outdoors = new THREE.Group();
  private readonly roomScenes = new Map<string,THREE.Group>();
  private activeRoom: string | null = null;
  private readonly projected = new THREE.Vector3();
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly cameraController: CameraController;
  readonly classSprites: Record<PlayerClass, HeroSpriteSheet>;

  private activeClass: PlayerClass = 'Warrior';
  private activeAppearance?: CharacterAppearance;
  private readonly activeGear: Pick<EquippedGear, CoreSlot> = { weapon: null, helmet: null, armor: null, boots: null, accessory: null };
  private activeCustomSheet: HeroSpriteSheet | null = null;
  private onPortraitChanged?: (url: string) => void;
  private pixelScale = 2.0;
  private customResW: number | null = null;
  private customResH: number | null = null;
  private screenShakeEnabled = true;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private cameraLockTimer = 0;

  private readonly tiles: TileTextureSet;
  private readonly sun: THREE.DirectionalLight;
  private readonly ambient: THREE.HemisphereLight;
  private readonly weather = new WorldWeather();
  private readonly flameFlashLight: THREE.PointLight;
  private readonly playerGroup = new THREE.Group();
  private readonly playerBillboardPivot = new THREE.Group();
  private readonly snailMount: SnailMount;
  private readonly playerMesh: THREE.Mesh;
  private readonly playerShadow: THREE.Mesh;
  private readonly particles: ParticlePool;
  private readonly effects: CombatEffects;
  private readonly ambience: Ambience;
  private readonly drops: DropVisuals;
  private readonly ponds: PondMeshes;
  private readonly chunks: WorldChunks;
  private readonly gates: GateVisuals;
  private readonly shots: ProjectileVisuals;
  private readonly mobs: MobVisuals;
  private readonly dummies = new TrainingDummies();
  /** Which residents of the shown room are standing (an encounter swaps them), as an id list. */
  private lastRoomNpcs = '';
  private shadowAnchorX = Infinity;
  private shadowAnchorY = Infinity;
  private shadowAnchorZ = Infinity;
  private shadowMinute = -1;
  private readonly npcMeshes: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];
  private readonly skillVfx: SkillVfx;

  private landingTimer = 0;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private flameFlashTimer = 0;
  private elapsedTime = 0;

  constructor(canvas: HTMLCanvasElement, private readonly map: GameMap) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.applyPixelSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#182538');

    this.cameraController = new CameraController(map, window.innerWidth, window.innerHeight);

    const hemi = new THREE.HemisphereLight(0xfff5e0, 0x3b5370, 1.2);
    this.ambient = hemi;
    this.scene.add(hemi,this.weather.rain);

    const sun = new THREE.DirectionalLight(0xffecc9, 1.32);
    sun.position.set(map.spawn.x + 8, 24, map.spawn.z + 9);
    sun.target.position.set(map.spawn.x, 0, map.spawn.z);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 768;
    sun.shadow.mapSize.height = 768;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 55;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.001;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;

    this.particles = new ParticlePool(this.scene);
    this.effects = new CombatEffects(this.scene, this.particles);
    this.ambience = new Ambience(this.particles);
    this.ponds = new PondMeshes(this.particles);
    this.chunks = new WorldChunks(this.outdoors);
    this.drops = new DropVisuals(this.scene);
    this.gates = new GateVisuals(this.renderer);
    this.shots = new ProjectileVisuals(this.scene);
    this.tiles = createTileTextures();
    this.mobs = new MobVisuals(this.scene, createMobSprites());
    this.classSprites = createClassSpriteSheets();

    this.scene.add(this.outdoors);
    buildTerrain(map, this.tiles, this.chunks, this.ponds);
    this.buildProps(map);
    this.buildNpcs(map);
    this.ambience.buildButterflies(map, this.outdoors);
    this.snailMount = new SnailMount(this.scene, this.playerBillboardPivot, this.cameraController);

    const spriteW = 2.66;
    const spriteH = spriteW * (FRAME_HEIGHT / FRAME_WIDTH) * VERTICAL_SPRITE_SCALE;
    const spriteGeo = new THREE.PlaneGeometry(spriteW, spriteH);
    spriteGeo.translate(0, spriteH * (SOLE / FRAME_HEIGHT - 0.5), 0);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: this.classSprites.Warrior.texture,
      transparent: true,
      alphaTest: 0.5,
    });
    this.playerMesh = new THREE.Mesh(spriteGeo, spriteMat);
    this.playerBillboardPivot.rotation.y = CAMERA_YAW;
    this.playerBillboardPivot.add(this.playerMesh);
    this.playerGroup.add(this.playerBillboardPivot);

    this.flameFlashLight = new THREE.PointLight(0xff7b00, 0, 9.0, 1.3);
    this.flameFlashLight.position.set(0, 1.0, 0.25);
    this.playerGroup.add(this.flameFlashLight);
    this.scene.add(this.playerGroup);

    const shadowGeo = new THREE.CircleGeometry(0.36, 14);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0b121c,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.playerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.scene.add(this.playerShadow);
    this.skillVfx = new SkillVfx(
      this.scene,
      (x, y, z, vx, vy, vz, color, life, gravity) => this.particles.spawnSpark(x, y, z, vx, vy, vz, color, life, gravity),
      (x, y, z, radius, color) => this.effects.spawnRingVfx(x, y, z, radius, color),
    );
  }

  setPortraitChangeHook(cb: (url: string) => void): void {
    this.onPortraitChanged = cb;
  }

  setPlayerClass(cls: PlayerClass): void {
    this.syncPlayerVisual(cls, this.activeAppearance ?? DEFAULT_APPEARANCE, this.activeGear);
  }

  /** Runs every frame: compares class, look and the five gear ids, and rebakes the atlas only when one changes. */
  syncPlayerVisual(cls: PlayerClass, appearance: CharacterAppearance, equipped: Readonly<Pick<EquippedGear, CoreSlot>>): void {
    const gear = this.activeGear, prev = this.activeAppearance;
    if (this.activeClass === cls && prev && prev.skinColor === appearance.skinColor && prev.hairStyle === appearance.hairStyle &&
      prev.hairColor === appearance.hairColor && prev.build === appearance.build && gear.weapon === equipped.weapon &&
      gear.helmet === equipped.helmet && gear.armor === equipped.armor && gear.boots === equipped.boots &&
      gear.accessory === equipped.accessory) return;
    this.activeAppearance = { ...appearance };
    gear.weapon = equipped.weapon; gear.helmet = equipped.helmet; gear.armor = equipped.armor;
    gear.boots = equipped.boots; gear.accessory = equipped.accessory;
    this.activeClass = cls;
    this.activeCustomSheet?.texture.dispose();
    this.activeCustomSheet = createCustomHeroSheet(cls, appearance, gear);
    const sheet = this.activeCustomSheet ?? this.classSprites[cls];
    const mat = this.playerMesh.material as THREE.MeshBasicMaterial;
    mat.map = sheet.texture;
    mat.needsUpdate = true;
    this.onPortraitChanged?.(sheet.portraitDataUrl);
  }

  setPixelScale(scale: number): void {
    this.pixelScale = Math.max(1, Math.min(3.5, scale));
    this.applyPixelSize(window.innerWidth, window.innerHeight);
  }

  setResolution(width: number | null, height: number | null): void {
    this.customResW = width && width >= 320 ? Math.round(width) : null;
    this.customResH = height && height >= 240 ? Math.round(height) : null;
    this.applyPixelSize(window.innerWidth, window.innerHeight);
    this.cameraController.resize(window.innerWidth, window.innerHeight);
  }

  setShadowsEnabled(enabled: boolean): void {
    this.renderer.shadowMap.enabled = enabled;
    this.sun.castShadow = enabled;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setScreenShakeEnabled(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
  }

  private applyPixelSize(width: number, height: number): void {
    const baseW = this.customResW ?? width;
    const baseH = this.customResH ?? height;
    this.renderer.setSize(
      Math.max(1, Math.floor(baseW / this.pixelScale)),
      Math.max(1, Math.floor(baseH / this.pixelScale)),
      false,
    );
  }

  resize(width: number, height: number): void {
    this.applyPixelSize(width, height);
    this.cameraController.resize(width, height);
  }

  worldToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = this.projected.set(x, y, z).project(this.cameraController.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  render(snapshot: WorldSnapshot, dt: number): void {
    const roomId = snapshot.room?.id ?? null;
    if (roomId !== this.activeRoom) {
      this.outdoors.visible = !roomId;
      for (const group of this.roomScenes.values()) group.visible = false;
      if (roomId) {
        let group = this.roomScenes.get(roomId);
        if (!group) {
          group = createRoomScenery(this.map.houses.find(h => h.id === roomId)!);
          this.roomScenes.set(roomId,group);
          this.scene.add(group);
        }
        group.visible = true;
      }
      this.cameraController.snap(snapshot.player.x,snapshot.player.y,snapshot.player.z);
      this.renderer.shadowMap.needsUpdate = true;
      this.activeRoom = roomId;
      this.lastRoomNpcs = '';
    }
    if (snapshot.room) {
      if (snapshot.room.id === 'sand_keep') animateEarth(this.roomScenes.get(snapshot.room.id)!, snapshot.earthRoutine ?? 0);
      const present = snapshot.room.npcs.map(n => n.id).join(',');
      if (present !== this.lastRoomNpcs) {
        this.lastRoomNpcs = present;
        const ids = new Set(snapshot.room.npcs.map(n => n.id));
        this.roomScenes.get(snapshot.room.id)?.traverse(o => {
          if (o.userData.npcId) o.visible = ids.has(o.userData.npcId);
        });
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.elapsedTime += dt;
    const { player, events } = snapshot;
    const rp = snapshot.renderPos;

    this.gates.update(snapshot, dt);

    this.syncPlayerVisual(player.className, player.appearance, player.equipped);

    for (const ev of events) {
      this.handleEvent(ev);
    }

    // Anti-dizzy movement-skill camera lock release timer
    if (this.cameraLockTimer > 0) {
      this.cameraLockTimer -= dt;
      if (this.cameraLockTimer <= 0) {
        this.cameraController.releaseMovementSkillLock();
      }
    }

    const sheet = this.activeCustomSheet ?? this.classSprites[this.activeClass];
    let facing = player.facing;
    if (player.attackAnimTimer > 0) {
      const dx = Math.cos(player.lastAttackAngle), dz = Math.sin(player.lastAttackAngle);
      facing = vectorToDirection8(dx - dz, dx + dz, facing);
    }
    sheet.setFrame(facing, currentHeroPose(player, this.landingTimer, this.reducedMotion.matches));
    this.landingTimer = Math.max(0, this.landingTimer - dt);
    const playerMat = this.playerMesh.material as THREE.MeshBasicMaterial;
    if (player.hitFlashTimer > 0) playerMat.color.setHex(0xff7b7b);
    else if (player.buffTimer > 0) playerMat.color.setHex(0xfff0b8);
    else if (player.attackAnimTimer > 0 && player.lastAttackStyle === 'flaming') playerMat.color.setHex(0xffe0a8);
    else playerMat.color.setHex(0xffffff);

    this.playerGroup.position.set(rp.x, rp.y, rp.z);
    this.snailMount.update(player, rp, snapshot.time.night && !snapshot.room, this.elapsedTime);

    if (this.flameFlashTimer > 0) {
      this.flameFlashTimer = Math.max(0, this.flameFlashTimer - dt);
      this.flameFlashLight.intensity = (this.flameFlashTimer / 0.28) * 4.2;
    } else {
      this.flameFlashLight.intensity = 0;
    }

    const airHeight = Math.max(0, rp.y - player.groundY);
    const shadowScale = Math.max(0.42, 1 - airHeight * 0.24);
    this.playerShadow.position.set(rp.x, player.groundY + 0.025, rp.z);
    this.playerShadow.scale.set(shadowScale, 1, shadowScale * 0.78);
    (this.playerShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.14, 0.42 - airHeight * 0.12);

    this.ponds.update(player, dt, this.elapsedTime);

    this.particles.update(dt);
    this.effects.update(dt);
    this.dummies.update(dt);
    this.chunks.update(player.x, player.z);
    this.mobs.update(snapshot.mobs, player.x, player.z, this.elapsedTime);
    this.drops.update(snapshot.drops, this.elapsedTime);
    this.shots.updateProjectiles(snapshot.projectiles);
    this.skillVfx.update(player, snapshot.summons, snapshot.projectiles, dt, this.elapsedTime);
    this.shots.updateHazards(snapshot.hazards);
    this.ambience.update(snapshot, dt, this.elapsedTime, this.reducedMotion.matches);

    // Subtle lively idle breathing on Town NPCs
    for (const n of this.npcMeshes) {
      n.mesh.visible=!roomId && Math.abs(n.mesh.position.x-player.x)<23 && Math.abs(n.mesh.position.z-player.z)<23;
      if(!n.mesh.visible)continue;
      const breath = 1 + Math.sin(this.elapsedTime * 2.4 + n.phase) * 0.025;
      n.mesh.scale.set(1, breath, 1);
    }

    // Move directional sun shadow frustum smoothly with player across the 360x210 world & high floating island!
    this.weather.update(snapshot.time,this.elapsedTime,player.x,player.y,player.z,Boolean(snapshot.room),
      this.reducedMotion.matches,this.scene.background as THREE.Color,this.ambient,this.sun);
    if(this.renderer.shadowMap.needsUpdate ||
      Math.abs(player.x-this.shadowAnchorX)>=1.75 || Math.abs(player.z-this.shadowAnchorZ)>=1.75 ||
      Math.abs(player.y-this.shadowAnchorY)>=.8 || Math.abs(snapshot.time.minute-this.shadowMinute)>=8){
      this.shadowAnchorX=player.x;this.shadowAnchorY=player.y;this.shadowAnchorZ=player.z;
      this.shadowMinute=snapshot.time.minute;
      this.sun.target.position.set(player.x,player.y,player.z);
      const sunOffset=roomId?8:13*Math.cos((snapshot.time.minute-360)*Math.PI/960);
      this.sun.position.set(player.x+sunOffset,player.y+24,player.z+9);
      this.renderer.shadowMap.needsUpdate=true;
    }

    let camX = rp.x;
    let camZ = rp.z;
    if (this.shakeTimer > 0 && this.screenShakeEnabled) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      camX += (Math.random() - 0.5) * this.shakeIntensity;
      camZ += (Math.random() - 0.5) * this.shakeIntensity;
      // Let the next shake start fresh instead of inheriting the strongest one ever triggered.
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    this.cameraController.update(camX, rp.y, camZ, dt);
    this.renderer.render(this.scene, this.cameraController.camera);
  }

  private triggerShake(intensity: number, duration: number): void {
    if (!this.screenShakeEnabled) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private handleEvent(ev: SimEvent): void {
    switch (ev.type) {
      case 'jumped':
        this.landingTimer = 0;
        this.particles.spawnBurst(ev.x, ev.y + 0.05, ev.z, 5, 0xeef2d8);
        break;
      case 'double_jumped': {
        this.landingTimer = 0;
        const color =
          ev.className === 'Mage' ? 0x74d7ff : ev.className === 'Archer' ? 0x69db7c : 0xffe066;
        this.effects.spawnDoubleJumpBoost(ev.x, ev.y, ev.z, ev.dirX, ev.dirZ, color);
        break;
      }
      case 'landed':
        this.landingTimer = ev.impactSpeed > 7 ? 0.14 : 0.095;
        this.particles.spawnBurst(ev.x, ev.y + 0.05, ev.z, ev.impactSpeed > 7 ? 7 : 4, 0xeef2d8);
        break;
      case 'slash':
        this.effects.spawnSlashArc(ev.x, ev.y, ev.z, ev.angle, false, ev.reach);
        break;
      case 'flaming_slash':
        this.flameFlashTimer = 0.28;
        this.triggerShake(0.26, 0.16);
        this.effects.spawnSlashArc(ev.x, ev.y, ev.z, ev.angle, true, ev.reach);
        this.particles.spawnBurst(ev.x + Math.cos(ev.angle) * 2.1, ev.y, ev.z + Math.sin(ev.angle) * 2.1, 18, 0xff7b00);
        break;
      case 'aoe_burst':
        this.triggerShake(0.24, 0.16);
        this.effects.spawnRingVfx(ev.x, ev.y, ev.z, ev.radius, ev.color);
        if (ev.radius >= 3.8) {
          this.effects.spawnRingVfx(ev.x, ev.y + 0.12, ev.z, ev.radius * 0.68, 0xfff3b0);
        }
        this.particles.spawnBurst(ev.x, ev.y, ev.z, ev.radius >= 3.8 ? 20 : 12, ev.color);
        break;
      case 'chain_arc':
        this.effects.spawnChainLine(ev.x1, ev.y1, ev.z1, ev.x2, ev.y2, ev.z2, ev.color);
        break;
      case 'dash_blink':
        this.particles.spawnBurst(ev.fromX, ev.y, ev.fromZ, 8, ev.color);
        this.particles.spawnBurst(ev.toX, ev.y, ev.toZ, 8, ev.color);
        break;
      case 'camera_lock':
        this.cameraController.lockForMovementSkill();
        this.cameraLockTimer = ev.duration;
        break;
      case 'dummy_hit':
        this.dummies.hit(ev.propId, ev.hitDirX, ev.hitDirZ);
        this.particles.spawnBurst(ev.x, ev.y - 0.55, ev.z, ev.isFlaming ? 9 : 5, ev.isFlaming ? 0xff7b00 : 0xffe066);
        break;
      case 'mob_hit':
        if (ev.isCrit || ev.isFlaming) this.triggerShake(0.18, 0.1);
        this.particles.spawnBurst(ev.x, ev.y - 0.3, ev.z, ev.killed ? 14 : 6, ev.isFlaming ? 0xff7b00 : 0xffe066);
        break;
      case 'player_hit':
        this.triggerShake(0.28, 0.16);
        this.landingTimer = 0;
        break;
      case 'level_up':
      case 'rank_up':
        this.effects.spawnRingVfx(ev.x, ev.y - 0.8, ev.z, 2.4, 0xffd166);
        this.particles.spawnBurst(ev.x, ev.y - 0.4, ev.z, 18, 0xfff3b0);
        break;
      case 'player_burn_fx':
        this.particles.spawnBurst(ev.x, ev.y, ev.z, 5, Math.random() < 0.5 ? 0xff5400 : 0xffbe0b);
        break;
      case 'swim_splash':
        this.particles.spawnBurst(ev.x, ev.y, ev.z, 4, ev.lava ? 0xff6b1a : 0x74c0fc);
        break;
      case 'ground_slam':
        this.triggerShake(0.32, 0.22);
        this.effects.spawnRingVfx(ev.x, ev.y, ev.z, ev.radius, ev.color);
        this.effects.spawnRingVfx(ev.x, ev.y + 0.14, ev.z, ev.radius * 0.62, 0xfff3b0);
        this.particles.spawnBurst(ev.x, ev.y + 0.2, ev.z, 24, ev.color);
        break;
      case 'boss_phase': {
        // Phase roar: big shake, double shock ring and a capped burst (spawnBurst respects the cap).
        const color = ev.enraged ? 0xff4a1a : 0xffd166;
        this.triggerShake(ev.enraged ? 0.62 : 0.42, ev.final ? 1.15 : 0.9);
        this.effects.spawnRingVfx(ev.x, ev.y + 0.12, ev.z, ev.final ? 7 : 5.5, color);
        this.effects.spawnRingVfx(ev.x, ev.y + 0.24, ev.z, 3.2, 0xfff3b0);
        this.particles.spawnBurst(ev.x, ev.y + 1.2, ev.z, 18, color);
        break;
      }
      case 'scissor_slash':
        this.flameFlashTimer = 0.28;
        this.triggerShake(0.4, 0.22);
        this.skillVfx.handle(ev);
        break;
      case 'tidal_wave':
        this.triggerShake(0.2, 0.14);
        this.skillVfx.handle(ev);
        break;
      case 'inferno_pulse':
        this.flameFlashTimer = 0.28;
        this.triggerShake(0.36, 0.24);
        this.skillVfx.handle(ev);
        break;
      case 'cast_art':
      case 'thrust':
      case 'ember_storm':
      case 'arrow_ring':
      case 'affliction_fx':
        this.skillVfx.handle(ev);
        break;
      case 'alien_laser':
        this.triggerShake(0.35, 0.22);
        this.effects.spawnAlienLaserBeam(ev.x1, ev.y1, ev.z1, ev.x2, ev.y2, ev.z2);
        this.particles.spawnBurst(ev.x1, ev.y1, ev.z1, 10, 0x3ef7ff);
        this.particles.spawnBurst(ev.x2, ev.y2, ev.z2, 18, 0xff3df2);
        break;
    }
  }

  private buildNpcs(map: GameMap): void {
    const npcGroup = new THREE.Group();
    const shadowGeo = new THREE.CircleGeometry(0.36, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.34, depthWrite: false });

    for (let i = 0; i < map.npcs.length; i++) {
      const npc = map.npcs[i];
      if (npc.figure) continue;
      const tex = createNpcTexture(npc);
      const npcScale = npc.scale ?? 1.0;
      const w = 1.32 * npcScale;
      const h = w * (44 / 36) * VERTICAL_SPRITE_SCALE;
      const geo = new THREE.PlaneGeometry(w, h);
      geo.translate(0, h / 2, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
      mesh.position.set(npc.x, npc.baseY, npc.z);
      mesh.rotation.y = CAMERA_YAW;
      npcGroup.add(mesh);
      this.npcMeshes.push({ mesh, phase: i * 1.4, baseY: npc.baseY });

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.position.set(npc.x, npc.baseY + 0.02, npc.z);
      if (npcScale !== 1) sh.scale.setScalar(npcScale);
      npcGroup.add(sh);
    }
    this.outdoors.add(npcGroup);
  }

  private buildProps(map: GameMap): void {
    const getChunkGroup = (x: number, z: number): THREE.Group => {
      const cx = Math.floor(x / PROP_CHUNK);
      const cz = Math.floor(z / PROP_CHUNK);
      const key = cz * 256 + cx;
      let grp = this.chunks.propChunks.get(key);
      if (!grp) {
        grp = new THREE.Group();
        this.chunks.propChunks.set(key, grp);
      }
      return grp;
    };

    const world: PropWorld = { tiles: this.tiles, ambience: this.ambience, dummies: this.dummies, gates: this.gates };
    const kit = createPropKit(this.tiles);
    const {
      crateMat, barrelMats, barkMat, pillarStoneMat, skyRockMat, houseWallMat, houseRoofMat, awningBlueMat,
      awningGoldMat, awningGreenMat, darkTimberMat, warmWindowMat, forgeGlowMat, goldTrimMat, waterMat,
      alienNeonCyanMat, brazierFireMat, awningRedMat, parchmentMat, shrineGlowMat, toriiRedMat, sailMat, brassMat,
      ironBandMat, plateMats, bladeMat, visorMat, standPostGeo, standBaseGeo, standArmGeo, breastplateGeo,
      pauldronGeo, tassetGeo, helmGeo, visorGeo, plumeGeo, rackPostGeo, rackBarGeo, rackBladeGeo, rackGuardGeo,
      rackHaftGeo, rackTipGeo, flowerColors, pillarShaftGeo, pillarCapGeo, fencePostGeo, fenceRailGeo, lanternGeo,
      lanternMat, signGeo, signMat, addBillboardProp,
    } = kit;

    // Batch ALL static courtyardArt props per 32×32 chunk into 1 merged draw call (huge Cloudstep/Havenbrook FPS boost!)
    const courtyardChunkGeos = new Map<number, THREE.BufferGeometry[]>();
    const courtyardOutlines = new Map<number,THREE.BufferGeometry[]>();
    const staticRoots=new Map<THREE.Group,THREE.Object3D[]>();
    const batchable=new Set(['tree','tree_pine','tree_snow_pine','tree_dead','bush','rock','rock_spire','boulder_large','flower_bed','fence_h','fence_v']);

    for (let pi = 0; pi < map.props.length; pi++) {
      const prop = map.props[pi];
      const propsGroup = getChunkGroup(prop.x, prop.z);
      const landmarkGeo = placeLandmarkGeometry(prop);
      if (landmarkGeo && isTallLandmark(prop)) {
        const tall = new THREE.Group();
        tall.userData = { x: prop.x, z: prop.z };
        // Local to its base, so the outline shell scales about the tower's own axis.
        const body = new THREE.Mesh(landmarkGeo.translate(-prop.x, -prop.baseY, -prop.z), COURTYARD_MATERIAL);
        body.position.set(prop.x, prop.baseY, prop.z);
        body.castShadow = true;
        body.receiveShadow = true;
        tall.add(body);
        addBlackOutline(body, 1.06, 1.012, 1.06);
        this.chunks.tallLandmarks.push(tall);
        continue;
      }
      const courtyardGeo = landmarkGeo ?? regionalBuildingGeometry(prop) ?? regionalScenery(prop) ?? courtyardPropGeometry(prop) ?? pizzaPropGeometry(prop);
      if (courtyardGeo) {
        const cx = Math.floor(prop.x / PROP_CHUNK);
        const cz = Math.floor(prop.z / PROP_CHUNK);
        const key = cz * 256 + cx;
        let arr = courtyardChunkGeos.get(key);
        if (!arr) {
          arr = [];
          courtyardChunkGeos.set(key, arr);
        }
        arr.push(courtyardGeo);
        courtyardGeo.computeBoundingBox();
        const bounds=courtyardGeo.boundingBox!;
        const px0=(bounds.min.x+bounds.max.x)*.5,py0=(bounds.min.y+bounds.max.y)*.5,pz0=(bounds.min.z+bounds.max.z)*.5;
        const outline=new THREE.BufferGeometry();
        const positions=courtyardGeo.getAttribute('position').clone();
        outline.setAttribute('position',positions);
        outline.translate(-px0,-py0,-pz0).scale(1.047,1.035,1.047).translate(px0,py0,pz0);
        let outlines=courtyardOutlines.get(key);
        if(!outlines){outlines=[];courtyardOutlines.set(key,outlines);}
        outlines.push(outline);
        continue;
      }
      const offset=propsGroup.children.length;
      const built = buildNatureProp(prop, propsGroup, kit, pi, world)
        || buildBuildingProp(prop, propsGroup, kit)
        || buildRuinOrAlienProp(prop, propsGroup, kit, pi, world);
      if (!built) switch (prop.kind) {
        case 'crate': {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(prop.halfWidth * 2, prop.height, prop.halfDepth * 2), crateMat);
          mesh.position.set(prop.x, prop.baseY + prop.height / 2, prop.z);
          mesh.rotation.y = prop.rotationY ?? 0.35;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          addBlackOutline(mesh, 1.08, 1.07, 1.08);
          propsGroup.add(mesh);
          break;
        }
        case 'barrel': {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(prop.halfWidth * 0.92, prop.halfWidth, prop.height, 10), barrelMats);
          mesh.position.set(prop.x, prop.baseY + prop.height / 2, prop.z);
          mesh.castShadow = true;
          addBlackOutline(mesh, 1.08, 1.06, 1.08);
          propsGroup.add(mesh);
          break;
        }
        case 'golden_bell': {
          const bell = buildGoldenBell(prop);
          this.ambience.swingingBells.push(bell.pivot);
          propsGroup.add(bell.root);
          break;
        }
        case 'stall': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const counter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.76, 1.12), crateMat);
          counter.position.y = 0.38;
          addBlackOutline(counter, 1.06, 1.08, 1.06);
          g.add(counter);
          for (const px0 of [-0.9, 0.9]) {
            const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
            post.position.set(px0, 1.05, -0.42);
            post.scale.set(0.75, 1.4, 0.75);
            g.add(post);
          }
          const awningMat = pi % 3 === 0 ? houseRoofMat : pi % 3 === 1 ? awningBlueMat : awningGreenMat;
          const awning = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.38), awningMat);
          awning.position.y = 1.68;
          awning.rotation.x = 0.14;
          addBlackOutline(awning, 1.05, 1.2, 1.05);
          g.add(awning);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.1, 0.14), awningGoldMat);
          trim.position.set(0, 1.54, 0.68);
          g.add(trim);
          propsGroup.add(g);
          break;
        }
        case 'fountain': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.22, 0.54, 8), pillarStoneMat);
          basin.position.y = 0.27;
          addBlackOutline(basin, 1.06, 1.1, 1.06);
          g.add(basin);
          const water = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.58, 8), waterMat);
          water.position.y = 0.29;
          g.add(water);
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.38, 6), pillarStoneMat);
          spire.position.y = 0.82;
          addBlackOutline(spire, 1.12, 1.06, 1.12);
          g.add(spire);
          const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.24, 0.24, 8), pillarStoneMat);
          topBowl.position.y = 1.45;
          addBlackOutline(topBowl, 1.1, 1.12, 1.1);
          g.add(topBowl);
          propsGroup.add(g);
          break;
        }
        case 'brazier': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 0.85, 6), pillarStoneMat);
          bowl.position.y = 0.42;
          addBlackOutline(bowl, 1.1, 1.06, 1.1);
          g.add(bowl);
          const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brazierFireMat);
          flame.position.y = 1.05;
          g.add(flame);
          propsGroup.add(g);
          break;
        }
        case 'fence_h':
        case 'fence_v': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          if (prop.kind === 'fence_v') g.rotation.y = Math.PI / 2;
          for (const fx of [-0.78, 0.78]) {
            const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
            post.position.set(fx, 0.48, 0);
            post.castShadow = true;
            addBlackOutline(post, 1.15, 1.06, 1.15);
            g.add(post);
          }
          for (const fy of [0.34, 0.72]) {
            const rail = new THREE.Mesh(fenceRailGeo, crateMat);
            rail.position.set(0, fy, 0);
            addBlackOutline(rail, 1.03, 1.18, 1.2);
            g.add(rail);
          }
          propsGroup.add(g);
          break;
        }
        case 'pillar': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const shaft = new THREE.Mesh(pillarShaftGeo, pillarStoneMat);
          shaft.position.y = 0.88;
          shaft.castShadow = true;
          addBlackOutline(shaft, 1.1, 1.04, 1.1);
          g.add(shaft);
          const cap = new THREE.Mesh(pillarCapGeo, pillarStoneMat);
          cap.position.y = 1.82;
          addBlackOutline(cap, 1.08, 1.14, 1.08);
          g.add(cap);
          propsGroup.add(g);
          break;
        }
        case 'dummy': {
          const uprightH = 1.6 * VERTICAL_SPRITE_SCALE;
          const dGeo = new THREE.PlaneGeometry(1.15, uprightH);
          dGeo.translate(0, uprightH / 2, 0);
          const dMat = new THREE.MeshBasicMaterial({ map: this.tiles.dummy, transparent: true, alphaTest: 0.5 });
          const mesh = addBillboardProp(propsGroup, prop, dGeo, dMat, 0.85);
          this.dummies.visuals.set(prop.id, {
            mesh,
            material: dMat,
            baseX: prop.x,
            baseY: prop.baseY,
            baseZ: prop.z,
            knockX: 0,
            knockZ: 0,
            bendZ: 0,
            bendVelZ: 0,
            bendX: 0,
            bendVelX: 0,
            flashTimer: 0,
          });
          break;
        }
        case 'lantern':
          addBillboardProp(propsGroup, prop, lanternGeo, lanternMat, 0.55);
          break;
        case 'signpost':
          addBillboardProp(propsGroup, prop, signGeo, signMat, 0.65);
          break;
        case 'food_stand': {
          // Bustling RPG Street-Food Stand with striped red/gold awning, steaming grill & food bowls!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.3), crateMat);
          counter.position.y = 0.42;
          counter.castShadow = true;
          addBlackOutline(counter, 1.05, 1.08, 1.06);
          g.add(counter);
          // Glowing charcoal grill & skewers on top of counter
          const grill = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.55), ironBandMat);
          grill.position.set(-0.45, 0.9, 0);
          g.add(grill);
          const coals = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.4), forgeGlowMat);
          coals.position.set(-0.45, 0.96, 0);
          g.add(coals);
          for (const bx of [0.35, 0.72]) {
            const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.16, 7), parchmentMat);
            bowl.position.set(bx, 0.93, 0.12);
            g.add(bowl);
          }
          for (const px0 of [-1.05, 1.05]) {
            const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
            post.position.set(px0, 1.2, -0.5);
            post.scale.set(0.8, 1.65, 0.8);
            g.add(post);
          }
          const awning = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.24, 1.6), awningRedMat);
          awning.position.set(0, 2.02, 0);
          awning.rotation.x = 0.16;
          awning.castShadow = true;
          addBlackOutline(awning, 1.04, 1.18, 1.05);
          g.add(awning);
          for (const sx of [-0.75, 0, 0.75]) {
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 1.62), awningGoldMat);
            stripe.position.set(sx, 2.03, 0);
            stripe.rotation.x = 0.16;
            g.add(stripe);
          }
          const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), warmWindowMat);
          lamp.position.set(0.95, 1.62, 0.62);
          g.add(lamp);
          propsGroup.add(g);
          break;
        }
        case 'flower_cart': {
          // Charming Wooden Town Flower Cart overflowing with pixel blossoms!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.52, 1.05), crateMat);
          bed.position.y = 0.56;
          bed.castShadow = true;
          addBlackOutline(bed, 1.06, 1.08, 1.06);
          g.add(bed);
          for (const wz of [-0.55, 0.55]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8), darkTimberMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(0, 0.32, wz);
            addBlackOutline(wheel, 1.08, 1.12, 1.08);
            g.add(wheel);
          }
          for (let f = 0; f < 6; f++) {
            const fx = -0.58 + (f % 3) * 0.56;
            const fz = f < 3 ? -0.22 : 0.22;
            const bouquet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), flowerColors[(pi + f) % flowerColors.length]);
            bouquet.position.set(fx, 0.94, fz);
            addBlackOutline(bouquet, 1.12, 1.12, 1.12);
            g.add(bouquet);
          }
          propsGroup.add(g);
          break;
        }
        case 'bulletin_board': {
          // Interactive Town Guild Notice Board with roof canopy & pinned quest parchments!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          for (const px0 of [-0.88, 0.88]) {
            const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
            post.position.set(px0, 0.95, 0);
            post.scale.set(0.9, 1.9, 0.9);
            addBlackOutline(post, 1.12, 1.04, 1.12);
            g.add(post);
          }
          const board = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.05, 0.18), crateMat);
          board.position.y = 1.25;
          board.castShadow = true;
          addBlackOutline(board, 1.04, 1.06, 1.2);
          g.add(board);
          for (const [nx, ny] of [[-0.48, 1.4], [0.05, 1.32], [0.48, 1.15], [-0.24, 1.02]]) {
            const note = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.22), parchmentMat);
            note.position.set(nx, ny, 0.02);
            g.add(note);
          }
          const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.65), houseRoofMat);
          roof.position.y = 1.92;
          addBlackOutline(roof, 1.04, 1.18, 1.1);
          g.add(roof);
          propsGroup.add(g);
          break;
        }
        case 'campfire': {
          // Cozy Stone-Ringed Campfire (thaws frostbite & restores HP nearby!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          for (let s = 0; s < 7; s++) {
            const a = (s / 7) * Math.PI * 2;
            const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), pillarStoneMat);
            st.position.set(Math.cos(a) * 0.52, 0.12, Math.sin(a) * 0.52);
            g.add(st);
          }
          for (const ry of [0.4, -0.7, 1.3]) {
            const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6), barkMat);
            lg.rotation.z = Math.PI / 2;
            lg.rotation.y = ry;
            lg.position.y = 0.14;
            g.add(lg);
          }
          const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), brazierFireMat);
          outerFlame.position.y = 0.45;
          g.add(outerFlame);
          const innerFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), warmWindowMat);
          innerFlame.position.y = 0.42;
          g.add(innerFlame);
          propsGroup.add(g);
          break;
        }
        case 'healing_shrine': {
          // Glowing Sanctuary Healing Shrine (Interactive [E] Full HP/MP + Debuff Cleanse + Aura!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.05, 0.42, 8), pillarStoneMat);
          base.position.y = 0.21;
          base.castShadow = true;
          addBlackOutline(base, 1.06, 1.1, 1.06);
          g.add(base);
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.9, 6), pillarStoneMat);
          ped.position.y = 0.82;
          addBlackOutline(ped, 1.08, 1.06, 1.08);
          g.add(ped);
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), shrineGlowMat);
          crystal.position.y = 1.85;
          crystal.scale.set(0.85, 1.45, 0.85);
          addBlackOutline(crystal, 1.12, 1.08, 1.12);
          g.add(crystal);
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 6, 14), goldTrimMat);
          halo.position.y = 1.85;
          halo.rotation.x = Math.PI / 2 - 0.2;
          g.add(halo);
          this.ambience.floatingCrystals.push({ mesh: crystal, baseY: 1.85, phase: pi * 0.7 });
          propsGroup.add(g);
          break;
        }
        case 'treasure_chest': {
          // Interactive RPG Golden-Banded Treasure Chest (lid animates open when looted!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const body = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.74), darkTimberMat);
          body.position.y = 0.26;
          body.castShadow = true;
          addBlackOutline(body, 1.07, 1.08, 1.08);
          g.add(body);
          for (const bx of [-0.36, 0.36]) {
            const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.54, 0.78), goldTrimMat);
            band.position.set(bx, 0.27, 0);
            g.add(band);
          }
          const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), goldTrimMat);
          clasp.position.set(0, 0.44, 0.39);
          g.add(clasp);
          // Hinged lid pivot at rear top edge
          const lidPivot = new THREE.Group();
          lidPivot.position.set(0, 0.52, -0.37);
          const lid = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.26, 0.76), crateMat);
          lid.position.set(0, 0.12, 0.37);
          addBlackOutline(lid, 1.06, 1.12, 1.07);
          lidPivot.add(lid);
          const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.78), goldTrimMat);
          lidTrim.position.set(0, 0.23, 0.37);
          lidPivot.add(lidTrim);
          g.add(lidPivot);
          const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), warmWindowMat);
          glow.position.set(0, 1.12, 0);
          g.add(glow);
          this.ambience.floatingCrystals.push({ mesh: glow, baseY: 1.12, phase: pi * 1.1 });
          this.ambience.chestVisuals.set(prop.id, { lidPivot, glow, opened: false });
          propsGroup.add(g);
          break;
        }
        case 'windmill': {
          // Iconic Rotating RPG Wooden Windmill Tower!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.65, 5.0, 8), houseWallMat);
          tower.position.y = 2.5;
          tower.castShadow = true;
          tower.receiveShadow = true;
          addBlackOutline(tower, 1.04, 1.02, 1.04);
          g.add(tower);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.45, 8), houseRoofMat);
          cap.position.y = 5.65;
          cap.castShadow = true;
          addBlackOutline(cap, 1.05, 1.06, 1.05);
          g.add(cap);
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.18), darkTimberMat);
          door.position.set(0, 0.65, 1.54);
          g.add(door);
          // 4-Blade Rotating Sail Hub!
          const hub = new THREE.Group();
          hub.position.set(0, 4.35, 1.32);
          const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 6), darkTimberMat);
          axle.rotation.x = Math.PI / 2;
          hub.add(axle);
          for (let b = 0; b < 4; b++) {
            const arm = new THREE.Group();
            arm.rotation.z = (b * Math.PI) / 2;
            const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.12), darkTimberMat);
            spar.position.set(0, 1.42, 0.12);
            arm.add(spar);
            const canvasSail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.15, 0.06), sailMat);
            canvasSail.position.set(0.38, 1.55, 0.14);
            addBlackOutline(canvasSail, 1.08, 1.03, 1.4);
            arm.add(canvasSail);
            hub.add(arm);
          }
          this.ambience.windmillSails.push(hub);
          g.add(hub);
          propsGroup.add(g);
          break;
        }
        case 'banner_pole': {
          // Tall Royal Town Pennant Banner Pole!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.3, 6), darkTimberMat);
          pole.position.y = 1.65;
          pole.castShadow = true;
          addBlackOutline(pole, 1.25, 1.02, 1.25);
          g.add(pole);
          const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), goldTrimMat);
          finial.position.y = 3.42;
          g.add(finial);
          const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), darkTimberMat);
          crossbar.position.set(0.38, 2.95, 0);
          g.add(crossbar);
          const flagMat = pi % 3 === 0 ? awningBlueMat : pi % 3 === 1 ? awningRedMat : awningGreenMat;
          const flag = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.45, 0.07), flagMat);
          flag.position.set(0.42, 2.18, 0);
          addBlackOutline(flag, 1.06, 1.04, 1.5);
          g.add(flag);
          const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.09), goldTrimMat);
          emblem.position.set(0.42, 2.28, 0);
          g.add(emblem);
          propsGroup.add(g);
          break;
        }
        case 'armor_stand': {
          // Training-ground armor stand: timber cross on a plinth wearing a full suit.
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const plate = plateMats[pi % plateMats.length];
          const base = new THREE.Mesh(standBaseGeo, darkTimberMat);
          base.position.y = 0.06;
          addBlackOutline(base, 1.06, 1.3, 1.06);
          g.add(base);
          const post = new THREE.Mesh(standPostGeo, darkTimberMat);
          post.position.y = 0.95;
          post.castShadow = true;
          addBlackOutline(post, 1.3, 1.02, 1.3);
          g.add(post);
          const arm = new THREE.Mesh(standArmGeo, darkTimberMat);
          arm.position.y = 1.62;
          g.add(arm);
          const chest = new THREE.Mesh(breastplateGeo, plate);
          chest.position.y = 1.3;
          chest.castShadow = true;
          addBlackOutline(chest, 1.07, 1.05, 1.1);
          g.add(chest);
          for (const side of [-1, 1]) {
            const pauldron = new THREE.Mesh(pauldronGeo, plate);
            pauldron.position.set(side * 0.44, 1.62, 0);
            addBlackOutline(pauldron, 1.1, 1.15, 1.08);
            g.add(pauldron);
          }
          const tasset = new THREE.Mesh(tassetGeo, pi % 3 === 2 ? darkTimberMat : plate);
          tasset.position.y = 0.84;
          addBlackOutline(tasset, 1.06, 1.12, 1.08);
          g.add(tasset);
          const belt = new THREE.Mesh(visorGeo, goldTrimMat);
          belt.scale.set(2.1, 1, 9.5);
          belt.position.y = 0.98;
          g.add(belt);
          const helm = new THREE.Mesh(helmGeo, plate);
          helm.position.y = 1.96;
          helm.castShadow = true;
          addBlackOutline(helm, 1.08, 1.07, 1.08);
          g.add(helm);
          const visor = new THREE.Mesh(visorGeo, visorMat);
          visor.position.set(0, 1.98, 0.2);
          g.add(visor);
          if (pi % 3 !== 2) {
            const plume = new THREE.Mesh(plumeGeo, pi % 3 === 0 ? awningRedMat : awningBlueMat);
            plume.position.y = 2.3;
            addBlackOutline(plume, 1.2, 1.08, 1.08);
            g.add(plume);
          }
          propsGroup.add(g);
          break;
        }
        case 'weapon_rack': {
          // Practice weapon rack: two swords, a spear and a staff leaning on a timber frame.
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          for (const side of [-1, 1]) {
            const post = new THREE.Mesh(rackPostGeo, darkTimberMat);
            post.position.set(side * 0.88, 0.75, 0);
            post.castShadow = true;
            addBlackOutline(post, 1.3, 1.03, 1.3);
            g.add(post);
          }
          for (const y of [0.32, 1.28]) {
            const bar = new THREE.Mesh(rackBarGeo, darkTimberMat);
            bar.position.set(0, y, 0);
            addBlackOutline(bar, 1.02, 1.3, 1.3);
            g.add(bar);
          }
          for (const x of [-0.55, -0.2]) {
            const blade = new THREE.Mesh(rackBladeGeo, bladeMat);
            blade.position.set(x, 0.86, 0.1);
            blade.rotation.x = -0.12;
            addBlackOutline(blade, 1.4, 1.03, 1.6);
            g.add(blade);
            const guard = new THREE.Mesh(rackGuardGeo, goldTrimMat);
            guard.position.set(x, 1.46, 0.03);
            g.add(guard);
          }
          const spear = new THREE.Mesh(rackHaftGeo, darkTimberMat);
          spear.position.set(0.22, 0.86, 0.1);
          spear.rotation.x = -0.1;
          addBlackOutline(spear, 1.5, 1.02, 1.5);
          g.add(spear);
          const tip = new THREE.Mesh(rackTipGeo, bladeMat);
          tip.position.set(0.22, 1.74, 0.02);
          addBlackOutline(tip, 1.15, 1.08, 1.15);
          g.add(tip);
          const staff = new THREE.Mesh(rackHaftGeo, brassMat);
          staff.position.set(0.58, 0.86, 0.1);
          staff.rotation.x = -0.1;
          addBlackOutline(staff, 1.5, 1.02, 1.5);
          g.add(staff);
          propsGroup.add(g);
          break;
        }
        case 'statue': {
          // Carved Hero / Guardian Memorial Statue on stepped stone plinth!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.65, 1.45), pillarStoneMat);
          plinth.position.y = 0.32;
          plinth.castShadow = true;
          addBlackOutline(plinth, 1.05, 1.08, 1.05);
          g.add(plinth);
          const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.52), skyRockMat);
          torso.position.y = 1.28;
          torso.castShadow = true;
          addBlackOutline(torso, 1.08, 1.05, 1.08);
          g.add(torso);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), skyRockMat);
          head.position.y = 2.18;
          addBlackOutline(head, 1.1, 1.1, 1.1);
          g.add(head);
          const sword = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.1), goldTrimMat);
          sword.position.set(0.46, 1.48, 0.2);
          sword.rotation.z = -0.18;
          addBlackOutline(sword, 1.2, 1.04, 1.3);
          g.add(sword);
          propsGroup.add(g);
          break;
        }
        case 'star_telescope': {
          // Dusk Orrery Brass Celestial Telescope on Carved Stone Tripod!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0.6;
          const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, 1.15, 6), pillarStoneMat);
          stand.position.y = 0.58;
          stand.castShadow = true;
          addBlackOutline(stand, 1.08, 1.06, 1.08);
          g.add(stand);
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 1.85, 8), brassMat);
          tube.position.set(0, 1.55, 0.12);
          tube.rotation.x = Math.PI / 3;
          tube.castShadow = true;
          addBlackOutline(tube, 1.1, 1.04, 1.1);
          g.add(tube);
          const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8), alienNeonCyanMat);
          lens.position.set(0, 2.02, 0.92);
          lens.rotation.x = Math.PI / 3;
          g.add(lens);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 12), goldTrimMat);
          ring.position.set(0, 1.55, 0);
          ring.rotation.y = Math.PI / 4;
          g.add(ring);
          propsGroup.add(g);
          break;
        }
        case 'torii_gate': {
          // Iconic Vermilion Lacquered Silk Road Shrine Torii Gate!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          for (const sx of [-1.6, 1.6]) {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.2, 7), toriiRedMat);
            pillar.position.set(sx, 1.6, 0);
            pillar.castShadow = true;
            addBlackOutline(pillar, 1.1, 1.03, 1.1);
            g.add(pillar);
            const shoe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.45, 7), ironBandMat);
            shoe.position.set(sx, 0.22, 0);
            g.add(shoe);
          }
          const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.24, 0.28), toriiRedMat);
          lowerBeam.position.set(0, 2.55, 0);
          addBlackOutline(lowerBeam, 1.03, 1.12, 1.12);
          g.add(lowerBeam);
          const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.36, 0.42), ironBandMat);
          topBeam.position.set(0, 3.25, 0);
          topBeam.castShadow = true;
          addBlackOutline(topBeam, 1.03, 1.1, 1.1);
          g.add(topBeam);
          const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 0.14), goldTrimMat);
          plaque.position.set(0, 2.9, 0);
          g.add(plaque);
          propsGroup.add(g);
          break;
        }
        case 'fishing_pier': {
          // Weathered Timber Fishing Dock with Mooring Posts & Lantern!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 3.4), crateMat);
          deck.position.y = 0.28;
          deck.receiveShadow = true;
          addBlackOutline(deck, 1.03, 1.18, 1.03);
          g.add(deck);
          for (const [px0, pz0] of [[-1.15, -1.45], [1.15, -1.45], [-1.15, 1.45], [1.15, 1.45]]) {
            const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 6), darkTimberMat);
            piling.position.set(px0, 0.48, pz0);
            addBlackOutline(piling, 1.15, 1.05, 1.15);
            g.add(piling);
          }
          const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), warmWindowMat);
          lamp.position.set(1.15, 1.2, 1.45);
          g.add(lamp);
          propsGroup.add(g);
          break;
        }
        case 'crystal_lamp': {
          // Ornate Arcane Crystal Lamppost for Dusk Orrery Bridges & Plazas!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.35, 6), ironBandMat);
          post.position.y = 1.18;
          post.castShadow = true;
          addBlackOutline(post, 1.2, 1.02, 1.2);
          g.add(post);
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), alienNeonCyanMat);
          gem.position.y = 2.55;
          addBlackOutline(gem, 1.12, 1.12, 1.12);
          g.add(gem);
          const cap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 10), goldTrimMat);
          cap.position.y = 2.55;
          cap.rotation.x = Math.PI / 2;
          g.add(cap);
          propsGroup.add(g);
          break;
        }
      }
      const added=propsGroup.children.slice(offset);
      for(const root of added){
        if (prop.scale && prop.scale !== 1) {
          root.scale.multiplyScalar(prop.scale);
        }
        const detail:THREE.Mesh[]=[];
        root.traverse(node=>{
          if(!(node instanceof THREE.Mesh)||Array.isArray(node.material)||node.material===OUTLINE_MAT||
            node.material.transparent||node.geometry.type==='PlaneGeometry'||
            node.children.some(child=>child instanceof THREE.Mesh&&child.material===OUTLINE_MAT))return;
          detail.push(node);
        });
        for(const mesh of detail)addBlackOutline(mesh,1.035,1.035,1.035);
      }
      if(batchable.has(prop.kind)){
        let roots=staticRoots.get(propsGroup);
        if(!roots){roots=[];staticRoots.set(propsGroup,roots);}
        roots.push(...added);
      }
    }

    for(const [chunk,roots] of staticRoots)batchStaticProps(chunk,roots);

    // Each chunk shares a draw call for courtyard and themed scenery.
    for (const [ck, geos] of courtyardChunkGeos.entries()) {
      if (geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, COURTYARD_MATERIAL);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const grp = this.chunks.propChunks.get(ck);
      if (grp) grp.add(mesh);
    }

    for(const [key,geos] of courtyardOutlines){
      const outline=mergeGeometries(geos);
      for(const geo of geos)geo.dispose();
      if(outline)this.chunks.propChunks.get(key)?.add(new THREE.Mesh(outline,OUTLINE_MAT));
    }
    this.chunks.update(map.spawn.x, map.spawn.z);
  }
}
