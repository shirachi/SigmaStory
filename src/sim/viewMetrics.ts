// Default camera framing, shared by the renderer (src/render/camera.ts) and by skills sized to the screen.
// Plain numbers only, so the simulation never imports Three.js.

/** Orthographic frustum height in world units at the default zoom. */
export const BASE_FRUSTUM_HEIGHT = 12.2;
/** Camera offset from its target: a true 45° isometric view. */
export const CAMERA_OFFSET_XYZ = [10.5, 14.2, 10.5] as const;
/** Aspect ratio used when a skill is sized to "the screen". */
export const REFERENCE_ASPECT = 16 / 9;

/**
 * Ground radius whose circle covers `coverage` (0..1) of the default view.
 * A ground circle of radius R projects to an ellipse of R by R·sin(pitch) on the orthographic screen,
 * and the screen is BASE_FRUSTUM_HEIGHT tall and BASE_FRUSTUM_HEIGHT·aspect wide.
 */
export function screenCoverRadius(coverage: number, aspect = REFERENCE_ASPECT): number {
  const [ox, oy, oz] = CAMERA_OFFSET_XYZ;
  const sinPitch = oy / Math.hypot(ox, oy, oz);
  const screenArea = BASE_FRUSTUM_HEIGHT * BASE_FRUSTUM_HEIGHT * aspect;
  return Math.sqrt((coverage * screenArea) / (Math.PI * sinPitch));
}
