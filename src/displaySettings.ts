import { FrameCap, normalizeFrameCap } from './render/framePacing';

const KEY = 'sigmastory_display_v1';

export const BRIGHTNESS_MIN = 50;
export const BRIGHTNESS_MAX = 150;

export interface DisplaySettings {
  frameCap: FrameCap;
  /** Percent, 50-150. */
  brightness: number;
}

export function clampBrightness(value: unknown): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(BRIGHTNESS_MAX, Math.max(BRIGHTNESS_MIN, n)) : 100;
}

export function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<DisplaySettings>;
    return { frameCap: normalizeFrameCap(raw.frameCap ?? 0), brightness: clampBrightness(raw.brightness ?? 100) };
  } catch {
    return { frameCap: 0, brightness: 100 };
  }
}

export function saveDisplaySettings(settings: DisplaySettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable; the setting simply won't persist.
  }
}
