import {
  AETHER_BEAM_MP_PER_SEC,
  AETHER_BEAM_PULSE_SPEEDUP,
  CLASS_SKILLS_TIER2,
  computeSocialRank,
  getActiveClassSkills,
  ICE_SPIRIT_BOLT_SHARE,
  ICE_SPIRIT_LIFETIME,
  IRON_BASTION_BONUS,
  IRON_BASTION_DURATION,
  ITEM_BY_ID,
  RICOCHET_BOUNCES,
  RICOCHET_LEG_TIME,
  RICOCHET_SPEED,
  SECOND_JOB_LEVEL,
  SKYFALL_GLIDE_SPEED,
  SKYFALL_HOVER_TIME,
  SKYFALL_JUMP_HEIGHT,
  SKYFALL_RADIUS,
  SKYFALL_WAVE_INTERVAL,
  skillStrikes,
  THIRD_JOB_LEVEL,
  TIDAL_PUSH_DISTANCE,
  TIER3_DAMAGE_MULT,
  WING_CHARGE_TIME,
  WING_SCISSOR_HALF_ARC_DEG,
} from '../data/items';
import { inTidalWave } from './tidalWave';
import { QUEST_BY_ID, QUESTS_BY_NPC } from '../data/quests';
import { equippedSets } from '../data/frontierGear';
import { EQUIP_SLOTS, emptyGear, equipTargetSlot, wornSlotOf } from './gearSlots';
import { getTileAt, getTrainingDummies, getZoneInfoAt, isPositionBlocked, resolveEntityPosition, sampleSupportHeight } from './map';
import { recordFieldKill, resetUnhurtHunt, restoreJournal } from './fieldJournal';
import { questLabel, syncMainLine } from './mainLine';
import { damageMob, shoveMob } from './mobs';
import { inBrineglassTown } from './frontierMap';
import {
  AP_PER_LEVEL, HP_PER_LEVEL, MAX_LEVEL, MAX_SKILL_LEVEL, MP_PER_LEVEL, canRankSkill, levelBudget, skillRankReqLevel,
  starterSkillTree, startingStats, tierSpBudget, xpForNextLevel,
} from './progression';
export { xpForNextLevel } from './progression';
import {
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  direction8ToAngle,
  EquipSlot,
  GameMap,
  InputState,
  ItemStats,
  MobKind,
  MobState,
  PlayerClass,
  PlayerState,
  ProjectileState,
  QuestDef,
  QuestProgress,
  SimEvent,
  SkillDef,
  StatAllocation,
  SummonState,
  vectorToDirection8,
  WorldDrop,
  RING_SLOTS,
} from './types';

const BASE_MOVE_SPEED = 5.4;
const GROUND_ACCEL = 52;
const GROUND_DECEL = 58;
const AIR_ACCEL = 34;
const AIR_DECEL = 10;
const GRAVITY = 26.5;
const JUMP_VELOCITY = 9.4;
const DOUBLE_JUMP_VY = 7.9;
const DOUBLE_JUMP_BOOST = 4.9;
const COYOTE_TIME = 0.095;
const JUMP_BUFFER_TIME = 0.115;
export const AUTO_STEP_HEIGHT = 0.34;

const MAX_WEAPON_STARS = 7;
export const DOUBLE_JUMP_LEVEL = 10;
export const SNAIL_MOUNT_LEVEL = 10;
const RESPAWN_DELAY_MS = 5_000;
export const SNAIL_MOUNT_ANIM_TIME = 0.85;
export const SNAIL_DISMOUNT_ANIM_TIME = 0.55;
export const TOWN_TELEPORT_COOLDOWN_SEC = 180;

let projCounter = 0;


export function getCdrPercent(cdrStat: number): number {
  return Math.min(40, Math.max(0, Math.round(cdrStat * 2.5)));
}

function isRangedBasicSkill(skill: SkillDef): boolean {
  return skill.slot === 0 && (skill.classId === 'Mage' || skill.classId === 'Archer');
}

export function getEffectiveSkillCooldown(skill: SkillDef, skillLevel: number, cdrStat = 0): number {
  // A locked (rank 0) skill previews at rank 1.
  const skillRed = Math.min(0.25, (Math.max(1, skillLevel) - 1) * 0.025);
  const statRed = Math.min(0.4, Math.max(0, cdrStat * 0.025));
  const totalRed = Math.min(0.55, skillRed + statRed);
  const reduced = Math.max(0.18, Number((skill.cooldown * (1 - totalRed)).toFixed(2)));
  return isRangedBasicSkill(skill) ? Number((reduced + 0.45).toFixed(2)) : reduced;
}

/**
 * Balanced MapleStory-style damage scaling across Levels 1-100:
 * Combines Level, Primary AP stat (STR/INT/DEX), LUK crit, Weapon ★ Stars,
 * Equipment ATK, Active Buffs, Social Rank Aura, and Skill Mastery Level (1-10)!
 */
export function getMaxJumpsForLevel(level: number): number {
  return level >= DOUBLE_JUMP_LEVEL ? 2 : 1;
}

/** Rank of a job tier's skill slot (0 = not learned). */
export function skillRank(player: Readonly<PlayerState>, tier: number, slot: number): number {
  return player.skillRanks[tier - 1]?.[slot] ?? 0;
}

/** Rank of a skill in its own job tier. */
export function skillRankOf(player: Readonly<PlayerState>, skill: SkillDef): number {
  return skillRank(player, skill.tier ?? 1, skill.slot);
}

/** The active tier's skill in this slot can be cast: the level allows it and at least 1 point is in it. */
export function isSkillUnlocked(player: Readonly<PlayerState>, slot: number): boolean {
  return player.level >= skillRankReqLevel(player.jobTier, slot) && skillRank(player, player.jobTier, slot) >= 1;
}

/** SP the hero can put in right now: unspent points of unlocked tiers that still have a skill below max rank. */
export function spendableSp(player: Readonly<PlayerState>): number {
  let total = 0;
  for (let tier = 1; tier <= 3; tier++) {
    const open = [0, 1, 2, 3].some((slot) => canRankSkill(player.level, tier, slot) && skillRank(player, tier, slot) < MAX_SKILL_LEVEL);
    if (open) total += player.tierSp[tier - 1] ?? 0;
  }
  return total;
}

const TIER_ORDINAL = { 1: '1st', 2: '2nd', 3: '3rd' } as const;

/** Highest job tier a hero of this level may use. */
export function maxJobTierForLevel(level: number): 1 | 2 | 3 {
  return level >= THIRD_JOB_LEVEL ? 3 : level >= SECOND_JOB_LEVEL ? 2 : 1;
}

/**
 * Highest tier at or below `tier` the hero can fight with: open at their level and with its basic attack (slot 0)
 * learned. The 1st tier always qualifies (a new hero starts with its basic attack learned).
 */
export function usableJobTier(player: Readonly<PlayerState>, tier: number): 1 | 2 | 3 {
  let t = Math.min(tier, maxJobTierForLevel(player.level));
  while (t > 1 && skillRank(player, t, 0) < 1) t--;
  return Math.max(1, t) as 1 | 2 | 3;
}

export function setPlayerJobTier(player: PlayerState, tier: 1 | 2 | 3, events: SimEvent[]): boolean {
  if (tier > maxJobTierForLevel(player.level)) {
    const req = tier === 3 ? THIRD_JOB_LEVEL : SECOND_JOB_LEVEL;
    events.push({ type: 'toast', text: `${TIER_ORDINAL[tier]} Arch Sigma Skills unlock at Level ${req}!`, tone: 'warn' });
    return false;
  }
  if (usableJobTier(player, tier) !== tier) {
    const basic = getActiveClassSkills(player.className, tier)[0];
    events.push({ type: 'toast', text: `Put a skill point into ${basic.name} to use the ${TIER_ORDINAL[tier]} tier! [K]`, tone: 'warn' });
    return false;
  }
  player.jobTier = tier;
  player.beamTimer = 0;
  events.push({ type: 'sfx', sound: 'equip' });
  events.push({ type: 'toast', text: `Switched to ${TIER_ORDINAL[tier]} Arch Sigma Skills!`, tone: 'epic', icon: getActiveClassSkills(player.className, tier)[0].id });
  return true;
}

/**
 * Final per-hit damage range of a skill. Tier-3 skills are derived from the tier-2 skill in the same slot:
 * per-hit = tier-2 per-hit × TIER3_DAMAGE_MULT × tier-2 strikes / tier-3 strikes, so a whole tier-3 cast
 * (every hit line and shot on one target) deals exactly twice the tier-2 cast for the same player state,
 * including the flat ATK term that does not scale with base damage.
 */
export function getScaledSkillDamage(
  skill: SkillDef,
  player: Readonly<PlayerState>,
): { min: number; max: number } {
  // Each skill scales with its own tier's rank; the tier-3 formula borrows the tier-2 base but not its rank.
  const rank = skillRankOf(player, skill);
  if (skill.tier === 3) {
    const base = CLASS_SKILLS_TIER2[skill.classId][skill.slot];
    const raw = rawSkillDamage(base, player, rank);
    const k = (TIER3_DAMAGE_MULT * skillStrikes(base)) / skillStrikes(skill);
    return { min: Math.max(1, Math.round(raw.min * k)), max: Math.max(1, Math.round(raw.max * k)) };
  }
  const raw = rawSkillDamage(skill, player, rank);
  return { min: Math.max(1, Math.round(raw.min)), max: Math.max(1, Math.round(raw.max)) };
}

function rawSkillDamage(skill: SkillDef, player: Readonly<PlayerState>, rank: number): { min: number; max: number } {
  const lvBonus = Math.max(0, player.level - 1);
  // A locked (rank 0) skill previews at rank 1.
  const skillLv = Math.max(1, rank);
  let skillMult = 1 + (skillLv - 1) * 0.12;
  if (player.activeGearSet === 'parallax' && player.mp >= player.maxMp * 0.75) skillMult *= 1.14;
  if (player.activeGearSet === 'nightjar' && !player.grounded) skillMult *= 1.2;
  const levelScale = 1 + lvBonus * 0.16;

  const primaryStat =
    player.className === 'Warrior'
      ? player.stats.str
      : player.className === 'Mage'
        ? player.stats.int
        : player.stats.dex;
  const statAtk = Math.floor(primaryStat * 0.45);
  const warCryAtk = player.buffTimer > 0 ? 4 : 0;
  const pillAtk = player.atkBuffTimer > 0 ? 6 : 0;
  const starAtk = player.weaponStars * 3;

  const totalAtk = player.bonusAtk + statAtk + warCryAtk + pillAtk + starAtk;
  const atkWeight = skill.slot === 0 ? 0.65 : 1.15;
  const atkAdd = Math.round(totalAtk * atkWeight);
  // Global 1/3 damage reduction across all characters (× 2/3)
  const damageScale = 2 / 3;

  return {
    min: (skill.baseMinDmg * levelScale + lvBonus * 0.55 + atkAdd) * skillMult * damageScale,
    max: (skill.baseMaxDmg * levelScale + lvBonus * 0.95 + atkAdd) * skillMult * damageScale,
  };
}

export function recalcPlayerDerivedStats(player: PlayerState): void {
  let atk = 0;
  let def = 0;
  let extraHp = player.stats.str * 2;
  let extraMp = player.stats.int * 2;
  let crit = (player.className === 'Archer' ? 0.1 : 0.05) + player.stats.luk * 0.008 + player.stats.dex * 0.003;
  let speed = player.stats.dex * 0.02 + (player.speedBuffTimer > 0 ? 1.3 : 0);

  const rank = computeSocialRank(player.level, player.bossKills);
  player.socialRank = rank.name;
  atk += rank.bonusAtk;

  for (const s of EQUIP_SLOTS) {
    const id = player.equipped[s];
    if (!id) continue;
    const item = ITEM_BY_ID[id];
    if (!item?.stats) continue;
    atk += item.stats.atk ?? 0;
    def += item.stats.def ?? 0;
    extraHp += item.stats.maxHp ?? 0;
    extraMp += item.stats.maxMp ?? 0;
    crit += item.stats.critChance ?? 0;
    speed += item.stats.moveSpeed ?? 0;
  }

  player.activeGearSet = undefined;
  for (const [set, count] of equippedSets(player.equipped)) {
    if (count < 2) continue;
    atk += set.twoPiece.atk ?? 0;
    def += set.twoPiece.def ?? 0;
    extraHp += set.twoPiece.maxHp ?? 0;
    extraMp += set.twoPiece.maxMp ?? 0;
    crit += set.twoPiece.critChance ?? 0;
    speed += set.twoPiece.moveSpeed ?? 0;
    if (count >= 4) player.activeGearSet = set.id;
  }
  player.bonusAtk = atk;
  player.bonusDef = def + Math.floor(player.stats.str * 0.25);
  player.critChance = Math.min(0.75, crit);
  player.moveSpeedBonus = speed;
  player.maxHp = player.baseMaxHp + extraHp;
  // Iron Bastion (Warrior 3rd job): +50% DEF and +50% max HP while it lasts.
  if (player.guardBuffTimer > 0) {
    player.bonusDef = Math.round(player.bonusDef * (1 + IRON_BASTION_BONUS));
    player.maxHp = Math.round(player.maxHp * (1 + IRON_BASTION_BONUS));
  }
  player.maxMp = player.baseMaxMp + extraMp;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);
  player.maxJumps = player.mountState === 'riding' ? 3 : getMaxJumpsForLevel(player.level);
  player.jumpsRemaining = Math.min(player.jumpsRemaining, player.maxJumps);
  // Only ever lowers the tier (a Lv.30 hero may still choose the 1st or 2nd tier), and never to one without a basic attack.
  player.jobTier = usableJobTier(player, player.jobTier);
}

export function isMountCombatLocked(player: Readonly<PlayerState>): boolean {
  return player.mountState === 'summoning' || player.mountState === 'riding';
}

export function toggleSnailMount(player: PlayerState, events: SimEvent[]): void {
  if (player.dead) return;
  if (player.level < SNAIL_MOUNT_LEVEL) {
    events.push({ type: 'toast', text: `Giant Snail Mount unlocks at Level ${SNAIL_MOUNT_LEVEL}.`, tone: 'warn' });
    return;
  }
  if (player.mountState === 'summoning' || player.mountState === 'dismissing') return;
  if (player.mountState === 'none') {
    player.mountState = 'summoning';
    player.mountAnimTimer = SNAIL_MOUNT_ANIM_TIME;
    player.pendingStrike = player.bufferedSkill = player.travelAttack = player.leapSlamAttack = player.skyVolley = null;
    player.attackAnimTimer = player.beamTimer = 0;
    events.push({ type: 'sfx', sound: 'mount_whistle' });
    events.push({ type: 'mount_changed', state: 'summoning' });
    events.push({ type: 'toast', text: 'Summoning Giant Snail Mount!', tone: 'info', icon: 'snail_mount' });
  } else {
    player.mountState = 'dismissing';
    player.mountAnimTimer = SNAIL_DISMOUNT_ANIM_TIME;
    player.maxJumps = getMaxJumpsForLevel(player.level);
    player.jumpsRemaining = Math.min(player.jumpsRemaining, player.maxJumps);
    player.vy = Math.max(player.vy, 6.4);
    player.grounded = false;
    events.push({ type: 'sfx', sound: 'jump' });
    events.push({ type: 'mount_changed', state: 'dismissing' });
    events.push({ type: 'toast', text: 'Hopped off Giant Snail Mount!', tone: 'info', icon: 'snail_mount' });
  }
}

export function allocateStatPoint(
  player: PlayerState,
  stat: keyof StatAllocation,
  events: SimEvent[],
  count = 1,
): boolean {
  const spend = Math.min(Math.max(1, Math.floor(count)), player.ap);
  if (spend <= 0) return false;
  player.ap -= spend;
  player.stats[stat] += spend;
  recalcPlayerDerivedStats(player);
  events.push({ type: 'sfx', sound: 'ui_click' });
  return true;
}

/** Put SP from a job tier's own pool into one of that tier's skills. Rank 0 → 1 learns (unlocks) the skill. */
export function upgradeSkillLevel(
  player: PlayerState,
  tier: 1 | 2 | 3,
  slot: 0 | 1 | 2 | 3,
  events: SimEvent[],
  count = 1,
): boolean {
  const skill = getActiveClassSkills(player.className, tier)[slot];
  if (!skill) return false;
  if (!canRankSkill(player.level, tier, slot)) {
    events.push({ type: 'toast', text: `${skill.name} unlocks at Level ${skillRankReqLevel(tier, slot)}!`, tone: 'warn' });
    return false;
  }
  const ranks = player.skillRanks[tier - 1];
  const before = ranks[slot];
  const spend = Math.min(Math.max(1, Math.floor(count)), player.tierSp[tier - 1], MAX_SKILL_LEVEL - before);
  if (spend <= 0) return false;
  player.tierSp[tier - 1] -= spend;
  ranks[slot] += spend;
  events.push({ type: 'sfx', sound: 'equip' });
  events.push({
    type: 'toast',
    text: before === 0 ? `Learned ${skill.name} (Lv.${ranks[slot]})!` : `${skill.name} upgraded to Lv.${ranks[slot]}!`,
    tone: 'epic',
    icon: skill.id,
  });
  return true;
}

export function addItemToInventory(player: PlayerState, itemId: string, qty = 1): void {
  const existing = player.inventory.find((e) => e.itemId === itemId);
  if (existing) existing.qty += qty;
  else player.inventory.push({ itemId, qty });
}

export function removeItemFromInventory(player: PlayerState, itemId: string, qty = 1): boolean {
  const idx = player.inventory.findIndex((e) => e.itemId === itemId);
  if (idx < 0 || player.inventory[idx].qty < qty) return false;
  player.inventory[idx].qty -= qty;
  if (player.inventory[idx].qty <= 0) {
    player.inventory.splice(idx, 1);
  }
  return true;
}

export function isItemEquipped(player: Readonly<PlayerState>, itemId: string): boolean {
  return wornSlotOf(player.equipped, itemId) !== null;
}

export function equipInventoryItem(player: PlayerState, itemId: string, events: SimEvent[]): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.category !== 'equipment' || !item.slot) return false;
  if (item.classReq && item.classReq !== player.className) {
    events.push({ type: 'toast', text: `${item.name} is exclusive to ${item.classReq}!`, tone: 'warn' });
    return false;
  }
  if (player.level < item.levelReq) {
    events.push({ type: 'toast', text: `Requires Lv.${item.levelReq} to equip ${item.name}`, tone: 'warn' });
    return false;
  }
  const worn = wornSlotOf(player.equipped, itemId);
  if (worn) return unequipSlot(player, worn, events);
  if (!player.inventory.some((e) => e.itemId === itemId)) return false;
  // Rings fill the first free ring holder; with all five full, the player takes one off on the paperdoll first.
  const target = equipTargetSlot(player.equipped, item);
  if (!target) {
    events.push({ type: 'toast', text: `All ${RING_SLOTS.length} ring slots are full. Click a worn ring on the paperdoll to take it off first.`, tone: 'warn' });
    return false;
  }

  // Keep equipped item in inventory list so the Equipment tab shows the `*` equipped badge cleanly!
  player.equipped[target] = itemId;
  if (item.slot === 'weapon') {
    player.weaponStars = Math.min(player.weaponStars, MAX_WEAPON_STARS);
  }
  recalcPlayerDerivedStats(player);
  events.push({ type: 'sfx', sound: 'equip' });
  events.push({ type: 'toast', text: `Equipped ${item.name}`, tone: 'info' });
  return true;
}

export function unequipSlot(player: PlayerState, slot: EquipSlot, events: SimEvent[]): boolean {
  const prev = player.equipped[slot];
  if (!prev) return false;
  player.equipped[slot] = null;
  recalcPlayerDerivedStats(player);
  events.push({ type: 'sfx', sound: 'equip' });
  return true;
}

export function useConsumableItem(
  player: PlayerState,
  itemId: string,
  map: GameMap,
  events: SimEvent[],
): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.category !== 'consumable' || !item.stats) return false;
  if (player.level < item.levelReq) {
    events.push({ type: 'toast', text: `Requires Lv.${item.levelReq} to use ${item.name}`, tone: 'warn' });
    return false;
  }
  const st = item.stats;
  if (st.cooldownRelief) {
    const { slot, seconds } = st.cooldownRelief;
    if (player.skillCooldowns[slot] <= 0) {
      events.push({ type: 'toast', text: `${getActiveClassSkills(player.className, player.jobTier)[slot].name} is already ready.`, tone: 'info' });
      return false;
    }
    if (!removeItemFromInventory(player, itemId)) return false;
    player.skillCooldowns[slot] = Math.max(0, player.skillCooldowns[slot] - seconds);
    events.push({ type: 'sfx', sound: 'potion' }, { type: 'toast', text: `Used ${item.name}`, tone: 'info' });
    return true;
  }

  // Town Return Scroll
  if (st.teleportTown) {
    if (!removeItemFromInventory(player, itemId, 1)) return false;
    player.travelAttack = player.pendingStrike = player.bufferedSkill = player.skyVolley = null;
    player.attackAnimTimer = player.beamTimer = 0;
    player.x = map.townSpawn.x;
    player.y = map.townSpawn.y + 0.1;
    player.z = map.townSpawn.z;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    events.push({ type: 'sfx', sound: 'magic' });
    events.push({ type: 'toast', text: 'Returned to Havenbrook Town!', tone: 'info' });
    return true;
  }

  // MapleStory-style Weapon Enhancement Scroll!
  if (st.scrollChance !== undefined) {
    if (!player.equipped.weapon) {
      events.push({ type: 'toast', text: 'Equip a weapon first before scrolling!', tone: 'warn' });
      return false;
    }
    if (player.weaponStars >= MAX_WEAPON_STARS) {
      events.push({ type: 'toast', text: `Weapon is already max ★+${MAX_WEAPON_STARS}!`, tone: 'warn' });
      return false;
    }
    if (!removeItemFromInventory(player, itemId, 1)) return false;
    if (Math.random() < st.scrollChance) {
      player.weaponStars += 1;
      events.push({ type: 'sfx', sound: 'level_up' });
      events.push({ type: 'toast', text: `Scroll Succeeded! Weapon is now ★+${player.weaponStars}!`, tone: 'epic' });
    } else {
      events.push({ type: 'sfx', sound: 'player_hit' });
      events.push({ type: 'toast', text: 'Scroll fizzled in a puff of smoke... weapon safe!', tone: 'warn' });
    }
    return true;
  }

  // Buff Pills & 2x EXP Coupon
  if (st.buffDuration) {
    if (!removeItemFromInventory(player, itemId, 1)) return false;
    if (st.buffAtk) player.atkBuffTimer = Math.max(player.atkBuffTimer, st.buffDuration);
    if (st.buffDef) player.defBuffTimer = Math.max(player.defBuffTimer, st.buffDuration);
    if (st.buffSpeed) player.speedBuffTimer = Math.max(player.speedBuffTimer, st.buffDuration);
    if (st.buffExpMult) player.expBuffTimer = itemId === 'nandino_five_minute_coupon'
      ? player.expBuffTimer + st.buffDuration : Math.max(player.expBuffTimer, st.buffDuration);
    recalcPlayerDerivedStats(player);
    events.push({ type: 'sfx', sound: 'potion' });
    events.push({ type: 'toast', text: `Activated ${item.name}!`, tone: 'epic' });
    return true;
  }

  // HP/MP Healing Potions & Snacks
  const hp = potionHealing(st, player.maxHp, 'hp');
  const mp = potionHealing(st, player.maxMp, 'mp');
  const needHp = hp > 0 && player.hp < player.maxHp;
  const needMp = mp > 0 && player.mp < player.maxMp;
  if (!needHp && !needMp) {
    events.push({ type: 'toast', text: 'HP & MP are already full!', tone: 'info' });
    return false;
  }
  if (!removeItemFromInventory(player, itemId, 1)) return false;
  player.hp = Math.min(player.maxHp, player.hp + hp);
  player.mp = Math.min(player.maxMp, player.mp + mp);
  events.push({ type: 'sfx', sound: 'potion' });
  events.push({ type: 'toast', text: `Used ${item.name}`, tone: 'info' });
  return true;
}

function potionHealing(stats: ItemStats, maximum: number, resource: 'hp' | 'mp'): number {
  if (resource === 'hp') return (stats.healHp ?? 0) + Math.round((stats.healHpFraction ?? 0) * maximum);
  return (stats.healMp ?? 0) + Math.round((stats.healMpFraction ?? 0) * maximum);
}

function quickPotion(player: PlayerState, map: GameMap, resource: 'hp' | 'mp', events: SimEvent[]): void {
  const maximum = resource === 'hp' ? player.maxHp : player.maxMp;
  const missing = maximum - player[resource];
  if (missing <= 0) return;
  let bestId: string | undefined;
  let bestHeal = 0;
  let bestPrice = Infinity;
  for (const entry of player.inventory) {
    const item = ITEM_BY_ID[entry.itemId];
    if (item?.category !== 'consumable' || !item.stats || item.levelReq > player.level) continue;
    const heal = potionHealing(item.stats, maximum, resource);
    if (heal <= 0) continue;
    const improves = bestHeal < missing ? heal > bestHeal : heal >= missing && heal < bestHeal;
    if (improves || (heal === bestHeal && item.price < bestPrice)) {
      bestId = item.id;
      bestHeal = heal;
      bestPrice = item.price;
    }
  }
  if (bestId) useConsumableItem(player, bestId, map, events);
  else events.push({ type: 'toast', text: `No usable ${resource.toUpperCase()} potions in your bag.`, tone: 'warn' });
}

export function buyShopItem(player: PlayerState, itemId: string, events: SimEvent[]): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item) return false;
  if (player.gold < item.price) {
    events.push({ type: 'toast', text: `Need ${item.price}G (have ${player.gold}G)`, tone: 'warn' });
    return false;
  }
  player.gold -= item.price;
  addItemToInventory(player, itemId, 1);
  events.push({ type: 'sfx', sound: 'coin' });
  events.push({ type: 'toast', text: `Bought ${item.name} (-${item.price}G)`, tone: 'loot' });
  return true;
}

export function sellInventoryItem(player: PlayerState, itemId: string, events: SimEvent[]): boolean {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.category === 'quest') return false;
  if (isItemEquipped(player, itemId)) {
    const entry = player.inventory.find((e) => e.itemId === itemId);
    if (!entry || entry.qty <= 1) {
      events.push({ type: 'toast', text: 'Unequip item before selling!', tone: 'warn' });
      return false;
    }
  }
  if (!removeItemFromInventory(player, itemId, 1)) return false;
  player.gold += item.sellValue;
  events.push({ type: 'sfx', sound: 'coin' });
  events.push({ type: 'toast', text: `Sold ${item.name} (+${item.sellValue}G)`, tone: 'info' });
  return true;
}

// ============================================================================
// MAPLESTORY QUEST SYSTEM HELPERS
// ============================================================================
export function getQuestCount(player: Readonly<PlayerState>, def: QuestDef, progress?: QuestProgress): number {
  if (progress?.status === 'completed') return def.requiredCount;
  if (def.objectiveType === 'equip_level') return Math.min(player.level, def.requiredCount);
  if (def.deliveryItemId) {
    const held = player.inventory.find(entry => entry.itemId === def.deliveryItemId)?.qty ?? 0;
    return Math.min(held, def.requiredCount);
  }
  // A one-time room boss can only die once: a hero who won that fight before taking the quest is credited.
  if (def.objectiveType === 'kill' && def.targetMob && player.journal?.clearedEncounters?.includes(def.targetMob)) {
    return def.requiredCount;
  }
  return progress?.count ?? 0;
}

export function getQuestRewards(def: QuestDef, className: PlayerClass) {
  const classItem = def.rewardByClass?.[className];
  return classItem ? [...(def.rewardItems ?? []), { itemId: classItem, qty: 1 }] : def.rewardItems ?? [];
}

export function getQuestStatus(player: Readonly<PlayerState>, questId: string): 'available' | 'active' | 'ready' | 'completed' | 'locked' {
  const def = QUEST_BY_ID[questId];
  if (!def) return 'locked';
  const prog = player.quests.find((q) => q.questId === questId);
  if (prog) {
    if (prog.status === 'completed') return 'completed';
    return getQuestCount(player, def, prog) >= def.requiredCount ? 'ready' : 'active';
  }
  if (player.level < def.minLevel) return 'locked';
  if (def.prereqQuestId) {
    const pre = player.quests.find((q) => q.questId === def.prereqQuestId);
    if (!pre || pre.status !== 'completed') return 'locked';
  }
  return 'available';
}

export function getNpcQuestMarker(player: Readonly<PlayerState>, npcId: string): 'ready' | 'available' | 'active' | null {
  let hasAvail = false;
  let hasActive = false;
  for (const q of QUESTS_BY_NPC[npcId] ?? []) {
    const st = getQuestStatus(player, q.id);
    if (st === 'ready') return 'ready';
    if (st === 'available') hasAvail = true;
    if (st === 'active') hasActive = true;
  }
  return hasAvail ? 'available' : hasActive ? 'active' : null;
}

export function acceptQuest(player: PlayerState, questId: string, events: SimEvent[]): boolean {
  if (getQuestStatus(player, questId) !== 'available') return false;
  const def = QUEST_BY_ID[questId];
  player.quests.push({
    questId,
    status: 'active',
    count: def.objectiveType === 'talk' ? 1 : 0,
  });
  events.push({ type: 'sfx', sound: 'npc_talk' });
  events.push({ type: 'toast', text: `Quest Accepted: ${questLabel(def)}`, tone: 'info' });
  return true;
}

export function completeQuest(player: PlayerState, questId: string, events: SimEvent[]): boolean {
  if (getQuestStatus(player, questId) !== 'ready') return false;
  const def = QUEST_BY_ID[questId];
  const prog = player.quests.find((q) => q.questId === questId);
  if (!prog) return false;
  if (def.deliveryItemId && !removeItemFromInventory(player, def.deliveryItemId, def.requiredCount)) return false;

  prog.count = def.requiredCount;
  prog.status = 'completed';
  player.gold += def.rewardGold;
  for (const reward of getQuestRewards(def, player.className)) {
    addItemToInventory(player, reward.itemId, reward.qty);
  }
  grantPlayerXp(player, def.rewardXp, events);
  events.push({ type: 'sfx', sound: 'level_up' });
  events.push({ type: 'toast', text: `Quest Complete: ${questLabel(def)}! (+${def.rewardXp} XP, +${def.rewardGold}G)`, tone: 'epic' });
  return true;
}

export function recordQuestKill(player: PlayerState, mobKind: MobKind, events: SimEvent[]): void {
  for (const prog of player.quests) {
    if (prog.status !== 'active') continue;
    const def = QUEST_BY_ID[prog.questId];
    if (!def || def.objectiveType !== 'kill' || def.targetMob !== mobKind) continue;
    if (prog.count < def.requiredCount) {
      prog.count += 1;
      if (prog.count === def.requiredCount) {
        events.push({ type: 'toast', text: `${questLabel(def)} complete. Return to the quest giver.`, tone: 'epic' });
      }
    }
  }
}

/** The gear a new hero of each class starts with (also previewed at character creation). */
export function starterEquipment(className: PlayerClass): { weapon: string; helmet: null; armor: string; boots: string; accessory: null } {
  return {
    weapon: className === 'Warrior' ? 'rusty_blade' : className === 'Mage' ? 'oak_wand' : 'hunting_bow',
    helmet: null,
    armor: className === 'Warrior' ? 'warrior_rags' : className === 'Mage' ? 'mage_rags' : 'archer_rags',
    boots: className === 'Warrior' ? 'warrior_rag_wraps' : className === 'Mage' ? 'mage_rag_wraps' : 'archer_rag_wraps',
    accessory: null,
  };
}

export function createInitialPlayer(
  map: GameMap,
  className: PlayerClass = 'Warrior',
  appearance: CharacterAppearance = DEFAULT_APPEARANCE,
): PlayerState {
  const { ap, baseMaxHp: startHp, baseMaxMp: startMp } = levelBudget(1, className);
  const { skillRanks, tierSp } = starterSkillTree();
  const { weapon: starterWeapon, armor: starterRags, boots: starterWraps } = starterEquipment(className);

  const player: PlayerState = {
    journal: restoreJournal(),
    id: 'local-hero',
    className,
    appearance: { ...appearance },
    socialRank: 'Unranked',
    bossKills: 0,
    totalKills: 0,
    gold: 60,
    level: 1,
    maxLevel: MAX_LEVEL,
    xp: 0,
    xpToNext: xpForNextLevel(1),
    ap,
    stats: startingStats(className),
    // The Lv.1 SP is already in the basic attack, so a new hero can fight at once.
    skillRanks,
    tierSp,
    jobTier: 1,
    dead: false,
    deathCause: '',
    respawnAvailableAt: 0,
    inWater: false,
    inLava: false,
    lavaTickTimer: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    chillTimer: 0,
    poisonTimer: 0,
    poisonTickTimer: 0,
    shockTimer: 0,
    weaponStars: 0,
    comboCount: 0,
    comboTimer: 0,
    expBuffTimer: 0,
    atkBuffTimer: 0,
    defBuffTimer: 0,
    speedBuffTimer: 0,
    hp: startHp,
    maxHp: startHp,
    baseMaxHp: startHp,
    mp: startMp,
    maxMp: startMp,
    baseMaxMp: startMp,
    bonusAtk: 0,
    bonusDef: 0,
    critChance: 0.05,
    moveSpeedBonus: 0,
    buffTimer: 0,
    regenTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    x: map.spawn.x,
    y: map.spawn.y,
    z: map.spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 0.32,
    facing: 'S',
    facingAngle: direction8ToAngle('S'),
    grounded: true,
    groundY: map.spawn.y,
    jumpsRemaining: 1,
    maxJumps: 1,
    doubleJumpAnimTimer: 0,
    animState: 'idle',
    animTime: 0,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    skillCooldowns: [0, 0, 0, 0],
    attackAnimTimer: 0,
    attackAnimDuration: 0.18,
    lastSkillSlot: 0,
    pendingStrike: null,
    bufferedSkill: null,
    travelAttack: null,
    leapSlamAttack: null,
    skyVolley: null,
    guardBuffTimer: 0,
    beamTimer: 0,
    beamAngle: 0,
    beamMpAccum: 0,
    mountState: 'none',
    mountAnimTimer: 0,
    townTeleportCooldown: 0,
    lastAttackStyle: 'normal',
    lastAttackAngle: direction8ToAngle('S'),
    cameraLockTimer: 0,
    inventory: [
      { itemId: starterWeapon, qty: 1 },
      { itemId: starterRags, qty: 1 },
      { itemId: starterWraps, qty: 1 },
      { itemId: 'hp_pot_s', qty: 3 },
      { itemId: 'mp_pot_s', qty: 2 },
      { itemId: 'apple_snack', qty: 3 },
      { itemId: 'return_scroll', qty: 2 },
      { itemId: 'q_elder_seal', qty: 1 },
    ],
    equipped: { ...emptyGear(), weapon: starterWeapon, armor: starterRags, boots: starterWraps },
    quests: [{ questId: 'q_first_steps', status: 'active', count: 1 }],
  };
  // The Path of Sigma starts the moment a new hero spawns.
  syncMainLine(player, []);
  recalcPlayerDerivedStats(player);
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  return player;
}

export function grantPlayerXp(player: PlayerState, rawAmount: number, events: SimEvent[]): void {
  if (player.level >= player.maxLevel || rawAmount <= 0) return;
  const expMult = (player.expBuffTimer > 0 ? 2 : 1) * (1 + Math.min(0.5, Math.floor(player.comboCount / 3) * 0.1));
  const amount = Math.round(rawAmount * expMult);
  player.xp += amount;
  const oldRank = player.socialRank;
  while (player.level < player.maxLevel && player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    player.ap += AP_PER_LEVEL;
    // This level's SP goes to the job pools by the earning rule (progression.ts tierSpBudget).
    const spBefore = tierSpBudget(player.level - 1);
    const spAfter = tierSpBudget(player.level);
    const spGains: string[] = [];
    for (let t = 0; t < 4; t++) {
      const gain = spAfter[t] - spBefore[t];
      if (gain <= 0) continue;
      player.tierSp[t] += gain;
      spGains.push(`+${gain} SP (${['1st', '2nd', '3rd', '4th'][t]} Job${t >= maxJobTierForLevel(player.level) ? ', banked' : ''})`);
    }
    player.baseMaxHp += HP_PER_LEVEL;
    player.baseMaxMp += MP_PER_LEVEL;
    recalcPlayerDerivedStats(player);
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.xpToNext = xpForNextLevel(player.level);
    events.push({ type: 'sfx', sound: 'level_up' });
    events.push({ type: 'level_up', level: player.level, x: player.x, y: player.y + 1.4, z: player.z });
    events.push({ type: 'toast', text: `LEVEL ${player.level}! +${AP_PER_LEVEL} AP${spGains.length ? ', ' + spGains.join(', ') : ''}!`, tone: 'epic' });
    if (player.level === 4) {
      events.push({ type: 'toast', text: 'Skill 2 can be learned! Put a skill point into it in [K], then press [L / RMB].', tone: 'epic' });
    }
    if (player.level === 7) {
      events.push({ type: 'toast', text: 'Skill 3 can be learned! Put a skill point into it in [K], then press [2].', tone: 'epic' });
    }
    if (player.level === DOUBLE_JUMP_LEVEL) {
      events.push({ type: 'toast', text: 'Double Jump unlocked & the Ultimate Skill [3] can be learned in [K]!', tone: 'epic', icon: 'double_jump' });
    }
    // A new job tier opens with its own SP pool; its skills stay locked until points go in, and the tier is
    // activated from [K] once its basic attack is learned (so the hero is never left without an attack).
    if (player.level === SECOND_JOB_LEVEL) {
      events.push({ type: 'toast', text: '2nd Arch Sigma Skills unlocked! Put 2nd Job SP into them in [K], then activate the tier.', tone: 'epic' });
    }
    if (player.level === THIRD_JOB_LEVEL) {
      events.push({ type: 'toast', text: '3rd Arch Sigma Skills unlocked! Put 3rd Job SP into them in [K], then activate the tier.', tone: 'epic' });
    }
  }
  if (player.level >= player.maxLevel) player.xp = 0;
  recalcPlayerDerivedStats(player);
  if (player.socialRank !== oldRank) {
    events.push({ type: 'rank_up', rank: player.socialRank, x: player.x, y: player.y + 1.8, z: player.z });
    events.push({ type: 'toast', text: `Social Hierarchy Rank Up: ${player.socialRank}!`, tone: 'epic' });
  }
}

export function respawnSecondsRemaining(player: Readonly<PlayerState>, now = performance.now()): number {
  return player.dead ? Math.max(0, Math.ceil((player.respawnAvailableAt - now) / 1000)) : 0;
}

export function triggerPlayerDeath(player: PlayerState, cause: string, events: SimEvent[]): void {
  if (player.dead) return;
  player.hp = 0;
  player.dead = true;
  player.deathCause = cause;
  player.respawnAvailableAt = performance.now() + RESPAWN_DELAY_MS;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.pendingStrike = null;
  player.bufferedSkill = null;
  player.travelAttack = null;
  player.leapSlamAttack = null;
  player.inferno = undefined;
  player.skyVolley = null;
  player.beamTimer = 0;
  if (player.guardBuffTimer > 0) {
    player.guardBuffTimer = 0;
    recalcPlayerDerivedStats(player);
    player.hp = 0;
  }
  player.mountState = 'none';
  player.mountAnimTimer = 0;
  player.comboCount = 0;
  player.burnTimer = 0;
  player.chillTimer = 0;
  player.poisonTimer = 0;
  player.poisonTickTimer = 0;
  player.shockTimer = 0;
  player.inLava = false;
  events.push({ type: 'player_died', cause });
}

export function respawnPlayer(player: PlayerState, map: GameMap, events: SimEvent[]): void {
  player.dead = false;
  player.deathCause = '';
  player.respawnAvailableAt = 0;
  player.pendingStrike = player.bufferedSkill = null;
  player.travelAttack = null;
  player.leapSlamAttack = null;
  player.inferno = undefined;
  player.skyVolley = null;
  player.beamTimer = 0;
  player.mountState = 'none';
  player.mountAnimTimer = 0;
  player.maxJumps = getMaxJumpsForLevel(player.level);
  player.jumpsRemaining = player.maxJumps;
  player.x = map.spawn.x;
  player.y = map.spawn.y + 0.2;
  player.z = map.spawn.z;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  player.comboCount = 0;
  player.burnTimer = 0;
  player.chillTimer = 0;
  player.poisonTimer = 0;
  player.poisonTickTimer = 0;
  player.shockTimer = 0;
  player.inLava = false;
  player.inWater = false;
  player.invulnTimer = 1.6;
  events.push({ type: 'sfx', sound: 'magic' });
  events.push({ type: 'toast', text: 'Respawned in Training Meadow!', tone: 'info' });
}

export function applyHazardDamage(
  player: PlayerState,
  amount: number,
  cause: string,
  events: SimEvent[],
): void {
  if (player.dead) return;
  const dmg = Math.max(1, Math.round(amount));
  player.hp = Math.max(0, player.hp - dmg);
  player.hitFlashTimer = 0.16;
  events.push({ type: 'sfx', sound: 'player_hit' });
  events.push({ type: 'player_hit', x: player.x, y: player.y + 1.15, z: player.z, damage: dmg, respawned: player.hp <= 0 });
  if (player.hp <= 0) {
    triggerPlayerDeath(player, cause, events);
  }
}

export function applyLaserKnockback(
  player: PlayerState,
  map: GameMap,
  guardX: number,
  guardY: number,
  guardZ: number,
  events: SimEvent[],
): void {
  if (player.dead) return;
  // Direction opposite to the laser beam (from guard toward player -> pushes player away!)
  const dx = player.x - guardX;
  const dz = player.z - guardZ;
  const len = Math.hypot(dx, dz) || 1;
  const pushX = dx / len;
  const pushZ = dz / len;

  events.push({ type: 'sfx', sound: 'lightning' });
  events.push({
    type: 'alien_laser',
    x1: guardX,
    y1: guardY,
    z1: guardZ,
    x2: player.x,
    y2: player.y + 0.85,
    z2: player.z,
  });
  events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.7, z: player.z, radius: 1.8, color: 0xff3df2 });

  // 25% of player's Max HP damage + Plasma Shock debuff!
  const dmg = Math.max(1, Math.round(player.maxHp * 0.25));
  player.shockTimer = Math.max(player.shockTimer, 4.0);
  applyHazardDamage(player, dmg, 'Blasted by Xenon Border Laser Guard', events);
  if (player.dead) return;

  // Knock player back ~5 player sizes (~3.4 world units) smoothly in the opposite direction!
  const pushDist = 3.4;
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const nx = player.x + pushX * (pushDist / steps);
    const nz = player.z + pushZ * (pushDist / steps);
    const res = resolveEntityPosition(map, nx, nz, player.y + 0.2, player.radius, AUTO_STEP_HEIGHT, true);
    player.x = res.x;
    player.z = res.z;
  }
  player.vx = pushX * 7.5;
  player.vz = pushZ * 7.5;
  player.vy = 4.2;
  player.grounded = false;
  events.push({ type: 'toast', text: '⚡ Xenon Border Guard Laser! (-25% HP · Keep Back!)', tone: 'warn' });
}

export function damagePlayer(
  player: PlayerState,
  _map: GameMap,
  rawDamage: number,
  knockDirX: number,
  knockDirZ: number,
  events: SimEvent[],
  cause = 'Slain in combat',
  debuff?: 'chill' | 'poison' | 'burn' | 'shock',
): void {
  if (player.dead || player.invulnTimer > 0 || (!player.journal.roomId && inBrineglassTown(player.x, player.z))) return;
  resetUnhurtHunt(player.journal);

  const rawDef = player.bonusDef + (player.buffTimer > 0 ? 3 : 0) + (player.defBuffTimer > 0 ? 5 : 0);
  const totalDef = player.shockTimer > 0 ? Math.floor(rawDef * 0.8) : rawDef;
  // Smooth MapleStory-style armor mitigation curve
  const footing = player.activeGearSet === 'breakwater' && player.grounded ? 0.82 : 1;
  const mitigated = Math.max(1, Math.round(rawDamage * footing * (100 / (100 + totalDef * 7))));
  player.hp = Math.max(0, player.hp - mitigated);
  player.invulnTimer = 0.62;
  player.hitFlashTimer = 0.22;
  if (debuff === 'chill') player.chillTimer = Math.max(player.chillTimer, 3.5);
  else if (debuff === 'poison') player.poisonTimer = Math.max(player.poisonTimer, 4.0);
  else if (debuff === 'burn') player.burnTimer = Math.max(player.burnTimer, 3.0);
  else if (debuff === 'shock') player.shockTimer = Math.max(player.shockTimer, 4.0);
  player.vx = knockDirX * 4.0;
  player.vz = knockDirZ * 4.0;
  if (player.grounded) {
    player.vy = 2.4;
    player.grounded = false;
  }

  const died = player.hp <= 0;
  events.push({ type: 'sfx', sound: 'player_hit' });
  events.push({ type: 'player_hit', x: player.x, y: player.y + 1.15, z: player.z, damage: mitigated, respawned: died });

  if (died) {
    triggerPlayerDeath(player, cause, events);
  }
}

/** Rolls one hit in [min, max] with the hero's crit chance (×1.45 on a crit). */
export function rollPlayerDamage(player: Readonly<PlayerState>, min: number, max: number): { dmg: number; isCrit: boolean } {
  return rollDamage(player, min, max);
}

function rollDamage(player: Readonly<PlayerState>, min: number, max: number): { dmg: number; isCrit: boolean } {
  let dmg = min + Math.floor(Math.random() * (max - min + 1));
  const isCrit = Math.random() < player.critChance;
  if (isCrit) dmg = Math.round(dmg * 1.45);
  return { dmg, isCrit };
}

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

export function onMobKilledByPlayer(player: PlayerState, mob: MobState, events: SimEvent[]): void {
  // Healing pillars and boss-summoned adds give no kill credit (adds can be re-summoned).
  if (mob.kind === 'healing_pillar' || mob.summonerId) return;
  player.totalKills += 1;
  player.comboCount += 1;
  recordFieldKill(player, mob, mob.fieldZoneId ?? getZoneInfoAt(mob.x, mob.z).id, events);
  player.comboTimer = 6.5;
  recordQuestKill(player, mob.kind, events);
  if (mob.isBoss) {
    player.bossKills += 1;
    const prevRank = player.socialRank;
    recalcPlayerDerivedStats(player);
    if (player.socialRank !== prevRank) {
      events.push({ type: 'rank_up', rank: player.socialRank, x: player.x, y: player.y + 1.8, z: player.z });
    }
  }
}

function applyConeHit(
  player: PlayerState,
  map: GameMap,
  mobs: MobState[],
  drops: WorldDrop[],
  slashAngle: number,
  reach: number,
  halfArc: number,
  minDmg: number,
  maxDmg: number,
  isFlaming: boolean,
  events: SimEvent[],
  hitLines = 1,
  flinch = true,
  onMobHit?: (mob: MobState, nx: number, nz: number) => void,
): void {
  const dirX = Math.cos(slashAngle);
  const dirZ = Math.sin(slashAngle);

  for (const prop of getTrainingDummies(map)) {
    const dx = prop.x - player.x;
    const dz = prop.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= reach + prop.halfWidth * 0.35 && Math.abs(prop.baseY - player.y) < 1.35) {
      if (dist < 0.4 || (dx * dirX + dz * dirZ) / dist >= Math.cos(halfArc)) {
        const nx = dist > 0.001 ? dx / dist : dirX;
        const nz = dist > 0.001 ? dz / dist : dirZ;
        for (let line = 0; line < hitLines; line++) {
          const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
          if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
          events.push({
            type: 'dummy_hit',
            propId: prop.id,
            x: prop.x + (line - (hitLines - 1) / 2) * 0.14,
            y: prop.baseY + prop.height + line * 0.28,
            z: prop.z,
            damage: dmg,
            hitDirX: nx,
            hitDirZ: nz,
            isCrit,
            isFlaming,
          });
        }
      }
    }
  }

  for (const mob of mobs) {
    if (!mob.alive) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= reach + mob.radius * 0.35 && Math.abs(mob.y - player.y) < 1.5) {
      if (dist < 0.42 || (dx * dirX + dz * dirZ) / dist >= Math.cos(halfArc)) {
        const nx = dist > 0.001 ? dx / dist : dirX;
        const nz = dist > 0.001 ? dz / dist : dirZ;
        for (let line = 0; line < hitLines; line++) {
          if (!mob.alive) break;
          const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
          if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
          const prevLen = events.length;
          const killed = damageMob(mob, dmg, nx, nz, isFlaming, isCrit, drops, events, flinch);
          // Stagger multi-line floating damage vertically so all lines read cleanly!
          if (line > 0) {
            for (let ei = prevLen; ei < events.length; ei++) {
              const ev = events[ei];
              if (ev.type === 'mob_hit') {
                ev.y += line * 0.32;
                ev.x += (line % 2 === 0 ? -1 : 1) * 0.14;
              }
            }
          }
          if (killed) onMobKilledByPlayer(player, mob, events);
        }
        if (onMobHit && mob.alive) onMobHit(mob, nx, nz);
      }
    }
  }
}

/** Rolls `lines` hits on one training dummy, stacking the floating numbers. */
function hitDummyLines(
  player: PlayerState, prop: ReturnType<typeof getTrainingDummies>[number], lines: number,
  minDmg: number, maxDmg: number, nx: number, nz: number, isFlaming: boolean, events: SimEvent[],
): void {
  for (let line = 0; line < lines; line++) {
    const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
    if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
    events.push({
      type: 'dummy_hit', propId: prop.id,
      x: prop.x + (line - (lines - 1) / 2) * 0.14, y: prop.baseY + prop.height + line * 0.28, z: prop.z,
      damage: dmg, hitDirX: nx, hitDirZ: nz, isCrit, isFlaming,
    });
  }
}

/** Rolls `lines` hits on one mob with staggered floating numbers and normal kill credit. */
function hitMobLines(
  player: PlayerState, mob: MobState, lines: number, minDmg: number, maxDmg: number,
  nx: number, nz: number, isFlaming: boolean, drops: WorldDrop[], events: SimEvent[], flinch = true,
): void {
  for (let line = 0; line < lines; line++) {
    if (!mob.alive) break;
    const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
    if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
    const prevLen = events.length;
    const killed = damageMob(mob, dmg, nx, nz, isFlaming, isCrit, drops, events, flinch);
    if (line > 0) {
      for (let ei = prevLen; ei < events.length; ei++) {
        const ev = events[ei];
        if (ev.type === 'mob_hit') {
          ev.y += line * 0.32;
          ev.x += (line % 2 === 0 ? -1 : 1) * 0.14;
        }
      }
    }
    if (killed) onMobKilledByPlayer(player, mob, events);
  }
}

/** Hits everything inside a straight band `halfWidth` wide running `reach` metres ahead (thrusts, the Mage beam). */
function applyLineHit(
  player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], angle: number, reach: number,
  halfWidth: number, minDmg: number, maxDmg: number, isFlaming: boolean, events: SimEvent[], hitLines = 1,
): void {
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  for (const prop of getTrainingDummies(map)) {
    const dx = prop.x - player.x;
    const dz = prop.z - player.z;
    const along = dx * dirX + dz * dirZ;
    const side = Math.abs(dx * dirZ - dz * dirX);
    if (along >= -0.3 && along <= reach + prop.halfWidth * 0.35 && side <= halfWidth + prop.halfWidth * 0.35
      && Math.abs(prop.baseY - player.y) < 1.35) {
      hitDummyLines(player, prop, hitLines, minDmg, maxDmg, dirX, dirZ, isFlaming, events);
    }
  }
  for (const mob of mobs) {
    if (!mob.alive) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    const along = dx * dirX + dz * dirZ;
    const side = Math.abs(dx * dirZ - dz * dirX);
    if (along >= -0.3 && along <= reach + mob.radius * 0.35 && side <= halfWidth + mob.radius * 0.6
      && Math.abs(mob.y - player.y) < 1.5) {
      hitMobLines(player, mob, hitLines, minDmg, maxDmg, dirX, dirZ, isFlaming, drops, events);
    }
  }
}

/** Hits everything within `radius` of (cx, cz) (Iron Bastion shockwave, Skyfall ring, Inferno Pulse). */
function applyCircleHit(
  player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], cx: number, cz: number, cy: number,
  radius: number, minDmg: number, maxDmg: number, isFlaming: boolean, events: SimEvent[], hitLines: number, dyLimit: number,
): void {
  for (const prop of getTrainingDummies(map)) {
    const dx = prop.x - cx;
    const dz = prop.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist <= radius + prop.halfWidth * 0.35 && Math.abs(prop.baseY - cy) < dyLimit) {
      hitDummyLines(player, prop, hitLines, minDmg, maxDmg, dist > 0.01 ? dx / dist : 1, dist > 0.01 ? dz / dist : 0, isFlaming, events);
    }
  }
  for (const mob of mobs) {
    if (!mob.alive) continue;
    const dx = mob.x - cx;
    const dz = mob.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist <= radius + mob.radius * 0.35 && Math.abs(mob.y - cy) < dyLimit) {
      hitMobLines(player, mob, hitLines, minDmg, maxDmg, dist > 0.01 ? dx / dist : 1, dist > 0.01 ? dz / dist : 0, isFlaming, drops, events);
    }
  }
}

/** Tidal Surge: hits and shoves everything the drawn wave covers (inTidalWave), padded by the target's body. */
function applyTidalHit(
  player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], angle: number,
  minDmg: number, maxDmg: number, events: SimEvent[], hitLines: number,
): void {
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  for (const prop of getTrainingDummies(map)) {
    if (Math.abs(prop.baseY - player.y) < 1.35 && inTidalWave(prop.x - player.x, prop.z - player.z, angle, prop.halfWidth * 0.6)) {
      hitDummyLines(player, prop, hitLines, minDmg, maxDmg, dirX, dirZ, false, events);
    }
  }
  for (const mob of mobs) {
    if (!mob.alive || Math.abs(mob.y - player.y) >= 1.5) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    if (!inTidalWave(dx, dz, angle, mob.radius * 0.6)) continue;
    // Shove along the wave's travel, fanning out with the wedge.
    const dist = Math.hypot(dx, dz);
    const nx = dist > 0.001 ? dx / dist : dirX;
    const nz = dist > 0.001 ? dz / dist : dirZ;
    hitMobLines(player, mob, hitLines, minDmg, maxDmg, nx, nz, false, drops, events, false);
    if (mob.alive) shoveMob(mob, nx, nz, TIDAL_PUSH_DISTANCE);
  }
}

/** Ricochet Comet Arrow: the enemy nearest the aim line within reach and 60° of the aim, or null. */
function pickCometTarget(player: PlayerState, mobs: MobState[], angle: number, reach: number): MobState | null {
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  let best: MobState | null = null;
  let bestScore = Infinity;
  for (const mob of mobs) {
    if (!mob.alive || mob.kind === 'healing_pillar' || Math.abs(mob.y - player.y) > 3) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > reach + mob.radius || dist < 0.01) continue;
    const along = dx * dirX + dz * dirZ;
    if (along < dist * 0.5) continue; // outside the 60° aim cone
    const score = Math.abs(dx * dirZ - dz * dirX) + dist * 0.15;
    if (score < bestScore) {
      bestScore = score;
      best = mob;
    }
  }
  return best;
}

/** Skills that land as three quick pulses instead of one strike. */
function isPulseSkill(skill: SkillDef): boolean {
  return skill.id === 'w2_solar_cleave' || skill.id === 'w3_inferno_cleave' || skill.kind === 'rapid_thrust' || skill.kind === 'arrow_burst';
}

/** Seconds between pulses of a pulse skill. */
function pulseInterval(skill: SkillDef): number {
  return skill.kind === 'rapid_thrust' ? 0.08 : skill.kind === 'arrow_burst' ? 0.06 : 0.115;
}

/** Twin Wing Scissor: seconds of follow-through pose after the swords shear shut. */
export const WING_FOLLOW_THROUGH = 0.24;
/**
 * Twin Wing Scissor: while the swords charge, the attack line tracks the live cursor (or, with no cursor, the hero's
 * facing). lastAttackAngle drives the hero sprite, the orbiting swords and the strike itself, so the shear and its hit
 * cone both go where the cursor is on the release tick.
 */
function steerWingCharge(player: PlayerState, strike: NonNullable<PlayerState['pendingStrike']>, input: InputState): void {
  if (player.className !== 'Warrior') return;
  const skill = getActiveClassSkills(player.className, strike.tier ?? player.jobTier)[player.lastSkillSlot];
  if (skill?.kind !== 'wing_scissor') return;
  const aim = input.cursorAim;
  if (!aim) {
    player.lastAttackAngle = player.facingAngle;
    return;
  }
  const dx = aim.x - player.x;
  const dz = aim.z - player.z;
  if (Math.hypot(dx, dz) <= 0.05) return;
  const angle = Math.atan2(dz, dx);
  player.lastAttackAngle = angle;
  player.facingAngle = angle;
  player.facing = vectorToDirection8((dx - dz) * Math.SQRT1_2, (dx + dz) * Math.SQRT1_2, player.facing);
}

/** The beam stays lit this long after the last held frame, so multi-tick frames never flicker it. */
const BEAM_GRACE = 0.12;

function beginSkill(player: PlayerState, skill: SkillDef, angle: number, aim: InputState['aimWorld']): void {
  const { min, max } = getScaledSkillDamage(skill, player);

  player.mp -= skill.mpCost;
  if (player.activeGearSet === 'sounding' && skill.kind === 'blink') {
    player.mp = Math.min(player.maxMp, player.mp + Math.round(player.maxMp * 0.06));
  }
  if (player.activeGearSet === 'meridian' && skill.kind === 'warcry_aoe') {
    player.skillCooldowns[1] = Math.max(0, player.skillCooldowns[1] - 2);
    player.skillCooldowns[2] = Math.max(0, player.skillCooldowns[2] - 2);
  }
  player.skillCooldowns[skill.slot] = getEffectiveSkillCooldown(skill, skillRankOf(player, skill), player.stats.cdr);
  player.lastSkillSlot = skill.slot;
  const pulses = isPulseSkill(skill);
  const wing = skill.kind === 'wing_scissor';
  player.attackAnimTimer = pulses && skill.slot === 1 ? .45 : wing ? WING_CHARGE_TIME + WING_FOLLOW_THROUGH : skill.slot === 0 ? .24 : .38;
  player.attackAnimDuration = player.attackAnimTimer;
  player.lastAttackAngle = angle;
  const contact = player.className === 'Archer' ? 0.56 : 0.32;
  // Inferno Pulse goes off on the next tick, centred on where the hero stood when it was cast.
  const delay = wing
    ? WING_CHARGE_TIME
    : skill.kind === 'fire_pulse'
      ? 0
      : pulses
        ? (skill.kind === 'rapid_thrust' ? .05 : skill.kind === 'arrow_burst' ? player.attackAnimDuration * contact : .085)
        : player.attackAnimDuration * contact;
  player.pendingStrike = { min, max, delay, pulse: pulses ? 0 : undefined, tier: skill.tier ?? 1 };
  if (skill.kind === 'fire_pulse') {
    player.pendingStrike.tx = player.x;
    player.pendingStrike.tz = player.z;
  }
  if (skill.kind === 'sky_volley') {
    // Ground target: the cursor if there is one (clamped to reach), else a point straight ahead at full reach.
    let tx = player.x + Math.cos(angle) * skill.reach;
    let tz = player.z + Math.sin(angle) * skill.reach;
    if (aim) {
      const dx = aim.x - player.x;
      const dz = aim.z - player.z;
      const d = Math.hypot(dx, dz);
      const k = d > skill.reach ? skill.reach / d : 1;
      tx = player.x + dx * k;
      tz = player.z + dz * k;
    }
    player.pendingStrike.tx = tx;
    player.pendingStrike.tz = tz;
  }
}

/** One pulse of a pulse skill (triple cleaves, Tempest Thrust, Storm Burst Shot). */
function releasePulse(player: PlayerState, skill: SkillDef, pulse: number, map: GameMap, mobs: MobState[], drops: WorldDrop[],
  projectiles: ProjectileState[], min: number, max: number, events: SimEvent[]): void {
  events.push({type:'cast_art',id:skill.id,x:player.x,y:player.y+.56+pulse*.08,z:player.z,angle:player.lastAttackAngle+(pulse-1)*.12,reach:skill.reach});
  if (skill.kind === 'rapid_thrust') {
    const a = player.lastAttackAngle + [0, -.04, .04][pulse];
    player.lastAttackStyle = 'normal';
    events.push({ type: 'sfx', sound: 'slash' });
    events.push({ type: 'thrust', x: player.x, y: player.y + .62 + (pulse - 1) * .08, z: player.z, angle: a, reach: skill.reach });
    applyLineHit(player, map, mobs, drops, a, skill.reach, .7, min, max, false, events, 1);
    return;
  }
  if (skill.kind === 'arrow_burst') {
    const a = player.lastAttackAngle + [0, -.02, .02][pulse];
    player.lastAttackStyle = 'arrow';
    events.push({ type: 'sfx', sound: 'arrow' });
    const { dmg } = rollDamage(player, min, max);
    projectiles.push({
      id: `proj_${projCounter++}`,
      fromPlayer: true,
      style: 'flame_arrow',
      x: player.x + Math.cos(a) * 0.5,
      y: player.y + 0.72,
      z: player.z + Math.sin(a) * 0.5,
      vx: Math.cos(a) * 17.0,
      vz: Math.sin(a) * 17.0,
      damage: dmg,
      radius: 0.36,
      splashRadius: 0,
      life: 0,
      maxLife: 0.85 * 0.6,
      hitIds: new Set(),
    });
    return;
  }
  // Triple cleave: Solar (tier 2) or Inferno (tier 3: 15% more reach and arc, plus an ember storm).
  const angle = player.lastAttackAngle + [0, -.12, .12][pulse];
  const enhanced = skill.tier === 3;
  player.lastAttackStyle = 'flaming';
  events.push({ type: 'sfx', sound: 'flaming_slash' });
  events.push({ type: 'flaming_slash', x: player.x, y: player.y + .54 + pulse * .12, z: player.z, angle, reach: skill.reach });
  if (enhanced) events.push({ type: 'ember_storm', x: player.x, y: player.y + .6 + pulse * .12, z: player.z, angle, reach: skill.reach });
  applyConeHit(player, map, mobs, drops, angle, skill.reach, (68 * (enhanced ? 1.15 : 1)) * Math.PI / 180, min, max, true, events, 1);
}

let summonCounter = 0;

function releaseSkill(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[],
  projectiles: ProjectileState[], summons: SummonState[],
  strike: NonNullable<PlayerState['pendingStrike']>, events: SimEvent[]): void {
  const { min, max } = strike;
  const skill = getActiveClassSkills(player.className, strike.tier ?? player.jobTier)[player.lastSkillSlot];
  const evolved = (skill.tier ?? 1) >= 2;
  const hitLines = skill.hitLines ?? 1;
  const angle = player.lastAttackAngle;
  const dirX = Math.cos(angle), dirZ = Math.sin(angle);
  if (!['wing_scissor','tidal_wave','summon_spirit','fire_pulse'].includes(skill.kind)) {
    events.push({type:'cast_art',id:skill.id,x:player.x,y:player.y+.38,z:player.z,angle,reach:skill.reach});
  }
  switch (skill.kind) {
    case 'melee':
      player.lastAttackStyle = evolved ? 'flaming' : 'normal';
      events.push({ type: 'sfx', sound: 'slash' });
      events.push({ type: 'slash', x: player.x, y: player.y + 0.65, z: player.z, angle, reach: skill.reach });
      if (evolved) {
        events.push({ type: 'aoe_burst', x: player.x + dirX * 1.4, y: player.y + 0.55, z: player.z + dirZ * 1.4, radius: 1.5, color: 0xff6b6b });
      }
      applyConeHit(player, map, mobs, drops, angle, skill.reach, ((evolved ? 64 : 56) * Math.PI) / 180, min, max, evolved, events, hitLines);
      break;
    case 'flaming_melee':
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'flaming_slash', x: player.x, y: player.y + 0.65, z: player.z, angle, reach: skill.reach });
      if (evolved) {
        events.push({ type: 'aoe_burst', x: player.x + dirX * 2.3, y: player.y + 0.5, z: player.z + dirZ * 2.3, radius: 2.6, color: 0xff922b });
      }
      applyConeHit(player, map, mobs, drops, angle, skill.reach, ((evolved ? 78 : 68) * Math.PI) / 180, min, max, true, events, hitLines);
      break;
    case 'dash_melee': {
      // Modified Warrior Leap-Slash: high-arc jump toward cursor, unleashing a massive circular slash upon landing!
      player.lastAttackStyle = 'flaming';
      player.travelAttack = null;
      const leapVy = evolved ? 10.6 : 9.4;
      const leapSpeed = evolved ? 12.2 : 10.4;
      player.vy = leapVy;
      player.vx = dirX * leapSpeed;
      player.vz = dirZ * leapSpeed;
      player.grounded = false;
      player.leapSlamAttack = {
        dx: dirX,
        dz: dirZ,
        angle,
        min,
        max,
        radius: evolved ? 4.4 : 3.4,
        hitLines: evolved ? 2 : 1,
        evolved,
        speed: leapSpeed,
      };
      events.push({ type: 'sfx', sound: 'jump' });
      events.push({ type: 'jumped', x: player.x, y: player.y, z: player.z });
      break;
    }
    case 'warcry_aoe':
      player.lastAttackStyle = 'flaming';
      player.buffTimer = evolved ? 10.0 : 8.0;
      events.push({ type: 'sfx', sound: 'boss_roar' });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.35, z: player.z, radius: skill.reach, color: evolved ? 0xff4500 : 0xffd166 });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.55, z: player.z, radius: skill.reach * 0.65, color: 0xfff3b0 });
      events.push({ type: 'flaming_slash', x: player.x, y: player.y + 0.65, z: player.z, angle, reach: skill.reach * 0.85 });
      events.push({ type: 'toast', text: `${skill.name}! +4 ATK & +3 DEF for ${evolved ? 10 : 8}s`, tone: 'epic' });
      applyConeHit(player, map, mobs, drops, angle, skill.reach, Math.PI, min, max, true, events, hitLines);
      break;
    case 'projectile':
    case 'fireball': {
      const isFire = skill.kind === 'fireball';
      player.lastAttackStyle = isFire ? 'flaming' : 'magic';
      events.push({ type: 'sfx', sound: isFire ? 'flaming_slash' : 'magic' });
      const speed = isFire ? (evolved ? 12.2 : 10.5) : evolved ? 15.5 : 13.5;
      const spreadAngles = !isFire && evolved ? [-0.08, 0.08] : [0];
      for (const off of spreadAngles) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: `proj_${projCounter++}`,
          fromPlayer: true,
          style: isFire ? 'fireball' : 'arcane_bolt',
          x: player.x + Math.cos(a) * 0.55,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.55,
          vx: Math.cos(a) * speed,
          vz: Math.sin(a) * speed,
          damage: dmg,
          radius: isFire ? (evolved ? 0.64 : 0.48) : evolved ? 0.4 : 0.32,
          splashRadius: isFire ? (evolved ? 3.5 : 2.2) : evolved ? 1.1 : 0,
          life: 0,
          maxLife: (evolved ? 1.0 : 0.85) * (isRangedBasicSkill(skill) ? 0.6 : 1),
          hitIds: new Set(),
        });
      }
      break;
    }
    case 'blink': {
      // Mage Cursor Blink: teleports toward cursor and emanates a freezing frost aura wave at arrival (1s freeze/slow)!
      player.lastAttackStyle = 'magic';
      const fromX = player.x;
      const fromZ = player.z;
      events.push({ type: 'sfx', sound: 'magic' });
      events.push({ type: 'camera_lock', duration: 0.24 });
      for (let i = 0; i < 12; i++) {
        const nx = player.x + dirX * (skill.reach / 12);
        const nz = player.z + dirZ * (skill.reach / 12);
        if (!isPositionBlocked(map, nx, nz, player.y + 0.2, player.radius, AUTO_STEP_HEIGHT, true)) {
          player.x = nx;
          player.z = nz;
        } else break;
      }
      const freezeRadius = evolved ? 4.4 : 3.4;
      events.push({ type: 'dash_blink', fromX, fromZ, toX: player.x, toZ: player.z, y: player.y + 0.5, color: 0x74d7ff });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.35, z: player.z, radius: freezeRadius, color: 0x64dfdf });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.5, z: player.z, radius: freezeRadius * 0.65, color: 0xe0fbff });
      // Freeze & slow all surrounding mobs for 1.0 second + deal frost wave damage!
      for (const mob of mobs) {
        if (!mob.alive) continue;
        const dist = Math.hypot(mob.x - player.x, mob.z - player.z);
        if (dist <= freezeRadius + mob.radius * 0.35 && Math.abs(mob.y - player.y) < 2.2) {
          mob.freezeTimer = Math.max(mob.freezeTimer ?? 0, 1.0);
        }
      }
      applyConeHit(player, map, mobs, drops, angle, freezeRadius, Math.PI, min, max, false, events, hitLines);
      break;
    }
    case 'chain_lightning': {
      player.lastAttackStyle = 'magic';
      events.push({ type: 'sfx', sound: 'lightning' });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.5, z: player.z, radius: evolved ? 4.4 : 3.2, color: 0x74d7ff });
      const candidates = mobs
        .filter((m) => m.alive && Math.hypot(m.x - player.x, m.z - player.z) <= skill.reach)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
        .slice(0, evolved ? 6 : 5);
      let prevX = player.x;
      let prevY = player.y + 0.85;
      let prevZ = player.z;
      if (candidates.length === 0) {
        events.push({ type: 'chain_arc', x1: prevX, y1: prevY, z1: prevZ, x2: prevX + dirX * 4.5, y2: prevY, z2: prevZ + dirZ * 4.5 });
      }
      for (const target of candidates) {
        events.push({ type: 'chain_arc', x1: prevX, y1: prevY, z1: prevZ, x2: target.x, y2: target.y + 0.65, z2: target.z });
        events.push({ type: 'aoe_burst', x: target.x, y: target.y + 0.4, z: target.z, radius: evolved ? 2.0 : 1.4, color: 0x3ef7ff });
        const dx = target.x - prevX;
        const dz = target.z - prevZ;
        const d = Math.hypot(dx, dz) || 1;
        for (let line = 0; line < hitLines; line++) {
          if (!target.alive) break;
          const { dmg, isCrit } = rollDamage(player, min, max);
          const prevLen = events.length;
          const killed = damageMob(target, dmg, dx / d, dz / d, true, isCrit, drops, events);
          if (line > 0) {
            for (let ei = prevLen; ei < events.length; ei++) {
              const ev = events[ei];
              if (ev.type === 'mob_hit') {
                ev.y += line * 0.32;
                ev.x += (line % 2 === 0 ? -1 : 1) * 0.14;
              }
            }
          }
          if (killed) onMobKilledByPlayer(player, target, events);
        }
        prevX = target.x;
        prevY = target.y + 0.65;
        prevZ = target.z;
      }
      break;
    }
    case 'arrow':
    case 'volley': {
      const isVolley = skill.kind === 'volley';
      player.lastAttackStyle = isVolley || evolved ? 'flaming' : 'arrow';
      events.push({ type: 'sfx', sound: isVolley ? 'flaming_slash' : 'arrow' });
      const offsets = isVolley
        ? evolved
          ? [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45]
          : [-0.34, -0.17, 0, 0.17, 0.34]
        : evolved
          ? [-0.06, 0.06]
          : [0];
      for (const off of offsets) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: `proj_${projCounter++}`,
          fromPlayer: true,
          style: isVolley || evolved ? 'flame_arrow' : 'arrow',
          x: player.x + Math.cos(a) * 0.5,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.5,
          vx: Math.cos(a) * (evolved ? 17.0 : 15.5),
          vz: Math.sin(a) * (evolved ? 17.0 : 15.5),
          damage: dmg,
          radius: evolved ? 0.36 : 0.3,
          splashRadius: isVolley && evolved ? 1.2 : 0,
          life: 0,
          maxLife: (evolved ? 0.85 : 0.75) * (isRangedBasicSkill(skill) ? 0.6 : 1),
          hitIds: new Set(),
        });
      }
      break;
    }
    case 'vault_shot': {
      // Archer Cursor Backstep Volley: leaps BACKWARDS away from cursor while firing an arrow volley FORWARD!
      player.lastAttackStyle = 'arrow';
      events.push({ type: 'sfx', sound: 'dash' });
      events.push({ type: 'sfx', sound: 'arrow' });
      events.push({ type: 'camera_lock', duration: 0.22 });
      const fan = evolved ? [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36] : [-0.28, -0.14, 0, 0.14, 0.28];
      for (const off of fan) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: `proj_${projCounter++}`,
          fromPlayer: true,
          style: evolved ? 'flame_arrow' : 'arrow',
          x: player.x + Math.cos(a) * 0.5,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.5,
          vx: Math.cos(a) * (evolved ? 17.0 : 15.5),
          vz: Math.sin(a) * (evolved ? 17.0 : 15.5),
          damage: dmg,
          radius: evolved ? 0.36 : 0.3,
          splashRadius: evolved ? 1.0 : 0,
          life: 0,
          maxLife: 0.78,
          hitIds: new Set(),
        });
      }
      player.travelAttack = { dx: -dirX, dz: -dirZ, remaining: evolved ? 4.2 : 3.3, angle, min, max, strike: false };
      player.vy = Math.max(evolved ? 6.6 : 5.8, player.vy);
      player.grounded = false;
      break;
    }
    case 'arrow_rain': {
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      const cx = player.x + dirX * 3.6;
      const cz = player.z + dirZ * 3.6;
      const blastR = evolved ? 4.8 : 3.8;
      events.push({type:'arrow_ring',x:cx,y:player.y+.08,z:cz,radius:blastR});
      events.push({ type: 'aoe_burst', x: cx, y: player.y + 0.4, z: cz, radius: blastR, color: evolved ? 0xff922b : 0xffe066 });
      events.push({ type: 'aoe_burst', x: cx, y: player.y + 0.8, z: cz, radius: blastR * 0.62, color: 0xffffff });
      for (const mob of mobs) {
        if (!mob.alive) continue;
        if (Math.hypot(mob.x - cx, mob.z - cz) <= blastR + 0.3) {
          for (let line = 0; line < hitLines; line++) {
            if (!mob.alive) break;
            const { dmg, isCrit } = rollDamage(player, min, max);
            if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
            const prevLen = events.length;
            const killed = damageMob(mob, dmg, dirX, dirZ, true, isCrit, drops, events);
            if (line > 0) {
              for (let ei = prevLen; ei < events.length; ei++) {
                const ev = events[ei];
                if (ev.type === 'mob_hit') {
                  ev.y += line * 0.32;
                  ev.x += (line % 2 === 0 ? -1 : 1) * 0.14;
                }
              }
            }
            if (killed) onMobKilledByPlayer(player, mob, events);
          }
        }
      }
      break;
    }
    // ---------------------------------------------------------------- 3rd job
    case 'guard_buff': {
      // Iron Bastion: full heal, +50% DEF / +50% max HP (recalcPlayerDerivedStats), and a stance shockwave.
      player.lastAttackStyle = 'flaming';
      player.guardBuffTimer = IRON_BASTION_DURATION;
      recalcPlayerDerivedStats(player);
      player.hp = player.maxHp;
      events.push({ type: 'sfx', sound: 'boss_roar' });
      events.push({ type: 'ground_slam', x: player.x, y: player.y + 0.14, z: player.z, radius: skill.reach, color: 0xc9d6ff });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.9, z: player.z, radius: 1.6, color: 0xffd166 });
      events.push({ type: 'toast', text: `${skill.name}! Full heal, +50% DEF & +50% Max HP for ${IRON_BASTION_DURATION}s`, tone: 'epic' });
      applyCircleHit(player, map, mobs, drops, player.x, player.z, player.y, skill.reach, min, max, false, events, hitLines, 2.2);
      break;
    }
    case 'wing_scissor': {
      // The two wing swords (drawn while charging) shear forward like scissors.
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'sfx', sound: 'boss_roar' });
      // The VFX sweeps the swords across exactly this cone (WING_SCISSOR_REACH, WING_SCISSOR_HALF_ARC_DEG).
      events.push({ type: 'scissor_slash', x: player.x, y: player.y + 0.7, z: player.z, angle, reach: skill.reach });
      applyConeHit(player, map, mobs, drops, angle, skill.reach, (WING_SCISSOR_HALF_ARC_DEG * Math.PI) / 180, min, max, true, events, hitLines);
      break;
    }
    case 'poison_volley': {
      player.lastAttackStyle = 'arrow';
      events.push({ type: 'sfx', sound: 'arrow' });
      for (const off of [-0.15, 0, 0.15]) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: `proj_${projCounter++}`,
          fromPlayer: true,
          style: 'venom_arrow',
          x: player.x + Math.cos(a) * 0.5,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.5,
          vx: Math.cos(a) * 17.0,
          vz: Math.sin(a) * 17.0,
          damage: dmg,
          radius: 0.36,
          splashRadius: 0,
          life: 0,
          maxLife: 0.85,
          hitIds: new Set(),
          onHit: 'poison',
        });
      }
      break;
    }
    case 'sky_volley': {
      // Skyfall: leap, hover ~1 s, and rain the arrow ring on the ground target chosen at cast time.
      player.lastAttackStyle = 'arrow';
      // Exempt from the short-hop cut (stepPlayer), so the peak is SKYFALL_JUMP_HEIGHT whether or not jump is held.
      player.vy = Math.max(player.vy, Math.sqrt(2 * GRAVITY * SKYFALL_JUMP_HEIGHT));
      player.grounded = false;
      player.skyVolley = {
        elapsed: 0,
        hover: SKYFALL_HOVER_TIME,
        x: strike.tx ?? player.x + dirX * skill.reach,
        z: strike.tz ?? player.z + dirZ * skill.reach,
        y: player.groundY,
        min,
        max,
        lines: hitLines,
        waves: 0,
        nextWave: 0,
        peaked: false,
      };
      events.push({ type: 'sfx', sound: 'jump' });
      events.push({ type: 'jumped', x: player.x, y: player.y, z: player.z });
      break;
    }
    case 'bounce_arrow': {
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      // One roll for the whole flight: every enemy it strikes takes this hit once (2× a tier-2 barrage cast).
      const { dmg } = rollDamage(player, min, max);
      projectiles.push({
        id: `proj_${projCounter++}`,
        fromPlayer: true,
        style: 'comet_arrow',
        x: player.x + dirX * 0.5,
        y: player.y + 0.72,
        z: player.z + dirZ * 0.5,
        vx: dirX * RICOCHET_SPEED,
        vz: dirZ * RICOCHET_SPEED,
        damage: dmg,
        radius: 0.42,
        splashRadius: 0,
        life: 0,
        // With no target in the aim cone it flies straight for its reach; a locked arrow gets a whole leg.
        maxLife: skill.reach / RICOCHET_SPEED,
        hitIds: new Set(),
        bounces: RICOCHET_BOUNCES,
        homing: null,
        homingTime: 0,
      });
      const arrow = projectiles[projectiles.length - 1];
      arrow.homing = pickCometTarget(player, mobs, angle, skill.reach);
      if (arrow.homing) arrow.maxLife = RICOCHET_LEG_TIME;
      break;
    }
    case 'arcane_beam': {
      // The cast only plays the pose and sound: stepAetherBeam deals the damage, the moment the beam touches a foe.
      player.lastAttackStyle = 'magic';
      events.push({ type: 'sfx', sound: 'magic' });
      break;
    }
    case 'tidal_wave': {
      player.lastAttackStyle = 'magic';
      events.push({ type: 'sfx', sound: 'magic' });
      // The wave VFX is drawn from the same origin, angle and shape (src/sim/tidalWave.ts).
      events.push({ type: 'tidal_wave', x: player.x, y: player.y + 0.3, z: player.z, angle, reach: skill.reach });
      applyTidalHit(player, map, mobs, drops, angle, min, max, events, hitLines);
      break;
    }
    case 'summon_spirit': {
      player.lastAttackStyle = 'magic';
      summons.length = 0; // one spirit at a time: recasting replaces it
      summons.push({
        id: `spirit_${summonCounter++}`,
        kind: 'ice_spirit',
        x: player.x - dirX * 0.8,
        y: player.y + 1.5,
        z: player.z - dirZ * 0.8,
        life: ICE_SPIRIT_LIFETIME,
        maxLife: ICE_SPIRIT_LIFETIME,
        attackTimer: 0.35,
        aimAngle: angle,
        sinceThrow: 99,
        // Each bolt carries half the slot's cast damage (one Glacial Rift cast): ~10 bolts per 20 s cooldown is
        // twice the tier-2 slot's sustained output (5 Glacial Rift casts in 20 s).
        min: Math.max(1, Math.round(min * ICE_SPIRIT_BOLT_SHARE)),
        max: Math.max(1, Math.round(max * ICE_SPIRIT_BOLT_SHARE)),
        reach: skill.reach,
      });
      events.push({ type: 'sfx', sound: 'magic' });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 1.2, z: player.z, radius: 1.8, color: 0x9be7ff });
      events.push({ type: 'toast', text: `${skill.name} answers your call! (${ICE_SPIRIT_LIFETIME}s)`, tone: 'epic' });
      break;
    }
    case 'fire_pulse': {
      // Centred on the hero's position at cast time (captured in beginSkill), for both the flames and the hit.
      player.lastAttackStyle = 'flaming';
      const r = skill.reach;
      const cx = strike.tx ?? player.x;
      const cz = strike.tz ?? player.z;
      events.push({ type: 'sfx', sound: 'boss_roar' });
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'inferno_pulse', x: cx, y: player.y + 0.06, z: cz, radius: r });
      const ground = sampleSupportHeight(map,cx,cz,.25,player.y+1,true);
      player.inferno = {x:cx,y:ground > -50 ? ground : player.groundY,z:cz,radius:r,age:0,ticks:0,
        min:Math.max(1,Math.round(min*.25)),max:Math.max(1,Math.round(max*.25))};
      applyCircleHit(player, map, mobs, drops, cx, cz, player.y, r, min, max, true, events, hitLines, 3.0);
      break;
    }
  }
}

/** Longest the Skyfall rise may take before the hover and the rain start anyway (blocked by a ledge, say). */
const SKYFALL_MAX_RISE = 1.0;

/**
 * Ticks the Archer's Skyfall: once the leap peaks (or SKYFALL_MAX_RISE passes) the rain starts, one wave every
 * SKYFALL_WAVE_INTERVAL until all `lines` waves have fallen; the hover clock runs from the peak too.
 */
function stepSkyVolley(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], dt: number, events: SimEvent[]): void {
  const sky = player.skyVolley;
  if (!sky) return;
  sky.elapsed += dt;
  if (!sky.peaked) {
    if (player.vy > 0 && sky.elapsed < SKYFALL_MAX_RISE) return;
    sky.peaked = true;
    // The ring lands on the ground at the target point (below the hover height, wherever the hero drifts).
    const ground = sampleSupportHeight(map, sky.x, sky.z, 0.3, player.y + 1.5, true);
    sky.y = ground > -100 ? ground : player.groundY;
  } else {
    sky.hover = Math.max(0, sky.hover - dt);
  }
  sky.nextWave -= dt;
  while (sky.waves < sky.lines && sky.nextWave <= 1e-6) {
    sky.waves += 1;
    sky.nextWave += SKYFALL_WAVE_INTERVAL;
    player.lastAttackStyle = 'arrow';
    events.push({ type: 'sfx', sound: sky.waves === 1 ? 'flaming_slash' : 'arrow' });
    events.push({ type: 'arrow_ring', x: sky.x, y: sky.y + 0.1, z: sky.z, radius: SKYFALL_RADIUS });
    applyCircleHit(player, map, mobs, drops, sky.x, sky.z, sky.y, SKYFALL_RADIUS, sky.min, sky.max, false, events, 1, 3.2);
  }
  if (sky.waves >= sky.lines && sky.hover <= 0) player.skyVolley = null;
}

/** Simulation clock for the Aether Beam's per-target pulses (advances every hero tick), and when each monster or dummy may be hit again. */
let beamClock = 0;
const beamReadyAt = new Map<string, number>();

/**
 * One tick of the lit Aether Beam: every monster or dummy inside the beam whose pulse is ready takes the beam's hit
 * lines now, then waits one pulse interval (half the slot's cast cooldown). A monster that enters the beam is hit on
 * the tick it is touched.
 */
function pulseAetherBeam(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], dt: number, events: SimEvent[]): void {
  const skill = getActiveClassSkills(player.className, 3)[0];
  // Half a tick of slack rounds the interval to the nearest 60 Hz tick instead of always up.
  const now = beamClock + dt * 0.5;
  const angle = player.beamAngle;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const reach = skill.reach;
  const halfWidth = 0.55;
  const lines = skill.hitLines ?? 1;
  let dmg: { min: number; max: number } | null = null;
  let interval = 0;
  for (const prop of getTrainingDummies(map)) {
    if ((beamReadyAt.get(prop.id) ?? -1) > now) continue;
    const dx = prop.x - player.x;
    const dz = prop.z - player.z;
    const along = dx * dirX + dz * dirZ;
    const side = Math.abs(dx * dirZ - dz * dirX);
    if (along >= -0.3 && along <= reach + prop.halfWidth * 0.35 && side <= halfWidth + prop.halfWidth * 0.35
      && Math.abs(prop.baseY - player.y) < 1.35) {
      if (!dmg) {
        dmg = getScaledSkillDamage(skill, player);
        interval = getEffectiveSkillCooldown(skill, skillRankOf(player, skill), player.stats.cdr) / AETHER_BEAM_PULSE_SPEEDUP;
      }
      beamReadyAt.set(prop.id, beamClock + interval);
      hitDummyLines(player, prop, lines, dmg.min, dmg.max, dirX, dirZ, false, events);
    }
  }
  for (const mob of mobs) {
    if (!mob.alive || (beamReadyAt.get(mob.id) ?? -1) > now) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    const along = dx * dirX + dz * dirZ;
    const side = Math.abs(dx * dirZ - dz * dirX);
    if (along >= -0.3 && along <= reach + mob.radius * 0.35 && side <= halfWidth + mob.radius * 0.6
      && Math.abs(mob.y - player.y) < 1.5) {
      if (!dmg) {
        dmg = getScaledSkillDamage(skill, player);
        interval = getEffectiveSkillCooldown(skill, skillRankOf(player, skill), player.stats.cdr) / AETHER_BEAM_PULSE_SPEEDUP;
      }
      beamReadyAt.set(mob.id, beamClock + interval);
      hitMobLines(player, mob, lines, dmg.min, dmg.max, dirX, dirZ, false, drops, events);
    }
  }
}

/** Mage Aether Beam: keeps the beam lit while slot 0 is held, draining MP and burning what it touches; at 0 MP it goes dark. */
function stepAetherBeam(player: PlayerState, input: InputState, map: GameMap, mobs: MobState[], drops: WorldDrop[],
  dt: number, events: SimEvent[]): void {
  // The pulse clock runs every tick, lit or not, so a re-pressed beam hits a waiting foe at once.
  beamClock += dt;
  const beamSkill = player.className === 'Mage' && player.jobTier === 3;
  if (beamSkill && input.skillSlotPressed === 0 && !isMountCombatLocked(player) && isSkillUnlocked(player, 0)) {
    // Relighting needs a second of MP so a hero at 0 MP does not flicker the beam on every regen tick.
    const lit = player.beamTimer > 0;
    if (lit ? player.mp > 0 : player.mp >= AETHER_BEAM_MP_PER_SEC) {
      player.beamTimer = BEAM_GRACE;
      const aim = input.aimWorld;
      if (aim && Math.hypot(aim.x - player.x, aim.z - player.z) > 0.05) player.beamAngle = Math.atan2(aim.z - player.z, aim.x - player.x);
      else if (!lit) player.beamAngle = player.facingAngle;
    }
  }
  if (player.beamTimer <= 0) return;
  if (!beamSkill) {
    player.beamTimer = 0;
    return;
  }
  player.beamTimer = Math.max(0, player.beamTimer - dt);
  player.beamMpAccum += AETHER_BEAM_MP_PER_SEC * dt;
  const whole = Math.floor(player.beamMpAccum);
  if (whole > 0) {
    player.beamMpAccum -= whole;
    player.mp = Math.max(0, player.mp - whole);
  }
  if (player.mp <= 0) {
    player.beamTimer = 0;
    return;
  }
  pulseAetherBeam(player, map, mobs, drops, dt, events);
}

let lastSkillWarnTime = 0;

function pushSkillWarn(events: SimEvent[], text: string): void {
  const now = performance.now();
  if (now - lastSkillWarnTime < 1200) return;
  lastSkillWarnTime = now;
  events.push({ type: 'toast', text, tone: 'warn' });
}

export function stepPlayer(
  player: PlayerState,
  input: InputState,
  map: GameMap,
  mobs: MobState[],
  drops: WorldDrop[],
  projectiles: ProjectileState[],
  dt: number,
  events: SimEvent[],
  summons: SummonState[] = [],
): void {
  if (player.dead) return;

  // 0. Passive regen, buff timers & combo timer
  player.regenTimer += dt;
  if (player.regenTimer >= 1.0) {
    player.regenTimer -= 1.0;
    if (player.hp < player.maxHp && !player.inLava && player.burnTimer <= 0) {
      player.hp = Math.min(player.maxHp, player.hp + 1);
    }
    if (player.mp < player.maxMp) player.mp = Math.min(player.maxMp, player.mp + 1);
  }
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  player.buffTimer = Math.max(0, player.buffTimer - dt);
  player.expBuffTimer = Math.max(0, player.expBuffTimer - dt);
  player.atkBuffTimer = Math.max(0, player.atkBuffTimer - dt);
  player.defBuffTimer = Math.max(0, player.defBuffTimer - dt);
  const hadSpeedBuff = player.speedBuffTimer > 0;
  player.speedBuffTimer = Math.max(0, player.speedBuffTimer - dt);
  if (hadSpeedBuff && player.speedBuffTimer === 0) recalcPlayerDerivedStats(player);
  const hadGuardBuff = player.guardBuffTimer > 0;
  player.guardBuffTimer = Math.max(0, player.guardBuffTimer - dt);
  if (hadGuardBuff && player.guardBuffTimer === 0) recalcPlayerDerivedStats(player);

  player.doubleJumpAnimTimer = Math.max(0, player.doubleJumpAnimTimer - dt);
  if (player.comboTimer > 0) {
    player.comboTimer = Math.max(0, player.comboTimer - dt);
    if (player.comboTimer === 0) player.comboCount = 0;
  }

  // Quick-use HP / MP Potions ([Q] / [R]) & Giant Snail Mount ([N])
  if (input.useHpPotionPressed) quickPotion(player, map, 'hp', events);
  if (input.useMpPotionPressed) quickPotion(player, map, 'mp', events);
  if (input.mountPressed) toggleSnailMount(player, events);

  // Tick the town travel cooldown and advance the mount transition.
  player.townTeleportCooldown = Math.max(0, player.townTeleportCooldown - dt);
  if (player.mountState === 'summoning' || player.mountState === 'dismissing') {
    player.mountAnimTimer = Math.max(0, player.mountAnimTimer - dt);
    if (player.mountAnimTimer === 0) {
      if (player.mountState === 'summoning') {
        player.mountState = 'riding';
        player.maxJumps = 3;
        if (player.grounded) player.jumpsRemaining = 3;
        events.push({ type: 'sfx', sound: 'jump' });
        events.push({ type: 'mount_changed', state: 'riding' });
      } else {
        player.mountState = 'none';
        player.maxJumps = getMaxJumpsForLevel(player.level);
        player.jumpsRemaining = Math.min(player.jumpsRemaining, player.maxJumps);
        events.push({ type: 'mount_changed', state: 'none' });
      }
    }
  }

  // 1. 45-degree screen-aligned 8-way movement
  let sx = input.moveX;
  let sz = input.moveZ;
  const slen = Math.hypot(sx, sz);
  let ix = 0;
  let iz = 0;
  if (slen > 0.001) {
    sx /= slen;
    sz /= slen;
    player.facing = vectorToDirection8(sx, sz, player.facing);
    const c = Math.SQRT1_2;
    ix = (sx + sz) * c;
    iz = (-sx + sz) * c;
    player.facingAngle = Math.atan2(iz, ix);
  }

  player.chillTimer = Math.max(0, player.chillTimer - dt);
  player.shockTimer = Math.max(0, player.shockTimer - dt);
  if (player.poisonTimer > 0) {
    player.poisonTimer = Math.max(0, player.poisonTimer - dt);
    player.poisonTickTimer += dt;
    if (player.poisonTickTimer >= 1.0) {
      player.poisonTickTimer -= 1.0;
      const poisonDmg = Math.max(1, Math.round(player.maxHp * 0.015));
      applyHazardDamage(player, poisonDmg, 'Succumbed to toxic spores', events);
      if (player.dead) return;
    }
  } else {
    player.poisonTickTimer = 0;
  }

  const swimFactor = player.inWater || player.inLava ? 0.68 : 1.0;
  const chillFactor = player.chillTimer > 0 ? 0.78 : 1.0;
  const mountSpeedMult = player.mountState === 'riding' ? 2.0 : 1.0;
  const moveSpeed = (BASE_MOVE_SPEED + player.moveSpeedBonus) * swimFactor * chillFactor * mountSpeedMult;
  const targetVx = ix * moveSpeed;
  const targetVz = iz * moveSpeed;

  const accel = player.grounded ? GROUND_ACCEL : AIR_ACCEL;
  const decel = player.grounded ? GROUND_DECEL : AIR_DECEL;
  // Preserve forward momentum during Double Jump or Warrior Leap-Slash!
  if (player.leapSlamAttack) {
    player.vx = player.leapSlamAttack.dx * player.leapSlamAttack.speed;
    player.vz = player.leapSlamAttack.dz * player.leapSlamAttack.speed;
  } else if (player.doubleJumpAnimTimer <= 0.08) {
    player.vx = approach(player.vx, targetVx, (Math.abs(targetVx) > 0.01 ? accel : decel) * dt);
    player.vz = approach(player.vz, targetVz, (Math.abs(targetVz) > 0.01 ? accel : decel) * dt);
  }

  // 2. Normal Jump + Double Jump + Giant Snail Triple Jump (+50% Jump Height!)
  const jumpHeightScale = player.mountState === 'riding' ? 1.225 : 1.0; // sqrt(1.5) => +50% peak jump height!
  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
    player.jumpsRemaining = player.maxJumps;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpPressedThisTick) {
    player.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    // 1st Jump
    player.vy = JUMP_VELOCITY * jumpHeightScale;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.jumpsRemaining = Math.max(0, player.maxJumps - 1);
    events.push({ type: 'sfx', sound: 'jump' });
    events.push({ type: 'jumped', x: player.x, y: player.y, z: player.z });
  } else if (input.jumpPressedThisTick && !player.grounded && player.jumpsRemaining > 0) {
    // 2nd Jump (or 3rd Jump on Giant Snail Mount!)
    player.jumpsRemaining -= 1;
    if (player.activeGearSet === 'foamrunner') player.skillCooldowns[1] = Math.max(0, player.skillCooldowns[1] - 1);
    player.jumpBufferTimer = 0;
    player.doubleJumpAnimTimer = 0.28;
    const boostDirX = slen > 0.001 ? ix : Math.cos(player.facingAngle);
    const boostDirZ = slen > 0.001 ? iz : Math.sin(player.facingAngle);
    player.vy = Math.max(player.vy * 0.25, 0) + DOUBLE_JUMP_VY * jumpHeightScale;
    player.vx = boostDirX * (moveSpeed + DOUBLE_JUMP_BOOST);
    player.vz = boostDirZ * (moveSpeed + DOUBLE_JUMP_BOOST);
    events.push({ type: 'sfx', sound: 'dash' });
    events.push({
      type: 'double_jumped',
      x: player.x,
      y: player.y + 0.35,
      z: player.z,
      dirX: boostDirX,
      dirZ: boostDirZ,
      className: player.className,
    });
  }

  if (!input.jumpHeld && player.vy > 3.5 && player.doubleJumpAnimTimer <= 0 && !(player.skyVolley && !player.skyVolley.peaked)) {
    player.vy -= GRAVITY * 0.85 * dt;
  }

  // 3. Smooth sliding horizontal movement + bulletproof anti-stuck depenetration (allows swimming in water/lava!)
  const travel = player.travelAttack;
  if (travel) {
    const distance = Math.min(travel.remaining, dt * 17);
    const x = player.x + travel.dx * distance;
    const z = player.z + travel.dz * distance;
    if (isPositionBlocked(map, x, z, player.y, player.radius, AUTO_STEP_HEIGHT, true)) travel.remaining = 0;
    else {
      player.x = x;
      player.z = z;
      travel.remaining -= distance;
    }
    player.vx = player.vz = 0;
    if (travel.remaining <= 0.001) {
      player.travelAttack = null;
      if (travel.strike) {
        const activeSkill = getActiveClassSkills(player.className, player.jobTier)[player.lastSkillSlot];
        const evolvedTravel = (activeSkill.tier ?? 1) >= 2;
        events.push({ type: 'slash', x: player.x, y: player.y + 0.65, z: player.z, angle: travel.angle, reach: evolvedTravel ? 2.6 : 1.85 });
        if (evolvedTravel) {
          events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.4, z: player.z, radius: 2.5, color: 0xff6b1a });
        }
        applyConeHit(player, map, mobs, drops, travel.angle, evolvedTravel ? 2.6 : 1.85, Math.PI * 0.75, travel.min, travel.max, true, events, activeSkill.hitLines ?? 1);
      }
    }
  }
  const desiredX = player.x + player.vx * dt;
  const desiredZ = player.z + player.vz * dt;
  const resolved = resolveEntityPosition(map, desiredX, desiredZ, player.y, player.radius, AUTO_STEP_HEIGHT, true);
  // Zero velocity along an axis only if completely blocked on that axis
  if (Math.abs(resolved.x - desiredX) > 0.015 && Math.abs(resolved.x - player.x) < 0.002) {
    player.vx = 0;
  }
  if (Math.abs(resolved.z - desiredZ) > 0.015 && Math.abs(resolved.z - player.z) < 0.002) {
    player.vz = 0;
  }
  player.x = resolved.x;
  player.z = resolved.z;

  // 4. Vertical gravity & support (swimmable water & lava!)
  // Skyfall Arrow Ring: once the leap peaks, hover in place, then glide down gently (no hard landing).
  const sky = player.skyVolley;
  if (sky && sky.hover > 0 && player.vy <= 0) player.vy = 0;
  else {
    player.vy -= GRAVITY * dt;
    if (sky?.peaked) player.vy = Math.max(player.vy, -SKYFALL_GLIDE_SPEED);
  }
  const prevY = player.y;
  player.y += player.vy * dt;

  const reachY = Math.max(prevY, player.y) + (player.grounded ? AUTO_STEP_HEIGHT + 0.2 : 0.06);
  const supportY = sampleSupportHeight(map, player.x, player.z, player.radius, reachY, true);
  player.groundY = supportY > -100 ? supportY : 0;

  if (supportY > -100 && player.y <= supportY && player.vy <= 0) {
    const impactSpeed = Math.abs(player.vy);
    const wasAirborne = !player.grounded;
    player.y = supportY;
    player.vy = 0;
    player.grounded = true;
    player.jumpsRemaining = player.maxJumps;
    if (wasAirborne && impactSpeed > 2.2) {
      events.push({ type: 'landed', x: player.x, y: player.y, z: player.z, impactSpeed });
    }
    // Trigger Warrior's Big Circular Leap-Slash right in front of him upon landing!
    if (player.leapSlamAttack) {
      const slam = player.leapSlamAttack;
      player.leapSlamAttack = null;
      const slamX = player.x + slam.dx * 1.45;
      const slamZ = player.z + slam.dz * 1.45;
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'flaming_slash', x: slamX, y: player.y + 0.65, z: slamZ, angle: slam.angle, reach: slam.radius });
      events.push({ type: 'ground_slam', x: slamX, y: player.y + 0.16, z: slamZ, radius: slam.radius, color: slam.evolved ? 0xff5400 : 0xffbe0b });
      // Hit all enemies inside the circular slash area in front of the Warrior!
      for (const mob of mobs) {
        if (!mob.alive) continue;
        const dist = Math.hypot(mob.x - slamX, mob.z - slamZ);
        if (dist <= slam.radius + mob.radius * 0.4 && Math.abs(mob.y - player.y) < 2.2) {
          const nx = dist > 0.01 ? (mob.x - slamX) / dist : slam.dx;
          const nz = dist > 0.01 ? (mob.z - slamZ) / dist : slam.dz;
          for (let line = 0; line < slam.hitLines; line++) {
            if (!mob.alive) break;
            const { dmg, isCrit } = rollDamage(player, slam.min, slam.max);
            if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
            const killed = damageMob(mob, dmg, nx, nz, true, isCrit, drops, events);
            if (killed) onMobKilledByPlayer(player, mob, events);
          }
        }
      }
      for (const prop of getTrainingDummies(map)) {
        if (Math.hypot(prop.x - slamX, prop.z - slamZ) <= slam.radius + prop.halfWidth) {
          const { dmg, isCrit } = rollDamage(player, slam.min, slam.max);
          events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
          events.push({
            type: 'dummy_hit',
            propId: prop.id,
            x: prop.x,
            y: prop.baseY + prop.height,
            z: prop.z,
            damage: dmg,
            hitDirX: slam.dx,
            hitDirZ: slam.dz,
            isCrit,
            isFlaming: true,
          });
        }
      }
    }
  } else if (supportY > -100 && player.grounded && Math.abs(player.y - supportY) <= AUTO_STEP_HEIGHT + 0.2) {
    player.y = supportY;
    player.vy = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

  // Re-run depenetration after landing/descending so falling onto a non-standable prop NEVER traps the player!
  const postVertical = resolveEntityPosition(map, player.x, player.z, player.y, player.radius, AUTO_STEP_HEIGHT, true);
  player.x = postVertical.x;
  player.z = postVertical.z;

  // Detect Swimming in Water/Rivers or Lava + 4% HP/s Lava Tick + 3s Post-Lava Burn Debuff (0.1%-1% HP/s)!
  const underTile = getTileAt(map, Math.floor(player.x), Math.floor(player.z));
  const inWaterNow = Boolean(
    underTile &&
      (underTile.surface === 'water' || underTile.surface === 'river_jade') &&
      player.y <= underTile.height + 0.12,
  );
  const inLavaNow = Boolean(underTile && underTile.surface === 'lava' && player.y <= underTile.height + 0.12);
  const movingFast = Math.hypot(player.vx, player.vz) > 0.35;

  if ((inWaterNow || inLavaNow) && movingFast && Math.random() < dt * 7.5) {
    events.push({ type: 'swim_splash', x: player.x, y: (underTile?.height ?? player.y) + 0.08, z: player.z, lava: inLavaNow });
  }
  player.inWater = inWaterNow;
  player.inLava = inLavaNow;

  if (inLavaNow) {
    // Swimming in lava: constant 4% Max HP/s ticking damage + keeps 3s fire burn primed for exit!
    player.burnTimer = 3.0;
    player.burnTickTimer = 0;
    player.lavaTickTimer += dt;
    if (Math.random() < dt * 9) {
      events.push({ type: 'player_burn_fx', x: player.x, y: player.y + 0.5, z: player.z });
    }
    if (player.lavaTickTimer >= 1.0) {
      player.lavaTickTimer -= 1.0;
      const lavaDmg = Math.max(1, Math.round(player.maxHp * 0.04));
      applyHazardDamage(player, lavaDmg, 'Tried to swim in lava', events);
      if (player.dead) return;
    }
  } else {
    player.lavaTickTimer = 0;
    if (player.burnTimer > 0) {
      // On fire for 3 seconds after leaving lava: fire particles + 0.1%-1.0% Max HP/s burn debuff!
      player.burnTimer = Math.max(0, player.burnTimer - dt);
      player.burnTickTimer += dt;
      if (Math.random() < dt * 10) {
        events.push({ type: 'player_burn_fx', x: player.x, y: player.y + 0.65, z: player.z });
      }
      if (player.burnTickTimer >= 1.0) {
        player.burnTickTimer -= 1.0;
        const pct = 0.001 + Math.random() * 0.009; // 0.1% to 1.0% Max HP
        const burnDmg = Math.max(1, Math.round(player.maxHp * pct));
        applyHazardDamage(player, burnDmg, 'Burned to a crisp after leaving lava', events);
        if (player.dead) return;
      }
    } else {
      player.burnTickTimer = 0;
    }
  }

  if (player.y < -1.5) {
    // Only true sky-void falls return safely to nearest ledge/spawn
    player.x = map.spawn.x;
    player.y = map.spawn.y + 0.4;
    player.z = map.spawn.z;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
  }

  // 5. Animation state
  const horizSpeed = Math.hypot(player.vx, player.vz);
  let nextAnim = player.animState;
  if (!player.grounded) nextAnim = player.vy >= 0 ? 'jump' : 'fall';
  else if (horizSpeed > 0.25) nextAnim = 'walk';
  else nextAnim = 'idle';

  if (nextAnim !== player.animState) {
    player.animState = nextAnim;
    player.animTime = 0;
  } else {
    player.animTime += dt;
  }

  // 6. Skill Cooldowns & Triggering
  for (let i = 0; i < 4; i++) {
    player.skillCooldowns[i] = Math.max(0, player.skillCooldowns[i] - dt);
  }
  player.attackAnimTimer = Math.max(0, player.attackAnimTimer - dt);
  const fire=player.inferno;
  if(fire){
    fire.age+=dt;
    while(fire.ticks<5 && fire.age+1e-6>=fire.ticks+1){
      fire.ticks++;
      applyCircleHit(player,map,mobs,drops,fire.x,fire.z,fire.y,fire.radius,fire.min,fire.max,true,events,1,3);
    }
    if(fire.ticks===5)player.inferno=undefined;
  }
  stepSkyVolley(player, map, mobs, drops, dt, events);
  const strike = player.pendingStrike;
  if (strike && strike.pulse === undefined) steerWingCharge(player, strike, input);
  if (strike && (strike.delay -= dt) <= 0) {
    if (strike.pulse === undefined) {
      player.pendingStrike = null;
      releaseSkill(player, map, mobs, drops, projectiles, summons, strike, events);
    } else {
      const pulse = strike.pulse;
      const skill = getActiveClassSkills(player.className, strike.tier ?? player.jobTier)[player.lastSkillSlot];
      releasePulse(player, skill, pulse, map, mobs, drops, projectiles, strike.min, strike.max, events);
      player.pendingStrike = pulse < 2 ? { ...strike, pulse: pulse + 1, delay: pulseInterval(skill) + strike.delay } : null;
    }
  }

  stepAetherBeam(player, input, map, mobs, drops, dt, events);
  if (!isMountCombatLocked(player) && input.skillSlotPressed !== null) {
    // ALL skills aim directly toward the screen cursor whenever cursor coordinates are available!
    player.bufferedSkill = { slot: input.skillSlotPressed, aim: input.aimWorld ?? null };
  }
  if (player.bufferedSkill && !player.pendingStrike) {
    const { slot, aim } = player.bufferedSkill;
    player.bufferedSkill = null;
    const skills = getActiveClassSkills(player.className, player.jobTier);
    let skill: SkillDef | undefined = skills[slot];
    // Aether Beam with the beam dark (out of MP): fire the tier-2 Astral Lance instead, so a dry Mage can still fight.
    if (skill?.kind === 'arcane_beam' && player.beamTimer <= 0) skill = CLASS_SKILLS_TIER2[player.className][0];
    if (skill) {
      if (!isSkillUnlocked(player, slot)) {
        const reqLv = skillRankReqLevel(player.jobTier, slot);
        pushSkillWarn(events, player.level < reqLv
          ? `${skill.name} unlocks at Level ${reqLv}!`
          : `Put a skill point in to unlock ${skill.name}! [K]`);
      } else if (player.skillCooldowns[skill.slot] <= 0) {
        if (player.mp < skill.mpCost) {
          pushSkillWarn(events, `Need ${skill.mpCost} MP for ${skill.name}!`);
        } else {
          let angle = player.facingAngle;
          if (aim) {
            const adx = aim.x - player.x;
            const adz = aim.z - player.z;
            if (Math.hypot(adx, adz) > 0.05) {
              angle = Math.atan2(adz, adx);
              const screenDx = (adx - adz) * Math.SQRT1_2;
              const screenDz = (adx + adz) * Math.SQRT1_2;
              player.facing = vectorToDirection8(screenDx, screenDz, player.facing);
              player.facingAngle = angle;
            }
          }
          beginSkill(player, skill, angle, aim);
        }
      }
    }
  }
}
