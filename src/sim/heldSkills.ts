import { skillHeight } from './skillHeight';
import {
  AETHER_BEAM_MP_PER_SEC,
  AETHER_BEAM_PULSE_SPEEDUP,
  getActiveClassSkills,
  SKYFALL_RADIUS,
  SKYFALL_WAVE_INTERVAL,
} from '../data/items';
import { getTrainingDummies, sampleSupportHeight } from './map';
import { isMountCombatLocked } from './playerMount';
import { getEffectiveSkillCooldown, getScaledSkillDamage, isSkillUnlocked, skillRankOf } from './playerStats';
import { applyCircleHit, hitDummyLines, hitMobLines } from './skillHits';
import { GameMap, InputState, MobState, PlayerState, SimEvent, WorldDrop } from './types';
import { BEAM_RATE, BEAM_SCALE } from '../data/fourthJob';
import { FLY_RATE } from './fourthCombat';
const BEAM_GRACE = 0.12;
const SKYFALL_MAX_RISE = 1.0;
export function stepSkyVolley(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], dt: number, events: SimEvent[]): void {
  const sky = player.skyVolley;
  if (!sky) return;
  sky.elapsed += dt;
  if (sky.following) {
    sky.x=player.x;sky.z=player.z;sky.y=player.groundY;
    if(player.vy<=0) sky.peaked=true;
    if(sky.peaked) sky.hover=Math.max(0,sky.hover-dt);
    sky.nextWave-=dt;
    if(sky.nextWave<=1e-6 && sky.waves<sky.lines){
      sky.waves++;sky.nextWave+=FLY_RATE;
      events.push({type:'sfx',sound:'a4_rain'});
      applyCircleHit(player,map,mobs,drops,sky.x,sky.z,sky.y,sky.following,sky.min,sky.max,false,events,1,4);
    }
    if(sky.waves===sky.lines && sky.hover<=0)player.skyVolley=null;
    return;
  }
  if (!sky.peaked) {
    if (player.vy > 0 && sky.elapsed < SKYFALL_MAX_RISE) return;
    sky.peaked = true;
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
let beamClock = 0;
const beamReadyAt = new Map<string, number>();
function pulseAetherBeam(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], dt: number, events: SimEvent[]): void {
  const skill = getActiveClassSkills(player.className, player.jobTier)[0];
  const halfTickToRoundNotCeil = dt * 0.5;
  const now = beamClock + halfTickToRoundNotCeil;
  const angle = player.beamAngle;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const reach = skill.reach;
  const halfWidth = 0.55 * (skill.tier===4 ? BEAM_SCALE : 1);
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
      && Math.abs(prop.baseY - player.y) < skillHeight(1.35)) {
      if (!dmg) {
        dmg = getScaledSkillDamage(skill, player);
        interval = getEffectiveSkillCooldown(skill, skillRankOf(player, skill), player.stats.cdr) / AETHER_BEAM_PULSE_SPEEDUP / (skill.tier===4 ? BEAM_RATE : 1);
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
      && Math.abs(mob.y - player.y) < skillHeight(1.5)) {
      if (!dmg) {
        dmg = getScaledSkillDamage(skill, player);
        interval = getEffectiveSkillCooldown(skill, skillRankOf(player, skill), player.stats.cdr) / AETHER_BEAM_PULSE_SPEEDUP / (skill.tier===4 ? BEAM_RATE : 1);
      }
      beamReadyAt.set(mob.id, beamClock + interval);
      hitMobLines(player, mob, lines, dmg.min, dmg.max, dirX, dirZ, false, drops, events);
    }
  }
}
export function stepAetherBeam(player: PlayerState, input: InputState, map: GameMap, mobs: MobState[], drops: WorldDrop[],
  dt: number, events: SimEvent[]): void {
  beamClock += dt;
  const beamSkill = player.className === 'Mage' && player.jobTier >= 3;
  if (beamSkill && input.skillSlotPressed === 0 && !isMountCombatLocked(player) && isSkillUnlocked(player, 0)) {
    const lit = player.beamTimer > 0;
    const hasMpToKeepLit = player.mp > 0;
    const hasMpToRelightWithoutFlicker = player.mp >= AETHER_BEAM_MP_PER_SEC;
    if (lit ? hasMpToKeepLit : hasMpToRelightWithoutFlicker) {
      if(player.jobTier===4 && (!lit || player.beamMpAccum+AETHER_BEAM_MP_PER_SEC*dt>=1))events.push({type:'sfx',sound:lit?'m4_hum':'m4_prism'});
      player.beamTimer = BEAM_GRACE;
      const aim = input.aimWorld;
      if (aim && Math.hypot(aim.x - player.x, aim.z - player.z) > 0.05) player.beamAngle = Math.atan2(aim.z - player.z, aim.x - player.x);
      else if (!lit) player.beamAngle = player.facingAngle;
    }
  }
  if (player.beamTimer <= 0) return;
  if (!beamSkill || !isSkillUnlocked(player, 0)) {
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
