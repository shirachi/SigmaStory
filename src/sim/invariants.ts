import { EQUIP_SLOTS } from './gearSlots';
import { resolveEntityPosition } from './mapCollision';
import { AUTO_STEP_HEIGHT } from './playerMotion';
import type { EquipSlot, GameMap, PlayerState } from './types';

export const INVARIANTS_ENABLED: boolean = import.meta.env?.DEV === true;
export const MAX_OVERLAP_TICKS = 30;
export const LOWEST_Y = -2;
export const HIGHEST_Y = 64;

const OVERLAP_TOLERANCE = 0.05;
const COUNTED_STATS = ['hp', 'maxHp', 'mp', 'maxMp', 'xp', 'level', 'gold'] as const;

export interface InvariantState {
  player: Readonly<PlayerState>;
  map: GameMap;
  tick: number;
  overlapTicks: number;
}

type CheckedPlayer = InvariantState['player'];

function fail(state: InvariantState, broken: string, why: string, fix: string): never {
  const { player, tick, map } = state;
  throw new Error([
    `SIMULATION INVARIANT BROKEN at tick ${tick}: ${broken}`,
    `  Hero: ${player.className} Lv.${player.level} at x=${player.x}, y=${player.y}, z=${player.z} on map "${map.id}"`,
    `  Why:  ${why}`,
    `  Fix:  ${fix}`,
  ].join('\n'));
}

function checkStats(state: InvariantState): void {
  const { player } = state;
  for (const stat of COUNTED_STATS) {
    const value: unknown = player[stat];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) continue;
    fail(state, `player.${stat} is ${String(value)}; it must be a finite number of 0 or more`,
      'a bad number spreads through damage, healing and saves, and a NaN hero can never die',
      `find what last wrote player.${stat} (playerStats.ts, playerHealth.ts, playerInventory.ts, playerQuests.ts or GameWorld.applySavePayload) and stop the bad value there`);
  }
  for (const [stat, cap] of [['hp', 'maxHp'], ['mp', 'maxMp']] as const) {
    if (player[stat] <= player[cap]) continue;
    fail(state, `player.${stat} is ${player[stat]}, above player.${cap} (${player[cap]})`,
      'bars, potions and regeneration all assume the pool never exceeds its cap',
      'clamp the heal with Math.min, or call recalcPlayerDerivedStats after anything that lowers the cap');
  }
}

function checkBounds(state: InvariantState): void {
  const { player, map } = state;
  const ranges = [['x', 0, map.width], ['y', LOWEST_Y, HIGHEST_Y], ['z', 0, map.depth]] as const;
  for (const [axis, low, high] of ranges) {
    const value = player[axis];
    if (Number.isFinite(value) && value >= low && value <= high) continue;
    fail(state, `player.${axis} is ${value}, outside ${low}..${high}`,
      'a hero outside the map has no ground, no zone and no way back',
      'route the movement through resolveEntityPosition (src/sim/mapCollision.ts), or correct the teleport target');
  }
}

function overlapDepth(player: CheckedPlayer, map: GameMap): number {
  const free = resolveEntityPosition(map, player.x, player.z, player.y, player.radius, AUTO_STEP_HEIGHT, true);
  return Math.hypot(free.x - player.x, free.z - player.z);
}

function countOverlap(state: InvariantState): number {
  const depth = overlapDepth(state.player, state.map);
  if (depth <= OVERLAP_TOLERANCE) return 0;
  const ticks = state.overlapTicks + 1;
  if (ticks > MAX_OVERLAP_TICKS) {
    fail(state, `the hero has overlapped a solid collider for ${ticks} ticks in a row (${depth.toFixed(2)} tiles deep)`,
      `collision pushes a hero out within one tick, so more than ${MAX_OVERLAP_TICKS} means they are stuck`,
      'check the props and tiles at that spot for a gap narrower than the hero, or a prop made solid on top of them');
  }
  return ticks;
}

function checkGear(state: InvariantState): void {
  const { player } = state;
  const worn = new Map<string, EquipSlot>();
  for (const slot of EQUIP_SLOTS) {
    const itemId = player.equipped[slot];
    if (!itemId) continue;
    const other = worn.get(itemId);
    if (other) {
      fail(state, `"${itemId}" is worn in both ${other} and ${slot}`,
        'each worn item counts its stats once, so a repeat is a duplication exploit',
        'equip through equipInventoryItem, and load saves through normalizeEquipped (src/sim/gearSlots.ts)');
    }
    worn.set(itemId, slot);
  }
  for (const { itemId, qty } of player.inventory) {
    if (Number.isFinite(qty) && qty > 0) continue;
    fail(state, `the bag holds ${qty} of "${itemId}"`,
      'an empty or negative stack can be sold or used for free',
      'take items out through removeItemFromInventory, which deletes a stack when it runs out');
  }
}

export function checkSimulationInvariants(state: InvariantState): number {
  checkStats(state);
  checkBounds(state);
  checkGear(state);
  return countOverlap(state);
}
