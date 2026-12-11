import { getZoneInfoAt } from './map';
import { QUEST_BY_ID } from '../data/quests';
import { flushRevealed, revealGrid, stampReveal } from './fieldJournal';
import { REACH_RADIUS, recommendedZone, ZONE_PROGRESSION } from './zoneProgression';
import type { GameMap, PlayerState, SimEvent } from './types';

export function isMapZone(zoneId: string): boolean {
  return !zoneId.startsWith('interior-');
}

export function recommendedToast(reached: readonly string[]): string {
  const next = recommendedZone(reached);
  return next
    ? `Next recommended area: ${next.name} (Lv.${next.minLevel}–${next.maxLevel})`
    : 'Every area on the route has been visited';
}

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
  if (!journal.revealed && revealGrid(journal).count === 0) stampReveal(journal, map.spawn.x, map.spawn.z);
  flushRevealed(journal);
}
