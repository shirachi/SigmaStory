export type KeybindAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'mount'
  | 'skill0'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'hpPot'
  | 'mpPot'
  | 'interact'
  | 'inventory'
  | 'character'
  | 'quests'
  | 'journal'
  | 'town'
  | 'minimap'
  | 'debug';

export type KeybindMap = Record<KeybindAction, string>;

export interface KeybindMeta {
  action: KeybindAction;
  label: string;
  group: 'Movement' | 'Combat & Skills' | 'Menus & Utility';
  hint?: string;
}

export const KEYBIND_META: KeybindMeta[] = [
  { action: 'moveUp', label: 'Move Up', group: 'Movement', hint: '+ Arrow Up' },
  { action: 'moveDown', label: 'Move Down', group: 'Movement', hint: '+ Arrow Down' },
  { action: 'moveLeft', label: 'Move Left', group: 'Movement', hint: '+ Arrow Left' },
  { action: 'moveRight', label: 'Move Right', group: 'Movement', hint: '+ Arrow Right' },
  { action: 'jump', label: 'Jump / Double Jump (×2)', group: 'Movement' },
  { action: 'mount', label: 'Giant Snail Mount (2× Spd · ×3 Jump)', group: 'Movement' },
  { action: 'skill0', label: 'Basic Attack (Slot 1)', group: 'Combat & Skills', hint: '+ Left Click' },
  { action: 'skill1', label: 'Special Attack (Slot 2)', group: 'Combat & Skills', hint: '+ Right Click' },
  { action: 'skill2', label: 'Mobility Skill (Slot 3)', group: 'Combat & Skills' },
  { action: 'skill3', label: 'Ultimate Skill (Slot 4)', group: 'Combat & Skills' },
  { action: 'hpPot', label: 'Quick HP Potion', group: 'Combat & Skills' },
  { action: 'mpPot', label: 'Quick MP Potion', group: 'Combat & Skills' },
  { action: 'interact', label: 'Talk / Interact NPC', group: 'Menus & Utility' },
  { action: 'inventory', label: 'Bag / Inventory', group: 'Menus & Utility' },
  { action: 'character', label: 'Stats (AP) & Arch Sigma Skills', group: 'Menus & Utility' },
  { action: 'quests', label: 'Quest Log', group: 'Menus & Utility' },
  { action: 'journal', label: 'Field Journal & Atlas', group: 'Menus & Utility' },
  { action: 'town', label: 'Fast-Travel Havenbrook Town', group: 'Menus & Utility' },
  { action: 'minimap', label: 'Cycle Map (Small / Big / World)', group: 'Menus & Utility' },
  { action: 'debug', label: 'Toggle FPS / Debug Overlay', group: 'Menus & Utility' },
];

export const DEFAULT_KEYBINDS: KeybindMap = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  jump: 'Space',
  mount: 'KeyN',
  skill0: 'KeyJ',
  skill1: 'KeyL',
  skill2: 'Digit2',
  skill3: 'Digit3',
  hpPot: 'KeyQ',
  mpPot: 'KeyR',
  interact: 'KeyE',
  inventory: 'KeyI',
  character: 'KeyK',
  quests: 'KeyV',
  journal: 'KeyB',
  town: 'KeyT',
  minimap: 'KeyM',
  debug: 'F3',
};

const STORAGE_KEY = 'become_sigma_keybinds_v2';

export function loadKeybinds(): KeybindMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEYBINDS };
    const parsed = JSON.parse(raw) as Partial<KeybindMap>;
    return { ...DEFAULT_KEYBINDS, ...parsed };
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
}

export function saveKeybinds(binds: KeybindMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(binds));
  } catch {
    // ignore storage errors
  }
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase();
  return code.toUpperCase();
}
