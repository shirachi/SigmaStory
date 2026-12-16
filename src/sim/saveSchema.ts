import type { PlayerSavePayload } from '../api/client';
import { ITEM_BY_ID } from '../data/items';
import { QUEST_BY_ID } from '../data/quests';
import { seedFog } from './exploration';
import { restoreJournal, type FieldJournal } from './fieldJournal';
import { emptyGear, normalizeEquipped } from './gearSlots';
import { outsideDoor, type House } from './interiors';
import { syncMainLine } from './mainLine';
import { getTileAt, sampleSupportHeight } from './map';
import {
  addItemToInventory,
  createInitialPlayer,
  recalcPlayerDerivedStats,
  usableJobTier,
  xpForNextLevel,
} from './player';
import {
  levelBudget,
  MAX_LEVEL,
  normalizeSkillTree,
  skillTreeSaveFields,
  startingStats,
} from './progression';
import { HOMESTEADS } from './travellerHomes';
import {
  BodyBuild,
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  GameMap,
  HairStyle,
  PlayerClass,
  PlayerState,
  QuestProgress,
  SimEvent,
} from './types';
import { START_TIME } from './worldClock';
import { migrateWorldPosition, WEST_PAD, WORLD_LAYOUT } from './worldLayout';

export const SAVE_SCHEMA_VERSION = 1;
export const MAX_INVENTORY_STACK = 9999;

const VALID_CLASSES = new Set<PlayerClass>(['Warrior', 'Mage', 'Archer']);
const VALID_HAIRSTYLES = new Set<HairStyle>(['spiky', 'long', 'short', 'ponytail', 'mohawk']);
const VALID_BUILDS = new Set<BodyBuild>(['slim', 'balanced', 'broad']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const RETIRED_ITEM_RENAMES: Readonly<Record<string, string>> = {
  weapon_scroll_100: 'weapon_scroll_70',
};

export interface ValidatedSaveResult {
  player: PlayerState;
  room: GameMap | null;
  clockSeconds: number;
  mainLineEvents: SimEvent[];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function unwrapSaveRecord(raw: unknown): Record<string, unknown> {
  if (!isPlainRecord(raw)) return {};
  if (isPlainRecord(raw.payload) && typeof raw.version === 'number') {
    return { schemaVersion: raw.version, ...raw.payload };
  }
  if (isPlainRecord(raw.data) && typeof raw.schemaVersion === 'number') {
    return { schemaVersion: raw.schemaVersion, ...raw.data };
  }
  return raw;
}

function migrateLegacyRecord(record: Record<string, unknown>): Record<string, unknown> {
  const migrated: Record<string, unknown> = { ...record };
  const version = typeof migrated.schemaVersion === 'number' && Number.isFinite(migrated.schemaVersion)
    ? Math.max(0, Math.floor(migrated.schemaVersion))
    : 0;
  if (version < 1) {
    if (migrated.className === undefined && typeof migrated.class_name === 'string') {
      migrated.className = migrated.class_name;
    }
    if (migrated.weaponStars === undefined && typeof migrated.weapon_stars === 'number') {
      migrated.weaponStars = migrated.weapon_stars;
    }
    if (migrated.x === undefined && typeof migrated.pos_x === 'number') migrated.x = migrated.pos_x;
    if (migrated.y === undefined && typeof migrated.pos_y === 'number') migrated.y = migrated.pos_y;
    if (migrated.z === undefined && typeof migrated.pos_z === 'number') migrated.z = migrated.pos_z;
    migrated.schemaVersion = SAVE_SCHEMA_VERSION;
  }
  return migrated;
}

function sanitizeClass(raw: unknown): PlayerClass {
  return typeof raw === 'string' && VALID_CLASSES.has(raw as PlayerClass) ? (raw as PlayerClass) : 'Warrior';
}

function sanitizeAppearance(raw: unknown): CharacterAppearance {
  if (!isPlainRecord(raw)) return { ...DEFAULT_APPEARANCE };
  return {
    ...(raw.gender==='male'||raw.gender==='female'?{gender:raw.gender}:{}),
    skinColor: typeof raw.skinColor === 'string' && HEX_COLOR_RE.test(raw.skinColor)
      ? raw.skinColor
      : DEFAULT_APPEARANCE.skinColor,
    hairStyle: typeof raw.hairStyle === 'string' && VALID_HAIRSTYLES.has(raw.hairStyle as HairStyle)
      ? (raw.hairStyle as HairStyle)
      : DEFAULT_APPEARANCE.hairStyle,
    hairColor: typeof raw.hairColor === 'string' && HEX_COLOR_RE.test(raw.hairColor)
      ? raw.hairColor
      : DEFAULT_APPEARANCE.hairColor,
    build: typeof raw.build === 'string' && VALID_BUILDS.has(raw.build as BodyBuild)
      ? (raw.build as BodyBuild)
      : DEFAULT_APPEARANCE.build,
  };
}

function sanitizeLevel(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(raw)));
}

function sanitizeNonNegInt(raw: unknown, fallback: number, max = 1_000_000_000): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.min(max, Math.floor(raw)));
}

function sanitizePositiveInt(raw: unknown, fallback: number, max = 1_000_000): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) return fallback;
  return Math.min(max, Math.floor(raw));
}

function sanitizeStatValue(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return fallback;
  return Math.min(9999, Math.floor(raw));
}

function sanitizeQuests(raw: unknown): QuestProgress[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, QuestProgress>();
  for (const item of raw) {
    if (!isPlainRecord(item) || typeof item.questId !== 'string') continue;
    const def = QUEST_BY_ID[item.questId];
    if (!def) continue;
    const status = item.status === 'completed' ? 'completed' : item.status === 'active' ? 'active' : null;
    if (!status) continue;
    const rawCount = sanitizeNonNegInt(item.count, 0, Math.max(1, def.requiredCount * 100));
    const count = status === 'completed' ? Math.max(def.requiredCount, rawCount) : rawCount;
    const existing = byId.get(item.questId);
    if (!existing || (existing.status !== 'completed' && status === 'completed')) {
      byId.set(item.questId, { questId: item.questId, status, count });
    }
  }
  return [...byId.values()];
}

export function serializeSavePayload(player: Readonly<PlayerState>, clockSeconds: number): PlayerSavePayload {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    journal: {
      ...restoreJournal(player.journal),
      expBuffRemaining: player.expBuffTimer,
      worldLayout: WORLD_LAYOUT,
      clockSeconds,
    },
    className: player.className,
    appearance: { ...player.appearance },
    level: player.level,
    xp: player.xp,
    xpToNext: player.xpToNext,
    gold: player.gold,
    ap: player.ap,
    stats: { ...player.stats },
    ...skillTreeSaveFields(player),
    weaponStars: player.weaponStars,
    bossKills: player.bossKills,
    totalKills: player.totalKills,
    baseMaxHp: player.baseMaxHp,
    baseMaxMp: player.baseMaxMp,
    inventory: player.inventory.map((e) => ({ ...e })),
    equipped: { ...emptyGear(), ...player.equipped },
    quests: player.quests.map((q) => ({ ...q })),
    x: player.x,
    y: player.y,
    z: player.z,
  };
}

export function validateAndApplySavePayload(
  rawSaved: unknown,
  map: GameMap,
  roomFor: (house: House) => GameMap,
): ValidatedSaveResult {
  const saved = migrateLegacyRecord(unwrapSaveRecord(rawSaved));
  const className = sanitizeClass(saved.className);
  const app = sanitizeAppearance(saved.appearance);
  const p = createInitialPlayer(map, className, app);

  const level = sanitizeLevel(saved.level);
  const budget = levelBudget(level, className);
  const baseStats = startingStats(className);

  p.level = level;
  p.xp = sanitizeNonNegInt(saved.xp, 0);
  p.gold = sanitizeNonNegInt(saved.gold, p.gold);
  p.ap = sanitizeNonNegInt(saved.ap, p.ap, 10_000);
  p.weaponStars = sanitizeNonNegInt(saved.weaponStars, 0, 15);
  p.bossKills = sanitizeNonNegInt(saved.bossKills, 0);
  p.totalKills = sanitizeNonNegInt(saved.totalKills, 0);
  p.baseMaxHp = sanitizePositiveInt(saved.baseMaxHp, budget.baseMaxHp);
  p.baseMaxMp = sanitizePositiveInt(saved.baseMaxMp, budget.baseMaxMp);

  const rawStats = isPlainRecord(saved.stats) ? saved.stats : null;
  p.stats = {
    str: sanitizeStatValue(rawStats?.str, baseStats.str),
    dex: sanitizeStatValue(rawStats?.dex, baseStats.dex),
    int: sanitizeStatValue(rawStats?.int, baseStats.int),
    luk: sanitizeStatValue(rawStats?.luk, baseStats.luk),
    cdr: sanitizeStatValue(rawStats?.cdr, 2),
  };

  const skills = normalizeSkillTree({
    level,
    skillRanks: saved.skillRanks,
    tierSp: saved.tierSp,
    skillLevels: saved.skillLevels,
    sp: saved.sp,
  });
  p.skillRanks = skills.skillRanks;
  p.tierSp = skills.tierSp;

  p.journal = restoreJournal(isPlainRecord(saved.journal) ? (saved.journal as Partial<FieldJournal>) : undefined);
  p.expBuffTimer = p.journal.expBuffRemaining ?? 0;

  const savedHouse = p.journal.roomId ? map.houses.find((h) => h.id === p.journal.roomId) : undefined;
  const room = savedHouse ? roomFor(savedHouse) : null;
  p.journal.roomId = room?.id;
  const savedMap = room ?? map;

  const savedClock = p.journal.clockSeconds;
  const clockSeconds = typeof savedClock === 'number' && Number.isFinite(savedClock) && savedClock >= 0
    ? savedClock
    : START_TIME;

  const savedLayout = typeof p.journal.worldLayout === 'number' && Number.isFinite(p.journal.worldLayout)
    ? Math.max(0, Math.floor(p.journal.worldLayout))
    : 0;

  const hasValidCoords = typeof saved.x === 'number' && Number.isFinite(saved.x)
    && typeof saved.z === 'number' && Number.isFinite(saved.z);
  if (hasValidCoords) {
    p.x = saved.x as number;
    p.y = typeof saved.y === 'number' && Number.isFinite(saved.y) ? saved.y : 0;
    p.z = saved.z as number;
    if (!room && savedLayout < WORLD_LAYOUT) {
      Object.assign(p, migrateWorldPosition(p.x, p.z, savedLayout));
    }
  } else {
    p.x = savedMap.spawn.x;
    p.y = savedMap.spawn.y;
    p.z = savedMap.spawn.z;
  }

  const pin = p.journal.customPin;
  if (pin && savedLayout < WORLD_LAYOUT) {
    const movedPin = savedLayout === 4
      ? { x: pin.x + WEST_PAD, z: pin.z }
      : migrateWorldPosition(pin.x, pin.z, savedLayout);
    p.journal.customPin = movedPin.x >= 1 && movedPin.x <= map.width - 1 && movedPin.z >= 1 && movedPin.z <= map.depth - 1
      ? { x: Math.round(movedPin.x * 10) / 10, z: Math.round(movedPin.z * 10) / 10 }
      : null;
  }
  p.journal.worldLayout = WORLD_LAYOUT;

  if (saved.inventory !== undefined) {
    p.inventory = [];
    if (Array.isArray(saved.inventory)) {
      for (const entry of saved.inventory) {
        if (!isPlainRecord(entry) || typeof entry.itemId !== 'string') continue;
        const id = RETIRED_ITEM_RENAMES[entry.itemId] ?? entry.itemId;
        if (!ITEM_BY_ID[id] || typeof entry.qty !== 'number' || !Number.isFinite(entry.qty)) continue;
        const qty = Math.min(MAX_INVENTORY_STACK, Math.floor(entry.qty));
        if(qty>0){
          addItemToInventory(p,id,qty);
          if(ITEM_BY_ID[id].slot==='weapon'&&Array.isArray(entry.upgrades)){
            const bonuses=entry.upgrades.filter(v=>[2,3,4,7].includes(v)).slice(0,7);
            if(bonuses.length)p.inventory.find(e=>e.itemId===id)!.upgrades=bonuses;
          }
        }
      }
    }
  }

  const rawEquipped = saved.equipped === undefined ? p.equipped : saved.equipped;
  p.equipped = normalizeEquipped(
    rawEquipped,
    (def) => p.level >= def.levelReq && (!def.classReq || def.classReq === p.className),
  );

  const weapon=p.inventory.find(e=>e.itemId===p.equipped.weapon);
  if(weapon&&!weapon.upgrades&&p.weaponStars>0)weapon.upgrades=Array(Math.min(7,p.weaponStars)).fill(3);
  if (saved.quests !== undefined) {
    p.quests = sanitizeQuests(saved.quests);
  }

  if (!room) {
    const site = HOMESTEADS.find((s) => Math.abs(p.x - s.x) < s.halfWidth + p.radius && Math.abs(p.z - s.z) < s.halfDepth + p.radius);
    const house = site && map.houses.find((h) => h.id === site.kind);
    if (house) Object.assign(p, outsideDoor(house));
  }

  const tileAtSaved = getTileAt(savedMap, Math.floor(p.x), Math.floor(p.z));
  const supportAtSaved = sampleSupportHeight(savedMap, p.x, p.z, p.radius, (p.y ?? 0) + 1.5);
  if (
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    p.x < 1 ||
    p.x > savedMap.width - 1 ||
    p.z < 1 ||
    p.z > savedMap.depth - 1 ||
    !tileAtSaved ||
    tileAtSaved.surface === 'sky_void' ||
    supportAtSaved < -5
  ) {
    p.x = savedMap.spawn.x;
    p.y = savedMap.spawn.y;
    p.z = savedMap.spawn.z;
  }

  p.dead = false;
  p.deathCause = '';
  p.respawnAvailableAt = 0;
  p.burnTimer = 0;
  p.chillTimer = 0;
  p.poisonTimer = 0;
  p.poisonTickTimer = 0;
  p.shockTimer = 0;
  p.inWater = false;
  p.inLava = false;
  p.mountState = 'none';
  p.mountAnimTimer = 0;
  p.leapSlamAttack = null;
  p.fourth = undefined;
  p.skyVolley = null;
  p.guardBuffTimer = 0;
  p.beamTimer = 0;
  p.townTeleportCooldown = 0;
  p.xpToNext = xpForNextLevel(p.level);
  p.jobTier = usableJobTier(p, 4);
  recalcPlayerDerivedStats(p);
  p.hp = p.maxHp;
  p.mp = p.maxMp;

  seedFog(p, map, Boolean(room));
  const mainLineEvents: SimEvent[] = [];
  syncMainLine(p, mainLineEvents);

  return { player: p, room, clockSeconds, mainLineEvents };
}
