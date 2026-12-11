// How flat pixel sprites stand up to face the fixed 45-degree camera.

export const CAMERA_YAW = Math.PI / 4;
const CAMERA_HORIZ_DIST = Math.hypot(10.5, 10.5);
const CAMERA_COS_PITCH = CAMERA_HORIZ_DIST / Math.hypot(14.2, CAMERA_HORIZ_DIST);
/** The camera looks down, so a sprite is drawn this much taller to keep its on-screen proportions. */
export const VERTICAL_SPRITE_SCALE = 1 / CAMERA_COS_PITCH;
