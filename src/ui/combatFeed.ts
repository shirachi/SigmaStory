import { itemIconUrl } from '../assets/itemIcons';
import { skillIconHtml } from '../assets/skillIcons';
import { MAIN_LINE_LABEL } from '../sim/mainLine';
import { TextCache } from './textCache';

const MAX_FLOATING_NUMBERS = 96;

export class CombatFeed {
  private damageWindow: Array<{ time: number; dmg: number }> = [];
  private readonly damageLayer: HTMLElement;
  private readonly toastStack: HTMLElement;
  private readonly minimapDps: HTMLElement;
  private readonly pickupFeed: HTMLElement;
  private readonly text = new TextCache();
  private readonly targetStacks = new Map<string, { count: number; lastMs: number }>();
  private arcSide = 1;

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
    if (icon) el.insertAdjacentHTML('afterbegin', skillIconHtml(icon, 16, 'toast-skill-icon'));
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

  spawnFloatingText(screenX: number, screenY: number, text: string, cssClass = '', targetKey?: string): void {
    if (this.damageLayer.childElementCount >= MAX_FLOATING_NUMBERS) return;
    const el = document.createElement('div');
    const isMaple = Boolean(targetKey);
    el.className = `damage-number ${isMaple ? 'maple-line ' : ''}${cssClass}`.trim();
    const isCrit = cssClass.includes('crit-hit');
    const isBanner = cssClass.includes('level-up-banner');
    if (isCrit) {
      const cleanNum = text.replace(/★/g, '');
      el.innerHTML = `<span class="crit-val">${cleanNum}</span><span class="crit-star">★</span>`;
    } else {
      el.textContent = text;
    }
    const popScale = isCrit ? 1.42 : cssClass.includes('kind-basic') ? 1.08 : 1.22;
    el.style.setProperty('--pop-scale', popScale.toFixed(2));
    if (isMaple && targetKey) {
      const now = performance.now();
      let stack = this.targetStacks.get(targetKey);
      if (!stack || now - stack.lastMs > 460 || stack.count >= 12) {
        stack = { count: 0, lastMs: now };
        this.targetStacks.set(targetKey, stack);
      }
      const lineIndex = stack.count++;
      stack.lastMs = now;
      if (this.targetStacks.size > 48) {
        for (const [k, v] of this.targetStacks) if (now - v.lastMs > 1000) this.targetStacks.delete(k);
      }
      const staggerMs = Math.min(lineIndex * 42, 340);
      const zigX = lineIndex === 0 ? 0 : (lineIndex % 2 === 0 ? 4 : -4);
      el.style.left = `${Math.round(screenX + zigX)}px`;
      el.style.top = `${Math.round(screenY - 14 - lineIndex * 24)}px`;
      el.style.zIndex = String(10 + lineIndex);
      if (staggerMs > 0) el.style.animationDelay = `${staggerMs}ms`;
      this.damageLayer.appendChild(el);
      window.setTimeout(() => el.remove(), (isCrit ? 940 : 860) + staggerMs);
      return;
    }
    this.arcSide = -this.arcSide;
    const arcReach = isBanner ? 0 : (isCrit ? 22 + Math.random() * 16 : 13 + Math.random() * 14) * this.arcSide;
    const peakY = isBanner ? -54 : isCrit ? -64 - Math.random() * 12 : -48 - Math.random() * 10;
    const endY = peakY + (isBanner ? -16 : 16 + Math.random() * 8);
    el.style.setProperty('--arc-mid-x', `${Math.round(arcReach * 0.62)}px`);
    el.style.setProperty('--arc-end-x', `${Math.round(arcReach)}px`);
    el.style.setProperty('--arc-peak-y', `${Math.round(peakY)}px`);
    el.style.setProperty('--arc-end-y', `${Math.round(endY)}px`);
    const jitterX = (Math.random() - 0.5) * 14;
    el.style.left = `${Math.round(screenX + jitterX)}px`;
    el.style.top = `${Math.round(screenY - 10)}px`;
    this.damageLayer.appendChild(el);
    window.setTimeout(() => el.remove(), isCrit ? 880 : 800);
  }
}
