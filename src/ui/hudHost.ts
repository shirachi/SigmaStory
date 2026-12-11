// What the HUD's panels may ask of the HUD they live in. A panel gets a HudHost, never the whole HudController.
import { AdminPlayerRecord } from '../api/client';
import { AudioSettings } from '../audio/audioEngine';
import { KeybindMap } from '../input/keybinds';
import { FrameCap } from '../render/framePacing';
import { TierSp } from '../sim/progression';
import { CharacterAppearance, EquipSlot, GameMap, InventoryEntry, PlayerClass, StatAllocation } from '../sim/types';
import { GuideActions } from './fieldGuide';

export type HudModal = 'menu' | 'inventory' | 'character' | 'quests' | 'settings' | 'npc' | 'admin' | 'journal' | 'dead' | null;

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

export interface HudHost {
  readonly callbacks: HudCallbacks;
  readonly map: GameMap;
  activeModal(): HudModal;
  /** Opens one dialog and closes the rest; null closes them all. */
  setModal(next: HudModal): void;
  pushToast(text: string, tone?: 'info' | 'loot' | 'warn' | 'epic', icon?: string): void;
  isAdmin(): boolean;
  keybinds(): KeybindMap;
  refreshSkillDock(): void;
}
