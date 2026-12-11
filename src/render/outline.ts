// The black outline every chunky 3D prop wears: the same mesh, slightly larger and inside out.
import * as THREE from 'three';
// Three.js settles draw-order ties by which material was made first, so this one is made after the courtyard's.
import './courtyardArt';

export const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.BackSide });

export function addBlackOutline(mesh: THREE.Mesh, tx = 1.07, ty = 1.06, tz = 1.07): void {
  const outline = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  outline.scale.set(tx, ty, tz);
  mesh.add(outline);
}
