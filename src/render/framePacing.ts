/** Frame-rate cap choices; 0 means Unlimited (the display refresh rate). */
export const FRAME_CAPS = [30, 60, 100, 120, 144, 0] as const;
export type FrameCap = (typeof FRAME_CAPS)[number];

export function normalizeFrameCap(value: unknown): FrameCap {
  const n = Number(value);
  return (FRAME_CAPS as readonly number[]).includes(n) ? (n as FrameCap) : 0;
}

/** Milliseconds between rendered frames for a cap (0 = no limit). */
export function frameIntervalMs(cap: number): number {
  return cap > 0 ? 1000 / cap : 0;
}

/**
 * Skips requestAnimationFrame callbacks to hit a target rate. The due time advances by one
 * interval per rendered frame (not "now + interval"), so a 100 cap on a 165 Hz display
 * averages 100 fps instead of rounding down to 82.5.
 */
export class FramePacer {
  private interval = 0;
  private next = -1;

  constructor(cap: number = 0) {
    this.setCap(cap);
  }

  setCap(cap: number): void {
    this.interval = frameIntervalMs(cap);
    this.next = -1;
  }

  /** Returns true when this rAF timestamp (ms) should be rendered. */
  shouldRender(now: number): boolean {
    if (this.interval === 0) return true;
    if (this.next < 0) this.next = now;
    // 1 ms of slack absorbs vsync timestamp jitter (e.g. a 60 cap on a 60 Hz display).
    const slack = Math.min(1, this.interval * 0.1);
    if (now + slack < this.next) return false;
    // Resync only after falling more than one interval behind (tab switch, long stall).
    if (now - this.next > this.interval) this.next = now;
    this.next += this.interval;
    return true;
  }
}
