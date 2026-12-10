import * as THREE from 'three';
import type { MapProp } from '../sim/types';

/**
 * Animated landmark props: the giant hot dog causeway guards (src/sim/hotDogGate.ts) and the
 * Dusk Orrery's golden bell (src/sim/goldenBell.ts). Materials and geometries are created once and
 * shared; silhouette parts carry a shared back-face ink outline, and the scene keeps each model
 * inside its prop chunk.
 */

let shared: ReturnType<typeof createShared> | null = null;

function createShared() {
  const lambert = (color: string, emissive?: string) => new THREE.MeshLambertMaterial(emissive ? { color, emissive } : { color });
  return {
    sausage: lambert('#b8502f'),
    sausageDark: lambert('#8c3a26'),
    bun: lambert('#dba45c'),
    bunLight: lambert('#f8d890'),
    mustard: lambert('#f2d02c'),
    eyeWhite: new THREE.MeshBasicMaterial({ color: '#fffbe8' }),
    ink: new THREE.MeshBasicMaterial({ color: '#11151d' }),
    outline: new THREE.MeshBasicMaterial({ color: '#11151d', side: THREE.BackSide }),
    steel: lambert('#c9d2dc', '#2b3038'),
    steelDark: lambert('#6c7682'),
    plume: lambert('#d8332a'),
    leather: lambert('#5e3818'),
    gold: lambert('#ffd23c', '#5a3c06'),
    bellGold: lambert('#f2bd3a', '#4a3004'),
    bellDark: lambert('#a8741c'),
    frameWood: lambert('#3e2c4f'),
    frameTrim: lambert('#8f83b8'),
    stone: lambert('#6b5d7e'),
    star: new THREE.MeshBasicMaterial({ color: '#ecd18a' }),
    // Guard parts (local space, the guard faces +z).
    leg: new THREE.BoxGeometry(0.46, 0.95, 0.5),
    boot: new THREE.BoxGeometry(0.56, 0.32, 0.72),
    bunSide: new THREE.BoxGeometry(0.42, 2.7, 1.12),
    bunBack: new THREE.BoxGeometry(1.5, 2.7, 0.36),
    body: new THREE.CylinderGeometry(0.6, 0.62, 3.0, 10),
    cap: new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    zig: new THREE.BoxGeometry(0.62, 0.13, 0.08),
    eye: new THREE.BoxGeometry(0.24, 0.24, 0.06),
    pupil: new THREE.BoxGeometry(0.11, 0.13, 0.04),
    brow: new THREE.BoxGeometry(0.32, 0.08, 0.05),
    mouth: new THREE.BoxGeometry(0.42, 0.07, 0.05),
    helm: new THREE.CylinderGeometry(0.66, 0.7, 0.42, 10),
    helmRim: new THREE.BoxGeometry(1.5, 0.1, 1.5),
    plumeGeo: new THREE.BoxGeometry(0.16, 0.56, 0.8),
    arm: new THREE.CylinderGeometry(0.17, 0.17, 0.95, 6),
    hilt: new THREE.BoxGeometry(0.14, 0.14, 0.62),
    pommel: new THREE.BoxGeometry(0.22, 0.22, 0.22),
    guardBar: new THREE.BoxGeometry(0.95, 0.14, 0.16),
    blade: new THREE.BoxGeometry(0.1, 0.32, 3.4),
    bladeTip: new THREE.ConeGeometry(0.17, 0.5, 4),
    // Bell frame and bell.
    post: new THREE.BoxGeometry(0.46, 5.4, 0.46),
    beam: new THREE.BoxGeometry(5.0, 0.46, 0.62),
    beamCap: new THREE.BoxGeometry(5.5, 0.18, 0.86),
    footing: new THREE.BoxGeometry(5.4, 0.3, 2.2),
    brace: new THREE.BoxGeometry(0.22, 1.5, 0.22),
    starGeo: new THREE.OctahedronGeometry(0.28, 0),
    bell: new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.02), new THREE.Vector2(0.42, 0.02), new THREE.Vector2(0.55, -0.25), new THREE.Vector2(0.62, -0.85),
      new THREE.Vector2(0.78, -1.45), new THREE.Vector2(1.08, -1.88), new THREE.Vector2(1.3, -2.1), new THREE.Vector2(1.22, -2.2),
    ].reverse(), 14), // bottom to top, so the faces point outward
    lip: new THREE.TorusGeometry(1.24, 0.09, 6, 16),
    crown: new THREE.TorusGeometry(0.22, 0.07, 6, 10),
    clapper: new THREE.SphereGeometry(0.24, 8, 6),
    rope: new THREE.BoxGeometry(0.07, 1.1, 0.07),
  };
}

function parts() {
  shared ??= createShared();
  return shared;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** A black outline shell: the same shared geometry, slightly larger, drawn back faces only. */
function inked(m: THREE.Mesh, scale = 1.08): THREE.Mesh {
  const shell = new THREE.Mesh(m.geometry, parts().outline);
  shell.scale.setScalar(scale);
  m.add(shell);
  return m;
}

export interface GateGuardVisual {
  root: THREE.Group;
  arm: THREE.Group;
  baseZ: number;
  closedRotation: number;
  /** -1 for the north guard, +1 for the south guard: the side he steps aside to. */
  outward: number;
}

/** A blocky giant hot dog (about 2.7 hero heights) in a bun, with a helmet and a big sword. */
export function buildHotDogGuard(prop: MapProp): GateGuardVisual {
  const p = parts();
  const root = new THREE.Group();
  root.position.set(prop.x, prop.baseY, prop.z);
  const closedRotation = prop.rotationY ?? 0;
  root.rotation.y = closedRotation;
  for (const sx of [-0.36, 0.36]) {
    inked(mesh(p.leg, p.sausageDark, sx, 0.48, 0, root));
    inked(mesh(p.boot, p.leather, sx, 0.16, 0.08, root));
  }
  // The bun cradles the frank from behind and at both sides.
  for (const sx of [-0.78, 0.78]) inked(mesh(p.bunSide, p.bun, sx, 2.25, -0.12, root), 1.06);
  inked(mesh(p.bunBack, p.bunLight, 0, 2.25, -0.62, root), 1.06);
  inked(mesh(p.body, p.sausage, 0, 2.45, 0, root), 1.05);
  inked(mesh(p.cap, p.sausage, 0, 3.95, 0, root), 1.06);
  // A mustard zig-zag down the belly.
  for (let i = 0; i < 4; i++) {
    const zig = mesh(p.zig, p.mustard, 0, 1.4 + i * 0.36, 0.6, root);
    zig.rotation.z = i % 2 ? 0.55 : -0.55;
  }
  // A scowling face.
  for (const sx of [-0.22, 0.22]) {
    mesh(p.eye, p.eyeWhite, sx, 3.48, 0.6, root);
    mesh(p.pupil, p.ink, sx * 0.9, 3.45, 0.64, root);
    const brow = mesh(p.brow, p.ink, sx, 3.66, 0.62, root);
    brow.rotation.z = sx > 0 ? 0.42 : -0.42;
  }
  mesh(p.mouth, p.ink, 0, 3.16, 0.6, root);
  // Steel helmet with a ketchup-red crest.
  inked(mesh(p.helm, p.steel, 0, 4.18, 0, root));
  inked(mesh(p.helmRim, p.steelDark, 0, 3.98, 0, root), 1.06);
  inked(mesh(p.plumeGeo, p.plume, 0, 4.62, -0.05, root), 1.12);
  // Off hand rests on the bun.
  const off = inked(mesh(p.arm, p.sausageDark, 0, 2.5, 0.2, root), 1.15);
  off.rotation.z = 0.5;
  // The sword arm swings from the shoulder on the side that faces east while the gate is shut.
  const side = Math.cos(closedRotation) >= 0 ? 1 : -1;
  off.position.x = -side * 0.98;
  off.rotation.z = side * 0.5;
  const arm = new THREE.Group();
  arm.position.set(side * 0.98, 2.75, 0.1);
  root.add(arm);
  const upper = inked(mesh(p.arm, p.sausageDark, 0, -0.1, 0.32, arm), 1.15);
  upper.rotation.x = Math.PI / 2;
  mesh(p.pommel, p.gold, 0, 0, 0.62, arm);
  mesh(p.hilt, p.leather, 0, 0, 0.98, arm);
  inked(mesh(p.guardBar, p.gold, 0, 0, 1.3, arm), 1.14);
  inked(mesh(p.blade, p.steel, 0, 0, 3.05, arm), 1.25);
  const tip = mesh(p.bladeTip, p.steel, 0, 0, 4.98, arm);
  tip.rotation.x = Math.PI / 2;
  const visual = { root, arm, baseZ: prop.z, closedRotation, outward: side > 0 ? -1 : 1 };
  poseHotDogGuard(visual, 0);
  return visual;
}

/** 0: facing his partner with the swords crossed over the causeway. 1: stepped aside, facing east, sword raised. */
export function poseHotDogGuard(v: GateGuardVisual, open: number): void {
  const t = open * open * (3 - 2 * open);
  v.root.rotation.y = v.closedRotation + (Math.PI / 2 - v.closedRotation) * t;
  v.root.position.z = v.baseZ + v.outward * 0.5 * t;
  v.arm.rotation.x = -0.36 + (-Math.PI / 2 + 0.08 + 0.36) * t;
}

/** A golden bell under a star-trimmed frame. Rock the returned pivot about x. */
export function buildGoldenBell(prop: MapProp): { root: THREE.Group; pivot: THREE.Group } {
  const p = parts();
  const root = new THREE.Group();
  root.position.set(prop.x, prop.baseY, prop.z);
  root.rotation.y = prop.rotationY ?? 0;
  inked(mesh(p.footing, p.stone, 0, 0.15, 0, root), 1.04);
  for (const sx of [-2.1, 2.1]) {
    inked(mesh(p.post, p.frameWood, sx, 2.98, 0, root), 1.1);
    for (const dz of [-0.55, 0.55]) {
      const brace = inked(mesh(p.brace, p.frameWood, sx, 0.95, dz, root), 1.15);
      brace.rotation.x = dz > 0 ? -0.5 : 0.5;
    }
    mesh(p.starGeo, p.star, sx, 6.25, 0, root);
  }
  inked(mesh(p.beam, p.frameWood, 0, 5.62, 0, root), 1.05);
  inked(mesh(p.beamCap, p.frameTrim, 0, 5.94, 0, root), 1.05);
  mesh(p.starGeo, p.star, 0, 6.3, 0, root);
  const pivot = new THREE.Group();
  pivot.position.set(0, 5.4, 0);
  root.add(pivot);
  mesh(p.crown, p.bellDark, 0, 0.12, 0, pivot);
  // The outline shell's back faces also darken the bell's open mouth from below.
  inked(mesh(p.bell, p.bellGold, 0, -0.06, 0, pivot), 1.05);
  const lip = inked(mesh(p.lip, p.bellDark, 0, -2.2, 0, pivot), 1.04);
  lip.rotation.x = Math.PI / 2;
  mesh(p.rope, p.leather, 0, -1.25, 0, pivot);
  mesh(p.clapper, p.bellDark, 0, -1.9, 0, pivot);
  return { root, pivot };
}
