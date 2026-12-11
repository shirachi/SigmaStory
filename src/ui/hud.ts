import { AudioSettings } from '../audio/audioEngine';
import { QUEST_BY_ID } from '../data/quests';
import { formatKeyCode, KeybindMap } from '../input/keybinds';
import { getQuestCount, getQuestStatus, spendableSp, respawnSecondsRemaining } from '../sim/player';
import { GameMap, MobState, NpcDef, PlayerClass, PlayerState, Vec3, WorldDrop, ZoneInfo } from '../sim/types';
import { CameraMode } from '../render/camera';
import { outsideDoor } from '../sim/interiors';
import { clockLabel, type WorldTime } from '../sim/worldClock';
import { AdminConsole } from './adminConsole';
import { BossBar } from './bossBar';
import { CombatFeed } from './combatFeed';
import { DebugPanel } from './debugPanel';
import { CharacterSheet } from './characterSheet';
import { SkillDock } from './skillDock';
import { QuestLog } from './questLog';
import { InventoryPanel } from './inventoryPanel';
import { HudCallbacks, HudHost, HudModal } from './hudHost';
import { hudHtml } from './hudHtml';
export type { HudCallbacks } from './hudHost';
import { MainMenu } from './mainMenu';
import { MinimapController } from './minimap';
import { Nameplates } from './nameplates';
import { NpcDialog } from './npcDialog';
import { PinArrow } from './pinArrow';
import { SettingsPanel } from './settingsPanel';
import { StatusEffects } from './statusEffects';
import { FieldGuide } from './fieldGuide';
import { HUNTS } from '../sim/fieldJournal';
import { questTitleHtml } from './questHtml';

export class HudController {
  private readonly callbacks: HudCallbacks;
  private readonly map: GameMap;
  private roomMinimap:MinimapController | null=null;
  private lastRoomId='';
  private readonly minimap: MinimapController;
  private activeModal: HudModal = 'menu';
  private mapCycleState: 'small' | 'big' | 'journal' = 'small';
  private latestMobsRef: readonly Readonly<MobState>[] = [];
  private readonly fieldGuide: FieldGuide;
  private readonly guideBackdrop: HTMLElement;
  private readonly huntStatus: HTMLElement;
  private lastZoneId = '';
  private zoneBannerTimer = 0;
  private getPlayerFn: (() => Readonly<PlayerState>) | null = null;

  private readonly feed: CombatFeed;
  private readonly debug: DebugPanel;
  private readonly status: StatusEffects;
  private readonly pin: PinArrow;
  private readonly admin: AdminConsole;
  private readonly npc: NpcDialog;
  private readonly inventory: InventoryPanel;
  private readonly questLog: QuestLog;
  private readonly skillDock: SkillDock;
  private readonly character: CharacterSheet;
  private readonly menu: MainMenu;
  private readonly settings: SettingsPanel;
  private readonly boss: BossBar;
  private readonly plates: Nameplates;
  private readonly portraitImg: HTMLImageElement;
  private readonly levelPill: HTMLElement;
  private readonly classNameEl: HTMLElement;
  private readonly rankBadge: HTMLElement;
  private readonly hpFill: HTMLElement;
  private readonly hpValue: HTMLElement;
  private readonly mpFill: HTMLElement;
  private readonly mpValue: HTMLElement;
  private readonly xpFill: HTMLElement;
  private readonly xpValue: HTMLElement;
  private readonly goldValue: HTMLElement;
  private readonly apSpHint: HTMLElement;
  private readonly questTracker: HTMLElement;
  private readonly questTrackerBody: HTMLElement;
  private readonly zoneBanner: HTMLElement;
  private readonly zoneBannerRegion: HTMLElement;
  private readonly zoneBannerTitle: HTMLElement;
  private readonly zoneBannerSub: HTMLElement;
  private readonly npcPrompt: HTMLElement;
  private readonly guardBubble: HTMLElement;
  private readonly minimapLabel: HTMLElement;
  private readonly minimapLevel: HTMLElement;
  private readonly minimapClock: HTMLElement;
  private readonly townFastTravelBtn: HTMLButtonElement;

  private readonly menuBackdrop: HTMLElement;
  private readonly settingsUpgradeBang: HTMLElement;
  private readonly statsUpgradeBang: HTMLElement;
  private readonly invBackdrop: HTMLElement;
  private readonly charBackdrop: HTMLElement;
  private readonly questBackdrop: HTMLElement;
  private readonly settingsBackdrop: HTMLElement;
  private readonly npcBackdrop: HTMLElement;
  private readonly adminBackdrop: HTMLElement;
  private readonly deathBackdrop: HTMLElement;
  private readonly deathCauseEl: HTMLElement;
  private readonly deathRespawnBtn: HTMLButtonElement;
  private lastQuestTrackerHtml = '';
  private readonly textCache = new Map<HTMLElement, string>();

  private setTxt(el: HTMLElement, val: string): void {
    if (this.textCache.get(el) !== val) {
      this.textCache.set(el, val);
      el.textContent = val;
    }
  }

  constructor(
    container: HTMLElement,
    map: GameMap,
    portraits: Record<PlayerClass, string>,
    audioSettings: AudioSettings,
    initialKeybinds: KeybindMap,
    hasSave: boolean,
    callbacks: HudCallbacks,
  ) {
    this.map = map;
    this.callbacks = callbacks;
    const host: HudHost = {
      callbacks,
      map,
      activeModal: () => this.activeModal,
      setModal: (next) => this.setModal(next),
      pushToast: (...args) => this.pushToast(...args),
      isAdmin: () => this.menu.isAdmin(),
      keybinds: () => this.settings.keybinds,
      refreshSkillDock: () => this.skillDock.invalidate(),
    };

    container.innerHTML = hudHtml(map, portraits, audioSettings, hasSave);

    this.plates = new Nameplates(container);
    this.feed = new CombatFeed(container);
    this.debug = new DebugPanel(container, host);
    this.status = new StatusEffects(container);
    this.pin = new PinArrow(container);
    this.portraitImg = container.querySelector('[data-role="hero-portrait"]') as HTMLImageElement;
    this.levelPill = container.querySelector('[data-role="level-pill"]')!;
    this.classNameEl = container.querySelector('[data-role="class-name"]')!;
    this.rankBadge = container.querySelector('[data-role="rank"]')!;
    this.hpFill = container.querySelector('[data-role="hp-fill"]')!;
    this.hpValue = container.querySelector('[data-role="hp-value"]')!;
    this.mpFill = container.querySelector('[data-role="mp-fill"]')!;
    this.mpValue = container.querySelector('[data-role="mp-value"]')!;
    this.xpFill = container.querySelector('[data-role="xp-fill"]')!;
    this.xpValue = container.querySelector('[data-role="xp-value"]')!;
    this.goldValue = container.querySelector('[data-role="gold-value"]')!;
    this.apSpHint = container.querySelector('[data-role="ap-sp-hint"]')!;
    this.questTracker = container.querySelector('[data-role="quest-tracker"]')!;
    this.questTrackerBody = container.querySelector('[data-role="quest-tracker-body"]')!;
    this.zoneBanner = container.querySelector('[data-role="zone-banner"]')!;
    this.zoneBannerRegion = container.querySelector('[data-role="zone-banner-region"]')!;
    this.zoneBannerTitle = container.querySelector('[data-role="zone-banner-title"]')!;
    this.zoneBannerSub = container.querySelector('[data-role="zone-banner-sub"]')!;
    this.boss = new BossBar(container);
    this.npcPrompt = container.querySelector('[data-role="npc-prompt"]')!;
    this.guardBubble = container.querySelector('[data-role="guard-bubble"]')!;
    this.skillDock = new SkillDock(container, host);
    this.minimapLabel = container.querySelector('[data-role="minimap-label"]')!;
    this.minimapLevel = container.querySelector('[data-role="minimap-level"]')!;
    this.minimapClock = container.querySelector('[data-role="minimap-clock"]')!;
    this.townFastTravelBtn = container.querySelector('[data-btn="town"]') as HTMLButtonElement;

    this.menuBackdrop = container.querySelector('[data-modal="menu"]')!;
    this.settingsUpgradeBang = container.querySelector('[data-role="settings-upgrade-bang"]')!;
    this.statsUpgradeBang = container.querySelector('[data-role="stats-upgrade-bang"]')!;
    this.invBackdrop = container.querySelector('[data-modal="inventory"]')!;
    this.inventory = new InventoryPanel(container, host);
    this.charBackdrop = container.querySelector('[data-modal="character"]')!;
    this.character = new CharacterSheet(container, host);
    this.questBackdrop = container.querySelector('[data-modal="quests"]')!;
    this.questLog = new QuestLog(container, host);
    this.settingsBackdrop = container.querySelector('[data-modal="settings"]')!;
    this.npcBackdrop = container.querySelector('[data-modal="npc"]')!;
    this.npc = new NpcDialog(container, host);
    this.adminBackdrop = container.querySelector('[data-modal="admin"]')!;
    this.admin = new AdminConsole(container, host);
    this.deathBackdrop = container.querySelector('[data-modal="dead"]')!;
    this.deathCauseEl = container.querySelector('[data-role="death-cause"]')!;
    this.deathRespawnBtn = container.querySelector('[data-btn="death-respawn"]')!;

    const minimapCanvas = container.querySelector('[data-role="minimap-canvas"]') as HTMLCanvasElement;
    this.minimap = new MinimapController(minimapCanvas, map);
    this.guideBackdrop = container.querySelector('[data-modal="journal"]')!;
    this.huntStatus = container.querySelector('[data-role="hunt-status"]')!;
    this.fieldGuide = new FieldGuide(
      container.querySelector('[data-role="field-guide"]')!,
      map,
      callbacks.guide,
      () => {
        const p = this.getPlayerFn!();
        const h = this.map.houses.find((hh) => hh.id === p.journal.roomId);
        return h ? { ...p, ...outsideDoor(h) } : p;
      },
      this.minimap.terrainCache,
      () => this.setModal(null),
      (isFull) => {
        this.guideBackdrop.querySelector('.dialog-card')?.classList.toggle('fullscreen-modal', isFull);
      },
    );

    this.menu = new MainMenu(container, host, hasSave, {
      onEnterGame: () => { this.lastZoneId = ''; },
      openAdmin: () => void this.toggleAdminConsole(true),
    });
    this.settings = new SettingsPanel(container, host, audioSettings, initialKeybinds, {
      openAdmin: () => void this.toggleAdminConsole(false),
      returnToTitle: () => this.menu.returnToStart(),
    });
    this.bindEvents(container);
  }

  private bindEvents(container: HTMLElement): void {
    container.querySelector('[data-btn="journal"]')?.addEventListener('click', () => this.toggleJournal());
    this.npcPrompt.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onInteractClick();
    });
    container.querySelector('[data-btn="toggle-minimap"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.toggleMinimapZoom();
    });

    this.deathRespawnBtn.addEventListener('click', () => {
      if (!this.callbacks.onRespawn()) return;
      this.callbacks.onUiClick();
      this.setModal(null);
    });

    container.querySelector('[data-btn="death-menu"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onRespawn();
      this.callbacks.onLeaveGame();
      this.menu.returnToStart();
    });

    container.querySelector('[data-btn="town"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setModal(null);
      this.callbacks.onFastTravelTown();
    });

    container.querySelectorAll('[data-btn="close-modal"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.setModal(null);
      });
    });
  }

  bindToolbarHandlers(getPlayer: () => Readonly<PlayerState>): void {
    this.getPlayerFn = getPlayer;
    document.querySelector('[data-btn="inventory"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.settings.returnToMenuFromSettings = false;
      this.toggleInventory(getPlayer());
    });
    document.querySelector('[data-btn="character"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.settings.returnToMenuFromSettings = false;
      this.toggleCharacterSheet(getPlayer());
    });
    document.querySelector('[data-btn="hero-skills"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.toggleCharacterSheet(getPlayer());
    });
    document.querySelector('[data-btn="quests"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.settings.returnToMenuFromSettings = false;
      this.toggleQuestLog(getPlayer());
    });
  }

  toggleMinimapZoom(): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.settings.returnToMenuFromSettings) return;
    const activeMap = this.roomMinimap ?? this.minimap;
    // Cycle cleanly: Small Map -> Big Map -> Field Journal World Map -> Small Map!
    if (this.activeModal === 'journal' || this.mapCycleState === 'journal') {
      this.mapCycleState = 'small';
      activeMap.setExpanded(false);
      if (this.activeModal === 'journal') this.setModal(null);
      return;
    }
    if (this.activeModal !== null) return;
    if (this.mapCycleState === 'small') {
      this.mapCycleState = 'big';
      activeMap.setExpanded(true);
    } else {
      this.mapCycleState = 'journal';
      activeMap.setExpanded(false);
      this.fieldGuide.openAtlas();
      this.setModal('journal');
    }
  }

  private updateRespawnButton(player: Readonly<PlayerState>): void {
    const remaining = respawnSecondsRemaining(player);
    this.deathRespawnBtn.disabled = remaining > 0;
    this.setTxt(this.deathRespawnBtn, remaining > 0 ? `↺ Respawn in ${remaining}s` : '↺ Respawn');
  }

  showDeathScreen(cause: string, player: Readonly<PlayerState>, zone: ZoneInfo): void {
    this.updateRespawnButton(player);
    this.deathCauseEl.textContent = `${cause} (LV.${player.level} ${player.className} · ${zone.name})`;
    this.setModal('dead');
  }

  setClassPortrait(cls: PlayerClass, dataUrl: string): void {
    const menuImg = document.querySelector(`[data-menu-portrait="${cls}"]`) as HTMLImageElement | null;
    if (menuImg) menuImg.src = dataUrl;
    if (cls === this.menu.selectedClass) this.portraitImg.src = dataUrl;
  }

  setActivePortrait(dataUrl: string): void {
    if (dataUrl) this.portraitImg.src = dataUrl;
  }

  isBlockingGameplay(): boolean {
    return this.activeModal !== null;
  }

  toggleJournal(): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.settings.returnToMenuFromSettings) return;
    if (this.activeModal === 'journal') this.setModal(null);
    else {
      this.fieldGuide.render();
      this.setModal('journal');
    }
  }

  private setModal(next: HudModal): void {
    this.activeModal = next;
    this.menuBackdrop.classList.toggle('hidden', next !== 'menu');
    this.guideBackdrop.classList.toggle('hidden', next !== 'journal');
    this.invBackdrop.classList.toggle('hidden', next !== 'inventory');
    this.charBackdrop.classList.toggle('hidden', next !== 'character');
    this.questBackdrop.classList.toggle('hidden', next !== 'quests');
    this.settingsBackdrop.classList.toggle('hidden', next !== 'settings');
    this.npcBackdrop.classList.toggle('hidden', next !== 'npc');
    this.adminBackdrop.classList.toggle('hidden', next !== 'admin');
    this.deathBackdrop.classList.toggle('hidden', next !== 'dead');
    if (next !== 'inventory') this.inventory.hideTooltip();
    if (next !== 'journal' && this.mapCycleState === 'journal') {
      this.mapCycleState = 'small';
    }
  }

  enterCharacterCreation(): void { this.menu.enterCharacterCreation(); }

  setAuthState(...args: Parameters<MainMenu['setAuthState']>): void {
    this.settings.setAdmin(args[0]?.role === 'admin');
    this.menu.setAuthState(...args);
  }

  toggleAdminConsole(fromMenu = false): Promise<void> { return this.admin.toggleAdminConsole(fromMenu); }

  toggleSettings(): void { this.settings.toggleSettings(); }

  toggleInventory(player?: Readonly<PlayerState>): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.settings.returnToMenuFromSettings) return;
    if (this.activeModal === 'inventory') this.setModal(null);
    else {
      this.setModal('inventory');
      if (player) this.inventory.render(player);
    }
  }

  toggleCharacterSheet(player?: Readonly<PlayerState>): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.settings.returnToMenuFromSettings) return;
    if (this.activeModal === 'character') this.setModal(null);
    else {
      if (player) this.character.activeJobTab = player.jobTier;
      this.setModal('character');
      if (player) this.character.render(player);
    }
  }

  toggleQuestLog(player?: Readonly<PlayerState>): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.settings.returnToMenuFromSettings) return;
    if (this.activeModal === 'quests') this.setModal(null);
    else {
      this.setModal('quests');
      if (player) this.questLog.render(player);
    }
  }

  pushPickupFeed(...args: Parameters<CombatFeed['pushPickupFeed']>): void { this.feed.pushPickupFeed(...args); }
  recordPlayerDamage(...args: Parameters<CombatFeed['recordPlayerDamage']>): void { this.feed.recordPlayerDamage(...args); }
  pushToast(...args: Parameters<CombatFeed['pushToast']>): void { this.feed.pushToast(...args); }
  spawnFloatingText(...args: Parameters<CombatFeed['spawnFloatingText']>): void { this.feed.spawnFloatingText(...args); }

  showBossPhaseBanner(...args: Parameters<BossBar['showBossPhaseBanner']>): void { this.boss.showBossPhaseBanner(...args); }
  showBossCataclysmAlert(...args: Parameters<BossBar['showBossCataclysmAlert']>): void { this.boss.showBossCataclysmAlert(...args); }

  openNpcDialog(...args: Parameters<NpcDialog['openNpcDialog']>): void { this.npc.openNpcDialog(...args); }
  openSignDialog(...args: Parameters<NpcDialog['openSignDialog']>): void { this.npc.openSignDialog(...args); }

  updateWorldPlates(
    player: Readonly<PlayerState>,
    mobs: readonly Readonly<MobState>[],
    drops: readonly Readonly<WorldDrop>[],
    project: (x: number, y: number, z: number) => { x: number; y: number },
    elapsedTime: number,
    room:GameMap|null,
  ): void {
    this.latestMobsRef = mobs;
    if((room?.id??'')!==this.lastRoomId) {
      this.lastRoomId=room?.id??'';
      this.roomMinimap=room?new MinimapController(this.minimap.canvas,room):null;
      this.plates.hideAll();
    }
    if(this.roomMinimap){this.roomMinimap.render(player,mobs,drops,elapsedTime);return;}
    this.plates.update(player, mobs, this.map.npcs, project);

    this.minimap.render(player, mobs, drops, elapsedTime);
  }

  toggleDebug(): void { this.debug.toggleDebug(); }
  sampleFrameTime(dt: number): void { this.debug.sampleFrameTime(dt); }

  placePinArrow(...args: Parameters<PinArrow['placePinArrow']>): void { this.pin.placePinArrow(...args); }

  update(
    player: Readonly<PlayerState>,
    zone: ZoneInfo,
    activeBoss: Readonly<MobState> | null,
    nearbyNpc: NpcDef | null,
    doorway: string | null,
    doorAnchor: Vec3 | null,
    guardAlert: { x: number; y: number; z: number; text: string } | null,
    project: (x: number, y: number, z: number) => { x: number; y: number },
    cameraMode: CameraMode,
    time: WorldTime,
    dt: number,
  ): void {
    this.npc.currentWorldTime=time;
    if (this.activeModal === 'dead') this.updateRespawnButton(player);
    this.setTxt(this.minimapLabel, zone.name);
    this.setTxt(this.minimapLevel, zone.levelRange ?? '');
    const clockIcon = time.raining ? '☂' : time.night ? '☾' : '☀';
    this.setTxt(this.minimapClock, clockIcon + ' ' + clockLabel(time.minute));
    this.pin.update(player, this.map, this.activeModal !== null, project, dt);

    this.feed.updateDps();

    // Havenbrook 3-Minute Fast-Travel Cooldown Readout on Settings Menu Button!
    if (player.townTeleportCooldown > 0.1) {
      const rem = Math.ceil(player.townTeleportCooldown);
      const mins = Math.floor(rem / 60);
      const secs = String(rem % 60).padStart(2, '0');
      this.setTxt(this.townFastTravelBtn, `🏘 Havenbrook (${mins}:${secs})`);
    } else {
      this.setTxt(this.townFastTravelBtn, '🏘 Fast-Travel Havenbrook [T]');
    }

    this.boss.tickBanners(dt);

    // Alien Border Guard Floating Speech Bubble (~10 player sizes away!)
    if (guardAlert && this.activeModal === null) {
      const gp = project(guardAlert.x, guardAlert.y, guardAlert.z);
      const gx = Math.max(120, Math.min(window.innerWidth - 120, Math.round(gp.x)));
      const gy = Math.max(54, Math.min(window.innerHeight - 90, Math.round(gp.y)));
      this.guardBubble.classList.remove('hidden');
      this.setTxt(this.guardBubble, guardAlert.text);
      this.guardBubble.style.transform = `translate3d(${gx}px, ${gy}px, 0) translate(-50%, -100%)`;
    } else {
      this.guardBubble.classList.add('hidden');
    }

    const hunt = player.journal.hunt;
    const def = hunt && HUNTS.find(h => h.id === hunt.id);
    const huntLabel = def && hunt ? `${def.title} · ${hunt.progress}/${def.count}` : '';
    this.setTxt(this.huntStatus, huntLabel);

    // Trigger top-center Zone Arrival Banner when entering a new area, then fade out cleanly!
    if (this.activeModal !== 'menu' && zone.id !== this.lastZoneId) {
      this.lastZoneId = zone.id;
      this.zoneBannerRegion.textContent = zone.levelRange ? `${zone.region} · ${zone.levelRange}` : zone.region;
      this.zoneBannerTitle.textContent = zone.name;
      this.zoneBannerSub.textContent = zone.subtitle;
      this.zoneBannerTimer = 3.2;
      this.zoneBanner.classList.add('visible');
    }
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer = Math.max(0, this.zoneBannerTimer - dt);
      if (this.zoneBannerTimer === 0) {
        this.zoneBanner.classList.remove('visible');
      }
    }
    this.zoneBanner.classList.toggle('below-boss', Boolean(activeBoss));

    this.setTxt(this.levelPill, `LV.${player.level}`);
    this.setTxt(this.classNameEl, player.className);
    this.setTxt(this.rankBadge, player.socialRank);
    this.hpFill.style.transform = `scaleX(${Math.max(0, Math.min(1, player.hp / player.maxHp))})`;
    this.setTxt(this.hpValue, `${player.hp}/${player.maxHp}`);
    this.mpFill.style.transform = `scaleX(${Math.max(0, Math.min(1, player.mp / player.maxMp))})`;
    this.setTxt(this.mpValue, `${player.mp}/${player.maxMp}`);
    const xpRatio = player.level >= player.maxLevel ? 1 : player.xp / Math.max(1, player.xpToNext);
    const xpPct = (xpRatio * 100).toFixed(1);
    const xpRem = Math.max(0, player.xpToNext - player.xp);
    this.xpFill.style.transform = `scaleX(${Math.max(0, Math.min(1, xpRatio))})`;
    this.setTxt(
      this.xpValue,
      player.level >= player.maxLevel
        ? 'MAX LEVEL (100 · 100%)'
        : `${player.xp.toLocaleString()}/${player.xpToNext.toLocaleString()} EXP (${xpPct}%) · ${xpRem.toLocaleString()} left`,
    );
    this.setTxt(this.goldValue, `🪙 ${player.gold}G`);
    // Only SP that can go into a skill right now (banked SP of locked tiers is not shown here).
    const freeSp = spendableSp(player);
    this.setTxt(
      this.apSpHint,
      player.ap > 0 || freeSp > 0
        ? `+${player.ap} AP · +${freeSp} SP [${formatKeyCode(this.settings.keybinds.character)}]`
        : `Stats & Skills [${formatKeyCode(this.settings.keybinds.character)}]`,
    );

    // Flashing yellow exclamation mark (!) in Settings button & Stats tile whenever AP or SP can be upgraded!
    const hasUpgrade = player.ap > 0 || freeSp > 0;
    this.settingsUpgradeBang.classList.toggle('hidden', !hasUpgrade);
    this.statsUpgradeBang.classList.toggle('hidden', !hasUpgrade);

    this.status.update(player);

    // Compact Active Quest Tracker (cached to avoid per-frame innerHTML thrash!)
    // Main-line quests first so the Path of Sigma never drops out of the two tracker rows.
    const activeQs = player.quests.filter((q) => q.status === 'active')
      .sort((a, b) => Number(Boolean(QUEST_BY_ID[b.questId]?.mainLine)) - Number(Boolean(QUEST_BY_ID[a.questId]?.mainLine)))
      .slice(0, 2);
    if (activeQs.length > 0) {
      this.questTracker.classList.remove('hidden');
      const nextQuestHtml = activeQs
        .map((q) => {
          const def = QUEST_BY_ID[q.questId];
          if (!def) return '';
          const st = getQuestStatus(player, q.questId);
          const cur = getQuestCount(player, def, q);
          return `<div>${st === 'ready' ? '★' : '•'} <strong>${questTitleHtml(def)}</strong>: ${st === 'ready' ? '<span class="quest-reward">Turn in!</span>' : `${cur}/${def.requiredCount}`}</div>`;
        })
        .join('');
      if (nextQuestHtml !== this.lastQuestTrackerHtml) {
        this.lastQuestTrackerHtml = nextQuestHtml;
        this.questTrackerBody.innerHTML = nextQuestHtml;
      }
    } else {
      this.questTracker.classList.add('hidden');
    }

    this.boss.update(activeBoss, this.latestMobsRef);

    if (doorway && this.activeModal === null) {
      this.npcPrompt.classList.remove('hidden');
      const isSign = doorway.startsWith('Read:');
      this.npcPrompt.textContent = `[${formatKeyCode(this.settings.keybinds.interact)}] ${player.journal.roomId || isSign ? '' : 'Enter '}${doorway}`;
      if (doorAnchor) {
        const pt = project(doorAnchor.x, doorAnchor.y, doorAnchor.z);
        const sx = Math.max(76, Math.min(window.innerWidth - 76, Math.round(pt.x)));
        const sy = Math.max(58, Math.min(window.innerHeight - 86, Math.round(pt.y)));
        this.npcPrompt.classList.add('world-anchored');
        this.npcPrompt.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
      } else {
        this.npcPrompt.classList.remove('world-anchored');
        this.npcPrompt.style.transform = '';
      }
    } else if (nearbyNpc && this.activeModal === null) {
      this.npcPrompt.classList.remove('hidden');
      this.npcPrompt.textContent = `[${formatKeyCode(this.settings.keybinds.interact)}] ${nearbyNpc.name}`;
      const pt = project(nearbyNpc.x, nearbyNpc.baseY + 2.35, nearbyNpc.z);
      const sx = Math.max(76, Math.min(window.innerWidth - 76, Math.round(pt.x)));
      const sy = Math.max(58, Math.min(window.innerHeight - 86, Math.round(pt.y)));
      this.npcPrompt.classList.add('world-anchored');
      this.npcPrompt.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
    } else {
      this.npcPrompt.classList.add('hidden');
    }

    this.skillDock.update(player);

    this.debug.update({
      player, zone, map: this.map, mobs: this.latestMobsRef, nearbyNpc, doorway, activeBoss, cameraMode,
      pixelScale: this.settings.currentPixelScale, frameCap: this.settings.frameCapShown,
    }, dt);
  }
}
