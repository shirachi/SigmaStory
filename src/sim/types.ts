export type Direction8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type PlayerClass = 'Warrior' | 'Mage' | 'Archer';

export type PlayerAnimState = 'idle' | 'walk' | 'jump' | 'fall';

export type SurfaceType =
  | 'grass'
  | 'grass_flower'
  | 'grass_hill'
  | 'snow'
  | 'snow_hill'
  | 'mountain_rock'
  | 'cobble'
  | 'cobble_mosaic'
  | 'dirt'
  | 'stone_ledge'
  | 'stone_ruin'
  | 'wood_deck'
  | 'wood_bridge'
  | 'water'
  | 'obsidian'
  | 'volcanic_ash'
  | 'lava'
  | 'town_plaza'
  | 'sky_void'
  | 'cloud_stone'
  | 'broken_plaza'
  | 'cloud_step'
  | 'cloud_turf'
  | 'saltstone'
  | 'brine_vent'
  | 'dusk_slate'
  | 'star_inlay'
  | 'reed_silt' | 'bamboo_loam' | 'tea_earth' | 'kiln_clay' | 'temple_slate' | 'river_jade'
  | 'alien_turf' | 'alien_crater'
  | 'bun_turf' | 'mustard_cobble' | 'grill_plate';

export type PropKind =
  | 'regional_scenery'
  | 'xenon_escape'
  | 'xenon_home'
  | 'xenon_castle'
  | 'tree'
  | 'tree_pine'
  | 'tree_snow_pine'
  | 'tree_dead'
  | 'bush'
  | 'flower_bed'
  | 'log_bench'
  | 'crate'
  | 'barrel'
  | 'fence_h'
  | 'fence_v'
  | 'dummy'
  | 'rock'
  | 'boulder_large'
  | 'rock_spire'
  | 'obsidian_crystal'
  | 'pillar'
  | 'broken_pillar'
  | 'lantern'
  | 'brazier'
  | 'house'
  | 'town_inn'
  | 'town_smithy'
  | 'town_tower'
  | 'town_hall'
  | 'town_apothecary'
  | 'town_library'
  | 'town_well'
  | 'town_arch'
  | 'ruined_house'
  | 'ruined_castle'
  | 'ruined_hut'
  | 'alien_spire'
  | 'alien_pod'
  | 'alien_wall'
  | 'alien_guard'
  | 'alien_gate'
  | 'alien_gate_seal'
  | 'stall'
  | 'fountain'
  | 'broken_fountain'
  | 'cloud_puff'
  | 'food_stand'
  | 'flower_cart'
  | 'bulletin_board'
  | 'campfire'
  | 'healing_shrine'
  | 'treasure_chest'
  | 'bounce_shroom'
  | 'windmill'
  | 'banner_pole'
  | 'armor_stand'
  | 'weapon_rack'
  | 'statue'
  | 'ice_crystal'
  | 'magma_vent'
  | 'star_telescope'
  | 'coral_arch'
  | 'torii_gate'
  | 'alien_beacon'
  | 'fishing_pier'
  | 'hay_bale'
  | 'crystal_lamp'
  | 'signpost' | 'bamboo' | 'tea_bush' | 'reed_boat' | 'reeds' | 'kiln' | 'bell_post' | 'plum_tree' | 'lantern_span' | 'pottery_rack' | 'river_lotus'
  | 'hotdog_gate_barrier' | 'hotdog_gate_guard'
  | 'pizza_hut' | 'pizza_tent' | 'pizza_camp_post' | 'pizza_lookout'
  | 'golden_bell'
  // Landmark places (src/sim/iceShrine.ts, cinderTower.ts, saltwatch.ts; drawn by src/render/placeLandmarks.ts)
  | 'espresso_keep' | 'crane_pagoda' | 'marsh_cottage' | 'sand_keep'
  | 'ice_shrine' | 'cobble_tower' | 'watchtower' | 'outpost_tent';

export type MobKind =
  | 'healing_pillar'
  | 'hotdog_dog'
  | 'hotdog_knight'
  | 'hotdog_dragon'
  | 'frank_king'
  | 'slime'
  | 'goblin'
  | 'mushroom'
  | 'bat'
  | 'snow_slime'
  | 'snow_goblin'
  | 'frost_wolf'
  | 'skeleton'
  | 'magma_golem'
  | 'ignis_rex'
  | 'cloud_zombie'
  | 'cloud_slime'
  | 'cloud_colossus'
  | 'tide_crab'
  | 'reef_lancer'
  | 'brine_seer'
  | 'pearl_regent'
  | 'dial_wisp'
  | 'brass_knight'
  | 'eclipse_moth'
  | 'last_astronomer'
  | 'reed_heron' | 'bamboo_marten' | 'tea_hare' | 'cinder_gecko' | 'bell_crane' | 'kilnmaster' | 'bell_keeper'
  | 'plasma_fiend' | 'space_reindeer' | 'clown_astronaut' | 'xenon_octopus'
  | 'crag_hopper' | 'hollow_goblin'
  // Room mini-boss of the Frostpeak ice shrine (src/sim/iceShrine.ts). Never respawns.
  | 'rimebound_yaroslav';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

/** The five original gear kinds; each has exactly one holder of the same name. */
export type CoreSlot = 'weapon' | 'helmet' | 'armor' | 'boots' | 'accessory';
/** What kind of gear an item is (`ItemDef.slot`). Rings go into any of the five ring holders. */
export type ItemSlot = CoreSlot | 'ring';
export const RING_SLOTS = ['ring1', 'ring2', 'ring3', 'ring4', 'ring5'] as const;
export type RingSlot = (typeof RING_SLOTS)[number];
/** Where a piece of gear is worn (`EquippedGear` keys): the five core holders plus five ring holders. */
export type EquipSlot = CoreSlot | RingSlot;
export type GearSetId = 'breakwater' | 'sounding' | 'foamrunner' | 'meridian' | 'parallax' | 'nightjar';

export type ItemCategory = 'equipment' | 'consumable' | 'material' | 'quest';

export type InventoryTab = 'equipment' | 'consumable' | 'material' | 'quest';

export interface ItemStats {
  atk?: number;
  def?: number;
  maxHp?: number;
  maxMp?: number;
  critChance?: number; // 0..1
  moveSpeed?: number;
  healHp?: number;
  healMp?: number;
  healHpFraction?: number;
  healMpFraction?: number;
  cooldownRelief?: { slot: 1 | 2 | 3; seconds: number };
  buffAtk?: number;
  buffDef?: number;
  buffSpeed?: number;
  buffExpMult?: number;
  buffDuration?: number;
  scrollChance?: number; // 0..1 weapon enhancement scroll
  scrollAtkBonus?: number;
  teleportTown?: boolean;
}

export type HairStyle = 'spiky' | 'long' | 'short' | 'ponytail' | 'mohawk';
export type BodyBuild = 'slim' | 'balanced' | 'broad';

export interface CharacterAppearance {
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  build: BodyBuild;
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  skinColor: '#f1c29b',
  hairStyle: 'spiky',
  hairColor: '#3a2618',
  build: 'balanced',
};

export interface StatAllocation {
  str: number;
  dex: number;
  int: number;
  luk: number;
  cdr: number; // Haste / Focus — reduces ability cooldowns!
}

export interface QuestDef {
  id: string;
  giverNpcId: string;
  title: string;
  minLevel: number;
  prereqQuestId?: string;
  description: string;
  objectiveType: 'talk' | 'kill' | 'equip_level' | 'deliver' | 'visit';
  /** Path of Sigma main-line quest: shown with a red "Path of Sigma" label before its title. */
  mainLine?: boolean;
  /** For 'visit' objectives: a ZONE_PROGRESSION area id whose centre the hero must reach. */
  visitAreaId?: string;
  objectiveZoneIds?: readonly string[];
  targetMob?: MobKind;
  deliveryItemId?: string;
  requiredCount: number;
  rewardXp: number;
  rewardGold: number;
  rewardItems?: Array<{ itemId: string; qty: number }>;
  rewardByClass?: Record<PlayerClass, string>;
}

export interface QuestProgress {
  questId: string;
  status: 'active' | 'completed';
  count: number;
}

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  category: ItemCategory;
  slot?: ItemSlot;
  classReq?: PlayerClass;
  rarity: ItemRarity;
  levelReq: number;
  price: number;
  sellValue: number;
  description: string;
  stats?: ItemStats;
  exclusiveFrom?: MobKind;
}

export interface InventoryEntry {
  itemId: string;
  qty: number;
}

export type EquippedGear = Record<EquipSlot, string | null>;

export interface SkillDef {
  id: string;
  classId: PlayerClass;
  slot: 0 | 1 | 2 | 3; // 0 = basic, 1 = special (K/RMB), 2 = mobility/utility (2), 3 = ultimate (3)
  name: string;
  keyHint: string;
  icon: string;
  mpCost: number;
  cooldown: number;
  baseMinDmg: number;
  baseMaxDmg: number;
  reach: number;
  unlockLevel?: number;
  hitLines?: number;
  /** Parallel projectiles per cast that all strike the same target (twin shots, 3-arrow bursts). */
  shots?: number;
  tier?: 1 | 2 | 3;
  kind:
    | 'melee' | 'flaming_melee' | 'dash_melee' | 'warcry_aoe' | 'projectile' | 'fireball' | 'blink' | 'chain_lightning'
    | 'arrow' | 'volley' | 'vault_shot' | 'arrow_rain'
    // 3rd job kinds
    | 'rapid_thrust' | 'guard_buff' | 'wing_scissor'
    | 'arrow_burst' | 'poison_volley' | 'sky_volley' | 'bounce_arrow'
    | 'arcane_beam' | 'tidal_wave' | 'summon_spirit' | 'fire_pulse';
  description: string;
}

export type ResidentKind = 'human'|'elder'|'golem'|'skeleton'|'goblin'|'alien';

export interface NpcDef {
  rotatingDialogue?: boolean;
  interactionLabel?: string;
  resident?: ResidentKind;
  /** Sprite details for residents: a bald head, or tears running down the face. */
  look?: 'bald' | 'tearful';
  dialogueZone?: string;
  child?: boolean;
  id: string;
  name: string;
  title: string;
  role:
    | 'mentor'
    | 'blacksmith'
    | 'alchemist'
    | 'scout'
    | 'bard'
    | 'cloud_skeleton'
    | 'wizard'
    | 'pilgrim'
    | 'friendly_slime'
    | 'friendly_goblin'
    | 'friendly_mushroom'
    | 'friendly_wolf'
    | 'friendly_golem'
    | 'dog'
    | 'cat'
    | 'chef'
    | 'villager'
    | 'guard'
    | 'space_knight'
    | 'alien_citizen'
    | 'cultist'
    | 'resident';
  facing?: 'front' | 'left' | 'right';
  scale?: number;
  x: number;
  z: number;
  baseY: number;
  shirtColor: string;
  accentColor: string;
  greeting: string;
  lines: string[];
  shopItemIds?: string[];
  /** Drawn by a 3D prop (the giant causeway guards), so the renderer skips the sprite. */
  figure?: boolean;
  /** Nameplate height above baseY (default 1.9). */
  plateHeight?: number;
  /** Pizza-slice folk of the Pizza Outpost (src/assets/pizzaSprites.ts). */
  pizza?: PizzaLook;
}

export interface PizzaLook {
  kind: 'survivor' | 'guard' | 'archer' | 'captain' | 'medic';
  topping?: 'pepperoni' | 'mushroom' | 'olive' | 'pepper';
  /** Bandaged and patched up after the last hot dog attack. */
  bandaged?: boolean;
  /** A bite taken out of the crust. */
  bitten?: boolean;
}

export interface WorldDrop {
  id: string;
  kind: 'xp_orb' | 'gold' | 'item';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  amount: number;
  itemId?: string;
  age: number;
  collected: boolean;
}

export interface ProjectileState {
  id: string;
  fromPlayer: boolean;
  style:
    | 'arcane_bolt'
    | 'fireball'
    | 'arrow'
    | 'flame_arrow'
    | 'boss_fire'
    | 'storm_orb'
    | 'dial_bolt'
    | 'pearl_shot'
    | 'slime_glob'
    | 'spore_orb'
    | 'frost_shard'
    | 'shadow_fang'
    | 'bone_javelin'
    | 'magma_bolt'
    | 'cloud_bolt'
    | 'plasma_orb'
    | 'star_antler'
    | 'confetti_blast'
    | 'venom_arrow'
    | 'comet_arrow'
    | 'ice_javelin';
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  splashRadius: number;
  life: number;
  maxLife: number;
  hitIds: Set<string>;
  /** Player shots: apply this affliction on hit. */
  onHit?: 'poison' | 'frost';
  /** Player shots: remaining ricochets to fresh targets after a hit. */
  bounces?: number;
  /** Homing shots (Ricochet Comet Arrow): the monster it steers toward and seconds since it locked on. */
  homing?: MobState | null;
  homingTime?: number;
}

/** A player-owned summon (the Mage's ice spirit). Lives in GameWorld.summons, never in the mob list. */
export interface SummonState {
  id: string;
  kind: 'ice_spirit';
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  attackTimer: number;
  /** Facing (radians, world XZ): toward its target while attacking, else the hero's facing. */
  aimAngle: number;
  /** Seconds since its last javelin throw (drives the spear thrust). */
  sinceThrow: number;
  min: number;
  max: number;
  reach: number;
}

export interface HazardTelegraph {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  innerRadius?: number;
  color?: number;
  clearance?: number;
  timer: number;
  maxTimer: number;
  damage: number;
  detonated: boolean;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface InputState {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpPressedThisTick: boolean;
  skillSlotPressed: number | null; // 0, 1, 2, 3
  skillFromMouse: boolean;
  interactPressed: boolean;
  useHpPotionPressed: boolean;
  useMpPotionPressed: boolean;
  mountPressed?: boolean;
  aimWorld?: { x: number; z: number } | null;
  /** The live cursor ground point this tick (aimWorld stays latched to the last skill press); null without a cursor. */
  cursorAim?: { x: number; z: number } | null;
}

export interface MapTile {
  tx: number;
  tz: number;
  height: number;
  surface: SurfaceType;
  walkable: boolean;
}

export interface MapProp {
  id: string;
  kind: PropKind;
  x: number;
  z: number;
  baseY: number;
  halfWidth: number;
  halfDepth: number;
  height: number;
  rotationY?: number;
  scale?: number;
  standable: boolean;
  solid: boolean;
  signTitle?: string;
  signLines?: string[];
  chestGold?: number;
  chestItemId?: string;
  chestTitle?: string;
  settlementId?: string;
  architecture?: import('./architecture').Architecture;
  scenery?: {form:import('./regionScenery').SceneryForm; palette:readonly [string,string,string,string]; variant:number; size:number};
}

export interface RoamBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PondDef {
  id: string;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  waterY: number;
  seed: number;
  icy?: boolean;
  lava?: boolean;
}

export interface ZoneInfo {
  id: string;
  name: string;
  region: string;
  subtitle: string;
  levelRange?: string;
  bgmTheme: 'town' | 'meadow' | 'wilds' | 'snow' | 'volcano';
  safeZone?: boolean;
}

export interface GameMap {
  houses: import('./interiors').House[];
  settlements: {id:string; x:number; z:number; radius:number; household:ResidentKind}[];
  id: string;
  name: string;
  subtitle: string;
  width: number;
  depth: number;
  tiles: MapTile[];
  props: MapProp[];
  ponds: PondDef[];
  npcs: NpcDef[];
  spawn: Vec3;
  townSpawn: Vec3;
  fastTravelPoints: Array<{ id: string; name: string; region: string; minLevel?: number; x: number; y: number; z: number }>;
  zones: {
    westSnow: RoamBounds;
    eastWilds: RoamBounds;
    whisperingWoods: RoamBounds;
    glacierRidge: RoamBounds;
    cinderlands: RoamBounds;
    bossCaldera: RoamBounds;
    skyRuins: RoamBounds;
    skyBossArena: RoamBounds;
  };
}

export interface MobState {
  size: import('./mobSizes').MonsterSize;
  ownerId?: string;
  healingTimer?: number;
  /** Field zone credited for the kill when the mob fights in a room (room coordinates map to no zone). */
  fieldZoneId?: string;
  id: string;
  kind: MobKind;
  name: string;
  level: number;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  minDmg: number;
  maxDmg: number;
  xpReward: number;
  goldMin: number;
  goldMax: number;
  alive: boolean;
  respawnTimer: number;
  spawnX: number;
  spawnZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  height: number;
  groundY: number;
  grounded: boolean;
  facingLeft: boolean;
  state: 'idle' | 'move' | 'hop' | 'dash' | 'windup' | 'attack' | 'ranged' | 'special' | 'hurt';
  stateTimer: number;
  attackCooldown: number;
  rangedCooldown: number;
  specialCooldown: number;
  dashCooldown: number;
  jumpCooldown: number;
  evadeDir: 1 | -1;
  specialCount: number;
  attackDirX: number;
  attackDirZ: number;
  attackDidHit: boolean;
  targetX: number;
  targetZ: number;
  animTime: number;
  hitFlashTimer: number;
  freezeTimer?: number;
  cosmicBeamTimer?: number;
  cosmicWarned?: boolean;
  flightPhase?: number;
  roamBounds: RoamBounds;
  /** Boss phase index (0 = opening). Bosses only; see src/sim/bossPhases.ts. */
  phaseIndex?: number;
  /** Seconds left in the invulnerable phase-transition roar. Bosses only. */
  phaseTimer?: number;
  /** True while the boss is in an ENRAGE phase (50% / 30%). */
  enraged?: boolean;
  /** Set on adds summoned by a boss phase. Adds never respawn on their own. */
  summonerId?: string;
  /** Archer venom: seconds of poison left and the tick accumulator. */
  poisonTimer?: number;
  poisonTick?: number;
  /** Movement and attack slow (50%) from venom. */
  slowTimer?: number;
  /** Terrain-safe knockback still to travel (Tidal Surge), along shoveX/shoveZ. */
  shoveLeft?: number;
  shoveX?: number;
  shoveZ?: number;
}

export interface PlayerState {
  journal: import('./fieldJournal').FieldJournal;
  id: string;
  className: PlayerClass;
  appearance: CharacterAppearance;
  socialRank: string;
  bossKills: number;
  totalKills: number;
  gold: number;
  level: number;
  maxLevel: number;
  xp: number;
  xpToNext: number;
  ap: number;
  stats: StatAllocation;
  /** Skill ranks per job tier (index 0 = 1st job … 3 = reserved 4th); rank 0 = not learned yet (locked). */
  skillRanks: import('./progression').TierRanks;
  /** Unspent SP per job tier, same indexing as skillRanks. */
  tierSp: import('./progression').TierSp;
  jobTier: 1 | 2 | 3;
  dead: boolean;
  deathCause: string;
  respawnAvailableAt: number;
  inWater: boolean;
  inLava: boolean;
  lavaTickTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  chillTimer: number;
  poisonTimer: number;
  poisonTickTimer: number;
  shockTimer: number;
  weaponStars: number;
  comboCount: number;
  comboTimer: number;
  expBuffTimer: number;
  atkBuffTimer: number;
  defBuffTimer: number;
  speedBuffTimer: number;
  activeGearSet?: GearSetId;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  mp: number;
  maxMp: number;
  baseMaxMp: number;
  bonusAtk: number;
  bonusDef: number;
  critChance: number;
  moveSpeedBonus: number;
  buffTimer: number;
  regenTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  facing: Direction8;
  facingAngle: number;
  grounded: boolean;
  groundY: number;
  jumpsRemaining: number;
  maxJumps: number;
  doubleJumpAnimTimer: number;
  animState: PlayerAnimState;
  animTime: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  skillCooldowns: [number, number, number, number];
  attackAnimTimer: number;
  attackAnimDuration: number;
  lastSkillSlot: SkillDef['slot'];
  /** `tier` pins the skill table the strike was cast from (the Mage beam falls back to tier 2). */
  pendingStrike: { min: number; max: number; delay: number; pulse?: number; tier?: 1 | 2 | 3; tx?: number; tz?: number } | null;
  bufferedSkill: { slot: number; aim: InputState['aimWorld'] } | null;
  travelAttack: { dx: number; dz: number; remaining: number; angle: number; min: number; max: number; strike: boolean } | null;
  leapSlamAttack?: {
    dx: number;
    dz: number;
    angle: number;
    min: number;
    max: number;
    radius: number;
    hitLines: number;
    evolved: boolean;
    speed: number;
  } | null;
  /**
   * Archer Skyfall: rise, hover for `hover` seconds once the leap peaks, then glide down. From the peak, rain
   * `lines` waves on (x, z), one every `nextWave` interval; `y` is the ground height there when the first wave falls.
   */
  inferno?: {x:number; y:number; z:number; radius:number; age:number; ticks:number; min:number; max:number};
  skyVolley?: {
    elapsed: number; hover: number; x: number; z: number; y: number; min: number; max: number; lines: number;
    waves: number; nextWave: number; peaked: boolean;
  } | null;
  /** Warrior Iron Bastion: +50% DEF and +50% max HP while above zero (applied in recalcPlayerDerivedStats). */
  guardBuffTimer: number;
  /** Mage Aether Beam: seconds the beam stays lit, its aim and the MP drain accumulator. */
  beamTimer: number;
  beamAngle: number;
  beamMpAccum: number;
  mountState: 'none' | 'summoning' | 'riding' | 'dismissing';
  mountAnimTimer: number;
  townTeleportCooldown: number;
  lastAttackStyle: 'normal' | 'flaming' | 'magic' | 'arrow';
  lastAttackAngle: number;
  cameraLockTimer: number;
  inventory: InventoryEntry[];
  equipped: EquippedGear;
  quests: QuestProgress[];
}

export type SimEvent =
  | { type: 'jumped'; x: number; y: number; z: number }
  | { type: 'double_jumped'; x: number; y: number; z: number; dirX: number; dirZ: number; className: PlayerClass }
  | { type: 'landed'; x: number; y: number; z: number; impactSpeed: number }
  | { type: 'slash'; x: number; y: number; z: number; angle: number; reach: number }
  | { type: 'flaming_slash'; x: number; y: number; z: number; angle: number; reach: number }
  | { type: 'aoe_burst'; x: number; y: number; z: number; radius: number; color: number }
  | { type: 'chain_arc'; x1: number; y1: number; z1: number; x2: number; y2: number; z2: number; color?: number }
  | { type: 'dash_blink'; fromX: number; fromZ: number; toX: number; toZ: number; y: number; color: number }
  | { type: 'camera_lock'; duration: number }
  | { type: 'sfx'; sound: string }
  | {
      type: 'dummy_hit';
      propId: string;
      x: number;
      y: number;
      z: number;
      damage: number;
      hitDirX: number;
      hitDirZ: number;
      isCrit?: boolean;
      isFlaming?: boolean;
    }
  | {
      type: 'mob_hit';
      mobId: string;
      kind: MobKind;
      x: number;
      y: number;
      z: number;
      damage: number;
      hitDirX: number;
      hitDirZ: number;
      killed: boolean;
      isCrit?: boolean;
      isFlaming?: boolean;
    }
  | {
      type: 'mob_attack';
      mobId: string;
      kind: MobKind;
      x: number;
      y: number;
      z: number;
      dirX: number;
      dirZ: number;
    }
  | {
      type: 'player_hit';
      x: number;
      y: number;
      z: number;
      damage: number;
      respawned: boolean;
    }
  | { type: 'level_up'; level: number; x: number; y: number; z: number }
  | { type: 'rank_up'; rank: string; x: number; y: number; z: number }
  | { type: 'pickup_gold'; amount: number; x: number; y: number; z: number }
  | { type: 'pickup_xp'; amount: number; x: number; y: number; z: number }
  | { type: 'pickup_item'; itemId: string; x: number; y: number; z: number }
  | { type: 'interact_npc'; npcId: string }
  | { type: 'read_sign'; title: string; lines: string[] }
  | { type: 'player_died'; cause: string }
  | { type: 'player_burn_fx'; x: number; y: number; z: number }
  | { type: 'swim_splash'; x: number; y: number; z: number; lava: boolean }
  | { type: 'ground_slam'; x: number; y: number; z: number; radius: number; color: number }
  | { type: 'alien_laser'; x1: number; y1: number; z1: number; x2: number; y2: number; z2: number }
  | { type: 'boss_fullscreen_warn'; bossName: string; seconds: number }
  | { type: 'boss_fullscreen_blast'; bossName: string; damage: number }
  | {
      type: 'boss_phase';
      mobId: string;
      kind: MobKind;
      bossName: string;
      phaseIndex: number;
      phaseName: string;
      banner: string;
      enraged: boolean;
      final: boolean;
      x: number;
      y: number;
      z: number;
    }
  | { type: 'mount_changed'; state: 'summoning' | 'riding' | 'dismissing' | 'none' }
  | { type: 'thrust'; x: number; y: number; z: number; angle: number; reach: number }
  | { type: 'ember_storm'; x: number; y: number; z: number; angle: number; reach: number }
  | { type: 'scissor_slash'; x: number; y: number; z: number; angle: number; reach: number }
  | { type: 'arrow_ring'; x: number; y: number; z: number; radius: number }
  | { type: 'tidal_wave'; x: number; y: number; z: number; angle: number; reach: number }
  | { type: 'cast_art'; id:string; x:number; y:number; z:number; reach:number; angle:number }
  | { type: 'inferno_pulse'; x: number; y: number; z: number; radius: number }
  | { type: 'affliction_fx'; x: number; y: number; z: number; color: number }
  | { type: 'toast'; text: string; tone?: 'info' | 'loot' | 'warn' | 'epic'; /** Skill icon id shown before the text. */ icon?: string };

export interface WorldSnapshot {
  earthRoutine?: number;
  time: import('./worldClock').WorldTime;
  room: GameMap | null;
  doorway: string | null;
  doorAnchor: Vec3 | null;
  tick: number;
  /** Fraction (0-1) of the next fixed tick already elapsed; render interpolation weight. */
  alpha: number;
  /** Hero position interpolated between the previous and current fixed tick. */
  renderPos: Readonly<Vec3>;
  player: Readonly<PlayerState>;
  mobs: readonly Readonly<MobState>[];
  drops: readonly Readonly<WorldDrop>[];
  projectiles: readonly Readonly<ProjectileState>[];
  summons: readonly Readonly<SummonState>[];
  hazards: readonly Readonly<HazardTelegraph>[];
  zone: ZoneInfo;
  activeBoss: Readonly<MobState> | null;
  nearbyNpc: NpcDef | null;
  xenonGateUnlocked: boolean;
  /** The causeway guards have stood aside (src/sim/hotDogGate.ts). */
  hotDogGateOpen: boolean;
  guardAlert: { x: number; y: number; z: number; text: string } | null;
  events: readonly SimEvent[];
}

export function vectorToDirection8(dx: number, dz: number, fallback: Direction8): Direction8 {
  if (Math.abs(dx) < 0.001 && Math.abs(dz) < 0.001) {
    return fallback;
  }
  const angle = Math.atan2(dz, dx);
  const octant = Math.round(angle / (Math.PI / 4));
  switch (((octant % 8) + 8) % 8) {
    case 0:
      return 'E';
    case 1:
      return 'SE';
    case 2:
      return 'S';
    case 3:
      return 'SW';
    case 4:
      return 'W';
    case 5:
      return 'NW';
    case 6:
      return 'N';
    case 7:
      return 'NE';
    default:
      return fallback;
  }
}

export function direction8ToAngle(dir: Direction8): number {
  switch (dir) {
    case 'E':
      return 0;
    case 'SE':
      return Math.PI * 0.25;
    case 'S':
      return Math.PI * 0.5;
    case 'SW':
      return Math.PI * 0.75;
    case 'W':
      return Math.PI;
    case 'NW':
      return -Math.PI * 0.75;
    case 'N':
      return -Math.PI * 0.5;
    case 'NE':
      return -Math.PI * 0.25;
  }
}
