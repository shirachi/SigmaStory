import {fitting} from '../render/fitting';
import { AuthUser, PlayerSavePayload } from '../api/client';
import { HAIR_COLORS, renderCharacterPreviewDataUrl, SKIN_SWATCHES } from '../assets/classSprites';
import { starterEquipment } from '../sim/player';
import { BodyBuild, CharacterAppearance, DEFAULT_APPEARANCE, HairStyle, PlayerClass } from '../sim/types';
import { HudHost } from './hudHost';

export interface MainMenuHooks {
  onEnterGame(): void;
  openAdmin(): void;
}

export class MainMenu {
  selectedClass: PlayerClass = 'Warrior';
  private showGear=false;
  private draftAppearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private menuStep: 'auth' | 'ready' | 'class' | 'design' = 'auth';
  private hasLocalSave = false;
  private authUser: AuthUser | null = null;
  private readonly menuStepAuth: HTMLElement;
  private readonly menuStepReady: HTMLElement;
  private readonly menuStepClass: HTMLElement;
  private readonly menuStepDesign: HTMLElement;
  private readonly menuReadySummary: HTMLElement;
  private readonly designerBody: HTMLElement;
  private readonly continueBtn: HTMLButtonElement;
  private readonly menuAuthBox: HTMLElement;
  private readonly menuAuthStatus: HTMLElement;

  constructor(
    container: HTMLElement,
    private readonly host: Pick<HudHost, 'callbacks' | 'setModal'>,
    hasSave: boolean,
    private readonly hooks: MainMenuHooks,
  ) {
    this.hasLocalSave = hasSave;
    this.menuStepAuth = container.querySelector('[data-menu-step="auth"]')!;
    this.menuStepReady = container.querySelector('[data-menu-step="ready"]')!;
    this.menuStepClass = container.querySelector('[data-menu-step="class"]')!;
    this.menuStepDesign = container.querySelector('[data-menu-step="design"]')!;
    this.menuReadySummary = container.querySelector('[data-role="menu-ready-summary"]')!;
    this.designerBody = container.querySelector('[data-role="designer-body"]')!;
    this.continueBtn = container.querySelector('[data-btn="continue-game"]') as HTMLButtonElement;
    this.menuAuthBox = container.querySelector('[data-role="menu-auth-box"]')!;
    this.menuAuthStatus = container.querySelector('[data-role="menu-auth-status"]')!;

    this.renderAuthBox();
    this.renderCharacterDesigner();
    this.applyMenuStep();
    this.bindEvents(container);
  }

  isAdmin(): boolean {
    return this.authUser?.role === 'admin';
  }

  returnToStart(): void {
    this.menuStep = this.authUser ? 'ready' : 'auth';
    this.applyMenuStep();
    this.host.setModal('menu');
  }

  private bindEvents(container: HTMLElement): void {
    container.querySelector('[data-btn="guest-resume"]')?.addEventListener('click', () => this.continueBtn.click());
    container.querySelectorAll('[data-pick-class]').forEach((el) => {
      el.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        const cls = el.getAttribute('data-pick-class') as PlayerClass;
        this.selectedClass = cls;
        container.querySelectorAll('[data-pick-class]').forEach((c) => {
          c.classList.remove('selected');
          c.setAttribute('aria-pressed', 'false');
        });
        el.classList.add('selected');
        el.setAttribute('aria-pressed', 'true');
        this.renderCharacterDesigner();
        this.host.callbacks.onSelectPreviewClass(cls, { ...this.draftAppearance });
      });
    });

    container.querySelector('[data-btn="guest-create"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.menuStep = 'class';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="goto-class-select"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.menuStep = 'class';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="back-from-class"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.menuStep = this.authUser ? 'ready' : 'auth';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="goto-design"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.menuStep = 'design';
      this.renderCharacterDesigner();
      this.applyMenuStep();
      this.host.callbacks.onSelectPreviewClass(this.selectedClass, { ...this.draftAppearance });
    });

    container.querySelector('[data-btn="back-to-class"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.menuStep = 'class';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="start-game"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.hooks.onEnterGame();
      this.host.setModal(null);
      this.host.callbacks.onStartGame(this.selectedClass, { ...this.draftAppearance });
      this.hasLocalSave = true;
      container.querySelector('[data-btn="guest-resume"]')?.removeAttribute('hidden');
    });

    this.continueBtn.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.hooks.onEnterGame();
      this.host.setModal(null);
      this.host.callbacks.onContinueGame();
    });
  }

  enterCharacterCreation(): void {
    this.draftAppearance = { ...DEFAULT_APPEARANCE };
    this.menuStep = 'class';
    this.renderCharacterDesigner();
    this.applyMenuStep();
    this.host.setModal('menu');
  }

  private applyMenuStep(): void {
    this.menuStepAuth.classList.toggle('hidden', this.menuStep !== 'auth');
    this.menuStepReady.classList.toggle('hidden', this.menuStep !== 'ready');
    this.menuStepClass.classList.toggle('hidden', this.menuStep !== 'class');
    this.menuStepDesign.classList.toggle('hidden', this.menuStep !== 'design');
  }

  private renderCharacterDesigner(): void {
    const previewUrl = fitting(this.draftAppearance, this.showGear?starterEquipment(this.selectedClass):undefined) ?? renderCharacterPreviewDataUrl(this.selectedClass, this.draftAppearance, starterEquipment(this.selectedClass));
    const hairStyles: Array<{ id: HairStyle; label: string }> = [
      { id: 'spiky', label: 'Spiky' },
      { id: 'short', label: 'Short' },
      { id: 'long', label: 'Long' },
      { id: 'ponytail', label: 'Ponytail' },
      { id: 'mohawk', label: 'Mohawk' },
    ];
    const builds: Array<{ id: BodyBuild; label: string }> = [
      { id: 'slim', label: 'Slim' },
      { id: 'balanced', label: 'Balanced' },
      { id: 'broad', label: 'Broad' },
    ];

    this.designerBody.innerHTML = `
      <div class="designer-layout">
        <div class="designer-preview-col">
          <img class="designer-preview-img" style="width:min(212px,100%);height:auto;aspect-ratio:1;image-rendering:auto" src="${previewUrl}" alt="Custom ${this.selectedClass} preview" />
          <div style="font-size:12px;font-weight:900;color:var(--gold);">${this.selectedClass}</div>
          <div style="font-size:9px;color:var(--hud-muted);text-align:center;"><button type="button" class="pixel-btn" data-kit aria-pressed="${this.showGear}">${this.showGear?'Base outfit':'Try starter gear'}</button></div>
        </div>
        <div class="designer-controls-col">
          <div class="designer-group">
            <div class="swatch-row" role="group" aria-label="Character model">
              ${(['male','female'] as const).map(value=>{
                const on=(this.draftAppearance.gender??'male')===value;
                return `<button type="button" data-body="${value}" aria-pressed="${on}" class="pixel-btn ${on?'primary':''}">${value==='male'?'Male':'Female'}</button>`;
              }).join('')}
            </div>
            <span class="designer-label">Skin Tone</span>
            <div class="swatch-row">
              ${SKIN_SWATCHES.map(
                (sw) =>
                  `<button type="button" class="swatch-btn ${this.draftAppearance.skinColor === sw.hex ? 'active' : ''}" style="background:${sw.hex};" title="${sw.name}" aria-label="Skin tone: ${sw.name}" aria-pressed="${this.draftAppearance.skinColor === sw.hex}" data-design-skin="${sw.hex}"></button>`,
              ).join('')}
            </div>
          </div>
          <div class="designer-group">
            <span class="designer-label">Hair Style</span>
            <div class="designer-chip-row">
              ${hairStyles
                .map(
                  (hs) =>
                    `<button type="button" class="pixel-btn ${this.draftAppearance.hairStyle === hs.id ? 'primary' : ''}" style="padding:4px 8px;font-size:10px;" data-design-hair="${hs.id}">${hs.label}</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="designer-group">
            <span class="designer-label">Hair Color</span>
            <div class="swatch-row">
              ${HAIR_COLORS.map(
                (hc) =>
                  `<button type="button" class="swatch-btn ${this.draftAppearance.hairColor === hc.hex ? 'active' : ''}" style="background:${hc.hex};" title="${hc.name}" aria-label="Hair color: ${hc.name}" aria-pressed="${this.draftAppearance.hairColor === hc.hex}" data-design-hair-color="${hc.hex}"></button>`,
              ).join('')}
            </div>
          </div>
          <div class="designer-group">
            <span class="designer-label">Body Build</span>
            <div class="designer-chip-row">
              ${builds
                .map(
                  (bd) =>
                    `<button type="button" class="pixel-btn ${this.draftAppearance.build === bd.id ? 'primary' : ''}" style="padding:4px 10px;font-size:10px;" data-design-build="${bd.id}">${bd.label}</button>`,
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    const applyAndRefresh = () => {
      this.host.callbacks.onUiClick();
      this.renderCharacterDesigner();
      this.host.callbacks.onSelectPreviewClass(this.selectedClass, { ...this.draftAppearance });
    };

    this.designerBody.querySelector('[data-kit]')?.addEventListener('click',()=>{
      this.showGear=!this.showGear;applyAndRefresh();
    });
    this.designerBody.querySelectorAll<HTMLElement>('[data-body]').forEach(btn=>btn.onclick=()=>{
      const gender=btn.dataset.body==='female'?'female':'male';
      if((this.draftAppearance.gender??'male')!==gender){
        this.draftAppearance.gender=gender;
        this.draftAppearance.hairStyle=gender==='female'?'ponytail':'spiky';
        applyAndRefresh();
        this.designerBody.querySelector<HTMLElement>(`[data-body="${gender}"]`)?.focus();
      }
    });
    this.designerBody.querySelectorAll('[data-design-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        this.draftAppearance.skinColor = b.getAttribute('data-design-skin')!;
        applyAndRefresh();
      });
    });
    this.designerBody.querySelectorAll('[data-design-hair]').forEach((b) => {
      b.addEventListener('click', () => {
        this.draftAppearance.hairStyle = b.getAttribute('data-design-hair') as HairStyle;
        applyAndRefresh();
      });
    });
    this.designerBody.querySelectorAll('[data-design-hair-color]').forEach((b) => {
      b.addEventListener('click', () => {
        this.draftAppearance.hairColor = b.getAttribute('data-design-hair-color')!;
        applyAndRefresh();
      });
    });
    this.designerBody.querySelectorAll('[data-design-build]').forEach((b) => {
      b.addEventListener('click', () => {
        this.draftAppearance.build = b.getAttribute('data-design-build') as BodyBuild;
        applyAndRefresh();
      });
    });
  }

  setAuthState(
    user: AuthUser | null,
    save: PlayerSavePayload | null,
    statusMsg = '',
    isError = false,
    autoStep: 'auto' | 'keep' | 'class' = 'auto',
  ): void {
    this.authUser = user;
    const showContinue = Boolean(save || (!user && this.hasLocalSave));
    this.continueBtn.style.display = showContinue ? '' : 'none';
    if (save) {
      this.continueBtn.textContent = `⏯ Continue (${save.className} LV.${save.level})`;
      this.menuReadySummary.innerHTML = `Saved Hero: <strong style="color:var(--gold);">${save.className} LV.${save.level}</strong> · 🪙 ${save.gold}G · ${save.inventory.length} bag items`;
    } else if (user) {
      this.menuReadySummary.innerHTML = `Welcome, <strong style="color:var(--gold);">${user.username}</strong>! Create your first hero below.`;
    } else {
      this.menuReadySummary.innerHTML = '';
    }
    this.menuAuthStatus.textContent = statusMsg;
    this.menuAuthStatus.className = `auth-status ${isError ? 'error' : statusMsg ? 'ok' : ''}`;
    this.renderAuthBox();

    if (autoStep === 'class') {
      this.menuStep = 'class';
      this.applyMenuStep();
    } else if (autoStep === 'auto') {
      this.menuStep = user ? 'ready' : 'auth';
      this.applyMenuStep();
    }
  }

  private renderAuthBox(): void {
    if (this.authUser) {
      const isAdmin = this.authUser.role === 'admin';
      this.menuAuthBox.innerHTML = `
        <div class="auth-row">
          <span style="font-size:12px;">
            Account: <strong style="color:var(--gold);">${this.authUser.username}</strong>
            ${isAdmin ? '<span class="admin-badge">ADMIN</span>' : ''}
          </span>
          ${isAdmin ? '<button type="button" class="pixel-btn primary" data-btn="open-admin-menu">👑 Open Admin DB</button>' : ''}
          <button type="button" class="pixel-btn" data-btn="auth-logout">Sign Out</button>
        </div>
      `;
      this.menuAuthBox.querySelector('[data-btn="open-admin-menu"]')?.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.hooks.openAdmin();
      });
      this.menuAuthBox.querySelector('[data-btn="auth-logout"]')?.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        void this.host.callbacks.onLogout();
      });
      return;
    }

    this.menuAuthBox.innerHTML = `
      <form class="auth-row" data-form="auth-form">
        <input class="pixel-input" type="text" name="username" placeholder="Username (e.g. admin)" autocomplete="username" style="width:165px;" />
        <input class="pixel-input" type="password" name="password" placeholder="Password" autocomplete="current-password" style="width:140px;" />
        <button type="submit" class="pixel-btn primary" data-auth-action="login">Sign In</button>
        <button type="button" class="pixel-btn" data-auth-action="register">Register</button>
      </form>
    `;
    const form = this.menuAuthBox.querySelector('[data-form="auth-form"]') as HTMLFormElement;
    const uInput = form.querySelector('input[name="username"]') as HTMLInputElement;
    const pInput = form.querySelector('input[name="password"]') as HTMLInputElement;

    const runAuth = async (mode: 'login' | 'register') => {
      this.host.callbacks.onUiClick();
      const u = uInput.value.trim();
      const p = pInput.value;
      if (!u || !p) {
        this.menuAuthStatus.textContent = 'Enter both a username and password.';
        this.menuAuthStatus.className = 'auth-status error';
        return;
      }
      this.menuAuthStatus.textContent = mode === 'login' ? 'Signing in...' : 'Registering account...';
      this.menuAuthStatus.className = 'auth-status';
      try {
        if (mode === 'login') await this.host.callbacks.onLogin(u, p);
        else await this.host.callbacks.onRegister(u, p);
      } catch (err) {
        this.menuAuthStatus.textContent = (err as Error).message || 'Authentication failed.';
        this.menuAuthStatus.className = 'auth-status error';
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void runAuth('login');
    });
    form.querySelector('[data-auth-action="register"]')?.addEventListener('click', () => {
      void runAuth('register');
    });
  }
}
