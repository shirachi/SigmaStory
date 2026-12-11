import type { GameMap, MobKind, MobState, PlayerState, SimEvent } from './types';
import { WORLD_DEPTH, WORLD_WIDTH } from './worldLayout';
import { HOT_DOG_GATED_WAYSTONES, isHotDogGateOpen } from './hotDogGate';

/** World-map reveal brush: everything within this many tiles of the hero's path is uncovered (≈1/5 of the Training Meadow). */
export const REVEAL_RADIUS = 21;
/** Tiles per side of one reveal cell. */
export const REVEAL_CELL = 4;
export const REVEAL_COLS = Math.ceil(WORLD_WIDTH / REVEAL_CELL);
export const REVEAL_ROWS = Math.ceil(WORLD_DEPTH / REVEAL_CELL);
export const REVEAL_BYTES = Math.ceil((REVEAL_COLS * REVEAL_ROWS) / 8);
const REVEAL_B64_LENGTH = Math.ceil(REVEAL_BYTES / 3) * 4;
/** Exactly the padding REVEAL_BYTES needs, so a string of the right length always decodes to the right byte count. */
const BASE64 = new RegExp(`^[A-Za-z0-9+/]*${'='.repeat((3 - (REVEAL_BYTES % 3)) % 3)}$`);

/** Decoded reveal bits for one journal. Kept off the journal so it never serialises; `journal.revealed` is the saved form. */
export interface RevealGrid {
  bits: Uint8Array;
  count: number;
  dirty: boolean;
}

const revealGrids = new WeakMap<object, RevealGrid>();

function validRevealed(value: unknown): string {
  return typeof value === 'string' && value.length === REVEAL_B64_LENGTH && BASE64.test(value) ? value : '';
}

function decodeRevealed(value: string): Uint8Array {
  const bits = new Uint8Array(REVEAL_BYTES);
  if (!value) return bits;
  try {
    const raw = atob(value);
    if (raw.length !== REVEAL_BYTES) return bits;
    for (let i = 0; i < REVEAL_BYTES; i++) bits[i] = raw.charCodeAt(i);
  } catch {
    bits.fill(0);
  }
  return bits;
}

function encodeRevealed(bits: Uint8Array): string {
  let raw = '';
  for (let i = 0; i < bits.length; i += 1024) raw += String.fromCharCode(...bits.subarray(i, i + 1024));
  return btoa(raw);
}

/** The journal's reveal bits, decoded from `journal.revealed` on first use. */
export function revealGrid(journal: FieldJournal): RevealGrid {
  let grid = revealGrids.get(journal);
  if (!grid) {
    const bits = decodeRevealed(validRevealed(journal.revealed));
    let count = 0;
    for (let i = 0; i < bits.length; i++) for (let b = bits[i]; b; b &= b - 1) count++;
    grid = { bits, count, dirty: false };
    revealGrids.set(journal, grid);
  }
  return grid;
}

/** Writes pending reveal bits back to `journal.revealed` (only when something changed). */
export function flushRevealed(journal: FieldJournal): void {
  const grid = revealGrids.get(journal);
  if (!grid || !grid.dirty) return;
  journal.revealed = encodeRevealed(grid.bits);
  grid.dirty = false;
}

/**
 * Reveals every cell whose centre lies within `radius` tiles of (x, z). Touches only the circle's bounding
 * cells and allocates nothing. Returns how many cells it looked at.
 */
export function stampReveal(journal: FieldJournal, x: number, z: number, radius = REVEAL_RADIUS): number {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
  const grid = revealGrid(journal);
  const bits = grid.bits;
  const c0 = Math.max(0, Math.floor((x - radius) / REVEAL_CELL));
  const c1 = Math.min(REVEAL_COLS - 1, Math.floor((x + radius) / REVEAL_CELL));
  const r0 = Math.max(0, Math.floor((z - radius) / REVEAL_CELL));
  const r1 = Math.min(REVEAL_ROWS - 1, Math.floor((z + radius) / REVEAL_CELL));
  const r2 = radius * radius;
  let touched = 0;
  for (let r = r0; r <= r1; r++) {
    const dz = (r + 0.5) * REVEAL_CELL - z;
    for (let c = c0; c <= c1; c++) {
      touched++;
      const dx = (c + 0.5) * REVEAL_CELL - x;
      if (dx * dx + dz * dz > r2) continue;
      const i = r * REVEAL_COLS + c;
      const mask = 1 << (i & 7);
      if (bits[i >> 3] & mask) continue;
      bits[i >> 3] |= mask;
      grid.count++;
      grid.dirty = true;
    }
  }
  return touched;
}

/** True when the reveal cell under world point (x, z) has been uncovered. */
export function isRevealed(journal: FieldJournal, x: number, z: number): boolean {
  const c = Math.floor(x / REVEAL_CELL);
  const r = Math.floor(z / REVEAL_CELL);
  if (!(c >= 0 && r >= 0 && c < REVEAL_COLS && r < REVEAL_ROWS)) return false;
  const i = r * REVEAL_COLS + c;
  return (revealGrid(journal).bits[i >> 3] & (1 << (i & 7))) !== 0;
}

interface Hunt {
  id: string;
  title: string;
  level: number;
  description: string;
  targets: readonly MobKind[];
  count: number;
  zone: string;
  condition?: 'airborne' | 'unhurt';
  payout: number;
}

export const HUNTS: readonly Hunt[] = [
  { id: 'watch', title: 'The midnight watch', level: 16, zone: 'whispering-woods', targets: ['skeleton', 'bat'], count: 12, payout: 0.9, description: 'Defeat 12 skeletons or bats in Whispering Woods.' },
  { id: 'whiteout', title: 'Whiteout patrol', level: 18, zone: 'glacier-ridge', targets: ['frost_wolf', 'snow_goblin'], count: 8, condition: 'unhurt', payout: 1.2, description: 'Defeat 8 wolves or goblins on Glacier Ridge. Taking damage resets this streak.' },
  { id: 'furnace', title: 'Furnace breakers', level: 20, zone: 'obsidian-cinderlands', targets: ['magma_golem'], count: 9, payout: 1, description: 'Break 9 magma golems in the Cinderlands.' },
  { id: 'embers', title: 'The cooling crown', level: 24, zone: 'ignis-caldera', targets: ['ignis_rex'], count: 1, payout: 0.95, description: 'Bring down Ignis Rex in his caldera.' },
  { id: 'wings', title: 'Wing collector', level: 28, zone: 'aethermoor-ruins', targets: ['cloud_slime', 'cloud_zombie'], count: 5, condition: 'airborne', payout: 1.3, description: 'Land the finishing blow on 5 sky creatures while airborne in Aethermoor.' },
  { id: 'tempest', title: 'Eye of the tempest', level: 32, zone: 'storm-sanctuary', targets: ['cloud_colossus'], count: 1, payout: 1.1, description: 'Defeat Stratus Colossus at the Storm Sanctuary.' },
];

export interface FieldJournal {
  roomId?: string;
  worldLayout?: number;
  clockSeconds?: number;
  waystones: string[];
  waypoint: string | null;
  customPin?: { x: number; z: number } | null;
  defeats: Partial<Record<MobKind, number>>;
  bestCombo: number;
  huntsFinished: number;
  hunt: { id: string; progress: number; xp: number; gold: number } | null;
  seals: string[];
  openedChests: string[];
  conversations: Record<string, number>;
  expBuffRemaining?: number;
  /** One-time room encounters this hero has won (boss mob kinds, e.g. 'rimebound_yaroslav'). They never return. */
  clearedEncounters: string[];
  /** getZoneInfoAt() zone ids the hero has walked into (kept for compatibility; the map fog uses `revealed`). */
  exploredZones: string[];
  /** ZONE_PROGRESSION area ids whose centre the hero has reached (drives the recommended area). */
  reachedAreas: string[];
  /** False for saves made before fog of war existed; restore code seeds those once. */
  fogSeeded?: boolean;
  /**
   * Base64 bitset of uncovered world-map cells (REVEAL_CELL tiles square, row-major, REVEAL_COLS wide).
   * Empty means not yet seeded: seedFog then stamps the spawn, or for older saves their waystones and areas.
   */
  revealed: string;
}

export function restoreJournal(saved?: Partial<FieldJournal>): FieldJournal {
  if (saved && revealGrids.has(saved)) flushRevealed(saved as FieldJournal);
  const hunt = saved?.hunt;
  const def = HUNTS.find(h => h.id === hunt?.id);
  return {
    roomId: saved?.roomId,
    worldLayout: saved?.worldLayout,
    clockSeconds: saved?.clockSeconds,
    waystones: [...new Set(['training-meadow', 'havenbrook-town', ...(saved?.waystones ?? [])])],
    waypoint: saved?.waypoint ?? null,
    customPin: saved?.customPin && Number.isFinite(saved.customPin.x) && Number.isFinite(saved.customPin.z)
      ? { x: saved.customPin.x, z: saved.customPin.z }
      : null,
    defeats: { ...saved?.defeats },
    bestCombo: saved?.bestCombo ?? 0,
    huntsFinished: saved?.huntsFinished ?? 0,
    hunt: hunt && def ? { ...hunt, progress: Math.min(def.count, Math.max(0, hunt.progress)) } : null,
    seals: [...(saved?.seals ?? [])],
    expBuffRemaining: Number.isFinite(saved?.expBuffRemaining) ? Math.max(0,saved!.expBuffRemaining!) : 0,
    conversations: Object.fromEntries(Object.entries(saved?.conversations ?? {}).filter(([,v])=>Number.isSafeInteger(v) && v>=0)),
    openedChests: [...new Set(saved?.openedChests ?? [])],
    clearedEncounters: [...new Set((saved?.clearedEncounters ?? []).filter((id): id is string => typeof id === 'string'))],
    exploredZones: [...new Set(saved?.exploredZones ?? [])],
    reachedAreas: [...new Set(saved?.reachedAreas ?? [])],
    fogSeeded: saved?.fogSeeded ?? false,
    revealed: validRevealed(saved?.revealed),
  };
}

export function huntPay(level: number, hunt: Hunt) {
  const bracket = Math.min(39, level);
  return { xp: Math.round(25 * bracket ** 1.32 * hunt.payout), gold: bracket * 36 };
}

export function recordFieldKill(player: PlayerState, mob: MobState, zoneId: string, events: SimEvent[]): void {
  const journal = player.journal;
  journal.defeats[mob.kind] = (journal.defeats[mob.kind] ?? 0) + 1;
  journal.bestCombo = Math.max(journal.bestCombo, player.comboCount);
  const active = journal.hunt;
  if (!active) return;
  const hunt = HUNTS.find(h => h.id === active.id);
  if (!hunt || zoneId !== hunt.zone || active.progress >= hunt.count || !hunt.targets.includes(mob.kind)) return;
  if (hunt.condition === 'airborne' && player.grounded) return;
  if (++active.progress === hunt.count) {
    events.push({ type: 'toast', text: `${hunt.title} complete. Collect your pay in the field journal.`, tone: 'epic' });
  }
}

export function resetUnhurtHunt(journal: FieldJournal): void {
  const active = journal.hunt;
  const def = HUNTS.find(h => h.id === active?.id);
  if (active && def?.condition === 'unhurt' && active.progress < def.count) active.progress = 0;
}

export const FRONTIER_LEVELS: Readonly<Record<string, number>> = {
  'brineglass-reach': 40,
  'dusk-orrery': 50,
  'xenon-expanse': 70,
};

export function canTravel(player: PlayerState, pointId: string, zoneId: string): boolean {
  const minLevel = FRONTIER_LEVELS[pointId];
  if (minLevel && player.level < minLevel) return false;
  if (HOT_DOG_GATED_WAYSTONES.has(pointId) && !isHotDogGateOpen(player)) return false;
  return player.journal.waystones.includes(pointId) || Boolean(minLevel && zoneId === 'havenbrook-town');
}

export function discoverWaystone(player: PlayerState, map: GameMap, events: SimEvent[]): void {
  for (const point of map.fastTravelPoints) {
    if (Math.abs(point.y - player.y) > 2 || (point.x - player.x) ** 2 + (point.z - player.z) ** 2 > 36) continue;
    const journal = player.journal;
    if (journal.waypoint === point.id) journal.waypoint = null;
    if (journal.waystones.includes(point.id)) continue;
    journal.waystones.push(point.id);
    events.push({ type: 'toast', text: `Waystone discovered · ${point.name}`, tone: 'info' });
  }
}

interface Seal {
  id: string;
  title: string;
  goal: number;
  task: string;
  gold: number;
  count: (p: PlayerState) => number;
}

export const SEALS: readonly Seal[] = [
  { id: 'pathfinder', title: 'Pathfinder', task: 'Discover waystones', goal: 6, gold: 350, count: p => p.journal.waystones.length },
  { id: 'naturalist', title: 'Naturalist', task: 'Record different species', goal: 8, gold: 500, count: p => Object.keys(p.journal.defeats).length },
  { id: 'streak', title: 'Unbroken', task: 'Reach a single kill streak', goal: 12, gold: 650, count: p => p.journal.bestCombo },
  { id: 'scribe', title: 'Oathkeeper', task: 'Turn in quests', goal: 10, gold: 850, count: p => p.quests.filter(q => q.status === 'completed').length },
  { id: 'contractor', title: 'Guild veteran', task: 'Complete repeatable hunts', goal: 6, gold: 1400, count: p => p.journal.huntsFinished },
  { id: 'tide', title: 'Pearl diver', task: 'Defeat the Pearl Regent', goal: 1, gold: 2000, count: p => p.journal.defeats.pearl_regent ?? 0 },
  { id: 'eclipse', title: 'After midnight', task: 'Defeat the Last Astronomer', goal: 1, gold: 3000, count: p => p.journal.defeats.last_astronomer ?? 0 },
  { id: 'surveyor', title: 'Frontier surveyor', task: 'Discover both frontier waystones', goal: 2, gold: 1800, count: p => Object.keys(FRONTIER_LEVELS).filter(id => p.journal.waystones.includes(id)).length },
];
