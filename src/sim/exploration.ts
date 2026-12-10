import { getZoneInfoAt } from './map';
import { QUEST_BY_ID } from '../data/quests';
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

/** Marks the zone under the hero explored and any progression centre within reach as reached. */
export function trackExploration(player: PlayerState, events: SimEvent[]): void {
  const journal = player.journal;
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
 * One-time fog setup. A brand-new character starts with only the current zone explored; a save from
 * before fog of war (level > 1, quests beyond the starters, or extra waystones; the auto-started first
 * Path of Sigma quest does not count) gets the zones of its attuned waystones
 * plus every area below its level (and those areas' zones), so veterans do not load into a black map.
 */
export function seedFog(player: PlayerState, map: GameMap, inRoom = false): void {
  const journal = player.journal;
  if (journal.fogSeeded) return;
  journal.fogSeeded = true;
  const explored = new Set(journal.exploredZones);
  if (!inRoom) explored.add(getZoneInfoAt(player.x, player.z).id);
  const legacy = player.level > 1 || player.quests.some(q => (q.questId !== 'q_first_steps' && !QUEST_BY_ID[q.questId]?.mainLine) || q.status !== 'active') || journal.waystones.length > 2;
  if (legacy) {
    for (const id of journal.waystones) {
      const pt = map.fastTravelPoints.find(p => p.id === id);
      if (pt) explored.add(getZoneInfoAt(pt.x, pt.z).id);
    }
    for (const area of ZONE_PROGRESSION) {
      if (area.maxLevel >= player.level) continue;
      if (!journal.reachedAreas.includes(area.id)) journal.reachedAreas.push(area.id);
      explored.add(getZoneInfoAt(area.x, area.z).id);
    }
  }
  journal.exploredZones = [...explored].filter(isMapZone);
}
