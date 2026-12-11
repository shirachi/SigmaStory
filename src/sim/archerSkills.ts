// What each Archer skill does when the string is let go.
import {
  RICOCHET_BOUNCES,
  RICOCHET_LEG_TIME,
  RICOCHET_SPEED,
  SKYFALL_HOVER_TIME,
  SKYFALL_JUMP_HEIGHT,
} from '../data/items';
import { damageMob } from './mobs';
import { GRAVITY } from './playerMotion';
import { isRangedBasicSkill } from './playerStats';
import { nextProjectileId, onMobKilledByPlayer, pickCometTarget, rollDamage } from './skillHits';
import { SkillCast } from './skillRelease';

export function releaseArcherSkill(cast: SkillCast): void {
  const {
    player, mobs, drops, projectiles, strike, events, skill, evolved, hitLines, min, max, angle, dirX, dirZ,
  } = cast;
  switch (skill.kind) {
    case 'arrow':
    case 'volley': {
      const isVolley = skill.kind === 'volley';
      player.lastAttackStyle = isVolley || evolved ? 'flaming' : 'arrow';
      events.push({ type: 'sfx', sound: isVolley ? 'flaming_slash' : 'arrow' });
      const offsets = isVolley
        ? evolved
          ? [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45]
          : [-0.34, -0.17, 0, 0.17, 0.34]
        : evolved
          ? [-0.06, 0.06]
          : [0];
      for (const off of offsets) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: nextProjectileId(),
          fromPlayer: true,
          style: isVolley || evolved ? 'flame_arrow' : 'arrow',
          x: player.x + Math.cos(a) * 0.5,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.5,
          vx: Math.cos(a) * (evolved ? 17.0 : 15.5),
          vz: Math.sin(a) * (evolved ? 17.0 : 15.5),
          damage: dmg,
          radius: evolved ? 0.36 : 0.3,
          splashRadius: isVolley && evolved ? 1.2 : 0,
          life: 0,
          maxLife: (evolved ? 0.85 : 0.75) * (isRangedBasicSkill(skill) ? 0.6 : 1),
          hitIds: new Set(),
        });
      }
      break;
    }
    case 'vault_shot': {
      // Archer Cursor Backstep Volley: leaps BACKWARDS away from cursor while firing an arrow volley FORWARD!
      player.lastAttackStyle = 'arrow';
      events.push({ type: 'sfx', sound: 'dash' });
      events.push({ type: 'sfx', sound: 'arrow' });
      events.push({ type: 'camera_lock', duration: 0.22 });
      const fan = evolved ? [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36] : [-0.28, -0.14, 0, 0.14, 0.28];
      for (const off of fan) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: nextProjectileId(),
          fromPlayer: true,
          style: evolved ? 'flame_arrow' : 'arrow',
          x: player.x + Math.cos(a) * 0.5,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.5,
          vx: Math.cos(a) * (evolved ? 17.0 : 15.5),
          vz: Math.sin(a) * (evolved ? 17.0 : 15.5),
          damage: dmg,
          radius: evolved ? 0.36 : 0.3,
          splashRadius: evolved ? 1.0 : 0,
          life: 0,
          maxLife: 0.78,
          hitIds: new Set(),
        });
      }
      player.travelAttack = { dx: -dirX, dz: -dirZ, remaining: evolved ? 4.2 : 3.3, angle, min, max, strike: false };
      player.vy = Math.max(evolved ? 6.6 : 5.8, player.vy);
      player.grounded = false;
      break;
    }
    case 'arrow_rain': {
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      const cx = player.x + dirX * 3.6;
      const cz = player.z + dirZ * 3.6;
      const blastR = evolved ? 4.8 : 3.8;
      events.push({type:'arrow_ring',x:cx,y:player.y+.08,z:cz,radius:blastR});
      events.push({ type: 'aoe_burst', x: cx, y: player.y + 0.4, z: cz, radius: blastR, color: evolved ? 0xff922b : 0xffe066 });
      events.push({ type: 'aoe_burst', x: cx, y: player.y + 0.8, z: cz, radius: blastR * 0.62, color: 0xffffff });
      for (const mob of mobs) {
        if (!mob.alive) continue;
        if (Math.hypot(mob.x - cx, mob.z - cz) <= blastR + 0.3) {
          for (let line = 0; line < hitLines; line++) {
            if (!mob.alive) break;
            const { dmg, isCrit } = rollDamage(player, min, max);
            if (line === 0) events.push({ type: 'sfx', sound: isCrit ? 'crit' : 'hit' });
            const prevLen = events.length;
            const killed = damageMob(mob, dmg, dirX, dirZ, true, isCrit, drops, events);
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
      }
      break;
    }
    case 'poison_volley': {
      player.lastAttackStyle = 'arrow';
      events.push({ type: 'sfx', sound: 'arrow' });
      for (const off of [-0.15, 0, 0.15]) {
        const a = angle + off;
        const { dmg } = rollDamage(player, min, max);
        projectiles.push({
          id: nextProjectileId(),
          fromPlayer: true,
          style: 'venom_arrow',
          x: player.x + Math.cos(a) * 0.5,
          y: player.y + 0.72,
          z: player.z + Math.sin(a) * 0.5,
          vx: Math.cos(a) * 17.0,
          vz: Math.sin(a) * 17.0,
          damage: dmg,
          radius: 0.36,
          splashRadius: 0,
          life: 0,
          maxLife: 0.85,
          hitIds: new Set(),
          onHit: 'poison',
        });
      }
      break;
    }
    case 'sky_volley': {
      // Skyfall: leap, hover ~1 s, and rain the arrow ring on the ground target chosen at cast time.
      player.lastAttackStyle = 'arrow';
      // Exempt from the short-hop cut (stepPlayer), so the peak is SKYFALL_JUMP_HEIGHT whether or not jump is held.
      player.vy = Math.max(player.vy, Math.sqrt(2 * GRAVITY * SKYFALL_JUMP_HEIGHT));
      player.grounded = false;
      player.skyVolley = {
        elapsed: 0,
        hover: SKYFALL_HOVER_TIME,
        x: strike.tx ?? player.x + dirX * skill.reach,
        z: strike.tz ?? player.z + dirZ * skill.reach,
        y: player.groundY,
        min,
        max,
        lines: hitLines,
        waves: 0,
        nextWave: 0,
        peaked: false,
      };
      events.push({ type: 'sfx', sound: 'jump' });
      events.push({ type: 'jumped', x: player.x, y: player.y, z: player.z });
      break;
    }
    case 'bounce_arrow': {
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      // One roll for the whole flight: every enemy it strikes takes this hit once (2× a tier-2 barrage cast).
      const { dmg } = rollDamage(player, min, max);
      projectiles.push({
        id: nextProjectileId(),
        fromPlayer: true,
        style: 'comet_arrow',
        x: player.x + dirX * 0.5,
        y: player.y + 0.72,
        z: player.z + dirZ * 0.5,
        vx: dirX * RICOCHET_SPEED,
        vz: dirZ * RICOCHET_SPEED,
        damage: dmg,
        radius: 0.42,
        splashRadius: 0,
        life: 0,
        // With no target in the aim cone it flies straight for its reach; a locked arrow gets a whole leg.
        maxLife: skill.reach / RICOCHET_SPEED,
        hitIds: new Set(),
        bounces: RICOCHET_BOUNCES,
        homing: null,
        homingTime: 0,
      });
      const arrow = projectiles[projectiles.length - 1];
      arrow.homing = pickCometTarget(player, mobs, angle, skill.reach);
      if (arrow.homing) arrow.maxLife = RICOCHET_LEG_TIME;
      break;
    }
  }
}
