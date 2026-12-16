import { MAIN_QUESTS, mainBracketStart } from '../data/mainQuests';
import { PROGRESSION_BY_ID, REACH_RADIUS } from './zoneProgression';
import type { NpcDef, PlayerState, QuestDef, SimEvent } from './types';

export const MAIN_LINE_LABEL = 'Path of Sigma';

export function questLabel(def: Pick<QuestDef, 'title' | 'mainLine'>): string {
  return def.mainLine ? `${MAIN_LINE_LABEL} · ${def.title}` : def.title;
}

const MAIN_IDS = new Set(MAIN_QUESTS.map(q => q.id));
const MAIN_QUESTS_BY_ID = new Map(MAIN_QUESTS.map(q => [q.id, q]));

export const MAIN_GATE_QUEST_ID = MAIN_QUESTS.find(q => q.rewardItems?.some(r => r.itemId === 'q_xenon_gate_key'))?.id;

export function syncMainLine(player: PlayerState, events: SimEvent[], justCompleted?: string): QuestDef | null {
  const starting = !player.quests.some(q => MAIN_IDS.has(q.questId));
  if (starting && !player.journal.conversations.pathOffer) {
    const start = mainBracketStart(player.level);
    const first = MAIN_QUESTS.findIndex(q => q.minLevel >= start);
    const skipped = first < 0 ? MAIN_QUESTS.length : first;
    for (const quest of MAIN_QUESTS.slice(0, skipped)) {
      player.quests.push({ questId: quest.id, status: 'completed', count: quest.requiredCount });
    }
  }
  const done = new Set(player.quests.filter(q => q.status === 'completed').map(q => q.questId));
  const next = MAIN_QUESTS.find(q => !done.has(q.id));
  if (!next || player.quests.some(q => q.questId === next.id)) return null;
  if (next.prereqQuestId && !done.has(next.prereqQuestId)) return null;
  if (player.level < next.minLevel) {
    if (justCompleted && MAIN_IDS.has(justCompleted)) {
      events.push({ type: 'toast', text: `${MAIN_LINE_LABEL} · the road continues at Lv.${next.minLevel}`, tone: 'info' });
    }
    return null;
  }
  if (!justCompleted || MAIN_IDS.has(justCompleted)) {
    events.push({ type: 'toast', text: 'Available in Quests [V] · ' + questLabel(next), tone: 'info' });
  }
  return next;
}

export function activeMainQuest(player: Readonly<PlayerState>): QuestDef | null {
  const progress = player.quests.find(q => q.status === 'active' && MAIN_IDS.has(q.questId));
  return progress ? MAIN_QUESTS_BY_ID.get(progress.questId) ?? null : null;
}

export function stepMainLineVisits(player: PlayerState, npcs: readonly NpcDef[], events: SimEvent[]): void {
  for (const progress of player.quests) {
    if (progress.status !== 'active' || progress.count > 0) continue;
    const def = MAIN_QUESTS_BY_ID.get(progress.questId);
    if (def?.objectiveType !== 'visit' || !def.visitAreaId) continue;
    const area = PROGRESSION_BY_ID[def.visitAreaId];
    if (!area || Math.hypot(player.x - area.x, player.z - area.z) > REACH_RADIUS) continue;
    progress.count = 1;
    const giver = npcs.find(n => n.id === def.giverNpcId);
    events.push({ type: 'toast', text: `${questLabel(def)} · ${area.name} reached. Report to ${giver?.name ?? 'the quest giver'}.`, tone: 'epic' });
  }
}
