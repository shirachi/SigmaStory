// The brushes that paint terrain onto the map's tiles while the world is being built.
import { MapTile, SurfaceType } from './types';
import { MAP_DEPTH, MAP_WIDTH } from './worldBands';

export type TilePainter = ReturnType<typeof createTilePainter>;

export function createTilePainter(tiles: MapTile[]) {
  const setTile = (tx: number, tz: number, surface: SurfaceType, height = 0, walkable = true) => {
    if (tx < 0 || tz < 0 || tx >= MAP_WIDTH || tz >= MAP_DEPTH) return;
    const tile = tiles[tz * MAP_WIDTH + tx];
    tile.surface = surface;
    tile.height = height;
    tile.walkable = walkable;
  };

  const setRect = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    surface: SurfaceType,
    height = 0,
    walkable = true,
  ) => {
    for (let tz = z0; tz <= z1; tz++) {
      for (let tx = x0; tx <= x1; tx++) {
        setTile(tx, tz, surface, height, walkable);
      }
    }
  };

  /**
   * Paints a cohesive, multi-surface ancient courtyard/shrine terrace styled like the
   * praised SE Ancient Meadow Ruins (central mosaic + cobble/stone rings + wildflower accents!).
   */
  const paintDecoratedCourtyard = (
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    baseH: number,
    outerSurf: SurfaceType,
    innerSurf: SurfaceType,
    accentSurf: SurfaceType,
    stepSide: 'west' | 'south' | 'north' = 'west',
  ) => {
    for (let tz = Math.floor(cz - rz - 2); tz <= Math.ceil(cz + rz + 2); tz++) {
      for (let tx = Math.floor(cx - rx - 2); tx <= Math.ceil(cx + rx + 2); tx++) {
        const dx = (tx + 0.5 - cx) / rx;
        const dz = (tz + 0.5 - cz) / rz;
        const ang = Math.atan2(dz, dx);
        const rim = 1 + Math.sin(ang * 3 + cx * 0.1) * 0.08 + Math.cos(ang * 5 - cz * 0.1) * 0.05;
        const d = Math.hypot(dx, dz);
        if (d <= rim) {
          const surf = (tx * 17 + tz * 23) % 6 === 0 ? accentSurf : outerSurf;
          setTile(tx, tz, surf, baseH, true);
        }
        if (d <= 0.68 * rim) {
          const upperH = Number((baseH + 0.58).toFixed(2));
          if (d <= 0.28) {
            setTile(tx, tz, 'cobble_mosaic', upperH, true);
          } else if (Math.abs(tx + 0.5 - cx) <= 1.2 || Math.abs(tz + 0.5 - cz) <= 1.2) {
            setTile(tx, tz, 'cobble', upperH, true);
          } else {
            const surf = (tx * 13 + tz * 7) % 5 === 0 ? accentSurf : (tx + tz) % 3 === 0 ? 'cobble' : innerSurf;
            setTile(tx, tz, surf, upperH, true);
          }
        }
      }
    }
    const midH = Number((baseH * 0.5).toFixed(2));
    const upperStepH = Number((baseH + 0.28).toFixed(2));
    if (stepSide === 'west') {
      setRect(Math.floor(cx - rx - 3), Math.floor(cz - 2), Math.floor(cx - rx - 1), Math.floor(cz + 2), 'stone_ledge', midH, true);
      setRect(Math.floor(cx - rx * 0.72), Math.floor(cz - 2), Math.floor(cx - rx * 0.64), Math.floor(cz + 2), 'stone_ledge', upperStepH, true);
    } else if (stepSide === 'south') {
      setRect(Math.floor(cx - 2), Math.floor(cz + rz + 1), Math.floor(cx + 2), Math.floor(cz + rz + 3), 'stone_ledge', midH, true);
      setRect(Math.floor(cx - 2), Math.floor(cz + rz * 0.64), Math.floor(cx + 2), Math.floor(cz + rz * 0.72), 'stone_ledge', upperStepH, true);
    } else {
      setRect(Math.floor(cx - 2), Math.floor(cz - rz - 3), Math.floor(cx + 2), Math.floor(cz - rz - 1), 'stone_ledge', midH, true);
      setRect(Math.floor(cx - 2), Math.floor(cz - rz * 0.72), Math.floor(cx + 2), Math.floor(cz - rz * 0.64), 'stone_ledge', upperStepH, true);
    }
  };

  const paintAlpineRidge = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    surf: SurfaceType,
    height: number,
    seed: number,
  ) => {
    for (let tz = z0 - 6; tz <= z1 + 6; tz++) {
      const wEast = Math.round(Math.sin(tz * 0.13 + seed) * 4.5 + Math.cos(tz * 0.25) * 2.0);
      for (let tx = x0 - 6; tx <= x1 + 6; tx++) {
        const wNorth = Math.round(Math.sin(tx * 0.11 + seed) * 4.5 + Math.cos(tx * 0.23 - seed) * 2.5);
        const wSouth = Math.round(Math.cos(tx * 0.12 - seed) * 3.5);
        if (tx >= x0 && tx <= x1 + wEast && tz >= z0 + wNorth && tz <= z1 + wSouth) {
          setTile(tx, tz, (tx * 11 + tz * 7) % 6 === 0 ? 'snow_hill' : surf, height, true);
        }
      }
    }
  };

  return { tiles, setTile, setRect, paintDecoratedCourtyard, paintAlpineRidge };
}
