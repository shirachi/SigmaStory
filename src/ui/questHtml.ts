// Quest text as HTML, shared by the quest tracker, the quest log and NPC dialogue.
import { itemIconHtml } from '../assets/itemIcons';
import { ITEM_BY_ID } from '../data/items';
import { QUESTS } from '../data/quests';
import { MAIN_LINE_LABEL } from '../sim/mainLine';
import { getQuestRewards } from '../sim/player';
import { PlayerState } from '../sim/types';

/** The red "Path of Sigma" label shown before every main-line quest title. */
export const MAIN_LINE_HTML = `<span class="main-line-label" style="color:#ff3b30;font-weight:800">${MAIN_LINE_LABEL}</span>`;

export function questTitleHtml(quest: Pick<typeof QUESTS[number], 'title' | 'mainLine'>): string {
  return quest.mainLine ? `${MAIN_LINE_HTML} · ${quest.title}` : quest.title;
}

export function questRewardText(quest: typeof QUESTS[number], player: Readonly<PlayerState>): string {
  const items = getQuestRewards(quest, player.className).map(({ itemId, qty }) =>
    itemIconHtml(ITEM_BY_ID[itemId], 16) + ' ' + (qty > 1 ? qty + ' × ' : '') + ITEM_BY_ID[itemId].name);
  return [quest.rewardXp + ' XP', quest.rewardGold + 'G', ...items].join(' · ');
}
