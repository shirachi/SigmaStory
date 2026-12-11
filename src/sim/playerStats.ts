// A hero's numbers: levels, job tiers, skill ranks, skill damage and derived stats.
import { equippedSets } from '../data/frontierGear';
import {
  CLASS_SKILLS_TIER2,
  computeSocialRank,
  getActiveClassSkills,
  IRON_BASTION_BONUS,
  ITEM_BY_ID,
  SECOND_JOB_LEVEL,
  skillStrikes,
  THIRD_JOB_LEVEL,
  TIER3_DAMAGE_MULT,
} from '../data/items';
import { EQUIP_SLOTS } from './gearSlots';
import {
  AP_PER_LEVEL,
  canRankSkill,
  HP_PER_LEVEL,
  MAX_SKILL_LEVEL,
  MP_PER_LEVEL,
  skillRankReqLevel,
  tierSpBudget,
  xpForNextLevel,
} from './progression';
import { PlayerState, SimEvent, SkillDef, StatAllocation } from './types';

export const DOUBLE_JUMP_LEVEL = 10;

export function getCdrPercent(cdrStat: number): number {
  return Math.min(40, Math.max(0, Math.round(cdrStat * 2.5)));
}

export function isRangedBasicSkill(skill: SkillDef): boolean {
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
