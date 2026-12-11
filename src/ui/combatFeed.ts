// The HUD's short-lived messages: toasts, the pickup feed, floating damage numbers and the DPS meter they feed.
import { itemIconUrl } from '../assets/itemIcons';
import { skillIconHtml } from '../assets/skillIcons';
import { MAIN_LINE_LABEL } from '../sim/mainLine';
import { TextCache } from './textCache';


export class CombatFeed {
  private damageWindow: Array<{ time: number; dmg: number }> = [];
  private readonly damageLayer: HTMLElement;
  private readonly toastStack: HTMLElement;
  private readonly minimapDps: HTMLElement;
  private readonly pickupFeed: HTMLElement;
  private readonly text = new TextCache();

  constructor(container: HTMLElement) {
    this.damageLayer = container.querySelector('[data-role="damage-layer"]')!;
    this.toastStack = container.querySelector('[data-role="toast-stack"]')!;
    this.minimapDps = container.querySelector('[data-role="minimap-dps"]')!;
    this.pickupFeed = container.querySelector('[data-role="pickup-feed"]')!;
  }

  pushPickupFeed(text: string, tone: 'xp' | 'gold' | 'item' = 'item', itemId?: string): void {
    const row = document.createElement('div');
    row.className = `pickup-feed-row tone-${tone}`;
    row.textContent = text;
    const iconUrl = itemId ? itemIconUrl(itemId) : null;
    if (iconUrl) {
      const icon = document.createElement('img');
      icon.className = 'item-icon';
      icon.src = iconUrl;
      icon.width = icon.height = 16;
      icon.alt = '';
      row.prepend(icon);
    }
    this.pickupFeed.appendChild(row);
    while (this.pickupFeed.children.length > 8) {
      this.pickupFeed.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      row.classList.add('fading');
      window.setTimeout(() => row.remove(), 320);
    }, 3700);
  }

  recordPlayerDamage(dmg: number): void {
    if (dmg <= 0) return;
    this.damageWindow.push({ time: performance.now(), dmg });
  }

  updateDps(): void {
    // Live 5-Second Rolling DPS Meter at Top Right of Mini-Map!
    const nowMs = performance.now();
    const cutoff = nowMs - 5000;
    while (this.damageWindow.length > 0 && this.damageWindow[0].time < cutoff) {
      this.damageWindow.shift();
    }
    let totalDmg5s = 0;
    for (const d of this.damageWindow) totalDmg5s += d.dmg;
    const dpsVal = Math.round(totalDmg5s / 5);
    this.text.set(this.minimapDps, `DPS ${dpsVal.toLocaleString()}/s`);
  }

  pushToast(text: string, tone: 'info' | 'loot' | 'warn' | 'epic' = 'info', icon?: string): void {
    const el = document.createElement('div');
    el.className = `pixel-panel toast-item ${tone}`;
    // Skill toasts lead with the skill's pixel icon.
    if (icon) el.insertAdjacentHTML('afterbegin', skillIconHtml(icon, 16, 'toast-skill-icon'));
    // Main-line toasts carry a red "Path of Sigma" label; the rest of the text stays plain text.
    text.split(MAIN_LINE_LABEL).forEach((part, i) => {
      if (i > 0) {
        const label = document.createElement('span');
        label.className = 'main-line-label';
        label.style.color = '#ff3b30';
        label.style.fontWeight = '800';
        label.textContent = MAIN_LINE_LABEL;
        el.appendChild(label);
      }
      if (part) el.appendChild(document.createTextNode(part));
    });
    this.toastStack.appendChild(el);
    window.setTimeout(() => el.remove(), 3000);
  }

  spawnFloatingText(screenX: number, screenY: number, text: string, cssClass = ''): void {
    // Cap live numbers so a screen-wide multi-hit (Inferno Pulse, Twin Wing Scissor) cannot flood the DOM.
    if (this.damageLayer.childElementCount >= 64) return;
    const el = document.createElement('div');
    el.className = `damage-number ${cssClass}`.trim();
    if (cssClass.includes('crit-hit')) {
      const cleanNum = text.replace(/★/g, '');
      el.innerHTML = `<span class="crit-val">${cleanNum}</span><span class="crit-star">★</span>`;
    } else {
      el.textContent = text;
    }
    const jitterX = (Math.random() - 0.5) * 24;
    el.style.left = `${Math.round(screenX + jitterX)}px`;
    el.style.top = `${Math.round(screenY - 10)}px`;
    this.damageLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 780);
  }
}
