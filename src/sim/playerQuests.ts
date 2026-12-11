// Quests from the hero's side: what is open, accepting, finishing and counting kills.
import { QUEST_BY_ID, QUESTS_BY_NPC } from '../data/quests';
import { questLabel } from './mainLine';
import { addItemToInventory, removeItemFromInventory } from './playerInventory';
import { grantPlayerXp } from './playerStats';
import { MobKind, PlayerClass, PlayerState, QuestDef, QuestProgress, SimEvent } from './types';

// ============================================================================
// MAPLESTORY QUEST SYSTEM HELPERS
// ============================================================================
export function getQuestCount(player: Readonly<PlayerState>, def: QuestDef, progress?: QuestProgress): number {
  if (progress?.status === 'completed') return def.requiredCount;
  if (def.objectiveType === 'equip_level') return Math.min(player.level, def.requiredCount);
  if (def.deliveryItemId) {
    const held = player.inventory.find(entry => entry.itemId === def.deliveryItemId)?.qty ?? 0;
    return Math.min(held, def.requiredCount);
  }
  // A one-time room boss can only die once: a hero who won that fight before taking the quest is credited.
  if (def.objectiveType === 'kill' && def.targetMob && player.journal?.clearedEncounters?.includes(def.targetMob)) {
    return def.requiredCount;
  }
  return progress?.count ?? 0;
}

export function getQuestRewards(def: QuestDef, className: PlayerClass) {
  const classItem = def.rewardByClass?.[className];
  return classItem ? [...(def.rewardItems ?? []), { itemId: classItem, qty: 1 }] : def.rewardItems ?? [];
}

export function getQuestStatus(player: Readonly<PlayerState>, questId: string): 'available' | 'active' | 'ready' | 'completed' | 'locked' {
  const def = QUEST_BY_ID[questId];
  if (!def) return 'locked';
  const prog = player.quests.find((q) => q.questId === questId);
  if (prog) {
    if (prog.status === 'completed') return 'completed';
    return getQuestCount(player, def, prog) >= def.requiredCount ? 'ready' : 'active';
  }
  if (player.level < def.minLevel) return 'locked';
  if (def.prereqQuestId) {
    const pre = player.quests.find((q) => q.questId === def.prereqQuestId);
    if (!pre || pre.status !== 'completed') return 'locked';
  }
  return 'available';
}

export function getNpcQuestMarker(player: Readonly<PlayerState>, npcId: string): 'ready' | 'available' | 'active' | null {
  let hasAvail = false;
  let hasActive = false;
  for (const q of QUESTS_BY_NPC[npcId] ?? []) {
    const st = getQuestStatus(player, q.id);
    if (st === 'ready') return 'ready';
    if (st === 'available') hasAvail = true;
    if (st === 'active') hasActive = true;
  }
  return hasAvail ? 'available' : hasActive ? 'active' : null;
}

export function acceptQuest(player: PlayerState, questId: string, events: SimEvent[]): boolean {
  if (getQuestStatus(player, questId) !== 'available') return false;
  const def = QUEST_BY_ID[questId];
  player.quests.push({
    questId,
    status: 'active',
    count: def.objectiveType === 'talk' ? 1 : 0,
  });
  events.push({ type: 'sfx', sound: 'npc_talk' });
  events.push({ type: 'toast', text: `Quest Accepted: ${questLabel(def)}`, tone: 'info' });
  return true;
}

export function completeQuest(player: PlayerState, questId: string, events: SimEvent[]): boolean {
  if (getQuestStatus(player, questId) !== 'ready') return false;
  const def = QUEST_BY_ID[questId];
  const prog = player.quests.find((q) => q.questId === questId);
  if (!prog) return false;
  if (def.deliveryItemId && !removeItemFromInventory(player, def.deliveryItemId, def.requiredCount)) return false;

  prog.count = def.requiredCount;
  prog.status = 'completed';
  player.gold += def.rewardGold;
  for (const reward of getQuestRewards(def, player.className)) {
    addItemToInventory(player, reward.itemId, reward.qty);
  }
  grantPlayerXp(player, def.rewardXp, events);
  events.push({ type: 'sfx', sound: 'level_up' });
  events.push({ type: 'toast', text: `Quest Complete: ${questLabel(def)}! (+${def.rewardXp} XP, +${def.rewardGold}G)`, tone: 'epic' });
  return true;
}

export function recordQuestKill(player: PlayerState, mobKind: MobKind, events: SimEvent[]): void {
  for (const prog of player.quests) {
    if (prog.status !== 'active') continue;
    const def = QUEST_BY_ID[prog.questId];
    if (!def || def.objectiveType !== 'kill' || def.targetMob !== mobKind) continue;
    if (prog.count < def.requiredCount) {
      prog.count += 1;
      if (prog.count === def.requiredCount) {
        events.push({ type: 'toast', text: `${questLabel(def)} complete. Return to the quest giver.`, tone: 'epic' });
      }
    }
  }
}
