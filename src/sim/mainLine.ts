import { MAIN_QUESTS, mainBracketStart } from '../data/mainQuests';
import { PROGRESSION_BY_ID, REACH_RADIUS } from './zoneProgression';
import type { NpcDef, PlayerState, QuestDef, SimEvent } from './types';

/**
 * Path of Sigma runtime: auto-accepts the main quest line and tracks 'visit' objectives.
 * Kept free of player.ts imports so player.ts can call it without a cycle.
 */

export const MAIN_LINE_LABEL = 'Path of Sigma';

/** Plain-text quest name for toasts: main-line quests carry the "Path of Sigma" label. */
export function questLabel(def: Pick<QuestDef, 'title' | 'mainLine'>): string {
  return def.mainLine ? `${MAIN_LINE_LABEL} · ${def.title}` : def.title;
}

const MAIN_IDS = new Set(MAIN_QUESTS.map(q => q.id));
const MAIN_QUESTS_BY_ID = new Map(MAIN_QUESTS.map(q => [q.id, q]));

/** The main-line quest that hands over the Xenon Rift Passkey; completing (or skipping) it opens the gate. */
export const MAIN_GATE_QUEST_ID = MAIN_QUESTS.find(q => q.rewardItems?.some(r => r.itemId === 'q_xenon_gate_key'))?.id;

/**
 * Activate the next Path of Sigma quest when its level allows. Idempotent, so it is safe to call
 * on spawn, on save load, after any turn-in and after level-ups.
 * A hero with no main-line progress at all (a save from before the line existed) starts at the first
 * quest of their current 7-level bracket; earlier quests are marked done without rewards.
 * `justCompleted` announces when the next chapter is still level-locked.
 */
export function syncMainLine(player: PlayerState, events: SimEvent[], justCompleted?: string): QuestDef | null {
  if (!player.quests.some(q => MAIN_IDS.has(q.questId))) {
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
  player.quests.push({ questId: next.id, status: 'active', count: next.objectiveType === 'talk' ? 1 : 0 });
  events.push({ type: 'toast', text: questLabel(next), tone: 'epic' });
  return next;
}

/** The hero's current Path of Sigma quest, if one is active. */
export function activeMainQuest(player: Readonly<PlayerState>): QuestDef | null {
  const progress = player.quests.find(q => q.status === 'active' && MAIN_IDS.has(q.questId));
  return progress ? MAIN_QUESTS_BY_ID.get(progress.questId) ?? null : null;
}

/** Complete active 'visit' objectives once the hero stands within REACH_RADIUS of the area's centre. */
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
