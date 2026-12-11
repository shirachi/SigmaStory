// A new hero, or one rebuilt from a save: starting gear and every field set.
import { restoreJournal } from './fieldJournal';
import { emptyGear } from './gearSlots';
import { syncMainLine } from './mainLine';
import { COYOTE_TIME } from './playerMotion';
import { recalcPlayerDerivedStats } from './playerStats';
import { levelBudget, MAX_LEVEL, starterSkillTree, startingStats, xpForNextLevel } from './progression';
import { CharacterAppearance, DEFAULT_APPEARANCE, direction8ToAngle, GameMap, PlayerClass, PlayerState } from './types';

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
