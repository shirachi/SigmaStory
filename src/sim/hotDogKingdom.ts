import type { GameMap, ZoneInfo } from './types';

/** Paints the Hot Dog Kingdom into the western strip opened by padWest(). */
export function buildHotDogKingdom(_world: GameMap): void {}

/** Zone info for the western strip, or undefined outside the kingdom. */
export function westPadZoneAt(_x: number, _z: number): ZoneInfo | undefined {
  return undefined;
}
