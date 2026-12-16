import {fitting} from '../render/fitting';
import {BagTools} from './bagTools';
import { renderCharacterPreviewDataUrl } from '../assets/classSprites';
import { itemIconHtml } from '../assets/itemIcons';
import { ITEM_BY_ID } from '../data/items';
import { RING_SLOTS } from '../sim/gearSlots';
import { DOUBLE_JUMP_LEVEL, getCdrPercent, isItemEquipped } from '../sim/player';
import { EquipSlot, InventoryTab, PlayerState } from '../sim/types';
import { HudHost } from './hudHost';
import { positionInvTooltip, renderItemTooltipHtml } from './itemTooltip';
export class InventoryPanel {
  private portraitKey='';
  private portrait='';
  private readonly tools=new BagTools();
  private activeInvTab: 'all' | InventoryTab = 'all';
  private readonly invBody: HTMLElement;
  private readonly warning = document.createElement('dialog');
  private readonly invTooltip: HTMLElement;
  constructor(container: HTMLElement, private readonly host: Pick<HudHost, 'callbacks' | 'setModal'>) {
    this.invBody = container.querySelector('[data-role="inv-body"]')!;
    this.invTooltip = container.querySelector('[data-role="inv-tooltip"]')!;
    this.invBody.addEventListener('dragstart',()=>this.invTooltip.classList.add('hidden'));
    this.invBody.addEventListener('wheel',ev=>{
      if(!this.invTooltip.classList.contains('hidden') && this.invTooltip.scrollHeight>this.invTooltip.clientHeight){
        ev.preventDefault();
        this.invTooltip.scrollTop+=ev.deltaY;
      }
    },{passive:false});
    this.warning.className='pixel-panel gear-warning';
    this.warning.setAttribute('aria-label','Equipment requirements');
    this.warning.innerHTML=`<div class="dialog-header"><span class="dialog-title">Equipment locked</span><button class="pixel-btn" aria-label="Close warning" type="button">✕</button></div><p>You do not meet this item's requirements to equip yet.</p>`;
    this.warning.querySelector('button')!.onclick=()=>this.warning.close();
    this.warning.addEventListener('keydown',ev=>ev.stopPropagation());
    this.invBody.after(this.warning);
  }
  hideTooltip(): void {
    this.tools.close();
    if(this.warning.open)this.warning.close();
    this.invTooltip.classList.add('hidden');
  }
  render(player: Readonly<PlayerState>): void {
    this.invTooltip.classList.add('hidden');
    const tabs: Array<{ id: 'all' | InventoryTab; label: string }> = [
      { id: 'all', label: 'All' },
      { id: 'equipment', label: '⚔ Equip' },
      { id: 'consumable', label: '🧪 Use' },
      { id: 'material', label: '🦴 Drops' },
      { id: 'quest', label: '📜 Quest' },
    ];
    const counts: Record<'all' | InventoryTab, number> = {
      all: player.inventory.length,
      equipment: 0,
      consumable: 0,
      material: 0,
      quest: 0,
    };
    for (const e of player.inventory) {
      const def = ITEM_BY_ID[e.itemId];
      if (def) counts[def.category] += 1;
    }
    const tabBarHtml = `
      <div class="tab-bar inv-tabs">
        ${tabs
          .map(
            (t) =>
              `<button type="button" class="tab-btn ${this.activeInvTab === t.id ? 'active' : ''}" data-inv-tab="${t.id}">${t.label} (${counts[t.id]})</button>`,
          )
          .join('')}
      </div>
    `;
    const renderEquipSlot = (slot: EquipSlot, label: string, placeholder: string): string => {
      const id = player.equipped[slot];
      const item = id ? ITEM_BY_ID[id] : null;
      const stars = slot === 'weapon' && item && player.weaponStars > 0 ? `<span class="slot-star">★${player.weaponStars}</span>` : '';
      return `
        <div class="paperdoll-slot-wrap">
          <button type="button"
            class="inv-slot-cell paperdoll-slot ${item ? `rarity-${item.rarity} is-equipped` : 'empty-slot'}"
            data-paperdoll-slot="${slot}"
            ${item ? `data-hover-item="${item.id}"` : ''}
            aria-label="${label}: ${item ? item.name : 'Empty'}"
          >
            ${item ? `<span class="slot-icon">${itemIconHtml(item, 44)}</span>${stars}` : `<span class="slot-placeholder">${placeholder}</span>`}
          </button>
          <span class="paperdoll-slot-label">${label}</span>
        </div>
      `;
    };
    const key=JSON.stringify([player.className,player.appearance,player.equipped]);
    if(key!==this.portraitKey){
      this.portraitKey=key;
      this.portrait=fitting(player.appearance,player.equipped)??renderCharacterPreviewDataUrl(player.className,player.appearance,player.equipped,false);
    }
    const fullBodyUrl=this.portrait;
    const filtered = this.tools.filter(player,player.inventory
      .filter((e) => {
        const def = ITEM_BY_ID[e.itemId];
        if (!def) return false;
        return this.activeInvTab === 'all' ? true : def.category === this.activeInvTab;
      })
      );
    const minSlots = Math.max(24, Math.ceil(filtered.length / 6) * 6);
    const slotCells: string[] = [];
    for (let i = 0; i < minSlots; i++) {
      const entry = filtered[i];
      if (!entry) {
        slotCells.push(`<div class="inv-slot-cell empty-slot" aria-hidden="true"></div>`);
        continue;
      }
      const item = ITEM_BY_ID[entry.itemId]!;
      const equipped = isItemEquipped(player, item.id);
      const wrongClass = Boolean(item.classReq && item.classReq !== player.className);
      const stars = entry.upgrades?.length
        ? `<span class="slot-star">★${entry.upgrades.length}</span>`
        : '';
      slotCells.push(`
        <button type="button"
          class="inv-slot-cell rarity-${item.rarity} ${equipped ? 'is-equipped' : ''} ${wrongClass ? 'wrong-class' : ''}"
          data-bag-item="${item.id}"
          data-hover-item="${item.id}"
          data-hover-qty="${entry.qty}"
          aria-label="${item.name}"
        >
          ${equipped ? '<span class="slot-eq-star" aria-label="Equipped">★</span>' : ''}
          ${stars}
          <span class="slot-icon">${itemIconHtml(item, 44)}</span>
          ${entry.qty > 1 ? `<span class="slot-qty">${entry.qty}</span>` : ''}
        </button>
      `);
    }
    const totalSpeed = (5.4 + player.moveSpeedBonus).toFixed(2);
    const jumpLabel = player.level >= DOUBLE_JUMP_LEVEL ? 'Double Jump ✓' : `Single (Double at Lv.${DOUBLE_JUMP_LEVEL})`;
    this.invBody.innerHTML = `
      <!-- LEFT PANEL: HERO FULL-BODY PICTURE + EQUIPPED ARMOR + STATS -->
      <div class="pixel-panel inv-left-panel">
        <div class="dialog-header">
          <span class="dialog-title">⚔ ${player.className} · LV.${player.level}</span>
          <span class="inv-rank-tag">${player.socialRank}</span>
          <button type="button" class="pixel-btn" data-btn="close-inv">Close [I]</button>
        </div>
        <div class="paperdoll-stage">
          <div class="paperdoll-side paperdoll-left-side">
            ${renderEquipSlot('weapon', 'Weapon', '⚔')}
          </div>
          <div class="paperdoll-center">
            <div class="paperdoll-hero-frame">
              <img class="paperdoll-hero-img" src="${fullBodyUrl}" alt="${player.className} wearing equipped armor" />
            </div>
            <div class="paperdoll-vertical-armor">
              ${renderEquipSlot('helmet', 'Helmet', '🪖')}
              ${renderEquipSlot('armor', 'Armor', '🛡')}
              ${renderEquipSlot('boots', 'Boots', '🥾')}
            </div>
          </div>
          <div class="paperdoll-side paperdoll-right-side">
            ${renderEquipSlot('accessory', 'Accessory', '📿')}
          </div>
        </div>
        <div class="paperdoll-ring-row" role="group" aria-label="Rings (${RING_SLOTS.filter((r) => player.equipped[r]).length}/${RING_SLOTS.length} worn)">
          ${RING_SLOTS.map((r, i) => renderEquipSlot(r, `Ring ${i + 1}`, '💍')).join('')}
        </div>
        <div class="paperdoll-stats-box">
          <div class="paperdoll-stats-grid">
            <div class="pstat-row"><span>HP</span><strong>${player.hp} / ${player.maxHp}</strong></div>
            <div class="pstat-row"><span>MP</span><strong>${player.mp} / ${player.maxMp}</strong></div>
            <div class="pstat-row"><span>Gear ATK</span><strong>+${player.bonusAtk}</strong></div>
            <div class="pstat-row"><span>Defense</span><strong>+${player.bonusDef}</strong></div>
            <div class="pstat-row"><span>Crit Chance</span><strong>${Math.round(player.critChance * 100)}%</strong></div>
            <div class="pstat-row"><span>Move Speed</span><strong>${totalSpeed}</strong></div>
            <div class="pstat-row"><span>Cooldown</span><strong>-${getCdrPercent(player.stats.cdr)}% CD</strong></div>
            <div class="pstat-row"><span>Mobility</span><strong>${jumpLabel}</strong></div>
          </div>
          <div class="paperdoll-attrs-row">
            <span>STR <strong>${player.stats.str}</strong></span>
            <span>DEX <strong>${player.stats.dex}</strong></span>
            <span>INT <strong>${player.stats.int}</strong></span>
            <span>LUK <strong>${player.stats.luk}</strong></span>
            <span>HST <strong>${player.stats.cdr}</strong></span>
          </div>
          <div class="paperdoll-footer-row">
            <span>Gold: <strong style="color:var(--gold);">${player.gold}G</strong></span>
            <span>Kills: <strong>${player.totalKills}</strong></span>
          </div>
        </div>
      </div>
      <!-- RIGHT PANEL: 1x1 SQUARE ICON-ONLY INVENTORY SLOTS -->
      <div class="pixel-panel inv-right-panel">
        <div class="dialog-header">
          <span class="dialog-title">🎒 Inventory</span>
          <button type="button" class="pixel-btn" data-btn="close-inv">Close [I]</button>
        </div>
        ${tabBarHtml}${this.tools.html()}
        <div class="inv-slot-grid">${slotCells.join('')}</div>
        <div class="inv-grid-hint">${this.tools.footer()}</div>
      </div>
    `;
    this.tools.bind(this.invBody,player,this.host,()=>this.render(player),()=>this.warning.showModal());
    for (const button of this.invBody.querySelectorAll('[data-btn="close-inv"]')) {
      button.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.host.setModal(null);
      });
    }
    this.invBody.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.tools.close();
        this.activeInvTab = btn.getAttribute('data-inv-tab') as 'all' | InventoryTab;
        this.render(player);
      });
    });
    this.invBody.querySelectorAll<HTMLButtonElement>('[data-bag-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.getAttribute('data-bag-item');
        if (!itemId) return;
        const item = ITEM_BY_ID[itemId];
        if (!item) return;
        if(this.tools.interact(itemId,this.host,()=>this.render(player)))return;
        if (item.category === 'equipment') {
          if (player.level < (item.levelReq ?? 1)) {
            this.hideTooltip();
            this.warning.showModal();
            return;
          }
          this.host.callbacks.onEquipItem(item.id);
          this.render(player);
        } else if (item.category === 'consumable') {
          this.host.callbacks.onUseItem(item.id);
          this.render(player);
        }
      });
    });
    this.invBody.querySelectorAll<HTMLButtonElement>('[data-paperdoll-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.getAttribute('data-paperdoll-slot') as EquipSlot;
        if (!player.equipped[slot]) return;
        this.host.callbacks.onUnequipSlot(slot);
        this.render(player);
      });
    });
    this.invBody.querySelectorAll<HTMLElement>('[data-hover-item]').forEach((el) => {
      const showTooltip = (clientX: number, clientY: number) => {
        const itemId = el.getAttribute('data-hover-item');
        if (!itemId) return;
        const item = ITEM_BY_ID[itemId];
        if (!item) return;
        const qtyAttr = el.getAttribute('data-hover-qty');
        const qty = qtyAttr ? Number(qtyAttr) : undefined;
        if(this.warning.open||this.invBody.classList.contains('bag-drag'))return;
        this.invTooltip.scrollTop=0;
        this.invTooltip.innerHTML = renderItemTooltipHtml(item, player, qty);
        this.invTooltip.classList.remove('hidden');
        positionInvTooltip(this.invTooltip, clientX, clientY);
      };
      el.addEventListener('mouseenter', (ev) => showTooltip(ev.clientX, ev.clientY));
      el.addEventListener('mousemove', (ev) => {
        if (!this.invTooltip.classList.contains('hidden')) {
          positionInvTooltip(this.invTooltip, ev.clientX, ev.clientY);
        }
      });
      el.addEventListener('focus', () => {
        const r = el.getBoundingClientRect();
        showTooltip(r.left, r.top);
      });
      el.addEventListener('mouseleave', () => this.invTooltip.classList.add('hidden'));
      el.addEventListener('blur', () => this.invTooltip.classList.add('hidden'));
    });
  }
}
