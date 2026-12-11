// Landing a hero's hit: damage rolls, the shapes skills hit, and what a kill is worth.
import { TIDAL_PUSH_DISTANCE } from '../data/items';
import { recordFieldKill } from './fieldJournal';
import { getTrainingDummies, getZoneInfoAt } from './map';
import { damageMob, shoveMob } from './mobs';
import { recordQuestKill } from './playerQuests';
import { recalcPlayerDerivedStats } from './playerStats';
import { inTidalWave } from './tidalWave';
import { GameMap, MobState, PlayerState, SimEvent, WorldDrop } from './types';

let projCounter = 0;

/** Id for the next shot the hero fires. */
export function nextProjectileId(): string {
  return `proj_${projCounter++}`;
}

/** Rolls one hit in [min, max] with the hero's crit chance (×1.45 on a crit). */
export function rollPlayerDamage(player: Readonly<PlayerState>, min: number, max: number): { dmg: number; isCrit: boolean } {
  return rollDamage(player, min, max);
}

export function rollDamage(player: Readonly<PlayerState>, min: number, max: number): { dmg: number; isCrit: boolean } {
  let dmg = min + Math.floor(Math.random() * (max - min + 1));
  const isCrit = Math.random() < player.critChance;
  if (isCrit) dmg = Math.round(dmg * 1.45);
  return { dmg, isCrit };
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

export function applyConeHit(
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
export function hitDummyLines(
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
export function hitMobLines(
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
export function applyLineHit(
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
export function applyCircleHit(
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
export function applyTidalHit(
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
export function pickCometTarget(player: PlayerState, mobs: MobState[], angle: number, reach: number): MobState | null {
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
