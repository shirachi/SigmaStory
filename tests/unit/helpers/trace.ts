import type { InputState, PlayerState, ProjectileState, SimEvent } from '../../../src/sim/types';
import { round } from './hash';

/**
 * Compact, readable digests of simulation state for pinned traces. Everything is rounded, and nothing that
 * depends on a module-level counter (projectile, drop or hazard ids) or on the 1.2 s warning throttle (toasts)
 * goes in, so a trace does not depend on which tests ran before it.
 */

export const FIXED_DT = 1 / 60;
export const TICK_MS = 1000 / 60;

/** An input frame with nothing pressed. Spread it and override what the tick needs. */
export const IDLE: Readonly<InputState> = Object.freeze({
  moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
  skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false,
});

const n = (value: number, decimals = 2) => String(round(value, decimals));

/** Position, velocity, HP, MP, cooldowns and the timers that are running. */
export function heroLine(hero: Readonly<PlayerState>): string {
  const parts = [
    `pos ${n(hero.x, 3)},${n(hero.y, 3)},${n(hero.z, 3)}`,
    `vel ${n(hero.vx)},${n(hero.vy)},${n(hero.vz)}`,
    `hp ${n(hero.hp)}/${n(hero.maxHp)}`,
    `mp ${n(hero.mp)}/${n(hero.maxMp)}`,
    `cd ${hero.skillCooldowns.map((cooldown) => n(cooldown)).join('/')}`,
    `${hero.animState}${hero.grounded ? '' : ' air'} ${hero.facing}`,
    `tier ${hero.jobTier} slot ${hero.lastSkillSlot}`,
  ];
  const timers: Array<[string, number]> = [
    ['anim', hero.attackAnimTimer], ['invuln', hero.invulnTimer], ['warcry', hero.buffTimer], ['guard', hero.guardBuffTimer],
    ['beam', hero.beamTimer], ['burn', hero.burnTimer], ['chill', hero.chillTimer], ['poison', hero.poisonTimer],
    ['shock', hero.shockTimer], ['combo', hero.comboTimer],
  ];
  // A timer parked far in the future (a test making the hero untouchable) prints as its bare name.
  const running = timers.filter(([, value]) => value > 0).map(([name, value]) => (value > 1e6 ? name : `${name} ${n(value)}`));
  if (hero.inWater) running.push('swimming');
  if (hero.inLava) running.push('in lava');
  if (hero.dead) running.push('DEAD');
  if (hero.mountState !== 'none') running.push(`mount ${hero.mountState}`);
  if (hero.jumpsRemaining !== hero.maxJumps) running.push(`jumps ${hero.jumpsRemaining}/${hero.maxJumps}`);
  if (running.length) parts.push(running.join(' '));
  return parts.join(' | ');
}

export function ranksLine(hero: Readonly<PlayerState>): string {
  return `ranks ${hero.skillRanks.slice(0, 3).map((row) => row.join('')).join(' ')} sp ${hero.tierSp.join('/')} ap ${hero.ap} lv ${hero.level}`;
}

/** Event counts by type (sounds by name), sorted. Toasts are left out: warnings are throttled by a module timer. */
export function eventLine(events: readonly SimEvent[]): string {
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.type === 'toast') continue;
    const key = event.type === 'sfx' ? `sfx:${event.sound}` : event.type;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, count]) => `${key}×${count}`).join(' ') || 'none';
}

/** Hits, total damage and crits among `mob_hit` or `dummy_hit` events, as `hits/total/crits`. */
export function damageLine(events: readonly SimEvent[], type: 'mob_hit' | 'dummy_hit'): string {
  let hits = 0;
  let total = 0;
  let crits = 0;
  for (const event of events) {
    if (event.type !== type) continue;
    hits++;
    total += event.damage;
    if (event.isCrit) crits++;
  }
  return `${hits}/${n(total)}/${crits}`;
}

export function totalDamage(events: readonly SimEvent[]): number {
  let total = 0;
  for (const event of events) if (event.type === 'mob_hit' || event.type === 'dummy_hit') total += event.damage;
  return total;
}

/** Level, XP, gold, kills and what the bag holds. */
export function progressLine(hero: Readonly<PlayerState>): string {
  const bag = hero.inventory.map((entry) => `${entry.itemId}×${entry.qty}`).sort().join(',') || 'empty';
  return `lv ${hero.level} xp ${n(hero.xp)}/${hero.xpToNext} gold ${hero.gold} kills ${hero.totalKills} combo ${hero.comboCount} bag ${bag}`;
}

/** Style, damage and speed of each shot, in spawn order (ids are counter-based and left out). */
export function shotsLine(projectiles: readonly ProjectileState[]): string {
  if (!projectiles.length) return 'none';
  return projectiles.map((shot) => `${shot.style}:${n(shot.damage)}@${n(Math.hypot(shot.vx, shot.vz), 1)}`).join(',');
}

/** The two Node built-ins dumpPins needs, typed here because the project does not install @types/node. */
interface NodeFs {
  mkdirSync(path: string, options: { recursive: boolean }): unknown;
  writeFileSync(path: string, data: string): void;
}
interface NodeProcess {
  env: Record<string, string | undefined>;
  getBuiltinModule?(id: string): unknown;
}

/**
 * Re-pinning aid: with SIGMA_DUMP_PINS=<directory> set, writes the actual values as `<directory>/<name>.json`
 * so they can be copied into tests/unit/pins/. Only do this when behaviour changed on purpose, and say so in
 * the commit message.
 */
export function dumpPins(name: string, value: unknown): void {
  const node = (globalThis as { process?: NodeProcess }).process;
  const directory = node?.env.SIGMA_DUMP_PINS;
  if (!node || !directory) return;
  const fs = node.getBuiltinModule?.('node:fs') as NodeFs | undefined;
  if (!fs) throw new Error('SIGMA_DUMP_PINS needs Node 20.16 or newer (process.getBuiltinModule)');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(`${directory}/${name}.json`, JSON.stringify(value, null, 2));
}
