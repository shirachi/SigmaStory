import { CLASS_SKILLS_TIER2, getActiveClassSkills, WING_CHARGE_TIME } from '../data/items';
import { WHEEL_GROW, FLURRY_RATE, STREAM_RATE, fourthPulse, stepFourth } from './fourthCombat';
import { stepAetherBeam, stepSkyVolley } from './heldSkills';
import { isMountCombatLocked } from './playerMount';
import { SKILL_BUFFER_TIME } from './playerMotion';
import { getEffectiveSkillCooldown, getScaledSkillDamage, isSkillUnlocked, skillRankOf } from './playerStats';
import { skillRankReqLevel } from './progression';
import { applyCircleHit, applyConeHit, applyLineHit, nextProjectileId, rollDamage } from './skillHits';
import { releaseSkill } from './skillRelease';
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
const TRIPLE_CLEAVE_AIM_OFFSETS = [0, -.12, .12];
function isPulseSkill(skill: SkillDef): boolean {
  return (skill.kind === 'ascendant' && skill.slot === 0) || skill.id === 'w2_solar_cleave' || skill.id === 'w3_inferno_cleave' || skill.kind === 'rapid_thrust' || skill.kind === 'arrow_burst';
}
function pulseInterval(skill: SkillDef): number {
  if(skill.tier===4)return skill.classId==='Warrior'?FLURRY_RATE:STREAM_RATE;
  return skill.kind === 'rapid_thrust' ? FLURRY_RATE : skill.kind === 'arrow_burst' ? 0.06 : 0.115;
}
export const WING_FOLLOW_THROUGH = 0.24;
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
  if (skill.tier===4) player.attackAnimTimer = skill.slot===0 ? pulseInterval(skill)*3 : skill.slot===3 ? .72 : .42;
  player.attackAnimDuration = player.attackAnimTimer;
  player.lastAttackAngle = angle;
  const contact = player.className === 'Archer' ? 0.56 : 0.32;
  const delay = wing
    ? WING_CHARGE_TIME
    : skill.kind === 'fire_pulse'
      ? 0
      : pulses
        ? (skill.kind === 'rapid_thrust' ? .05 : skill.kind === 'arrow_burst' ? player.attackAnimDuration * contact : .085)
        : player.attackAnimDuration * contact;
  player.pendingStrike = { min, max, delay, pulse: pulses ? 0 : undefined, tier: skill.tier ?? 1 };
  if(skill.tier===4){
    if(skill.id==='w4_eclipse')player.pendingStrike.delay=WHEEL_GROW;
    if(pulses) player.pendingStrike.delay=pulseInterval(skill)-1e-6;
    if(aim){player.pendingStrike.tx=aim.x;player.pendingStrike.tz=aim.z;}
  }
  if (skill.kind === 'fire_pulse') {
    player.pendingStrike.tx = player.x;
    player.pendingStrike.tz = player.z;
  }
  if (skill.kind === 'sky_volley') {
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
function releasePulse(player: PlayerState, skill: SkillDef, pulse: number, map: GameMap, mobs: MobState[], drops: WorldDrop[],
  projectiles: ProjectileState[], min: number, max: number, events: SimEvent[]): void {
  if(skill.tier===4)return fourthPulse({player,map,mobs,drops,events},min,max,skill.reach,pulse);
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
  const angle = player.lastAttackAngle + TRIPLE_CLEAVE_AIM_OFFSETS[pulse];
  const enhanced = skill.tier === 3;
  player.lastAttackStyle = 'flaming';
  events.push({ type: 'sfx', sound: 'flaming_slash' });
  events.push({ type: 'flaming_slash', x: player.x, y: player.y + .54 + pulse * .12, z: player.z, angle, reach: skill.reach });
  if (enhanced) events.push({ type: 'ember_storm', x: player.x, y: player.y + .6 + pulse * .12, z: player.z, angle, reach: skill.reach });
  applyConeHit(player, map, mobs, drops, angle, skill.reach, (68 * (enhanced ? 1.15 : 1)) * Math.PI / 180, min, max, true, events, 1);
}
let lastSkillWarnTime = 0;
function pushSkillWarn(events: SimEvent[], text: string): void {
  const now = performance.now();
  if (now - lastSkillWarnTime < 1200) return;
  lastSkillWarnTime = now;
  events.push({ type: 'toast', text, tone: 'warn' });
}
export function stepSkills(
  player: PlayerState,
  input: InputState,
  map: GameMap,
  mobs: MobState[],
  drops: WorldDrop[],
  projectiles: ProjectileState[],
  summons: SummonState[],
  dt: number,
  events: SimEvent[],
): void {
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
  stepFourth(player,map,mobs,drops,events,dt,input);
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
      if(skill.tier===4 && input.cursorAim)player.lastAttackAngle=Math.atan2(input.cursorAim.z-player.z,input.cursorAim.x-player.x);
      releasePulse(player, skill, pulse, map, mobs, drops, projectiles, strike.min, strike.max, events);
      player.pendingStrike = pulse < 2 ? { ...strike, pulse: pulse + 1, delay: pulseInterval(skill) + strike.delay } : null;
    }
  }
  stepAetherBeam(player, input, map, mobs, drops, dt, events);
  if (input.skillSlotPressed !== null && !(input.heldRepeat && input.skillSlotPressed===0 && player.bufferedSkill?.slot && player.skillCooldowns[player.bufferedSkill.slot]<=SKILL_BUFFER_TIME) && player.mountState !== 'riding' && player.mountState !== 'summoning') {
    player.bufferedSkill = { slot: input.skillSlotPressed, aim: input.aimWorld ?? null, ttl: SKILL_BUFFER_TIME };
  }
  if (player.bufferedSkill) {
    const busyRecovering = isMountCombatLocked(player) || Boolean(player.pendingStrike);
    if (!busyRecovering) {
      const { slot, aim } = player.bufferedSkill;
      const skills = getActiveClassSkills(player.className, player.jobTier);
      let skill: SkillDef | undefined = skills[slot];
      if (skill?.kind === 'arcane_beam' && player.beamTimer <= 0) skill = CLASS_SKILLS_TIER2[player.className][0];
      if (skill?.kind === 'arcane_beam' && skill.tier === 4 && player.beamTimer > 0) {
        player.bufferedSkill = null;
        return;
      }
      if (!skill) {
        player.bufferedSkill = null;
      } else if (!isSkillUnlocked(player, slot)) {
        player.bufferedSkill = null;
        const reqLv = skillRankReqLevel(player.jobTier, slot);
        pushSkillWarn(events, player.level < reqLv
          ? `${skill.name} unlocks at Level ${reqLv}!`
          : `Put a skill point in to unlock ${skill.name}! [K]`);
      } else if (player.skillCooldowns[skill.slot] <= 0) {
        player.bufferedSkill = null;
        if (player.mp < skill.mpCost) {
          pushSkillWarn(events, `Need ${skill.mpCost} MP for ${skill.name}!`);
        } else {
          const liveAim = aim ?? input.cursorAim ?? null;
          let angle = player.facingAngle;
          if (liveAim) {
            const adx = liveAim.x - player.x;
            const adz = liveAim.z - player.z;
            if (Math.hypot(adx, adz) > 0.05) {
              angle = Math.atan2(adz, adx);
              const screenDx = (adx - adz) * Math.SQRT1_2;
              const screenDz = (adx + adz) * Math.SQRT1_2;
              player.facing = vectorToDirection8(screenDx, screenDz, player.facing);
              player.facingAngle = angle;
            }
          }
          beginSkill(player, skill, angle, liveAim);
        }
      } else if (skill.kind === 'arcane_beam') {
        player.bufferedSkill = null;
      }
    }
    if (player.bufferedSkill) {
      const nextTtl = (player.bufferedSkill.ttl ?? SKILL_BUFFER_TIME) - dt;
      if (nextTtl <= 1e-6) player.bufferedSkill = null;
      else player.bufferedSkill.ttl = nextTtl;
    }
  }
}
