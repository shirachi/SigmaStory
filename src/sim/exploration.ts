import { getZoneInfoAt } from './map';
import { QUEST_BY_ID } from '../data/quests';
import { flushRevealed, revealGrid, stampReveal } from './fieldJournal';
import { REACH_RADIUS, recommendedZone, ZONE_PROGRESSION } from './zoneProgression';
import type { GameMap, PlayerState, SimEvent } from './types';

/** Interior rooms never count as map zones: the world map only fogs the outdoors. */
export function isMapZone(zoneId: string): boolean {
  return !zoneId.startsWith('interior-');
}

export function recommendedToast(reached: readonly string[]): string {
  const next = recommendedZone(reached);
  return next
    ? `Next recommended area: ${next.name} (Lv.${next.minLevel}–${next.maxLevel})`
    : 'Every area on the route has been visited';
}

/**
 * Brushes the world map open in a REVEAL_RADIUS circle around the hero, and marks any progression centre
 * within reach as reached. Called outdoors only (room coordinates are not world coordinates).
 */
export function trackExploration(player: PlayerState, events: SimEvent[]): void {
  const journal = player.journal;
  stampReveal(journal, player.x, player.z);
  const zone = getZoneInfoAt(player.x, player.z).id;
  if (isMapZone(zone) && !journal.exploredZones.includes(zone)) journal.exploredZones.push(zone);
  const before = recommendedZone(journal.reachedAreas);
  let reachedNext = false;
  for (const area of ZONE_PROGRESSION) {
    if (journal.reachedAreas.includes(area.id)) continue;
    if (Math.hypot(area.x - player.x, area.z - player.z) > REACH_RADIUS) continue;
    journal.reachedAreas.push(area.id);
    if (area.id === before?.id) reachedNext = true;
  }
  if (reachedNext) events.push({ type: 'toast', text: recommendedToast(journal.reachedAreas), tone: 'epic' });
}

/**
 * One-time fog setup, run whenever a journal has no reveal bitset yet.
 * - A brand-new character starts with only the circle around where it stands.
 * - A save from before the reveal brush (it has `fogSeeded` or explored zones from the zone fog) gets circles at
 *   every attuned waystone, every reached area centre and its current position.
 * - A save from before fog of war altogether (level > 1, quests beyond the starters, or extra waystones; the
 *   auto-started first Path of Sigma quest does not count) also gets every area below its level marked reached
 *   first, so veterans do not load into a black map.
 */
export function seedFog(player: PlayerState, map: GameMap, inRoom = false): void {
  const journal = player.journal;
  const zoneFogSave = Boolean(journal.fogSeeded) || journal.exploredZones.length > 0;
  let legacy = zoneFogSave;
  if (!journal.fogSeeded) {
    journal.fogSeeded = true;
    const explored = new Set(journal.exploredZones);
    if (!inRoom) explored.add(getZoneInfoAt(player.x, player.z).id);
    const preFog = player.level > 1 || player.quests.some(q => (q.questId !== 'q_first_steps' && !QUEST_BY_ID[q.questId]?.mainLine) || q.status !== 'active') || journal.waystones.length > 2;
    if (preFog) {
      legacy = true;
      for (const area of ZONE_PROGRESSION) {
        if (area.maxLevel >= player.level) continue;
        if (!journal.reachedAreas.includes(area.id)) journal.reachedAreas.push(area.id);
      }
    }
    journal.exploredZones = [...explored].filter(isMapZone);
  }
  if (journal.revealed) return;
  // In a room the hero's x/z are room-local: use the house's spot on the world map instead.
  const house = inRoom ? map.houses.find(h => h.id === journal.roomId) : undefined;
  if (!inRoom) stampReveal(journal, player.x, player.z);
  else if (house) stampReveal(journal, house.x, house.z);
  if (legacy) {
    for (const id of journal.waystones) {
      const pt = map.fastTravelPoints.find(p => p.id === id);
      if (pt) stampReveal(journal, pt.x, pt.z);
    }
    for (const area of ZONE_PROGRESSION) {
      if (journal.reachedAreas.includes(area.id)) stampReveal(journal, area.x, area.z);
    }
  }
  // Always leave a full-length bitset behind so seeding never runs twice.
  if (!journal.revealed && revealGrid(journal).count === 0) stampReveal(journal, map.spawn.x, map.spawn.z);
  flushRevealed(journal);
}
