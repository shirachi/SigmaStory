// What each Warrior skill does when its swing connects.
import { IRON_BASTION_DURATION, WING_SCISSOR_HALF_ARC_DEG } from '../data/items';
import { recalcPlayerDerivedStats } from './playerStats';
import { applyCircleHit, applyConeHit } from './skillHits';
import { SkillCast } from './skillRelease';

export function releaseWarriorSkill(cast: SkillCast): void {
  const { player, map, mobs, drops, events, skill, evolved, hitLines, min, max, angle, dirX, dirZ } = cast;
  switch (skill.kind) {
    case 'melee':
      player.lastAttackStyle = evolved ? 'flaming' : 'normal';
      events.push({ type: 'sfx', sound: 'slash' });
      events.push({ type: 'slash', x: player.x, y: player.y + 0.65, z: player.z, angle, reach: skill.reach });
      if (evolved) {
        events.push({ type: 'aoe_burst', x: player.x + dirX * 1.4, y: player.y + 0.55, z: player.z + dirZ * 1.4, radius: 1.5, color: 0xff6b6b });
      }
      applyConeHit(player, map, mobs, drops, angle, skill.reach, ((evolved ? 64 : 56) * Math.PI) / 180, min, max, evolved, events, hitLines);
      break;
    case 'flaming_melee':
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'flaming_slash', x: player.x, y: player.y + 0.65, z: player.z, angle, reach: skill.reach });
      if (evolved) {
        events.push({ type: 'aoe_burst', x: player.x + dirX * 2.3, y: player.y + 0.5, z: player.z + dirZ * 2.3, radius: 2.6, color: 0xff922b });
      }
      applyConeHit(player, map, mobs, drops, angle, skill.reach, ((evolved ? 78 : 68) * Math.PI) / 180, min, max, true, events, hitLines);
      break;
    case 'dash_melee': {
      // Modified Warrior Leap-Slash: high-arc jump toward cursor, unleashing a massive circular slash upon landing!
      player.lastAttackStyle = 'flaming';
      player.travelAttack = null;
      const leapVy = evolved ? 10.6 : 9.4;
      const leapSpeed = evolved ? 12.2 : 10.4;
      player.vy = leapVy;
      player.vx = dirX * leapSpeed;
      player.vz = dirZ * leapSpeed;
      player.grounded = false;
      player.leapSlamAttack = {
        dx: dirX,
        dz: dirZ,
        angle,
        min,
        max,
        radius: evolved ? 4.4 : 3.4,
        hitLines: evolved ? 2 : 1,
        evolved,
        speed: leapSpeed,
      };
      events.push({ type: 'sfx', sound: 'jump' });
      events.push({ type: 'jumped', x: player.x, y: player.y, z: player.z });
      break;
    }
    case 'warcry_aoe':
      player.lastAttackStyle = 'flaming';
      player.buffTimer = evolved ? 10.0 : 8.0;
      events.push({ type: 'sfx', sound: 'boss_roar' });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.35, z: player.z, radius: skill.reach, color: evolved ? 0xff4500 : 0xffd166 });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.55, z: player.z, radius: skill.reach * 0.65, color: 0xfff3b0 });
      events.push({ type: 'flaming_slash', x: player.x, y: player.y + 0.65, z: player.z, angle, reach: skill.reach * 0.85 });
      events.push({ type: 'toast', text: `${skill.name}! +4 ATK & +3 DEF for ${evolved ? 10 : 8}s`, tone: 'epic' });
      applyConeHit(player, map, mobs, drops, angle, skill.reach, Math.PI, min, max, true, events, hitLines);
      break;
    case 'guard_buff': {
      // Iron Bastion: full heal, +50% DEF / +50% max HP (recalcPlayerDerivedStats), and a stance shockwave.
      player.lastAttackStyle = 'flaming';
      player.guardBuffTimer = IRON_BASTION_DURATION;
      recalcPlayerDerivedStats(player);
      player.hp = player.maxHp;
      events.push({ type: 'sfx', sound: 'boss_roar' });
      events.push({ type: 'ground_slam', x: player.x, y: player.y + 0.14, z: player.z, radius: skill.reach, color: 0xc9d6ff });
      events.push({ type: 'aoe_burst', x: player.x, y: player.y + 0.9, z: player.z, radius: 1.6, color: 0xffd166 });
      events.push({ type: 'toast', text: `${skill.name}! Full heal, +50% DEF & +50% Max HP for ${IRON_BASTION_DURATION}s`, tone: 'epic' });
      applyCircleHit(player, map, mobs, drops, player.x, player.z, player.y, skill.reach, min, max, false, events, hitLines, 2.2);
      break;
    }
    case 'wing_scissor': {
      // The two wing swords (drawn while charging) shear forward like scissors.
      player.lastAttackStyle = 'flaming';
      events.push({ type: 'sfx', sound: 'flaming_slash' });
      events.push({ type: 'sfx', sound: 'boss_roar' });
      // The VFX sweeps the swords across exactly this cone (WING_SCISSOR_REACH, WING_SCISSOR_HALF_ARC_DEG).
      events.push({ type: 'scissor_slash', x: player.x, y: player.y + 0.7, z: player.z, angle, reach: skill.reach });
      applyConeHit(player, map, mobs, drops, angle, skill.reach, (WING_SCISSOR_HALF_ARC_DEG * Math.PI) / 180, min, max, true, events, hitLines);
      break;
    }
  }
}
