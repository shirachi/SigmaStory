export const FRAME_CAPS = [30, 60, 100, 120, 144, 0] as const;
export type FrameCap = (typeof FRAME_CAPS)[number];

export function normalizeFrameCap(value: unknown): FrameCap {
  const n = Number(value);
  return (FRAME_CAPS as readonly number[]).includes(n) ? (n as FrameCap) : 0;
}

export function frameIntervalMs(cap: number): number {
  return cap > 0 ? 1000 / cap : 0;
}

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

  shouldRender(now: number): boolean {
    if (this.interval === 0) return true;
    if (this.next < 0) this.next = now;
    const slack = Math.min(1, this.interval * 0.1);
    if (now + slack < this.next) return false;
    if (now - this.next > this.interval) this.next = now;
    this.next += this.interval;
    return true;
  }
}
