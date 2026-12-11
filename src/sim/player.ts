import { getActiveClassSkills, SKYFALL_GLIDE_SPEED } from '../data/items';
import { getTileAt, getTrainingDummies, isPositionBlocked, resolveEntityPosition, sampleSupportHeight } from './map';
import { damageMob } from './mobs';
import {
  GameMap,
  InputState,
  MobState,
  PlayerState,
  ProjectileState,
  SimEvent,
  SummonState,
  vectorToDirection8,
  WorldDrop,
} from './types';
import { getMaxJumpsForLevel, recalcPlayerDerivedStats } from './playerStats';
import { toggleSnailMount } from './playerMount';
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
import { applyConeHit, onMobKilledByPlayer, rollDamage } from './skillHits';
import { stepSkills } from './skillCast';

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
export { WING_FOLLOW_THROUGH } from './skillCast';

export const TOWN_TELEPORT_COOLDOWN_SEC = 180;

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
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

  stepSkills(player, input, map, mobs, drops, projectiles, summons, dt, events);
}
