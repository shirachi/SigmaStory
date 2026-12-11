import { animateEarth } from './roomScenery';
import { regionalBuildingGeometry } from './regionalBuildings';
import { isTallLandmark, placeLandmarkGeometry } from './placeLandmarks';
import { COURTYARD_MATERIAL, courtyardPropGeometry } from './courtyardArt';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRoomScenery } from './roomScenery';
import { WorldWeather } from './worldWeather';
import { regionalScenery } from './regionScenery';
import { batchStaticProps } from './staticBatches';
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
import { buildTownFurnitureProp } from './props/townFurniture';
import { buildMonumentProp } from './props/monuments';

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
      // The group that knows the kind draws it.
      buildNatureProp(prop, propsGroup, kit, pi, world)
        || buildBuildingProp(prop, propsGroup, kit)
        || buildRuinOrAlienProp(prop, propsGroup, kit, pi, world)
        || buildTownFurnitureProp(prop, propsGroup, kit, pi, world)
        || buildMonumentProp(prop, propsGroup, kit, pi, world);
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
