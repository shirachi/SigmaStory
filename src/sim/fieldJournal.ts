import type { GameMap, MobKind, MobState, PlayerState, SimEvent } from './types';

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
  /** getZoneInfoAt() zone ids the hero has walked into: the world map stays black elsewhere. */
  exploredZones: string[];
  /** ZONE_PROGRESSION area ids whose centre the hero has reached (drives the recommended area). */
  reachedAreas: string[];
  /** False for saves made before fog of war existed; restore code seeds those once. */
  fogSeeded?: boolean;
}

export function restoreJournal(saved?: Partial<FieldJournal>): FieldJournal {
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
    openedChests: [...new Set(saved?.openedChests ?? [])],
    exploredZones: [...new Set(saved?.exploredZones ?? [])],
    reachedAreas: [...new Set(saved?.reachedAreas ?? [])],
    fogSeeded: saved?.fogSeeded ?? false,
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
