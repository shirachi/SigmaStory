import { TIDAL_APEX_BACK, TIDAL_REACH, TIDAL_SPREAD, TIDAL_WAVE_DEPTH, TIDAL_WAVE_TIME } from '../data/items';

export function tidalHalfWidth(along: number): number {
  return TIDAL_SPREAD * (Math.min(TIDAL_REACH, Math.max(0, along)) + TIDAL_APEX_BACK);
}

export function inTidalWave(dx: number, dz: number, angle: number, pad = 0): boolean {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const along = dx * c + dz * s;
  const side = Math.abs(dz * c - dx * s);
  return along >= -pad && along <= TIDAL_REACH + pad && side <= tidalHalfWidth(along) + pad;
}

export function tidalFrontFromApex(t: number): number {
  const start = TIDAL_APEX_BACK / (1 - TIDAL_WAVE_DEPTH);
  const end = TIDAL_REACH + TIDAL_APEX_BACK;
  const k = Math.min(1, Math.max(0, t / TIDAL_WAVE_TIME));
  return start + (end - start) * (1 - (1 - k) * (1 - k));
}
