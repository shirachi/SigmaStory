import { skillHeight } from './skillHeight';
import { getActiveClassSkills, TIDAL_PUSH_DISTANCE } from '../data/items';
import { recordFieldKill } from './fieldJournal';
import { getTrainingDummies, getZoneInfoAt } from './map';
import { damageMob, shoveMob } from './mobs';
import { recordQuestKill } from './playerQuests';
import { recalcPlayerDerivedStats } from './playerStats';
import { inTidalWave } from './tidalWave';
import { DamageKind, GameMap, MobState, PlayerState, SimEvent, WorldDrop } from './types';

export function inferSkillDamageKind(player: Readonly<PlayerState>, isFlaming: boolean): DamageKind {
  if (isFlaming) return 'fire';
  const skill = getActiveClassSkills(player.className, player.jobTier)[player.lastSkillSlot];
  if (!skill) return 'basic';
  if (skill.kind === 'flaming_melee' || skill.kind === 'fire_pulse' || skill.kind === 'fireball') return 'fire';
  if (skill.kind === 'blink' || skill.kind === 'tidal_wave' || skill.kind === 'summon_spirit') return 'ice';
  if (skill.kind === 'chain_lightning') return 'lightning';
  if (skill.kind === 'poison_volley') return 'poison';
  if (skill.kind === 'arcane_beam' || skill.kind === 'projectile' || (player.className === 'Mage' && skill.kind === 'ascendant')) return 'arcane';
  return player.lastSkillSlot === 0 ? 'basic' : 'skill';
}

const DAMAGE_LINE_RISE = 0.32;
const AIM_CONE_COSINE = 0.5;

let projCounter = 0;

export function nextProjectileId(): string {
  return `proj_${projCounter++}`;
}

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
  const damageKind = inferSkillDamageKind(player, isFlaming);

  for (const prop of getTrainingDummies(map)) {
    const dx = prop.x - player.x;
    const dz = prop.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= reach + prop.halfWidth * 0.35 && Math.abs(prop.baseY - player.y) < skillHeight(1.35)) {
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
            damageKind,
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
    if (dist <= reach + mob.radius * 0.35 && Math.abs(mob.y - player.y) < skillHeight(1.5)) {
      if (dist < 0.42 || (dx * dirX + dz * dirZ) / dist >= Math.cos(halfArc)) {
        const nx = dist > 0.001 ? dx / dist : dirX;
        const nz = dist > 0.001 ? dz / dist : dirZ;
        for (let line = 0; line < hitLines; line++) {
          if (!mob.alive) break;
          const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
          if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
          const prevLen = events.length;
          const killed = damageMob(mob, dmg, nx, nz, isFlaming, isCrit, drops, events, flinch, damageKind);
          if (line > 0) {
            for (let ei = prevLen; ei < events.length; ei++) {
              const ev = events[ei];
              if (ev.type === 'mob_hit') {
                ev.y += line * DAMAGE_LINE_RISE;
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

export function hitDummyLines(
  player: PlayerState, prop: ReturnType<typeof getTrainingDummies>[number], lines: number,
  minDmg: number, maxDmg: number, nx: number, nz: number, isFlaming: boolean, events: SimEvent[],
  damageKind = inferSkillDamageKind(player, isFlaming),
): void {
  for (let line = 0; line < lines; line++) {
    const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
    if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
    events.push({
      type: 'dummy_hit', propId: prop.id,
      x: prop.x + (line - (lines - 1) / 2) * 0.14, y: prop.baseY + prop.height + line * 0.28, z: prop.z,
      damage: dmg, hitDirX: nx, hitDirZ: nz, isCrit, isFlaming, damageKind,
    });
  }
}

export function hitMobLines(
  player: PlayerState, mob: MobState, lines: number, minDmg: number, maxDmg: number,
  nx: number, nz: number, isFlaming: boolean, drops: WorldDrop[], events: SimEvent[], flinch = true,
  damageKind = inferSkillDamageKind(player, isFlaming),
): void {
  for (let line = 0; line < lines; line++) {
    if (!mob.alive) break;
    const { dmg, isCrit } = rollDamage(player, minDmg, maxDmg);
    if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
    const prevLen = events.length;
    const killed = damageMob(mob, dmg, nx, nz, isFlaming, isCrit, drops, events, flinch, damageKind);
    if (line > 0) {
      for (let ei = prevLen; ei < events.length; ei++) {
        const ev = events[ei];
        if (ev.type === 'mob_hit') {
          ev.y += line * DAMAGE_LINE_RISE;
          ev.x += (line % 2 === 0 ? -1 : 1) * 0.14;
        }
      }
    }
    if (killed) onMobKilledByPlayer(player, mob, events);
  }
}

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
      && Math.abs(prop.baseY - player.y) < skillHeight(1.35)) {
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
      && Math.abs(mob.y - player.y) < skillHeight(1.5)) {
      hitMobLines(player, mob, hitLines, minDmg, maxDmg, dirX, dirZ, isFlaming, drops, events);
    }
  }
}

export function applyCircleHit(
  player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], cx: number, cz: number, cy: number,
  radius: number, minDmg: number, maxDmg: number, isFlaming: boolean, events: SimEvent[], hitLines: number, dyLimit: number,
): void {
  for (const prop of getTrainingDummies(map)) {
    const dx = prop.x - cx;
    const dz = prop.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist <= radius + prop.halfWidth * 0.35 && Math.abs(prop.baseY - cy) < skillHeight(dyLimit)) {
      hitDummyLines(player, prop, hitLines, minDmg, maxDmg, dist > 0.01 ? dx / dist : 1, dist > 0.01 ? dz / dist : 0, isFlaming, events);
    }
  }
  for (const mob of mobs) {
    if (!mob.alive) continue;
    const dx = mob.x - cx;
    const dz = mob.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist <= radius + mob.radius * 0.35 && Math.abs(mob.y - cy) < skillHeight(dyLimit)) {
      hitMobLines(player, mob, hitLines, minDmg, maxDmg, dist > 0.01 ? dx / dist : 1, dist > 0.01 ? dz / dist : 0, isFlaming, drops, events);
    }
  }
}

export function applyTidalHit(
  player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], angle: number,
  minDmg: number, maxDmg: number, events: SimEvent[], hitLines: number,
): void {
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  for (const prop of getTrainingDummies(map)) {
    if (Math.abs(prop.baseY - player.y) < skillHeight(1.35) && inTidalWave(prop.x - player.x, prop.z - player.z, angle, prop.halfWidth * 0.6)) {
      hitDummyLines(player, prop, hitLines, minDmg, maxDmg, dirX, dirZ, false, events, 'ice');
    }
  }
  for (const mob of mobs) {
    if (!mob.alive || Math.abs(mob.y - player.y) >= skillHeight(1.5)) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    if (!inTidalWave(dx, dz, angle, mob.radius * 0.6)) continue;
    const dist = Math.hypot(dx, dz);
    const nx = dist > 0.001 ? dx / dist : dirX;
    const nz = dist > 0.001 ? dz / dist : dirZ;
    hitMobLines(player, mob, hitLines, minDmg, maxDmg, nx, nz, false, drops, events, false, 'ice');
    if (mob.alive) shoveMob(mob, nx, nz, TIDAL_PUSH_DISTANCE);
  }
}

export function pickCometTarget(player: PlayerState, mobs: MobState[], angle: number, reach: number): MobState | null {
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  let best: MobState | null = null;
  let bestScore = Infinity;
  for (const mob of mobs) {
    if (!mob.alive || mob.kind === 'healing_pillar' || Math.abs(mob.y - player.y) > skillHeight(3)) continue;
    const dx = mob.x - player.x;
    const dz = mob.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > reach + mob.radius || dist < 0.01) continue;
    const along = dx * dirX + dz * dirZ;
    if (along < dist * AIM_CONE_COSINE) continue;
    const score = Math.abs(dx * dirZ - dz * dirX) + dist * 0.15;
    if (score < bestScore) {
      bestScore = score;
      best = mob;
    }
  }
  return best;
}
