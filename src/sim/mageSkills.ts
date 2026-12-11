// What each Mage skill does when it goes off.
import { ICE_SPIRIT_BOLT_SHARE, ICE_SPIRIT_LIFETIME } from '../data/items';
import { isPositionBlocked, sampleSupportHeight } from './map';
import { damageMob } from './mobs';
import { AUTO_STEP_HEIGHT } from './playerMotion';
import { isRangedBasicSkill } from './playerStats';
import {
  applyCircleHit,
  applyConeHit,
  applyTidalHit,
  nextProjectileId,
  onMobKilledByPlayer,
  rollDamage,
} from './skillHits';
import { SkillCast } from './skillRelease';

let summonCounter = 0;

export function releaseMageSkill(cast: SkillCast): void {
  const {
    player, map, mobs, drops, projectiles, summons, strike, events, skill, evolved, hitLines, min, max, angle, dirX,
    dirZ,
  } = cast;
  switch (skill.kind) {
    case 'projectile':
    case 'fireball': {
      const isFire = skill.kind === 'fireball';
      player.lastAttackStyle = isFire ? 'flaming' : 'magic';
      events.push({ type: 'sfx', sound: isFire ? 'flaming_slash' : 'magic' });
      const speed = isFire ? (evolved ? 12.2 : 10.5) : evolved ? 15.5 : 13.5;
      const spreadAngles = !isFire && evolved ? [-0.08, 0.08] : [0];
      for (const off of spreadAngles) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: nextProjectileId(),
          fromPlayer: true,
          style: isFire ? 'fireball' : 'arcane_bolt',
          x: player.x + Math.cos(a) * 0.55,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.55,
          vx: Math.cos(a) * speed,
          vz: Math.sin(a) * speed,
          damage: dmg,
          radius: isFire ? (evolved ? 0.64 : 0.48) : evolved ? 0.4 : 0.32,
          splashRadius: isFire ? (evolved ? 3.5 : 2.2) : evolved ? 1.1 : 0,
          life: 0,
          maxLife: (evolved ? 1.0 : 0.85) * (isRangedBasicSkill(skill) ? 0.6 : 1),
          hitIds: new Set(),
        });
      }
      break;
    }
    case 'blink': {
      // Mage Cursor Blink: teleports toward cursor and emanates a freezing frost aura wave at arrival (1s freeze/slow)!
      player.lastAttackStyle = 'magic';
      const fromX = player.x;
      const fromZ = player.z;
      events.push({ type: 'sfx', sound: 'magic' });
      events.push({ type: 'camera_lock', duration: 0.24 });
      for (let i = 0; i < 12; i++) {
        const nx = player.x + dirX * (skill.reach / 12);
        const nz = player.z + dirZ * (skill.reach / 12);
        if (!isPositionBlocked(map, nx, nz, player.y + 0.2, player.radius, AUTO_STEP_HEIGHT, true)) {
          player.x = nx;
          player.z = nz;
        } else break;
      }
      const freezeRadius = evolved ? 4.4 : 3.4;
      events.push({ type: 'dash_blink', fromX, fromZ, toX: player.x, toZ: player.z, y: player.y + 0.5, color: 0x74d7ff });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.35, z: player.z, radius: freezeRadius, color: 0x64dfdf });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.5, z: player.z, radius: freezeRadius * 0.65, color: 0xe0fbff });
      // Freeze & slow all surrounding mobs for 1.0 second + deal frost wave damage!
      for (const mob of mobs) {
        if (!mob.alive) continue;
        const dist = Math.hypot(mob.x - player.x, mob.z - player.z);
        if (dist <= freezeRadius + mob.radius * 0.35 && Math.abs(mob.y - player.y) < 2.2) {
          mob.freezeTimer = Math.max(mob.freezeTimer ?? 0, 1.0);
        }
      }
      applyConeHit(player, map, mobs, drops, angle, freezeRadius, Math.PI, min, max, false, events, hitLines);
      break;
    }
    case 'chain_lightning': {
      player.lastAttackStyle = 'magic';
      events.push({ type: 'sfx', sound: 'lightning' });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.5, z: player.z, radius: evolved ? 4.4 : 3.2, color: 0x74d7ff });
      const candidates = mobs
        .filter((m) => m.alive && Math.hypot(m.x - player.x, m.z - player.z) <= skill.reach)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
        .slice(0, evolved ? 6 : 5);
      let prevX = player.x;
      let prevY = player.y + 0.85;
      let prevZ = player.z;
      if (candidates.length === 0) {
        events.push({ type: 'chain_arc', x1: prevX, y1: prevY, z1: prevZ, x2: prevX + dirX * 4.5, y2: prevY, z2: prevZ + dirZ * 4.5 });
      }
      for (const target of candidates) {
        events.push({ type: 'chain_arc', x1: prevX, y1: prevY, z1: prevZ, x2: target.x, y2: target.y + 0.65, z2: target.z });
        events.push({ type: 'aoe_burst', x: target.x, y: target.y + 0.4, z: target.z, radius: evolved ? 2.0 : 1.4, color: 0x3ef7ff });
        const dx = target.x - prevX;
        const dz = target.z - prevZ;
        const d = Math.hypot(dx, dz) || 1;
        for (let line = 0; line < hitLines; line++) {
          if (!target.alive) break;
          const { dmg, isCrit } = rollDamage(player, min, max);
          const prevLen = events.length;
          const killed = damageMob(target, dmg, dx / d, dz / d, true, isCrit, drops, events);
          if (line > 0) {
            for (let ei = prevLen; ei < events.length; ei++) {
              const ev = events[ei];
              if (ev.type === 'mob_hit') {
                ev.y += line * 0.32;
                ev.x += (line % 2 === 0 ? -1 : 1) * 0.14;
              }
            }
          }
          if (killed) onMobKilledByPlayer(player, target, events);
        }
        prevX = target.x;
        prevY = target.y + 0.65;
        prevZ = target.z;
      }
      break;
    }
    case 'arcane_beam': {
      // The cast only plays the pose and sound: stepAetherBeam deals the damage, the moment the beam touches a foe.
      player.lastAttackStyle = 'magic';
      events.push({ type: 'sfx', sound: 'magic' });
      break;
    }
    case 'tidal_wave': {
      player.lastAttackStyle = 'magic';
      events.push({ type: 'sfx', sound: 'magic' });
      // The wave VFX is drawn from the same origin, angle and shape (src/sim/tidalWave.ts).
      events.push({ type: 'tidal_wave', x: player.x, y: player.y + 0.3, z: player.z, angle, reach: skill.reach });
      applyTidalHit(player, map, mobs, drops, angle, min, max, events, hitLines);
      break;
    }
    case 'summon_spirit': {
      player.lastAttackStyle = 'magic';
      summons.length = 0; // one spirit at a time: recasting replaces it
      summons.push({
        id: `spirit_${summonCounter++}`,
        kind: 'ice_spirit',
        x: player.x - dirX * 0.8,
        y: player.y + 1.5,
        z: player.z - dirZ * 0.8,
        life: ICE_SPIRIT_LIFETIME,
        maxLife: ICE_SPIRIT_LIFETIME,
        attackTimer: 0.35,
        aimAngle: angle,
        sinceThrow: 99,
        // Each bolt carries half the slot's cast damage (one Glacial Rift cast): ~10 bolts per 20 s cooldown is
        // twice the tier-2 slot's sustained output (5 Glacial Rift casts in 20 s).
        min: Math.max(1, Math.round(min * ICE_SPIRIT_BOLT_SHARE)),
        max: Math.max(1, Math.round(max * ICE_SPIRIT_BOLT_SHARE)),
        reach: skill.reach,
      });
      events.push({ type: 'sfx', sound: 'magic' });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 1.2, z: player.z, radius: 1.8, color: 0x9be7ff });
      events.push({ type: 'toast', text: `${skill.name} answers your call! (${ICE_SPIRIT_LIFETIME}s)`, tone: 'epic' });
      break;
    }
    case 'fire_pulse': {
      // Centred on the hero's position at cast time (captured in beginSkill), for both the flames and the hit.
      player.lastAttackStyle = 'flaming';
      const r = skill.reach;
      const cx = strike.tx ?? player.x;
      const cz = strike.tz ?? player.z;
      events.push({ type: 'sfx', sound: 'boss_roar' });
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'inferno_pulse', x: cx, y: player.y + 0.06, z: cz, radius: r });
      const ground = sampleSupportHeight(map,cx,cz,.25,player.y+1,true);
      player.inferno = {x:cx,y:ground > -50 ? ground : player.groundY,z:cz,radius:r,age:0,ticks:0,
        min:Math.max(1,Math.round(min*.25)),max:Math.max(1,Math.round(max*.25))};
      applyCircleHit(player, map, mobs, drops, cx, cz, player.y, r, min, max, true, events, hitLines, 3.0);
      break;
    }
  }
}
