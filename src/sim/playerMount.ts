import { getMaxJumpsForLevel } from './playerStats';
import { PlayerState, SimEvent } from './types';
export const SNAIL_MOUNT_LEVEL = 10;

export const SNAIL_MOUNT_ANIM_TIME = 0.85;

export const SNAIL_DISMOUNT_ANIM_TIME = 0.55;

export function isMountCombatLocked(player: Readonly<PlayerState>): boolean {
  return player.mountState === 'summoning' || player.mountState === 'riding';
}

export function toggleSnailMount(player: PlayerState, events: SimEvent[]): void {
  if (player.dead) return;
  if (player.level < SNAIL_MOUNT_LEVEL) {
    events.push({ type: 'toast', text: `Giant Snail Mount unlocks at Level ${SNAIL_MOUNT_LEVEL}.`, tone: 'warn' });
    return;
  }
  if (player.mountState === 'summoning' || player.mountState === 'dismissing') return;
  if (player.mountState === 'none') {
    player.mountState = 'summoning';
    player.mountAnimTimer = SNAIL_MOUNT_ANIM_TIME;
    player.fourth = undefined;
    player.pendingStrike = player.bufferedSkill = player.travelAttack = player.leapSlamAttack = player.skyVolley = null;
    player.attackAnimTimer = player.beamTimer = 0;
    events.push({ type: 'sfx', sound: 'mount_whistle' });
    events.push({ type: 'mount_changed', state: 'summoning' });
    events.push({ type: 'toast', text: 'Summoning Giant Snail Mount!', tone: 'info', icon: 'snail_mount' });
  } else {
    player.mountState = 'dismissing';
    player.mountAnimTimer = SNAIL_DISMOUNT_ANIM_TIME;
    player.maxJumps = getMaxJumpsForLevel(player.level);
    player.jumpsRemaining = Math.min(player.jumpsRemaining, player.maxJumps);
    player.vy = Math.max(player.vy, 6.4);
    player.grounded = false;
    events.push({ type: 'sfx', sound: 'jump' });
    events.push({ type: 'mount_changed', state: 'dismissing' });
    events.push({ type: 'toast', text: 'Hopped off Giant Snail Mount!', tone: 'info', icon: 'snail_mount' });
  }
}
