// Skills that keep going after the cast: the Archer's Skyfall and the Mage's Aether Beam.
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

/** The beam stays lit this long after the last held frame, so multi-tick frames never flicker it. */
const BEAM_GRACE = 0.12;

/** Longest the Skyfall rise may take before the hover and the rain start anyway (blocked by a ledge, say). */
const SKYFALL_MAX_RISE = 1.0;

/**
 * Ticks the Archer's Skyfall: once the leap peaks (or SKYFALL_MAX_RISE passes) the rain starts, one wave every
 * SKYFALL_WAVE_INTERVAL until all `lines` waves have fallen; the hover clock runs from the peak too.
 */
export function stepSkyVolley(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[], dt: number, events: SimEvent[]): void {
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
export function stepAetherBeam(player: PlayerState, input: InputState, map: GameMap, mobs: MobState[], drops: WorldDrop[],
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
