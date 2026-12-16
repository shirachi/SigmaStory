import { AudioSettings } from '../audio/audioEngine';
import { clampBrightness, loadDisplaySettings } from '../displaySettings';
import { DEFAULT_KEYBINDS, formatKeyCode, KEYBIND_META, KeybindAction, KeybindMap } from '../input/keybinds';
import { FrameCap, normalizeFrameCap } from '../render/framePacing';
import { HudHost } from './hudHost';
import {preferences} from './layout';
export interface SettingsHooks {
  openAdmin(): void;
  returnToTitle(): void;
}
export class SettingsPanel {
  returnToMenuFromSettings = false;
  keybinds: KeybindMap;
  currentPixelScale = 2.0;
  frameCapShown: FrameCap = loadDisplaySettings().frameCap;
  private settingsTab: 'menu' | 'keybinds' | 'audio' | 'video' = 'menu';
  private listeningKeybindAction: KeybindAction | null = null;
  private shadowsEnabled = true;
  private screenShakeEnabled = true;
  private readonly settingsAdminTravelWrap: HTMLElement;
  private readonly settingsAdminTravelSelect: HTMLSelectElement;
  private readonly settingsMenuPane: HTMLElement;
  private readonly settingsKeybindsPane: HTMLElement;
  private readonly settingsAudioPane: HTMLElement;
  private readonly settingsVideoPane: HTMLElement;
  private readonly settingsApplyBar: HTMLElement;
  private readonly settingsApplyStatus: HTMLElement;
  private readonly settingsAdminBtn: HTMLButtonElement;
  private draftAudio: AudioSettings;
  private draftResolution = 'auto';
  private draftDisplayMode: 'windowed' | 'fullscreen' = 'windowed';
  private draftPixelScale = 2;
  private draftShadows = true;
  private draftShake = true;
  private draftFrameCap: FrameCap = loadDisplaySettings().frameCap;
  private draftBrightness = loadDisplaySettings().brightness;
  private settingsDirty = false;
  private readonly settingsBackdrop: HTMLElement;
  constructor(
    container: HTMLElement,
    private readonly host: HudHost,
    audioSettings: AudioSettings,
    initialKeybinds: KeybindMap,
    private readonly hooks: SettingsHooks,
  ) {
    this.keybinds = { ...initialKeybinds };
    this.draftAudio = { ...audioSettings };
    this.settingsBackdrop = container.querySelector('[data-modal="settings"]')!;
    this.settingsAdminTravelWrap = container.querySelector('[data-role="settings-admin-travel-wrap"]')!;
    this.settingsAdminTravelSelect = container.querySelector('[data-role="settings-admin-travel-select"]') as HTMLSelectElement;
    this.settingsMenuPane = container.querySelector('[data-role="settings-pane-menu"]')!;
    this.settingsKeybindsPane = container.querySelector('[data-role="settings-pane-keybinds"]')!;
    this.settingsAudioPane = container.querySelector('[data-role="settings-pane-audio"]')!;
    this.settingsVideoPane = container.querySelector('[data-role="settings-pane-video"]')!;
    this.settingsApplyBar = container.querySelector('[data-role="settings-apply-bar"]')!;
    this.settingsApplyStatus = container.querySelector('[data-role="settings-apply-status"]')!;
    this.settingsAdminBtn = container.querySelector('[data-btn="open-admin-settings"]') as HTMLButtonElement;
    this.renderKeybindsPane();
    this.applySettingsTab();
    this.bindEvents(container);
  }
  setAdmin(isAdmin: boolean): void {
    this.settingsAdminBtn.classList.toggle('hidden', !isAdmin);
    this.settingsAdminTravelWrap.classList.toggle('hidden', !isAdmin);
  }
  private bindEvents(container: HTMLElement): void {
    const openSettingsFromMenu = () => {
      this.host.callbacks.onUiClick();
      this.returnToMenuFromSettings = true;
      this.settingsTab = 'video';
      this.applySettingsTab();
      this.host.setModal('settings');
    };
    container.querySelector('[data-btn="open-settings-from-menu"]')?.addEventListener('click', openSettingsFromMenu);
    container.querySelector('[data-btn="open-settings-from-menu-ready"]')?.addEventListener('click', openSettingsFromMenu);
    container.querySelector('[data-btn="settings-admin-travel-go"]')?.addEventListener('click', () => {
      if (!this.host.isAdmin()) return;
      this.host.callbacks.onUiClick();
      const pointId = this.settingsAdminTravelSelect.value;
      this.host.setModal(null);
      this.host.callbacks.onAdminFastTravel(pointId);
    });
    container.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.cancelKeybindListen();
        this.settingsTab = btn.getAttribute('data-settings-tab') as 'menu' | 'keybinds' | 'audio' | 'video';
        this.applySettingsTab();
      });
    });
    container.querySelector('[data-btn="settings"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.toggleSettings();
    });
    container.querySelector('[data-btn="close-settings"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.cancelKeybindListen();
      this.host.setModal(this.returnToMenuFromSettings ? 'menu' : null);
      this.returnToMenuFromSettings = false;
    });

    container.querySelector('[data-btn="return-main-menu"]')?.addEventListener('click', () => {
      if (!this.returnToMenuFromSettings) this.host.callbacks.onLeaveGame();
      this.host.callbacks.onUiClick();
      this.cancelKeybindListen();
      this.returnToMenuFromSettings = false;
      this.hooks.returnToTitle();
    });

    container.querySelector('[data-btn="save-now"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      void this.host.callbacks.onManualSave();
    });

    this.settingsAdminBtn.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.returnToMenuFromSettings = false;
      this.hooks.openAdmin();
    });

    const markSettingsDirty = () => {
      this.settingsDirty = true;
      this.settingsApplyStatus.textContent = 'Pending changes — click Apply to save.';
      this.settingsApplyStatus.classList.add('dirty');
    };

    const commit=preferences(container,markSettingsDirty,(resolution,shadows)=>{
      this.draftPixelScale=resolution;this.draftShadows=shadows;
      container.querySelector('[data-setting-toggle="shadows"]')!.textContent=shadows?'ON':'OFF';
    },()=>this.host.setModal(null));
    this.currentPixelScale=this.draftPixelScale;this.shadowsEnabled=this.draftShadows;
    this.host.callbacks.onUpdateGraphics({pixelScale:this.currentPixelScale,shadows:this.shadowsEnabled});
    const bindRange = (attr: string, key: 'master' | 'bgm' | 'sfx') => {
      const el = container.querySelector(`[data-setting="${attr}"]`) as HTMLInputElement | null;
      el?.addEventListener('input', () => {
        this.draftAudio = { ...this.draftAudio, [key]: Number(el.value) / 100 };
        markSettingsDirty();
      });
    };
    bindRange('master', 'master');
    bindRange('bgm', 'bgm');
    bindRange('sfx', 'sfx');

    const resSel = container.querySelector('[data-setting="resolution"]') as HTMLSelectElement | null;
    resSel?.addEventListener('change', () => {
      this.host.callbacks.onUiClick();
      this.draftResolution = resSel.value;
      markSettingsDirty();
    });

    const winBtn = container.querySelector('[data-setting-display="windowed"]') as HTMLButtonElement | null;
    const fsBtn = container.querySelector('[data-setting-display="fullscreen"]') as HTMLButtonElement | null;
    const syncDisplayButtons = () => {
      winBtn?.classList.toggle('primary', this.draftDisplayMode === 'windowed');
      fsBtn?.classList.toggle('primary', this.draftDisplayMode === 'fullscreen');
    };
    winBtn?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.draftDisplayMode = 'windowed';
      syncDisplayButtons();
      markSettingsDirty();
    });
    fsBtn?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.draftDisplayMode = 'fullscreen';
      syncDisplayButtons();
      markSettingsDirty();
    });
    document.addEventListener('fullscreenchange', () => {
      this.draftDisplayMode = document.fullscreenElement ? 'fullscreen' : 'windowed';
      syncDisplayButtons();
    });
    this.draftDisplayMode = document.fullscreenElement ? 'fullscreen' : 'windowed';
    syncDisplayButtons();

    const pixelSel = container.querySelector('[data-setting="pixelScale"]') as HTMLSelectElement | null;
    pixelSel?.addEventListener('change', () => {
      this.draftPixelScale = Number(pixelSel.value);
      markSettingsDirty();
    });

    const capSel = container.querySelector('[data-setting="frameCap"]') as HTMLSelectElement | null;
    capSel?.addEventListener('change', () => {
      this.draftFrameCap = normalizeFrameCap(capSel.value);
      markSettingsDirty();
    });
    const brightSlider = container.querySelector('[data-setting="brightness"]') as HTMLInputElement | null;
    const brightValue = container.querySelector('[data-role="brightness-value"]') as HTMLElement | null;
    brightSlider?.addEventListener('input', () => {
      this.draftBrightness = clampBrightness(brightSlider.value);
      if (brightValue) brightValue.textContent = `${this.draftBrightness}%`;
      markSettingsDirty();
    });

    const shadowBtn = container.querySelector('[data-setting-toggle="shadows"]') as HTMLButtonElement | null;
    shadowBtn?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.draftShadows = !this.draftShadows;
      shadowBtn.textContent = this.draftShadows ? 'ON' : 'OFF';
      markSettingsDirty();
    });

    const shakeBtn = container.querySelector('[data-setting-toggle="shake"]') as HTMLButtonElement | null;
    shakeBtn?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.draftShake = !this.draftShake;
      shakeBtn.textContent = this.draftShake ? 'ON' : 'OFF';
      markSettingsDirty();
    });

    container.querySelector('[data-btn="apply-settings"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.host.callbacks.onUpdateAudio({ ...this.draftAudio });
      commit(this.draftPixelScale,this.draftShadows);
      this.currentPixelScale = this.draftPixelScale;
      this.shadowsEnabled = this.draftShadows;
      this.screenShakeEnabled = this.draftShake;
      const resPatch =
        this.draftResolution === 'auto'
          ? { width: null, height: null }
          : (() => {
              const [w, h] = this.draftResolution.split('x').map(Number);
              return { width: w || null, height: h || null };
            })();
      this.host.callbacks.onUpdateGraphics({
        pixelScale: this.currentPixelScale,
        resolution: resPatch,
        shadows: this.shadowsEnabled,
        screenShake: this.screenShakeEnabled,
        frameCap: this.draftFrameCap,
        brightness: this.draftBrightness,
      });
      this.frameCapShown = this.draftFrameCap;
      if (this.draftDisplayMode === 'fullscreen' && !document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => {});
      } else if (this.draftDisplayMode === 'windowed' && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      this.settingsDirty = false;
      this.settingsApplyStatus.textContent = '✓ Settings applied!';
      this.settingsApplyStatus.classList.remove('dirty');
      this.host.pushToast('⚙ Audio & Video settings applied!', 'info');
    });
  }

  toggleSettings(): void {
    if (this.host.activeModal() === 'menu' || this.host.activeModal() === 'dead') return;
    if (this.host.activeModal() === 'settings') {
      this.cancelKeybindListen();
      this.host.setModal(this.returnToMenuFromSettings ? 'menu' : null);
      this.returnToMenuFromSettings = false;
    } else if (this.host.activeModal() !== null) {
      this.host.setModal(null);
    } else {
      this.returnToMenuFromSettings = false;
      this.settingsTab = 'menu';
      this.applySettingsTab();
      this.host.setModal('settings');
      this.renderKeybindsPane();
    }
  }

  private applySettingsTab(): void {
    const gameMenu = this.settingsBackdrop.querySelector<HTMLButtonElement>('[data-settings-tab="menu"]');
    if (gameMenu) gameMenu.hidden = this.returnToMenuFromSettings;
    this.settingsBackdrop.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-settings-tab') === this.settingsTab);
    });
    this.settingsMenuPane.classList.toggle('hidden', this.settingsTab !== 'menu');
    this.settingsKeybindsPane.classList.toggle('hidden', this.settingsTab !== 'keybinds');
    this.settingsAudioPane.classList.toggle('hidden', this.settingsTab !== 'audio');
    this.settingsAudioPane.style.display = this.settingsTab === 'audio' ? 'flex' : 'none';
    const move=this.settingsVideoPane.querySelector<HTMLButtonElement>('.quality-tools button');
    if(move)move.hidden=this.returnToMenuFromSettings;
    this.settingsVideoPane.classList.toggle('hidden', this.settingsTab !== 'video');
    this.settingsVideoPane.style.display = this.settingsTab === 'video' ? 'flex' : 'none';
    const showApply = this.settingsTab === 'audio' || this.settingsTab === 'video';
    this.settingsApplyBar.classList.toggle('hidden', !showApply);
    if (showApply && !this.settingsDirty) {
      this.settingsApplyStatus.textContent = 'Adjust settings, then click Apply.';
      this.settingsApplyStatus.classList.remove('dirty');
    }
  }

  private readonly handleKeybindCapture = (e: KeyboardEvent): void => {
    if (!this.listeningKeybindAction) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === 'Escape') {
      this.cancelKeybindListen();
      return;
    }
    const action = this.listeningKeybindAction;
    this.keybinds = { ...this.keybinds, [action]: e.code };
    this.cancelKeybindListen();
    this.host.callbacks.onUpdateKeybinds(this.keybinds);
    this.host.refreshSkillDock();
    this.renderKeybindsPane();
    this.host.pushToast(`Rebound ${KEYBIND_META.find((m) => m.action === action)?.label ?? action} → [${formatKeyCode(e.code)}]`, 'info');
  };

  private cancelKeybindListen(): void {
    if (this.listeningKeybindAction) {
      window.removeEventListener('keydown', this.handleKeybindCapture, true);
      this.listeningKeybindAction = null;
      this.renderKeybindsPane();
    }
  }

  private renderKeybindsPane(): void {
    const groups: Array<'Movement' | 'Combat & Skills' | 'Menus & Utility'> = [
      'Movement',
      'Combat & Skills',
      'Menus & Utility',
    ];
    const sectionsHtml = groups
      .map((grp) => {
        const rows = KEYBIND_META.filter((m) => m.group === grp)
          .map((m) => {
            const listening = this.listeningKeybindAction === m.action;
            const keyLabel = listening ? 'Press any key...' : formatKeyCode(this.keybinds[m.action]);
            return `
              <div class="keybind-row">
                <div>
                  <strong>${m.label}</strong>
                  ${m.hint ? `<span style="color:var(--hud-muted);font-size:9px;margin-left:5px;">${m.hint}</span>` : ''}
                </div>
                <button type="button" class="pixel-btn ${listening ? 'primary' : ''}" style="min-width:92px;padding:4px 8px;font-size:10px;" data-rebind="${m.action}">${keyLabel}</button>
              </div>
            `;
          })
          .join('');
        return `
          <div style="margin-bottom:8px;">
            <div style="font-size:10px;font-weight:900;color:var(--gold);text-transform:uppercase;margin-bottom:4px;">${grp}</div>
            <div style="display:flex;flex-direction:column;gap:4px;">${rows}</div>
          </div>
        `;
      })
      .join('');

    this.settingsKeybindsPane.innerHTML = `
      <div class="keybinds-scroll">${sectionsHtml}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
        <span style="font-size:10px;color:var(--hud-muted);">Click any key to customize (ESC cancels).</span>
        <button type="button" class="pixel-btn" data-btn="reset-keybinds">↺ Reset Defaults</button>
      </div>
    `;

    this.settingsKeybindsPane.querySelectorAll('[data-rebind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        const action = btn.getAttribute('data-rebind') as KeybindAction;
        this.cancelKeybindListen();
        this.listeningKeybindAction = action;
        window.addEventListener('keydown', this.handleKeybindCapture, true);
        this.renderKeybindsPane();
      });
    });

    this.settingsKeybindsPane.querySelector('[data-btn="reset-keybinds"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.cancelKeybindListen();
      this.keybinds = { ...DEFAULT_KEYBINDS };
      this.host.callbacks.onUpdateKeybinds(this.keybinds);
      this.host.refreshSkillDock();
      this.renderKeybindsPane();
      this.host.pushToast('Keyboard bindings reset to defaults!', 'info');
    });
  }
}
