// Getting hurt, dying and coming back.
import { resetUnhurtHunt } from './fieldJournal';
import { inBrineglassTown } from './frontierMap';
import { resolveEntityPosition } from './map';
import { AUTO_STEP_HEIGHT } from './playerMotion';
import { getMaxJumpsForLevel, recalcPlayerDerivedStats } from './playerStats';
import { GameMap, PlayerState, SimEvent } from './types';

const RESPAWN_DELAY_MS = 5_000;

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
