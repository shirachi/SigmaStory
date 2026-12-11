export const BASE_FRUSTUM_HEIGHT = 12.2;
export const CAMERA_OFFSET_XYZ = [10.5, 14.2, 10.5] as const;
export const REFERENCE_ASPECT = 16 / 9;

export function screenCoverRadius(coverage: number, aspect = REFERENCE_ASPECT): number {
  const [ox, oy, oz] = CAMERA_OFFSET_XYZ;
  const sinPitch = oy / Math.hypot(ox, oy, oz);
  const screenArea = BASE_FRUSTUM_HEIGHT * BASE_FRUSTUM_HEIGHT * aspect;
  return Math.sqrt((coverage * screenArea) / (Math.PI * sinPitch));
}
