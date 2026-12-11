// The quest log dialog: ongoing, available and finished quests, grouped by region.
import { QUESTS, QUESTS_BY_NPC } from '../data/quests';
import { houseResidents } from '../sim/interiors';
import { MAIN_LINE_LABEL } from '../sim/mainLine';
import { getZoneInfoAt } from '../sim/map';
import { getQuestCount, getQuestStatus } from '../sim/player';
import { PlayerState } from '../sim/types';
import { HudHost } from './hudHost';
import { MAIN_LINE_HTML, questRewardText, questTitleHtml } from './questHtml';

type QuestTab = 'ongoing' | 'available' | 'completed';

export class QuestLog {
  private activeQuestTab: QuestTab = 'ongoing';
  private readonly collapsedQuestRegions = new Set<string>();
  private readonly questBody: HTMLElement;

  constructor(container: HTMLElement, private readonly host: Pick<HudHost, 'callbacks' | 'map'>) {
    this.questBody = container.querySelector('[data-role="quest-body"]')!;
  }

  render(player: Readonly<PlayerState>, focusTab = false): void {
    const npcs = new Map(this.host.map.npcs.map((npc) => [npc.id, {
      name: npc.name, zone: getZoneInfoAt(npc.x, npc.z),
    }]));
    for (const house of this.host.map.houses) {
      const zone = getZoneInfoAt(house.x, house.z);
      for (const npc of houseResidents(house)) {
        if (QUESTS_BY_NPC[npc.id] && !npcs.has(npc.id)) npcs.set(npc.id, { name: npc.name, zone });
      }
    }

    const zones = new Map(this.host.map.fastTravelPoints.map((point) => [point.id, getZoneInfoAt(point.x, point.z)]));
    const counts: Record<QuestTab, number> = { ongoing: 0, available: 0, completed: 0 };
    const groups = new Map<string, string[]>();
    for (const quest of QUESTS) {
      const status = getQuestStatus(player, quest.id);
      if (status === 'locked') continue;
      const tab = status === 'active' || status === 'ready' ? 'ongoing' : status;
      counts[tab]++;
      if (tab !== this.activeQuestTab) continue;

      const giver = npcs.get(quest.giverNpcId);
      const objectiveZones = (quest.objectiveZoneIds ?? []).flatMap((id) => {
        const zone = zones.get(id);
        return zone ? [zone] : [];
      });
      const region = quest.mainLine ? MAIN_LINE_LABEL : objectiveZones[0]?.region ?? giver?.zone.region ?? 'Other regions';
      const cardList = groups.get(region) ?? [];
      const progress = player.quests.find((entry) => entry.questId === quest.id);
      const count = Math.min(getQuestCount(player, quest, progress), quest.requiredCount);
      const statusLabel = {
        ready: '★ Ready to turn in',
        active: `${count}/${quest.requiredCount} objectives`,
        completed: '✓ Completed',
        available: `Level ${quest.minLevel}`,
      }[status];
      cardList.push(`
        <article class="quest-card ${status}">
          <div class="item-card-top"><strong>${questTitleHtml(quest)}</strong><span class="quest-status">${statusLabel}</span></div>
          ${objectiveZones.length ? `<div class="quest-location">${objectiveZones.map((zone) => zone.name).join(' / ')}</div>` : ''}
          ${giver ? `<div class="quest-giver">${giver.name} · ${giver.zone.name}</div>` : ''}
          <p>${quest.description}</p>
          <small class="quest-reward">Rewards · ${questRewardText(quest, player)}</small>
        </article>
      `);
      groups.set(region, cardList);
    }
    const tabs = [
      ['ongoing', 'Ongoing'],
      ['available', 'Available'],
      ['completed', 'Completed'],
    ] as const;
    const emptyText = {
      ongoing: 'You have no ongoing quests.',
      available: 'You have no new quests available at your current level and progress.',
      completed: 'You have yet to complete a quest.',
    };
    this.questBody.innerHTML = `
      <div class="tab-bar quest-tabs" role="group" aria-label="Quest status">
        ${tabs.map(([id, label]) => `<button type="button" class="tab-btn" data-quest-tab="${id}"
          aria-pressed="${id === this.activeQuestTab}">${label} (${counts[id]})</button>`).join('')}
      </div>
      <div class="quest-regions">
        ${[...groups].sort(([a], [b]) => Number(b === MAIN_LINE_LABEL) - Number(a === MAIN_LINE_LABEL)
          || a.localeCompare(b, undefined, { numeric: true })).map(([region, cards]) => `
          <details class="quest-region" data-quest-region="${region}"
            ${this.collapsedQuestRegions.has(`${this.activeQuestTab}:${region}`) ? '' : 'open'}>
            <summary><span>${region === MAIN_LINE_LABEL ? MAIN_LINE_HTML : region}</span><span class="quest-region-count">${cards.length} ${cards.length === 1 ? 'quest' : 'quests'}</span></summary>
            <div class="quest-region-cards">${cards.join('')}</div>
          </details>`).join('') || `<p class="quest-empty">${emptyText[this.activeQuestTab]}</p>`}
      </div>
    `;
    const tab = this.activeQuestTab;
    for (const region of this.questBody.querySelectorAll<HTMLDetailsElement>('[data-quest-region]')) {
      const key = `${tab}:${region.dataset.questRegion}`;
      region.addEventListener('toggle', () => {
        if (region.open) this.collapsedQuestRegions.delete(key);
        else this.collapsedQuestRegions.add(key);
      });
    }
    for (const button of this.questBody.querySelectorAll<HTMLButtonElement>('[data-quest-tab]')) {
      button.addEventListener('click', () => {
        if (button.dataset.questTab === tab) return;
        this.host.callbacks.onUiClick();
        for (const region of this.questBody.querySelectorAll<HTMLDetailsElement>('[data-quest-region]')) {
          const key = `${tab}:${region.dataset.questRegion}`;
          if (region.open) this.collapsedQuestRegions.delete(key);
          else this.collapsedQuestRegions.add(key);
        }
        this.activeQuestTab = button.dataset.questTab as QuestTab;
        this.render(player, true);
      });
    }
    if (focusTab) this.questBody.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  }
}
