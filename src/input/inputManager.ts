import { InputState } from '../sim/types';
import { DEFAULT_KEYBINDS, KeybindMap } from './keybinds';

export interface InputCallbacks {
  onToggleDebug?: () => void;
  onToggleInventory?: () => void;
  onToggleCharacter?: () => void;
  onToggleQuests?: () => void;
  onToggleJournal?: () => void;
  onToggleMinimap?: () => void;
  onToggleSettings?: () => void;
  onToggleAdmin?: () => void;
  onFastTravelTown?: () => void;
  isUiBlocking?: () => boolean;
}

export class InputManager {
  private readonly keysDown = new Set<string>();
  private readonly mouseButtonsDown = new Set<number>();
  private keybinds: KeybindMap = { ...DEFAULT_KEYBINDS };
  private jumpQueued = false;
  private mountQueued = false;
  private skillQueued: number | null = null;
  private skillFromMouse = false;
  private interactQueued = false;
  private hpPotQueued = false;
  private mpPotQueued = false;
  private mouseNdc: { x: number; y: number } | null = null;
  private readonly callbacks: InputCallbacks;

  constructor(callbacks: InputCallbacks = {}, initialKeybinds?: KeybindMap) {
    this.callbacks = callbacks;
    if (initialKeybinds) this.keybinds = { ...initialKeybinds };
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
  }

  setKeybinds(next: KeybindMap): void {
    this.keybinds = { ...next };
    this.keysDown.clear();
  }

  sampleInput(): InputState {
    if (this.callbacks.isUiBlocking?.() || document.hidden) {
      this.keysDown.clear();
      this.mouseButtonsDown.clear();
      this.jumpQueued = false;
      this.mountQueued = false;
      this.skillQueued = null;
      this.skillFromMouse = false;
      this.interactQueued = false;
      this.hpPotQueued = false;
      this.mpPotQueued = false;
      return {
        moveX: 0,
        moveZ: 0,
        jumpHeld: false,
        jumpPressedThisTick: false,
        mountPressed: false,
        skillSlotPressed: null,
        skillFromMouse: false,
        interactPressed: false,
        useHpPotionPressed: false,
        useMpPotionPressed: false,
        aimWorld: null,
      };
    }

    const kb = this.keybinds;
    const left = this.keysDown.has(kb.moveLeft) || this.keysDown.has('ArrowLeft');
    const right = this.keysDown.has(kb.moveRight) || this.keysDown.has('ArrowRight');
    const up = this.keysDown.has(kb.moveUp) || this.keysDown.has('ArrowUp');
    const down = this.keysDown.has(kb.moveDown) || this.keysDown.has('ArrowDown');

    const moveX = (right ? 1 : 0) - (left ? 1 : 0);
    const moveZ = (down ? 1 : 0) - (up ? 1 : 0);
    const jumpHeld = this.keysDown.has(kb.jump);
    const jumpPressedThisTick = this.jumpQueued;
    this.jumpQueued = false;
    const mountPressed = this.mountQueued;
    this.mountQueued = false;

    let skillSlotPressed = this.skillQueued;
    let skillFromMouse = this.skillFromMouse;
    this.skillQueued = null;
    this.skillFromMouse = false;

    // Auto-cast while holding any skill key or left/right mouse button!
    if (skillSlotPressed === null) {
      if (this.mouseButtonsDown.has(2)) {
        skillSlotPressed = 1;
        skillFromMouse = true;
      } else if (this.mouseButtonsDown.has(0)) {
        skillSlotPressed = 0;
        skillFromMouse = true;
      } else if (this.keysDown.has(kb.skill3) || this.keysDown.has('KeyU')) {
        skillSlotPressed = 3;
        skillFromMouse = false;
      } else if (this.keysDown.has(kb.skill2) || this.keysDown.has('KeyL')) {
        skillSlotPressed = 2;
        skillFromMouse = false;
      } else if (this.keysDown.has(kb.skill1) || this.keysDown.has('KeyX') || this.keysDown.has('Digit1')) {
        skillSlotPressed = 1;
        skillFromMouse = false;
      } else if (this.keysDown.has(kb.skill0) || this.keysDown.has('KeyZ')) {
        skillSlotPressed = 0;
        skillFromMouse = false;
      }
    }

    const interactPressed = this.interactQueued;
    const useHpPotionPressed = this.hpPotQueued;
    const useMpPotionPressed = this.mpPotQueued;
    this.interactQueued = false;
    this.hpPotQueued = false;
    this.mpPotQueued = false;

    return {
      moveX,
      moveZ,
      jumpHeld,
      jumpPressedThisTick,
      mountPressed,
      skillSlotPressed,
      skillFromMouse,
      interactPressed,
      useHpPotionPressed,
      useMpPotionPressed,
      aimWorld: null,
    };
  }

  getMouseNdc(): { x: number; y: number } | null {
    return this.mouseNdc;
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }

    const kb = this.keybinds;

    if (this.callbacks.isUiBlocking?.()) {
      if (e.code === 'Tab') return;
      if ((e.code === 'Space' || e.code === 'Enter') && target instanceof HTMLElement && target.closest('button, summary')) return;
    }
    if (e.code === kb.journal && !e.repeat) {
      this.callbacks.onToggleJournal?.();
      return;
    }
    if (
      e.code === kb.jump ||
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === kb.debug ||
      e.code === 'F9' ||
      e.code === 'Tab'
    ) {
      e.preventDefault();
    }

    if (e.code === 'F9' && !e.repeat) {
      this.callbacks.onToggleAdmin?.();
      return;
    }
    if (e.code === 'Escape' && !e.repeat) {
      this.callbacks.onToggleSettings?.();
      return;
    }
    if ((e.code === kb.inventory || e.code === 'Tab') && !e.repeat) {
      this.callbacks.onToggleInventory?.();
      return;
    }
    if (e.code === kb.character && !e.repeat) {
      this.callbacks.onToggleCharacter?.();
      return;
    }
    if (e.code === kb.quests && !e.repeat) {
      this.callbacks.onToggleQuests?.();
      return;
    }
    if (e.code === kb.minimap && !e.repeat) {
      this.callbacks.onToggleMinimap?.();
      return;
    }
    if (e.code === kb.debug && !e.repeat) {
      this.callbacks.onToggleDebug?.();
      return;
    }

    if (this.callbacks.isUiBlocking?.()) return;

    if (e.code === kb.town && !e.repeat) {
      this.callbacks.onFastTravelTown?.();
      return;
    }
    if (e.code === kb.interact && !e.repeat) {
      this.interactQueued = true;
      return;
    }
    if (e.code === kb.hpPot && !e.repeat) {
      this.hpPotQueued = true;
      return;
    }
    if (e.code === kb.mpPot && !e.repeat) {
      this.mpPotQueued = true;
      return;
    }
    if (e.code === kb.jump && !e.repeat) {
      this.jumpQueued = true;
    }
    if (e.code === kb.mount && !e.repeat) {
      this.mountQueued = true;
    }
    if ((e.code === kb.skill0 || e.code === 'KeyZ') && !e.repeat) {
      this.skillQueued = 0;
      this.skillFromMouse = false;
    }
    if ((e.code === kb.skill1 || e.code === 'KeyX' || e.code === 'Digit1') && !e.repeat) {
      this.skillQueued = 1;
      this.skillFromMouse = false;
    }
    if ((e.code === kb.skill2 || e.code === 'KeyL') && !e.repeat) {
      this.skillQueued = 2;
      this.skillFromMouse = false;
    }
    if ((e.code === kb.skill3 || e.code === 'KeyU') && !e.repeat) {
      this.skillQueued = 3;
      this.skillFromMouse = false;
    }

    this.keysDown.add(e.code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private readonly handleBlur = (): void => {
    this.keysDown.clear();
    this.mouseButtonsDown.clear();
    this.jumpQueued = false;
    this.mountQueued = false;
    this.skillQueued = null;
    this.skillFromMouse = false;
    this.interactQueued = false;
    this.hpPotQueued = false;
    this.mpPotQueued = false;
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) this.handleBlur();
  };

  private syncMouseButtons(buttonsMask: number): void {
    // Hardware bitmask sync prevents right-click or left-click auto-cast from EVER getting stuck!
    if ((buttonsMask & 1) === 0) this.mouseButtonsDown.delete(0);
    if ((buttonsMask & 2) === 0) this.mouseButtonsDown.delete(2);
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    this.syncMouseButtons(e.buttons);
    this.mouseNdc = {
      x: (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      y: -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1,
    };
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.callbacks.isUiBlocking?.()) return;
    if ((e.target as HTMLElement | null)?.closest('.hud-interactive')) return;
    this.handlePointerMove(e);
    if (e.button === 0) {
      this.mouseButtonsDown.add(0);
      this.skillQueued = 0;
      this.skillFromMouse = true;
    } else if (e.button === 2) {
      this.mouseButtonsDown.add(2);
      this.skillQueued = 1;
      this.skillFromMouse = true;
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    this.mouseButtonsDown.delete(e.button);
    this.syncMouseButtons(e.buttons);
  };

  private readonly handleMouseUp = (e: MouseEvent): void => {
    this.mouseButtonsDown.delete(e.button);
    this.syncMouseButtons(e.buttons);
  };

  private readonly handlePointerCancel = (): void => {
    this.mouseButtonsDown.clear();
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    this.syncMouseButtons(e.buttons);
  };
}
