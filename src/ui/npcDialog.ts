import { bindPages } from './storyPages';
import { QUEST_BY_ID } from '../data/quests';
import { itemIconHtml } from '../assets/itemIcons';
import { ITEM_BY_ID } from '../data/items';
import { QUESTS_BY_NPC } from '../data/quests';
import { houseResidents } from '../sim/interiors';
import { getQuestCount, getQuestStatus, isItemEquipped } from '../sim/player';
import { weatherDialogue } from '../sim/regionalDialogue';
import { NpcDef, PlayerState } from '../sim/types';
import { WorldTime } from '../sim/worldClock';
import { HudHost } from './hudHost';
import { buildStatDiffHtml, setDetails } from './itemTooltip';
import { questRewardText, questTitleHtml } from './questHtml';

export class NpcDialog {
  private npcShopTab: 'buy' | 'sell' = 'buy';
  private activeNpc: NpcDef | null = null;
  private readonly npcTitle: HTMLElement;
  private readonly npcBody: HTMLElement;
  currentWorldTime:WorldTime|undefined;

  constructor(container: HTMLElement, private readonly host: Pick<HudHost, 'callbacks' | 'map' | 'setModal'>) {
    this.npcTitle = container.querySelector('[data-role="npc-title"]')!;
    this.npcBody = container.querySelector('[data-role="npc-body"]')!;
  }

  openNpcDialog(npcId: string, player: Readonly<PlayerState>, time?:WorldTime): void {
    if(time)this.currentWorldTime=time;
    const npc = this.host.map.npcs.find((n) => n.id === npcId) ?? this.host.map.houses.flatMap(houseResidents).find((n) => n.id === npcId);
    if (!npc) return;
    this.activeNpc = npc;
    this.npcShopTab = 'buy';
    this.host.setModal('npc');
    this.renderNpcModal(player);
  }

  openSignDialog(title: string, lines: string[]): void {
    this.activeNpc = null;
    this.npcTitle.textContent = `🪧 ${title}`;
    const bodyHtml = lines
      .map((line) => `<div class="sign-tip-row">${line}</div>`)
      .join('');
    this.npcBody.innerHTML = `
      <div class="npc-dialogue-box sign-board-box">
        ${bodyHtml}
      </div>
      <div style="display:flex;justify-content:flex-end;margin-top:10px;">
        <button type="button" class="pixel-btn primary" data-btn="close-sign">Got it! [ESC]</button>
      </div>
    `;
    this.npcBody.querySelector('[data-btn="close-sign"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.host.setModal(null);
    });
    this.host.setModal('npc');
  }

  private renderNpcModal(player: Readonly<PlayerState>): void {
    const npc = this.activeNpc;
    if (!npc) return;
    this.npcTitle.textContent = `${npc.name} · ${npc.title}`;

    let greetingText = npc.greeting;
    let bodyLines = npc.lines;
    if (npc.role === 'dog') {
      const rareHumanLines = [
        '...Look, nobody is going to believe you anyway. Keep following the light of the Master Sigma. *ahem* — BARK! BARK!',
        'Honestly, the real estate prices in Havenbrook are outrageous these days. Wait—uh—WOOF! BARK!',
        'Between you and me, I put all my AP into Haste. Don’t tell Elder Marcus... *cough* BARK! BARK!',
        'Sometimes I think about where we get our powers from, and then I remember I’m supposed to be chasing sticks. BARK!',
      ];
      if (Math.random() < 0.12) {
        greetingText = rareHumanLines[Math.floor(Math.random() * rareHumanLines.length)];
        bodyLines = ['*The dog stares calmly at you, blinks once, and goes right back to panting happily.*'];
      } else {
        greetingText = 'Bark! Bark!';
        bodyLines = [`*${npc.name} wags their tail and hops in a tiny circle!*`];
      }
    }

    if(npc.id==='baloney'&&player.journal.conversations.baloney){
      greetingText='Squeak! Earth still thinks I’m six boulders tall.';
      bodyLines=['One long noodle now lasts me an entire beach walk. Please tell my cousin I’m thriving.'];
    }
    if (npc.rotatingDialogue && npc.lines.length) {
      const visit = player.journal.conversations[npc.id] ?? 1;
      greetingText = npc.lines[Math.max(0,visit-1) % npc.lines.length];
      bodyLines = [];
    }
    const time=this.currentWorldTime;
    const ambient=time&&npc.dialogueZone ? weatherDialogue(npc.dialogueZone,time.outsideRain,time.minute) : undefined;
    if(npc.wardrobe===undefined && ambient && !npc.rotatingDialogue && !bodyLines.includes(ambient) && npc.role!=='dog' && npc.role!=='cat')bodyLines=[...bodyLines,ambient];

    const dialogueHtml = `
      <div class="npc-dialogue-box">
        <div style="color:var(--gold);font-weight:800;margin-bottom:6px;">"${greetingText}"</div>
        ${bodyLines.map((l) => `<p style="margin-bottom:4px;color:var(--hud-muted);">${l}</p>`).join('')}
      </div>
    `;

    const npcQuests = QUESTS_BY_NPC[npc.id] ?? [];
    const questBlocks = npcQuests
      .map((q) => {
        const st = getQuestStatus(player, q.id);
        if (st === 'locked' || st === 'completed') return '';
        const prog = player.quests.find((p) => p.questId === q.id);
        const count = getQuestCount(player, q, prog);
        const btn =
          st === 'available'
            ? `<button type="button" class="pixel-btn primary" data-accept-quest="${q.id}">Accept Quest</button>`
            : st === 'ready'
              ? `<button type="button" class="pixel-btn primary" data-complete-quest="${q.id}">Complete & Claim Rewards!</button>`
              : `<span style="color:var(--hud-muted);font-size:10px;">Progress: ${count}/${q.requiredCount}</span>`;
        return `
          <div class="quest-card ${st}">
            <div class="item-card-top"><span>📜 ${questTitleHtml(q)}</span></div>
            <div style="color:var(--hud-muted);font-size:10px;">${q.description}</div>
            <div style="font-size:9px;color:var(--teal-ink);">Rewards · ${questRewardText(q, player)}</div>
            <div style="margin-top:4px;">${btn}</div>
          </div>
        `;
      })
      .filter(Boolean)
      .join('');

    let shopHtml = '';
    if (npc.shopItemIds && npc.shopItemIds.length > 0) {
      const buyCards = npc.shopItemIds
        .map((id) => {
          const item = ITEM_BY_ID[id];
          if (!item) return '';
          const wrongClass = Boolean(item.classReq && item.classReq !== player.className);
          const classBadge = item.classReq
            ? `<span style="color:${wrongClass ? 'var(--danger-ink)' : 'var(--teal-ink)'};font-weight:800;">[${item.classReq} Only]</span> `
            : '';
          const diffHtml = buildStatDiffHtml(item, player);
          return `
            <div class="item-card rarity-${item.rarity}">
              <div class="item-card-top"><span>${itemIconHtml(item, 16)} ${item.name}</span><span style="color:var(--gold);">${item.price}G</span></div>
              <div class="item-card-desc">${classBadge}${item.description}</div>
              ${setDetails(item, player)}
              ${diffHtml}
              <div class="item-card-actions"><button type="button" class="pixel-btn primary" data-buy="${item.id}">Buy (${item.price}G)</button></div>
            </div>
          `;
        })
        .join('');

      const sellCards = player.inventory
        .filter((e) => ITEM_BY_ID[e.itemId]?.category !== 'quest')
        .map((e) => {
          const item = ITEM_BY_ID[e.itemId]!;
          const eqMark = isItemEquipped(player, item.id) ? ' <span style="color:var(--gold);">★Equipped</span>' : '';
          return `
            <div class="item-card rarity-${item.rarity}">
              <div class="item-card-top"><span>${itemIconHtml(item, 16)} ${item.name} x${e.qty}${eqMark}</span><span style="color:var(--gold);">+${item.sellValue}G</span></div>
              <div class="item-card-desc">${item.description}</div>
              <div class="item-card-actions">
                <button type="button" class="pixel-btn primary" data-sell="${item.id}" ${player.journal.locks?.includes(item.id)||player.journal.favorites?.includes(item.id)?'disabled title="Protected in inventory"':''}>Sell 1 (+${item.sellValue}G)</button>
              </div>
            </div>
          `;
        })
        .join('');

      shopHtml = `
        <div class="npc-shop-header">
          <div class="npc-shop-tabs">
            <button type="button" class="pixel-btn ${this.npcShopTab === 'buy' ? 'primary' : ''}" data-shop-tab="buy">🛒 Buy Store Goods (${npc.shopItemIds.length})</button>
            <button type="button" class="pixel-btn ${this.npcShopTab === 'sell' ? 'primary' : ''}" data-shop-tab="sell">💰 Sell From Inventory</button>
          </div>
          <span style="font-size:11px;font-weight:900;color:var(--gold);">🪙 ${player.gold}G</span>
        </div>
        ${
          this.npcShopTab === 'buy'
            ? `<div class="bag-grid">${buyCards}</div>`
            : `<div class="bag-grid">${sellCards || '<span style="font-size:11px;color:var(--hud-muted);padding:10px;">No sellable items in your inventory.</span>'}</div>`
        }
      `;
    }

    this.npcBody.innerHTML = dialogueHtml + (questBlocks ? `<div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">${questBlocks}</div>` : '') + shopHtml;

    this.npcBody.querySelectorAll('[data-shop-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.npcShopTab = (b.getAttribute('data-shop-tab') as 'buy' | 'sell') ?? 'buy';
        this.renderNpcModal(player);
      });
    });

    bindPages(this.npcBody,QUEST_BY_ID);
    this.npcBody.querySelectorAll('[data-accept-quest]').forEach((b) => {
      b.addEventListener('click', () => {
        this.host.callbacks.onAcceptQuest(b.getAttribute('data-accept-quest')!);
        this.renderNpcModal(player);
      });
    });
    this.npcBody.querySelectorAll('[data-complete-quest]').forEach((b) => {
      b.addEventListener('click', () => {
        this.host.callbacks.onCompleteQuest(b.getAttribute('data-complete-quest')!);
        this.host.setModal(null);
      });
    });
    this.npcBody.querySelectorAll('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => {
        this.host.callbacks.onBuyItem(b.getAttribute('data-buy')!);
        this.renderNpcModal(player);
      });
    });
    this.npcBody.querySelectorAll('[data-sell]').forEach((b) => {
      b.addEventListener('click', () => {
        this.host.callbacks.onSellItem(b.getAttribute('data-sell')!);
        this.renderNpcModal(player);
      });
    });
  }
}
