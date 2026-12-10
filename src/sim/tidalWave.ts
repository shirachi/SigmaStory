// Mage Tidal Surge wave shape: one definition for the hit test (src/sim/player.ts) and the wave VFX
// (src/render/skillVfx.ts), so what is drawn is exactly what hits. Plain numbers only (no Three.js).
import { TIDAL_APEX_BACK, TIDAL_REACH, TIDAL_SPREAD, TIDAL_WAVE_DEPTH, TIDAL_WAVE_TIME } from '../data/items';

/** Half-width of the wave `along` metres ahead of the caster (clamped to the wave's length). */
export function tidalHalfWidth(along: number): number {
  return TIDAL_SPREAD * (Math.min(TIDAL_REACH, Math.max(0, along)) + TIDAL_APEX_BACK);
}

/**
 * True when a point (dx, dz) metres from the caster lies inside the wave cast toward `angle`, grown by `pad` metres
 * on every side (a monster's body radius, so touching the wave counts).
 */
export function inTidalWave(dx: number, dz: number, angle: number, pad = 0): boolean {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const along = dx * c + dz * s;
  const side = Math.abs(dz * c - dx * s);
  return along >= -pad && along <= TIDAL_REACH + pad && side <= tidalHalfWidth(along) + pad;
}

/**
 * Distance from the wedge apex to the wall's front face at time `t` seconds after the cast. The wall's back face
 * starts at the caster and its front face ends exactly at TIDAL_REACH.
 */
export function tidalFrontFromApex(t: number): number {
  const start = TIDAL_APEX_BACK / (1 - TIDAL_WAVE_DEPTH);
  const end = TIDAL_REACH + TIDAL_APEX_BACK;
  const k = Math.min(1, Math.max(0, t / TIDAL_WAVE_TIME));
  return start + (end - start) * (1 - (1 - k) * (1 - k));
}
