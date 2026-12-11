import { animateEarth } from './roomScenery';
import { regionalBuildingGeometry } from './regionalBuildings';
import { isTallLandmark, placeLandmarkGeometry } from './placeLandmarks';
import { monsterSizes } from '../sim/mobSizes';
import { createTerrainAtlas } from './terrainAtlas';
import { COURTYARD_MATERIAL, courtyardPropGeometry } from './courtyardArt';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRoomScenery } from './roomScenery';
import { WorldWeather } from './worldWeather';
import { authoredX, authoredZ, WEST_PAD, worldX, worldZ } from '../sim/worldLayout';
import { regionalScenery } from './regionScenery';
import type { MapTile } from '../sim/types';
import { batchStaticProps } from './staticBatches';
import { buildGoldenBell, buildHotDogGuard, GateGuardVisual, poseHotDogGuard } from './placeProps';
import { pizzaPropGeometry } from './pizzaArt';
import * as THREE from 'three';
import { createClassSpriteSheets, createCustomHeroSheet, HeroSpriteSheet } from '../assets/classSprites';
import { currentHeroPose, FRAME_HEIGHT, FRAME_WIDTH, SOLE } from '../assets/heroAnimation';
import { createMobSprites, createNpcTexture, getMobFrameTexture, MobSpriteSet } from '../assets/mobSprites';
import { canvasToPixelTexture, createPixelSurface, px } from '../assets/pixelArt';
import { createTileTextures, TileTextureSet } from '../assets/tileTextures';
import { getTileAt, organicOvalRadiusScale, SKY_Z } from '../sim/map';
import {
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  CoreSlot,
  EquippedGear,
  GameMap,
  HazardTelegraph,
  MapProp,
  MobKind,
  MobState,
  PlayerClass,
  PlayerState,
  PondDef,
  ProjectileState,
  SimEvent,
  WorldDrop,
  WorldSnapshot,
  vectorToDirection8,
} from '../sim/types';
import { CameraController } from './camera';
import { SkillVfx } from './skillVfx';
import { SNAIL_DISMOUNT_ANIM_TIME, SNAIL_MOUNT_ANIM_TIME } from '../sim/player';
import { ITEM_BY_ID } from '../data/items';
import { itemIconRaster } from '../assets/itemIcons';

const CAMERA_YAW = Math.PI / 4;
const CAMERA_HORIZ_DIST = Math.hypot(10.5, 10.5);
const CAMERA_COS_PITCH = CAMERA_HORIZ_DIST / Math.hypot(14.2, CAMERA_HORIZ_DIST);
const VERTICAL_SPRITE_SCALE = 1 / CAMERA_COS_PITCH;

interface DropVisual {
  group: THREE.Group;
  spinObj: THREE.Object3D;
  shadow: THREE.Mesh;
  phase: number;
  spinSpeed: number;
  wobble: boolean;
}

const PROP_CHUNK = 16;
const TERRAIN_CHUNK = 16;
const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.BackSide });
const EDGE_LINE_MAT = new THREE.LineBasicMaterial({ color: 0x11151d });

function addBlackOutline(mesh: THREE.Mesh, tx = 1.07, ty = 1.06, tz = 1.07): void {
  const outline = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  outline.scale.set(tx, ty, tz);
  mesh.add(outline);
}

interface DustParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity?: number;
}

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

interface DummyVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  knockX: number;
  knockZ: number;
  bendZ: number;
  bendVelZ: number;
  bendX: number;
  bendVelX: number;
  flashTimer: number;
}

interface MobVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
  /** Enraged-boss ground glow; shares one geometry + material across all bosses. */
  glow?: THREE.Mesh;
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
  private readonly mobSprites: MobSpriteSet;
  private readonly sun: THREE.DirectionalLight;
  private readonly ambient: THREE.HemisphereLight;
  private readonly weather = new WorldWeather();
  private readonly flameFlashLight: THREE.PointLight;
  private readonly playerGroup = new THREE.Group();
  private readonly playerBillboardPivot = new THREE.Group();
  private readonly snailMountGroup = new THREE.Group();
  private readonly snailHeadlights = new THREE.Group();
  private readonly playerMesh: THREE.Mesh;
  private readonly playerShadow: THREE.Mesh;

  private readonly waterMeshes: Array<{ mesh: THREE.Mesh; tex: THREE.CanvasTexture; baseY: number; isLava: boolean; cx: number; cz: number }> = [];
  private readonly particles: DustParticle[] = [];
  private readonly slashEffects: SlashVfx[] = [];
  private readonly ringEffects: RingVfx[] = [];
  private readonly lineEffects: LineVfx[] = [];
  private readonly laserBeams: Array<{ mesh: THREE.Mesh; life: number; maxLife: number }> = [];
  private readonly dummies = new Map<string, DummyVisual>();
  private readonly mobVisuals = new Map<string, MobVisual>();
  private readonly enrageGlowGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  private readonly enrageGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff4a1a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  private readonly dropVisuals = new Map<string, DropVisual>();
  /** One shared sprite material per item id, so every drop of an item reuses its icon texture. */
  private readonly dropIconMats = new Map<string, THREE.SpriteMaterial | null>();
  private readonly propChunks = new Map<number, THREE.Group>();
  private readonly terrainChunks = new Map<number, THREE.Group>();
  private readonly terrainRoot = new THREE.Group();
  private readonly activeTerrainChunks = new Set<THREE.Group>();
  private readonly activePropChunks = new Set<THREE.Group>();
  /** Landmarks too tall for the chunk window (the Mason's Tower): mounted while within TALL_RANGE. */
  private readonly tallLandmarks: THREE.Group[] = [];
  private lastMobList: readonly Readonly<MobState>[] | null = null;
  private lastMobCount = 0;
  /** Which residents of the shown room are standing (an encounter swaps them), as an id list. */
  private lastRoomNpcs = '';
  private lastVisibilityX = -1;
  private lastVisibilityZ = -1;
  private shadowAnchorX = Infinity;
  private shadowAnchorY = Infinity;
  private shadowAnchorZ = Infinity;
  private shadowMinute = -1;
  private lastGateState: boolean | undefined;
  private alienGateSealMesh: THREE.Group | null = null;
  private readonly hotDogGuards: GateGuardVisual[] = [];
  /** 0 = swords crossed, 1 = stood aside; -1 until the first snapshot so loading snaps straight to the pose. */
  private hotDogGatePose = -1;
  private readonly swingingBells: THREE.Object3D[] = [];
  private readonly windmillSails: THREE.Object3D[] = [];
  private readonly floatingCrystals: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  private readonly chestVisuals = new Map<string, { lidPivot: THREE.Group; glow: THREE.Mesh; opened: boolean }>();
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
  private readonly npcMeshes: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];
  private readonly projVisuals = new Map<string, THREE.Mesh>();
  private readonly skillVfx: SkillVfx;
  private readonly hazardVisuals = new Map<string, THREE.Mesh>();

  private readonly slashTexture = createSlashArcTexture();
  private readonly flamingSlashTexture = createFlamingSlashTexture();
  private readonly slashGeo = new THREE.PlaneGeometry(2.88, 2.88);
  private readonly flamingSlashGeo = new THREE.PlaneGeometry(5.3, 5.3);
  private readonly particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private readonly dropOrbGeo = new THREE.OctahedronGeometry(0.17, 0);
  private readonly dropCoinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.055, 10);
  private readonly dropCoinEmblemGeo = new THREE.BoxGeometry(0.12, 0.075, 0.12);
  private readonly dropBagGeo = new THREE.BoxGeometry(0.28, 0.24, 0.28);
  private readonly dropClaspGeo = new THREE.BoxGeometry(0.12, 0.12, 0.31);
  private readonly dropShadowGeo = new THREE.CircleGeometry(0.22, 10);
  private readonly dropShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b121c,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  private readonly projOrbGeo = new THREE.SphereGeometry(0.18, 6, 6);
  private readonly projArrowGeo = new THREE.BoxGeometry(0.55, 0.08, 0.08);
  private readonly particleMat = new THREE.MeshBasicMaterial({ color: 0xeef2d8, transparent: true, opacity: 0.85 });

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

    this.tiles = createTileTextures();
    this.mobSprites = createMobSprites();
    this.classSprites = createClassSpriteSheets();
    this.slashGeo.rotateX(-Math.PI / 2);
    this.flamingSlashGeo.rotateX(-Math.PI / 2);
    this.dropShadowGeo.rotateX(-Math.PI / 2);

    this.scene.add(this.outdoors);
    this.buildBatchedTerrain(map);
    this.buildProps(map);
    this.buildNpcs(map);
    this.buildButterflies(map);
    this.buildSnailMount();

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
      (x, y, z, vx, vy, vz, color, life, gravity) => this.spawnSpark(x, y, z, vx, vy, vz, color, life, gravity),
      (x, y, z, radius, color) => this.spawnRingVfx(x, y, z, radius, color),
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
    if(this.alienGateSealMesh && this.lastGateState!==snapshot.xenonGateUnlocked){
      this.lastGateState=snapshot.xenonGateUnlocked;
      this.alienGateSealMesh.visible=!snapshot.xenonGateUnlocked;
      this.renderer.shadowMap.needsUpdate=true;
    }
    this.stepHotDogGuards(snapshot.hotDogGateOpen, dt);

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
    this.updateSnailMountVisual(player, rp, snapshot.time.night && !snapshot.room);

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

    for (const wm of this.waterMeshes) {
      const speed = wm.isLava ? 0.045 : 0.065;
      wm.tex.offset.x = (this.elapsedTime * speed) % 1;
      wm.tex.offset.y = Math.sin(this.elapsedTime * (wm.isLava ? 0.8 : 1.3) + wm.cx) * 0.08;
      // Occasional tiny rising lava ember spark when player is near a lava pool
      if (wm.isLava && Math.hypot(player.x - wm.cx, player.z - wm.cz) < 16 && Math.random() < dt * 2.4) {
        this.spawnBurst(
          wm.cx + (Math.random() - 0.5) * 3.0,
          wm.baseY + 0.08,
          wm.cz + (Math.random() - 0.5) * 2.0,
          1,
          Math.random() > 0.4 ? 0xff9f1c : 0xffe066,
        );
      }
    }

    this.updateParticles(dt);
    this.updateSlashEffects(dt);
    this.updateRingEffects(dt);
    this.updateLineEffects(dt);
    this.updateLaserBeams(dt);
    this.updateDummies(dt);
    this.updatePropChunkVisibility(player.x, player.z);
    this.updateMobs(snapshot.mobs, player.x, player.z);
    this.updateDrops(snapshot.drops);
    this.updateProjectiles(snapshot.projectiles);
    this.skillVfx.update(player, snapshot.summons, snapshot.projectiles, dt, this.elapsedTime);
    this.updateHazards(snapshot.hazards);
    this.updateAmbientAtmosphere(snapshot, dt);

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
        this.spawnBurst(ev.x, ev.y + 0.05, ev.z, 5, 0xeef2d8);
        break;
      case 'double_jumped': {
        this.landingTimer = 0;
        const color =
          ev.className === 'Mage' ? 0x74d7ff : ev.className === 'Archer' ? 0x69db7c : 0xffe066;
        this.spawnDoubleJumpBoost(ev.x, ev.y, ev.z, ev.dirX, ev.dirZ, color);
        break;
      }
      case 'landed':
        this.landingTimer = ev.impactSpeed > 7 ? 0.14 : 0.095;
        this.spawnBurst(ev.x, ev.y + 0.05, ev.z, ev.impactSpeed > 7 ? 7 : 4, 0xeef2d8);
        break;
      case 'slash':
        this.spawnSlashArc(ev.x, ev.y, ev.z, ev.angle, false, ev.reach);
        break;
      case 'flaming_slash':
        this.flameFlashTimer = 0.28;
        this.triggerShake(0.26, 0.16);
        this.spawnSlashArc(ev.x, ev.y, ev.z, ev.angle, true, ev.reach);
        this.spawnBurst(ev.x + Math.cos(ev.angle) * 2.1, ev.y, ev.z + Math.sin(ev.angle) * 2.1, 18, 0xff7b00);
        break;
      case 'aoe_burst':
        this.triggerShake(0.24, 0.16);
        this.spawnRingVfx(ev.x, ev.y, ev.z, ev.radius, ev.color);
        if (ev.radius >= 3.8) {
          this.spawnRingVfx(ev.x, ev.y + 0.12, ev.z, ev.radius * 0.68, 0xfff3b0);
        }
        this.spawnBurst(ev.x, ev.y, ev.z, ev.radius >= 3.8 ? 20 : 12, ev.color);
        break;
      case 'chain_arc':
        this.spawnChainLine(ev.x1, ev.y1, ev.z1, ev.x2, ev.y2, ev.z2, ev.color);
        break;
      case 'dash_blink':
        this.spawnBurst(ev.fromX, ev.y, ev.fromZ, 8, ev.color);
        this.spawnBurst(ev.toX, ev.y, ev.toZ, 8, ev.color);
        break;
      case 'camera_lock':
        this.cameraController.lockForMovementSkill();
        this.cameraLockTimer = ev.duration;
        break;
      case 'dummy_hit':
        this.triggerDummyHit(ev.propId, ev.hitDirX, ev.hitDirZ);
        this.spawnBurst(ev.x, ev.y - 0.55, ev.z, ev.isFlaming ? 9 : 5, ev.isFlaming ? 0xff7b00 : 0xffe066);
        break;
      case 'mob_hit':
        if (ev.isCrit || ev.isFlaming) this.triggerShake(0.18, 0.1);
        this.spawnBurst(ev.x, ev.y - 0.3, ev.z, ev.killed ? 14 : 6, ev.isFlaming ? 0xff7b00 : 0xffe066);
        break;
      case 'player_hit':
        this.triggerShake(0.28, 0.16);
        this.landingTimer = 0;
        break;
      case 'level_up':
      case 'rank_up':
        this.spawnRingVfx(ev.x, ev.y - 0.8, ev.z, 2.4, 0xffd166);
        this.spawnBurst(ev.x, ev.y - 0.4, ev.z, 18, 0xfff3b0);
        break;
      case 'player_burn_fx':
        this.spawnBurst(ev.x, ev.y, ev.z, 5, Math.random() < 0.5 ? 0xff5400 : 0xffbe0b);
        break;
      case 'swim_splash':
        this.spawnBurst(ev.x, ev.y, ev.z, 4, ev.lava ? 0xff6b1a : 0x74c0fc);
        break;
      case 'ground_slam':
        this.triggerShake(0.32, 0.22);
        this.spawnRingVfx(ev.x, ev.y, ev.z, ev.radius, ev.color);
        this.spawnRingVfx(ev.x, ev.y + 0.14, ev.z, ev.radius * 0.62, 0xfff3b0);
        this.spawnBurst(ev.x, ev.y + 0.2, ev.z, 24, ev.color);
        break;
      case 'boss_phase': {
        // Phase roar: big shake, double shock ring and a capped burst (spawnBurst respects the cap).
        const color = ev.enraged ? 0xff4a1a : 0xffd166;
        this.triggerShake(ev.enraged ? 0.62 : 0.42, ev.final ? 1.15 : 0.9);
        this.spawnRingVfx(ev.x, ev.y + 0.12, ev.z, ev.final ? 7 : 5.5, color);
        this.spawnRingVfx(ev.x, ev.y + 0.24, ev.z, 3.2, 0xfff3b0);
        this.spawnBurst(ev.x, ev.y + 1.2, ev.z, 18, color);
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
        this.spawnAlienLaserBeam(ev.x1, ev.y1, ev.z1, ev.x2, ev.y2, ev.z2);
        this.spawnBurst(ev.x1, ev.y1, ev.z1, 10, 0x3ef7ff);
        this.spawnBurst(ev.x2, ev.y2, ev.z2, 18, 0xff3df2);
        break;
    }
  }

  private spawnSlashArc(x: number, y: number, z: number, angle: number, isFlaming: boolean, reach = 2.76): void {
    const mat = new THREE.MeshBasicMaterial({
      map: isFlaming ? this.flamingSlashTexture : this.slashTexture,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(isFlaming ? this.flamingSlashGeo : this.slashGeo, mat);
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

  /**
   * MapleStory-style Flash Jump / Double Jump boost VFX rendered BEHIND the character:
   * an expanding vertical energy shockwave ring + backward jet particles!
   */
  private spawnDoubleJumpBoost(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    color: number,
  ): void {
    // Position the boost ring directly behind the character's kick-off point
    const behindX = x - dirX * 0.45;
    const behindZ = z - dirZ * 0.45;
    const geo = new THREE.RingGeometry(0.32, 0.58, 16);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(behindX, y + 0.25, behindZ);
    // Orient ring perpendicular to movement direction so it looks like a crisp air-boost shockwave behind them!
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

    // Secondary crisp ground/air wind halo beneath boots
    this.spawnRingVfx(behindX, y, behindZ, 1.1, 0xffffff);

    // Streaking backward boost sparks behind the character
    if (this.particles.length <= 90) {
      for (let i = 0; i < 10; i++) {
        const spread = (Math.random() - 0.5) * 0.8;
        const speed = 2.6 + Math.random() * 2.4;
        const a = Math.atan2(-dirZ, -dirX) + spread;
        const pMat = this.particleMat.clone();
        pMat.color.setHex(i % 2 === 0 ? color : 0xffffff);
        const pMesh = new THREE.Mesh(this.particleGeo, pMat);
        pMesh.position.set(behindX, y + 0.1 + Math.random() * 0.35, behindZ);
        this.scene.add(pMesh);
        this.particles.push({
          mesh: pMesh,
          vx: Math.cos(a) * speed,
          vy: 0.4 + Math.random() * 1.1,
          vz: Math.sin(a) * speed,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.14,
        });
      }
    }
  }

  private spawnRingVfx(x: number, y: number, z: number, maxRadius: number, color: number): void {
    const geo = new THREE.RingGeometry(0.65, 1.0, 20);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.ringEffects.push({ mesh, life: 0, maxLife: 0.34, maxRadius });
  }

  private spawnChainLine(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color = 0x90e0ef): void {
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

  /** Thick high-energy double-layered Xenon Guard Laser Beam! */
  private spawnAlienLaserBeam(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = Math.max(0.1, dir.length());
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    // Outer neon-magenta beam halo + inner blinding white-cyan laser core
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

    // Crisp straight beam line overlay for pixel-sharp laser read
    const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    const line = new THREE.Line(lineGeo, lineMat);
    this.scene.add(line);
    this.lineEffects.push({ line, life: 0, maxLife: 0.36 });
  }

  /** One particle with an explicit velocity (skill embers, beam sparks); respects the 90-particle combat cap. */
  private spawnSpark(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life: number, gravity: number): void {
    if (this.particles.length >= 90) return;
    const mat = this.particleMat.clone();
    mat.color.setHex(color);
    const mesh = new THREE.Mesh(this.particleGeo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.particles.push({ mesh, vx, vy, vz, life: 0, maxLife: life, gravity });
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: number): void {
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

  private updateParticles(dt: number): void {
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

  private buildButterflies(map:GameMap): void {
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
      this.outdoors.add(grp);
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

  /** The causeway guards step aside (or back) when the gate state changes; loading snaps to the pose. */
  private stepHotDogGuards(open: boolean, dt: number): void {
    const target = open ? 1 : 0;
    if (this.hotDogGatePose === target || !this.hotDogGuards.length) return;
    this.hotDogGatePose = this.hotDogGatePose < 0 ? target
      : target > this.hotDogGatePose ? Math.min(1, this.hotDogGatePose + dt * 0.8) : Math.max(0, this.hotDogGatePose - dt * 0.8);
    for (const guard of this.hotDogGuards) poseHotDogGuard(guard, this.hotDogGatePose);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private updateAmbientAtmosphere(snapshot: WorldSnapshot, dt: number): void {
    const t = this.elapsedTime;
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
    if (snapshot.room || this.reducedMotion.matches) return;
    this.ambientParticleTimer += dt;
    if (this.ambientParticleTimer < 0.17 || this.particles.length > 74) return;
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

    const mat = this.particleMat.clone();
    mat.color.setHex(colorHex);
    const mesh = new THREE.Mesh(this.particleGeo, mat);
    mesh.position.set(
      player.x + (Math.random() - 0.5) * 20,
      spawnY,
      player.z + (Math.random() - 0.5) * 20,
    );
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx,
      vy,
      vz,
      life: 0,
      maxLife: 1.7 + Math.random() * 0.8,
      gravity: 0,
    });
  }

  private updateSlashEffects(dt: number): void {
    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const fx = this.slashEffects[i];
      fx.life += dt;
      if (fx.life >= fx.maxLife) {
        this.scene.remove(fx.mesh);
        (fx.mesh.material as THREE.Material).dispose();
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
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.96;
    }
  }

  private updateRingEffects(dt: number): void {
    for (let i = this.ringEffects.length - 1; i >= 0; i--) {
      const r = this.ringEffects[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.ringEffects.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      if (r.driftX) r.mesh.position.x += r.driftX * dt;
      if (r.driftZ) r.mesh.position.z += r.driftZ * dt;
      r.mesh.scale.setScalar(0.2 + t * r.maxRadius);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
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
      // Preserve full Y length from guard to player while narrowing thickness and fading cleanly!
      b.mesh.scale.set(0.35 + remain * 0.9, 1, 0.35 + remain * 0.9);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = remain * 0.96;
    }
  }

  private triggerDummyHit(propId: string, hitDirX: number, hitDirZ: number): void {
    const dummy = this.dummies.get(propId);
    if (!dummy) return;
    dummy.knockX = hitDirX * 0.22;
    dummy.knockZ = hitDirZ * 0.22;
    dummy.bendZ = -hitDirX * 0.44;
    dummy.bendVelZ = -hitDirX * 3.8;
    dummy.bendX = hitDirZ * 0.34;
    dummy.bendVelX = hitDirZ * 3.0;
    dummy.flashTimer = 0.095;
  }

  private updateDummies(dt: number): void {
    const springK = 190;
    const damping = 12;
    const knockReturn = 1 - Math.exp(-15 * dt);
    for (const d of this.dummies.values()) {
      d.knockX += (0 - d.knockX) * knockReturn;
      d.knockZ += (0 - d.knockZ) * knockReturn;
      d.bendVelZ += (-springK * d.bendZ - damping * d.bendVelZ) * dt;
      d.bendZ += d.bendVelZ * dt;
      d.bendVelX += (-springK * d.bendX - damping * d.bendVelX) * dt;
      d.bendX += d.bendVelX * dt;
      d.mesh.position.set(d.baseX + d.knockX, d.baseY, d.baseZ + d.knockZ);
      d.mesh.rotation.z = d.bendZ;
      d.mesh.rotation.x = d.bendX;
      if (d.flashTimer > 0) {
        d.flashTimer = Math.max(0, d.flashTimer - dt);
        d.material.color.setHex(d.flashTimer > 0 ? 0xffe8a3 : 0xffffff);
      }
    }
  }

  private ensureMobVisual(mob: Readonly<MobState>): MobVisual {
    const existing = this.mobVisuals.get(mob.id);
    if (existing) return existing;

    const sizes: Record<MobKind, [number, number]> = {
      healing_pillar:[1.28,44/36],
      slime: [1.05, 28 / 32],
      snow_slime: [1.16, 28 / 32],
      goblin: [1.16, 36 / 32],
      snow_goblin: [1.26, 36 / 32],
      mushroom: [1.12, 1.0],
      bat: [1.15, 28 / 32],
      frost_wolf: [1.45, 32 / 36],
      skeleton: [1.28, 38 / 32],
      magma_golem: [1.65, 42 / 40],
      ignis_rex: [2.55, 56 / 52],
      cloud_zombie: [1.28, 38 / 32],
      cloud_slime: [1.38, 32 / 40],
      cloud_colossus: [2.95, 60 / 64],
      tide_crab: [1.75, 60 / 64],
      reef_lancer: [1.9, 60 / 64],
      brine_seer: [1.8, 60 / 64],
      reed_heron: [1.6,60/64],
      bamboo_marten: [1.5,60/64],
      tea_hare: [1.4,60/64],
      cinder_gecko: [1.65,60/64],
      bell_crane: [1.9,60/64],
      kilnmaster: [3.4,60/64],
      bell_keeper: [3.5,60/64],
      pearl_regent: [3.25, 60 / 64],
      dial_wisp: [1.55, 60 / 64],
      brass_knight: [2.05, 60 / 64],
      eclipse_moth: [2.1, 60 / 64],
      last_astronomer: [3.45, 60 / 64],
      plasma_fiend: [1.55, 40 / 36],
      space_reindeer: [1.75, 42 / 40],
      clown_astronaut: [1.65, 42 / 36],
      crag_hopper: [1.65, 38 / 40],
      hollow_goblin: [1.26, 36 / 32],
      xenon_octopus: [4.2, 56 / 56],
      hotdog_dog: [1.7, 32 / 40],
      hotdog_knight: [1.8, 48 / 40],
      hotdog_dragon: [2.6, 52 / 60],
      frank_king: [4.0, 64 / 64],
      rimebound_yaroslav: [2.75, 56 / 48],
    };
    const [baseWidth, aspect] = sizes[mob.kind];
    const w=baseWidth*monsterSizes[mob.size].scale;
    const h = w * aspect * VERTICAL_SPRITE_SCALE;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);

    const material = new THREE.MeshBasicMaterial({
      map: this.mobSprites[mob.kind].idle,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.y = CAMERA_YAW;
    this.scene.add(mesh);

    const shadowGeo = new THREE.CircleGeometry(mob.isBoss ? 0.78 : 0.36*monsterSizes[mob.size].scale, 14);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.38, depthWrite: false });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.scene.add(shadow);

    const vis: MobVisual = { mesh, material, shadow };
    this.mobVisuals.set(mob.id, vis);
    return vis;
  }

  private updatePropChunkVisibility(playerX: number, playerZ: number): void {
    const qx=Math.floor(playerX/4)*4, qz=Math.floor(playerZ/4)*4;
    if(qx===this.lastVisibilityX && qz===this.lastVisibilityZ)return;
    this.lastVisibilityX=qx; this.lastVisibilityZ=qz;
    const mountNearby=(chunks:Map<number,THREE.Group>,active:Set<THREE.Group>,parent:THREE.Group,size:number)=>{
      const minX=Math.max(0,Math.floor((qx-22)/size)), maxX=Math.floor((qx+26)/size);
      const minZ=Math.max(0,Math.floor((qz-22)/size)), maxZ=Math.floor((qz+26)/size);
      const next=new Set<THREE.Group>();
      for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
        const group=chunks.get(z*256+x);
        if(!group)continue;
        next.add(group);
        if(!active.has(group))parent.add(group);
      }
      for(const group of active)if(!next.has(group))group.removeFromParent();
      active.clear();
      for(const group of next)active.add(group);
    };
    mountNearby(this.propChunks,this.activePropChunks,this.outdoors,PROP_CHUNK);
    mountNearby(this.terrainChunks,this.activeTerrainChunks,this.terrainRoot,TERRAIN_CHUNK);
    // A tall tower's top projects far up-screen of its base, so it stays mounted well past the chunk window.
    const TALL_RANGE=64;
    for(const tall of this.tallLandmarks){
      const near=Math.abs(tall.userData.x-qx)<=TALL_RANGE && Math.abs(tall.userData.z-qz)<=TALL_RANGE;
      if(near&&!tall.parent)this.outdoors.add(tall);
      else if(!near&&tall.parent)tall.removeFromParent();
    }
  }

  private updateMobs(mobs: readonly Readonly<MobState>[], playerX: number, playerZ: number): void {
    const RENDER_RANGE = 24;
    // Switching between the outdoor and a room's monster list, or a room fight ending, leaves visuals
    // whose mobs are no longer listed: hide them all; the loop below shows the listed ones again.
    if (mobs !== this.lastMobList || mobs.length < this.lastMobCount) {
      for (const vis of this.mobVisuals.values()) {
        vis.mesh.visible = vis.shadow.visible = false;
        if (vis.glow) vis.glow.visible = false;
      }
    }
    this.lastMobList = mobs;
    this.lastMobCount = mobs.length;
    const pulse = Math.sin(this.elapsedTime * 7);
    this.enrageGlowMat.opacity = 0.28 + 0.14 * pulse;
    for (const mob of mobs) {
      const inRange =
        mob.alive &&
        Math.abs(mob.x - playerX) <= RENDER_RANGE &&
        Math.abs(mob.z - playerZ) <= RENDER_RANGE;

      if (!inRange) {
        const existing = this.mobVisuals.get(mob.id);
        if (existing) {
          existing.mesh.visible = false;
          existing.shadow.visible = false;
          if (existing.glow) existing.glow.visible = false;
        }
        continue;
      }

      const vis = this.ensureMobVisual(mob);
      vis.mesh.visible = true;
      vis.shadow.visible = true;

      const tex = getMobFrameTexture(this.mobSprites, mob.kind, mob.state, mob.animTime, mob.grounded);
      if (vis.material.map !== tex) {
        vis.material.map = tex;
      }
      const tintHex =
        mob.hitFlashTimer > 0
          ? 0xff9b9b
          : (mob.freezeTimer ?? 0) > 0
            ? 0x74e8ff
            : mob.state === 'special'
              ? 0xffe082
              : mob.state === 'ranged'
                ? 0xb8f2ff
              : 0xffffff;
      vis.material.color.setHex(tintHex);
      const roaring = (mob.phaseTimer ?? 0) > 0;
      const enraged = mob.isBoss && Boolean(mob.enraged);
      if (mob.hitFlashTimer <= 0 && (mob.freezeTimer ?? 0) <= 0) {
        // Phase roar flashes gold; enraged bosses burn a pulsing red-orange (no new materials).
        if (roaring) vis.material.color.setHex(0xffc46b);
        else if (enraged) vis.material.color.setRGB(1, 0.5 + 0.12 * pulse, 0.3 + 0.1 * pulse);
      }

      const flip = mob.facingLeft ? -1 : 1;
      let sx = 1;
      let sy = 1;
      if (mob.state === 'dash') {
        sx = 1.2;
        sy = 0.85;
      } else if (mob.state === 'windup' || mob.state === 'ranged' || mob.state === 'special') {
        sx = 1.12;
        sy = 0.88;
      } else if (!mob.grounded) {
        sx = 0.9;
        sy = 1.12;
      }
      if (roaring) {
        sx *= 1.14 + 0.05 * Math.sin(this.elapsedTime * 38);
        sy *= 1.1;
      } else if (enraged) {
        const swell = 1 + 0.05 * pulse;
        sx *= swell;
        sy *= swell;
      }
      vis.mesh.position.set(mob.x, mob.y, mob.z);
      vis.mesh.scale.set(flip * sx, sy, 1);
      if (enraged || vis.glow) {
        if (!vis.glow) {
          vis.glow = new THREE.Mesh(this.enrageGlowGeo, this.enrageGlowMat);
          vis.glow.renderOrder = 1;
          this.scene.add(vis.glow);
        }
        vis.glow.visible = enraged;
        if (enraged) {
          const r = (mob.radius + 0.9) * (1 + 0.1 * pulse);
          vis.glow.position.set(mob.x, mob.groundY + 0.035, mob.z);
          vis.glow.scale.set(r, 1, r);
        }
      }

      const airH = Math.max(0, mob.y - mob.groundY);
      const sScale = Math.max(0.45, 1 - airH * 0.25);
      vis.shadow.position.set(mob.x, mob.groundY + 0.025, mob.z);
      vis.shadow.scale.set(sScale, 1, sScale * 0.78);
    }
  }

  private updateDrops(drops: readonly Readonly<WorldDrop>[]): void {
    const activeIds = new Set<string>();
    for (const d of drops) {
      activeIds.add(d.id);
      let vis = this.dropVisuals.get(d.id);
      if (!vis) {
        const group = new THREE.Group();
        const spinObj = new THREE.Group();
        let spinSpeed = 3.2;
        let wobble = false;

        if (d.kind === 'xp_orb') {
          const orb = new THREE.Mesh(this.dropOrbGeo, new THREE.MeshBasicMaterial({ color: 0x48cae4 }));
          addBlackOutline(orb, 1.25, 1.25, 1.25);
          spinObj.add(orb);
          spinSpeed = 3.4;
          wobble = true;
        } else if (d.kind === 'gold') {
          // Upright embossed two-tone gold coin that spins crisply in 3D!
          const coin = new THREE.Mesh(this.dropCoinGeo, new THREE.MeshBasicMaterial({ color: 0xffc300 }));
          coin.rotation.x = Math.PI / 2;
          addBlackOutline(coin, 1.22, 1.22, 1.22);
          const emblem = new THREE.Mesh(this.dropCoinEmblemGeo, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
          emblem.rotation.x = Math.PI / 2;
          spinObj.add(coin, emblem);
          spinSpeed = 4.2;
        } else if (d.itemId === 'sigma_trace') {
          const prism = new THREE.Mesh(this.dropOrbGeo, new THREE.MeshBasicMaterial({ color: 0x56f0ff }));
          prism.scale.setScalar(1.65);
          addBlackOutline(prism, 1.24, 1.24, 1.24);
          spinObj.add(prism);
          spinSpeed = 2.8;
          wobble = true;
        } else if (d.itemId && this.dropIconMaterial(d.itemId)) {
          // The item's own pixel icon, billboarded and bobbing above its shadow.
          const icon = new THREE.Sprite(this.dropIconMaterial(d.itemId)!);
          icon.scale.set(0.66, 0.66, 1);
          icon.position.y = 0.08;
          spinObj.add(icon);
          spinSpeed = 0;
        } else {
          // Rotating purple-and-gold loot pouch
          const bag = new THREE.Mesh(this.dropBagGeo, new THREE.MeshBasicMaterial({ color: 0xb15eff }));
          addBlackOutline(bag, 1.18, 1.18, 1.18);
          const clasp = new THREE.Mesh(this.dropClaspGeo, new THREE.MeshBasicMaterial({ color: 0xffd166 }));
          clasp.position.y = 0.04;
          spinObj.add(bag, clasp);
          spinSpeed = 2.5;
        }

        group.add(spinObj);
        const shadow = new THREE.Mesh(this.dropShadowGeo, this.dropShadowMat);
        this.scene.add(group);
        this.scene.add(shadow);

        const phase = (d.x * 1.7 + d.z * 2.3) % (Math.PI * 2);
        vis = { group, spinObj, shadow, phase, spinSpeed, wobble };
        this.dropVisuals.set(d.id, vis);
      }

      // Pronounced hovering sine wave + smooth 360° rotation + responsive ground shadow!
      const wave = Math.sin(this.elapsedTime * 3.8 + vis.phase);
      const hoverY = 0.16 + wave * 0.14;
      vis.group.position.set(d.x, d.y + hoverY, d.z);
      vis.spinObj.rotation.y = this.elapsedTime * vis.spinSpeed + vis.phase;
      vis.spinObj.rotation.z = vis.wobble ? Math.sin(this.elapsedTime * 3.0 + vis.phase) * 0.24 : 0;

      const shadowY = Math.max(0.03, d.y - 0.31);
      vis.shadow.position.set(d.x, shadowY, d.z);
      const sScale = 0.92 - wave * 0.2;
      vis.shadow.scale.set(sScale, 1, sScale * 0.8);
    }

    for (const [id, vis] of this.dropVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.group);
        this.scene.remove(vis.shadow);
        this.dropVisuals.delete(id);
      }
    }
  }

  private dropIconMaterial(itemId: string): THREE.SpriteMaterial | null {
    let mat = this.dropIconMats.get(itemId);
    if (mat !== undefined) return mat;
    const item = ITEM_BY_ID[itemId];
    mat = null;
    if (item) {
      const raster = itemIconRaster(item);
      const size = Math.round(Math.sqrt(raster.length / 4));
      // DataTexture rows start at the bottom: flip the top-down icon raster.
      const flipped = new Uint8Array(raster.length);
      const row = size * 4;
      for (let y = 0; y < size; y++) flipped.set(raster.subarray(y * row, (y + 1) * row), (size - 1 - y) * row);
      const tex = new THREE.DataTexture(flipped, size, size, THREE.RGBAFormat);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.35, depthWrite: true });
    }
    this.dropIconMats.set(itemId, mat);
    return mat;
  }

  private updateProjectiles(projs: readonly Readonly<ProjectileState>[]): void {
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

  private updateHazards(hazards: readonly Readonly<HazardTelegraph>[]): void {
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

  private buildOrganicPond(pond: PondDef, parent: THREE.Group): void {
    const segments = 40;
    const bankY = pond.waterY;

    const makeShape = (mult: number) => {
      const shape = new THREE.Shape();
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const sc = organicOvalRadiusScale(a, pond.seed) * mult;
        const px0 = Math.cos(a) * pond.rx * sc;
        const pz0 = Math.sin(a) * pond.rz * sc;
        if (i === 0) shape.moveTo(px0, -pz0);
        else shape.lineTo(px0, -pz0);
      }
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      return geo;
    };

    // 1. Crisp black pixel ink outline framing the basin
    const ink = new THREE.Mesh(
      makeShape(1.1),
      new THREE.MeshBasicMaterial({ color: 0x12161f, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    ink.position.set(pond.cx, bankY + 0.01, pond.cz);
    parent.add(ink);

    // 2. Textured shoreline bank (sandy dirt, icy snow-crust, or charred volcanic basalt)
    const rimTex = pond.lava
      ? this.tiles.surfaces.obsidian[0]
      : pond.icy
        ? this.tiles.surfaces.snow[0]
        : this.tiles.surfaces.dirt[0];
    const bankTex = rimTex.clone();
    bankTex.wrapS = THREE.RepeatWrapping;
    bankTex.wrapT = THREE.RepeatWrapping;
    bankTex.repeat.set(0.6, 0.6);
    bankTex.needsUpdate = true;
    const rim = new THREE.Mesh(
      makeShape(1.06),
      new THREE.MeshLambertMaterial({ map: bankTex }),
    );
    rim.position.set(pond.cx, bankY + 0.018, pond.cz);
    rim.receiveShadow = true;
    parent.add(rim);

    // 3. Recessed dark inner basin wall shadow (gives clear sunken depth instead of flat sticker)
    const basinWallColor = pond.lava ? 0x3b0e0a : pond.icy ? 0x265b80 : 0x164263;
    const basinWall = new THREE.Mesh(
      makeShape(0.97),
      new THREE.MeshBasicMaterial({ color: basinWallColor }),
    );
    basinWall.position.set(pond.cx, bankY + 0.026, pond.cz);
    parent.add(basinWall);

    // 4. Bright shallow shoreline water / glowing molten lava edge
    const shallowColor = pond.lava ? 0xff7b00 : pond.icy ? 0x8cd7fa : 0x4db5e6;
    const shallow = new THREE.Mesh(
      makeShape(0.935),
      pond.lava
        ? new THREE.MeshBasicMaterial({ color: shallowColor })
        : new THREE.MeshLambertMaterial({ color: shallowColor }),
    );
    shallow.position.set(pond.cx, bankY + 0.034, pond.cz);
    shallow.receiveShadow = !pond.lava;
    parent.add(shallow);

    // 5. Animated deep pixel water / flowing magma core
    const baseTex = pond.lava ? this.tiles.lavaTex : pond.icy ? this.tiles.iceWater : this.tiles.surfaces.water[0];
    const tex = baseTex.clone();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.55, 0.55);
    tex.needsUpdate = true;

    const waterMat = pond.lava
      ? new THREE.MeshBasicMaterial({ map: tex })
      : new THREE.MeshLambertMaterial({ map: tex });
    const waterMesh = new THREE.Mesh(makeShape(0.83), waterMat);
    const surfaceY = bankY + 0.044;
    waterMesh.position.set(pond.cx, surfaceY, pond.cz);
    waterMesh.frustumCulled = false;
    waterMesh.receiveShadow = !pond.lava;
    parent.add(waterMesh);
    this.waterMeshes.push({ mesh: waterMesh, tex, baseY: surfaceY, isLava: Boolean(pond.lava), cx: pond.cx, cz: pond.cz });
  }

  /**
   * High-FPS Chunk-Culled Split-Pass Terrain Builder:
   * - Splits terrain into 36×36 visibility-culled chunks (only local 3×3 chunks render!)
   * - Splits elevated blocks into 1-material top planes + 1-material 4-wall open skirts
   *   (3× fewer draw calls than 6-material boxes, zero hidden bottom faces, zero terrain self-shadow overhead!)
   */
  private buildBatchedTerrain(map: GameMap): void {
    const terrainGroup = this.terrainRoot;
    const getTerrainChunk = (cx: number, cz: number): THREE.Group => {
      const key = cz * 256 + cx;
      let grp = this.terrainChunks.get(key);
      if (!grp) {
        grp = new THREE.Group();
        this.terrainChunks.set(key, grp);
      }
      return grp;
    };

    const surfaces=this.tiles.surfaces;
    const cliffTextures=[this.tiles.cliffEarthWall,this.tiles.mountainRockWall,this.tiles.snowCliffWall,
      this.tiles.obsidianWall,this.tiles.stoneWall,this.tiles.ruinWall,this.tiles.cloudWallSide,this.tiles.woodSide];
    const atlas=createTerrainAtlas([...Object.values(surfaces).flat(),...cliffTextures]);
    type TerrainInstance={x:number;y:number;z:number;tint:[number,number,number];rect:readonly number[]};
    type WallInstance=TerrainInstance&{h:number;direction:number};
    const flatBuckets=new Map<number,TerrainInstance[]>();
    const sideBuckets=new Map<number,WallInstance[]>();
    const chunkEdgeVerts=new Map<number,number[]>();
    const keyFor=(x:number,z:number)=>Math.floor(z/TERRAIN_CHUNK)*256+Math.floor(x/TERRAIN_CHUNK);
    const bucketFor=<T>(buckets:Map<number,T[]>,x:number,z:number):T[]=>{
      const key=keyFor(x,z);
      let list=buckets.get(key);
      if(!list){list=[];buckets.set(key,list);}
      return list;
    };
    const pushFlat=(texture:THREE.Texture,x:number,y:number,z:number,tint:[number,number,number])=>{
      bucketFor(flatBuckets,x,z).push({x,y,z,tint,rect:atlas.regions.get(texture)!});
    };
    const faces=[[0,1],[1,0],[0,-1],[-1,0]] as const;
    const pushSides=(tile:MapTile,texture:THREE.Texture,y:number,depth:number,tint:[number,number,number],smooth=false)=>{
      const x=tile.tx+.5,z=tile.tz+.5,rect=atlas.regions.get(texture)!;
      for(const [direction,[dx,dz]] of faces.entries()){
        const neighbor=getTileAt(map,tile.tx+dx,tile.tz+dz);
        if(smooth&&neighbor?.surface==='grass_hill')continue;
        const bottom=neighbor&&neighbor.surface!=='sky_void'?Math.max(y-depth,neighbor.height):y-depth;
        const h=y-bottom;
        if(h<.022)continue;
        bucketFor(sideBuckets,x,z).push({x:x+dx*.5,y:(y+bottom)/2,z:z+dz*.5,h,direction,tint,rect});
      }
    };
    const pushBlock=(tile:MapTile,top:THREE.Texture,side:THREE.Texture,depth:number,sky=false)=>{
      const tint=getLayerTint(tile.height,tile.tx,tile.tz,sky);
      pushFlat(top,tile.tx+.5,tile.height,tile.tz+.5,tint);
      pushSides(tile,side,tile.height,depth,tint);
    };
    const pushEdge = (tx: number, tz: number, x0: number, y: number, z0: number, x1: number, z1: number) => {
      const cx = Math.floor((tx + 0.5) / TERRAIN_CHUNK);
      const cz = Math.floor((tz + 0.5) / TERRAIN_CHUNK);
      const key = cz * 256 + cx;
      let arr = chunkEdgeVerts.get(key);
      if (!arr) {
        arr = [];
        chunkEdgeVerts.set(key, arr);
      }
      arr.push(x0, y, z0, x1, y, z1);
    };

    const tileHash = (tx: number, tz: number): number => {
      let h = (tx * 374761393 + tz * 668265263) ^ 0x5bf03635;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return (h ^ (h >>> 16)) >>> 0;
    };

    const getLayerTint = (topY: number, tx: number, tz: number, isSky: boolean): [number, number, number] => {
      const jitter = (((tileHash(tx + 17, tz + 31) % 100) / 100) - 0.5) * 0.06;
      if (isSky) {
        if (topY >= 8.0) return [1.18 + jitter, 1.19 + jitter, 1.22 + jitter];
        if (topY >= 7.75) return [1.06 + jitter, 1.07 + jitter, 1.1 + jitter];
        if (topY >= 7.6) return [0.92 + jitter, 0.96 + jitter, 1.0 + jitter];
        const stairBright = 0.86 + Math.min(0.32, (topY / 7.5) * 0.32);
        return [stairBright + jitter, stairBright + jitter, stairBright + 0.04 + jitter];
      }
      if (topY <= 0.05) return [0.84 + jitter, 0.86 + jitter, 0.89 + jitter];
      if (topY <= 0.35) return [0.95 + jitter, 0.95 + jitter, 0.94 + jitter];
      if (topY <= 0.85) return [1.05 + jitter, 1.04 + jitter, 0.99 + jitter];
      if (topY <= 1.55) return [1.15 + jitter, 1.14 + jitter, 1.08 + jitter];
      if (topY <= 2.4) return [1.23 + jitter, 1.23 + jitter, 1.2 + jitter];
      return [1.31 + jitter, 1.32 + jitter, 1.33 + jitter];
    };

    const hillBuckets = new Map<number,{pos:number[]; uv:number[]}>();

    const getCornerY = (vx: number, vz: number, selfHeight: number): number => {
      let sum = 0;
      let count = 0;
      let minH = selfHeight;
      for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const t = getTileAt(map, vx + dx, vz + dz);
        if (!t || t.surface==='sky_void') continue;
        const h = t.surface === 'water' || t.surface === 'lava' ? Math.max(0, t.height) : t.height;
        sum += h;
        count++;
        if (h < minH) minH = h;
      }
      if (count === 0 || minH >= selfHeight - 0.01) return selfHeight;
      return sum / count;
    };

    for (const tile of map.tiles) {
      if (tile.surface === 'sky_void') continue;
      const cx = tile.tx + 0.5;
      const cz = tile.tz + 0.5;
      const variants = surfaces[tile.surface];
      const vIdx = tileHash(tile.tx, tile.tz) % variants.length;
      const topMat = variants[vIdx];

      if (tile.surface === 'water' || tile.surface === 'lava') {
        const underSurface = tile.surface === 'lava' ? 'volcanic_ash' : tile.tx < WEST_PAD ? 'bun_turf' : authoredX(tile.tx,authoredZ(tile.tz)) < 168 ? (authoredZ(tile.tz) < 206 ? 'snow' : 'mountain_rock') : 'grass';
        pushFlat(surfaces[underSurface][0], cx, tile.height, cz, getLayerTint(tile.height, tile.tx, tile.tz, false));
        continue;
      }

      if (tile.surface === 'wood_bridge') {
        pushBlock(tile,topMat,this.tiles.woodSide,.16);
        continue;
      }

      if (
        tile.surface === 'cloud_step' ||
        tile.surface === 'cloud_stone' ||
        tile.surface === 'broken_plaza' ||
        tile.surface === 'cloud_turf' ||
        tile.surface === 'saltstone' ||
        tile.surface === 'brine_vent' ||
        tile.surface === 'dusk_slate' ||
        tile.surface === 'star_inlay'
      ) {
        const slabH = tile.surface === 'cloud_step' ? 0.32 : 0.62;
        pushBlock(tile,topMat,this.tiles.cloudWallSide,slabH,true);
        const y = tile.height + 0.015;
        const x0 = tile.tx;
        const x1 = tile.tx + 1;
        const z0 = tile.tz;
        const z1 = tile.tz + 1;
        const south = getTileAt(map, tile.tx, tile.tz + 1);
        const east = getTileAt(map, tile.tx + 1, tile.tz);
        const north = getTileAt(map, tile.tx, tile.tz - 1);
        const west = getTileAt(map, tile.tx - 1, tile.tz);
        if (!south || south.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z1, x1, z1);
        if (!east || east.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x1, y, z0, x1, z1);
        if (!north || north.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x1, z0);
        if (!west || west.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x0, z1);
        continue;
      }

      if (tile.height > 0.01 && tile.surface === 'grass_hill') {
        const h00 = getCornerY(tile.tx, tile.tz, tile.height);
        const h10 = getCornerY(tile.tx + 1, tile.tz, tile.height);
        const h01 = getCornerY(tile.tx, tile.tz + 1, tile.height);
        const h11 = getCornerY(tile.tx + 1, tile.tz + 1, tile.height);
        const x0 = tile.tx;
        const x1 = tile.tx + 1;
        const z0 = tile.tz;
        const z1 = tile.tz + 1;
        const key=Math.floor(cz/TERRAIN_CHUNK)*256+Math.floor(cx/TERRAIN_CHUNK);
        let hill=hillBuckets.get(key);
        if(!hill){hill={pos:[],uv:[]};hillBuckets.set(key,hill);}
        hill.pos.push(x0, h00, z0, x0, h01, z1, x1, h11, z1, x0, h00, z0, x1, h11, z1, x1, h10, z0);
        const [u,v,w,h]=atlas.regions.get(surfaces.grass_hill[0])!;
        hill.uv.push(u,v+h,u,v,u+w,v,u,v+h,u+w,v,u+w,v+h);

        const minC = Math.min(h00, h10, h01, h11);
        if (minC > 0.05) {
          pushSides(tile,this.tiles.cliffEarthWall,minC,minC+.4,getLayerTint(minC,tile.tx,tile.tz,false),true);
        }
        continue;
      }

      // Coastal cliff skirt on perimeter tiles bordering sky_void!
      const south = getTileAt(map, tile.tx, tile.tz + 1);
      const east = getTileAt(map, tile.tx + 1, tile.tz);
      const north = getTileAt(map, tile.tx, tile.tz - 1);
      const west = getTileAt(map, tile.tx - 1, tile.tz);
      const onCoastEdge =
        (!south || south.surface === 'sky_void') ||
        (!east || east.surface === 'sky_void') ||
        (!north || north.surface === 'sky_void') ||
        (!west || west.surface === 'sky_void');

      if (tile.height > 0.01 || onCoastEdge) {
        const blockH = (onCoastEdge ? tile.height + 1.2 : tile.height + 0.45);
        const sideMat =
          tile.surface === 'wood_deck'
            ? this.tiles.woodSide
            : tile.surface === 'snow' || tile.surface === 'snow_hill'
              ? this.tiles.snowCliffWall
              : tile.surface === 'mountain_rock'
                ? this.tiles.mountainRockWall
                : tile.surface === 'bun_turf' || tile.surface === 'kiln_clay'
                  ? this.tiles.cliffEarthWall
                  : tile.surface === 'obsidian' || tile.surface === 'volcanic_ash' || tile.surface === 'alien_turf' || tile.surface === 'alien_crater' || tile.surface === 'grill_plate'
                  ? this.tiles.obsidianWall
                  : tile.surface === 'stone_ruin'
                    ? this.tiles.ruinWall
                    : this.tiles.stoneWall;
        pushBlock(tile,topMat,sideMat,blockH);

        if (tile.height >= 0.12 || onCoastEdge) {
          const y = tile.height + 0.015;
          const x0 = tile.tx;
          const x1 = tile.tx + 1;
          const z0 = tile.tz;
          const z1 = tile.tz + 1;
          if (!south || south.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z1, x1, z1);
          if (!east || east.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x1, y, z0, x1, z1);
          if (!north || north.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x1, z0);
          if (!west || west.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x0, z1);
        }
      } else {
        pushFlat(topMat, cx, 0, cz, getLayerTint(0, tile.tx, tile.tz, false));
      }
    }

    const flatGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const faceGeo=new THREE.PlaneGeometry(1,1);
    const transform=new THREE.Object3D(), color=new THREE.Color();
    const addBatch=<T extends TerrainInstance>(key:number,list:T[],plane:THREE.PlaneGeometry,pose:(item:T)=>void)=>{
      const geo=plane.clone();
      const rects=new Float32Array(list.length*4);
      geo.setAttribute('atlasRect',new THREE.InstancedBufferAttribute(rects,4));
      const mesh=new THREE.InstancedMesh(geo,atlas.instanced,list.length);
      mesh.receiveShadow=true;
      for(const [i,item] of list.entries()){
        transform.position.set(item.x,item.y,item.z);
        pose(item);
        transform.updateMatrix();
        mesh.setMatrixAt(i,transform.matrix);
        mesh.setColorAt(i,color.setRGB(...item.tint));
        rects.set(item.rect,i*4);
      }
      mesh.computeBoundingSphere();
      const cz=Math.floor(key/256);
      getTerrainChunk(key-cz*256,cz).add(mesh);
    };
    for(const [key,list] of flatBuckets) addBatch(key,list,flatGeo,()=>{
      transform.scale.set(1,1,1);
      transform.rotation.y=0;
    });
    for(const [key,list] of sideBuckets) addBatch(key,list,faceGeo,item=>{
      transform.scale.set(1,item.h,1);
      transform.rotation.y=item.direction*Math.PI/2;
    });

    // Chunked crisp black ink elevation edge lines (only visible within local 3×3 chunks!)
    for (const [ck, verts] of chunkEdgeVerts.entries()) {
      if (verts.length === 0) continue;
      const cz = Math.floor(ck / 256);
      const cx = ck - cz * 256;
      const eGeo = new THREE.BufferGeometry();
      eGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      getTerrainChunk(cx, cz).add(new THREE.LineSegments(eGeo, EDGE_LINE_MAT));
    }

    for(const [key,hill] of hillBuckets){
      const hillGeo=new THREE.BufferGeometry();
      hillGeo.setAttribute('position',new THREE.Float32BufferAttribute(hill.pos,3));
      hillGeo.setAttribute('uv',new THREE.Float32BufferAttribute(hill.uv,2));
      hillGeo.computeVertexNormals();
      const mesh=new THREE.Mesh(hillGeo,atlas.material);
      mesh.receiveShadow=true;
      const cz=Math.floor(key/256);
      getTerrainChunk(key-cz*256,cz).add(mesh);
    }

    for (const pond of map.ponds) {
      this.buildOrganicPond(pond, terrainGroup);
    }

    // Sculpted tapered rocky undersides beneath the expanded Floating Sky Archipelago (y = 7.65)!
    const underRockMat = new THREE.MeshLambertMaterial({ color: '#53647a' });
    for (const [ux, uz, ur, uh] of [
      [116, 46, 16.0, 5.8],
      [219, 45, 19.0, 6.2],
      [316, 45, 16.0, 5.8],
      [424, 46, 17.5, 6.0],
    ]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(ur, uh, 8), underRockMat);
      cone.position.set(ux, 7.05 - uh / 2, uz);
      cone.rotation.x = Math.PI;
      addBlackOutline(cone, 1.03, 1.03, 1.03);
      terrainGroup.add(cone);
    }

    this.outdoors.add(terrainGroup);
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

  private buildSnailMount(): void {
    // Chunky 32-bit pixel-outlined 3D Giant Snail Mount!
    const bodyMat = new THREE.MeshLambertMaterial({ color: '#8ce9d8' });
    const bellyMat = new THREE.MeshLambertMaterial({ color: '#d8f9f0' });
    const shellMat = new THREE.MeshLambertMaterial({ color: '#e69f3a' });
    const swirlMat = new THREE.MeshLambertMaterial({ color: '#b5671d' });
    const saddleMat = new THREE.MeshLambertMaterial({ color: '#d9483b' });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#141720' });

    // Plump sliding snail foot/body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.05), bodyMat);
    body.position.set(0, 0.24, 0);
    body.castShadow = true;
    addBlackOutline(body, 1.06, 1.1, 1.05);
    this.snailMountGroup.add(body);

    const belly = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 2.15), bellyMat);
    belly.position.set(0, 0.09, 0);
    this.snailMountGroup.add(belly);

    // Big iconic spiral snail shell on back!
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.92, 10), shellMat);
    shell.rotation.z = Math.PI / 2;
    shell.position.set(0, 0.96, -0.22);
    shell.castShadow = true;
    addBlackOutline(shell, 1.06, 1.06, 1.06);
    this.snailMountGroup.add(shell);

    const swirl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.98, 8), swirlMat);
    swirl.rotation.z = Math.PI / 2;
    swirl.position.set(0, 0.96, -0.22);
    this.snailMountGroup.add(swirl);

    // Cozy crimson saddle pad atop the shell
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.76), saddleMat);
    saddle.position.set(0, 1.56, -0.15);
    addBlackOutline(saddle, 1.08, 1.15, 1.08);
    this.snailMountGroup.add(saddle);

    // Cute front head & twin bobbing eyestalks!
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.65), bodyMat);
    head.position.set(0, 0.52, 0.95);
    addBlackOutline(head, 1.08, 1.08, 1.08);
    this.snailMountGroup.add(head);

    const headlightLens = new THREE.BoxGeometry(0.12, 0.1, 0.025);
    const headlightGlow = new THREE.MeshBasicMaterial({ color: 0xffecaa });
    for (const sx of [-0.26, 0.26]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 6), bodyMat);
      stalk.position.set(sx, 0.98, 1.12);
      stalk.rotation.x = 0.25;
      addBlackOutline(stalk, 1.2, 1.05, 1.2);
      this.snailMountGroup.add(stalk);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), eyeMat);
      eye.position.set(sx, 1.25, 1.22);
      addBlackOutline(eye, 1.14, 1.14, 1.14);
      this.snailMountGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), pupilMat);
      pupil.position.set(sx, 1.25, 1.36);
      this.snailMountGroup.add(pupil);

      const lens = new THREE.Mesh(headlightLens, headlightGlow);
      lens.position.set(sx, 1.25, 1.414);
      const spotlight = new THREE.SpotLight(0xffecc1, 54, 10, 0.2, 0.5, 2);
      spotlight.position.copy(lens.position);
      spotlight.target.position.set(sx * 3.2, -0.55, 7.5);
      this.snailHeadlights.add(lens, spotlight, spotlight.target);
    }

    this.snailHeadlights.visible = false;
    this.snailMountGroup.add(this.snailHeadlights);
    this.snailMountGroup.visible = false;
    this.scene.add(this.snailMountGroup);
  }

  private updateSnailMountVisual(player: Readonly<PlayerState>, at: Readonly<{ x: number; y: number; z: number }>, night: boolean): void {
    const state = player.mountState;
    this.snailHeadlights.visible = night && state === 'riding';
    if (state === 'none') {
      this.snailMountGroup.visible = false;
      this.playerBillboardPivot.position.y = 0;
      return;
    }

    this.snailMountGroup.visible = true;
    // Screen-right world unit vector for our +45° isometric camera: (+cos45, -sin45)
    const rightX = Math.SQRT1_2;
    const rightZ = -Math.SQRT1_2;
    const duration = state === 'dismissing' ? SNAIL_DISMOUNT_ANIM_TIME : SNAIL_MOUNT_ANIM_TIME;
    const t = THREE.MathUtils.clamp(1 - player.mountAnimTimer / duration, 0, 1);
    const edgeDistance = this.cameraController.camera.right + 3;

    if (state === 'summoning') {
      const leap = THREE.MathUtils.clamp((t - 0.23) / 0.77, 0, 1);
      const offset = -edgeDistance * (1 - leap);
      this.snailMountGroup.position.set(
        at.x + rightX * offset,
        at.y + 2.35 * 4 * leap * (1 - leap),
        at.z + rightZ * offset,
      );
      this.snailMountGroup.rotation.set(0.22 * Math.sin(leap * Math.PI * 2), Math.atan2(rightX, rightZ), 0, 'YXZ');
      this.playerBillboardPivot.position.y = 0.96 * THREE.MathUtils.smoothstep(leap, 0.78, 1);
    } else if (state === 'riding') {
      const bob = Math.sin(this.elapsedTime * 7.5) * 0.06;
      this.snailMountGroup.position.set(at.x, at.y + bob, at.z);
      this.snailMountGroup.rotation.set(0, Math.atan2(Math.cos(player.facingAngle), Math.sin(player.facingAngle)), 0);
      this.playerBillboardPivot.position.y = 0.96 + bob;
    } else {
      // Dismounting: player hops off while the Giant Snail zooms off toward the RIGHT side of the screen!
      const ease = t * t;
      const offset = edgeDistance * ease;
      this.snailMountGroup.position.set(
        at.x + rightX * offset,
        player.groundY + Math.abs(Math.sin(t * Math.PI * 3)) * 0.16,
        at.z + rightZ * offset,
      );
      this.snailMountGroup.rotation.y = Math.atan2(rightX, rightZ);
      this.playerBillboardPivot.position.y = 0;
    }
  }

  private buildProps(map: GameMap): void {
    const getChunkGroup = (x: number, z: number): THREE.Group => {
      const cx = Math.floor(x / PROP_CHUNK);
      const cz = Math.floor(z / PROP_CHUNK);
      const key = cz * 256 + cx;
      let grp = this.propChunks.get(key);
      if (!grp) {
        grp = new THREE.Group();
        this.propChunks.set(key, grp);
      }
      return grp;
    };

    // Shared materials (zero redundant GPU shader clones across hundreds of props!)
    const crateMat = new THREE.MeshLambertMaterial({ map: this.tiles.crate });
    const barrelMats = [
      new THREE.MeshLambertMaterial({ map: this.tiles.barrelSide }),
      new THREE.MeshLambertMaterial({ map: this.tiles.barrelTop }),
      new THREE.MeshLambertMaterial({ map: this.tiles.barrelTop }),
    ];
    const barkMat = new THREE.MeshLambertMaterial({ map: this.tiles.barkTex });
    const deadBarkMat = new THREE.MeshLambertMaterial({ map: this.tiles.deadBarkTex });
    const oakLeafMat = new THREE.MeshLambertMaterial({ map: this.tiles.oakLeafTex });
    const pineLeafMat = new THREE.MeshLambertMaterial({ map: this.tiles.pineLeafTex });
    const snowPineLeafMat = new THREE.MeshLambertMaterial({ map: this.tiles.snowPineLeafTex });
    const bushLeafMat = new THREE.MeshLambertMaterial({ map: this.tiles.bushLeafTex });
    const pillarStoneMat = new THREE.MeshLambertMaterial({ map: this.tiles.pillarStoneTex });
    const mossyRockMat = new THREE.MeshLambertMaterial({ map: this.tiles.mossyRockTex });
    const snowRockMat = new THREE.MeshLambertMaterial({ map: this.tiles.mossyRockTex, color: '#d8e7f5' });
    const volcanicRockMat = new THREE.MeshLambertMaterial({ map: this.tiles.mossyRockTex, color: '#4c3e4a' });
    const skyRockMat = new THREE.MeshLambertMaterial({ map: this.tiles.pillarStoneTex, color: '#cdd9ea' });
    const houseWallMat = new THREE.MeshLambertMaterial({ map: this.tiles.houseWallTex });
    const houseRoofMat = new THREE.MeshLambertMaterial({ map: this.tiles.houseRoofTex });
    const innRoofMat = new THREE.MeshLambertMaterial({ map: this.tiles.houseRoofTex, color: '#8f3b2e' });
    const slateRoofMat = new THREE.MeshLambertMaterial({ map: this.tiles.ruinedRoofTex, color: '#3b5b8c' });
    const hallRoofMat = new THREE.MeshLambertMaterial({ map: this.tiles.ruinedRoofTex, color: '#524075' });
    const awningBlueMat = new THREE.MeshLambertMaterial({ color: '#3b82f6' });
    const awningGoldMat = new THREE.MeshLambertMaterial({ color: '#eab308' });
    const awningGreenMat = new THREE.MeshLambertMaterial({ color: '#2f9e44' });
    const darkTimberMat = new THREE.MeshLambertMaterial({ color: '#593b27' });
    const warmWindowMat = new THREE.MeshBasicMaterial({ color: '#ffe082' });
    const forgeGlowMat = new THREE.MeshBasicMaterial({ color: '#ff6b1a' });
    const goldTrimMat = new THREE.MeshLambertMaterial({ color: '#f5c451' });
    const waterMat = new THREE.MeshBasicMaterial({ color: '#48cae4' });
    const ruinedWallMat = new THREE.MeshLambertMaterial({ map: this.tiles.ruinedWallTex });
    const ruinedRoofMat = new THREE.MeshLambertMaterial({ map: this.tiles.ruinedRoofTex });
    const cloudMat = new THREE.MeshLambertMaterial({ color: '#eef6ff' });
    const crystalMat = new THREE.MeshLambertMaterial({ color: '#7b2cbf', emissive: '#3c096c' });
    const alienWallMat = new THREE.MeshLambertMaterial({ color: '#2b1d45' });
    const alienWallTrimMat = new THREE.MeshLambertMaterial({ color: '#4c2c7a' });
    const alienNeonPinkMat = new THREE.MeshBasicMaterial({ color: '#ff3df2' });
    const alienNeonCyanMat = new THREE.MeshBasicMaterial({ color: '#3ef7ff' });
    const alienGuardArmorMat = new THREE.MeshLambertMaterial({ color: '#3a235e' });
    const brazierFireMat = new THREE.MeshBasicMaterial({ color: '#ff7b00' });
    const awningRedMat = new THREE.MeshLambertMaterial({ color: '#d9483b' });
    const parchmentMat = new THREE.MeshLambertMaterial({ color: '#f3e5c2' });
    const shrineGlowMat = new THREE.MeshBasicMaterial({ color: '#66ffcc' });
    const shroomCapMat = new THREE.MeshLambertMaterial({ color: '#b5179e', emissive: '#480ca8' });
    const shroomRimMat = new THREE.MeshBasicMaterial({ color: '#56f0ff' });
    const iceCrystalMat = new THREE.MeshLambertMaterial({ color: '#8ce9ff', emissive: '#1e6091' });
    const coralMat = new THREE.MeshLambertMaterial({ color: '#ff758f', emissive: '#590d22' });
    const toriiRedMat = new THREE.MeshLambertMaterial({ color: '#c92a2a' });
    const hayMat = new THREE.MeshLambertMaterial({ color: '#e6b84c' });
    const sailMat = new THREE.MeshLambertMaterial({ color: '#f5ebd6' });
    const brassMat = new THREE.MeshLambertMaterial({ color: '#d4a348' });
    const ironBandMat = new THREE.MeshLambertMaterial({ color: '#3d4554' });
    // Training-ground armory: polished plate, bronze and a leather jerkin for the armor stands.
    const plateMats = [
      new THREE.MeshLambertMaterial({ color: '#aab4c3', emissive: '#262d38' }),
      new THREE.MeshLambertMaterial({ color: '#b07a3b', emissive: '#2e1c0c' }),
      new THREE.MeshLambertMaterial({ color: '#7a4a2a' }),
    ];
    const bladeMat = new THREE.MeshLambertMaterial({ color: '#dfe6ee' });
    const visorMat = new THREE.MeshBasicMaterial({ color: '#11151d' });
    const standPostGeo = new THREE.BoxGeometry(0.14, 1.9, 0.14);
    const standBaseGeo = new THREE.BoxGeometry(0.8, 0.12, 0.8);
    const standArmGeo = new THREE.BoxGeometry(1.0, 0.1, 0.1);
    const breastplateGeo = new THREE.BoxGeometry(0.62, 0.72, 0.36);
    const pauldronGeo = new THREE.BoxGeometry(0.3, 0.2, 0.42);
    const tassetGeo = new THREE.BoxGeometry(0.56, 0.26, 0.32);
    const helmGeo = new THREE.BoxGeometry(0.38, 0.4, 0.38);
    const visorGeo = new THREE.BoxGeometry(0.3, 0.07, 0.04);
    const plumeGeo = new THREE.BoxGeometry(0.08, 0.32, 0.3);
    const rackPostGeo = new THREE.BoxGeometry(0.14, 1.5, 0.14);
    const rackBarGeo = new THREE.BoxGeometry(1.9, 0.1, 0.12);
    const rackBladeGeo = new THREE.BoxGeometry(0.1, 1.15, 0.03);
    const rackGuardGeo = new THREE.BoxGeometry(0.32, 0.07, 0.07);
    const rackHaftGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.55, 5);
    const rackTipGeo = new THREE.ConeGeometry(0.08, 0.26, 4);
    const flowerColors = [
      new THREE.MeshBasicMaterial({ color: '#ff6b6b' }),
      new THREE.MeshBasicMaterial({ color: '#ffd43b' }),
      new THREE.MeshBasicMaterial({ color: '#74c0fc' }),
      new THREE.MeshBasicMaterial({ color: '#f783ac' }),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    ];

    // Shared geometries (massive draw/memory optimization for dense 3×3 zones!)
    const shadowGeo = new THREE.CircleGeometry(0.45, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.28, depthWrite: false });
    const oakTrunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 1.35, 6);
    const oakPuff0 = new THREE.DodecahedronGeometry(0.88, 1);
    const oakPuff1 = new THREE.DodecahedronGeometry(0.6, 1);
    const pineTrunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.0, 6);
    const pineCone0 = new THREE.ConeGeometry(1.06, 1.05, 6);
    const pineCone1 = new THREE.ConeGeometry(0.82, 0.98, 6);
    const pineCone2 = new THREE.ConeGeometry(0.54, 0.9, 6);
    const deadTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1.75, 6);
    const deadBranchGeo = new THREE.CylinderGeometry(0.06, 0.11, 0.9, 5);
    const bushGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const smallRockGeo = new THREE.DodecahedronGeometry(0.52, 0);
    const largeBoulderMainGeo = new THREE.DodecahedronGeometry(1.22, 0);
    const largeBoulderSideGeo = new THREE.DodecahedronGeometry(0.78, 0);
    const spireMainGeo = new THREE.ConeGeometry(1.1, 3.1, 6);
    const spireSideGeo = new THREE.ConeGeometry(0.68, 1.85, 5);
    const crystalGeo = new THREE.ConeGeometry(0.48, 2.1, 5);
    const pillarShaftGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.75, 8);
    const pillarCapGeo = new THREE.BoxGeometry(0.68, 0.22, 0.68);
    const fencePostGeo = new THREE.BoxGeometry(0.18, 0.95, 0.18);
    const fenceRailGeo = new THREE.BoxGeometry(1.85, 0.14, 0.12);
    const flowerStemGeo = new THREE.BoxGeometry(0.14, 0.16, 0.14);
    const flowerPetalsGeo = new THREE.BoxGeometry(0.22, 0.12, 0.22);
    const logGeo = new THREE.CylinderGeometry(0.24, 0.26, 1.65, 7);
    const cloudPuffGeo = new THREE.DodecahedronGeometry(0.75, 1);
    const lanternGeo = new THREE.PlaneGeometry(1.0, 1.6 * VERTICAL_SPRITE_SCALE);
    lanternGeo.translate(0, (1.6 * VERTICAL_SPRITE_SCALE) / 2, 0);
    const lanternMat = new THREE.MeshBasicMaterial({ map: this.tiles.lantern, transparent: true, alphaTest: 0.5 });
    const signGeo = new THREE.PlaneGeometry(1.08, 1.22 * VERTICAL_SPRITE_SCALE);
    signGeo.translate(0, (1.22 * VERTICAL_SPRITE_SCALE) / 2, 0);
    const signMat = new THREE.MeshBasicMaterial({ map: this.tiles.signpost, transparent: true, alphaTest: 0.5 });

    const getBiomeRockMat = (prop: MapProp): THREE.MeshLambertMaterial => {
      if (prop.z < SKY_Z) return skyRockMat;
      const sourceZ = authoredZ(prop.z);
      const sourceX = authoredX(prop.x,sourceZ);
      if (sourceX < 168) return snowRockMat;
      if (sourceX >= 288 && sourceZ < 206) return volcanicRockMat;
      return mossyRockMat;
    };

    const addBillboardProp = (
      parent: THREE.Group,
      prop: MapProp,
      geo: THREE.PlaneGeometry,
      mat: THREE.MeshBasicMaterial,
      sScale = 1,
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(prop.x, prop.baseY, prop.z);
      mesh.rotation.y = CAMERA_YAW;
      parent.add(mesh);

      if (sScale > 0) {
        const sh = new THREE.Mesh(shadowGeo, shadowMat);
        sh.position.set(prop.x, prop.baseY + 0.02, prop.z + 0.05);
        sh.scale.set(sScale, 1, sScale * 0.75);
        parent.add(sh);
      }
      return mesh;
    };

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
        this.tallLandmarks.push(tall);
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
      switch (prop.kind) {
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
        case 'tree': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? ((pi * 1.1) % 6.28);
          const trunk = new THREE.Mesh(oakTrunkGeo, barkMat);
          trunk.position.y = 0.68;
          trunk.castShadow = true;
          addBlackOutline(trunk, 1.12, 1.03, 1.12);
          g.add(trunk);
          const puffMain = new THREE.Mesh(oakPuff0, oakLeafMat);
          puffMain.position.set(0, 1.95, 0);
          puffMain.scale.set(1.06, 0.84, 1.06);
          puffMain.castShadow = true;
          addBlackOutline(puffMain, 1.07, 1.07, 1.07);
          g.add(puffMain);
          for (const [cx0, cy0, cz0] of [
            [-0.5, 1.65, 0.25],
            [0.5, 1.68, -0.2],
          ]) {
            const puff = new THREE.Mesh(oakPuff1, oakLeafMat);
            puff.position.set(cx0, cy0, cz0);
            puff.scale.set(1.04, 0.84, 1.04);
            puff.castShadow = true;
            addBlackOutline(puff, 1.07, 1.07, 1.07);
            g.add(puff);
          }
          propsGroup.add(g);
          break;
        }
        case 'tree_pine':
        case 'tree_snow_pine': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const lMat = prop.kind === 'tree_snow_pine' ? snowPineLeafMat : pineLeafMat;
          const trunk = new THREE.Mesh(pineTrunkGeo, barkMat);
          trunk.position.y = 0.5;
          trunk.castShadow = true;
          addBlackOutline(trunk, 1.14, 1.04, 1.14);
          g.add(trunk);
          const tiers: Array<[THREE.BufferGeometry, number, number]> = [
            [pineCone0, 1.1, 0],
            [pineCone1, 1.82, 0.4],
            [pineCone2, 2.48, 0.8],
          ];
          for (const [geo, ty, rot] of tiers) {
            const cone = new THREE.Mesh(geo, lMat);
            cone.position.y = ty;
            cone.rotation.y = rot;
            cone.castShadow = true;
            addBlackOutline(cone, 1.08, 1.06, 1.08);
            g.add(cone);
          }
          propsGroup.add(g);
          break;
        }
        case 'obsidian_crystal': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? (pi * 0.7);
          const spire = new THREE.Mesh(crystalGeo, crystalMat);
          spire.position.y = 1.02;
          spire.castShadow = true;
          addBlackOutline(spire, 1.1, 1.06, 1.1);
          g.add(spire);
          const sideShard = new THREE.Mesh(crystalGeo, crystalMat);
          sideShard.position.set(0.38, 0.56, 0.18);
          sideShard.scale.set(0.55, 0.58, 0.55);
          sideShard.rotation.z = -0.35;
          addBlackOutline(sideShard, 1.12, 1.08, 1.12);
          g.add(sideShard);
          propsGroup.add(g);
          break;
        }
        case 'house': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.85, 2.5), houseWallMat);
          body.position.y = 0.92;
          body.castShadow = true;
          body.receiveShadow = true;
          addBlackOutline(body, 1.04, 1.04, 1.04);
          g.add(body);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 4), houseRoofMat);
          roof.position.y = 2.52;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          addBlackOutline(roof, 1.05, 1.05, 1.05);
          g.add(roof);
          const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.95, 0.48), pillarStoneMat);
          chimney.position.set(0.95, 2.5, -0.55);
          addBlackOutline(chimney, 1.08, 1.06, 1.08);
          g.add(chimney);
          // Glowing cottage windows & timber door
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.1), darkTimberMat);
          door.position.set(0, 0.54, 1.26);
          g.add(door);
          for (const wx of [-0.95, 0.95]) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.1), warmWindowMat);
            win.position.set(wx, 1.08, 1.26);
            g.add(win);
          }
          propsGroup.add(g);
          break;
        }
        case 'town_inn': {
          // Grand two-story Timber Tavern & Inn with overhang, glowing windows, balcony & chimney!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.65, 3.2), pillarStoneMat);
          groundFloor.position.y = 0.82;
          groundFloor.castShadow = true;
          groundFloor.receiveShadow = true;
          addBlackOutline(groundFloor, 1.03, 1.04, 1.03);
          g.add(groundFloor);
          const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.55, 3.5), houseWallMat);
          upperFloor.position.y = 2.38;
          upperFloor.castShadow = true;
          addBlackOutline(upperFloor, 1.03, 1.04, 1.03);
          g.add(upperFloor);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(3.85, 1.7, 4), innRoofMat);
          roof.position.y = 3.98;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          addBlackOutline(roof, 1.04, 1.05, 1.04);
          g.add(roof);
          const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.4, 0.62), pillarStoneMat);
          chimney.position.set(1.5, 3.9, -0.75);
          addBlackOutline(chimney, 1.08, 1.05, 1.08);
          g.add(chimney);
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.12), darkTimberMat);
          door.position.set(0, 0.64, 1.62);
          g.add(door);
          for (const wx of [-1.45, 1.45]) {
            const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.12), warmWindowMat);
            w1.position.set(wx, 0.92, 1.62);
            g.add(w1);
          }
          for (const wx of [-1.5, 0, 1.5]) {
            const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.12), warmWindowMat);
            w2.position.set(wx, 2.4, 1.77);
            g.add(w2);
          }
          const sign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.14), goldTrimMat);
          sign.position.set(0.9, 1.5, 1.95);
          addBlackOutline(sign, 1.08, 1.1, 1.15);
          g.add(sign);
          propsGroup.add(g);
          break;
        }
        case 'town_smithy': {
          // Stone & Timber Blacksmith Forge with glowing orange hearth, chimney stack & anvil porch!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const workshop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 2.9), pillarStoneMat);
          workshop.position.set(-0.2, 0.95, 0);
          workshop.castShadow = true;
          workshop.receiveShadow = true;
          addBlackOutline(workshop, 1.04, 1.04, 1.04);
          g.add(workshop);
          const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 3.3), slateRoofMat);
          roof.position.set(-0.2, 2.02, 0);
          roof.rotation.z = -0.14;
          roof.castShadow = true;
          addBlackOutline(roof, 1.04, 1.15, 1.04);
          g.add(roof);
          const stack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.2, 0.85), pillarStoneMat);
          stack.position.set(-1.35, 1.6, -0.75);
          stack.castShadow = true;
          addBlackOutline(stack, 1.06, 1.03, 1.06);
          g.add(stack);
          const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 0.2), forgeGlowMat);
          hearth.position.set(-0.9, 0.65, 1.46);
          g.add(hearth);
          const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.42), darkTimberMat);
          anvil.position.set(1.25, 0.28, 1.05);
          addBlackOutline(anvil, 1.1, 1.1, 1.1);
          g.add(anvil);
          const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 2.4), darkTimberMat);
          canopy.position.set(1.5, 1.55, 0.25);
          addBlackOutline(canopy, 1.05, 1.2, 1.05);
          g.add(canopy);
          propsGroup.add(g);
          break;
        }
        case 'town_tower': {
          // Tall Stone Watchtower / Mage Guild Spire with pointed royal-blue roof & golden finial!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.6, 3.8, 8), pillarStoneMat);
          base.position.y = 1.9;
          base.castShadow = true;
          base.receiveShadow = true;
          addBlackOutline(base, 1.05, 1.02, 1.05);
          g.add(base);
          const parapet = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.55, 0.48, 8), houseWallMat);
          parapet.position.y = 3.92;
          addBlackOutline(parapet, 1.05, 1.08, 1.05);
          g.add(parapet);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(1.88, 2.3, 8), slateRoofMat);
          spire.position.y = 5.25;
          spire.castShadow = true;
          addBlackOutline(spire, 1.05, 1.04, 1.05);
          g.add(spire);
          const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldTrimMat);
          finial.position.y = 6.52;
          g.add(finial);
          for (const wy of [1.45, 2.85]) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.15), warmWindowMat);
            win.position.set(0, wy, 1.46);
            g.add(win);
          }
          propsGroup.add(g);
          break;
        }
        case 'town_apothecary': {
          // New Building Type #1: Emerald-shingle Apothecary Potion House with glowing green vial sign & herb boxes!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const body = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.0, 2.9), houseWallMat);
          body.position.y = 1.0;
          body.castShadow = true;
          body.receiveShadow = true;
          addBlackOutline(body, 1.04, 1.04, 1.04);
          g.add(body);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 1.65, 4), awningGreenMat);
          roof.position.y = 2.82;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          addBlackOutline(roof, 1.05, 1.05, 1.05);
          g.add(roof);
          const sign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.16), new THREE.MeshBasicMaterial({ color: '#51cf66' }));
          sign.position.set(0, 1.72, 1.54);
          addBlackOutline(sign, 1.1, 1.1, 1.2);
          g.add(sign);
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.2, 0.12), darkTimberMat);
          door.position.set(0, 0.62, 1.48);
          g.add(door);
          for (const wx of [-1.18, 1.18]) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.12), warmWindowMat);
            win.position.set(wx, 1.12, 1.48);
            g.add(win);
            const herb = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.34), bushLeafMat);
            herb.position.set(wx, 0.76, 1.62);
            g.add(herb);
          }
          propsGroup.add(g);
          break;
        }
        case 'town_library': {
          // New Building Type #2: Grand Two-Story Town Library & Clockhouse with teal-slate spire & stained glass!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const lower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 3.2), pillarStoneMat);
          lower.position.y = 1.1;
          lower.castShadow = true;
          lower.receiveShadow = true;
          addBlackOutline(lower, 1.03, 1.03, 1.03);
          g.add(lower);
          const belfry = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.2), houseWallMat);
          belfry.position.y = 2.95;
          belfry.castShadow = true;
          addBlackOutline(belfry, 1.04, 1.04, 1.04);
          g.add(belfry);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.85, 4), awningBlueMat);
          spire.position.y = 4.62;
          spire.rotation.y = Math.PI / 4;
          spire.castShadow = true;
          addBlackOutline(spire, 1.05, 1.05, 1.05);
          g.add(spire);
          const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 10), goldTrimMat);
          clock.rotation.x = Math.PI / 2;
          clock.position.set(0, 2.95, 1.16);
          g.add(clock);
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.38, 0.12), darkTimberMat);
          door.position.set(0, 0.7, 1.63);
          g.add(door);
          for (const wx of [-1.42, 1.42]) {
            const stained = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.92, 0.12), new THREE.MeshBasicMaterial({ color: '#74c0fc' }));
            stained.position.set(wx, 1.18, 1.63);
            g.add(stained);
          }
          propsGroup.add(g);
          break;
        }
        case 'ruined_castle': {
          // Destroyed Medieval Castle Keep for Mob Hunting Areas: jagged battlements, broken turret & mossy rubble!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const keep = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 4.2), ruinedWallMat);
          keep.position.set(0, 1.3, 0);
          keep.castShadow = true;
          keep.receiveShadow = true;
          addBlackOutline(keep, 1.03, 1.03, 1.03);
          g.add(keep);
          const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 3.8, 7), pillarStoneMat);
          turret.position.set(-2.1, 1.9, -1.5);
          turret.rotation.z = 0.09;
          turret.castShadow = true;
          addBlackOutline(turret, 1.05, 1.03, 1.05);
          g.add(turret);
          const brokenWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.8), ruinedWallMat);
          brokenWall.position.set(1.6, 2.65, -0.8);
          brokenWall.rotation.z = -0.18;
          addBlackOutline(brokenWall, 1.05, 1.06, 1.05);
          g.add(brokenWall);
          for (const [rx, rz] of [[2.6, 1.9], [-2.5, 2.0], [0.4, 2.3]]) {
            const rubble = new THREE.Mesh(smallRockGeo, mossyRockMat);
            rubble.position.set(rx, 0.35, rz);
            rubble.scale.set(1.3, 0.8, 1.2);
            addBlackOutline(rubble, 1.1, 1.1, 1.1);
            g.add(rubble);
          }
          propsGroup.add(g);
          break;
        }
        case 'ruined_hut': {
          // Destroyed Frontier Wooden Hut for Mob Hunting Areas: leaning timbers, collapsed roof & debris!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const hutWall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 2.0), darkTimberMat);
          hutWall.position.y = 0.62;
          hutWall.castShadow = true;
          addBlackOutline(hutWall, 1.05, 1.06, 1.05);
          g.add(hutWall);
          const roofCollapse = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.3), ruinedRoofMat);
          roofCollapse.position.set(0.18, 1.42, 0);
          roofCollapse.rotation.z = -0.32;
          roofCollapse.castShadow = true;
          addBlackOutline(roofCollapse, 1.05, 1.25, 1.05);
          g.add(roofCollapse);
          const plank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.35), crateMat);
          plank.position.set(1.35, 0.12, 0.9);
          plank.rotation.y = 0.45;
          g.add(plank);
          propsGroup.add(g);
          break;
        }
        case 'alien_spire': {
          // Bioluminescent Alien Crystal Obelisk for Lv.70+ Xenon Expanse!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? (pi * 0.8);
          const spireMat = new THREE.MeshLambertMaterial({ color: '#ff3df2', emissive: '#6e148c' });
          const glowMat = new THREE.MeshBasicMaterial({ color: '#3ef7ff' });
          const tall = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.6, 5), spireMat);
          tall.position.y = 1.8;
          tall.castShadow = true;
          addBlackOutline(tall, 1.08, 1.04, 1.08);
          g.add(tall);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 6, 12), glowMat);
          ring.position.y = 2.35;
          ring.rotation.x = Math.PI / 2 - 0.25;
          g.add(ring);
          propsGroup.add(g);
          break;
        }
        case 'alien_pod': {
          // Hovering UFO-like Alien Monolith / Stasis Pod for Lv.70+ Xenon Expanse!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.1, 0.55, 10), new THREE.MeshLambertMaterial({ color: '#453478' }));
          saucer.position.y = 1.05;
          saucer.castShadow = true;
          addBlackOutline(saucer, 1.05, 1.1, 1.05);
          g.add(saucer);
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.78, 8, 6), alienNeonCyanMat);
          dome.position.y = 1.42;
          dome.scale.set(1, 0.72, 1);
          addBlackOutline(dome, 1.08, 1.08, 1.08);
          g.add(dome);
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 0.95, 8), new THREE.MeshBasicMaterial({ color: '#ff3df2', transparent: true, opacity: 0.42 }));
          beam.position.y = 0.48;
          g.add(beam);
          propsGroup.add(g);
          break;
        }
        case 'alien_wall': {
          // Towering Obsidian-Violet Xenon Containment Wall blocking off Xenon Expanse from the rest of the world!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const w = prop.halfWidth * 2;
          const h = prop.height;
          const d = prop.halfDepth * 2;
          const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), alienWallMat);
          main.position.y = h / 2;
          main.castShadow = true;
          main.receiveShadow = true;
          addBlackOutline(main, 1.015, 1.02, 1.04);
          g.add(main);
          // Armored upper parapet walkway & alien battlements
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.45, d + 0.34), alienWallTrimMat);
          parapet.position.y = h - 0.15;
          addBlackOutline(parapet, 1.02, 1.08, 1.05);
          g.add(parapet);
          for (const bx of [-3.0, -1.0, 1.0, 3.0]) {
            const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.32), alienWallTrimMat);
            merlon.position.set(bx, h + 0.32, -d / 2 - 0.02);
            addBlackOutline(merlon, 1.08, 1.08, 1.12);
            g.add(merlon);
          }
          // Glowing neon magenta & cyan containment conduits along both wall faces!
          for (const zSign of [-1, 1]) {
            const conduit = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.24, 0.1), alienNeonPinkMat);
            conduit.position.set(0, h * 0.56, zSign * (d / 2 + 0.04));
            g.add(conduit);
            const trim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, 0.1), alienNeonCyanMat);
            trim.position.set(0, h * 0.24, zSign * (d / 2 + 0.04));
            g.add(trim);
          }
          // Armored buttress pillars at each segment edge
          const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.95, h + 0.25, d + 0.55), alienWallTrimMat);
          buttress.position.set(-w / 2, h / 2 + 0.1, 0);
          addBlackOutline(buttress, 1.06, 1.03, 1.05);
          g.add(buttress);
          propsGroup.add(g);
          break;
        }
        case 'alien_guard': {
          // Armored Alien Laser Sentinel perched proudly on top of the Xenon Border Wall (y = 4.8)!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY + 4.8, prop.z);
          // Turret pedestal
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.32, 8), alienWallTrimMat);
          base.position.y = 0.16;
          addBlackOutline(base, 1.08, 1.12, 1.08);
          g.add(base);
          // Armored Alien Guard torso & shoulders
          const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.56), alienGuardArmorMat);
          torso.position.y = 0.78;
          torso.castShadow = true;
          addBlackOutline(torso, 1.09, 1.08, 1.1);
          g.add(torso);
          // Bulbous alien helmet & glowing cyan visor facing north toward approaching players
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), alienGuardArmorMat);
          head.position.y = 1.48;
          head.scale.set(1.05, 1.12, 1.0);
          addBlackOutline(head, 1.1, 1.1, 1.1);
          g.add(head);
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.22), alienNeonCyanMat);
          visor.position.set(0, 1.48, -0.34);
          g.add(visor);
          // Antenna beacon + twin glowing plasma laser cannon barrels!
          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 5), alienNeonPinkMat);
          antenna.position.set(0, 2.02, 0);
          g.add(antenna);
          const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), alienNeonPinkMat);
          beacon.position.set(0, 2.34, 0);
          g.add(beacon);
          for (const sx of [-0.48, 0.48]) {
            const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.1, 6), alienWallTrimMat);
            cannon.rotation.x = Math.PI / 2;
            cannon.position.set(sx, 0.92, -0.58);
            addBlackOutline(cannon, 1.12, 1.06, 1.12);
            g.add(cannon);
            const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), alienNeonPinkMat);
            muzzle.position.set(sx, 0.92, -1.16);
            g.add(muzzle);
          }
          propsGroup.add(g);
          break;
        }
        case 'alien_gate': {
          // GRAND DETAILED XENON RIFT GATE — Twin colossal armored pylons, overhead plasma arch, glowing crest & buttresses!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          for (const sx of [-4.8, 4.8]) {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.1, 7.2, 2.4), alienWallMat);
            pylon.position.set(sx, 3.6, 0);
            pylon.castShadow = true;
            pylon.receiveShadow = true;
            addBlackOutline(pylon, 1.03, 1.02, 1.03);
            g.add(pylon);
            const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.8, 4), alienWallTrimMat);
            cap.position.set(sx, 8.05, 0);
            cap.rotation.y = Math.PI / 4;
            addBlackOutline(cap, 1.05, 1.05, 1.05);
            g.add(cap);
            const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), alienNeonCyanMat);
            orb.position.set(sx, 9.25, 0);
            g.add(orb);
            for (const zSign of [-1, 1]) {
              const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.14), alienNeonPinkMat);
              strip.position.set(sx, 3.5, zSign * 1.24);
              g.add(strip);
              const trim = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.14), alienNeonCyanMat);
              trim.position.set(sx, 5.8, zSign * 1.24);
              g.add(trim);
            }
          }
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.35, 2.5), alienWallTrimMat);
          lintel.position.set(0, 6.75, 0);
          lintel.castShadow = true;
          addBlackOutline(lintel, 1.02, 1.05, 1.03);
          g.add(lintel);
          const archCore = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.36, 2.66), alienNeonPinkMat);
          archCore.position.set(0, 6.75, 0);
          g.add(archCore);
          const crestRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.16, 6, 12), alienNeonCyanMat);
          crestRing.position.set(0, 8.35, 0);
          g.add(crestRing);
          const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), alienNeonPinkMat);
          crestGem.position.set(0, 8.35, 0);
          g.add(crestGem);
          propsGroup.add(g);
          break;
        }
        case 'hotdog_gate_guard': {
          const guard = buildHotDogGuard(prop);
          this.hotDogGuards.push(guard);
          propsGroup.add(guard.root);
          break;
        }
        case 'golden_bell': {
          const bell = buildGoldenBell(prop);
          this.swingingBells.push(bell.pivot);
          propsGroup.add(bell.root);
          break;
        }
        case 'alien_gate_seal': {
          // Unlockable glowing laser barrier spanning the Grand Xenon Rift Gate (vanishes when q_xenon_gate_3 is completed!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const curtain = new THREE.Mesh(
            new THREE.BoxGeometry(7.8, 5.8, 0.22),
            new THREE.MeshBasicMaterial({ color: '#ff3df2', transparent: true, opacity: 0.34, depthWrite: false }),
          );
          curtain.position.y = 3.0;
          g.add(curtain);
          for (const by of [1.1, 2.3, 3.5, 4.7]) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.18, 0.32), alienNeonCyanMat);
            bar.position.y = by;
            g.add(bar);
          }
          const lockEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), goldTrimMat);
          lockEmblem.position.set(0, 3.0, 0);
          addBlackOutline(lockEmblem, 1.12, 1.12, 1.12);
          g.add(lockEmblem);
          this.alienGateSealMesh = g;
          propsGroup.add(g);
          break;
        }
        case 'town_hall': {
          // Grand Havenbrook Guild Hall / Town Hall with twin columns, vaulted slate roof & gold crest!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const hallBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.5, 3.6), houseWallMat);
          hallBody.position.y = 1.25;
          hallBody.castShadow = true;
          hallBody.receiveShadow = true;
          addBlackOutline(hallBody, 1.03, 1.03, 1.03);
          g.add(hallBody);
          const hallRoof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 1.95, 4), hallRoofMat);
          hallRoof.position.y = 3.45;
          hallRoof.rotation.y = Math.PI / 4;
          hallRoof.castShadow = true;
          addBlackOutline(hallRoof, 1.04, 1.04, 1.04);
          g.add(hallRoof);
          const crest = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.2), goldTrimMat);
          crest.position.set(0, 2.15, 1.84);
          addBlackOutline(crest, 1.08, 1.08, 1.2);
          g.add(crest);
          for (const cx0 of [-1.45, 1.45]) {
            const col = new THREE.Mesh(pillarShaftGeo, pillarStoneMat);
            col.position.set(cx0, 1.0, 2.05);
            col.scale.set(0.95, 1.15, 0.95);
            addBlackOutline(col, 1.1, 1.04, 1.1);
            g.add(col);
          }
          const grandDoor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, 0.15), darkTimberMat);
          grandDoor.position.set(0, 0.78, 1.82);
          g.add(grandDoor);
          propsGroup.add(g);
          break;
        }
        case 'town_well': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.68, 8), pillarStoneMat);
          rim.position.y = 0.34;
          rim.castShadow = true;
          addBlackOutline(rim, 1.08, 1.08, 1.08);
          g.add(rim);
          const wellWater = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.62, 8), waterMat);
          wellWater.position.y = 0.36;
          g.add(wellWater);
          for (const px0 of [-0.62, 0.62]) {
            const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
            post.position.set(px0, 1.1, 0);
            post.scale.set(0.9, 1.45, 0.9);
            addBlackOutline(post, 1.12, 1.05, 1.12);
            g.add(post);
          }
          const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.72, 4), houseRoofMat);
          roof.position.y = 2.02;
          roof.rotation.y = Math.PI / 4;
          addBlackOutline(roof, 1.07, 1.08, 1.07);
          g.add(roof);
          propsGroup.add(g);
          break;
        }
        case 'town_arch': {
          // Grand Stone Welcome Archway (walk-through center!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          for (const sx of [-1.75, 1.75]) {
            const col = new THREE.Mesh(pillarShaftGeo, pillarStoneMat);
            col.position.set(sx, 1.25, 0);
            col.scale.set(1.2, 1.45, 1.2);
            col.castShadow = true;
            addBlackOutline(col, 1.08, 1.04, 1.08);
            g.add(col);
          }
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, 0.85), pillarStoneMat);
          lintel.position.set(0, 2.75, 0);
          lintel.castShadow = true;
          addBlackOutline(lintel, 1.04, 1.12, 1.08);
          g.add(lintel);
          const crest = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.92), goldTrimMat);
          crest.position.set(0, 2.8, 0);
          g.add(crest);
          const hangingLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), warmWindowMat);
          hangingLamp.position.set(0, 2.25, 0);
          g.add(hangingLamp);
          propsGroup.add(g);
          break;
        }
        case 'ruined_house': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const mainWall = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.35, 2.2), ruinedWallMat);
          mainWall.position.set(-0.1, 0.68, 0);
          mainWall.castShadow = true;
          mainWall.receiveShadow = true;
          addBlackOutline(mainWall, 1.05, 1.05, 1.05);
          g.add(mainWall);
          const upperChunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 1.8), ruinedWallMat);
          upperChunk.position.set(-0.7, 1.55, -0.1);
          upperChunk.castShadow = true;
          addBlackOutline(upperChunk, 1.06, 1.08, 1.06);
          g.add(upperChunk);
          const brokenRoof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 2.5), ruinedRoofMat);
          brokenRoof.position.set(-0.25, 1.92, 0);
          brokenRoof.rotation.z = -0.34;
          brokenRoof.castShadow = true;
          addBlackOutline(brokenRoof, 1.05, 1.25, 1.05);
          g.add(brokenRoof);
          const rubble = new THREE.Mesh(smallRockGeo, mossyRockMat);
          rubble.position.set(1.2, 0.28, 0.8);
          addBlackOutline(rubble, 1.1, 1.1, 1.1);
          g.add(rubble);
          propsGroup.add(g);
          break;
        }
        case 'broken_fountain': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.08, 0.48, 8), pillarStoneMat);
          basin.position.y = 0.24;
          basin.rotation.z = 0.06;
          addBlackOutline(basin, 1.06, 1.1, 1.06);
          g.add(basin);
          const dryBed = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.42, 8), mossyRockMat);
          dryBed.position.y = 0.23;
          g.add(dryBed);
          const snappedSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.72, 6), pillarStoneMat);
          snappedSpire.position.set(0.08, 0.56, 0);
          snappedSpire.rotation.z = -0.28;
          addBlackOutline(snappedSpire, 1.12, 1.08, 1.12);
          g.add(snappedSpire);
          propsGroup.add(g);
          break;
        }
        case 'broken_pillar': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.25, 7), pillarStoneMat);
          stump.position.y = 0.62;
          stump.rotation.z = 0.08;
          stump.castShadow = true;
          addBlackOutline(stump, 1.1, 1.05, 1.1);
          g.add(stump);
          const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.78, 7), pillarStoneMat);
          fallen.position.set(0.45, 0.22, 0.25);
          fallen.rotation.z = Math.PI / 2 - 0.15;
          addBlackOutline(fallen, 1.1, 1.08, 1.1);
          g.add(fallen);
          propsGroup.add(g);
          break;
        }
        case 'tree_dead': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? (pi * 0.9);
          const trunk = new THREE.Mesh(deadTrunkGeo, deadBarkMat);
          trunk.position.y = 0.88;
          trunk.rotation.z = 0.08;
          trunk.castShadow = true;
          addBlackOutline(trunk, 1.14, 1.04, 1.14);
          g.add(trunk);
          for (const [bx, by, bz, rz, rx] of [
            [-0.38, 1.65, 0.1, 0.75, 0.15],
            [0.42, 1.82, -0.12, -0.68, -0.2],
            [0.08, 2.05, 0.28, -0.2, 0.6],
          ]) {
            const branch = new THREE.Mesh(deadBranchGeo, deadBarkMat);
            branch.position.set(bx, by, bz);
            branch.rotation.set(rx, 0, rz);
            addBlackOutline(branch, 1.18, 1.05, 1.18);
            g.add(branch);
          }
          propsGroup.add(g);
          break;
        }
        case 'cloud_puff': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          for (const [cx0, cy0, cz0, s] of [
            [0, 0.2, 0, 1.12],
            [-0.75, 0.08, 0.18, 0.82],
            [0.72, 0.1, -0.15, 0.85],
            [0.15, 0.42, 0.2, 0.72],
          ]) {
            const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
            puff.position.set(cx0, cy0, cz0);
            puff.scale.set(1.2 * s, 0.72 * s, 1.1 * s);
            addBlackOutline(puff, 1.06, 1.08, 1.06);
            g.add(puff);
          }
          propsGroup.add(g);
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
        case 'bush': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const puff = new THREE.Mesh(bushGeo, bushLeafMat);
          puff.position.y = 0.34;
          puff.scale.set(1.18, 0.85, 1.18);
          puff.castShadow = true;
          addBlackOutline(puff, 1.1, 1.1, 1.1);
          g.add(puff);
          propsGroup.add(g);
          break;
        }
        case 'flower_bed': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          for (let f = 0; f < 4; f++) {
            const ang = (f * Math.PI) / 2 + (pi % 5) * 0.4;
            const r = 0.22 + (f % 2) * 0.14;
            const fx = Math.cos(ang) * r;
            const fz = Math.sin(ang) * r;
            const stem = new THREE.Mesh(flowerStemGeo, bushLeafMat);
            stem.position.set(fx, 0.08, fz);
            g.add(stem);
            const petal = new THREE.Mesh(flowerPetalsGeo, flowerColors[(pi + f) % flowerColors.length]);
            petal.position.set(fx, 0.2, fz);
            g.add(petal);
          }
          propsGroup.add(g);
          break;
        }
        case 'log_bench': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const log = new THREE.Mesh(logGeo, barkMat);
          log.rotation.z = Math.PI / 2;
          log.position.y = 0.26;
          log.castShadow = true;
          addBlackOutline(log, 1.1, 1.05, 1.1);
          g.add(log);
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
        case 'rock': {
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? (pi * 1.3);
          const rMat = getBiomeRockMat(prop);
          const rock = new THREE.Mesh(smallRockGeo, rMat);
          rock.position.y = 0.34;
          rock.scale.set(1.22, 0.82, 1.06);
          rock.castShadow = true;
          addBlackOutline(rock, 1.1, 1.12, 1.1);
          g.add(rock);
          propsGroup.add(g);
          break;
        }
        case 'boulder_large': {
          // Massive multi-tiered pixelated boulder formation (2.5× larger than regular rocks!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? ((pi * 0.85) % 6.28);
          const rMat = getBiomeRockMat(prop);
          const main = new THREE.Mesh(largeBoulderMainGeo, rMat);
          main.position.set(0, 0.84, 0);
          main.scale.set(1.25, 0.92, 1.08);
          main.castShadow = true;
          main.receiveShadow = true;
          addBlackOutline(main, 1.06, 1.07, 1.06);
          g.add(main);
          const sideA = new THREE.Mesh(largeBoulderSideGeo, rMat);
          sideA.position.set(0.88, 0.52, 0.44);
          sideA.scale.set(1.12, 0.86, 1.04);
          sideA.castShadow = true;
          addBlackOutline(sideA, 1.08, 1.08, 1.08);
          g.add(sideA);
          const sideB = new THREE.Mesh(smallRockGeo, rMat);
          sideB.position.set(-0.92, 0.36, -0.35);
          sideB.scale.set(1.2, 0.85, 1.15);
          addBlackOutline(sideB, 1.1, 1.1, 1.1);
          g.add(sideB);
          propsGroup.add(g);
          break;
        }
        case 'rock_spire': {
          // Towering jagged biome-tinted rock megalith / mountain crag!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? ((pi * 1.15) % 6.28);
          const rMat = getBiomeRockMat(prop);
          const main = new THREE.Mesh(spireMainGeo, rMat);
          main.position.set(0, 1.5, 0);
          main.scale.set(1.18, 1.05, 1.05);
          main.castShadow = true;
          main.receiveShadow = true;
          addBlackOutline(main, 1.07, 1.04, 1.07);
          g.add(main);
          const flank = new THREE.Mesh(spireSideGeo, rMat);
          flank.position.set(0.75, 0.86, 0.36);
          flank.rotation.z = -0.22;
          flank.castShadow = true;
          addBlackOutline(flank, 1.08, 1.05, 1.08);
          g.add(flank);
          const baseSlab = new THREE.Mesh(largeBoulderSideGeo, rMat);
          baseSlab.position.set(-0.62, 0.46, -0.24);
          baseSlab.scale.set(1.05, 0.72, 1.0);
          addBlackOutline(baseSlab, 1.08, 1.1, 1.08);
          g.add(baseSlab);
          propsGroup.add(g);
          break;
        }
        case 'dummy': {
          const uprightH = 1.6 * VERTICAL_SPRITE_SCALE;
          const dGeo = new THREE.PlaneGeometry(1.15, uprightH);
          dGeo.translate(0, uprightH / 2, 0);
          const dMat = new THREE.MeshBasicMaterial({ map: this.tiles.dummy, transparent: true, alphaTest: 0.5 });
          const mesh = addBillboardProp(propsGroup, prop, dGeo, dMat, 0.85);
          this.dummies.set(prop.id, {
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
          this.floatingCrystals.push({ mesh: crystal, baseY: 1.85, phase: pi * 0.7 });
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
          this.floatingCrystals.push({ mesh: glow, baseY: 1.12, phase: pi * 1.1 });
          this.chestVisuals.set(prop.id, { lidPivot, glow, opened: false });
          propsGroup.add(g);
          break;
        }
        case 'bounce_shroom': {
          // Giant Glowing Purple Spring Mushroom Launch Pad!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.58, 8), parchmentMat);
          stem.position.y = 0.29;
          addBlackOutline(stem, 1.1, 1.08, 1.1);
          g.add(stem);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.32, 10), shroomCapMat);
          cap.position.y = 0.68;
          cap.castShadow = true;
          addBlackOutline(cap, 1.06, 1.12, 1.06);
          g.add(cap);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.07, 6, 12), shroomRimMat);
          rim.position.y = 0.72;
          rim.rotation.x = Math.PI / 2;
          g.add(rim);
          for (const [sx, sz] of [[-0.4, 0.25], [0.42, -0.2], [0.05, 0.45], [-0.25, -0.38]]) {
            const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6), shroomRimMat);
            spot.position.set(sx, 0.85, sz);
            g.add(spot);
          }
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
          this.windmillSails.push(hub);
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
        case 'ice_crystal': {
          // Clustered Translucent Glacier Ice Crystal Spires!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? (pi * 0.9);
          const main = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.35, 6), iceCrystalMat);
          main.position.y = 1.16;
          main.castShadow = true;
          addBlackOutline(main, 1.08, 1.04, 1.08);
          g.add(main);
          for (const [cx0, cy0, cz0, rz, sc] of [[-0.42, 0.68, 0.2, 0.32, 0.62], [0.4, 0.78, -0.18, -0.28, 0.7]]) {
            const shard = new THREE.Mesh(new THREE.ConeGeometry(0.45 * sc, 1.85 * sc, 5), iceCrystalMat);
            shard.position.set(cx0, cy0, cz0);
            shard.rotation.z = rz;
            addBlackOutline(shard, 1.09, 1.05, 1.09);
            g.add(shard);
          }
          propsGroup.add(g);
          break;
        }
        case 'magma_vent': {
          // Smoking Basalt Volcanic Magma Vent with glowing molten core!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 0.85, 7), volcanicRockMat);
          cone.position.y = 0.42;
          cone.castShadow = true;
          addBlackOutline(cone, 1.06, 1.08, 1.06);
          g.add(cone);
          const caldera = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 7), forgeGlowMat);
          caldera.position.y = 0.84;
          g.add(caldera);
          const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), warmWindowMat);
          spark.position.y = 1.18;
          g.add(spark);
          this.floatingCrystals.push({ mesh: spark, baseY: 1.18, phase: pi * 0.5 });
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
        case 'coral_arch': {
          // Brineglass Coastal Reef Coral Archway!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? 0;
          const arch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.32, 7, 12, Math.PI), coralMat);
          arch.position.y = 0.15;
          arch.castShadow = true;
          addBlackOutline(arch, 1.05, 1.05, 1.08);
          g.add(arch);
          for (const sx of [-1.45, 1.45]) {
            const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), iceCrystalMat);
            base.position.set(sx, 0.3, 0);
            addBlackOutline(base, 1.08, 1.08, 1.08);
            g.add(base);
          }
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
        case 'alien_beacon': {
          // Xenon Expanse Pulsing Telemetry Pylon!
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 1.45, 6), alienWallTrimMat);
          base.position.y = 0.72;
          base.castShadow = true;
          addBlackOutline(base, 1.08, 1.05, 1.08);
          g.add(base);
          const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), alienNeonCyanMat);
          core.position.y = 2.05;
          addBlackOutline(core, 1.12, 1.12, 1.12);
          g.add(core);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 12), alienNeonPinkMat);
          ring.position.y = 2.05;
          ring.rotation.x = Math.PI / 2;
          g.add(ring);
          this.floatingCrystals.push({ mesh: core, baseY: 2.05, phase: pi * 0.9 });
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
        case 'hay_bale': {
          // Strapped Golden Farm Hay Bale (Climbable!)
          const g = new THREE.Group();
          g.position.set(prop.x, prop.baseY, prop.z);
          g.rotation.y = prop.rotationY ?? (pi * 0.5);
          const bale = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.88), hayMat);
          bale.position.y = 0.39;
          bale.castShadow = true;
          addBlackOutline(bale, 1.06, 1.08, 1.06);
          g.add(bale);
          for (const bx of [-0.32, 0.32]) {
            const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.92), darkTimberMat);
            strap.position.set(bx, 0.39, 0);
            g.add(strap);
          }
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
      const grp = this.propChunks.get(ck);
      if (grp) grp.add(mesh);
    }

    for(const [key,geos] of courtyardOutlines){
      const outline=mergeGeometries(geos);
      for(const geo of geos)geo.dispose();
      if(outline)this.propChunks.get(key)?.add(new THREE.Mesh(outline,OUTLINE_MAT));
    }
    this.updatePropChunkVisibility(map.spawn.x, map.spawn.z);
  }
}
