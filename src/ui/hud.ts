import { AdminPlayerRecord, AuthUser, PlayerSavePayload } from '../api/client';
import {
  HAIR_COLORS,
  renderCharacterPreviewDataUrl,
  SKIN_SWATCHES,
} from '../assets/classSprites';
import { itemIconHtml, itemIconUrl } from '../assets/itemIcons';
import { skillIconHtml } from '../assets/skillIcons';
import {
  ADMIN_ITEM_TABS,
  ADMIN_SLOT_FILTERS,
  AdminItemTab,
  AdminSlotFilter,
  adminItemMatches,
  adminTabCounts,
  itemStatLines,
  sortAdminItems,
} from './adminItems';
import { AudioSettings } from '../audio/audioEngine';
import {
  CLASS_SKILLS,
  CLASS_SKILLS_TIER2,
  CLASS_SKILLS_TIER3,
  getActiveClassSkills,
  ITEM_BY_ID,
  ITEMS,
  SECOND_JOB_LEVEL,
  THIRD_JOB_LEVEL,
} from '../data/items';
import { equippedSets, itemGearSet } from '../data/frontierGear';
import { QUEST_BY_ID, QUESTS, QUESTS_BY_NPC } from '../data/quests';
import {
  DEFAULT_KEYBINDS,
  formatKeyCode,
  KEYBIND_META,
  KeybindAction,
  KeybindMap,
} from '../input/keybinds';
import { getTileAt, getZoneInfoAt } from '../sim/map';
import { bossPhaseMarks, bossPhaseName, isBossShielded } from '../sim/bossPhases';
import { MAIN_LINE_LABEL } from '../sim/mainLine';
import { equipTargetSlot, RING_SLOTS } from '../sim/gearSlots';
import {
  DOUBLE_JUMP_LEVEL,
  SNAIL_MOUNT_LEVEL,
  isMountCombatLocked,
  getCdrPercent,
  getEffectiveSkillCooldown,
  getNpcQuestMarker,
  getQuestCount,
  getQuestRewards,
  getQuestStatus,
  getScaledSkillDamage,
  isItemEquipped,
  isSkillUnlocked,
  recalcPlayerDerivedStats,
  skillRank,
  spendableSp,
  respawnSecondsRemaining,
  starterEquipment,
} from '../sim/player';
import {
  BodyBuild,
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  EquipSlot,
  GameMap,
  HairStyle,
  InventoryEntry,
  InventoryTab,
  ItemDef,
  ItemStats,
  MobState,
  NpcDef,
  PlayerClass,
  PlayerState,
  StatAllocation,
  Vec3,
  WorldDrop,
  ZoneInfo,
} from '../sim/types';
import { CameraMode } from '../render/camera';
import { houseResidents, outsideDoor } from '../sim/interiors';
import {
  levelBudget, MAX_SKILL_LEVEL, MAX_TIER_SP, normalizeSkillTree, reallocateForLevel, skillRankReqLevel, TierSp,
} from '../sim/progression';
import { weatherDialogue } from '../sim/regionalDialogue';
import { clockLabel, type WorldTime } from '../sim/worldClock';
import { MinimapController } from './minimap';

function statLabels(stats: ItemStats): string[] {
  const parts: string[] = [];
  if (stats.atk) parts.push(`+${stats.atk} ATK`);
  if (stats.def) parts.push(`+${stats.def} DEF`);
  if (stats.maxHp) parts.push(`+${stats.maxHp} HP`);
  if (stats.maxMp) parts.push(`+${stats.maxMp} MP`);
  if (stats.critChance) parts.push(`+${Math.round(stats.critChance * 100)}% Crit`);
  if (stats.moveSpeed) parts.push(`+${stats.moveSpeed} Spd`);
  return parts;
}

function setDetails(item: ItemDef, player: Readonly<PlayerState>): string {
  const set = itemGearSet(item.id);
  if (!set) return '';
  const count = equippedSets(player.equipped).get(set) ?? 0;
  return `<div class="item-card-desc"><strong>${set.name} · ${count}/5 equipped</strong><br>
    ${count >= 2 ? '✓' : '◇'} 2 pieces · ${statLabels(set.twoPiece).join(' · ')}<br>
    ${count >= 4 ? '✓' : '◇'} 4 pieces · ${set.fourPiece}</div>`;
}

/** The red "Path of Sigma" label shown before every main-line quest title. */
const MAIN_LINE_HTML = `<span class="main-line-label" style="color:#ff3b30;font-weight:800">${MAIN_LINE_LABEL}</span>`;

function questTitleHtml(quest: Pick<typeof QUESTS[number], 'title' | 'mainLine'>): string {
  return quest.mainLine ? `${MAIN_LINE_HTML} · ${quest.title}` : quest.title;
}

function questRewardText(quest: typeof QUESTS[number], player: Readonly<PlayerState>): string {
  const items = getQuestRewards(quest, player.className).map(({ itemId, qty }) =>
    itemIconHtml(ITEM_BY_ID[itemId], 16) + ' ' + (qty > 1 ? qty + ' × ' : '') + ITEM_BY_ID[itemId].name);
  return [quest.rewardXp + ' XP', quest.rewardGold + 'G', ...items].join(' · ');
}
import { FieldGuide, GuideActions } from './fieldGuide';
import { HUNTS } from '../sim/fieldJournal';
import { FRAME_CAPS, FrameCap, normalizeFrameCap } from '../render/framePacing';
import { BRIGHTNESS_MAX, BRIGHTNESS_MIN, clampBrightness, loadDisplaySettings } from '../displaySettings';

export interface HudCallbacks {
  guide: GuideActions;
  onLeaveGame: () => void;
  onStartGame: (cls: PlayerClass, appearance: CharacterAppearance) => void;
  onContinueGame: () => void;
  onSelectPreviewClass: (cls: PlayerClass, appearance?: CharacterAppearance) => void;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onManualSave: () => Promise<void>;
  onFetchAdminPlayers: () => Promise<AdminPlayerRecord[]>;
  onAdminUpdatePlayer: (
    userId: number,
    patch: {
      className?: PlayerClass;
      level?: number;
      gold?: number;
      ap?: number;
      tierSp?: TierSp;
      inventory?: InventoryEntry[];
    },
  ) => Promise<AdminPlayerRecord>;
  onAdminDeletePlayer: (userId: number) => Promise<void>;
  onAdminFastTravel: (pointId: string) => void;
  onToggleMount: () => void;
  onEquipItem: (itemId: string) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onUseItem: (itemId: string) => void;
  onBuyItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onAllocateStat: (stat: keyof StatAllocation, count?: number) => void;
  onUpgradeSkill: (tier: 1 | 2 | 3, slot: 0 | 1 | 2 | 3, count?: number) => void;
  onSetJobTier: (tier: 1 | 2 | 3) => void;
  onRespawn: () => boolean;
  onAcceptQuest: (questId: string) => void;
  onCompleteQuest: (questId: string) => void;
  onFastTravelTown: () => void;
  onInteractClick: () => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onUpdateGraphics: (patch: {
    pixelScale?: number;
    shadows?: boolean;
    screenShake?: boolean;
    resolution?: { width: number | null; height: number | null };
    frameCap?: FrameCap;
    brightness?: number;
  }) => void;
  onUpdateKeybinds: (next: KeybindMap) => void;
  onUiClick: () => void;
}

interface PlateRefs {
  root: HTMLElement;
  label: HTMLElement;
  fill: HTMLElement;
}

type QuestTab = 'ongoing' | 'available' | 'completed';

export class HudController {
  private readonly callbacks: HudCallbacks;
  private readonly map: GameMap;
  private roomMinimap:MinimapController | null=null;
  private lastRoomId='';
  private readonly minimap: MinimapController;
  private selectedClass: PlayerClass = 'Warrior';
  private draftAppearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private menuStep: 'auth' | 'ready' | 'class' | 'design' = 'auth';
  private hasLocalSave = false;
  private activeModal: 'menu' | 'inventory' | 'character' | 'quests' | 'settings' | 'npc' | 'admin' | 'journal' | 'dead' | null = 'menu';
  private mapCycleState: 'small' | 'big' | 'journal' = 'small';
  private activeJobTab: 1 | 2 | 3 | 4 = 1;
  private lastDebugPlainText = '';
  private latestMobsRef: readonly Readonly<MobState>[] = [];
  private readonly fieldGuide: FieldGuide;
  private readonly guideBackdrop: HTMLElement;
  private readonly huntStatus: HTMLElement;
  private readonly pinStatus: HTMLElement;
  private settingsTab: 'menu' | 'keybinds' | 'audio' | 'video' = 'menu';
  private returnToMenuFromSettings = false;
  private returnToMenuFromAdmin = false;
  private activeQuestTab: QuestTab = 'ongoing';
  private readonly collapsedQuestRegions = new Set<string>();
  private activeInvTab: 'all' | InventoryTab = 'all';
  private npcShopTab: 'buy' | 'sell' = 'buy';
  private activeNpc: NpcDef | null = null;
  private damageWindow: Array<{ time: number; dmg: number }> = [];
  private bossFlashTimer = 0;
  private bossPhaseBannerTimer = 0;
  private lastBossKind: MobState['kind'] | null = null;
  private lastBossPhase = -1;
  private lastBossEnraged = false;
  private authUser: AuthUser | null = null;
  private keybinds: KeybindMap;
  private listeningKeybindAction: KeybindAction | null = null;
  private lastZoneId = '';
  private zoneBannerTimer = 0;
  private getPlayerFn: (() => Readonly<PlayerState>) | null = null;
  private adminPlayers: AdminPlayerRecord[] = [];
  private adminSelectedUserId: number | null = null;
  private adminDraftInv: InventoryEntry[] = [];
  private adminDraftLevel = 1;
  private adminDraftGold = 60;
  private adminDraftAp = 3;
  /** Unspent SP per job tier (1st, 2nd, 3rd, reserved 4th) for the selected player. */
  private adminDraftTierSp: TierSp = [0, 0, 0, 0];
  private adminDraftClass: PlayerClass = 'Warrior';
  private adminPickTab: AdminItemTab = 'all';
  private adminPickSlot: AdminSlotFilter = 'any';
  private adminPickQuery = '';
  private adminInvTab: AdminItemTab = 'all';
  private debugVisible = false;
  private fpsSmoothed = 60;
  private currentPixelScale = 2.0;
  private shadowsEnabled = true;
  private screenShakeEnabled = true;

  private readonly mobHudLayer: HTMLElement;
  private readonly damageLayer: HTMLElement;
  private readonly toastStack: HTMLElement;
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
  private readonly buffRow: HTMLElement;
  private readonly comboPill: HTMLElement;
  private readonly questTracker: HTMLElement;
  private readonly questTrackerBody: HTMLElement;
  private readonly zoneBanner: HTMLElement;
  private readonly zoneBannerRegion: HTMLElement;
  private readonly zoneBannerTitle: HTMLElement;
  private readonly zoneBannerSub: HTMLElement;
  private readonly bossWrap: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly bossHpText: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bossPhaseLabel: HTMLElement;
  private readonly bossTicks: HTMLElement[];
  private readonly bossPhaseBanner: HTMLElement;
  private readonly npcPrompt: HTMLElement;
  private readonly guardBubble: HTMLElement;
  private readonly playerPinArrow: HTMLElement;
  private readonly playerPinChevron: SVGElement;
  private readonly playerPinDist: HTMLElement;
  private readonly debugPanel: HTMLElement;
  private readonly debugBody: HTMLElement;
  private readonly skillDock: HTMLElement;
  private readonly debuffDock: HTMLElement;
  private readonly minimapLabel: HTMLElement;
  private readonly minimapLevel: HTMLElement;
  private readonly minimapClock: HTMLElement;
  private readonly minimapDps: HTMLElement;
  private readonly pickupFeed: HTMLElement;
  private readonly bossCataclysmBanner: HTMLElement;
  private readonly townFastTravelBtn: HTMLButtonElement;
  private currentWorldTime:WorldTime|undefined;

  private readonly menuBackdrop: HTMLElement;
  private readonly menuStepAuth: HTMLElement;
  private readonly menuStepReady: HTMLElement;
  private readonly menuStepClass: HTMLElement;
  private readonly menuStepDesign: HTMLElement;
  private readonly menuReadySummary: HTMLElement;
  private readonly designerBody: HTMLElement;
  private readonly continueBtn: HTMLButtonElement;
  private readonly settingsUpgradeBang: HTMLElement;
  private readonly statsUpgradeBang: HTMLElement;
  private readonly settingsAdminTravelWrap: HTMLElement;
  private readonly settingsAdminTravelSelect: HTMLSelectElement;
  private readonly invBackdrop: HTMLElement;
  private readonly invBody: HTMLElement;
  private readonly invTooltip: HTMLElement;
  private readonly charBackdrop: HTMLElement;
  private readonly charBody: HTMLElement;
  private readonly questBackdrop: HTMLElement;
  private readonly questBody: HTMLElement;
  private readonly settingsBackdrop: HTMLElement;
  private readonly settingsMenuPane: HTMLElement;
  private readonly settingsKeybindsPane: HTMLElement;
  private readonly settingsAudioPane: HTMLElement;
  private readonly settingsVideoPane: HTMLElement;
  private readonly settingsApplyBar: HTMLElement;
  private readonly settingsApplyStatus: HTMLElement;
  private readonly settingsAdminBtn: HTMLButtonElement;
  private readonly npcBackdrop: HTMLElement;
  private readonly npcTitle: HTMLElement;
  private readonly npcBody: HTMLElement;
  private readonly adminBackdrop: HTMLElement;
  private readonly adminBody: HTMLElement;
  private readonly deathBackdrop: HTMLElement;
  private readonly deathCauseEl: HTMLElement;
  private readonly deathRespawnBtn: HTMLButtonElement;
  private readonly menuAuthBox: HTMLElement;
  private readonly menuAuthStatus: HTMLElement;

  private readonly mobPlates = new Map<string, PlateRefs>();
  private readonly npcPlates = new Map<string, { root: HTMLElement; badge: HTMLElement }>();
  private lastSkillSig = '';
  private skillSlots: HTMLElement[] = [];
  private skillTimers: HTMLElement[] = [];
  private lastBuffHtml = '';
  private lastDebuffSig = '';
  private lastQuestTrackerHtml = '';
  private debugRefreshAccum = 0;
  private readonly textCache = new Map<HTMLElement, string>();
  private draftAudio: AudioSettings;
  private draftResolution = 'auto';
  private draftDisplayMode: 'windowed' | 'fullscreen' = 'windowed';
  private draftPixelScale = 2;
  private draftShadows = true;
  private draftShake = true;
  private draftFrameCap: FrameCap = loadDisplaySettings().frameCap;
  private draftBrightness = loadDisplaySettings().brightness;
  private frameCapShown: FrameCap = loadDisplaySettings().frameCap;
  private pinArrowActive = false;
  private pinTextTimer = 0;
  private pinArrowPos = '';
  private pinArrowDeg = NaN;
  private settingsDirty = false;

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
    this.keybinds = { ...initialKeybinds };
    this.callbacks = callbacks;
    this.hasLocalSave = hasSave;
    this.draftAudio = { ...audioSettings };

    const sortedTravel = [...this.map.fastTravelPoints].sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));
    const travelOptionsHtml = sortedTravel
      .map((pt) => `<option value="${pt.id}">${pt.name} · ${pt.region}</option>`)
      .join('');

    container.innerHTML = `
      <div class="mob-hud-layer" data-role="mob-hud-layer"></div>
      <div class="damage-layer" data-role="damage-layer"></div>
      <div class="boss-cataclysm-overlay hidden" data-role="boss-cataclysm-banner"></div>
      <div class="boss-phase-banner hidden" data-role="boss-phase-banner" aria-live="assertive"></div>
      <div class="pickup-feed" data-role="pickup-feed" aria-live="polite"></div>
      <div class="guard-speech-bubble hidden" data-role="guard-bubble"></div>
      <div class="player-pin-arrow hidden" data-role="player-pin-arrow" aria-hidden="true">
        <span class="player-pin-dist" data-role="player-pin-dist">Navigating...</span>
        <svg class="player-pin-chevron" data-role="player-pin-chevron" viewBox="0 0 14 14" width="70" height="70" shape-rendering="crispEdges">
          <path d="M1 5h6V1l6 6-6 6V9H1z" fill="#56f0ff" stroke="#090c14" stroke-width="1.2" stroke-linejoin="miter"/>
          <path d="M2 6h6V3.4L11 7l-3 3.6V8H2z" fill="#b6faff"/>
        </svg>
      </div>

      <!-- TOP-CENTER AUTO-FADING ZONE ARRIVAL BANNER -->
      <div class="pixel-panel zone-banner" data-role="zone-banner" aria-live="polite">
        <div class="zone-banner-region" data-role="zone-banner-region">Region 1 · Verdant Highlands</div>
        <div class="zone-banner-title" data-role="zone-banner-title">Training Meadow</div>
        <div class="zone-banner-sub" data-role="zone-banner-sub">Zone 01 · Starter Grounds</div>
      </div>

      <!-- TOP-CENTER BOSS BAR & COMBO STREAK -->
      <div class="pixel-panel boss-bar-wrap hidden" data-role="boss-wrap">
        <div class="boss-bar-header">
          <span data-role="boss-name">🔥 IGNIS REX · INFERNO OVERLORD</span>
          <span data-role="boss-hp-text">420 / 420</span>
        </div>
        <div class="boss-bar-track"><div class="boss-bar-fill" data-role="boss-fill"></div><i class="boss-tick" data-role="boss-tick"></i><i class="boss-tick" data-role="boss-tick"></i><i class="boss-tick" data-role="boss-tick"></i></div>
        <div class="boss-phase-label" data-role="boss-phase">Opening</div>
      </div>
      <div class="pixel-panel combo-pill hidden" data-role="combo-pill">2x COMBO (+10% XP)</div>

      <!-- SINGLE CLEAN TOP-RIGHT SETTINGS / MENU BUTTON (with flashing yellow ! when AP/SP available) -->
      <div class="hud-top-right-wrap hud-interactive">
        <button type="button" class="pixel-btn" data-btn="journal">📖 Field journal</button>
        <button type="button" class="pixel-btn settings-hub-btn" data-btn="settings">
          ⚙ Settings
          <span class="upgrade-alert-bang hidden" data-role="settings-upgrade-bang" title="Unspent AP or SP available!">!</span>
        </button>
      </div>

      <div class="hud-left-stack">
        <div class="pixel-panel quest-tracker" data-role="quest-tracker">
          <div class="quest-tracker-title">📜 Ongoing Quests</div>
          <div data-role="quest-tracker-body"></div>
        </div>

        <div class="pixel-panel hud-debug hud-interactive hidden" data-role="debug-panel">
          <div class="debug-header-row">
            <span>◆ DEBUG [F3] · TELEMETRY</span>
            <button type="button" class="pixel-btn" data-btn="copy-debug" style="padding:2px 7px;font-size:9px;">📋 Copy</button>
          </div>
          <div data-role="debug-body"></div>
        </div>
      </div>

      <div class="toast-stack" data-role="toast-stack" role="status" aria-live="polite"></div>

      <!-- BOTTOM-LEFT LOCAL DIAGONAL DIAMOND MINI-MAP + TOP-RIGHT DPS METER -->
      <div class="minimap-wrap hud-interactive" data-role="minimap-wrap">
        <canvas class="minimap-canvas" data-role="minimap-canvas"></canvas>
        <div class="pixel-panel minimap-dps" data-role="minimap-dps" title="Live 5-second Player DPS">DPS 0/s</div>
        <time class="pixel-panel minimap-clock" data-role="minimap-clock">☀ 09:00</time>
        <div class="pixel-panel minimap-footer">
          <div class="minimap-identity"><span data-role="minimap-label">Training Meadow</span><small data-role="minimap-level">Lv.1–3</small></div>
          <button type="button" class="pixel-btn" style="padding:1px 5px;font-size:8px;" data-btn="toggle-minimap">[M]</button>
        </div>
        <div class="field-status" data-role="pin-status"></div>
        <div class="field-status" data-role="hunt-status"></div>
      </div>

      <!-- DOOR / NPC INTERACT PROMPT (Anchored at door/NPC in world space!) -->
      <button type="button" class="pixel-panel npc-prompt hud-interactive hidden" data-role="npc-prompt">Press [E] to talk</button>

      <div class="hud-combat-stack">
        <div class="buff-row" data-role="buff-row"></div>
        <div class="hud-debuff-dock hud-interactive" data-role="debuff-dock"></div>
        <div class="hud-skill-dock" data-role="skill-dock"></div>
        <!-- FLAT BOTTOM HERO STATUS BAR (Profile Pic | Class & Level | HP + MP | Longer EXP Bar Underneath!) -->
      <div class="pixel-panel hud-bottom-hero">
        <img class="hud-portrait" data-role="hero-portrait" src="${portraits.Warrior}" alt="Hero portrait" />
        <div class="hud-hero-id">
          <span class="hud-class-name" data-role="class-name">Warrior</span>
          <span class="hud-level-pill" data-role="level-pill">LV.1</span>
          <span class="hud-rank-badge" data-role="rank">Unranked</span>
        </div>
        <div class="hud-bars-stack">
          <div class="hud-hp-mp-row">
            <div class="hud-flat-bar">
              <span class="hud-bar-label">HP</span>
              <div class="hud-bar-track hp">
                <div class="hud-bar-fill" data-role="hp-fill"></div>
                <span class="hud-bar-inner-val" data-role="hp-value">20/20</span>
              </div>
            </div>
            <div class="hud-flat-bar">
              <span class="hud-bar-label">MP</span>
              <div class="hud-bar-track mp">
                <div class="hud-bar-fill" data-role="mp-fill"></div>
                <span class="hud-bar-inner-val" data-role="mp-value">40/40</span>
              </div>
            </div>
          </div>
          <div class="hud-exp-wide-row">
            <span class="hud-bar-label">EXP</span>
            <div class="hud-bar-track xp wide">
              <div class="hud-bar-fill" data-role="xp-fill"></div>
              <span class="hud-bar-inner-val" data-role="xp-value">0/25 EXP (25 remaining)</span>
            </div>
          </div>
        </div>
        <div class="hud-hero-meta">
          <span data-role="gold-value">🪙 60G</span>
          <button type="button" class="hud-ap-link hud-interactive" aria-label="Open Stats and Skills" data-btn="hero-skills" data-role="ap-sp-hint">+3 AP · +1 SP [K]</button>
        </div>
      </div>
      </div>

      <!-- MAIN MENU MODAL (Multi-step: Login/Register FIRST -> Ready or Class Select -> Character Design Studio) -->
      <div class="modal-backdrop hud-interactive" data-modal="menu" role="dialog" aria-modal="true" aria-label="Main Menu">
        <div class="pixel-panel main-menu-card">
          <div class="menu-title">SigmaStory</div>
          <div class="menu-subtitle">The Frontier · Brineglass Reach &amp; Dusk Orrery</div>
          <div class="auth-panel" data-role="menu-auth-box"></div>
          <div class="auth-status" data-role="menu-auth-status"></div>

          <!-- STEP 1: AUTH / GUEST ENTRY -->
          <div data-menu-step="auth" class="menu-step-box">
            <div style="font-size:11px;color:var(--hud-muted);text-align:center;">
              Sign in to continue your saved adventure, or <strong style="color:var(--gold);">Register</strong> a new account to choose your Class &amp; design your Hero!
            </div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn" data-btn="guest-create">Play as Guest</button>
              <button type="button" class="pixel-btn" data-btn="guest-resume" ${hasSave ? '' : 'hidden'}>Continue local hero</button>
              <button type="button" class="pixel-btn" data-btn="open-settings-from-menu">⚙ Settings</button>
            </div>
          </div>

          <!-- STEP 1B: SIGNED-IN ACCOUNT HUB -->
          <div data-menu-step="ready" class="menu-step-box hidden">
            <div class="menu-ready-summary" data-role="menu-ready-summary"></div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn primary" data-btn="continue-game" style="padding:10px 22px;font-size:13px;${hasSave ? '' : 'display:none;'}">⏯ Continue Save</button>
              <button type="button" class="pixel-btn primary" data-btn="goto-class-select" style="padding:10px 22px;font-size:13px;">✨ Create New Character</button>
              <button type="button" class="pixel-btn" data-btn="open-settings-from-menu-ready">⚙ Settings</button>
            </div>
          </div>

          <!-- STEP 2: CLASS SELECTION -->
          <div data-menu-step="class" class="menu-step-box hidden">
            <div class="menu-step-header">Step 1 / 2 · Choose Your Class</div>
            <div class="class-grid">
              <button type="button" class="class-card selected" data-pick-class="Warrior" aria-pressed="true">
                <img class="class-portrait-lg" data-menu-portrait="Warrior" src="${portraits.Warrior}" alt="Warrior class portrait" />
                <div class="class-card-name">Warrior</div>
                <div class="class-card-role">STR Melee Vanguard · High Armor</div>
                <div class="class-card-skills">Sword Slash · Flaming Slash<br>Vanguard Charge · Titan War Cry</div>
              </button>
              <button type="button" class="class-card" data-pick-class="Mage" aria-pressed="false">
                <img class="class-portrait-lg" data-menu-portrait="Mage" src="${portraits.Mage}" alt="Mage class portrait" />
                <div class="class-card-name">Mage</div>
                <div class="class-card-role">INT Arcane Caster · AoE Burst</div>
                <div class="class-card-skills">Arcane Bolt · Fireball Nova<br>Frost Blink · Chain Lightning</div>
              </button>
              <button type="button" class="class-card" data-pick-class="Archer" aria-pressed="false">
                <img class="class-portrait-lg" data-menu-portrait="Archer" src="${portraits.Archer}" alt="Archer class portrait" />
                <div class="class-card-name">Archer</div>
                <div class="class-card-role">DEX Marksman · High Crit & Speed</div>
                <div class="class-card-skills">Quick Shot · Blazing Volley<br>Vault Shot · Rain of Arrows</div>
              </button>
            </div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn" data-btn="back-from-class">← Back</button>
              <button type="button" class="pixel-btn primary" data-btn="goto-design" style="padding:10px 24px;font-size:13px;">Customize Character →</button>
            </div>
          </div>

          <!-- STEP 3: CHARACTER DESIGN STUDIO -->
          <div data-menu-step="design" class="menu-step-box hidden">
            <div class="menu-step-header">Step 2 / 2 · Design Your Hero (Starts in Torn Rags)</div>
            <div data-role="designer-body"></div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn" data-btn="back-to-class">← Back to Classes</button>
              <button type="button" class="pixel-btn primary" data-btn="start-game" style="padding:10px 26px;font-size:13px;">▶ Enter World</button>
            </div>
          </div>
        </div>
      </div>

      <!-- SPLIT PAPERDOLL (LEFT) + 1x1 SQUARE INVENTORY GRID (RIGHT) MODAL -->
      <div class="modal-backdrop inv-modal-backdrop hud-interactive hidden" data-modal="inventory" role="dialog" aria-modal="true" aria-label="Inventory and Equipment">
        <div class="inv-split-shell" data-role="inv-body"></div>
        <div class="pixel-panel inv-hover-tooltip hidden" data-role="inv-tooltip" role="tooltip"></div>
      </div>

      <!-- CHARACTER STATS (AP) & ARCH SIGMA SKILLS (SP) MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="character" role="dialog" aria-modal="true" aria-label="Stats and Arch Sigma Skills">
        <div class="pixel-panel dialog-card skills-dialog">
          <div class="dialog-header">
            <span class="dialog-title">⭐ Stats (AP) &amp; Arch Sigma Skills (SP)</span>
            <button type="button" class="pixel-btn" data-btn="close-modal">Close [K]</button>
          </div>
          <div data-role="char-body"></div>
        </div>
      </div>

      <!-- QUEST LOG MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="quests" role="dialog" aria-modal="true" aria-label="Quest Log">
        <div class="pixel-panel dialog-card">
          <div class="dialog-header">
            <span class="dialog-title">📜 Quest Log</span>
            <button type="button" class="pixel-btn" data-btn="close-modal">Close [V]</button>
          </div>
          <div data-role="quest-body"></div>
        </div>
      </div>

      <!-- UNIFIED SETTINGS / GAME MENU / KEYBINDS MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="settings" role="dialog" aria-modal="true" aria-label="Game Menu and Settings">
        <div class="pixel-panel dialog-card" style="max-width:560px;">
          <div class="dialog-header">
            <span class="dialog-title">⚙ Menu &amp; Settings</span>
            <button type="button" class="pixel-btn" data-btn="close-settings">Done [ESC]</button>
          </div>
          <div class="tab-bar">
            <button type="button" class="tab-btn active" data-settings-tab="menu">🧭 Menu</button>
            <button type="button" class="tab-btn" data-settings-tab="keybinds">⌨ Keybinds</button>
            <button type="button" class="tab-btn" data-settings-tab="audio">🔊 Audio</button>
            <button type="button" class="tab-btn" data-settings-tab="video">🖥 Video</button>
          </div>

          <div data-role="settings-pane-menu" class="menu-hub-grid">
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="inventory">🎒 Bag & Equipment</button>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="character">
              ⭐ Stats (AP) & Skills (SP)
              <span class="upgrade-alert-bang hidden" data-role="stats-upgrade-bang" title="Unspent AP or SP available!">!</span>
            </button>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="quests">📜 Quest Log</button>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="town">🏘 Fast-Travel Havenbrook</button>
            <button type="button" class="pixel-btn primary hub-tile-btn hidden" data-btn="open-admin-settings">👑 Admin Database (SQLite)</button>
            <button type="button" class="pixel-btn primary hub-tile-btn" data-btn="save-now">💾 Save Progress to DB</button>
            <div class="admin-travel-bar hidden" data-role="settings-admin-travel-wrap" style="grid-column:1 / -1;">
              <span style="font-size:10px;font-weight:900;color:var(--gold);white-space:nowrap;">👑 Admin Fast Travel</span>
              <select class="pixel-input" data-role="settings-admin-travel-select" style="flex:1;min-width:170px;">${travelOptionsHtml}</select>
              <button type="button" class="pixel-btn primary" data-btn="settings-admin-travel-go">⚡ Warp</button>
            </div>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="return-main-menu" style="grid-column:1 / -1;">🏠 Return to Main Menu</button>
          </div>

          <div data-role="settings-pane-keybinds" class="hidden"></div>

          <div data-role="settings-pane-audio" class="hidden" style="display:flex;flex-direction:column;gap:10px;">
            <label class="settings-row">
              <span>Master Volume</span>
              <input type="range" min="0" max="100" value="${Math.round(audioSettings.master * 100)}" data-setting="master" />
            </label>
            <label class="settings-row">
              <span>BGM Music Volume</span>
              <input type="range" min="0" max="100" value="${Math.round(audioSettings.bgm * 100)}" data-setting="bgm" />
            </label>
            <label class="settings-row">
              <span>Hit & Combat SFX</span>
              <input type="range" min="0" max="100" value="${Math.round(audioSettings.sfx * 100)}" data-setting="sfx" />
            </label>
          </div>

          <div data-role="settings-pane-video" class="hidden" style="display:flex;flex-direction:column;gap:10px;">
            <div class="settings-row">
              <span>Display Mode</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="pixel-btn primary" data-setting-display="windowed">Windowed</button>
                <button type="button" class="pixel-btn" data-setting-display="fullscreen">Full Screen</button>
              </div>
            </div>
            <label class="settings-row">
              <span>Render Resolution</span>
              <select data-setting="resolution" class="pixel-input">
                <option value="auto" selected>Auto (Fit Window)</option>
                <option value="1920x1080">1920 × 1080 (Full HD)</option>
                <option value="1600x900">1600 × 900 (HD+)</option>
                <option value="1280x720">1280 × 720 (HD)</option>
                <option value="1024x576">1024 × 576 (Compact)</option>
                <option value="960x540">960 × 540 (Retro)</option>
                <option value="800x600">800 × 600 (Classic)</option>
              </select>
            </label>
            <label class="settings-row">
              <span>Pixel Filter Scale</span>
              <select data-setting="pixelScale" class="pixel-input">
                <option value="1">1x Sharp (Native)</option>
                <option value="2" selected>2x Crisp Pixel (Recommended)</option>
                <option value="2.5">2.5x Retro Pixel</option>
                <option value="3">3x Chunky Retro</option>
              </select>
            </label>
            <label class="settings-row">
              <span>Frame Rate</span>
              <select data-setting="frameCap" class="pixel-input">
                ${FRAME_CAPS.map(c => `<option value="${c}"${c === loadDisplaySettings().frameCap ? ' selected' : ''}>${c === 0 ? 'Unlimited' : `${c} FPS`}</option>`).join('')}
              </select>
            </label>
            <div class="settings-hint">Unlimited runs at your display's refresh rate.</div>
            <label class="settings-row">
              <span>Brightness <strong data-role="brightness-value">${loadDisplaySettings().brightness}%</strong></span>
              <input type="range" min="${BRIGHTNESS_MIN}" max="${BRIGHTNESS_MAX}" step="5" value="${loadDisplaySettings().brightness}" data-setting="brightness" />
            </label>
            <div class="settings-row">
              <span>Dynamic Soft Shadows</span>
              <button type="button" class="pixel-btn" data-setting-toggle="shadows">ON</button>
            </div>
            <div class="settings-row">
              <span>Combat Screen Shake</span>
              <button type="button" class="pixel-btn" data-setting-toggle="shake">ON</button>
            </div>
          </div>

          <div class="settings-apply-bar hidden" data-role="settings-apply-bar">
            <span class="settings-apply-status" data-role="settings-apply-status">Adjust settings, then click Apply.</span>
            <button type="button" class="pixel-btn primary" data-btn="apply-settings">✓ Apply</button>
          </div>
        </div>
      </div>

      <!-- ADMIN DATABASE CONSOLE MODAL (admin role only) -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="journal" role="dialog" aria-modal="true" aria-label="Field journal">
        <div class="pixel-panel dialog-card field-guide">
          <div class="dialog-header"><span class="dialog-title">Field journal</span><button type="button" class="pixel-btn" data-btn="close-modal">Close</button></div>
          <div data-role="field-guide"></div>
        </div>
      </div>
      <div class="modal-backdrop hud-interactive hidden" data-modal="admin" role="dialog" aria-modal="true" aria-label="Admin Database Console">
        <div class="pixel-panel dialog-card admin-dialog">
          <div class="dialog-header">
            <span class="dialog-title">👑 Admin Database Console (SQLite)</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="pixel-btn" data-btn="refresh-admin">↻ Refresh DB</button>
              <button type="button" class="pixel-btn" data-btn="close-admin">Close [F9]</button>
            </div>
          </div>
          <div data-role="admin-body"></div>
        </div>
      </div>

      <!-- NPC DIALOGUE, QUESTS & SHOP MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="npc" role="dialog" aria-modal="true" aria-label="Town NPC Dialogue">
        <div class="pixel-panel dialog-card">
          <div class="dialog-header">
            <span class="dialog-title" data-role="npc-title">Town NPC</span>
            <button type="button" class="pixel-btn" data-btn="close-modal">Leave [ESC]</button>
          </div>
          <div data-role="npc-body"></div>
        </div>
      </div>

      <!-- MINECRAFT-STYLE DEATH SCREEN (Faded Background + Pirate Skull + Respawn / Main Menu) -->
      <div class="modal-backdrop death-backdrop hud-interactive hidden" data-modal="dead" role="dialog" aria-modal="true" aria-label="You Died">
        <div class="pixel-panel death-card">
          <div class="death-skull-wrap" aria-hidden="true">
            <svg class="pirate-skull-svg" viewBox="0 0 64 64" width="84" height="84">
              <!-- Crossbones -->
              <path d="M10 14 L54 50 M54 14 L10 50" stroke="#11131a" stroke-width="9" stroke-linecap="square"/>
              <path d="M10 14 L54 50 M54 14 L10 50" stroke="#e9eef7" stroke-width="5" stroke-linecap="square"/>
              <circle cx="9" cy="13" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <circle cx="55" cy="13" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <circle cx="9" cy="51" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <circle cx="55" cy="51" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <!-- Pirate Skull Cranium -->
              <rect x="17" y="10" width="30" height="26" rx="6" fill="#f4f7ff" stroke="#11131a" stroke-width="3"/>
              <!-- Red Pirate Bandana -->
              <path d="M16 17 L48 17 L46 10 L18 10 Z" fill="#d92b3a" stroke="#11131a" stroke-width="2.5"/>
              <rect x="46" y="13" width="6" height="4" fill="#d92b3a" stroke="#11131a" stroke-width="1.5"/>
              <!-- Jaw & Teeth -->
              <rect x="22" y="34" width="20" height="10" rx="2" fill="#f4f7ff" stroke="#11131a" stroke-width="3"/>
              <rect x="27" y="37" width="2" height="6" fill="#11131a"/>
              <rect x="31" y="37" width="2" height="6" fill="#11131a"/>
              <rect x="35" y="37" width="2" height="6" fill="#11131a"/>
              <!-- Eye Patch & Glowing Socket -->
              <rect x="22" y="21" width="7" height="7" fill="#11131a"/>
              <line x1="17" y1="18" x2="36" y2="25" stroke="#11131a" stroke-width="2.5"/>
              <rect x="35" y="21" width="7" height="7" fill="#11131a"/>
              <rect x="37" y="23" width="3" height="3" fill="#ff4d5a"/>
              <!-- Nose cavity -->
              <rect x="30" y="29" width="4" height="4" fill="#11131a"/>
            </svg>
          </div>
          <div class="death-title">YOU DIED!</div>
          <div class="death-cause" data-role="death-cause">Slain in battle</div>
          <div class="death-actions">
            <button type="button" class="pixel-btn primary death-btn" data-btn="death-respawn">↺ Respawn</button>
            <button type="button" class="pixel-btn death-btn" data-btn="death-menu">🏠 Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.mobHudLayer = container.querySelector('[data-role="mob-hud-layer"]')!;
    this.damageLayer = container.querySelector('[data-role="damage-layer"]')!;
    this.toastStack = container.querySelector('[data-role="toast-stack"]')!;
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
    this.buffRow = container.querySelector('[data-role="buff-row"]')!;
    this.comboPill = container.querySelector('[data-role="combo-pill"]')!;
    this.questTracker = container.querySelector('[data-role="quest-tracker"]')!;
    this.questTrackerBody = container.querySelector('[data-role="quest-tracker-body"]')!;
    this.zoneBanner = container.querySelector('[data-role="zone-banner"]')!;
    this.zoneBannerRegion = container.querySelector('[data-role="zone-banner-region"]')!;
    this.zoneBannerTitle = container.querySelector('[data-role="zone-banner-title"]')!;
    this.zoneBannerSub = container.querySelector('[data-role="zone-banner-sub"]')!;
    this.bossWrap = container.querySelector('[data-role="boss-wrap"]')!;
    this.bossName = container.querySelector('[data-role="boss-name"]')!;
    this.bossHpText = container.querySelector('[data-role="boss-hp-text"]')!;
    this.bossFill = container.querySelector('[data-role="boss-fill"]')!;
    this.bossPhaseLabel = container.querySelector('[data-role="boss-phase"]')!;
    this.bossTicks = Array.from(container.querySelectorAll<HTMLElement>('[data-role="boss-tick"]'));
    this.bossPhaseBanner = container.querySelector('[data-role="boss-phase-banner"]')!;
    this.npcPrompt = container.querySelector('[data-role="npc-prompt"]')!;
    this.guardBubble = container.querySelector('[data-role="guard-bubble"]')!;
    this.playerPinArrow = container.querySelector('[data-role="player-pin-arrow"]')!;
    this.playerPinChevron = container.querySelector<SVGElement>('[data-role="player-pin-chevron"]')!;
    this.playerPinDist = container.querySelector('[data-role="player-pin-dist"]')!;
    this.debugPanel = container.querySelector('[data-role="debug-panel"]')!;
    this.debugBody = container.querySelector('[data-role="debug-body"]')!;
    this.skillDock = container.querySelector('[data-role="skill-dock"]')!;
    this.debuffDock = container.querySelector('[data-role="debuff-dock"]')!;
    this.minimapLabel = container.querySelector('[data-role="minimap-label"]')!;
    this.minimapLevel = container.querySelector('[data-role="minimap-level"]')!;
    this.minimapClock = container.querySelector('[data-role="minimap-clock"]')!;
    this.minimapDps = container.querySelector('[data-role="minimap-dps"]')!;
    this.pickupFeed = container.querySelector('[data-role="pickup-feed"]')!;
    this.bossCataclysmBanner = container.querySelector('[data-role="boss-cataclysm-banner"]')!;
    this.townFastTravelBtn = container.querySelector('[data-btn="town"]') as HTMLButtonElement;

    this.menuBackdrop = container.querySelector('[data-modal="menu"]')!;
    this.menuStepAuth = container.querySelector('[data-menu-step="auth"]')!;
    this.menuStepReady = container.querySelector('[data-menu-step="ready"]')!;
    this.menuStepClass = container.querySelector('[data-menu-step="class"]')!;
    this.menuStepDesign = container.querySelector('[data-menu-step="design"]')!;
    this.menuReadySummary = container.querySelector('[data-role="menu-ready-summary"]')!;
    this.designerBody = container.querySelector('[data-role="designer-body"]')!;
    this.continueBtn = container.querySelector('[data-btn="continue-game"]') as HTMLButtonElement;
    this.settingsUpgradeBang = container.querySelector('[data-role="settings-upgrade-bang"]')!;
    this.statsUpgradeBang = container.querySelector('[data-role="stats-upgrade-bang"]')!;
    this.settingsAdminTravelWrap = container.querySelector('[data-role="settings-admin-travel-wrap"]')!;
    this.settingsAdminTravelSelect = container.querySelector('[data-role="settings-admin-travel-select"]') as HTMLSelectElement;
    this.invBackdrop = container.querySelector('[data-modal="inventory"]')!;
    this.invBody = container.querySelector('[data-role="inv-body"]')!;
    this.invTooltip = container.querySelector('[data-role="inv-tooltip"]')!;
    this.charBackdrop = container.querySelector('[data-modal="character"]')!;
    this.charBody = container.querySelector('[data-role="char-body"]')!;
    this.questBackdrop = container.querySelector('[data-modal="quests"]')!;
    this.questBody = container.querySelector('[data-role="quest-body"]')!;
    this.settingsBackdrop = container.querySelector('[data-modal="settings"]')!;
    this.settingsMenuPane = container.querySelector('[data-role="settings-pane-menu"]')!;
    this.settingsKeybindsPane = container.querySelector('[data-role="settings-pane-keybinds"]')!;
    this.settingsAudioPane = container.querySelector('[data-role="settings-pane-audio"]')!;
    this.settingsVideoPane = container.querySelector('[data-role="settings-pane-video"]')!;
    this.settingsApplyBar = container.querySelector('[data-role="settings-apply-bar"]')!;
    this.settingsApplyStatus = container.querySelector('[data-role="settings-apply-status"]')!;
    this.settingsAdminBtn = container.querySelector('[data-btn="open-admin-settings"]') as HTMLButtonElement;
    this.npcBackdrop = container.querySelector('[data-modal="npc"]')!;
    this.npcTitle = container.querySelector('[data-role="npc-title"]')!;
    this.npcBody = container.querySelector('[data-role="npc-body"]')!;
    this.adminBackdrop = container.querySelector('[data-modal="admin"]')!;
    this.adminBody = container.querySelector('[data-role="admin-body"]')!;
    this.deathBackdrop = container.querySelector('[data-modal="dead"]')!;
    this.deathCauseEl = container.querySelector('[data-role="death-cause"]')!;
    this.deathRespawnBtn = container.querySelector('[data-btn="death-respawn"]')!;
    this.menuAuthBox = container.querySelector('[data-role="menu-auth-box"]')!;
    this.menuAuthStatus = container.querySelector('[data-role="menu-auth-status"]')!;

    const minimapCanvas = container.querySelector('[data-role="minimap-canvas"]') as HTMLCanvasElement;
    this.minimap = new MinimapController(minimapCanvas, map);
    this.guideBackdrop = container.querySelector('[data-modal="journal"]')!;
    this.huntStatus = container.querySelector('[data-role="hunt-status"]')!;
    this.pinStatus = container.querySelector('[data-role="pin-status"]')!;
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

    this.renderAuthBox();
    this.renderCharacterDesigner();
    this.applyMenuStep();
    this.renderKeybindsPane();
    this.applySettingsTab();
    this.bindEvents(container);
  }

  private bindEvents(container: HTMLElement): void {
    container.querySelector('[data-btn="journal"]')?.addEventListener('click', () => this.toggleJournal());
    this.npcPrompt.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onInteractClick();
    });
    container.querySelector('[data-btn="guest-resume"]')?.addEventListener('click', () => this.continueBtn.click());
    container.querySelectorAll('[data-pick-class]').forEach((el) => {
      el.addEventListener('click', () => {
        this.callbacks.onUiClick();
        const cls = el.getAttribute('data-pick-class') as PlayerClass;
        this.selectedClass = cls;
        container.querySelectorAll('[data-pick-class]').forEach((c) => {
          c.classList.remove('selected');
          c.setAttribute('aria-pressed', 'false');
        });
        el.classList.add('selected');
        el.setAttribute('aria-pressed', 'true');
        this.renderCharacterDesigner();
        this.callbacks.onSelectPreviewClass(cls, { ...this.draftAppearance });
      });
    });

    container.querySelector('[data-btn="guest-create"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.menuStep = 'class';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="goto-class-select"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.menuStep = 'class';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="back-from-class"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.menuStep = this.authUser ? 'ready' : 'auth';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="goto-design"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.menuStep = 'design';
      this.renderCharacterDesigner();
      this.applyMenuStep();
      this.callbacks.onSelectPreviewClass(this.selectedClass, { ...this.draftAppearance });
    });

    container.querySelector('[data-btn="back-to-class"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.menuStep = 'class';
      this.applyMenuStep();
    });

    container.querySelector('[data-btn="start-game"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.lastZoneId = '';
      this.setModal(null);
      this.callbacks.onStartGame(this.selectedClass, { ...this.draftAppearance });
      this.hasLocalSave = true;
      container.querySelector('[data-btn="guest-resume"]')?.removeAttribute('hidden');
    });

    this.continueBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.lastZoneId = '';
      this.setModal(null);
      this.callbacks.onContinueGame();
    });

    const openSettingsFromMenu = () => {
      this.callbacks.onUiClick();
      this.returnToMenuFromSettings = true;
      this.settingsTab = 'video';
      this.applySettingsTab();
      this.setModal('settings');
    };
    container.querySelector('[data-btn="open-settings-from-menu"]')?.addEventListener('click', openSettingsFromMenu);
    container.querySelector('[data-btn="open-settings-from-menu-ready"]')?.addEventListener('click', openSettingsFromMenu);

    container.querySelector('[data-btn="settings-admin-travel-go"]')?.addEventListener('click', () => {
      if (this.authUser?.role !== 'admin') return;
      this.callbacks.onUiClick();
      const pointId = this.settingsAdminTravelSelect.value;
      this.setModal(null);
      this.callbacks.onAdminFastTravel(pointId);
    });

    container.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.cancelKeybindListen();
        this.settingsTab = btn.getAttribute('data-settings-tab') as 'menu' | 'keybinds' | 'audio' | 'video';
        this.applySettingsTab();
      });
    });

    container.querySelector('[data-btn="toggle-minimap"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.toggleMinimapZoom();
    });

    container.querySelector('[data-btn="copy-debug"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      const copyBtn = container.querySelector<HTMLButtonElement>('[data-btn="copy-debug"]');
      const text = this.lastDebugPlainText || 'No debug data captured yet.';
      const flashCopied = () => {
        if (!copyBtn) return;
        copyBtn.textContent = '✓ Copied!';
        window.setTimeout(() => {
          copyBtn.textContent = '📋 Copy';
        }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        void navigator.clipboard.writeText(text).then(flashCopied).catch(() => {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          flashCopied();
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        flashCopied();
      }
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
      this.menuStep = this.authUser ? 'ready' : 'auth';
      this.applyMenuStep();
      this.setModal('menu');
    });

    container.querySelector('[data-btn="town"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setModal(null);
      this.callbacks.onFastTravelTown();
    });

    container.querySelector('[data-btn="settings"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.toggleSettings();
    });

    container.querySelectorAll('[data-btn="close-modal"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.setModal(null);
      });
    });

    container.querySelector('[data-btn="close-settings"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.cancelKeybindListen();
      this.setModal(this.returnToMenuFromSettings ? 'menu' : null);
      this.returnToMenuFromSettings = false;
    });

    container.querySelector('[data-btn="return-main-menu"]')?.addEventListener('click', () => {
      if (!this.returnToMenuFromSettings) this.callbacks.onLeaveGame();
      this.callbacks.onUiClick();
      this.cancelKeybindListen();
      this.returnToMenuFromSettings = false;
      this.menuStep = this.authUser ? 'ready' : 'auth';
      this.applyMenuStep();
      this.setModal('menu');
    });

    container.querySelector('[data-btn="save-now"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      void this.callbacks.onManualSave();
    });

    this.settingsAdminBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.returnToMenuFromSettings = false;
      void this.toggleAdminConsole(false);
    });

    container.querySelector('[data-btn="refresh-admin"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      void this.loadAndRenderAdmin();
    });

    container.querySelector('[data-btn="close-admin"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setModal(this.returnToMenuFromAdmin ? 'menu' : null);
      this.returnToMenuFromAdmin = false;
    });

    const markSettingsDirty = () => {
      this.settingsDirty = true;
      this.settingsApplyStatus.textContent = 'Pending changes — click Apply to save.';
      this.settingsApplyStatus.classList.add('dirty');
    };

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
      this.callbacks.onUiClick();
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
      this.callbacks.onUiClick();
      this.draftDisplayMode = 'windowed';
      syncDisplayButtons();
      markSettingsDirty();
    });
    fsBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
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
      this.callbacks.onUiClick();
      this.draftShadows = !this.draftShadows;
      shadowBtn.textContent = this.draftShadows ? 'ON' : 'OFF';
      markSettingsDirty();
    });

    const shakeBtn = container.querySelector('[data-setting-toggle="shake"]') as HTMLButtonElement | null;
    shakeBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.draftShake = !this.draftShake;
      shakeBtn.textContent = this.draftShake ? 'ON' : 'OFF';
      markSettingsDirty();
    });

    container.querySelector('[data-btn="apply-settings"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onUpdateAudio({ ...this.draftAudio });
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
      this.callbacks.onUpdateGraphics({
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
      this.pushToast('⚙ Audio & Video settings applied!', 'info');
    });
  }

  bindToolbarHandlers(getPlayer: () => Readonly<PlayerState>): void {
    this.getPlayerFn = getPlayer;
    document.querySelector('[data-btn="inventory"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.returnToMenuFromSettings = false;
      this.toggleInventory(getPlayer());
    });
    document.querySelector('[data-btn="character"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.returnToMenuFromSettings = false;
      this.toggleCharacterSheet(getPlayer());
    });
    document.querySelector('[data-btn="hero-skills"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.toggleCharacterSheet(getPlayer());
    });
    document.querySelector('[data-btn="quests"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.returnToMenuFromSettings = false;
      this.toggleQuestLog(getPlayer());
    });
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
    this.callbacks.onUpdateKeybinds(this.keybinds);
    this.lastSkillSig = '';
    this.renderKeybindsPane();
    this.pushToast(`Rebound ${KEYBIND_META.find((m) => m.action === action)?.label ?? action} → [${formatKeyCode(e.code)}]`, 'info');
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
        this.callbacks.onUiClick();
        const action = btn.getAttribute('data-rebind') as KeybindAction;
        this.cancelKeybindListen();
        this.listeningKeybindAction = action;
        window.addEventListener('keydown', this.handleKeybindCapture, true);
        this.renderKeybindsPane();
      });
    });

    this.settingsKeybindsPane.querySelector('[data-btn="reset-keybinds"]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.cancelKeybindListen();
      this.keybinds = { ...DEFAULT_KEYBINDS };
      this.callbacks.onUpdateKeybinds(this.keybinds);
      this.lastSkillSig = '';
      this.renderKeybindsPane();
      this.pushToast('Keyboard bindings reset to defaults!', 'info');
    });
  }

  toggleMinimapZoom(): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.returnToMenuFromSettings) return;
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
    if (cls === this.selectedClass) this.portraitImg.src = dataUrl;
  }

  setActivePortrait(dataUrl: string): void {
    if (dataUrl) this.portraitImg.src = dataUrl;
  }

  isBlockingGameplay(): boolean {
    return this.activeModal !== null;
  }

  toggleJournal(): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.returnToMenuFromSettings) return;
    if (this.activeModal === 'journal') this.setModal(null);
    else {
      this.fieldGuide.render();
      this.setModal('journal');
    }
  }

  private setModal(next: typeof this.activeModal): void {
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
    if (next !== 'inventory') this.invTooltip.classList.add('hidden');
    if (next !== 'journal' && this.mapCycleState === 'journal') {
      this.mapCycleState = 'small';
    }
  }

  enterCharacterCreation(): void {
    this.draftAppearance = { ...DEFAULT_APPEARANCE };
    this.menuStep = 'class';
    this.renderCharacterDesigner();
    this.applyMenuStep();
    this.setModal('menu');
  }

  private applyMenuStep(): void {
    this.menuStepAuth.classList.toggle('hidden', this.menuStep !== 'auth');
    this.menuStepReady.classList.toggle('hidden', this.menuStep !== 'ready');
    this.menuStepClass.classList.toggle('hidden', this.menuStep !== 'class');
    this.menuStepDesign.classList.toggle('hidden', this.menuStep !== 'design');
  }

  private renderCharacterDesigner(): void {
    const previewUrl = renderCharacterPreviewDataUrl(this.selectedClass, this.draftAppearance, starterEquipment(this.selectedClass));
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
          <img class="designer-preview-img" src="${previewUrl}" alt="Custom ${this.selectedClass} preview" />
          <div style="font-size:12px;font-weight:900;color:var(--gold);">${this.selectedClass}</div>
          <div style="font-size:9px;color:var(--hud-muted);text-align:center;">Starter Outfit:<br>Torn Rag Tunic &amp; Wraps</div>
        </div>
        <div class="designer-controls-col">
          <div class="designer-group">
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
      this.callbacks.onUiClick();
      this.renderCharacterDesigner();
      this.callbacks.onSelectPreviewClass(this.selectedClass, { ...this.draftAppearance });
    };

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
    const isAdmin = user?.role === 'admin';
    this.settingsAdminBtn.classList.toggle('hidden', !isAdmin);
    this.settingsAdminTravelWrap.classList.toggle('hidden', !isAdmin);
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
        this.callbacks.onUiClick();
        void this.toggleAdminConsole(true);
      });
      this.menuAuthBox.querySelector('[data-btn="auth-logout"]')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        void this.callbacks.onLogout();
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
      this.callbacks.onUiClick();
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
        if (mode === 'login') await this.callbacks.onLogin(u, p);
        else await this.callbacks.onRegister(u, p);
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

  async toggleAdminConsole(fromMenu = false): Promise<void> {
    if (this.authUser?.role !== 'admin') return;
    if (this.activeModal === 'admin') {
      this.setModal(this.returnToMenuFromAdmin ? 'menu' : null);
      this.returnToMenuFromAdmin = false;
      return;
    }
    this.returnToMenuFromAdmin = fromMenu || this.activeModal === 'menu';
    this.setModal('admin');
    await this.loadAndRenderAdmin();
  }

  private async loadAndRenderAdmin(): Promise<void> {
    this.adminBody.innerHTML = `<div style="color:var(--hud-muted);font-size:12px;">Loading SQLite database records...</div>`;
    try {
      this.adminPlayers = await this.callbacks.onFetchAdminPlayers();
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
    this.adminDraftInv = s ? s.inventory.map((e) => ({ ...e })) : [];
  }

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
              <input class="pixel-input" type="search" placeholder="Search name, class, slot, rarity..." value="${this.adminPickQuery.replace(/"/g, '&quot;')}" data-admin-pick-search />
              <select class="pixel-input hidden" data-admin-pick-slot>
                ${ADMIN_SLOT_FILTERS.map((f) => `<option value="${f.id}" ${this.adminPickSlot === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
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

    const sortedTravel = [...this.map.fastTravelPoints].sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));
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
      this.callbacks.onUiClick();
      const sel = this.adminBody.querySelector('[data-admin-travel-select]') as HTMLSelectElement | null;
      if (!sel) return;
      this.returnToMenuFromAdmin = false;
      this.setModal(null);
      this.callbacks.onAdminFastTravel(sel.value);
    });

    this.adminBody.querySelectorAll('[data-admin-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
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
        this.callbacks.onUiClick();
        syncInputsFromDom();
        const delta = Number(btn.getAttribute('data-admin-lv-add'));
        this.adminDraftLevel = Math.min(100, this.adminDraftLevel + delta);
        this.renderAdminModal();
      });
    });

    this.adminBody.querySelector('[data-admin-gold-add]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      syncInputsFromDom();
      this.adminDraftGold += 1000;
      this.renderAdminModal();
    });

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
      this.callbacks.onUiClick();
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
      this.callbacks.onUiClick();
      this.adminInvTab = tab as AdminItemTab;
      this.refreshAdminInvPanel(selected);
    });
    this.adminBody.querySelector('[data-role="admin-pick-tabs"]')?.addEventListener('click', (ev) => {
      const tab = (ev.target as HTMLElement).closest('[data-admin-pick-tab]')?.getAttribute('data-admin-pick-tab');
      if (!tab) return;
      this.callbacks.onUiClick();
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
      this.callbacks.onUiClick();
      const itemId = btn.getAttribute('data-admin-give')!;
      const qtyIn = this.adminBody.querySelector('[data-admin-add-qty]') as HTMLInputElement;
      const qty = Math.max(1, Math.min(99, Math.floor(Number(qtyIn.value) || 1)));
      const existing = this.adminDraftInv.find((e) => e.itemId === itemId);
      if (existing) existing.qty += qty;
      else this.adminDraftInv.push({ itemId, qty });
      this.refreshAdminInvPanel(selected);
    });

    this.adminBody.querySelector('[data-btn="admin-save-player"]')?.addEventListener('click', async () => {
      if (!selected) return;
      this.callbacks.onUiClick();
      syncInputsFromDom();
      try {
        const updated = await this.callbacks.onAdminUpdatePlayer(selected.id, {
          className: this.adminDraftClass,
          level: this.adminDraftLevel,
          gold: this.adminDraftGold,
          ...(changesAllocation() ? {} : { ap: this.adminDraftAp, tierSp: [...this.adminDraftTierSp] as TierSp }),
          inventory: this.adminDraftInv,
        });
        const idx = this.adminPlayers.findIndex((p) => p.id === updated.id);
        if (idx >= 0) this.adminPlayers[idx] = updated;
        this.selectAdminUser(updated.id);
        this.renderAdminModal();
        this.pushToast(`Updated ${updated.username} (LV.${updated.save?.level}) in SQLite DB!`, 'epic');
      } catch (err) {
        this.pushToast(`Admin save failed: ${(err as Error).message}`, 'warn');
      }
    });

    this.adminBody.querySelector('[data-btn="admin-delete-player"]')?.addEventListener('click', async () => {
      if (!selected || selected.role === 'admin') return;
      this.callbacks.onUiClick();
      if (!window.confirm(`Permanently delete player "${selected.username}" and their save data?`)) return;
      try {
        await this.callbacks.onAdminDeletePlayer(selected.id);
        this.adminPlayers = this.adminPlayers.filter((p) => p.id !== selected.id);
        this.adminSelectedUserId = this.adminPlayers[0]?.id ?? null;
        if (this.adminSelectedUserId !== null) this.selectAdminUser(this.adminSelectedUserId);
        this.renderAdminModal();
        this.pushToast(`Removed player "${selected.username}" from database.`, 'warn');
      } catch (err) {
        this.pushToast(`Delete failed: ${(err as Error).message}`, 'warn');
      }
    });
  }

  toggleInventory(player?: Readonly<PlayerState>): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.returnToMenuFromSettings) return;
    if (this.activeModal === 'inventory') this.setModal(null);
    else {
      this.setModal('inventory');
      if (player) this.renderInventoryModal(player);
    }
  }

  toggleCharacterSheet(player?: Readonly<PlayerState>): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.returnToMenuFromSettings) return;
    if (this.activeModal === 'character') this.setModal(null);
    else {
      if (player) this.activeJobTab = player.jobTier;
      this.setModal('character');
      if (player) this.renderCharacterModal(player);
    }
  }

  toggleQuestLog(player?: Readonly<PlayerState>): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead' || this.returnToMenuFromSettings) return;
    if (this.activeModal === 'quests') this.setModal(null);
    else {
      this.setModal('quests');
      if (player) this.renderQuestModal(player);
    }
  }

  toggleSettings(): void {
    if (this.activeModal === 'menu' || this.activeModal === 'dead') return;
    if (this.activeModal === 'settings') {
      this.cancelKeybindListen();
      this.setModal(this.returnToMenuFromSettings ? 'menu' : null);
      this.returnToMenuFromSettings = false;
    } else if (this.activeModal !== null) {
      this.setModal(null);
    } else {
      this.returnToMenuFromSettings = false;
      this.settingsTab = 'menu';
      this.applySettingsTab();
      this.setModal('settings');
      if (this.getPlayerFn) {
        // Refresh keybinds view cleanly
        this.renderKeybindsPane();
      }
    }
  }

  openNpcDialog(npcId: string, player: Readonly<PlayerState>, time?:WorldTime): void {
    if(time)this.currentWorldTime=time;
    const npc = this.map.npcs.find((n) => n.id === npcId) ?? this.map.houses.flatMap(houseResidents).find((n) => n.id === npcId);
    if (!npc) return;
    this.activeNpc = npc;
    this.npcShopTab = 'buy';
    this.setModal('npc');
    this.renderNpcModal(player);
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

  /** Phase label, 70/50/30% tick marks and the enrage pulse; every DOM write is diffed. */
  private updateBossPhaseBar(boss: Readonly<MobState>): void {
    const phaseIndex = boss.phaseIndex ?? 0;
    const enraged = Boolean(boss.enraged);
    if (boss.kind !== this.lastBossKind) {
      this.lastBossKind = boss.kind;
      this.lastBossPhase = -1;
      const marks = bossPhaseMarks(boss.kind);
      this.bossTicks.forEach((tick, i) => {
        tick.style.display = i < marks.length ? '' : 'none';
        if (i < marks.length) tick.style.left = `${marks[i] * 100}%`;
      });
    }
    if (phaseIndex !== this.lastBossPhase) {
      this.lastBossPhase = phaseIndex;
      this.bossTicks.forEach((tick, i) => tick.classList.toggle('passed', phaseIndex > i));
    }
    if (enraged !== this.lastBossEnraged) {
      this.lastBossEnraged = enraged;
      this.bossWrap.classList.toggle('enraged', enraged);
    }
    const roar = (boss.phaseTimer ?? 0) > 0 ? ' · ROAR' : '';
    const shell = isBossShielded(boss) ? ' · Shelled' : '';
    this.setTxt(this.bossPhaseLabel, `${enraged ? 'ENRAGED · ' : 'Phase · '}${bossPhaseName(boss)}${shell}${roar}`);
    const fill = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
    if (this.textCache.get(this.bossFill) !== fill) {
      this.textCache.set(this.bossFill, fill);
      this.bossFill.style.transform = fill;
    }
  }

  showBossPhaseBanner(bossName: string, phaseName: string, banner: string, enraged: boolean, final: boolean): void {
    this.bossPhaseBannerTimer = 2.8;
    const card = document.createElement('div');
    card.className = 'boss-phase-card';
    const title = document.createElement('strong');
    title.textContent = phaseName;
    const who = document.createElement('em');
    who.textContent = bossName;
    const detail = document.createElement('span');
    detail.textContent = banner;
    card.append(who, title, detail);
    this.bossPhaseBanner.replaceChildren(card);
    this.bossPhaseBanner.classList.remove('hidden', 'enraged', 'final');
    if (enraged) this.bossPhaseBanner.classList.add('enraged');
    if (final) this.bossPhaseBanner.classList.add('final');
  }

  showBossCataclysmAlert(bossName: string, isBlast: boolean, detail: string): void {
    this.bossFlashTimer = isBlast ? 1.4 : 4.0;
    this.bossCataclysmBanner.classList.remove('hidden', 'warn-mode', 'blast-mode');
    this.bossCataclysmBanner.classList.add(isBlast ? 'blast-mode' : 'warn-mode');
    this.bossCataclysmBanner.innerHTML = `<div class="boss-cataclysm-card"><strong>🐙 ${bossName}</strong><span>${detail}</span></div>`;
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
      this.callbacks.onUiClick();
      this.setModal(null);
    });
    this.setModal('npc');
  }

  private buildStatDiffHtml(item: ItemDef, player: Readonly<PlayerState>): string {
    if (item.category !== 'equipment' || !item.slot) return '';
    if (isItemEquipped(player, item.id)) return '';
    if (item.classReq && item.classReq !== player.className) return '';

    const target = equipTargetSlot(player.equipped, item);
    if (!target) return `<div class="stat-diff-row"><span class="stat-diff-eq">All ${RING_SLOTS.length} ring slots are full · take one off first</span></div>`;
    const eqId = player.equipped[target];
    const eqItem = eqId ? ITEM_BY_ID[eqId] : null;
    const next = item.stats ?? {};
    const cur = eqItem?.stats ?? {};

    const diffs: Array<{ label: string; delta: number; suffix?: string }> = [
      { label: 'ATK', delta: (next.atk ?? 0) - (cur.atk ?? 0) },
      { label: 'DEF', delta: (next.def ?? 0) - (cur.def ?? 0) },
      { label: 'HP', delta: (next.maxHp ?? 0) - (cur.maxHp ?? 0) },
      { label: 'MP', delta: (next.maxMp ?? 0) - (cur.maxMp ?? 0) },
      {
        label: 'Crit',
        delta: Math.round(((next.critChance ?? 0) - (cur.critChance ?? 0)) * 100),
        suffix: '%',
      },
      {
        label: 'Spd',
        delta: Number(((next.moveSpeed ?? 0) - (cur.moveSpeed ?? 0)).toFixed(2)),
      },
    ];

    const chips = diffs
      .filter((d) => Math.abs(d.delta) > 0.001)
      .map((d) => {
        const sign = d.delta > 0 ? '+' : '';
        const cls = d.delta > 0 ? 'stat-diff-pos' : 'stat-diff-neg';
        return `<span class="${cls}">${sign}${d.delta}${d.suffix ?? ''} ${d.label}</span>`;
      });

    if (chips.length === 0) {
      return `<div class="stat-diff-row"><span class="stat-diff-eq">= Same stats as equipped</span></div>`;
    }
    const vsLabel = eqItem ? `vs ${eqItem.name}:` : 'vs Empty:';
    return `<div class="stat-diff-row"><span class="stat-diff-vs">${vsLabel}</span> ${chips.join(' ')}</div>`;
  }

  private buildEquipBeforeAfterHtml(item: ItemDef, player: Readonly<PlayerState>): string {
    if (item.category !== 'equipment' || !item.slot) {
      const st = item.stats;
      if (item.category === 'consumable') {
        const effects: string[] = [];
        if (st?.healHp) effects.push(`Restores +${st.healHp} HP`);
        if (st?.healMp) effects.push(`Restores +${st.healMp} MP`);
        if (st?.healHpFraction) effects.push(`Restores ${Math.round(st.healHpFraction * 100)}% Max HP`);
        if (st?.healMpFraction) effects.push(`Restores ${Math.round(st.healMpFraction * 100)}% Max MP`);
        if (st?.buffExpMult) effects.push(`${st.buffExpMult}× EXP (${st.buffDuration ?? 60}s)`);
        if (st?.buffAtk) effects.push(`+${st.buffAtk} ATK (${st.buffDuration ?? 45}s)`);
        if (st?.buffDef) effects.push(`+${st.buffDef} DEF (${st.buffDuration ?? 45}s)`);
        if (st?.buffSpeed) effects.push(`+${st.buffSpeed} Speed (${st.buffDuration ?? 45}s)`);
        if (st?.teleportTown) effects.push('Teleports to Havenbrook Town');
        if (st?.scrollChance) effects.push(`${Math.round(st.scrollChance * 100)}% Weapon ★+1 (+${st.scrollAtkBonus ?? 2} ATK)`);
        if (st?.cooldownRelief) effects.push(`-${st.cooldownRelief.seconds}s Skill ${st.cooldownRelief.slot + 1} CD`);
        return `
          <div class="inv-tt-sec-title">Use Effect</div>
          <div class="inv-tt-note">${effects.join('<br>') || item.description}</div>
          <div class="inv-tt-action-hint">Click slot to use</div>
        `;
      }
      if (item.category === 'material') {
        return `
          <div class="inv-tt-sec-title">Loot Value</div>
          <div class="inv-tt-note">Sell at any town shop for <strong style="color:var(--gold);">${item.sellValue}G</strong>.</div>
        `;
      }
      return `
        <div class="inv-tt-sec-title">Quest Item</div>
        <div class="inv-tt-note">Required for NPC quests or collection milestones.</div>
      `;
    }

    if (item.classReq && item.classReq !== player.className) {
      return `
        <div class="inv-tt-sec-title">Before → After</div>
        <div class="inv-tt-note" style="color:var(--danger-ink);">Exclusive to <strong>${item.classReq}</strong>.<br>Cannot be equipped by ${player.className}.</div>
      `;
    }

    const equipped = isItemEquipped(player, item.id);
    const target = equipTargetSlot(player.equipped, item);
    if (!target) {
      return `
        <div class="inv-tt-sec-title">If Equipped (Before → After)</div>
        <div class="inv-tt-note">All ${RING_SLOTS.length} ring slots are full. Click a worn ring on the paperdoll to take it off, then equip this one.</div>
      `;
    }
    const sim: PlayerState = {
      ...player,
      stats: { ...player.stats },
      equipped: { ...player.equipped, [target]: equipped ? null : item.id },
      inventory: player.inventory,
      quests: player.quests,
      skillCooldowns: [...player.skillCooldowns] as [number, number, number, number],
    };
    recalcPlayerDerivedStats(sim);

    const compareRows: Array<{ label: string; before: number; after: number; suffix?: string; decimals?: number }> = [
      { label: 'ATK', before: player.bonusAtk, after: sim.bonusAtk },
      { label: 'DEF', before: player.bonusDef, after: sim.bonusDef },
      { label: 'Max HP', before: player.maxHp, after: sim.maxHp },
      { label: 'Max MP', before: player.maxMp, after: sim.maxMp },
      {
        label: 'Crit',
        before: Math.round(player.critChance * 100),
        after: Math.round(sim.critChance * 100),
        suffix: '%',
      },
      {
        label: 'Speed',
        before: Number((5.4 + player.moveSpeedBonus).toFixed(2)),
        after: Number((5.4 + sim.moveSpeedBonus).toFixed(2)),
        decimals: 2,
      },
    ];

    const changed = compareRows.filter((r) => Math.abs(r.after - r.before) > 0.001);
    const title = equipped ? 'If Unequipped (Before → After)' : 'If Equipped (Before → After)';
    if (changed.length === 0) {
      return `
        <div class="inv-tt-sec-title">${title}</div>
        <div class="inv-tt-note">No stat change compared to current gear.</div>
        <div class="inv-tt-action-hint">${equipped ? 'Click to unequip' : `Click to equip (Lv.${item.levelReq})`}</div>
      `;
    }

    const rowsHtml = changed
      .map((r) => {
        const diff = Number((r.after - r.before).toFixed(r.decimals ?? 0));
        const pos = diff > 0;
        const cls = pos ? 'stat-diff-pos' : 'stat-diff-neg';
        const sign = pos ? '+' : '';
        const sfx = r.suffix ?? '';
        return `
          <div class="inv-tt-cmp-row">
            <span class="inv-tt-cmp-label">${r.label}</span>
            <span class="inv-tt-cmp-vals">
              <span class="inv-tt-before">${r.before}${sfx}</span>
              <span class="inv-tt-arrow">→</span>
              <span class="${cls}">${r.after}${sfx} (${sign}${diff}${sfx})</span>
            </span>
          </div>
        `;
      })
      .join('');

    const levelWarn = !equipped && item.levelReq > player.level
      ? `<div class="inv-tt-note" style="color:var(--danger-ink);margin-top:4px;">Requires Lv.${item.levelReq}</div>`
      : '';
    return `
      <div class="inv-tt-sec-title">${title}</div>
      <div class="inv-tt-cmp-list">${rowsHtml}</div>
      ${levelWarn}
      <div class="inv-tt-action-hint">${equipped ? 'Click slot to unequip' : 'Click slot to equip'}</div>
    `;
  }

  private renderItemTooltipHtml(item: ItemDef, player: Readonly<PlayerState>, qty?: number): string {
    const equipped = isItemEquipped(player, item.id);
    const stars = equipped && item.slot === 'weapon' && player.weaponStars > 0 ? ` ★+${player.weaponStars}` : '';
    const wrongClass = Boolean(item.classReq && item.classReq !== player.className);
    const badges: string[] = [];
    if (item.slot) badges.push(item.slot.toUpperCase());
    if (item.classReq) {
      badges.push(`<span style="color:${wrongClass ? 'var(--danger-ink)' : 'var(--teal-ink)'};">${item.classReq} Only</span>`);
    }
    if (item.levelReq > 1) badges.push(`Lv.${item.levelReq}+`);
    if (equipped) badges.push(`<span style="color:var(--gold);">★ Equipped</span>`);
    if (qty && qty > 1) badges.push(`Qty ×${qty}`);

    const statList: string[] = [];
    if (item.stats) {
      if (item.stats.atk) statList.push(`<li><span>Attack</span><strong>+${item.stats.atk}</strong></li>`);
      if (item.stats.def) statList.push(`<li><span>Defense</span><strong>+${item.stats.def}</strong></li>`);
      if (item.stats.maxHp) statList.push(`<li><span>Max HP</span><strong>+${item.stats.maxHp}</strong></li>`);
      if (item.stats.maxMp) statList.push(`<li><span>Max MP</span><strong>+${item.stats.maxMp}</strong></li>`);
      if (item.stats.critChance) {
        statList.push(`<li><span>Crit Chance</span><strong>+${Math.round(item.stats.critChance * 100)}%</strong></li>`);
      }
      if (item.stats.moveSpeed) statList.push(`<li><span>Move Speed</span><strong>+${item.stats.moveSpeed}</strong></li>`);
      if (item.stats.healHp) statList.push(`<li><span>Restore HP</span><strong>+${item.stats.healHp}</strong></li>`);
      if (item.stats.healMp) statList.push(`<li><span>Restore MP</span><strong>+${item.stats.healMp}</strong></li>`);
      if (item.stats.healHpFraction) {
        statList.push(`<li><span>Restore HP</span><strong>+${Math.round(item.stats.healHpFraction * 100)}%</strong></li>`);
      }
      if (item.stats.healMpFraction) {
        statList.push(`<li><span>Restore MP</span><strong>+${Math.round(item.stats.healMpFraction * 100)}%</strong></li>`);
      }
      if (item.stats.buffAtk) statList.push(`<li><span>ATK Buff</span><strong>+${item.stats.buffAtk} (${item.stats.buffDuration ?? 45}s)</strong></li>`);
      if (item.stats.buffDef) statList.push(`<li><span>DEF Buff</span><strong>+${item.stats.buffDef} (${item.stats.buffDuration ?? 45}s)</strong></li>`);
      if (item.stats.buffSpeed) statList.push(`<li><span>Speed Buff</span><strong>+${item.stats.buffSpeed} (${item.stats.buffDuration ?? 45}s)</strong></li>`);
      if (item.stats.buffExpMult) statList.push(`<li><span>EXP Multiplier</span><strong>${item.stats.buffExpMult}× (${item.stats.buffDuration ?? 60}s)</strong></li>`);
      if (item.stats.scrollChance) statList.push(`<li><span>Enhance Rate</span><strong>${Math.round(item.stats.scrollChance * 100)}%</strong></li>`);
    }
    if (item.sellValue > 0) {
      statList.push(`<li><span>Sell Price</span><strong style="color:var(--gold);">${item.sellValue}G</strong></li>`);
    }

    const statsUl = statList.length > 0
      ? `<ul class="inv-tt-stat-list">${statList.join('')}</ul>`
      : `<div class="inv-tt-note">No direct stat bonuses.</div>`;

    return `
      <div class="inv-tt-top">
        <div class="inv-tt-icon rarity-${item.rarity}">${itemIconHtml(item, 40)}</div>
        <div class="inv-tt-head">
          <div class="inv-tt-name rarity-text-${item.rarity}">${item.name}${stars}</div>
          <div class="inv-tt-badges">${badges.join(' · ')}</div>
          <div class="inv-tt-desc">${item.description}</div>
        </div>
      </div>
      <div class="inv-tt-split">
        <div class="inv-tt-left">
          <div class="inv-tt-sec-title">Item Stats</div>
          ${statsUl}
          ${setDetails(item, player)}
        </div>
        <div class="inv-tt-right">
          ${this.buildEquipBeforeAfterHtml(item, player)}
        </div>
      </div>
    `;
  }

  private positionInvTooltip(anchorX: number, anchorY: number): void {
    const pad = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = this.invTooltip.getBoundingClientRect();
    const tw = rect.width || 440;
    const th = rect.height || 200;
    let x = anchorX - tw - 18;
    if (x < pad) x = anchorX + 18;
    if (x + tw + pad > vw) x = Math.max(pad, vw - tw - pad);
    let y = anchorY - 24;
    if (y + th + pad > vh) y = Math.max(pad, vh - th - pad);
    if (y < pad) y = pad;
    this.invTooltip.style.left = `${Math.round(x)}px`;
    this.invTooltip.style.top = `${Math.round(y)}px`;
  }

  /**
   * Revamped Split-Screen Inventory & Equipment UI:
   * - LEFT SIDE: Full-body Hero picture in current armor set, Helmet/Armor/Boots stacked up & down,
   *   Weapon on the left, Accessory on the right, and complete live stats underneath.
   * - RIGHT SIDE: 1x1 square icon-only slots (no names/stats inside squares) for every held item;
   *   hovering shows the full Tooltip (Top: Icon + Name + Description; Bottom-Left: Stat List;
   *   Bottom-Right: Before -> After current stats comparison!).
   */
  private renderInventoryModal(player: Readonly<PlayerState>): void {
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
            ${item ? `<span class="slot-icon">${itemIconHtml(item, 32)}</span>${stars}` : `<span class="slot-placeholder">${placeholder}</span>`}
          </button>
          <span class="paperdoll-slot-label">${label}</span>
        </div>
      `;
    };

    const fullBodyUrl = renderCharacterPreviewDataUrl(
      player.className,
      player.appearance,
      player.equipped,
      false,
    );

    const filtered = player.inventory
      .filter((e) => {
        const def = ITEM_BY_ID[e.itemId];
        if (!def) return false;
        return this.activeInvTab === 'all' ? true : def.category === this.activeInvTab;
      })
      .sort((a, b) => Number(isItemEquipped(player, b.itemId)) - Number(isItemEquipped(player, a.itemId)));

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
      const stars = equipped && item.slot === 'weapon' && player.weaponStars > 0
        ? `<span class="slot-star">★${player.weaponStars}</span>`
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
          <span class="slot-icon">${itemIconHtml(item, 32)}</span>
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
          <span class="dialog-title">🎒 Inventory (★ = Equipped)</span>
          <button type="button" class="pixel-btn" data-btn="close-inv">Close [I]</button>
        </div>
        ${tabBarHtml}
        <div class="inv-slot-grid">${slotCells.join('')}</div>
        <div class="inv-grid-hint">Focus or hover over an item for details · Select to equip or use</div>
      </div>
    `;

    for (const button of this.invBody.querySelectorAll('[data-btn="close-inv"]')) {
      button.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.setModal(null);
      });
    }

    this.invBody.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.activeInvTab = btn.getAttribute('data-inv-tab') as 'all' | InventoryTab;
        this.renderInventoryModal(player);
      });
    });

    // Click bag slot -> equip / unequip / use
    this.invBody.querySelectorAll<HTMLButtonElement>('[data-bag-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.getAttribute('data-bag-item');
        if (!itemId) return;
        const item = ITEM_BY_ID[itemId];
        if (!item) return;
        if (item.category === 'equipment') {
          this.callbacks.onEquipItem(item.id);
          this.renderInventoryModal(player);
        } else if (item.category === 'consumable') {
          this.callbacks.onUseItem(item.id);
          this.renderInventoryModal(player);
        }
      });
    });

    // Click paperdoll slot -> unequip
    this.invBody.querySelectorAll<HTMLButtonElement>('[data-paperdoll-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.getAttribute('data-paperdoll-slot') as EquipSlot;
        if (!player.equipped[slot]) return;
        this.callbacks.onUnequipSlot(slot);
        this.renderInventoryModal(player);
      });
    });

    // Hover / focus any item slot -> show Name, Picture, Description, Stat List + Before -> After comparison!
    this.invBody.querySelectorAll<HTMLElement>('[data-hover-item]').forEach((el) => {
      const showTooltip = (clientX: number, clientY: number) => {
        const itemId = el.getAttribute('data-hover-item');
        if (!itemId) return;
        const item = ITEM_BY_ID[itemId];
        if (!item) return;
        const qtyAttr = el.getAttribute('data-hover-qty');
        const qty = qtyAttr ? Number(qtyAttr) : undefined;
        this.invTooltip.innerHTML = this.renderItemTooltipHtml(item, player, qty);
        this.invTooltip.classList.remove('hidden');
        this.positionInvTooltip(clientX, clientY);
      };
      el.addEventListener('mouseenter', (ev) => showTooltip(ev.clientX, ev.clientY));
      el.addEventListener('mousemove', (ev) => {
        if (!this.invTooltip.classList.contains('hidden')) {
          this.positionInvTooltip(ev.clientX, ev.clientY);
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

  private renderCharacterModal(player: Readonly<PlayerState>): void {
    const statDefs: Array<[keyof StatAllocation, string, string]> = [
      ['str', 'STR', 'Warrior ATK, +2 Max HP, +DEF'],
      ['dex', 'DEX', 'Archer ATK, +Crit, +Move Speed'],
      ['int', 'INT', 'Mage ATK, +2 Max MP'],
      ['luk', 'LUK', '+Crit Chance & Fortune'],
      ['cdr', 'HST', `Ability Cooldowns: -${getCdrPercent(player.stats.cdr)}% (-2.5% per pt, max -40%)`],
    ];

    const statRows = statDefs
      .map(([key, label, hint]) => {
        const can1 = player.ap >= 1;
        const can5 = player.ap >= 5;
        const can10 = player.ap >= 10;
        return `
        <div class="stat-alloc-row">
          <div>
            <strong>${label}: ${player.stats[key]}</strong>
            <div style="font-size:9px;color:var(--hud-muted);">${hint}</div>
          </div>
          <div class="stat-btn-group">
            <button type="button" class="pixel-btn ${can1 ? 'primary' : ''}" data-add-stat="${key}" data-count="1" ${!can1 ? 'disabled' : ''}>+1</button>
            <button type="button" class="pixel-btn ${can5 ? 'primary' : ''}" data-add-stat="${key}" data-count="5" ${!can5 ? 'disabled' : ''}>+5</button>
            <button type="button" class="pixel-btn ${can10 ? 'primary' : ''}" data-add-stat="${key}" data-count="10" ${!can10 ? 'disabled' : ''}>+10</button>
          </div>
        </div>
      `;
      })
      .join('');

    const jobTabsHtml = `
      <div class="job-tier-tabs" role="tablist" aria-label="Arch Sigma Skill Tiers">
        ${([1, 2, 3, 4] as const)
          .map((t) => {
            const label = t === 1 ? '1st' : t === 2 ? '2nd' : t === 3 ? '3rd' : '4th';
            const locked = (t === 2 && player.level < SECOND_JOB_LEVEL) || (t === 3 && player.level < THIRD_JOB_LEVEL) || t === 4;
            const active = this.activeJobTab === t;
            const equippedMark = t !== 4 && player.jobTier === t ? '★' : '';
            const pool = player.tierSp[t - 1] ?? 0;
            const spBadge = pool > 0 && !locked ? ` <span class="job-tab-sp" title="Unspent ${label} Job SP">${pool}</span>` : '';
            return `<button type="button" class="tab-btn job-tab-btn ${active ? 'active' : ''} ${locked ? 'locked' : ''}" data-job-tab="${t}">${equippedMark}${label}${locked ? ' 🔒' : ''}${spBadge}</button>`;
          })
          .join('')}
      </div>
    `;

    const doubleJumpUnlocked = player.level >= DOUBLE_JUMP_LEVEL;
    const mountUnlocked = player.level >= SNAIL_MOUNT_LEVEL;
    const mountTransition = player.mountState === 'summoning' || player.mountState === 'dismissing';
    const mobilitySkills = `
      <div class="stat-alloc-row passive-skill-row ${doubleJumpUnlocked ? '' : 'skill-locked-row'}">
        <div><strong>${skillIconHtml('double_jump', 20, doubleJumpUnlocked ? 'skill-row-icon' : 'skill-row-icon greyed')} Double Jump</strong>
          <div class="skill-row-hint">Press ${formatKeyCode(this.keybinds.jump)} again in midair.</div></div>
        <span class="skill-level-tag">${doubleJumpUnlocked ? '✓ ' : ''}Lv.${DOUBLE_JUMP_LEVEL}</span>
      </div>
      <div class="stat-alloc-row mount-skill-row ${mountUnlocked ? '' : 'skill-locked-row'}">
        <div><strong>${skillIconHtml('snail_mount', 20, mountUnlocked ? 'skill-row-icon' : 'skill-row-icon greyed')} Giant Snail Mount [${formatKeyCode(this.keybinds.mount)}]</strong>
          <div class="skill-row-hint">${mountUnlocked ? '2× move speed · Triple Jump · +50% jump height · Combat locked while riding' : `Unlocks at Level ${SNAIL_MOUNT_LEVEL}`}</div></div>
        <button type="button" class="pixel-btn primary" data-toggle-mount="1" ${!mountUnlocked || mountTransition ? 'disabled' : ''}>${player.mountState === 'riding' ? 'Dismount' : mountUnlocked ? 'Mount' : '🔒'}</button>
      </div>`;
    let skillPaneHtml = '';
    if (this.activeJobTab === 4) {
      skillPaneHtml = `
        <div class="stats-box" style="text-align:center;padding:18px 12px;">
          <div style="font-size:13px;font-weight:900;color:var(--gold);margin-bottom:6px;">🔒 4th Arch Sigma Skills</div>
          <div style="font-size:11px;color:var(--hud-muted);">Evolved 4th Arch Sigma mastery unlocks at <strong>Level 60</strong> (future tier).</div>
          ${player.tierSp[3] > 0 ? `<div style="font-size:11px;color:var(--hud-muted);margin-top:6px;"><strong>${player.tierSp[3]} SP</strong> banked for the 4th job.</div>` : ''}
        </div>
      `;
    } else {
      const tier = this.activeJobTab;
      const tierSkills = tier === 3 ? CLASS_SKILLS_TIER3[player.className] : tier === 2 ? CLASS_SKILLS_TIER2[player.className] : CLASS_SKILLS[player.className];
      const tierReq = tier === 3 ? THIRD_JOB_LEVEL : SECOND_JOB_LEVEL;
      const tierLocked = tier > 1 && player.level < tierReq;
      const ord = (t: number) => (t === 3 ? '3rd' : t === 2 ? '2nd' : '1st');
      const ranks = player.skillRanks[tier - 1];
      const pool = player.tierSp[tier - 1];
      const basicLearned = ranks[0] >= 1;
      const activateBtn = basicLearned
        ? `<button type="button" class="pixel-btn${tier > player.jobTier ? ' primary' : ''}" style="padding:2px 8px;font-size:9px;" data-activate-tier="${tier}">${tier > player.jobTier ? `Activate ${ord(tier)} Tier` : `Use ${ord(tier)} Tier`}</button>`
        : `<span class="skill-row-hint">Learn ${tierSkills[0].name} to activate</span>`;
      const tierBanner = tierLocked
        ? `<div class="job-tier-status locked">🔒 ${ord(tier)} Arch Sigma Skills unlock at <strong>Level ${tierReq}</strong> (Current: LV.${player.level})${pool > 0 ? ` · ${pool} SP banked` : ''}</div>`
        : player.jobTier === tier
          ? `<div class="job-tier-status active">${tier === 1 ? '✓' : '⚡'} ${ord(tier)} Arch Sigma Active${tier > 1 ? ' (Evolved Skills Equipped)' : ''}</div>`
          : `<div class="job-tier-status"><span>${ord(player.jobTier)} Arch Sigma Currently Active</span>${activateBtn}</div>`;
      const spent = ranks.reduce((total, rank) => total + rank, 0);
      const poolLine = `<div class="job-sp-line"><strong>${ord(tier)} Job SP: ${pool}</strong><span>${spent}/${MAX_TIER_SP} points in this tab</span></div>`;

      const skillRows = tierSkills
        .map((s) => {
          const lv = ranks[s.slot];
          const dmg = getScaledSkillDamage(s, player);
          const cd = getEffectiveSkillCooldown(s, lv, player.stats.cdr);
          const reqLv = skillRankReqLevel(tier, s.slot);
          const levelOk = player.level >= reqLv;
          const learned = levelOk && lv >= 1;
          const room = levelOk && lv < MAX_SKILL_LEVEL;
          const can1 = room && pool >= 1;
          const can5 = room && pool >= 2;
          const can10 = room && pool >= 2;
          const linesTag = s.hitLines && s.hitLines > 1 ? ` ×${s.hitLines} hits` : s.shots && s.shots > 1 ? ` ×${s.shots} shots` : '';
          const rankTag = !levelOk
            ? `<span class="skill-unlock-level">[Lv.${reqLv}]</span>`
            : learned ? `(Lv.${lv}/${MAX_SKILL_LEVEL})` : `<span class="skill-unlock-level">(Lv.0/${MAX_SKILL_LEVEL})</span>`;
          return `
            <div class="stat-alloc-row skill-alloc-row ${learned ? '' : 'skill-locked-row'}">
              <div>
                <strong>${skillIconHtml(s.id, 24, learned ? 'skill-row-icon' : 'skill-row-icon greyed')} ${s.name} ${rankTag}</strong>
                ${levelOk && !learned ? `<div class="skill-learn-hint">Put a skill point in to unlock</div>` : ''}
                <div style="font-size:9px;color:var(--hud-muted);">${dmg.min}-${dmg.max} dmg${linesTag} · ${s.mpCost} MP · ${cd}s CD</div>
                ${tier === 3 ? `<div style="font-size:9px;color:var(--hud-muted);">${s.description}</div>` : ''}
              </div>
              <div class="stat-btn-group">
                <button type="button" class="pixel-btn ${can1 ? 'primary' : ''}" data-up-tier="${tier}" data-up-skill="${s.slot}" data-count="1" ${!can1 ? 'disabled' : ''}>+1</button>
                <button type="button" class="pixel-btn ${can5 ? 'primary' : ''}" data-up-tier="${tier}" data-up-skill="${s.slot}" data-count="5" ${!can5 ? 'disabled' : ''}>+5</button>
                <button type="button" class="pixel-btn ${can10 ? 'primary' : ''}" data-up-tier="${tier}" data-up-skill="${s.slot}" data-count="10" ${!can10 ? 'disabled' : ''}>+10</button>
              </div>
            </div>
          `;
        })
        .join('');

      skillPaneHtml = `${tierBanner}${poolLine}${skillRows}`;
    }

    this.charBody.innerHTML = `
      <div class="char-top-bar">
        <span style="font-size:11px;color:var(--hud-muted);">LV.${player.level} ${player.className} · Active: <strong>${player.jobTier === 3 ? '3rd' : player.jobTier === 2 ? '2nd' : '1st'} Arch Sigma</strong></span>
        ${jobTabsHtml}
      </div>
      <div class="inv-layout skills-layout">
        <section class="equip-col sheet-section">
          <h2 class="sheet-heading">Ability Points (AP): ${player.ap}</h2>
          ${statRows}
        </section>
        <section class="equip-col sheet-section">
          <h2 class="sheet-heading">Arch Sigma Skills (SP: ${this.activeJobTab === 4 ? player.tierSp[3] : player.tierSp[this.activeJobTab - 1]})</h2>
          ${skillPaneHtml}
          ${this.activeJobTab === 1 ? mobilitySkills : ''}
        </section>
      </div>
    `;

    this.charBody.querySelectorAll('[data-job-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.activeJobTab = Number(b.getAttribute('data-job-tab')) as 1 | 2 | 3 | 4;
        this.renderCharacterModal(player);
      });
    });
    this.charBody.querySelectorAll('[data-activate-tier]').forEach((b) => {
      b.addEventListener('click', () => {
        const tier = Number(b.getAttribute('data-activate-tier')) as 1 | 2 | 3;
        this.callbacks.onSetJobTier(tier);
        this.lastSkillSig = '';
        this.renderCharacterModal(player);
      });
    });
    this.charBody.querySelectorAll('[data-add-stat]').forEach((b) => {
      b.addEventListener('click', () => {
        const count = Number(b.getAttribute('data-count') || '1');
        this.callbacks.onAllocateStat(b.getAttribute('data-add-stat') as keyof StatAllocation, count);
        this.renderCharacterModal(player);
      });
    });
    this.charBody.querySelectorAll('[data-up-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        const count = Number(b.getAttribute('data-count') || '1');
        const tier = Number(b.getAttribute('data-up-tier') || '1') as 1 | 2 | 3;
        this.callbacks.onUpgradeSkill(tier, Number(b.getAttribute('data-up-skill')) as 0 | 1 | 2 | 3, count);
        this.lastSkillSig = '';
        this.renderCharacterModal(player);
      });
    });
    this.charBody.querySelector('[data-toggle-mount]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onToggleMount();
      this.setModal(null);
    });
  }

  private renderQuestModal(player: Readonly<PlayerState>, focusTab = false): void {
    const npcs = new Map(this.map.npcs.map((npc) => [npc.id, {
      name: npc.name, zone: getZoneInfoAt(npc.x, npc.z),
    }]));
    for (const house of this.map.houses) {
      const zone = getZoneInfoAt(house.x, house.z);
      for (const npc of houseResidents(house)) {
        if (QUESTS_BY_NPC[npc.id] && !npcs.has(npc.id)) npcs.set(npc.id, { name: npc.name, zone });
      }
    }

    const zones = new Map(this.map.fastTravelPoints.map((point) => [point.id, getZoneInfoAt(point.x, point.z)]));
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
        this.callbacks.onUiClick();
        for (const region of this.questBody.querySelectorAll<HTMLDetailsElement>('[data-quest-region]')) {
          const key = `${tab}:${region.dataset.questRegion}`;
          if (region.open) this.collapsedQuestRegions.delete(key);
          else this.collapsedQuestRegions.add(key);
        }
        this.activeQuestTab = button.dataset.questTab as QuestTab;
        this.renderQuestModal(player, true);
      });
    }
    if (focusTab) this.questBody.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  }

  private renderNpcModal(player: Readonly<PlayerState>): void {
    const npc = this.activeNpc;
    if (!npc) return;
    this.npcTitle.textContent = `${npc.name} · ${npc.title}`;

    let greetingText = npc.greeting;
    let bodyLines = npc.lines;
    // Dogs almost always say "Bark! Bark!" — with a rare ~10% chance of sudden human dialogue!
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

    if (npc.rotatingDialogue && npc.lines.length) {
      const visit = player.journal.conversations[npc.id] ?? 1;
      greetingText = npc.lines[Math.max(0,visit-1) % npc.lines.length];
      bodyLines = [];
    }
    const time=this.currentWorldTime;
    const ambient=time&&npc.dialogueZone ? weatherDialogue(npc.dialogueZone,time.outsideRain,time.minute) : undefined;
    if(ambient && !npc.rotatingDialogue && !bodyLines.includes(ambient) && npc.role!=='dog' && npc.role!=='cat')bodyLines=[...bodyLines,ambient];

    const dialogueHtml = `
      <div class="npc-dialogue-box">
        <div style="color:var(--gold);font-weight:800;margin-bottom:6px;">"${greetingText}"</div>
        ${bodyLines.map((l) => `<p style="margin-bottom:4px;color:var(--hud-muted);">${l}</p>`).join('')}
      </div>
    `;

    // NPC Quests (Accept / Turn In right from the NPC!)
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
          const diffHtml = this.buildStatDiffHtml(item, player);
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
                <button type="button" class="pixel-btn primary" data-sell="${item.id}">Sell 1 (+${item.sellValue}G)</button>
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
        this.callbacks.onUiClick();
        this.npcShopTab = (b.getAttribute('data-shop-tab') as 'buy' | 'sell') ?? 'buy';
        this.renderNpcModal(player);
      });
    });

    this.npcBody.querySelectorAll('[data-accept-quest]').forEach((b) => {
      b.addEventListener('click', () => {
        this.callbacks.onAcceptQuest(b.getAttribute('data-accept-quest')!);
        this.renderNpcModal(player);
      });
    });
    this.npcBody.querySelectorAll('[data-complete-quest]').forEach((b) => {
      b.addEventListener('click', () => {
        this.callbacks.onCompleteQuest(b.getAttribute('data-complete-quest')!);
        this.renderNpcModal(player);
      });
    });
    this.npcBody.querySelectorAll('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => {
        this.callbacks.onBuyItem(b.getAttribute('data-buy')!);
        this.renderNpcModal(player);
      });
    });
    this.npcBody.querySelectorAll('[data-sell]').forEach((b) => {
      b.addEventListener('click', () => {
        this.callbacks.onSellItem(b.getAttribute('data-sell')!);
        this.renderNpcModal(player);
      });
    });
  }

  toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    this.debugPanel.classList.toggle('hidden', !this.debugVisible);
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

  private ensureSkillDockBuilt(player: Readonly<PlayerState>): void {
    const keySig = `${this.keybinds.skill0}_${this.keybinds.skill1}_${this.keybinds.skill2}_${this.keybinds.skill3}`;
    const sig = `${player.className}_${player.jobTier}_${player.level}_${player.bonusAtk}_${player.weaponStars}_${player.skillRanks.join('/')}_${player.stats.str}_${player.stats.dex}_${player.stats.int}_${player.atkBuffTimer > 0}_${player.buffTimer > 0}_${player.activeGearSet}_${player.activeGearSet === 'parallax' && player.mp >= 0.75 * player.maxMp}_${player.activeGearSet === 'nightjar' && !player.grounded}_${isMountCombatLocked(player)}_${keySig}`;
    if (this.lastSkillSig === sig) return;
    this.lastSkillSig = sig;

    const slotHints = [
      `${formatKeyCode(this.keybinds.skill0)} / LMB`,
      `${formatKeyCode(this.keybinds.skill1)} / RMB`,
      formatKeyCode(this.keybinds.skill2),
      formatKeyCode(this.keybinds.skill3),
    ];

    const skills = getActiveClassSkills(player.className, player.jobTier);
    const mountLocked = isMountCombatLocked(player);
    this.skillDock.innerHTML = skills
      .map((s) => {
        const unlocked = isSkillUnlocked(player, s.slot);
        const reqLv = skillRankReqLevel(player.jobTier, s.slot);
        const levelOk = player.level >= reqLv;
        const dmg = getScaledSkillDamage(s, player);
        const costTxt = s.mpCost > 0 ? `${s.mpCost}MP · ` : '';
        const linesTxt = s.hitLines && s.hitLines > 1 ? `×${s.hitLines}` : s.shots && s.shots > 1 ? `×${s.shots}` : '';
        const lockedTxt = levelOk ? 'Put a skill point in to unlock' : `Unlocks at Level ${reqLv}`;
        return `
          <div class="pixel-panel skill-slot ${unlocked ? '' : 'locked'} ${mountLocked ? 'mount-locked' : ''} ${s.tier === 2 ? 'tier2-skill' : s.tier === 3 ? 'tier3-skill' : ''}" data-skill-slot="${s.slot}" aria-disabled="${!unlocked || mountLocked}" title="${unlocked ? s.name : `${s.name}: ${lockedTxt}`}">
            <div class="skill-icon" aria-hidden="true">${skillIconHtml(s.id, 32)}${unlocked && !mountLocked ? '' : '<span class="skill-lock-badge">🔒</span>'}</div>
            <div class="skill-meta">
              <span class="skill-title">${s.name} ${unlocked ? `Lv.${skillRank(player, player.jobTier, s.slot)}` : levelOk ? '(Lv.0)' : `(Lv.${reqLv})`}</span>
              <span class="skill-sub">${mountLocked ? 'Locked while mounted' : unlocked ? `${slotHints[s.slot]} · ${costTxt}${dmg.min}-${dmg.max}${linesTxt}` : lockedTxt}</span>
            </div>
            <div class="skill-cd-overlay hidden" data-skill-cd="${s.slot}"></div>
          </div>
        `;
      })
      .join('');
    this.skillSlots = Array.from(this.skillDock.querySelectorAll('[data-skill-slot]'));
    this.skillTimers = Array.from(this.skillDock.querySelectorAll('[data-skill-cd]'));
  }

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
      for(const p of this.mobPlates.values()) p.root.style.display='none';
      for(const p of this.npcPlates.values()) p.root.style.display='none';
    }
    if(this.roomMinimap){this.roomMinimap.render(player,mobs,drops,elapsedTime);return;}
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const PLATE_RANGE = 34;
    for (const mob of mobs) {
      if (mob.isBoss) continue;
      const inRange =
        mob.alive &&
        Math.abs(mob.x - player.x) <= PLATE_RANGE &&
        Math.abs(mob.z - player.z) <= PLATE_RANGE;

      if (!inRange) {
        const existing = this.mobPlates.get(mob.id);
        if (existing) existing.root.style.display = 'none';
        continue;
      }

      let plate = this.mobPlates.get(mob.id);
      if (!plate) {
        const root = document.createElement('div');
        root.className = 'mob-plate';
        root.innerHTML = `<span class="mob-name"></span><div class="mob-hp-track"><div class="mob-hp-fill"></div></div>`;
        this.mobHudLayer.appendChild(root);
        plate = {
          root,
          label: root.querySelector('.mob-name') as HTMLElement,
          fill: root.querySelector('.mob-hp-fill') as HTMLElement,
        };
        this.mobPlates.set(mob.id, plate);
      }

      const pos = project(mob.x, mob.y + mob.height + 0.55, mob.z);
      if (pos.x < -60 || pos.x > vw + 60 || pos.y < -40 || pos.y > vh + 40) {
        plate.root.style.display = 'none';
        continue;
      }

      plate.root.style.display = 'flex';
      plate.root.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -100%)`;
      const nextLabel = `LV.${mob.level} ${mob.ownerId?'':mob.size+' '}${mob.name} ${mob.hp}/${mob.maxHp}`;
      if (plate.label.textContent !== nextLabel) plate.label.textContent = nextLabel;
      plate.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, mob.hp / mob.maxHp))})`;
    }

    // Town & World NPC Nameplates + Classic MapleStory (! / ?) Quest Markers (range-culled for FPS!)
    for (const npc of this.map.npcs) {
      const inRange = Math.abs(npc.x - player.x) <= 38 && Math.abs(npc.z - player.z) <= 38;
      if (!inRange) {
        const existing = this.npcPlates.get(npc.id);
        if (existing) existing.root.style.display = 'none';
        continue;
      }
      let entry = this.npcPlates.get(npc.id);
      if (!entry) {
        const root = document.createElement('div');
        root.className = 'mob-plate';
        root.innerHTML = `<span class="npc-quest-badge"></span><span class="mob-name npc">★ ${npc.name}</span>`;
        this.mobHudLayer.appendChild(root);
        entry = { root, badge: root.querySelector('.npc-quest-badge') as HTMLElement };
        this.npcPlates.set(npc.id, entry);
      }
      const pos = project(npc.x, npc.baseY + (npc.plateHeight ?? 1.9), npc.z);
      if (pos.x < -60 || pos.x > vw + 60 || pos.y < -40 || pos.y > vh + 40) {
        entry.root.style.display = 'none';
      } else {
        entry.root.style.display = 'flex';
        entry.root.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -100%)`;
        const marker = getNpcQuestMarker(player, npc.id);
        if (marker === 'ready') {
          entry.badge.className = 'npc-quest-badge ready';
          entry.badge.textContent = '?';
        } else if (marker === 'available') {
          entry.badge.className = 'npc-quest-badge available';
          entry.badge.textContent = '!';
        } else if (marker === 'active') {
          entry.badge.className = 'npc-quest-badge active';
          entry.badge.textContent = '…';
        } else {
          entry.badge.textContent = '';
        }
      }
    }

    this.minimap.render(player, mobs, drops, elapsedTime);
  }

  /** Follows the interpolated hero position every rendered frame; DOM write only when the pixel changes. */
  placePinArrow(at: { x: number; y: number; z: number }, project: (x: number, y: number, z: number) => { x: number; y: number }): void {
    if (!this.pinArrowActive) return;
    const head = project(at.x, at.y + 2.38, at.z);
    const pos = `translate3d(${Math.round(head.x)}px, ${Math.round(head.y)}px, 0) translate(-50%, -100%)`;
    if (pos === this.pinArrowPos) return;
    this.pinArrowPos = pos;
    this.playerPinArrow.style.transform = pos;
  }

  sampleFrameTime(dt:number):void {
    if(dt>.0001 && dt<.5)this.fpsSmoothed=this.fpsSmoothed*.9+.1/dt;
  }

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
    this.currentWorldTime=time;
    if (this.activeModal === 'dead') this.updateRespawnButton(player);
    this.setTxt(this.minimapLabel, zone.name);
    this.setTxt(this.minimapLevel, zone.levelRange ?? '');
    const clockIcon = time.raining ? '☂' : time.night ? '☾' : '☀';
    this.setTxt(this.minimapClock, clockIcon + ' ' + clockLabel(time.minute));
    const waypoint = !player.journal.roomId && player.journal.waypoint
      ? this.map.fastTravelPoints.find((pt) => pt.id === player.journal.waypoint) ?? null
      : null;
    const customPin = !player.journal.roomId && !waypoint ? player.journal.customPin ?? null : null;
    const pinTarget = waypoint
      ? { x: waypoint.x, z: waypoint.z, name: waypoint.name.split(' (')[0] }
      : customPin
        ? { x: customPin.x, z: customPin.z, name: `Pin (${Math.round(customPin.x)}, ${Math.round(customPin.z)})` }
        : null;
    const pinDist = pinTarget ? Math.round(Math.hypot(player.x - pinTarget.x, player.z - pinTarget.z)) : 0;
    const pinLabel = pinTarget ? `➤ ${pinTarget.name} · ${pinDist} m` : '';
    this.setTxt(this.pinStatus, pinLabel);

    // Floating Direction Arrow ABOVE the player pointing straight toward the pinned map destination or custom pin!
    if (pinTarget && this.activeModal === null && pinDist > 2) {
      const dx = pinTarget.x - player.x;
      const dz = pinTarget.z - player.z;
      const sxDir = (dx - dz) * Math.SQRT1_2;
      const syDir = (dx + dz) * Math.SQRT1_2;
      const deg = (Math.atan2(syDir, sxDir) * 180) / Math.PI;
      if (!this.pinArrowActive) {
        this.pinArrowActive = true;
        this.pinTextTimer = 1;
        this.playerPinArrow.classList.remove('hidden');
      }
      const snappedDeg = Math.round(deg / 2) * 2;
      if (snappedDeg !== this.pinArrowDeg) {
        this.pinArrowDeg = snappedDeg;
        this.playerPinChevron.style.transform = `rotate(${snappedDeg}deg)`;
      }
      // Distance text refreshes ~4x/s; setTxt skips unchanged values.
      this.pinTextTimer += dt;
      if (this.pinTextTimer >= 0.25) {
        this.pinTextTimer = 0;
        this.setTxt(this.playerPinDist, `Navigating... ${pinDist}m`);
      }
      this.placePinArrow(player, project);
    } else if (this.pinArrowActive) {
      this.pinArrowActive = false;
      this.pinArrowPos = '';
      this.playerPinArrow.classList.add('hidden');
    }

    // Live 5-Second Rolling DPS Meter at Top Right of Mini-Map!
    const nowMs = performance.now();
    const cutoff = nowMs - 5000;
    while (this.damageWindow.length > 0 && this.damageWindow[0].time < cutoff) {
      this.damageWindow.shift();
    }
    let totalDmg5s = 0;
    for (const d of this.damageWindow) totalDmg5s += d.dmg;
    const dpsVal = Math.round(totalDmg5s / 5);
    this.setTxt(this.minimapDps, `DPS ${dpsVal.toLocaleString()}/s`);

    // Havenbrook 3-Minute Fast-Travel Cooldown Readout on Settings Menu Button!
    if (player.townTeleportCooldown > 0.1) {
      const rem = Math.ceil(player.townTeleportCooldown);
      const mins = Math.floor(rem / 60);
      const secs = String(rem % 60).padStart(2, '0');
      this.setTxt(this.townFastTravelBtn, `🏘 Havenbrook (${mins}:${secs})`);
    } else {
      this.setTxt(this.townFastTravelBtn, '🏘 Fast-Travel Havenbrook [T]');
    }

    // Tick Boss Fullscreen Cataclysm Alert Overlay
    if (this.bossFlashTimer > 0) {
      this.bossFlashTimer = Math.max(0, this.bossFlashTimer - dt);
      if (this.bossFlashTimer === 0) {
        this.bossCataclysmBanner.classList.add('hidden');
      }
    }
    if (this.bossPhaseBannerTimer > 0) {
      this.bossPhaseBannerTimer = Math.max(0, this.bossPhaseBannerTimer - dt);
      if (this.bossPhaseBannerTimer === 0) this.bossPhaseBanner.classList.add('hidden');
    }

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
        ? `+${player.ap} AP · +${freeSp} SP [${formatKeyCode(this.keybinds.character)}]`
        : `Stats & Skills [${formatKeyCode(this.keybinds.character)}]`,
    );

    // Flashing yellow exclamation mark (!) in Settings button & Stats tile whenever AP or SP can be upgraded!
    const hasUpgrade = player.ap > 0 || freeSp > 0;
    this.settingsUpgradeBang.classList.toggle('hidden', !hasUpgrade);
    this.statsUpgradeBang.classList.toggle('hidden', !hasUpgrade);

    // Active Debuff Icons right ABOVE the Skills Bar (1 symbol per debuff + hover tooltip with effect & duration!)
    const activeDebuffs: Array<{
      id: string;
      symbol: string;
      name: string;
      desc: string;
      timeText: string;
      badge: string;
      tone: string;
    }> = [];
    if (player.inLava) {
      activeDebuffs.push({
        id: 'lava',
        symbol: '🌋',
        name: 'Molten Lava',
        desc: 'Submerged in lava! Deals 4% Max HP fire damage every second and slows movement.',
        timeText: 'Active while in lava',
        badge: '4%/s',
        tone: 'lava',
      });
    } else if (player.burnTimer > 0) {
      activeDebuffs.push({
        id: 'burn',
        symbol: '🔥',
        name: 'Burning',
        desc: 'On fire! Deals 0.1%–1.0% Max HP fire damage per second and halts passive HP regen.',
        timeText: `${player.burnTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.burnTimer)}s`,
        tone: 'burn',
      });
    }
    if (player.chillTimer > 0) {
      activeDebuffs.push({
        id: 'chill',
        symbol: '❄',
        name: 'Frostbite Chill',
        desc: 'Chilled to the bone! Movement speed reduced by 22%.',
        timeText: `${player.chillTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.chillTimer)}s`,
        tone: 'chill',
      });
    }
    if (player.poisonTimer > 0) {
      activeDebuffs.push({
        id: 'poison',
        symbol: '☠',
        name: 'Toxic Spores',
        desc: 'Poisoned! Deals 1.5% Max HP venom damage every second.',
        timeText: `${player.poisonTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.poisonTimer)}s`,
        tone: 'poison',
      });
    }
    if (player.shockTimer > 0) {
      activeDebuffs.push({
        id: 'shock',
        symbol: '⚡',
        name: 'Plasma Shock',
        desc: 'Disrupted by alien plasma! Total DEF reduced by 20%.',
        timeText: `${player.shockTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.shockTimer)}s`,
        tone: 'shock',
      });
    }

    const debuffSig = activeDebuffs.map((d) => `${d.id}:${d.badge}`).join('|');
    if (debuffSig !== this.lastDebuffSig) {
      this.lastDebuffSig = debuffSig;
      this.debuffDock.innerHTML = activeDebuffs
        .map(
          (d) => `
          <div class="debuff-icon-slot tone-${d.tone}" tabindex="0" aria-label="${d.name}: ${d.desc} (${d.timeText})">
            <span class="debuff-symbol">${d.symbol}</span>
            <span class="debuff-timer">${d.badge}</span>
            <div class="debuff-tooltip">
              <div class="debuff-tt-title">${d.symbol} ${d.name}</div>
              <div class="debuff-tt-desc">${d.desc}</div>
              <div class="debuff-tt-time">⏱ ${d.timeText}</div>
            </div>
          </div>
        `,
        )
        .join('');
    }

    // Active Buff Chips (cached so DOM only mutates when timers change!)
    const chips: Array<{ text: string; cls: string }> = [];
    if (player.inWater) chips.push({ text: '🌊 SWIMMING', cls: 'buff-chip swim-chip' });
    if (player.expBuffTimer > 0) chips.push({ text: `2x EXP ${Math.ceil(player.expBuffTimer)}s`, cls: 'buff-chip' });
    if (player.atkBuffTimer > 0) chips.push({ text: `+6 ATK ${Math.ceil(player.atkBuffTimer)}s`, cls: 'buff-chip' });
    if (player.defBuffTimer > 0) chips.push({ text: `+5 DEF ${Math.ceil(player.defBuffTimer)}s`, cls: 'buff-chip' });
    if (player.speedBuffTimer > 0) chips.push({ text: `HASTE ${Math.ceil(player.speedBuffTimer)}s`, cls: 'buff-chip' });
    // Skill buffs carry their skill's pixel icon (data URLs are cached, so this string stays cheap to diff).
    if (player.buffTimer > 0) {
      const roar = getActiveClassSkills(player.className, player.jobTier)[3];
      const icon = skillIconHtml(roar.kind === 'warcry_aoe' ? roar.id : 'w_war_cry', 14, 'buff-chip-icon');
      chips.push({ text: `${icon}AURA ${Math.ceil(player.buffTimer)}s`, cls: 'buff-chip' });
    }
    if (player.guardBuffTimer > 0) chips.push({ text: `${skillIconHtml('w3_iron_bastion', 14, 'buff-chip-icon')}BASTION ${Math.ceil(player.guardBuffTimer)}s`, cls: 'buff-chip' });
    const nextBuffHtml = chips.map((c) => `<span class="${c.cls}">${c.text}</span>`).join('');
    if (nextBuffHtml !== this.lastBuffHtml) {
      this.lastBuffHtml = nextBuffHtml;
      this.buffRow.innerHTML = nextBuffHtml;
    }

    // MapleStory Combo Streak Pill
    if (player.comboCount >= 2) {
      const bonus = Math.min(50, Math.floor(player.comboCount / 3) * 10);
      this.comboPill.classList.remove('hidden');
      this.comboPill.textContent = `⚡ ${player.comboCount}x COMBO${bonus > 0 ? ` (+${bonus}% XP)` : ''}`;
    } else {
      this.comboPill.classList.add('hidden');
    }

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

    if (activeBoss) {
      this.bossWrap.classList.remove('hidden');
      const pillars=activeBoss.healingTimer===undefined ? 0 : this.latestMobsRef.filter(m=>m.ownerId===activeBoss.id&&m.alive).length;
      this.setTxt(this.bossName,`LV.${activeBoss.level} ${activeBoss.name}` + (pillars ? ' · Healing pillars '+pillars : ''));
      this.setTxt(this.bossHpText, `${activeBoss.hp} / ${activeBoss.maxHp}`);
      this.updateBossPhaseBar(activeBoss);
    } else {
      this.bossWrap.classList.add('hidden');
    }

    if (doorway && this.activeModal === null) {
      this.npcPrompt.classList.remove('hidden');
      const isSign = doorway.startsWith('Read:');
      this.npcPrompt.textContent = `[${formatKeyCode(this.keybinds.interact)}] ${player.journal.roomId || isSign ? '' : 'Enter '}${doorway}`;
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
      this.npcPrompt.textContent = `[${formatKeyCode(this.keybinds.interact)}] ${nearbyNpc.name}`;
      const pt = project(nearbyNpc.x, nearbyNpc.baseY + 2.35, nearbyNpc.z);
      const sx = Math.max(76, Math.min(window.innerWidth - 76, Math.round(pt.x)));
      const sy = Math.max(58, Math.min(window.innerHeight - 86, Math.round(pt.y)));
      this.npcPrompt.classList.add('world-anchored');
      this.npcPrompt.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
    } else {
      this.npcPrompt.classList.add('hidden');
    }

    this.ensureSkillDockBuilt(player);
    const skills = getActiveClassSkills(player.className, player.jobTier);
    for (let i = 0; i < 4; i++) {
      const slotEl = this.skillSlots[i];
      const cdEl = this.skillTimers[i];
      const cd = player.skillCooldowns[i];
      const unlocked = isSkillUnlocked(player, i);
      const enoughMp = player.mp >= skills[i].mpCost;
      slotEl?.classList.toggle('disabled', !unlocked || (!enoughMp && cd <= 0.01));
      if (cdEl) {
        if (unlocked && !isMountCombatLocked(player) && cd > 0.01) {
          cdEl.classList.remove('hidden');
          cdEl.textContent = `${cd.toFixed(1)}s`;
        } else {
          cdEl.classList.add('hidden');
        }
      }
    }

    if (this.debugVisible) {
      this.debugRefreshAccum += dt;
      if (this.debugRefreshAccum < 0.1) return;
      this.debugRefreshAccum = 0;
      const tile = getTileAt(this.map, Math.floor(player.x), Math.floor(player.z));
      let nearestMob: Readonly<MobState> | null = null;
      let nearestDist = Infinity;
      let nearbyCount = 0;
      for (const m of this.latestMobsRef) {
        if (!m.alive) continue;
        const d = Math.hypot(m.x - player.x, m.z - player.z);
        if (d <= 34) nearbyCount++;
        if (d < nearestDist) {
          nearestDist = d;
          nearestMob = m;
        }
      }
      const eqSummary = `W:${player.equipped.weapon ?? '-'} H:${player.equipped.helmet ?? '-'} A:${player.equipped.armor ?? '-'} B:${player.equipped.boots ?? '-'} X:${player.equipped.accessory ?? '-'} R:[${RING_SLOTS.map((r) => player.equipped[r] ?? '-').join(',')}]`;
      const lines = [
        `Pos: x=${player.x.toFixed(2)}, y=${player.y.toFixed(2)}, z=${player.z.toFixed(2)} | Tile: (${Math.floor(player.x)}, ${Math.floor(player.z)}) ${tile?.surface ?? 'void'} h=${tile?.height.toFixed(2) ?? '-'}`,
        `Vel: vx=${player.vx.toFixed(2)}, vy=${player.vy.toFixed(2)}, vz=${player.vz.toFixed(2)} | State: ${player.grounded ? 'ground' : 'air'} ${player.inWater ? 'SWIM' : player.inLava ? 'LAVA' : ''} ${player.burnTimer > 0 ? `BURN(${player.burnTimer.toFixed(1)}s)` : ''}`.trim(),
        `Zone: ${zone.id} ("${zone.name}") | ${zone.region} | ${zone.levelRange ?? zone.subtitle}${player.journal.roomId ? ` | Room: ${player.journal.roomId}` : ''}`,
        `Hero: LV.${player.level} ${player.className} (Arch Sigma Tier ${player.jobTier}) | HP ${player.hp}/${player.maxHp} | MP ${player.mp}/${player.maxMp} | XP ${player.xp}/${player.xpToNext}`,
        `Stats: STR ${player.stats.str} DEX ${player.stats.dex} INT ${player.stats.int} LUK ${player.stats.luk} HST ${player.stats.cdr} (-${getCdrPercent(player.stats.cdr)}%CD) | ATK+${player.bonusAtk} DEF+${player.bonusDef} Crit ${Math.round(player.critChance * 100)}%`,
        `AP: ${player.ap} | SP 1st/2nd/3rd/4th: ${player.tierSp.join('/')} | Skills: 1st[${player.skillRanks[0].join(',')}] 2nd[${player.skillRanks[1].join(',')}] 3rd[${player.skillRanks[2].join(',')}]`,
        `Jumps: ${player.jumpsRemaining}/${player.maxJumps} | Gold: ${player.gold}G`,
        `Gear: ${eqSummary}`,
        `Nearby: ${nearbyCount} mobs in 34m | Closest: ${nearestMob ? `${nearestMob.kind}(LV.${nearestMob.level} ${nearestMob.hp}/${nearestMob.maxHp} ${nearestMob.state} ${nearestDist.toFixed(1)}m)` : 'none'}`,
        `Interact: NPC=${nearbyNpc?.id ?? 'none'} | Door/Sign=${doorway ?? 'none'} | Boss=${activeBoss?.kind ?? 'none'}`,
        `View: Cam=${cameraMode} | Pixel=${this.currentPixelScale}x | Win=${window.innerWidth}x${window.innerHeight} | FPS=${Math.round(this.fpsSmoothed)} (cap ${this.frameCapShown === 0 ? 'unlimited' : this.frameCapShown}) | Map=${this.map.width}x${this.map.depth}`,
      ];
      this.lastDebugPlainText = lines.join('\n');
      this.debugBody.innerHTML = lines.join('<br>');
    }
  }
}
