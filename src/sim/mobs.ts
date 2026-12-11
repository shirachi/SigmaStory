import { monsterSizes, spawnSize, type MonsterSize } from './mobSizes';
import { inSettlement } from './landmarks';
import { inBrineglassTown } from './frontierMap';
import { WEST_PAD, worldBounds, worldX, worldZ } from './worldLayout';
import { districts } from './silkRoad';
import { MOB_LOOT_TABLES, VENOM_BOSS_HP_PER_SEC, VENOM_DURATION, VENOM_HP_PER_SEC, VENOM_SLOW_FACTOR } from '../data/items';
import { getZoneInfoAt, isPositionBlocked, sampleSupportHeight, SKY_Z, spawnSurvey } from './map';
import { PLACE_FOOTPRINTS } from './placeHouses';
import { inRect } from './placeTools';
import { finishFrontierCast, isFrontierMob, startFrontierCast } from './frontierCombat';
import { HOT_DOG_PACKS, HOT_DOG_THRONE } from './hotDogKingdom';
import { PIZZA_OUTPOST_ID } from './pizzaOutpost';
import { AUTO_STEP_HEIGHT, applyHazardDamage, damagePlayer } from './player';
import {
  advanceBossPhase,
  BOSS_HP_MULTIPLIER,
  BOSS_REGION_MOBS,
  bossCooldownRate,
  bossIncomingDamage,
  bossSpeedMul,
  onBossDefeated,
  resetBossPhases,
  setBossAddFactory,
  stepBossPhase,
} from './bossPhases';
import {
  GameMap,
  HazardTelegraph,
  MobKind,
  MobState,
  PlayerState,
  ProjectileState,
  RoamBounds,
  SimEvent,
  WorldDrop,
} from './types';

const MOB_GRAVITY = 24.0;
const SLIME_HOP_VY = 6.2;
const AGGRO_RANGE = 7.2;
const HOTDOG_DASH_SPEED = 13.5;
const HOTDOG_DASH_TIME = 1.05;
const HOTDOG_ZIG_STEP = 0.15;
const HOTDOG_ZIG_ANGLE = 0.78;

let dropCounter = 0;
let hazardCounter = 0;
let mobProjCounter = 0;

interface MobRangedSpec {
  style: ProjectileState['style'];
  speed: number;
  count: number;
  spread: number;
  radius: number;
  maxLife: number;
  dmgScale: number;
  color: number;
}

interface MobConfig {
  name: string;
  level: number;
  isBoss?: boolean;
  maxHp: number;
  minDmg: number;
  maxDmg: number;
  xpReward: number;
  goldMin: number;
  goldMax: number;
  speed: number;
  radius: number;
  height: number;
  respawnSeconds: number;
  ranged: MobRangedSpec;
  dashColor: number;
}

// All 31 monsters: 5× HP, 2× damage, explicit level tags, 1 ranged skill, 1 special attack, unpredictable dashes & jumps!
const bellCraneXp = { Small: 426, Medium: 530, Large: 640, 'Extra Large': 750 } satisfies Record<MonsterSize, number>;

const MOB_CONFIGS: Record<MobKind, MobConfig> = {
  healing_pillar:{name:'Healing Pillar',level:30,maxHp:1200,minDmg:0,maxDmg:0,xpReward:0,goldMin:0,goldMax:0,speed:0,
    radius:.5,height:2.55,respawnSeconds:Infinity,dashColor:0xafffd9,ranged:{style:'dial_bolt',speed:0,count:0,spread:0,radius:0,maxLife:0,dmgScale:0,color:0xafffd9}},
  reed_heron: { name:'Reed Heron', level:17, isBoss:false, maxHp:760, minDmg:26, maxDmg:40, xpReward:115, goldMin:36, goldMax:65, speed:3.1, radius:.42, height:1.15, respawnSeconds:8, dashColor:0x92b7a0, ranged:{style:'cloud_bolt',speed:7.8,count:1,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0x92b7a0 } },
  bamboo_marten: { name:'Bamboo Marten', level:22, isBoss:false, maxHp:1160, minDmg:48, maxDmg:68, xpReward:165, goldMin:42, goldMax:77, speed:3.8, radius:.42, height:1.15, respawnSeconds:8, dashColor:0x78975a, ranged:{style:'bone_javelin',speed:7.8,count:1,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0x78975a } },
  tea_hare: { name:'Tea Hare', level:27, isBoss:false, maxHp:1840, minDmg:72, maxDmg:104, xpReward:225, goldMin:51, goldMax:90, speed:3.3, radius:.42, height:1.15, respawnSeconds:8, dashColor:0xbdad7b, ranged:{style:'spore_orb',speed:7.8,count:1,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0xbdad7b } },
  cinder_gecko: { name:'Cinder Gecko', level:32, isBoss:false, maxHp:2670, minDmg:106, maxDmg:152, xpReward:305, goldMin:60, goldMax:102, speed:2.8, radius:.42, height:1.15, respawnSeconds:8, dashColor:0xe88f65, ranged:{style:'magma_bolt',speed:7.8,count:1,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0xe88f65 } },
  bell_crane: { name:'Bell Crane', level:37, isBoss:false, maxHp:3550, minDmg:140, maxDmg:196, xpReward:bellCraneXp.Medium, goldMin:70, goldMax:115, speed:3.2, radius:.42, height:1.15, respawnSeconds:8, dashColor:0xb1b5a3, ranged:{style:'storm_orb',speed:7.8,count:1,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0xb1b5a3 } },
  kilnmaster: { name:'Kilnmaster Su', level:35, isBoss:true, maxHp:0, minDmg:176, maxDmg:244, xpReward:1820, goldMin:410, goldMax:650, speed:2.45, radius:.82, height:2.35, respawnSeconds:40, dashColor:0xf19d67, ranged:{style:'magma_bolt',speed:8.8,count:3,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0xf19d67 } },
  bell_keeper: { name:'Keeper of Nine Bells', level:40, isBoss:true, maxHp:0, minDmg:228, maxDmg:316, xpReward:2540, goldMin:530, goldMax:780, speed:2.6, radius:.82, height:2.35, respawnSeconds:40, dashColor:0x8ac2ac, ranged:{style:'dial_bolt',speed:8.8,count:3,spread:.29,radius:.3,maxLife:1.6,dmgScale:.88,color:0x8ac2ac } },
  slime: { name: 'Slime', level: 2, maxHp: 100, minDmg: 4, maxDmg: 8, xpReward: 12, goldMin: 4, goldMax: 9, speed: 1.45, radius: 0.36, height: 0.72, respawnSeconds: 7.0, dashColor: 0x52e06b, ranged: { style: 'slime_glob', speed: 6.8, count: 1, spread: 0, radius: 0.28, maxLife: 1.5, dmgScale: 0.9, color: 0x52e06b } },
  goblin: { name: 'Baby Goblin', level: 3, maxHp: 125, minDmg: 4, maxDmg: 8, xpReward: 18, goldMin: 6, goldMax: 13, speed: 2.75, radius: 0.34, height: 1.05, respawnSeconds: 3.5, dashColor: 0x84c965, ranged: { style: 'bone_javelin', speed: 8.6, count: 1, spread: 0, radius: 0.25, maxLife: 1.4, dmgScale: 0.95, color: 0xe9d8a6 } },
  mushroom: { name: 'Forest Mushroom', level: 4, maxHp: 175, minDmg: 6, maxDmg: 10, xpReward: 22, goldMin: 8, goldMax: 16, speed: 2.35, radius: 0.36, height: 0.85, respawnSeconds: 4.0, dashColor: 0xc77dff, ranged: { style: 'spore_orb', speed: 6.2, count: 2, spread: 0.26, radius: 0.3, maxLife: 1.7, dmgScale: 0.85, color: 0xc77dff } },
  bat: { name: 'Shadow Bat', level: 7, maxHp: 275, minDmg: 8, maxDmg: 12, xpReward: 32, goldMin: 12, goldMax: 22, speed: 3.5, radius: 0.34, height: 1.0, respawnSeconds: 4.0, dashColor: 0x9d4edd, ranged: { style: 'shadow_fang', speed: 9.2, count: 1, spread: 0, radius: 0.26, maxLife: 1.45, dmgScale: 1.0, color: 0x9d4edd } },
  snow_slime: { name: 'Snow Slime', level: 6, maxHp: 225, minDmg: 8, maxDmg: 14, xpReward: 28, goldMin: 11, goldMax: 20, speed: 1.48, radius: 0.38, height: 0.78, respawnSeconds: 6.0, dashColor: 0x72efdd, ranged: { style: 'frost_shard', speed: 7.4, count: 1, spread: 0, radius: 0.28, maxLife: 1.55, dmgScale: 0.95, color: 0x72efdd } },
  snow_goblin: { name: 'Snow Goblin', level: 8, maxHp: 300, minDmg: 10, maxDmg: 18, xpReward: 40, goldMin: 16, goldMax: 28, speed: 2.85, radius: 0.36, height: 1.12, respawnSeconds: 4.2, dashColor: 0x90e0ef, ranged: { style: 'frost_shard', speed: 8.8, count: 2, spread: 0.2, radius: 0.26, maxLife: 1.5, dmgScale: 0.9, color: 0x90e0ef } },
  frost_wolf: { name: 'Frost Wolf', level: 10, maxHp: 400, minDmg: 12, maxDmg: 20, xpReward: 50, goldMin: 20, goldMax: 34, speed: 3.8, radius: 0.42, height: 0.95, respawnSeconds: 4.5, dashColor: 0xade8f4, ranged: { style: 'frost_shard', speed: 9.4, count: 2, spread: 0.16, radius: 0.28, maxLife: 1.5, dmgScale: 0.95, color: 0xade8f4 } },
  skeleton: { name: 'Armored Skeleton', level: 9, maxHp: 475, minDmg: 14, maxDmg: 22, xpReward: 62, goldMin: 24, goldMax: 42, speed: 2.65, radius: 0.38, height: 1.2, respawnSeconds: 4.8, dashColor: 0xf1faee, ranged: { style: 'bone_javelin', speed: 9.6, count: 1, spread: 0, radius: 0.28, maxLife: 1.6, dmgScale: 1.05, color: 0xf1faee } },
  magma_golem: { name: 'Magma Golem', level: 13, maxHp: 675, minDmg: 16, maxDmg: 26, xpReward: 88, goldMin: 36, goldMax: 60, speed: 2.2, radius: 0.48, height: 1.35, respawnSeconds: 5.5, dashColor: 0xff6b1a, ranged: { style: 'magma_bolt', speed: 7.2, count: 2, spread: 0.28, radius: 0.36, maxLife: 1.75, dmgScale: 1.0, color: 0xff6b1a } },
  ignis_rex: { name: 'IGNIS REX', level: 16, isBoss: true, maxHp: 0, minDmg: 20, maxDmg: 32, xpReward: 260, goldMin: 140, goldMax: 220, speed: 2.6, radius: 0.72, height: 2.1, respawnSeconds: 20.0, dashColor: 0xff4500, ranged: { style: 'boss_fire', speed: 8.2, count: 3, spread: 0.28, radius: 0.44, maxLife: 1.7, dmgScale: 0.95, color: 0xff4500 } },
  cloud_zombie: { name: 'Cloud Zombie', level: 16, maxHp: 725, minDmg: 22, maxDmg: 34, xpReward: 96, goldMin: 44, goldMax: 72, speed: 2.5, radius: 0.38, height: 1.25, respawnSeconds: 4.8, dashColor: 0x74c0fc, ranged: { style: 'cloud_bolt', speed: 8.2, count: 2, spread: 0.24, radius: 0.3, maxLife: 1.65, dmgScale: 0.95, color: 0x74c0fc } },
  cloud_slime: { name: 'Winged Cloud Slime', level: 15, maxHp: 600, minDmg: 18, maxDmg: 30, xpReward: 82, goldMin: 38, goldMax: 62, speed: 1.62, radius: 0.4, height: 0.9, respawnSeconds: 6.0, dashColor: 0xb197fc, ranged: { style: 'storm_orb', speed: 8.0, count: 2, spread: 0.3, radius: 0.32, maxLife: 1.6, dmgScale: 0.9, color: 0xb197fc } },
  cloud_colossus: { name: 'STRATUS COLOSSUS', level: 20, isBoss: true, maxHp: 0, minDmg: 28, maxDmg: 44, xpReward: 420, goldMin: 240, goldMax: 360, speed: 2.55, radius: 0.85, height: 2.4, respawnSeconds: 22.0, dashColor: 0xa594ff, ranged: { style: 'storm_orb', speed: 8.6, count: 3, spread: 0.3, radius: 0.46, maxLife: 1.75, dmgScale: 0.95, color: 0xa594ff } },
  tide_crab: { name: 'Tide Crab', level: 41, maxHp: 4400, minDmg: 170, maxDmg: 250, xpReward: 800, goldMin: 76, goldMax: 110, speed: 2.65, radius: 0.52, height: 0.8, respawnSeconds: 12, dashColor: 0x54efd8, ranged: { style: 'pearl_shot', speed: 8.0, count: 2, spread: 0.22, radius: 0.3, maxLife: 1.65, dmgScale: 0.85, color: 0x54efd8 } },
  reef_lancer: { name: 'Reef Lancer', level: 45, maxHp: 6200, minDmg: 200, maxDmg: 290, xpReward: 1000, goldMin: 86, goldMax: 122, speed: 3.25, radius: 0.42, height: 1.45, respawnSeconds: 14, dashColor: 0xffb7ab, ranged: { style: 'pearl_shot', speed: 9.8, count: 1, spread: 0, radius: 0.3, maxLife: 1.6, dmgScale: 0.95, color: 0xffb7ab } },
  brine_seer: { name: 'Brine Seer', level: 48, maxHp: 5500, minDmg: 230, maxDmg: 330, xpReward: 1200, goldMin: 98, goldMax: 140, speed: 2.4, radius: 0.42, height: 1.2, respawnSeconds: 14, dashColor: 0x54efd8, ranged: { style: 'pearl_shot', speed: 8.0, count: 2, spread: 0.28, radius: 0.32, maxLife: 1.8, dmgScale: 0.9, color: 0x54efd8 } },
  pearl_regent: { name: 'Pearl Regent', level: 50, isBoss: true, maxHp: 0, minDmg: 340, maxDmg: 490, xpReward: 3600, goldMin: 650, goldMax: 850, speed: 2.6, radius: 0.98, height: 2.2, respawnSeconds: 44, dashColor: 0xffb7ab, ranged: { style: 'pearl_shot', speed: 8.8, count: 3, spread: 0.3, radius: 0.38, maxLife: 1.9, dmgScale: 0.9, color: 0xffb7ab } },
  dial_wisp: { name: 'Dial Wisp', level: 51, maxHp: 6400, minDmg: 250, maxDmg: 340, xpReward: 680, goldMin: 105, goldMax: 150, speed: 3.05, radius: 0.37, height: 1.05, respawnSeconds: 24, dashColor: 0xffc86d, ranged: { style: 'dial_bolt', speed: 9.2, count: 2, spread: 0.22, radius: 0.3, maxLife: 1.8, dmgScale: 0.9, color: 0xffc86d } },
  brass_knight: { name: 'Brass Knight', level: 55, maxHp: 9250, minDmg: 310, maxDmg: 430, xpReward: 780, goldMin: 120, goldMax: 165, speed: 2.4, radius: 0.5, height: 1.6, respawnSeconds: 30, dashColor: 0xffc86d, ranged: { style: 'dial_bolt', speed: 8.4, count: 2, spread: 0.26, radius: 0.34, maxLife: 1.65, dmgScale: 0.9, color: 0xffc86d } },
  eclipse_moth: { name: 'Eclipse Moth', level: 58, maxHp: 7850, minDmg: 310, maxDmg: 450, xpReward: 880, goldMin: 135, goldMax: 180, speed: 3.45, radius: 0.48, height: 1.2, respawnSeconds: 28, dashColor: 0xc59aff, ranged: { style: 'storm_orb', speed: 8.8, count: 2, spread: 0.3, radius: 0.32, maxLife: 1.75, dmgScale: 0.9, color: 0xc59aff } },
  last_astronomer: { name: 'Last Astronomer', level: 60, isBoss: true, maxHp: 0, minDmg: 450, maxDmg: 620, xpReward: 5300, goldMin: 900, goldMax: 1200, speed: 2.8, radius: 0.85, height: 2.55, respawnSeconds: 52, dashColor: 0xc59aff, ranged: { style: 'dial_bolt', speed: 9.4, count: 3, spread: 0.32, radius: 0.38, maxLife: 1.9, dmgScale: 0.9, color: 0xc59aff } },
  // --- LV.70+ ALIEN EXPANSE MONSTERS (Plasma Monster, Space Reindeer, Clown Astronaut!) ---
  plasma_fiend: { name: 'Plasma Monster', level: 72, maxHp: 36000, minDmg: 460, maxDmg: 620, xpReward: 10400, goldMin: 260, goldMax: 380, speed: 3.3, radius: 0.46, height: 1.35, respawnSeconds: 9.5, dashColor: 0xff3df2, ranged: { style: 'plasma_orb', speed: 9.4, count: 2, spread: 0.26, radius: 0.34, maxLife: 1.8, dmgScale: 0.95, color: 0xff3df2 } },
  space_reindeer: { name: 'Space Reindeer', level: 76, maxHp: 44000, minDmg: 520, maxDmg: 690, xpReward: 17600, goldMin: 310, goldMax: 440, speed: 3.9, radius: 0.5, height: 1.5, respawnSeconds: 10.5, dashColor: 0x3ef7ff, ranged: { style: 'star_antler', speed: 10.2, count: 2, spread: 0.2, radius: 0.32, maxLife: 1.75, dmgScale: 0.95, color: 0x3ef7ff } },
  clown_astronaut: { name: 'Clown Astronaut', level: 80, maxHp: 52000, minDmg: 590, maxDmg: 780, xpReward: 24600, goldMin: 370, goldMax: 520, speed: 3.1, radius: 0.48, height: 1.55, respawnSeconds: 11.5, dashColor: 0xffe066, ranged: { style: 'confetti_blast', speed: 8.8, count: 3, spread: 0.3, radius: 0.34, maxLife: 1.85, dmgScale: 0.9, color: 0xffe066 } },
  // --- JUMPING GROUND-SLAM MONSTER (Whispering Woods & Obsidian Cinderlands!) ---
  crag_hopper: { name: 'Crag Hopper', level: 10, maxHp: 620, minDmg: 16, maxDmg: 26, xpReward: 74, goldMin: 28, goldMax: 48, speed: 2.35, radius: 0.54, height: 1.28, respawnSeconds: 5.5, dashColor: 0xff922b, ranged: { style: 'magma_bolt', speed: 7.0, count: 1, spread: 0, radius: 0.32, maxLife: 1.4, dmgScale: 0.9, color: 0xff922b } },
  // --- HOLLOWVALE CURSED CULT GOBLIN (Lv.8 Whispering Woods Cult Questline) ---
  hollow_goblin: { name: 'Hollow Cult Goblin', level: 8, maxHp: 340, minDmg: 12, maxDmg: 20, xpReward: 56, goldMin: 20, goldMax: 36, speed: 2.9, radius: 0.36, height: 1.12, respawnSeconds: 5.0, dashColor: 0x9d4edd, ranged: { style: 'shadow_fang', speed: 8.6, count: 2, spread: 0.22, radius: 0.26, maxLife: 1.5, dmgScale: 0.9, color: 0x9d4edd } },
  // --- XENON CASTLE ARENA BOSS: XENON OCTOPUS OVERLORD (Lv.85 Flying Boss!) ---
  // Region 6: Hot Dog Kingdom (Lv.85–95, far west past the snow). King Frankfurt's HP is 7× the dragon's (BOSS_REGION_MOBS).
  hotdog_dog: { name: 'Hot Dog Dog', level: 86, maxHp: 60000, minDmg: 640, maxDmg: 820, xpReward: 30000, goldMin: 400, goldMax: 560, speed: 4.6, radius: 0.44, height: 1.0, respawnSeconds: 9.0, dashColor: 0xffd23f, ranged: { style: 'magma_bolt', speed: 9.0, count: 1, spread: 0, radius: 0.3, maxLife: 1.4, dmgScale: 0.9, color: 0xffd23f } },
  hotdog_knight: { name: 'Hot Dog Elite Knight', level: 90, maxHp: 72000, minDmg: 700, maxDmg: 900, xpReward: 36000, goldMin: 450, goldMax: 620, speed: 3.2, radius: 0.5, height: 1.7, respawnSeconds: 10.5, dashColor: 0xe63946, ranged: { style: 'bone_javelin', speed: 12.5, count: 1, spread: 0, radius: 0.34, maxLife: 1.6, dmgScale: 1.0, color: 0xe63946 } },
  hotdog_dragon: { name: 'Hot Dog Dragon', level: 94, maxHp: 85000, minDmg: 760, maxDmg: 980, xpReward: 42000, goldMin: 520, goldMax: 700, speed: 3.6, radius: 0.62, height: 1.9, respawnSeconds: 12.0, dashColor: 0xff6b1a, ranged: { style: 'boss_fire', speed: 10.2, count: 3, spread: 0.22, radius: 0.38, maxLife: 1.8, dmgScale: 0.9, color: 0xff6b1a } },
  frank_king: { name: 'KING FRANKFURT THE EVERLASTING', level: 95, isBoss: true, maxHp: 0, minDmg: 820, maxDmg: 1100, xpReward: 60000, goldMin: 4000, goldMax: 6000, speed: 3.4, radius: 1.2, height: 3.0, respawnSeconds: 60, dashColor: 0xffd23f, ranged: { style: 'magma_bolt', speed: 10.0, count: 5, spread: 0.3, radius: 0.42, maxLife: 2.0, dmgScale: 0.9, color: 0xffd23f } },
  // --- FROSTPEAK ICE SHRINE ROOM MINI-BOSS (src/sim/iceShrine.ts): fought once per hero, never respawns. ---
  rimebound_yaroslav: { name: 'Rimebound Yaroslav', level: 9, isBoss: true, maxHp: 0, minDmg: 13, maxDmg: 21, xpReward: 520, goldMin: 140, goldMax: 210, speed: 2.25, radius: 0.72, height: 2.15, respawnSeconds: Infinity, dashColor: 0x9be7ff, ranged: { style: 'frost_shard', speed: 7.6, count: 3, spread: 0.26, radius: 0.3, maxLife: 1.55, dmgScale: 0.8, color: 0x9be7ff } },
  xenon_octopus: { name: 'XENON OCTOPUS OVERLORD', level: 85, isBoss: true, maxHp: 0, minDmg: 680, maxDmg: 940, xpReward: 29000, goldMin: 2400, goldMax: 3600, speed: 4.4, radius: 1.25, height: 2.95, respawnSeconds: 55, dashColor: 0xff3df2, ranged: { style: 'plasma_orb', speed: 10.4, count: 4, spread: 0.24, radius: 0.42, maxLife: 2.0, dmgScale: 0.92, color: 0xff3df2 } },
};

// Boss HP is derived, never authored: 7× the toughest regular monster of the boss's region
// (BOSS_REGION_MOBS in bossPhases.ts). Bosses with `maxHp: 0` above must have a region row;
// a boss without a row keeps whatever maxHp it authored.
for (const kind of Object.keys(MOB_CONFIGS) as MobKind[]) {
  const cfg = MOB_CONFIGS[kind];
  const region = BOSS_REGION_MOBS[kind];
  if (!cfg.isBoss || !region) continue;
  let toughest = 0;
  for (const regular of region) {
    const r = MOB_CONFIGS[regular];
    if (!r.isBoss && regular !== 'healing_pillar') toughest = Math.max(toughest, r.maxHp);
  }
  if (toughest > 0) cfg.maxHp = BOSS_HP_MULTIPLIER * toughest;
}

/** Base (Medium-size) max HP from the monster table, after boss HP derivation. */
export function mobBaseMaxHp(kind: MobKind): number {
  return MOB_CONFIGS[kind].maxHp;
}

function isHopKind(kind: MobKind): boolean {
  return kind === 'slime' || kind === 'snow_slime' || kind === 'mushroom' || kind === 'cloud_slime' || kind === 'crag_hopper';
}

function isSlimeKind(kind: MobKind): boolean {
  return kind === 'slime' || kind === 'snow_slime' || kind === 'cloud_slime';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function createMob(
  id: string,
  kind: MobKind,
  spawnX: number,
  spawnZ: number,
  map: GameMap,
  roamBounds: RoamBounds,
  size: MonsterSize = 'Medium',
): MobState {
  const cfg = MOB_CONFIGS[kind];
  const spec=monsterSizes[size];
  const radius=cfg.radius*spec.scale;
  const hp=Math.round(cfg.maxHp*spec.health);
  const groundY = Math.max(0, sampleSupportHeight(map, spawnX, spawnZ, radius, 10.5));
  return {
    id,
    kind,
    name: cfg.name,
    size,
    level: cfg.level,
    isBoss: !!cfg.isBoss,
    hp,
    maxHp: hp,
    minDmg: Math.round(cfg.minDmg*spec.attack),
    maxDmg: Math.round(cfg.maxDmg*spec.attack),
    xpReward: kind === 'bell_crane' ? bellCraneXp[size] : cfg.xpReward,
    goldMin: cfg.goldMin,
    goldMax: cfg.goldMax,
    alive: true,
    respawnTimer: 0,
    spawnX,
    spawnZ,
    x: spawnX,
    y: groundY,
    z: spawnZ,
    vx: 0,
    vy: 0,
    vz: 0,
    radius,
    height: cfg.height*spec.scale,
    groundY,
    grounded: true,
    facingLeft: false,
    state: 'idle',
    stateTimer: 0.4 + Math.random() * 0.9,
    attackCooldown: 0.8 + Math.random() * 0.5,
    rangedCooldown: 1.5 + Math.random() * 2.0,
    specialCooldown: 3.2 + Math.random() * 2.4,
    dashCooldown: 1.6 + Math.random() * 2.0,
    jumpCooldown: 1.4 + Math.random() * 1.8,
    evadeDir: Math.random() < 0.5 ? 1 : -1,
    specialCount: 0,
    attackDirX: 1,
    attackDirZ: 0,
    attackDidHit: false,
    targetX: spawnX,
    targetZ: spawnZ,
    animTime: Math.random() * 4,
    hitFlashTimer: 0,
    freezeTimer: 0,
    cosmicBeamTimer: kind === 'xenon_octopus' ? 50.0 : undefined,
    cosmicWarned: false,
    flightPhase: Math.random() * Math.PI * 2,
    roamBounds,
  };
}

/** A monster that lives inside an interior room (room coordinates). Rooms step their own short mob list. */
export function createRoomMob(id: string, kind: MobKind, x: number, z: number, room: GameMap, bounds: RoamBounds): MobState {
  return createMob(id, kind, x, z, room, bounds, 'Medium');
}

// Boss phases summon adds through createMob without importing this module.
setBossAddFactory((id, kind, x, z, map, bounds, statsFrom, name) => {
  const add = createMob(id, kind, x, z, map, bounds, 'Medium');
  if (statsFrom) {
    const s = MOB_CONFIGS[statsFrom];
    Object.assign(add, { level: s.level, hp: s.maxHp, maxHp: s.maxHp, minDmg: s.minDmg, maxDmg: s.maxDmg });
  }
  if (name) add.name = name;
  return add;
});

export function resetAllMobsOnPlayerDeath(mobs: MobState[]): void {
  // Bosses first: resetting phases also despawns their summoned adds.
  for (const mob of mobs) if (mob.isBoss) resetBossPhases(mob);
  for (const mob of mobs) {
    if (!mob.alive) continue;
    mob.hp = mob.maxHp;
    mob.freezeTimer = 0;
    clearAfflictions(mob);
    mob.hitFlashTimer = 0;
    mob.vx = 0;
    mob.vz = 0;
    mob.state = 'idle';
    mob.stateTimer = 0.8;
    mob.specialCount = 0;
    if (mob.kind === 'xenon_octopus') {
      mob.cosmicBeamTimer = 50.0;
      mob.cosmicWarned = false;
    }
  }
}

export function createInitialMobs(map: GameMap): MobState[] {
  const z = map.zones;
  const mobs: MobState[] = [];
  let mobIdCounter = 0;
  const kindCounts = new Map<MobKind,number>();

  // Deterministic LCG so 5× mob packs spread evenly across all 3×3 zones on valid walkable ground!
  let seed = 918273;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // The Pizza Outpost came later: rejecting spawns inside it here would draw extra random numbers and shift every
  // later pack, so its camp is cleared by the final filter instead.
  const spawnTowns = { settlements: map.settlements.filter(s => s.id !== PIZZA_OUTPOST_ID) };
  // Footing is sampled against the pre-landmark world so new places never shift later regions' spawns.
  const survey = spawnSurvey(map);
  const spawnPack = (bounds: RoamBounds, specs: ReadonlyArray<{ kind: MobKind; count: number }>, multiplier = 6, raw = false) => {
    for (const { kind, count: baseCount } of specs) {
      // 2× spawn points across the entire world (paired with 50% slower respawn rate)!
      const count = baseCount * multiplier;
      const cfg = MOB_CONFIGS[kind];
      let placed = 0;
      let attempts = 0;
      while (placed < count && attempts < count * 22) {
        attempts++;
        const sourceX = bounds.minX + 1.5 + nextRand() * (bounds.maxX - bounds.minX - 3.0);
        const sourceZ = bounds.minZ + 1.5 + nextRand() * (bounds.maxZ - bounds.minZ - 3.0);
        const x = raw ? sourceX : worldX(sourceX,sourceZ), zPos = raw ? sourceZ : worldZ(sourceZ);
        if (inSettlement(spawnTowns,x,zPos)) continue;
        const ordinal=kindCounts.get(kind)??0;
        const size=spawnSize(ordinal);
        const radius=cfg.radius*monsterSizes[size].scale;
        const supportY = sampleSupportHeight(survey, x, zPos, radius, 10.5);
        if (supportY < -1) continue;
        if (isPositionBlocked(survey, x, zPos, supportY, radius + 0.12, AUTO_STEP_HEIGHT)) continue;
        // Keep a comfortable spacing between spawn points so mobs form lively packs, not stacked dots
        let tooClose = false;
        for (let i = mobs.length - 1; i >= 0 && i >= mobs.length - 65; i--) {
          const other = mobs[i];
          if (Math.abs(other.spawnX - x) < 2.2 && Math.abs(other.spawnZ - zPos) < 2.2) {
            tooClose = true;
            break;
          }
        }
        if (tooClose && attempts < count * 14) continue;
        mobs.push(createMob(`${kind}_${mobIdCounter++}`, kind, x, zPos, map, raw ? bounds : worldBounds(bounds), size));
        kindCounts.set(kind,ordinal+1);
        placed++;
      }
    }
  };

  // BALANCED MOB SPAWN DENSITY ACROSS ALL ZONES (Halved across every area!)
  // Zone 02: East Wilds
  spawnPack(z.eastWilds, [
    { kind: 'slime', count: 7 },
    { kind: 'goblin', count: 5 },
    { kind: 'mushroom', count: 4 },
  ]);

  // Zone 04: Whispering Woods (includes jumping ground-slam Crag Hoppers!)
  spawnPack(z.whisperingWoods, [
    { kind: 'mushroom', count: 5 },
    { kind: 'bat', count: 8 },
    { kind: 'skeleton', count: 9 },
    { kind: 'crag_hopper', count: 4 },
  ]);

  // Zone 03: Frostpeak Mountains
  spawnPack(z.westSnow, [
    { kind: 'snow_slime', count: 7 },
    { kind: 'snow_goblin', count: 7 },
    { kind: 'frost_wolf', count: 5 },
  ]);

  // Zone 05: Glacier Ridge
  spawnPack(z.glacierRidge, [
    { kind: 'frost_wolf', count: 7 },
    { kind: 'bat', count: 3 },
    { kind: 'snow_goblin', count: 3 },
    { kind: 'snow_slime', count: 3 },
  ]);

  // Zone 06: Obsidian Cinderlands (Magma Golems + jumping ground-slam Crag Hoppers!)
  spawnPack(z.cinderlands, [
    { kind: 'magma_golem', count: 10 },
    { kind: 'crag_hopper', count: 4 },
  ]);

  // Caldera of Ignis — VOLCANIC AREA BOSS!
  mobs.push(createMob('boss_ignis', 'ignis_rex', worldX(452,SKY_Z + 48.0), worldZ(SKY_Z + 48.0), map, z.bossCaldera));

  // Zone 07: Aethermoor Ruins (Halved for crisp combat spacing!)
  const firstAethermoorMob = mobs.length;
  spawnPack(z.skyRuins, [
    { kind: 'cloud_zombie', count: 14 },
    { kind: 'cloud_slime', count: 12 },
  ]);
  const aethermoorSpawns = mobs.slice(firstAethermoorMob);

  // Storm Sanctuary — GIANT CLOUD MONSTER BOSS!
  mobs.push(createMob('boss_cloud_colossus', 'cloud_colossus', worldX(316,45.0), worldZ(45.0), map, z.skyBossArena));

  // Brineglass Reach runs at half the usual pack density: its lancers crowd the narrow isles.
  // Spawn the full packs (so the shared RNG, ids and sizes of every later region stay put), then
  // thin them to every other spawn point.
  const firstBrineglassMob = mobs.length;
  spawnPack({ minX: 90, maxX: 132, minZ: 24, maxZ: 68 }, [{ kind: 'tide_crab', count: 5 }]);
  spawnPack({ minX: 54, maxX: 92, minZ: 16, maxZ: 44 }, [{ kind: 'reef_lancer', count: 4 }]);
  spawnPack({ minX: 54, maxX: 94, minZ: 56, maxZ: 84 }, [{ kind: 'brine_seer', count: 3 }]);
  // Keep every other spawn of each kind, trading slot 4 for slot 5 so the 20-spawn size rotation
  // still yields every size, its one Extra Large included.
  const brineglassSeen = new Map<MobKind, number>();
  const brineglassKept = mobs.splice(firstBrineglassMob).filter((mob) => {
    const i = brineglassSeen.get(mob.kind) ?? 0;
    brineglassSeen.set(mob.kind, i + 1);
    const slot = i % 20;
    return slot === 5 || (slot % 2 === 0 && slot !== 4);
  });
  mobs.push(...brineglassKept);
  mobs.push(createMob('boss_pearl_regent', 'pearl_regent', worldX(34,52.0), worldZ(52.0), map, worldBounds({ minX: 16, maxX: 52, minZ: 34, maxZ: 70 })));
  const orreryStart = mobs.length;
  spawnPack({ minX: 368, maxX: 398, minZ: 28, maxZ: 60 }, [{ kind: 'dial_wisp', count: 4 }]);
  spawnPack({ minX: 398, maxX: 436, minZ: 16, maxZ: 48 }, [{ kind: 'brass_knight', count: 4 }]);
  spawnPack({ minX: 404, maxX: 440, minZ: 60, maxZ: 86 }, [{ kind: 'eclipse_moth', count: 4 }]);
  // Keep three quarters of the permanent spawn sites without changing later packs' seeded draws.
  const orrery = mobs.splice(orreryStart);
  mobs.push(...orrery.filter((_, i) => i % 4 !== 3));
  mobs.push(createMob('boss_last_astronomer', 'last_astronomer', worldX(468,48.0), worldZ(48.0), map, worldBounds({ minX: 446, maxX: 488, minZ: 28, maxZ: 68 })));

  for (const d of districts) {
    spawnPack({ minX: d.x - 28, maxX: d.x + 28, minZ: 300, maxZ: 360 }, [{ kind: d.fauna, count: 4 }]);
  }
  mobs.push(createMob('boss_kilnmaster', 'kilnmaster', worldX(358,354), worldZ(354), map, worldBounds({ minX: 344, maxX: 372, minZ: 342, maxZ: 366 })));
  mobs.push(createMob('boss_bell_keeper', 'bell_keeper', worldX(454,352), worldZ(352), map, worldBounds({ minX: 440, maxX: 468, minZ: 340, maxZ: 364 })));

  // Region 5: Xenon Expanse (Lv.70–85+ Alien Rift — Expanded organic peninsula!)
  const alienBounds: RoamBounds = { minX: 72, maxX: 440, minZ: 392, maxZ: 462 };
  spawnPack(alienBounds, [
    { kind: 'plasma_fiend', count: 9 },
    { kind: 'space_reindeer', count: 8 },
    { kind: 'clown_astronaut', count: 8 },
  ]);

  // Hollowvale Hamlet Outskirts — Cursed Hollow Cult Goblins (for the 8-part Hollowvale Cult questline!)
  const hollowBounds: RoamBounds = { minX: 768 + WEST_PAD, maxX: 808 + WEST_PAD, minZ: 218, maxZ: 274 };
  for (let i = 0; i < 10; i++) {
    const hx = 774 + WEST_PAD + (i % 5) * 7.2;
    const hz = 226 + Math.floor(i / 5) * 34 + (i % 2) * 5;
    if (!inSettlement(map, hx, hz)) {
      mobs.push(createMob(`hollow_goblin_${mobIdCounter++}`, 'hollow_goblin', hx, hz, map, hollowBounds, spawnSize(i)));
    }
  }

  // Xenon Castle Arena Boss — XENON OCTOPUS OVERLORD at (493, 542)!
  const octoArena: RoamBounds = { minX: 294 + WEST_PAD, maxX: 340 + WEST_PAD, minZ: 522, maxZ: 558 };
  mobs.push(createMob('boss_xenon_octopus', 'xenon_octopus', 317.0 + WEST_PAD, 542.0, map, octoArena, 'Medium'));
  // Region 6: Hot Dog Kingdom (raw world coordinates in the western strip).
  for (const pack of HOT_DOG_PACKS) spawnPack(pack.bounds, [{ kind: pack.kind, count: pack.count }], 6, true);
  mobs.push(createMob('boss_frank_king', 'frank_king', HOT_DOG_THRONE.x, HOT_DOG_THRONE.z, map, HOT_DOG_THRONE.arena, 'Medium'));
  const supportCounts = {kilnmaster:2,bell_keeper:3,last_astronomer:4} as const;
  for (const owner of mobs.slice()) {
    const count=supportCounts[owner.kind as keyof typeof supportCounts];
    if(!count)continue;
    owner.healingTimer=2.4;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count + Math.PI/4;
      for(const distance of [5.6,4.5,3.5,2.6]){
        const x=owner.x+Math.cos(a)*distance,z=owner.z+Math.sin(a)*distance;
        const y=sampleSupportHeight(map,x,z,.5,owner.y+.6);
        if(Math.abs(y-owner.y)>.65||isPositionBlocked(map,x,z,y,.52)||inSettlement(map,x,z))continue;
        const pillar=createMob(owner.id+'-pillar-'+i,'healing_pillar',x,z,map,owner.roamBounds);
        Object.assign(pillar,{ownerId:owner.id,level:owner.level,maxHp:Math.round(owner.maxHp*.065),hp:Math.round(owner.maxHp*.065)});
        mobs.push(pillar);
        break;
      }
    }
  }
  // Keep the seeded placements in other regions stable. Thin only the completed Woods packs.
  const woodsPacks = new Map<MobKind, MobState[]>();
  for (const mob of mobs) {
    if (mob.isBoss || mob.ownerId || getZoneInfoAt(mob.spawnX, mob.spawnZ).id !== 'whispering-woods') continue;
    const pack = woodsPacks.get(mob.kind) ?? [];
    pack.push(mob);
    woodsPacks.set(mob.kind, pack);
  }
  const remove = new Set<MobState>();
  const cultists = woodsPacks.get('hollow_goblin') ?? [];
  const cultistSizes = new Set<MonsterSize>();
  for (const mob of cultists) {
    if (cultistSizes.has(mob.size)) remove.add(mob);
    else cultistSizes.add(mob.size);
  }
  // The final Hollowvale quest needs five cultists. Keep a common variant alongside the four sizes.
  const extraCultist = cultists.find((mob) => remove.has(mob) && (mob.size === 'Small' || mob.size === 'Medium'));
  if (extraCultist) remove.delete(extraCultist);
  const cultistBudget = cultistSizes.size + Number(Boolean(extraCultist));
  woodsPacks.delete('hollow_goblin');
  const ordinaryTotal = [...woodsPacks.values()].reduce((sum, pack) => sum + pack.length, 0);
  const budget = Math.round((ordinaryTotal + cultists.length) * 0.35) - cultistBudget;
  let seen = 0;
  let allocated = 0;
  for (const pack of woodsPacks.values()) {
    seen += pack.length;
    const nextTotal = Math.round(seen * budget / ordinaryTotal);
    const count = nextTotal - allocated;
    allocated = nextTotal;
    const retained = new Set<MobState>();
    for (let i = 0; i < count; i++) {
      retained.add(pack[Math.floor((i + 0.5) * pack.length / count)]);
    }
    for (const mob of pack) if (!retained.has(mob)) remove.add(mob);
  }
  for (const kind of ['cloud_zombie', 'cloud_slime'] as const) {
    const pack = aethermoorSpawns.filter((mob) => mob.kind === kind);
    const keep = Math.round(pack.length * 0.25);
    const retained = new Set(Array.from({ length: keep }, (_, i) => pack[Math.floor((i + (i % 4 + 0.5) / 4) * pack.length / keep)]));
    for (const mob of pack) if (!retained.has(mob)) remove.add(mob);
  }

  // Two additional hunting pockets flank the western Xenon trail near the reported position.
  const xenonReinforcements = [
    { kind: 'plasma_fiend', count: 2 }, { kind: 'space_reindeer', count: 2 }, { kind: 'clown_astronaut', count: 2 },
  ] as const;
  spawnPack({ minX: 164, maxX: 178, minZ: 422, maxZ: 433 }, xenonReinforcements, 1);
  spawnPack({ minX: 173, maxX: 187, minZ: 431, maxZ: 442 }, xenonReinforcements, 1);

  return mobs.filter((mob) => !remove.has(mob) && !inBrineglassTown(mob.spawnX, mob.spawnZ, 6) && !inSettlement(map, mob.spawnX, mob.spawnZ) &&
    !PLACE_FOOTPRINTS.some((r) => inRect(r, mob.spawnX, mob.spawnZ, mob.radius)));
}

function spawnLootForMob(mob: MobState, drops: WorldDrop[]): void {
  const spawnBurst = (kind: WorldDrop['kind'], amount: number, itemId?: string) => {
    const a = Math.random() * Math.PI * 2;
    const speed = 1.4 + Math.random() * 1.8;
    drops.push({
      id: `drop_${dropCounter++}`,
      kind,
      x: mob.x,
      y: mob.y + 0.55,
      z: mob.z,
      vx: Math.cos(a) * speed,
      vy: 4.5 + Math.random() * 2.0,
      vz: Math.sin(a) * speed,
      amount,
      itemId,
      age: 0,
      collected: false,
    });
  };

  // EXP Orbs (2-3 orbs for regular mobs, 6 orbs for the Boss!)
  const orbCount = mob.isBoss ? 6 : 2;
  const perOrb = Math.max(1, Math.round(mob.xpReward / orbCount));
  for (let i = 0; i < orbCount; i++) {
    spawnBurst('xp_orb', perOrb);
  }

  // Gold Coins
  const totalGold = mob.goldMin + Math.floor(Math.random() * (mob.goldMax - mob.goldMin + 1));
  const coinStacks = mob.isBoss ? 5 : 2;
  const perCoin = Math.max(1, Math.round(totalGold / coinStacks));
  for (let i = 0; i < coinStacks; i++) {
    spawnBurst('gold', perCoin);
  }

  // Mob-Exclusive Items & Gear Drops
  const table = MOB_LOOT_TABLES[mob.kind] ?? [];
  for (const rule of table) {
    if (Math.random() <= rule.chance) {
      spawnBurst('item', 1, rule.itemId);
    }
  }
}

export function damageMob(
  mob: MobState,
  damage: number,
  hitDirX: number,
  hitDirZ: number,
  isFlaming: boolean,
  isCrit: boolean,
  drops: WorldDrop[],
  events: SimEvent[],
  /** False for damage that should not stagger or knock the mob back (poison ticks, pushes handled by the caller). */
  flinch = true,
): boolean {
  if (!mob.alive) return false;
  if (mob.isBoss) {
    // Invulnerable during the phase roar; heavily reduced while a shell phase holds.
    damage = bossIncomingDamage(mob, damage);
    if (damage <= 0) return false;
  }

  mob.hp = Math.max(0, mob.hp - damage);
  mob.hitFlashTimer = 0.16;

  // Bosses and monsters mid-special/dash have poise; hits can also provoke unpredictable evasive dashes/hops!
  if (flinch && !mob.isBoss && !mob.ownerId && mob.state !== 'special' && mob.state !== 'dash') {
    mob.state = 'hurt';
    mob.stateTimer = 0.2;
    const knock = isFlaming ? 5.2 : 3.6;
    mob.vx = hitDirX * knock;
    mob.vz = hitDirZ * knock;
    mob.vy = isFlaming ? 3.5 : 2.6;
    mob.grounded = false;
  }
  if (Math.random() < 0.38) {
    mob.evadeDir = mob.evadeDir === 1 ? -1 : 1;
    if(mob.kind !== 'hotdog_dog') mob.dashCooldown = Math.min(mob.dashCooldown, 0.35 + Math.random() * 0.45);
  }
  if (Math.random() < 0.3) {
    mob.jumpCooldown = Math.min(mob.jumpCooldown, 0.25 + Math.random() * 0.45);
  }

  const killed = mob.hp <= 0;
  if (killed) {
    mob.alive = false;
    // 50% slower respawn rate across the entire world (2× respawn time)!
    mob.respawnTimer = MOB_CONFIGS[mob.kind].respawnSeconds * 2 * (mob.isBoss ? 1 : monsterSizes[mob.size].wait/3);
    if (!mob.ownerId && !mob.summonerId) spawnLootForMob(mob, drops);
    if (mob.isBoss) {
      onBossDefeated(mob);
      events.push({ type: 'sfx', sound: 'level_up' });
      events.push({ type: 'toast', text: mob.name + ' defeated! Collect the spoils.', tone: 'epic' });
    }
  } else if (mob.isBoss) {
    advanceBossPhase(mob, events);
  }

  events.push({
    type: 'mob_hit',
    mobId: mob.id,
    kind: mob.kind,
    x: mob.x,
    y: mob.y + mob.height,
    z: mob.z,
    damage,
    hitDirX,
    hitDirZ,
    killed,
    isCrit,
    isFlaming,
  });

  return killed;
}

/** Archer venom: refreshes (never stacks) 5 s of poison and the 50% slow (not on bosses). Bosses mid-roar are immune. */
export function applyVenom(mob: MobState): boolean {
  if (!mob.alive || (mob.isBoss && (mob.phaseTimer ?? 0) > 0)) return false;
  mob.poisonTimer = VENOM_DURATION;
  mob.poisonTick = mob.poisonTick ?? 0;
  // Bosses are not slowed: venom could otherwise keep them at half speed and half attack rate indefinitely.
  if (!mob.isBoss) mob.slowTimer = Math.max(mob.slowTimer ?? 0, VENOM_DURATION);
  return true;
}

/** One venom tick: 3% max HP, or 0.5% for bosses so a cast can never take more than 2.5% of a boss. */
export function venomTickDamage(mob: Readonly<MobState>): number {
  // Bosses round down so five ticks can never exceed the 2.5% cap.
  if (mob.isBoss) return Math.max(1, Math.floor(mob.maxHp * VENOM_BOSS_HP_PER_SEC));
  return Math.max(1, Math.round(mob.maxHp * VENOM_HP_PER_SEC));
}

/** Clears venom, slow and pending knockback (respawn, death resets). */
function clearAfflictions(mob: MobState): void {
  mob.poisonTimer = 0;
  mob.poisonTick = 0;
  mob.slowTimer = 0;
  mob.shoveLeft = 0;
}

/** The same footing rules as regular mob movement: roam bounds, towns, settlements and solid terrain. */
export function canMobMoveTo(mob: Readonly<MobState>, map: GameMap, x: number, z: number): boolean {
  return (
    x >= mob.roamBounds.minX &&
    x <= mob.roamBounds.maxX &&
    z >= mob.roamBounds.minZ &&
    z <= mob.roamBounds.maxZ &&
    !inBrineglassTown(x, z) &&
    !inSettlement(map, x, z) &&
    (mob.kind === 'xenon_octopus' || !isPositionBlocked(map, x, z, mob.y, mob.radius, AUTO_STEP_HEIGHT))
  );
}

/** Starts a terrain-safe push of `distance` metres away along (dirX, dirZ). Bosses and fixed mobs hold their ground. */
export function shoveMob(mob: MobState, dirX: number, dirZ: number, distance: number): void {
  if (!mob.alive || mob.isBoss || mob.ownerId) return;
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-4) return;
  mob.shoveX = dirX / len;
  mob.shoveZ = dirZ / len;
  mob.shoveLeft = distance;
  // Same poise rule as damageMob: a mob mid-special or mid-dash is displaced but keeps its action.
  if (mob.state !== 'special' && mob.state !== 'dash') {
    mob.state = 'hurt';
    mob.stateTimer = 0.28;
  }
  mob.vx = 0;
  mob.vz = 0;
}

const SHOVE_SPEED = 13;

function rollMobDamage(mob: MobState, scale = 1): number {
  const base = mob.minDmg + Math.floor(Math.random() * (mob.maxDmg - mob.minDmg + 1));
  return Math.max(1, Math.round(base * scale));
}

function spawnMobProjectile(
  mob: MobState,
  projectiles: ProjectileState[],
  angle: number,
  style: ProjectileState['style'],
  speed: number,
  damage: number,
  radius: number,
  maxLife: number,
): void {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  projectiles.push({
    id: `mproj_${mobProjCounter++}`,
    fromPlayer: false,
    style,
    x: mob.x + dx * (mob.radius + 0.25),
    // Hovering casters (Hot Dog Dragons, the Xenon Octopus) fire at chest height of a grounded
    // hero, not from their airborne body, or every shot would sail over the player's hitbox.
    y: Math.min(mob.y + Math.min(1.2, mob.height * 0.65), mob.groundY + 1.25),
    z: mob.z + dz * (mob.radius + 0.25),
    vx: dx * speed,
    vz: dz * speed,
    damage,
    radius,
    splashRadius: 0,
    life: 0,
    maxLife,
    hitIds: new Set(),
  });
}

function spawnMobHazard(
  hazards: HazardTelegraph[],
  mob: MobState,
  x: number,
  z: number,
  radius: number,
  timer: number,
  damage: number,
  color: number,
  innerRadius = 0,
  clearance = 2.6,
): void {
  hazards.push({
    id: `haz_${hazardCounter++}`,
    x: clamp(x, mob.roamBounds.minX, mob.roamBounds.maxX),
    y: mob.groundY + 0.05,
    z: clamp(z, mob.roamBounds.minZ, mob.roamBounds.maxZ),
    radius,
    innerRadius,
    color,
    clearance,
    timer,
    maxTimer: timer,
    damage,
    detonated: false,
  });
}

function fireMobRangedSkill(
  mob: MobState,
  player: PlayerState,
  projectiles: ProjectileState[],
  events: SimEvent[],
): void {
  const cfg = MOB_CONFIGS[mob.kind];
  const r = cfg.ranged;
  // Unpredictable aim: randomly mix direct aim with predictive velocity lead or feint angle jitter!
  const lead = Math.random() < 0.5 ? 0.28 + Math.random() * 0.22 : 0;
  const aimX = player.x + player.vx * lead;
  const aimZ = player.z + player.vz * lead;
  const baseAngle = Math.atan2(aimZ - mob.z, aimX - mob.x) + (Math.random() - 0.5) * 0.12;
  mob.attackDirX = Math.cos(baseAngle);
  mob.attackDirZ = Math.sin(baseAngle);
  mob.facingLeft = mob.attackDirX < 0;

  const dmg = rollMobDamage(mob, r.dmgScale);
  const half = (r.count - 1) / 2;
  for (let i = 0; i < r.count; i++) {
    const offset = (i - half) * r.spread;
    spawnMobProjectile(mob, projectiles, baseAngle + offset, r.style, r.speed, dmg, r.radius, r.maxLife);
  }
  events.push({ type: 'sfx', sound: mob.isBoss ? 'magic' : 'arrow' });
}

function executeClassicMobSpecial(
  mob: MobState,
  player: PlayerState,
  projectiles: ProjectileState[],
  hazards: HazardTelegraph[],
  events: SimEvent[],
): void {
  const cfg = MOB_CONFIGS[mob.kind];
  const toX = player.x - mob.x;
  const toZ = player.z - mob.z;
  const baseAngle = Math.atan2(toZ, toX);
  const turn = mob.specialCount++;
  const dmg = rollMobDamage(mob, 1.35);

  mob.attackDirX = Math.cos(baseAngle);
  mob.attackDirZ = Math.sin(baseAngle);
  mob.facingLeft = mob.attackDirX < 0;
  mob.specialCooldown = mob.isBoss ? 3.8 + Math.random() * 1.6 : 4.4 + Math.random() * 2.6;
  mob.attackCooldown = 1.0 + Math.random() * 0.4;

  switch (mob.kind) {
    case 'crag_hopper': {
      // Big Hop Ground-Slam: launches high toward the player and slams down with a massive shockwave wave on impact!
      const hopDist = Math.min(7.2, Math.max(2.6, Math.hypot(toX, toZ)));
      const flightTime = 0.92;
      mob.vx = mob.attackDirX * (hopDist / flightTime);
      mob.vz = mob.attackDirZ * (hopDist / flightTime);
      mob.vy = 11.2;
      mob.grounded = false;
      mob.specialCount = 999; // armed for shockwave ground slam on landing!
      events.push({ type: 'sfx', sound: 'jump' });
      events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 0.15, z: mob.z, radius: 1.4, color: 0xffd166 });
      break;
    }
    case 'slime':
    case 'snow_slime':
    case 'cloud_slime': {
      // Straight-Line Slime Rush: no projectiles! Dashes straight toward the player at 4× normal speed!
      const rushSpeed = cfg.speed * 4.0;
      mob.vx = mob.attackDirX * rushSpeed;
      mob.vz = mob.attackDirZ * rushSpeed;
      mob.attackDidHit = false;
      events.push({
        type: 'dash_blink',
        fromX: mob.x,
        fromZ: mob.z,
        toX: mob.x + mob.attackDirX * 2.0,
        toZ: mob.z + mob.attackDirZ * 2.0,
        y: mob.y + 0.35,
        color: cfg.dashColor,
      });
      events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 0.25, z: mob.z, radius: 1.15, color: cfg.dashColor });
      break;
    }
    case 'goblin': {
      // Wild Ambush Flurry: 3-way shiv spread + sideways feint dash!
      for (const off of [-0.34, 0, 0.34]) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, 'bone_javelin', 9.2, rollMobDamage(mob, 0.95), 0.25, 1.4);
      }
      const perp = baseAngle + mob.evadeDir * (Math.PI * 0.45);
      mob.vx = Math.cos(perp) * 7.8;
      mob.vz = Math.sin(perp) * 7.8;
      events.push({ type: 'dash_blink', fromX: mob.x, fromZ: mob.z, toX: mob.x + Math.cos(perp) * 1.4, toZ: mob.z + Math.sin(perp) * 1.4, y: mob.y + 0.4, color: cfg.dashColor });
      break;
    }
    case 'tea_hare':
    case 'mushroom': {
      // Twin Spore Ring Nova (one on player, one pulsing around self!)
      spawnMobHazard(hazards, mob, player.x, player.z, 1.75, 0.95, dmg, 0xc77dff);
      spawnMobHazard(hazards, mob, mob.x, mob.z, 2.2, 0.85, dmg, 0x9d4edd, 0.6);
      events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 0.4, z: mob.z, radius: 1.8, color: 0xc77dff });
      break;
    }
    case 'bat': {
      // Divebomb Shriek: rapid cross-dash + sonic shock ring!
      mob.vx = mob.attackDirX * 9.8;
      mob.vz = mob.attackDirZ * 9.8;
      mob.vy = 4.2;
      mob.grounded = false;
      spawnMobHazard(hazards, mob, player.x + player.vx * 0.25, player.z + player.vz * 0.25, 1.75, 0.8, dmg, 0x9d4edd);
      for (const off of [-0.25, 0.25]) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, 'shadow_fang', 9.6, rollMobDamage(mob, 0.9), 0.26, 1.4);
      }
      break;
    }
    case 'snow_goblin': {
      // Blizzard Snare: twin frost rings bracketing the player!
      const leadX = player.x + player.vx * 0.35;
      const leadZ = player.z + player.vz * 0.35;
      spawnMobHazard(hazards, mob, player.x, player.z, 1.55, 0.85, dmg, 0x90e0ef);
      spawnMobHazard(hazards, mob, leadX + mob.evadeDir * 1.4, leadZ - mob.evadeDir * 1.1, 1.55, 1.05, dmg, 0x72efdd);
      break;
    }
    case 'bamboo_marten':
    case 'frost_wolf': {
      // Alpha Frost Pounce: high leaping lunge + freezing landing ring!
      mob.vx = mob.attackDirX * 10.5;
      mob.vz = mob.attackDirZ * 10.5;
      mob.vy = 7.6;
      mob.grounded = false;
      spawnMobHazard(hazards, mob, player.x + player.vx * 0.2, player.z + player.vz * 0.2, 1.9, 0.78, dmg, 0xade8f4);
      events.push({ type: 'dash_blink', fromX: mob.x, fromZ: mob.z, toX: mob.x + mob.attackDirX * 1.6, toZ: mob.z + mob.attackDirZ * 1.6, y: mob.y + 0.5, color: 0xade8f4 });
      break;
    }
    case 'skeleton': {
      // Bone Barrage & Crimson Cleave!
      for (const off of [-0.36, 0, 0.36]) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, 'bone_javelin', 9.8, rollMobDamage(mob, 0.95), 0.28, 1.55);
      }
      spawnMobHazard(hazards, mob, player.x, player.z, 1.85, 0.9, dmg, 0xff595e);
      break;
    }
    case 'cinder_gecko':
    case 'magma_golem': {
      // Magma Quake: molten eruption + 4-way magma burst!
      mob.vy = 6.2;
      mob.grounded = false;
      spawnMobHazard(hazards, mob, player.x, player.z, 2.2, 1.0, dmg, 0xff5400);
      spawnMobHazard(hazards, mob, mob.x, mob.z, 2.6, 0.95, dmg, 0xff7b00, 0.9);
      for (let k = 0; k < 4; k++) {
        spawnMobProjectile(mob, projectiles, baseAngle + k * (Math.PI / 2) + 0.35, 'magma_bolt', 7.4, rollMobDamage(mob, 0.9), 0.36, 1.65);
      }
      break;
    }
    case 'reed_heron':
    case 'cloud_zombie': {
      // Haunted Gale Rift: twin storm rifts along player trajectory + gale bolts!
      spawnMobHazard(hazards, mob, player.x, player.z, 1.75, 0.85, dmg, 0x74c0fc);
      spawnMobHazard(hazards, mob, player.x + player.vx * 0.45, player.z + player.vz * 0.45, 1.75, 1.12, dmg, 0x4dabf7);
      spawnMobProjectile(mob, projectiles, baseAngle, 'cloud_bolt', 8.8, rollMobDamage(mob, 1.0), 0.32, 1.7);
      break;
    }
    case 'bell_crane': {
      // Skyburst Ring: high sky bounce + 5-way electric orb burst!
      mob.vy = 8.6;
      mob.grounded = false;
      for (let k = 0; k < 5; k++) {
        spawnMobProjectile(mob, projectiles, baseAngle + (k * Math.PI * 2) / 5 + turn * 0.3, 'storm_orb', 7.8, rollMobDamage(mob, 0.9), 0.3, 1.6);
      }
      break;
    }
    case 'ignis_rex':
    case 'cloud_colossus': {
      // Boss Special: alternating Meteor Rings + 5-way Fan + Shockwave Pounce!
      const isCloudBoss = mob.kind === 'cloud_colossus';
      const color = isCloudBoss ? 0xa594ff : 0xff4500;
      const ringCount = mob.hp <= mob.maxHp * 0.5 ? 3 : 2;
      for (let k = 0; k < ringCount; k++) {
        const ox = k === 0 ? 0 : (Math.random() - 0.5) * 4.4;
        const oz = k === 0 ? 0 : (Math.random() - 0.5) * 4.4;
        spawnMobHazard(hazards, mob, player.x + ox, player.z + oz, 1.9, 1.05 + k * 0.14, dmg, color);
      }
      const fan = mob.hp <= mob.maxHp * 0.5 ? [-0.52, -0.26, 0, 0.26, 0.52] : [-0.36, 0, 0.36];
      for (const off of fan) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, isCloudBoss ? 'storm_orb' : 'boss_fire', isCloudBoss ? 8.4 : 7.8, rollMobDamage(mob, 0.95), 0.48, 1.75);
      }
      break;
    }
    case 'plasma_fiend': {
      // Plasma Arc Nova: crackling neon ring + 5-way unstable plasma burst!
      spawnMobHazard(hazards, mob, player.x, player.z, 2.15, 0.88, dmg, 0xff3df2);
      spawnMobHazard(hazards, mob, mob.x, mob.z, 2.4, 0.82, dmg, 0x3ef7ff, 0.7);
      for (let k = 0; k < 5; k++) {
        spawnMobProjectile(mob, projectiles, baseAngle + (k * Math.PI * 2) / 5 + turn * 0.4, 'plasma_orb', 9.2, rollMobDamage(mob, 0.9), 0.34, 1.8);
      }
      break;
    }
    case 'space_reindeer': {
      // Meteor Antler Stampede: blazing hyper-leap + twin cosmic impact rings + starlight antlers!
      mob.vx = mob.attackDirX * 11.4;
      mob.vz = mob.attackDirZ * 11.4;
      mob.vy = 8.4;
      mob.grounded = false;
      spawnMobHazard(hazards, mob, player.x, player.z, 2.0, 0.8, dmg, 0x3ef7ff);
      spawnMobHazard(hazards, mob, player.x + player.vx * 0.35, player.z + player.vz * 0.35, 1.85, 1.0, dmg, 0xa594ff);
      for (const off of [-0.28, 0, 0.28]) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, 'star_antler', 10.6, rollMobDamage(mob, 0.95), 0.32, 1.75);
      }
      break;
    }
    case 'clown_astronaut': {
      // Cosmic Circus Ring Trap: 3 erratic trick rings + 6-way rainbow confetti plasma burst!
      for (let k = 0; k < 3; k++) {
        const a = baseAngle + k * 2.1 + turn * 0.5;
        spawnMobHazard(hazards, mob, player.x + Math.cos(a) * 1.9, player.z + Math.sin(a) * 1.9, 1.75, 0.86 + k * 0.14, dmg, k % 2 === 0 ? 0xff4d6d : 0xffe066);
      }
      for (let k = 0; k < 6; k++) {
        spawnMobProjectile(mob, projectiles, baseAngle + (k * Math.PI) / 3 + turn * 0.35, 'confetti_blast', 8.6, rollMobDamage(mob, 0.85), 0.34, 1.85);
      }
      mob.vy = 7.4;
      mob.grounded = false;
      break;
    }
    case 'hollow_goblin': {
      // Cursed Cult Hex: shadow dart spread + dark violet circle!
      for (const off of [-0.32, 0, 0.32]) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, 'shadow_fang', 9.0, rollMobDamage(mob, 0.92), 0.26, 1.5);
      }
      spawnMobHazard(hazards, mob, player.x, player.z, 1.75, 0.9, dmg, 0x9d4edd);
      break;
    }
    case 'xenon_octopus': {
      // XENON OCTOPUS OVERLORD — Wide rotating arsenal of cosmic attacks!
      const mode = turn % 4;
      if (mode === 0) {
        // 8-Way Spinning Tentacle Plasma Nova + Inner/Outer Void Rings
        for (let k = 0; k < 8; k++) {
          spawnMobProjectile(mob, projectiles, baseAngle + (k * Math.PI * 2) / 8 + turn * 0.28, 'plasma_orb', 9.8, rollMobDamage(mob, 0.92), 0.4, 2.2);
        }
        spawnMobHazard(hazards, mob, player.x, player.z, 2.8, 0.92, dmg, 0xff3df2);
        spawnMobHazard(hazards, mob, player.x, player.z, 5.2, 1.25, dmg, 0x3ef7ff, 2.7);
      } else if (mode === 1) {
        // High-Speed Aerial Swoop Dash + Trailing Plasma Bombs
        const swoopAngle = baseAngle + mob.evadeDir * 0.38;
        mob.vx = Math.cos(swoopAngle) * 14.5;
        mob.vz = Math.sin(swoopAngle) * 14.5;
        for (let k = 0; k < 4; k++) {
          const ox = (Math.random() - 0.5) * 6.5;
          const oz = (Math.random() - 0.5) * 6.5;
          spawnMobHazard(hazards, mob, player.x + ox, player.z + oz, 2.3, 0.78 + k * 0.16, dmg, k % 2 === 0 ? 0xff3df2 : 0x3ef7ff);
        }
        events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 0.6, z: mob.z, radius: 3.4, color: 0xff3df2 });
      } else if (mode === 2) {
        // Sweeping 5-Shot Starlight Barrage + Predictive Snare Ring
        for (const off of [-0.44, -0.22, 0, 0.22, 0.44]) {
          spawnMobProjectile(mob, projectiles, baseAngle + off, 'star_antler', 11.4, rollMobDamage(mob, 0.95), 0.36, 2.0);
        }
        spawnMobHazard(hazards, mob, player.x + player.vx * 0.4, player.z + player.vz * 0.4, 2.7, 0.85, dmg, 0xa594ff);
      } else {
        // Teleport Blink Across Arena + Twin Starburst Waves!
        const blinkA = Math.random() * Math.PI * 2;
        const nx = clamp(player.x + Math.cos(blinkA) * 8.5, mob.roamBounds.minX + 2, mob.roamBounds.maxX - 2);
        const nz = clamp(player.z + Math.sin(blinkA) * 8.5, mob.roamBounds.minZ + 2, mob.roamBounds.maxZ - 2);
        events.push({ type: 'dash_blink', fromX: mob.x, fromZ: mob.z, toX: nx, toZ: nz, y: mob.y + 1.0, color: 0x3ef7ff });
        mob.x = nx;
        mob.z = nz;
        for (let k = 0; k < 10; k++) {
          spawnMobProjectile(mob, projectiles, (k * Math.PI * 2) / 10, 'confetti_blast', 9.2, rollMobDamage(mob, 0.88), 0.36, 2.0);
        }
      }
      break;
    }
    case 'hotdog_dog': {
      // Relish Frenzy: a mustard puddle under the player, then an instant zig-zag rush.
      spawnMobHazard(hazards, mob, player.x, player.z, 1.6, 0.8, dmg, 0xffd23f);
      triggerUnpredictableDash(mob, toX, toZ, Math.hypot(toX, toZ), events);
      break;
    }
    case 'hotdog_knight': {
      // Lance Charge: a telegraphed line along the lance, a lunge, then a thrown lance.
      for (let k = 0; k < 6; k++) {
        const d = 1.3 + k * 1.3;
        spawnMobHazard(hazards, mob, mob.x + mob.attackDirX * d, mob.z + mob.attackDirZ * d, 0.85, 0.55 + k * 0.05, dmg, 0xe63946);
      }
      const lunge = Math.min(3.2, Math.max(0, Math.hypot(toX, toZ) - 1.6));
      events.push({ type: 'dash_blink', fromX: mob.x, fromZ: mob.z, toX: mob.x + mob.attackDirX * lunge, toZ: mob.z + mob.attackDirZ * lunge, y: mob.y + 0.8, color: 0xffd23f });
      mob.vx = mob.attackDirX * lunge * 2.6;
      mob.vz = mob.attackDirZ * lunge * 2.6;
      spawnMobProjectile(mob, projectiles, baseAngle, 'bone_javelin', 14, rollMobDamage(mob, 1.2), 0.4, 1.4);
      break;
    }
    case 'hotdog_dragon': {
      // Condiment Inferno: a fan of mustard and ketchup fire plus burning pools along the breath.
      const count = 3 + Math.floor(Math.random() * 3);
      for (let k = 0; k < count; k++) {
        spawnMobProjectile(mob, projectiles, baseAngle + (k - (count - 1) / 2) * 0.13, 'boss_fire', 10.5, rollMobDamage(mob, 0.9), 0.38, 1.6);
      }
      for (let k = 1; k <= 3; k++) {
        spawnMobHazard(hazards, mob, mob.x + mob.attackDirX * k * 2.2, mob.z + mob.attackDirZ * k * 2.2, 1.5, 0.7 + k * 0.12, dmg, k % 2 ? 0xffd23f : 0xe63946);
      }
      events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 1.0, z: mob.z, radius: 2.2, color: 0xff6b1a });
      break;
    }
    case 'frank_king': {
      const mode = turn % 3;
      if (mode === 0) {
        // Mustard Rain around the player.
        for (let k = 0; k < 6; k++) {
          spawnMobHazard(hazards, mob, player.x + (Math.random() - 0.5) * 7, player.z + (Math.random() - 0.5) * 7, 2.2, 0.75 + k * 0.12, dmg, 0xffd23f);
        }
      } else if (mode === 1) {
        // Ketchup Tide: a ring of sauce bolts and a splash under the King.
        for (let k = 0; k < 14; k++) {
          spawnMobProjectile(mob, projectiles, (k * Math.PI * 2) / 14, 'magma_bolt', 9.4, rollMobDamage(mob, 0.85), 0.4, 2.0);
        }
        spawnMobHazard(hazards, mob, mob.x, mob.z, 3.4, 0.9, dmg, 0xe63946);
      } else {
        // Royal Lance Decree: three telegraphed lance lines fanning toward the player.
        for (const off of [-0.5, 0, 0.5]) {
          for (let k = 1; k <= 6; k++) {
            spawnMobHazard(hazards, mob, mob.x + Math.cos(baseAngle + off) * k * 1.6, mob.z + Math.sin(baseAngle + off) * k * 1.6, 1.0, 0.6 + k * 0.06, dmg, 0xffe066);
          }
        }
      }
      events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 1.2, z: mob.z, radius: 3.6, color: 0xffd23f });
      break;
    }
    default: {
      // Silk Road & fallback specials: themed telegraph ring + 3-way burst!
      spawnMobHazard(hazards, mob, player.x, player.z, 1.9, 0.9, dmg, cfg.dashColor);
      for (const off of [-0.32, 0, 0.32]) {
        spawnMobProjectile(mob, projectiles, baseAngle + off, cfg.ranged.style, cfg.ranged.speed * 1.05, rollMobDamage(mob, 0.95), cfg.ranged.radius, cfg.ranged.maxLife);
      }
      break;
    }
  }
  events.push({ type: 'sfx', sound: mob.isBoss ? 'boss_roar' : 'magic' });
}

function triggerUnpredictableDash(
  mob: MobState,
  toPlayerX: number,
  toPlayerZ: number,
  distToPlayer: number,
  events: SimEvent[],
): void {
  const cfg = MOB_CONFIGS[mob.kind];
  const baseAngle = Math.atan2(toPlayerZ, toPlayerX);

  // Hot Dog Dogs rush the player in a fast zig-zag, cutting across the line of approach every 0.15s.
  if (mob.kind === 'hotdog_dog') {
    if (mob.dashCooldown > 0) return;
    mob.evadeDir = mob.evadeDir === 1 ? -1 : 1;
    const zigAngle = baseAngle + mob.evadeDir * HOTDOG_ZIG_ANGLE;
    mob.attackDirX = Math.cos(baseAngle);
    mob.attackDirZ = Math.sin(baseAngle);
    mob.vx = Math.cos(zigAngle) * HOTDOG_DASH_SPEED;
    mob.vz = Math.sin(zigAngle) * HOTDOG_DASH_SPEED;
    mob.facingLeft = mob.vx < -0.05;
    mob.attackDidHit = false;
    mob.state = 'dash';
    mob.stateTimer = HOTDOG_DASH_TIME;
    mob.dashCooldown = 3;
    events.push({ type: 'dash_blink', fromX: mob.x, fromZ: mob.z, toX: mob.x + mob.attackDirX * 1.6, toZ: mob.z + mob.attackDirZ * 1.6, y: mob.y + 0.35, color: cfg.dashColor });
    return;
  }

  // Slimes never shoot projectiles: they dash in a crisp straight line directly toward the player at 4× speed!
  if (isSlimeKind(mob.kind)) {
    const dashSpeed = cfg.speed * 4.0;
    mob.attackDirX = Math.cos(baseAngle);
    mob.attackDirZ = Math.sin(baseAngle);
    mob.vx = mob.attackDirX * dashSpeed;
    mob.vz = mob.attackDirZ * dashSpeed;
    mob.facingLeft = mob.vx < -0.05;
    mob.attackDidHit = false;
    mob.state = 'dash';
    mob.stateTimer = 0.44;
    mob.dashCooldown = 1.9 + Math.random() * 1.3;
    events.push({
      type: 'dash_blink',
      fromX: mob.x,
      fromZ: mob.z,
      toX: mob.x + mob.attackDirX * 1.8,
      toZ: mob.z + mob.attackDirZ * 1.8,
      y: mob.y + 0.35,
      color: cfg.dashColor,
    });
    return;
  }

  if (Math.random() < 0.45) mob.evadeDir = mob.evadeDir === 1 ? -1 : 1;

  // Hard-to-predict dash roll: flanking zig-zag, bait backstep, or diagonal ambush rush!
  const roll = Math.random();
  let dashAngle: number;
  let speedMult: number;
  if (distToPlayer < 2.4 && roll < 0.42) {
    // Sudden bait backstep away from melee, often setting up a ranged shot!
    dashAngle = baseAngle + Math.PI + (Math.random() - 0.5) * 0.7;
    speedMult = 2.85;
    mob.rangedCooldown = Math.min(mob.rangedCooldown, 0.45);
  } else if (roll < 0.76) {
    // Sharp flanking zig-zag sidestep (±55°–95° off axis!)
    dashAngle = baseAngle + mob.evadeDir * (0.95 + Math.random() * 0.7);
    speedMult = 3.05;
  } else {
    // Sudden diagonal ambush rush past player's flank!
    dashAngle = baseAngle + mob.evadeDir * (0.28 + Math.random() * 0.32);
    speedMult = 3.25;
  }

  const dashSpeed = Math.min(11.5, Math.max(6.8, cfg.speed * speedMult));
  mob.vx = Math.cos(dashAngle) * dashSpeed;
  mob.vz = Math.sin(dashAngle) * dashSpeed;
  mob.facingLeft = mob.vx < -0.05;
  mob.state = 'dash';
  mob.stateTimer = 0.22 + Math.random() * 0.14;
  mob.dashCooldown = mob.isBoss ? 2.4 + Math.random() * 1.8 : 1.9 + Math.random() * 2.3;

  // Occasionally pair the dash with a sudden low hop to break aim tracking!
  if (mob.grounded && Math.random() < 0.35) {
    mob.vy = 4.6 + Math.random() * 2.2;
    mob.grounded = false;
  }

  events.push({
    type: 'dash_blink',
    fromX: mob.x,
    fromZ: mob.z,
    toX: mob.x + Math.cos(dashAngle) * 1.4,
    toZ: mob.z + Math.sin(dashAngle) * 1.4,
    y: mob.y + 0.4,
    color: cfg.dashColor,
  });
}

function triggerUnpredictableJump(
  mob: MobState,
  toPlayerX: number,
  toPlayerZ: number,
  distToPlayer: number,
): void {
  const cfg = MOB_CONFIGS[mob.kind];
  const baseAngle = Math.atan2(toPlayerZ, toPlayerX);
  if (Math.random() < 0.5) mob.evadeDir = mob.evadeDir === 1 ? -1 : 1;

  // Mix between lateral cross-over leap, evasive back-hop, and sudden high pounce!
  const roll = Math.random();
  let jumpAngle: number;
  if (roll < 0.48) {
    jumpAngle = baseAngle + mob.evadeDir * (0.65 + Math.random() * 0.85);
  } else if (distToPlayer < 2.8 && roll < 0.72) {
    jumpAngle = baseAngle + Math.PI + (Math.random() - 0.5) * 0.9;
  } else {
    jumpAngle = baseAngle + (Math.random() - 0.5) * 0.45;
  }

  const horizSpeed = cfg.speed * (1.25 + Math.random() * 0.75);
  mob.vx = Math.cos(jumpAngle) * horizSpeed;
  mob.vz = Math.sin(jumpAngle) * horizSpeed;
  mob.vy = 5.6 + Math.random() * 2.7; // Varied arc height so landings are hard to predict!
  mob.grounded = false;
  mob.facingLeft = mob.vx < -0.05;
  mob.jumpCooldown = mob.isBoss ? 2.6 + Math.random() * 2.0 : 1.7 + Math.random() * 2.2;
}

function pickRoamTarget(mob: MobState, radius: number): { x: number; z: number } {
  const angle = Math.random() * Math.PI * 2;
  const dist = 1.6 + Math.random() * radius;
  return {
    x: clamp(mob.x + Math.cos(angle) * dist, mob.roamBounds.minX, mob.roamBounds.maxX),
    z: clamp(mob.z + Math.sin(angle) * dist, mob.roamBounds.minZ, mob.roamBounds.maxZ),
  };
}

function mobHitDebuff(kind: MobKind): 'chill' | 'poison' | 'burn' | 'shock' | undefined {
  if (kind === 'snow_slime' || kind === 'snow_goblin' || kind === 'frost_wolf' || kind === 'brine_seer' || kind === 'pearl_regent' || kind === 'rimebound_yaroslav') return 'chill';
  if (kind === 'mushroom' || kind === 'bat' || kind === 'cloud_zombie' || kind === 'cloud_slime' || kind === 'hollow_goblin') return 'poison';
  if (kind === 'magma_golem' || kind === 'ignis_rex' || kind === 'cinder_gecko' || kind === 'kilnmaster' || kind === 'hotdog_dragon' || kind === 'frank_king') return 'burn';
  if (kind === 'plasma_fiend' || kind === 'space_reindeer' || kind === 'clown_astronaut' || kind === 'last_astronomer' || kind === 'xenon_octopus') return 'shock';
  return undefined;
}

export function stepMobs(
  mobs: MobState[],
  player: PlayerState,
  map: GameMap,
  projectiles: ProjectileState[],
  hazards: HazardTelegraph[],
  dt: number,
  events: SimEvent[],
): void {
  for (const mob of mobs) {
    if (mob.ownerId) {
      const owner=mobs.find(candidate=>candidate.id===mob.ownerId);
      if(!owner?.alive)mob.alive=false;
      mob.hitFlashTimer=Math.max(0,mob.hitFlashTimer-dt);
      continue;
    }
    // Summoned boss adds never respawn on their own; the boss re-summons them.
    if (mob.summonerId && !mob.alive) continue;
    const cfg = MOB_CONFIGS[mob.kind];
    if (!mob.alive) {
      mob.respawnTimer -= dt;
      if (mob.respawnTimer <= 0) {
        const groundY = Math.max(0, sampleSupportHeight(map, mob.spawnX, mob.spawnZ, mob.radius, 10.5));
        mob.alive = true;
        mob.hp = mob.maxHp;
        clearAfflictions(mob);
        mob.x = mob.spawnX;
        mob.y = groundY;
        mob.z = mob.spawnZ;
        mob.vx = 0;
        mob.vy = 0;
        mob.vz = 0;
        mob.grounded = true;
        mob.groundY = groundY;
        mob.state = 'idle';
        mob.stateTimer = 0.6;
        mob.attackCooldown = 0.9 + Math.random() * 0.4;
        mob.rangedCooldown = 1.6 + Math.random() * 1.8;
        mob.specialCooldown = 3.5 + Math.random() * 2.0;
        mob.dashCooldown = 1.8 + Math.random() * 1.8;
        mob.jumpCooldown = 1.5 + Math.random() * 1.8;
        mob.evadeDir = Math.random() < 0.5 ? 1 : -1;
        mob.specialCount = 0;
        mob.hitFlashTimer = 0;
        if (mob.isBoss) resetBossPhases(mob);
        if(mob.healingTimer!==undefined){
          mob.healingTimer=2.4;
          for(const pillar of mobs.filter(p=>p.ownerId===mob.id)){pillar.alive=true;pillar.hp=pillar.maxHp;}
        }
      }
      continue;
    }

    // Fast distance-based simulation sleep for far-away mobs across the 360×210 world!
    const toPlayerX = player.x - mob.x;
    const toPlayerZ = player.z - mob.z;
    if (Math.abs(toPlayerX) > 42 || Math.abs(toPlayerZ) > 42) {
      continue;
    }

    mob.animTime += dt;
    mob.hitFlashTimer = Math.max(0, mob.hitFlashTimer - dt);
    mob.freezeTimer = Math.max(0, (mob.freezeTimer ?? 0) - dt);
    if (mob.slowTimer) mob.slowTimer = Math.max(0, mob.slowTimer - dt);
    const freezeFactor = (mob.freezeTimer ?? 0) > 0 ? 0.25 : (mob.slowTimer ?? 0) > 0 ? VENOM_SLOW_FACTOR : 1.0;
    const actDt = dt * freezeFactor;
    // Boss phases speed up cooldowns (rate 1 for regular monsters and the opening phase).
    const cdDt = mob.isBoss ? actDt * bossCooldownRate(mob) : actDt;
    mob.attackCooldown = Math.max(0, mob.attackCooldown - cdDt);
    mob.rangedCooldown = Math.max(0, mob.rangedCooldown - cdDt);
    mob.specialCooldown = Math.max(0, mob.specialCooldown - cdDt);
    mob.dashCooldown = Math.max(0, mob.dashCooldown - cdDt);
    mob.jumpCooldown = Math.max(0, mob.jumpCooldown - cdDt);
    mob.stateTimer -= actDt;

    const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);
    // XENON OCTOPUS OVERLORD: Crazy flight swoops + 50-Second Unavoidable Full-Screen 75% Max HP Cataclysm!
    if (mob.kind === 'xenon_octopus' && distToPlayer < 25 && !player.dead) {
      mob.flightPhase = (mob.flightPhase ?? 0) + dt * 2.1;
      mob.cosmicBeamTimer = (mob.cosmicBeamTimer ?? 50.0) - dt;
      if (mob.cosmicBeamTimer <= 4.0 && !mob.cosmicWarned) {
        mob.cosmicWarned = true;
        events.push({ type: 'sfx', sound: 'boss_roar' });
        events.push({ type: 'boss_fullscreen_warn', bossName: mob.name, seconds: 4 });
        events.push({
          type: 'toast',
          text: '🐙 XENON OCTOPUS OVERLORD CHARGES COSMIC CATACLYSM! (4s — 75% MAX HP UNAVOIDABLE!)',
          tone: 'warn',
        });
      }
      if (mob.cosmicBeamTimer <= 0) {
        mob.cosmicBeamTimer = 50.0;
        mob.cosmicWarned = false;
        const cataclysmDmg = Math.max(1, Math.round(player.maxHp * 0.75));
        events.push({ type: 'sfx', sound: 'lightning' });
        events.push({ type: 'boss_fullscreen_blast', bossName: mob.name, damage: cataclysmDmg });
        events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.6, z: player.z, radius: 9.0, color: 0xff3df2 });
        events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 1.2, z: mob.z, radius: 10.0, color: 0x3ef7ff });
        applyHazardDamage(player, cataclysmDmg, 'Obliterated by Xenon Octopus Cosmic Cataclysm (-75% Max HP)', events);
        events.push({ type: 'toast', text: `🐙 COSMIC CATACLYSM! Unavoidable -${cataclysmDmg} HP (75% Max HP)!`, tone: 'warn' });
      }
      // Figure-8 crazy aerial weave steering around the arena while aggroed!
      if (mob.state !== 'hurt') {
        const fp = mob.flightPhase;
        const orbitX = player.x + Math.sin(fp * 1.15) * 9.5 + Math.cos(fp * 2.3) * 3.8;
        const orbitZ = player.z + Math.sin(fp * 2.3) * 7.2;
        const dxO = orbitX - mob.x;
        const dzO = orbitZ - mob.z;
        const dO = Math.hypot(dxO, dzO) || 1;
        const tvx = (dxO / dO) * cfg.speed * 1.65;
        const tvz = (dzO / dO) * cfg.speed * 1.65;
        const blend = Math.min(1, 5.5 * dt);
        mob.vx += (tvx - mob.vx) * blend;
        mob.vz += (tvz - mob.vz) * blend;
        mob.facingLeft = mob.vx < -0.1;
      }
    }
    if(mob.healingTimer!==undefined && distToPlayer<18 && Math.abs(player.y-mob.y)<3 && mob.hp<mob.maxHp) {
      mob.healingTimer -= dt;
      if(mob.healingTimer<=0) {
        mob.healingTimer=2.4;
        for(const pillar of mobs) {
          if(!pillar.alive||pillar.ownerId!==mob.id)continue;
          mob.hp=Math.min(mob.maxHp,mob.hp+Math.ceil(mob.maxHp*.016));
          events.push({type:'chain_arc',x1:pillar.x,y1:pillar.y+2,z1:pillar.z,x2:mob.x,y2:mob.y+1.3,z2:mob.z,color:0x7ff0b7});
        }
      }
    }
    const dyToPlayer = Math.abs(player.y - mob.y);
    const frontier = isFrontierMob(mob.kind);
    const aggroR = mob.isBoss ? 12.5 : frontier ? 8.4 : mob.kind === 'hotdog_dog' ? 11 : mob.kind === 'hotdog_dragon' || mob.kind === 'hotdog_knight' ? 9.5 : AGGRO_RANGE;
    const playerInZone =
      player.x >= mob.roamBounds.minX - 0.8 &&
      player.x <= mob.roamBounds.maxX + 0.8 &&
      player.z >= mob.roamBounds.minZ - 0.8 &&
      player.z <= mob.roamBounds.maxZ + 0.8;
    const canAggro = playerInZone && distToPlayer <= aggroR && dyToPlayer < 2.2 &&
      !inBrineglassTown(player.x, player.z) && !inSettlement(map, player.x, player.z);

    // Elite Knights strike from lance length.
    const triggerRange = mob.isBoss ? 2.1 : mob.kind === 'hotdog_knight' ? 2.5 : 1.25;
    const hitRange = mob.isBoss ? 2.0 : mob.kind === 'hotdog_knight' ? 2.4 : 1.15;
    // Phase roar / channelled mechanics keep the boss in place and pause its regular kit.
    // Phase engagement measures height from the boss's ground (the Xenon Octopus hovers) and
    // reaches as far as the HUD's boss bar, so hovering or kiting never cancels a mechanic.
    const bossBusy = mob.isBoss && stepBossPhase(mob, player, map, mobs, hazards, projectiles, dt,
      playerInZone && distToPlayer <= 18 && Math.abs(player.y - mob.groundY) < 3.2 &&
        !inBrineglassTown(player.x, player.z) && !inSettlement(map, player.x, player.z),
      events);

    if (bossBusy) {
      mob.vx = 0;
      mob.vz = 0;
    } else if (mob.state === 'hurt') {
      const drag = Math.exp(-9 * dt);
      mob.vx *= drag;
      mob.vz *= drag;
      if (mob.stateTimer <= 0 && mob.grounded) {
        mob.state = 'idle';
        mob.stateTimer = 0.2;
        mob.vx = 0;
        mob.vz = 0;
      }
    } else if (mob.state === 'dash' && mob.kind === 'hotdog_dog') {
      // Zig-zag: flip sides every HOTDOG_ZIG_STEP seconds, re-aiming at the player each time.
      const side: 1 | -1 = Math.floor(mob.stateTimer / HOTDOG_ZIG_STEP) % 2 === 0 ? 1 : -1;
      if (side !== mob.evadeDir && distToPlayer > 0.01) {
        mob.evadeDir = side;
        const zigAngle = Math.atan2(toPlayerZ, toPlayerX) + side * HOTDOG_ZIG_ANGLE;
        mob.vx = Math.cos(zigAngle) * HOTDOG_DASH_SPEED;
        mob.vz = Math.sin(zigAngle) * HOTDOG_DASH_SPEED;
        mob.facingLeft = mob.vx < -0.05;
      }
      if (!mob.attackDidHit && distToPlayer <= hitRange + 0.2 && dyToPlayer < 1.35) {
        mob.attackDidHit = true;
        damagePlayer(player, map, rollMobDamage(mob, 1.0), mob.attackDirX, mob.attackDirZ, events);
        mob.stateTimer = Math.min(mob.stateTimer, 0.1);
      }
      if (mob.stateTimer <= 0) {
        mob.vx *= 0.25;
        mob.vz *= 0.25;
        mob.state = 'idle';
        mob.dashCooldown = 3;
        mob.stateTimer = 0.16 + Math.random() * 0.14;
      }
    } else if (mob.state === 'dash') {
      const slimeDash = isSlimeKind(mob.kind);
      const drag = Math.exp((slimeDash ? -0.85 : -2.8) * dt);
      mob.vx *= drag;
      mob.vz *= drag;
      if (slimeDash && !mob.attackDidHit && distToPlayer <= hitRange + 0.12 && dyToPlayer < 1.35) {
        mob.attackDidHit = true;
        const dmg = rollMobDamage(mob, 1.0);
        damagePlayer(player, map, dmg, mob.attackDirX, mob.attackDirZ, events);
      }
      if (mob.stateTimer <= 0) {
        mob.state = 'idle';
        mob.stateTimer = 0.12 + Math.random() * 0.14;
      }
    } else if (mob.state === 'ranged') {
      mob.vx *= Math.exp(-10 * dt);
      mob.vz *= Math.exp(-10 * dt);
      if (distToPlayer > 0.01) {
        mob.facingLeft = toPlayerX < 0;
      }
      if (mob.stateTimer <= 0) {
        fireMobRangedSkill(mob, player, projectiles, events);
        mob.rangedCooldown = mob.isBoss ? 2.1 + Math.random() * 1.4 : 2.5 + Math.random() * 2.2;
        mob.state = 'idle';
        mob.stateTimer = 0.18 + Math.random() * 0.16;
      }
    } else if (mob.state === 'windup') {
      mob.vx = 0;
      mob.vz = 0;
      if (distToPlayer > 0.01) {
        mob.attackDirX = toPlayerX / distToPlayer;
        mob.attackDirZ = toPlayerZ / distToPlayer;
        mob.facingLeft = mob.attackDirX < 0;
      }
      if (mob.stateTimer <= 0) {
        mob.state = 'attack';
        mob.stateTimer = 0.28;
        mob.attackDidHit = false;
        mob.attackCooldown = mob.isBoss ? 1.4 : isHopKind(mob.kind) ? 1.3 : 1.15;
        const lunge = isHopKind(mob.kind) ? 5.6 : mob.isBoss ? 4.8 : 4.2;
        mob.vx = mob.attackDirX * lunge;
        mob.vz = mob.attackDirZ * lunge;
        if (isHopKind(mob.kind) && mob.grounded) {
          mob.vy = 3.8 + Math.random() * 1.4;
          mob.grounded = false;
        }
        events.push({
          type: 'mob_attack',
          mobId: mob.id,
          kind: mob.kind,
          x: mob.x,
          y: mob.y + 0.5,
          z: mob.z,
          dirX: mob.attackDirX,
          dirZ: mob.attackDirZ,
        });
      }
    } else if (mob.state === 'attack') {
      const drag = Math.exp(-7 * dt);
      mob.vx *= drag;
      mob.vz *= drag;

      if (!mob.attackDidHit && distToPlayer <= hitRange && dyToPlayer < 1.35) {
        mob.attackDidHit = true;
        const dmg = rollMobDamage(mob, 1);
        damagePlayer(player, map, dmg, mob.attackDirX, mob.attackDirZ, events, `Slain by ${mob.name}`, mobHitDebuff(mob.kind));
      }

      if (mob.stateTimer <= 0) {
        mob.state = 'idle';
        mob.stateTimer = 0.25 + Math.random() * 0.15;
        mob.vx = 0;
        mob.vz = 0;
      }
    } else if (mob.state === 'special') {
      const slimeSpec = isSlimeKind(mob.kind);
      mob.vx *= Math.exp((slimeSpec ? -0.85 : -4.5) * dt);
      mob.vz *= Math.exp((slimeSpec ? -0.85 : -4.5) * dt);
      if (slimeSpec && !mob.attackDidHit && distToPlayer <= hitRange + 0.12 && dyToPlayer < 1.35) {
        mob.attackDidHit = true;
        const dmg = rollMobDamage(mob, 1.15);
        damagePlayer(player, map, dmg, mob.attackDirX, mob.attackDirZ, events, `Slain by ${mob.name}`, mobHitDebuff(mob.kind));
      }
      if (mob.stateTimer <= 0) {
        if (frontier) {
          finishFrontierCast(mob, projectiles);
        } else {
          mob.state = 'idle';
          mob.stateTimer = 0.28;
        }
      }
    } else if (frontier && canAggro && mob.specialCooldown <= 0 &&
      (mob.kind !== 'tide_crab' || distToPlayer < 3.5) && (mob.kind !== 'brass_knight' || distToPlayer < 5.5)) {
      startFrontierCast(mob, player, hazards, events);
    } else if (!frontier && canAggro && mob.specialCooldown <= 0 && distToPlayer <= aggroR && (mob.kind !== 'crag_hopper' || mob.grounded)) {
      // Every classic & sky monster executes its own signature Special Attack!
      executeClassicMobSpecial(mob, player, projectiles, hazards, events);
      if (mob.kind !== 'hotdog_dog') {
        mob.state = mob.kind === 'crag_hopper' ? 'hop' : 'special';
        mob.stateTimer = isSlimeKind(mob.kind) ? 0.44 : mob.kind === 'crag_hopper' ? 0.85 : 0.36;
      }
    } else if (!isSlimeKind(mob.kind) && mob.kind !== 'crag_hopper' && mob.kind !== 'hotdog_dog' && canAggro && mob.rangedCooldown <= 0 && distToPlayer >= 2.0 && distToPlayer <= aggroR + 0.5) {
      // Every monster has 1 signature Ranged Skill with a crisp, unpredictable cast cadence!
      mob.state = 'ranged';
      mob.stateTimer = 0.2 + Math.random() * 0.14;
      mob.attackDirX = distToPlayer > 0.01 ? toPlayerX / distToPlayer : 1;
      mob.attackDirZ = distToPlayer > 0.01 ? toPlayerZ / distToPlayer : 0;
      mob.facingLeft = mob.attackDirX < 0;
    } else if (canAggro && mob.dashCooldown <= 0 && distToPlayer >= 1.5 && distToPlayer <= aggroR) {
      // Unpredictable high-speed flank/backstep/ambush Dash!
      triggerUnpredictableDash(mob, toPlayerX, toPlayerZ, distToPlayer, events);
    } else if (canAggro && distToPlayer <= triggerRange && mob.attackCooldown <= 0 && mob.grounded) {
      mob.state = 'windup';
      mob.stateTimer = (mob.isBoss ? 0.32 : 0.2) + Math.random() * 0.08;
      mob.vx = 0;
      mob.vz = 0;
    } else if (isHopKind(mob.kind)) {
      if (mob.grounded) {
        mob.vx = 0;
        mob.vz = 0;
        if (mob.state === 'hop') {
          mob.state = 'idle';
          mob.stateTimer = canAggro ? 0.16 + Math.random() * 0.28 : 0.55 + Math.random() * 0.85;
        } else if (mob.stateTimer <= 0) {
          if (canAggro && mob.jumpCooldown <= 0) {
            triggerUnpredictableJump(mob, toPlayerX, toPlayerZ, distToPlayer);
            mob.state = 'hop';
          } else {
            const target = canAggro
              ? {
                  x: clamp(player.x, mob.roamBounds.minX, mob.roamBounds.maxX),
                  z: clamp(player.z, mob.roamBounds.minZ, mob.roamBounds.maxZ),
                }
              : pickRoamTarget(mob, 3.8);
            const dx = target.x - mob.x;
            const dz = target.z - mob.z;
            const baseA = Math.atan2(dz, dx) + (canAggro ? mob.evadeDir * (0.25 + Math.random() * 0.45) : 0);
            const hopSpd = cfg.speed * (canAggro ? 1.05 + Math.random() * 0.4 : 1.0);
            mob.vx = Math.cos(baseA) * hopSpd;
            mob.vz = Math.sin(baseA) * hopSpd;
            mob.vy = SLIME_HOP_VY + (Math.random() - 0.25) * 2.0;
            mob.grounded = false;
            mob.facingLeft = mob.vx < -0.05;
            mob.state = 'hop';
          }
        }
      }
    } else {
      if (canAggro) {
        // Unpredictable acrobatic jump movements for ALL monsters!
        if (mob.grounded && mob.jumpCooldown <= 0 && Math.random() < 0.55) {
          triggerUnpredictableJump(mob, toPlayerX, toPlayerZ, distToPlayer);
          mob.state = 'move';
        } else if (mob.grounded) {
          // Weaving flank approach instead of predictable straight-line walking!
          if (Math.random() < dt * 0.9) mob.evadeDir = mob.evadeDir === 1 ? -1 : 1;
          const baseA = Math.atan2(toPlayerZ, toPlayerX);
          const weave = Math.sin(mob.animTime * 3.1 + mob.spawnX) * 0.46 + mob.evadeDir * 0.26;
          const moveA = distToPlayer > 2.2 ? baseA + weave : baseA + mob.evadeDir * 0.18;
          mob.state = 'move';
          mob.vx = Math.cos(moveA) * cfg.speed;
          mob.vz = Math.sin(moveA) * cfg.speed;
          if (Math.abs(mob.vx) > 0.08) mob.facingLeft = mob.vx < 0;
        }
      } else if (mob.state === 'idle') {
        mob.vx = 0;
        mob.vz = 0;
        if (mob.stateTimer <= 0) {
          const target = pickRoamTarget(mob, 5.0);
          mob.targetX = target.x;
          mob.targetZ = target.z;
          mob.state = 'move';
          mob.stateTimer = 1.6 + Math.random() * 1.4;
        }
      } else if (mob.state === 'move') {
        const dx = mob.targetX - mob.x;
        const dz = mob.targetZ - mob.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35 || mob.stateTimer <= 0) {
          mob.state = 'idle';
          mob.stateTimer = 0.7 + Math.random() * 1.2;
          mob.vx = 0;
          mob.vz = 0;
        } else {
          mob.vx = (dx / dist) * cfg.speed;
          mob.vz = (dz / dist) * cfg.speed;
          if (Math.abs(mob.vx) > 0.1) mob.facingLeft = mob.vx < 0;
        }
      }
    }

    // Tidal Surge knockback: slide along the push, stopping at the first tile a mob could not walk onto.
    if (mob.shoveLeft && mob.shoveLeft > 0) {
      const stepLen = Math.min(mob.shoveLeft, SHOVE_SPEED * dt);
      mob.shoveLeft -= stepLen;
      const sx = mob.x + (mob.shoveX ?? 0) * stepLen;
      const sz = mob.z + (mob.shoveZ ?? 0) * stepLen;
      if (canMobMoveTo(mob, map, sx, sz)) {
        mob.x = sx;
        mob.z = sz;
      } else {
        mob.shoveLeft = 0;
      }
      mob.vx = 0;
      mob.vz = 0;
    }

    // Horizontal movement strictly clamped inside mob's zone (slowed to 25% while frozen by Mage Frost Blink!)
    const moveDt = mob.isBoss ? actDt * bossSpeedMul(mob) : actDt;
    const nextX = mob.x + mob.vx * moveDt;
    if (
      nextX >= mob.roamBounds.minX &&
      nextX <= mob.roamBounds.maxX &&
      !inBrineglassTown(nextX, mob.z) && !inSettlement(map, nextX, mob.z) &&
      (mob.kind === 'xenon_octopus' || !isPositionBlocked(map, nextX, mob.z, mob.y, mob.radius, AUTO_STEP_HEIGHT))
    ) {
      mob.x = nextX;
    } else {
      mob.vx = -mob.vx * 0.4;
      if (mob.state === 'move') mob.stateTimer = 0;
    }

    const nextZ = mob.z + mob.vz * moveDt;
    if (
      nextZ >= mob.roamBounds.minZ &&
      nextZ <= mob.roamBounds.maxZ &&
      !inBrineglassTown(mob.x, nextZ) && !inSettlement(map, mob.x, nextZ) &&
      (mob.kind === 'xenon_octopus' || !isPositionBlocked(map, mob.x, nextZ, mob.y, mob.radius, AUTO_STEP_HEIGHT))
    ) {
      mob.z = nextZ;
    } else {
      mob.vz = -mob.vz * 0.4;
      if (mob.state === 'move') mob.stateTimer = 0;
    }

    // Vertical gravity & support (bats, winged cloud slimes & Xenon Octopus Boss hover/fly!)
    const hoverOffset =
      mob.kind === 'xenon_octopus'
        ? 1.85 + Math.sin((mob.flightPhase ?? mob.animTime * 2) * 1.5) * 1.15
        : mob.kind === 'hotdog_dragon'
          ? 1.15 + Math.sin(mob.animTime * 3.2) * 0.22
        : mob.kind === 'bat'
          ? 0.55 + Math.sin(mob.animTime * 5) * 0.14
          : mob.kind === 'cloud_slime'
            ? 0.22 + Math.sin(mob.animTime * 6.5) * 0.1
            : mob.kind === 'cloud_colossus'
              ? 0.25 + Math.sin(mob.animTime * 3.0) * 0.12
              : 0;
    mob.vy -= MOB_GRAVITY * dt;
    const prevY = mob.y;
    mob.y += mob.vy * dt;

    const reachY = Math.max(prevY, mob.y) + (mob.grounded ? AUTO_STEP_HEIGHT : 0.06);
    const supportY = sampleSupportHeight(map, mob.x, mob.z, mob.radius, reachY);
    mob.groundY = supportY > -100 ? supportY : 0;
    const floorY = mob.groundY + hoverOffset;

    if (mob.y <= floorY && mob.vy <= 0) {
      const wasAirborne = !mob.grounded;
      mob.y = floorY;
      mob.vy = 0;
      mob.grounded = true;
      // Crag Hopper massive Ground-Slam Wave on landing!
      if (wasAirborne && mob.kind === 'crag_hopper' && mob.specialCount === 999) {
        mob.specialCount = 0;
        mob.vx = 0;
        mob.vz = 0;
        const slamRadius = 3.6;
        events.push({ type: 'sfx', sound: 'boss_roar' });
        events.push({ type: 'ground_slam', x: mob.x, y: mob.y + 0.14, z: mob.z, radius: slamRadius, color: 0xff922b });
        const dPlayer = Math.hypot(player.x - mob.x, player.z - mob.z);
        if (dPlayer <= slamRadius && player.y <= mob.y + 0.85) {
          const nx = dPlayer > 0.01 ? (player.x - mob.x) / dPlayer : 1;
          const nz = dPlayer > 0.01 ? (player.z - mob.z) / dPlayer : 0;
          const slamDmg = rollMobDamage(mob, 1.35);
          damagePlayer(player, map, slamDmg, nx, nz, events, 'Crushed by Crag Hopper ground slam');
        }
      }
    } else if (mob.grounded && Math.abs(mob.y - floorY) <= AUTO_STEP_HEIGHT + 0.2) {
      mob.y = floorY;
      mob.vy = 0;
      mob.grounded = true;
    } else {
      mob.grounded = false;
    }
  }
}
