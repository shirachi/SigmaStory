import * as THREE from 'three';
import './courtyardArt';

export const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.BackSide });

export function addBlackOutline(mesh: THREE.Mesh, tx = 1.07, ty = 1.06, tz = 1.07): void {
  const outline = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  outline.scale.set(tx, ty, tz);
  mesh.add(outline);
}
