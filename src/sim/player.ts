import {
  AETHER_BEAM_MP_PER_SEC,
  AETHER_BEAM_PULSE_SPEEDUP,
  CLASS_SKILLS_TIER2,
  getActiveClassSkills,
  SKYFALL_GLIDE_SPEED,
  SKYFALL_RADIUS,
  SKYFALL_WAVE_INTERVAL,
  WING_CHARGE_TIME,
} from '../data/items';
import { getTileAt, getTrainingDummies, isPositionBlocked, resolveEntityPosition, sampleSupportHeight } from './map';
import { damageMob } from './mobs';
import { skillRankReqLevel } from './progression';
export { xpForNextLevel } from './progression';
export { AUTO_STEP_HEIGHT } from './playerMotion';
export {
  DOUBLE_JUMP_LEVEL, getCdrPercent, getEffectiveSkillCooldown, getMaxJumpsForLevel, skillRank, skillRankOf,
  isSkillUnlocked, spendableSp, maxJobTierForLevel, usableJobTier, setPlayerJobTier, getScaledSkillDamage,
  recalcPlayerDerivedStats, allocateStatPoint, upgradeSkillLevel, grantPlayerXp,
} from './playerStats';
export {
  SNAIL_MOUNT_LEVEL, SNAIL_MOUNT_ANIM_TIME, SNAIL_DISMOUNT_ANIM_TIME, isMountCombatLocked, toggleSnailMount,
} from './playerMount';
export {
  addItemToInventory, removeItemFromInventory, isItemEquipped, equipInventoryItem, unequipSlot, useConsumableItem,
  buyShopItem, sellInventoryItem,
} from './playerInventory';
export {
  getQuestCount, getQuestRewards, getQuestStatus, getNpcQuestMarker, acceptQuest, completeQuest, recordQuestKill,
} from './playerQuests';
export { starterEquipment, createInitialPlayer } from './newPlayer';
export {
  respawnSecondsRemaining, triggerPlayerDeath, respawnPlayer, applyHazardDamage, applyLaserKnockback, damagePlayer,
} from './playerHealth';
export { rollPlayerDamage, onMobKilledByPlayer } from './skillHits';
import {
  GameMap,
  InputState,
  MobState,
  PlayerState,
  ProjectileState,
  SimEvent,
  SkillDef,
  SummonState,
  vectorToDirection8,
  WorldDrop,
} from './types';
import {
  getEffectiveSkillCooldown,
  getMaxJumpsForLevel,
  getScaledSkillDamage,
  isSkillUnlocked,
  recalcPlayerDerivedStats,
  skillRankOf,
} from './playerStats';
import { isMountCombatLocked, toggleSnailMount } from './playerMount';
import { quickPotion } from './playerInventory';
import {
  AIR_ACCEL,
  AIR_DECEL,
  AUTO_STEP_HEIGHT,
  BASE_MOVE_SPEED,
  COYOTE_TIME,
  DOUBLE_JUMP_BOOST,
  DOUBLE_JUMP_VY,
  GRAVITY,
  GROUND_ACCEL,
  GROUND_DECEL,
  JUMP_BUFFER_TIME,
  JUMP_VELOCITY,
} from './playerMotion';
import { applyHazardDamage } from './playerHealth';
import {
  applyCircleHit,
  applyConeHit,
  applyLineHit,
  hitDummyLines,
  hitMobLines,
  nextProjectileId,
  onMobKilledByPlayer,
  rollDamage,
} from './skillHits';
import { releaseSkill } from './skillRelease';
export const TOWN_TELEPORT_COOLDOWN_SEC = 180;

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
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
      id: nextProjectileId(),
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
