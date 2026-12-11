// The Admin Console's two item lists: the selected player's inventory (the draft being edited) and the give-item picker.
import { AdminPlayerRecord } from '../api/client';
import { itemIconHtml } from '../assets/itemIcons';
import { ITEM_BY_ID, ITEMS } from '../data/items';
import { InventoryEntry, ItemDef } from '../sim/types';
import {
  ADMIN_ITEM_TABS,
  adminItemMatches,
  AdminItemTab,
  AdminSlotFilter,
  adminTabCounts,
  itemStatLines,
  sortAdminItems,
} from './adminItems';
import { HudHost } from './hudHost';

export class AdminItemPanels {
  adminPickTab: AdminItemTab = 'all';
  adminPickSlot: AdminSlotFilter = 'any';
  adminPickQuery = '';
  adminInvTab: AdminItemTab = 'all';
  adminDraftInv: InventoryEntry[] = [];

  constructor(private readonly adminBody: HTMLElement, private readonly host: Pick<HudHost, 'callbacks'>) {}

  /** One item row (icon, name, level, class, price, stat chips) shared by the give picker and the remove list. */
  private adminItemRowHtml(def: ItemDef, actionsHtml: string, qty?: number, equipped = false): string {
    const meta: string[] = [`Lv.${def.levelReq}`];
    if (def.classReq) meta.push(`<span class="admin-item-class">${def.classReq}</span>`);
    if (def.slot) meta.push(def.slot);
    meta.push(def.rarity);
    if (def.price > 0) meta.push(`Buy ${def.price}G`);
    if (def.sellValue > 0) meta.push(`Sell ${def.sellValue}G`);
    const stats = itemStatLines(def)
      .map((l) => `<span class="admin-stat-chip">${l.label} <strong>${l.value}</strong></span>`)
      .join('');
    return `
      <div class="admin-item-row">
        <span class="admin-item-icon rarity-${def.rarity}">${itemIconHtml(def, 24)}</span>
        <div class="admin-item-main" title="${def.description.replace(/"/g, '&quot;')}">
          <div class="admin-item-name rarity-text-${def.rarity}">${def.name}${qty !== undefined ? ` <strong class="admin-item-qty">x${qty}</strong>` : ''}${equipped ? ' <span class="admin-item-equipped">★ Equipped</span>' : ''}</div>
          <div class="admin-item-meta">${meta.join(' · ')}</div>
          ${stats ? `<div class="admin-item-stats">${stats}</div>` : ''}
        </div>
        <div class="admin-item-actions">${actionsHtml}</div>
      </div>`;
  }

  private adminTabBarHtml(attr: string, active: AdminItemTab, counts: Record<AdminItemTab, number>): string {
    return ADMIN_ITEM_TABS.map(
      (t) =>
        `<button type="button" class="tab-btn ${active === t.id ? 'active' : ''}" data-${attr}="${t.id}">${t.label} (${counts[t.id]})</button>`,
    ).join('');
  }

  /** Re-renders the remove list (tabs, worn strip, rows) for the draft inventory. Runs on tab/qty changes only. */
  private refreshAdminInvPanel(selected: AdminPlayerRecord | null): void {
    const listEl = this.adminBody.querySelector('[data-role="admin-inv-list"]');
    if (!listEl) return;
    const counts = adminTabCounts(this.adminDraftInv.map((e) => ITEM_BY_ID[e.itemId]));
    const worn: Partial<Record<string, string | null>> = selected?.save?.equipped ?? {};
    const equippedIds = new Set<string>(Object.values(worn).filter((id): id is string => Boolean(id)));
    const title = this.adminBody.querySelector('[data-role="admin-inv-title"]');
    if (title) title.textContent = `Current Inventory (${this.adminDraftInv.length} stacks)`;
    const tabsEl = this.adminBody.querySelector('[data-role="admin-inv-tabs"]');
    if (tabsEl) tabsEl.innerHTML = this.adminTabBarHtml('admin-inv-tab', this.adminInvTab, counts);

    const eqEl = this.adminBody.querySelector('[data-role="admin-equipped"]');
    if (eqEl) {
      const chips = Object.entries(worn)
        .filter((entry): entry is [string, string] => Boolean(entry[1] && ITEM_BY_ID[entry[1]]))
        .map(([slot, id]) => {
          const d = ITEM_BY_ID[id];
          const stats = itemStatLines(d).map((l) => `${l.label} ${l.value}`).join(', ');
          return `<span class="admin-equip-chip rarity-${d.rarity}" title="${stats}">${itemIconHtml(d, 16)} <em>${slot}</em> ${d.name} <small>Lv.${d.levelReq}</small></span>`;
        })
        .join('');
      eqEl.innerHTML = chips ? `<span class="admin-equip-label">Worn:</span>${chips}` : '';
    }

    const rows: string[] = [];
    this.adminDraftInv.forEach((entry, idx) => {
      const def = ITEM_BY_ID[entry.itemId];
      if (!def) {
        if (this.adminInvTab === 'all') {
          rows.push(`<div class="admin-item-row"><div class="admin-item-main">${entry.itemId} <strong>x${entry.qty}</strong> (unknown item)</div><div class="admin-item-actions"><button type="button" class="pixel-btn admin-mini-btn danger" data-admin-inv-del="${idx}">Remove</button></div></div>`);
        }
        return;
      }
      if (this.adminInvTab !== 'all' && def.category !== this.adminInvTab) return;
      rows.push(
        this.adminItemRowHtml(
          def,
          `<button type="button" class="pixel-btn admin-mini-btn" data-admin-inv-dec="${idx}">-1</button>
           <button type="button" class="pixel-btn admin-mini-btn" data-admin-inv-inc="${idx}">+1</button>
           <button type="button" class="pixel-btn admin-mini-btn danger" data-admin-inv-del="${idx}">Remove</button>`,
          entry.qty,
          equippedIds.has(def.id),
        ),
      );
    });
    const emptyMsg = this.adminDraftInv.length === 0 ? 'Inventory is empty. Add items from the list below.' : 'No items in this tab.';
    listEl.innerHTML = rows.length > 0 ? rows.join('') : `<div class="admin-empty">${emptyMsg}</div>`;
  }

  /** Re-renders the give-item picker. Runs on tab / search / slot change only (never per frame). */
  private refreshAdminPicker(): void {
    const listEl = this.adminBody.querySelector('[data-role="admin-pick-list"]');
    if (!listEl) return;
    const tabsEl = this.adminBody.querySelector('[data-role="admin-pick-tabs"]');
    if (tabsEl) tabsEl.innerHTML = this.adminTabBarHtml('admin-pick-tab', this.adminPickTab, adminTabCounts(ITEMS));
    this.adminBody.querySelector('[data-admin-pick-slot]')?.classList.toggle('hidden', this.adminPickTab !== 'equipment');
    const matches = sortAdminItems(ITEMS.filter((it) => adminItemMatches(it, this.adminPickTab, this.adminPickSlot, this.adminPickQuery)));
    const maxRows = 80;
    const shown = matches.slice(0, maxRows);
    const rowsHtml = shown
      .map((def) => this.adminItemRowHtml(def, `<button type="button" class="pixel-btn admin-mini-btn primary" data-admin-give="${def.id}">+ Give</button>`))
      .join('');
    const more = matches.length > shown.length ? `<div class="admin-empty">Showing ${shown.length} of ${matches.length}. Refine the search to see more.</div>` : '';
    listEl.innerHTML = matches.length > 0 ? rowsHtml + more : `<div class="admin-empty">No items match.</div>`;
  }

  /** Fills both lists and wires them up, after the console has rendered the editor they sit in. */
  attach(selected: AdminPlayerRecord | null): void {
    this.refreshAdminInvPanel(selected);
    this.refreshAdminPicker();

    this.adminBody.querySelector('[data-role="admin-inv-list"]')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest('button');
      if (!btn) return;
      const dec = btn.getAttribute('data-admin-inv-dec');
      const inc = btn.getAttribute('data-admin-inv-inc');
      const del = btn.getAttribute('data-admin-inv-del');
      const idx = Number(dec ?? inc ?? del);
      const entry = this.adminDraftInv[idx];
      if (!entry) return;
      this.host.callbacks.onUiClick();
      if (dec !== null) {
        entry.qty -= 1;
        if (entry.qty <= 0) this.adminDraftInv.splice(idx, 1);
      } else if (inc !== null) entry.qty += 1;
      else if (del !== null) this.adminDraftInv.splice(idx, 1);
      this.refreshAdminInvPanel(selected);
    });
    this.adminBody.querySelector('[data-role="admin-inv-tabs"]')?.addEventListener('click', (ev) => {
      const tab = (ev.target as HTMLElement).closest('[data-admin-inv-tab]')?.getAttribute('data-admin-inv-tab');
      if (!tab) return;
      this.host.callbacks.onUiClick();
      this.adminInvTab = tab as AdminItemTab;
      this.refreshAdminInvPanel(selected);
    });
    this.adminBody.querySelector('[data-role="admin-pick-tabs"]')?.addEventListener('click', (ev) => {
      const tab = (ev.target as HTMLElement).closest('[data-admin-pick-tab]')?.getAttribute('data-admin-pick-tab');
      if (!tab) return;
      this.host.callbacks.onUiClick();
      this.adminPickTab = tab as AdminItemTab;
      this.refreshAdminPicker();
    });
    this.adminBody.querySelector('[data-admin-pick-search]')?.addEventListener('input', (ev) => {
      this.adminPickQuery = (ev.target as HTMLInputElement).value;
      this.refreshAdminPicker();
    });
    this.adminBody.querySelector('[data-admin-pick-slot]')?.addEventListener('change', (ev) => {
      this.adminPickSlot = (ev.target as HTMLSelectElement).value as AdminSlotFilter;
      this.refreshAdminPicker();
    });
    this.adminBody.querySelector('[data-role="admin-pick-list"]')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest('[data-admin-give]');
      if (!btn) return;
      this.host.callbacks.onUiClick();
      const itemId = btn.getAttribute('data-admin-give')!;
      const qtyIn = this.adminBody.querySelector('[data-admin-add-qty]') as HTMLInputElement;
      const qty = Math.max(1, Math.min(99, Math.floor(Number(qtyIn.value) || 1)));
      const existing = this.adminDraftInv.find((e) => e.itemId === itemId);
      if (existing) existing.qty += qty;
      else this.adminDraftInv.push({ itemId, qty });
      this.refreshAdminInvPanel(selected);
    });
  }
}
