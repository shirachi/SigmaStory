import { equippedSets } from '../data/frontierGear';
import {
  computeSocialRank,
  getActiveClassSkills,
  IRON_BASTION_BONUS,
  ITEM_BY_ID,
  SECOND_JOB_LEVEL,
  skillStrikes,
  THIRD_JOB_LEVEL,
} from '../data/items';
import { EQUIP_SLOTS } from './gearSlots';
import {
  AP_PER_LEVEL,
  canRankSkill,
  HP_PER_LEVEL,
  MAX_SKILL_LEVEL,
  MP_PER_LEVEL,
  skillRankReqLevel,
  JOB_TIER_LEVELS, tierSpBudget,
  xpForNextLevel,
} from './progression';
import { PlayerState, SimEvent, SkillDef, StatAllocation } from './types';
export const DOUBLE_JUMP_LEVEL = 10;
const ARCHER_BASIC_COOLDOWN_SCALE = 0.67;
const TIER_SLOT_BASE_PERCENT: Record<1 | 2 | 3 | 4, readonly [number, number, number, number]> = {
  1: [100, 135, 120, 164],
  2: [200, 270, 240, 328],
  3: [400, 510, 460, 592],
  4: [550, 1100, 1800, 3600],
};
const TIER_PERCENT_PER_RANK: Record<1 | 2 | 3 | 4, number> = { 1: 4, 2: 8, 3: 12, 4: 20 };
export function getCdrPercent(cdrStat: number): number {
  return Math.min(40, Math.max(0, Math.round(cdrStat * 2.5)));
}
export function isRangedBasicSkill(skill: SkillDef): boolean {
  return skill.slot === 0 && (skill.classId === 'Mage' || skill.classId === 'Archer');
}

export function getEffectiveSkillCooldown(skill: SkillDef, skillLevel: number, cdrStat = 0): number {
  if (skill.tier === 4 && skill.cooldown === 0) return 0;
  const skillRed = Math.min(0.25, (Math.max(1, skillLevel) - 1) * 0.025);
  const statRed = Math.min(0.4, Math.max(0, cdrStat * 0.025));
  const totalRed = Math.min(0.55, skillRed + statRed);
  const reduced = Math.max(0.18, Number((skill.cooldown * (1 - totalRed)).toFixed(2)));
  const ranged = isRangedBasicSkill(skill) ? Number((reduced + 0.45).toFixed(2)) : reduced;
  return skill.classId === 'Archer' && skill.slot === 0
    ? Number((ranged * ARCHER_BASIC_COOLDOWN_SCALE).toFixed(2))
    : ranged;
}

export function getMaxJumpsForLevel(level: number): number {
  return level >= DOUBLE_JUMP_LEVEL ? 2 : 1;
}

export function skillRank(player: Readonly<PlayerState>, tier: number, slot: number): number {
  return player.skillRanks[tier - 1]?.[slot] ?? 0;
}

export function skillRankOf(player: Readonly<PlayerState>, skill: SkillDef): number {
  return skillRank(player, skill.tier ?? 1, skill.slot);
}

export function isSkillUnlocked(player: Readonly<PlayerState>, slot: number): boolean {
  return player.level >= skillRankReqLevel(player.jobTier, slot) && skillRank(player, player.jobTier, slot) >= 1;
}

export function spendableSp(player: Readonly<PlayerState>): number {
  let total = 0;
  for (let tier = 1; tier <= 4; tier++) {
    const open = [0, 1, 2, 3].some((slot) => canRankSkill(player.level, tier, slot) && skillRank(player, tier, slot) < MAX_SKILL_LEVEL);
    if (open) total += player.tierSp[tier - 1] ?? 0;
  }
  return total;
}

const TIER_ORDINAL = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th' } as const;

export function maxJobTierForLevel(level: number): 1 | 2 | 3 | 4 {
  return level >= JOB_TIER_LEVELS[3] ? 4 : level >= THIRD_JOB_LEVEL ? 3 : level >= SECOND_JOB_LEVEL ? 2 : 1;
}

export function usableJobTier(player: Readonly<PlayerState>, tier: number): 1 | 2 | 3 | 4 {
  let t = Math.min(tier, maxJobTierForLevel(player.level));
  while (t > 1 && skillRank(player, t, 0) < 1) t--;
  return Math.max(1, t) as 1 | 2 | 3 | 4;
}

export function setPlayerJobTier(player: PlayerState, tier: 1 | 2 | 3 | 4, events: SimEvent[]): boolean {
  if (tier > maxJobTierForLevel(player.level)) {
    const req = JOB_TIER_LEVELS[tier - 1];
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

export function getSkillDamagePercent(skill: Readonly<SkillDef>, rank: number): number {
  const tier: 1 | 2 | 3 | 4 = skill.tier ?? 1;
  const skillLv = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(rank) || 1));
  const basePct = TIER_SLOT_BASE_PERCENT[tier][skill.slot] ?? TIER_SLOT_BASE_PERCENT[tier][0];
  return basePct + (skillLv - 1) * TIER_PERCENT_PER_RANK[tier];
}

function playerBasePower(player: Readonly<PlayerState>): number {
  const lvBonus = Math.max(0, player.level - 1);
  const primaryStat =
    player.className === 'Warrior'
      ? player.stats.str
      : player.className === 'Mage'
        ? player.stats.int
        : player.stats.dex;
  const warCryAtk = player.buffTimer > 0 ? 4 : 0;
  const pillAtk = player.atkBuffTimer > 0 ? 6 : 0;

  return (2 + lvBonus * 1.1 + primaryStat + player.bonusAtk * 1.4 + warCryAtk + pillAtk) * (player.fourth?.empowered ? 1.5 : 1);
}

export function getPlayerBaseDamage(player: Readonly<PlayerState>): { min: number; max: number } {
  const power = playerBasePower(player);
  return {
    min: Math.max(1, Math.round(power * 0.75)),
    max: Math.max(1, Math.round(power * 1.1)),
  };
}

export function getScaledSkillDamage(
  skill: SkillDef,
  player: Readonly<PlayerState>,
): { min: number; max: number } {
  const rank = skillRankOf(player, skill);
  const pct = getSkillDamagePercent(skill, rank);
  let setMult = 1;
  if (player.activeGearSet === 'parallax' && player.mp >= player.maxMp * 0.75) setMult *= 1.14;
  if (player.activeGearSet === 'nightjar' && !player.grounded) setMult *= 1.2;
  const scale = (pct / 100) * setMult / skillStrikes(skill);
  const power = playerBasePower(player);
  const min = Math.max(1, Math.round(power * 0.75 * scale));
  const max = Math.max(min, Math.round(power * 1.1 * scale));
  return { min, max };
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
  const upgrades=player.inventory.find(e=>e.itemId===player.equipped.weapon)?.upgrades??[];
  player.weaponStars=upgrades.length;
  player.bonusAtk=atk+upgrades.reduce((a,b)=>a+b,0);
  player.bonusDef = def + Math.floor(player.stats.str * 0.25);
  player.critChance = Math.min(0.75, crit);
  player.moveSpeedBonus = speed;
  player.maxHp = player.baseMaxHp + extraHp;
  if (player.guardBuffTimer > 0) {
    player.bonusDef = Math.round(player.bonusDef * (1 + IRON_BASTION_BONUS));
    player.maxHp = Math.round(player.maxHp * (1 + IRON_BASTION_BONUS));
  }
  player.maxMp = player.baseMaxMp + extraMp;
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);
  player.maxJumps = player.mountState === 'riding' ? 3 : getMaxJumpsForLevel(player.level);
  player.jumpsRemaining = Math.min(player.jumpsRemaining, player.maxJumps);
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

export function upgradeSkillLevel(
  player: PlayerState,
  tier: 1 | 2 | 3 | 4,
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
    if (player.level === SECOND_JOB_LEVEL) {
      events.push({ type: 'toast', text: '2nd Arch Sigma Skills unlocked! Put 2nd Job SP into them in [K], then activate the tier.', tone: 'epic' });
    }
    if (player.level === JOB_TIER_LEVELS[3]) events.push({ type: 'toast', text: '4th Arch Sigma unlocked! Learn and activate your final skills in [K].', tone: 'epic' });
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
