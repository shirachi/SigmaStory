// The [F9] Admin Console: account list, player editor, admin fast travel. Only an admin can open it.
import { AdminPlayerRecord } from '../api/client';
import { levelBudget, normalizeSkillTree, reallocateForLevel, TierSp } from '../sim/progression';
import { PlayerClass } from '../sim/types';
import { AdminItemPanels } from './adminItemPanels';
import { ADMIN_SLOT_FILTERS } from './adminItems';
import { HudHost } from './hudHost';

export class AdminConsole {
  private returnToMenuFromAdmin = false;
  private adminPlayers: AdminPlayerRecord[] = [];
  private adminSelectedUserId: number | null = null;
  private adminDraftLevel = 1;
  private adminDraftGold = 60;
  private adminDraftAp = 3;
  /** Unspent SP per job tier (1st, 2nd, 3rd, reserved 4th) for the selected player. */
  private adminDraftTierSp: TierSp = [0, 0, 0, 0];
  private adminDraftClass: PlayerClass = 'Warrior';
  private readonly adminBody: HTMLElement;
  private readonly items: AdminItemPanels;

  constructor(container: HTMLElement, private readonly host: HudHost) {
    this.adminBody = container.querySelector('[data-role="admin-body"]')!;
    this.items = new AdminItemPanels(this.adminBody, host);
    container.querySelector('[data-btn="refresh-admin"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      void this.loadAndRenderAdmin();
    });

    container.querySelector('[data-btn="close-admin"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.host.setModal(this.returnToMenuFromAdmin ? 'menu' : null);
      this.returnToMenuFromAdmin = false;
    });
  }

  async toggleAdminConsole(fromMenu = false): Promise<void> {
    if (!this.host.isAdmin()) return;
    if (this.host.activeModal() === 'admin') {
      this.host.setModal(this.returnToMenuFromAdmin ? 'menu' : null);
      this.returnToMenuFromAdmin = false;
      return;
    }
    this.returnToMenuFromAdmin = fromMenu || this.host.activeModal() === 'menu';
    this.host.setModal('admin');
    await this.loadAndRenderAdmin();
  }

  private async loadAndRenderAdmin(): Promise<void> {
    this.adminBody.innerHTML = `<div style="color:var(--hud-muted);font-size:12px;">Loading SQLite database records...</div>`;
    try {
      this.adminPlayers = await this.host.callbacks.onFetchAdminPlayers();
      if (this.adminPlayers.length > 0 && !this.adminPlayers.some((p) => p.id === this.adminSelectedUserId)) {
        this.selectAdminUser(this.adminPlayers[0].id);
      } else if (this.adminSelectedUserId !== null) {
        this.selectAdminUser(this.adminSelectedUserId);
      }
      this.renderAdminModal();
    } catch (err) {
      this.adminBody.innerHTML = `<div style="color:var(--danger-ink);font-size:12px;">Failed to load database: ${(err as Error).message}</div>`;
    }
  }

  private selectAdminUser(userId: number): void {
    this.adminSelectedUserId = userId;
    const rec = this.adminPlayers.find((p) => p.id === userId);
    const s = rec?.save;
    this.adminDraftClass = s?.className ?? 'Warrior';
    this.adminDraftLevel = s?.level ?? 1;
    this.adminDraftGold = s?.gold ?? 60;
    this.adminDraftAp = s?.ap ?? 3;
    this.adminDraftTierSp = s ? normalizeSkillTree(s).tierSp : [0, 0, 0, 0];
    this.items.adminDraftInv = s ? s.inventory.map((e) => ({ ...e })) : [];
  }

  private renderAdminModal(): void {
    const selected = this.adminPlayers.find((p) => p.id === this.adminSelectedUserId) ?? null;

    const userListHtml = this.adminPlayers
      .map((u) => {
        const active = u.id === this.adminSelectedUserId;
        const meta = u.save
          ? `${u.save.className} · LV.${u.save.level} · ${u.save.gold}G · ${u.save.inventory.length} items`
          : 'No character save yet';
        return `
          <button type="button" class="admin-user-btn ${active ? 'active' : ''}" data-admin-pick="${u.id}">
            <span><strong>${u.username}</strong>${u.role === 'admin' ? ' <span class="admin-badge">ADMIN</span>' : ''}</span>
            <span style="font-size:9px;color:var(--hud-muted);">${meta}</span>
          </button>
        `;
      })
      .join('');

    const editorHtml = selected
      ? `
        <div class="admin-editor">
          <div style="font-size:13px;font-weight:900;color:var(--gold);">
            Editing User #${selected.id}: ${selected.username}
          </div>
          <div class="admin-fields-grid">
            <label class="admin-field">
              <span>Class</span>
              <select class="pixel-input" data-admin-field="className">
                <option value="Warrior" ${this.adminDraftClass === 'Warrior' ? 'selected' : ''}>Warrior</option>
                <option value="Mage" ${this.adminDraftClass === 'Mage' ? 'selected' : ''}>Mage</option>
                <option value="Archer" ${this.adminDraftClass === 'Archer' ? 'selected' : ''}>Archer</option>
              </select>
            </label>
            <label class="admin-field">
              <span>Level (1–100)</span>
              <input class="pixel-input" type="number" min="1" max="100" value="${this.adminDraftLevel}" data-admin-field="level" />
            </label>
            <label class="admin-field">
              <span>Gold</span>
              <input class="pixel-input" type="number" min="0" value="${this.adminDraftGold}" data-admin-field="gold" />
            </label>
            <label class="admin-field">
              <span>AP / SP 1st · 2nd · 3rd job</span>
              <div style="display:flex;gap:4px;">
                <input class="pixel-input" type="number" min="0" value="${this.adminDraftAp}" data-admin-field="ap" style="width:25%;" title="AP" />
                ${[0, 1, 2].map((t) => `<input class="pixel-input" type="number" min="0" value="${this.adminDraftTierSp[t]}" data-admin-field="sp" data-sp-tier="${t}" style="width:25%;" title="${['1st', '2nd', '3rd'][t]} Job SP" />`).join('')}
              </div>
            </label>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="pixel-btn" data-admin-lv-add="1">Level +1</button>
            <button type="button" class="pixel-btn" data-admin-lv-add="5">Level +5</button>
            <button type="button" class="pixel-btn" data-admin-lv-add="10">Level +10</button>
            <button type="button" class="pixel-btn" data-admin-gold-add="1000">+1000G</button>
          </div>

          <small class="hidden" data-role="admin-level-hint">AP, SP, allocated stats, and skill ranks are recalculated for the selected level.</small>
          <div class="admin-item-panel">
            <div class="admin-panel-title" data-role="admin-inv-title"></div>
            <div class="admin-equipped" data-role="admin-equipped"></div>
            <div class="tab-bar inv-tabs" data-role="admin-inv-tabs"></div>
            <div class="admin-item-list" data-role="admin-inv-list"></div>
          </div>

          <div class="admin-item-panel">
            <div class="admin-panel-title">Give Items</div>
            <div class="tab-bar inv-tabs" data-role="admin-pick-tabs"></div>
            <div class="admin-pick-tools">
              <input class="pixel-input" type="search" placeholder="Search name, class, slot, rarity..." value="${this.items.adminPickQuery.replace(/"/g, '&quot;')}" data-admin-pick-search />
              <select class="pixel-input hidden" data-admin-pick-slot>
                ${ADMIN_SLOT_FILTERS.map((f) => `<option value="${f.id}" ${this.items.adminPickSlot === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
              </select>
              <label class="admin-field admin-qty-field"><span>Qty</span>
                <input class="pixel-input" type="number" min="1" max="99" value="1" data-admin-add-qty />
              </label>
            </div>
            <div class="admin-item-list" data-role="admin-pick-list"></div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
            ${
              selected.role !== 'admin'
                ? `<button type="button" class="pixel-btn danger-btn" data-btn="admin-delete-player" style="padding:8px 12px;">🗑 Remove Player</button>`
                : `<span style="font-size:10px;color:var(--hud-muted);">Protected Admin Account</span>`
            }
            <button type="button" class="pixel-btn primary" data-btn="admin-save-player" style="padding:8px 16px;">💾 Save Player to Database</button>
          </div>
        </div>
      `
      : `<div style="color:var(--hud-muted);">Select a user on the left to modify their level & inventory.</div>`;

    const sortedTravel = [...this.host.map.fastTravelPoints].sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));
    const travelOptions = sortedTravel
      .map((pt) => `<option value="${pt.id}">${pt.name} · ${pt.region}</option>`)
      .join('');

    this.adminBody.innerHTML = `
      <div class="admin-travel-bar" style="margin-bottom:10px;">
        <span style="font-size:10px;font-weight:900;color:var(--gold);white-space:nowrap;">👑 Admin Fast Travel</span>
        <select class="pixel-input" data-admin-travel-select style="flex:1;min-width:210px;">${travelOptions}</select>
        <button type="button" class="pixel-btn primary" data-btn="admin-travel-go">⚡ Warp Now</button>
      </div>
      <div class="admin-layout">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--gold);margin-bottom:6px;">Registered Accounts (${this.adminPlayers.length})</div>
          <div class="admin-user-list">${userListHtml}</div>
        </div>
        <div>${editorHtml}</div>
      </div>
    `;

    this.adminBody.querySelector('[data-btn="admin-travel-go"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      const sel = this.adminBody.querySelector('[data-admin-travel-select]') as HTMLSelectElement | null;
      if (!sel) return;
      this.returnToMenuFromAdmin = false;
      this.host.setModal(null);
      this.host.callbacks.onAdminFastTravel(sel.value);
    });

    this.adminBody.querySelectorAll('[data-admin-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.selectAdminUser(Number(btn.getAttribute('data-admin-pick')));
        this.renderAdminModal();
      });
    });

    const changesAllocation = () => this.adminDraftLevel !== (selected?.save?.level ?? 1) ||
      this.adminDraftClass !== (selected?.save?.className ?? 'Warrior');
    const syncInputsFromDom = () => {
      const clsEl = this.adminBody.querySelector('[data-admin-field="className"]') as HTMLSelectElement | null;
      const lvEl = this.adminBody.querySelector('[data-admin-field="level"]') as HTMLInputElement | null;
      const gEl = this.adminBody.querySelector('[data-admin-field="gold"]') as HTMLInputElement | null;
      const apEl = this.adminBody.querySelector('[data-admin-field="ap"]') as HTMLInputElement | null;
      if (clsEl) this.adminDraftClass = clsEl.value as PlayerClass;
      if (lvEl) this.adminDraftLevel = Math.max(1, Math.min(100, Math.floor(Number(lvEl.value) || 1)));
      if (gEl) this.adminDraftGold = Math.max(0, Number(gEl.value) || 0);
      if (apEl && !apEl.disabled) this.adminDraftAp = Math.max(0, Number(apEl.value) || 0);
      for (const spEl of this.adminBody.querySelectorAll<HTMLInputElement>('[data-admin-field="sp"]')) {
        if (!spEl.disabled) this.adminDraftTierSp[Number(spEl.dataset.spTier)] = Math.max(0, Math.floor(Number(spEl.value) || 0));
      }
    };

    const refreshPointFields = () => {
      const source = selected?.save;
      const changed = changesAllocation();
      const points = source
        ? reallocateForLevel(source, this.adminDraftLevel, this.adminDraftClass)
        : levelBudget(this.adminDraftLevel, this.adminDraftClass);
      for (const input of this.adminBody.querySelectorAll<HTMLInputElement>('[data-admin-field="ap"], [data-admin-field="sp"]')) {
        input.disabled = changed;
        const ap = input.dataset.adminField === 'ap';
        const tier = Number(input.dataset.spTier);
        input.value = String(changed ? (ap ? points.ap : points.tierSp[tier]) : (ap ? this.adminDraftAp : this.adminDraftTierSp[tier]));
      }
      this.adminBody.querySelector('[data-role="admin-level-hint"]')?.classList.toggle('hidden', !changed);
    };
    this.adminBody.querySelectorAll('[data-admin-field="level"], [data-admin-field="className"]').forEach((input) => {
      input.addEventListener('input', () => { syncInputsFromDom(); refreshPointFields(); });
    });
    refreshPointFields();

    this.adminBody.querySelectorAll('[data-admin-lv-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        syncInputsFromDom();
        const delta = Number(btn.getAttribute('data-admin-lv-add'));
        this.adminDraftLevel = Math.min(100, this.adminDraftLevel + delta);
        this.renderAdminModal();
      });
    });

    this.adminBody.querySelector('[data-admin-gold-add]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      syncInputsFromDom();
      this.adminDraftGold += 1000;
      this.renderAdminModal();
    });

    this.items.attach(selected);

    this.adminBody.querySelector('[data-btn="admin-save-player"]')?.addEventListener('click', async () => {
      if (!selected) return;
      this.host.callbacks.onUiClick();
      syncInputsFromDom();
      try {
        const updated = await this.host.callbacks.onAdminUpdatePlayer(selected.id, {
          className: this.adminDraftClass,
          level: this.adminDraftLevel,
          gold: this.adminDraftGold,
          ...(changesAllocation() ? {} : { ap: this.adminDraftAp, tierSp: [...this.adminDraftTierSp] as TierSp }),
          inventory: this.items.adminDraftInv,
        });
        const idx = this.adminPlayers.findIndex((p) => p.id === updated.id);
        if (idx >= 0) this.adminPlayers[idx] = updated;
        this.selectAdminUser(updated.id);
        this.renderAdminModal();
        this.host.pushToast(`Updated ${updated.username} (LV.${updated.save?.level}) in SQLite DB!`, 'epic');
      } catch (err) {
        this.host.pushToast(`Admin save failed: ${(err as Error).message}`, 'warn');
      }
    });

    this.adminBody.querySelector('[data-btn="admin-delete-player"]')?.addEventListener('click', async () => {
      if (!selected || selected.role === 'admin') return;
      this.host.callbacks.onUiClick();
      if (!window.confirm(`Permanently delete player "${selected.username}" and their save data?`)) return;
      try {
        await this.host.callbacks.onAdminDeletePlayer(selected.id);
        this.adminPlayers = this.adminPlayers.filter((p) => p.id !== selected.id);
        this.adminSelectedUserId = this.adminPlayers[0]?.id ?? null;
        if (this.adminSelectedUserId !== null) this.selectAdminUser(this.adminSelectedUserId);
        this.renderAdminModal();
        this.host.pushToast(`Removed player "${selected.username}" from database.`, 'warn');
      } catch (err) {
        this.host.pushToast(`Delete failed: ${(err as Error).message}`, 'warn');
      }
    });
  }
}
