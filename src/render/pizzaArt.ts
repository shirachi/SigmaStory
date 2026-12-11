import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapProp } from '../sim/types';

/**
 * Pizza Outpost props (src/sim/pizzaOutpost.ts) as vertex-coloured geometry. The scene merges them with the
 * courtyard art into one draw call per chunk and adds the black outline, so they cost almost nothing.
 */

const crust = '#c98a44', crustDark = '#9a5c28', cheese = '#f2c94c', sauce = '#c8452e', pepperoni = '#a8322a';
const wood = '#7a5232', woodDark = '#4f3420', canvasRed = '#c8453a', canvasWhite = '#f1e6cf', patch = '#8fa86a', rope = '#d9c69a';
const SUPPORTED = new Set(['pizza_hut', 'pizza_tent', 'pizza_camp_post', 'pizza_lookout']);
const cache = new Map<string, THREE.BufferGeometry>();

function variantOf(prop: MapProp): number {
  let h = 0;
  for (let i = 0; i < prop.id.length; i++) h = (h * 31 + prop.id.charCodeAt(i)) >>> 0;
  return h % 3;
}

function model(kind: string, w: number, d: number, h: number, variant: number): THREE.BufferGeometry | undefined {
  const parts: THREE.BufferGeometry[] = [];
  const piece = (g: THREE.BufferGeometry, x: number, y: number, z: number, color: string, rx = 0, ry = 0, rz = 0) => {
    const tris = g.index ? g.toNonIndexed() : g;
    tris.deleteAttribute('uv');
    tris.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const rgb = new THREE.Color(color), colors = new Float32Array(tris.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    tris.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(tris);
  };
  const box = (x: number, y: number, z: number, a: number, b: number, c: number, color: string, rx = 0, ry = 0, rz = 0) =>
    piece(new THREE.BoxGeometry(a, b, c), x, y, z, color, rx, ry, rz);
  const cyl = (x: number, y: number, z: number, top: number, bottom: number, height: number, color: string, sides = 10) =>
    piece(new THREE.CylinderGeometry(top, bottom, height, sides), x, y, z, color);

  if (kind === 'pizza_hut') {
    // A round crust-timber hut under a pizza roof: sauce ring, cheese, pepperoni and a crust rim.
    // The collision square turns with the door, so the round wall sits between its edges and corners.
    const r = Math.min(w, d) * 1.18, wall = h * 0.5;
    cyl(0, wall / 2, 0, r, r * 1.04, wall, crust, 12);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      box(Math.sin(a) * r * 1.01, wall / 2, Math.cos(a) * r * 1.01, 0.12, wall, 0.12, crustDark, 0, a);
    }
    box(0, wall * 0.42, r * 0.98, 0.78, wall * 0.84, 0.14, woodDark);
    box(0, wall * 0.86, r * 1.0, 0.98, 0.12, 0.18, wood);
    // A boarded-over hole where something bit through the wall.
    box(-r * 0.62, wall * 0.55, r * 0.72, 0.62, 0.14, 0.1, patch, 0, -0.75, 0.3);
    box(-r * 0.62, wall * 0.42, r * 0.72, 0.62, 0.14, 0.1, patch, 0, -0.75, -0.2);
    const roofR = r * 1.32, rise = h - wall;
    cyl(0, wall + 0.04, 0, roofR + 0.08, roofR + 0.08, 0.18, crustDark, 14);
    piece(new THREE.ConeGeometry(roofR, rise, 14), 0, wall + rise / 2 + 0.1, 0, cheese);
    piece(new THREE.TorusGeometry(roofR, 0.17, 6, 18), 0, wall + 0.16, 0, crust, Math.PI / 2);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3, t = i % 2 ? 0.42 : 0.68;
      const x = Math.sin(a) * roofR * (1 - t), z = Math.cos(a) * roofR * (1 - t), y = wall + 0.1 + rise * t + 0.03;
      piece(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 8), x, y, z, i === 3 ? sauce : pepperoni, Math.atan2(roofR, rise) * Math.cos(a), 0, -Math.atan2(roofR, rise) * Math.sin(a));
    }
    // A scorched missing wedge of roof.
    piece(new THREE.CylinderGeometry(0.02, roofR * 0.55, 0.06, 4, 1, false, 0, Math.PI / 3), 0, wall + rise * 0.4, 0, '#3a2a22', 0.6, 2.4);
  } else if (kind === 'pizza_tent') {
    // A torn checkered-cloth A-frame. Variants: one side caved in, a snapped pole, or a ripped flap.
    const half = w * 0.95, ridge = h * 0.92, lean = Math.atan2(half, ridge);
    const slope = Math.hypot(half, ridge);
    for (const side of [-1, 1]) {
      const caved = variant === 0 && side > 0;
      const tilt = caved ? Math.atan2(half * .67, ridge) : lean;
      for (let s = 0; s < 4; s++) {
        const z = -d * 0.85 + (s + 0.5) * (d * 1.7 / 4);
        const color = (s + (side > 0 ? 1 : 0)) % 2 ? canvasWhite : canvasRed;
        const len = caved ? Math.hypot(half * .67, ridge) : slope;
        box(side * Math.sin(tilt) * len / 2, ridge - Math.cos(tilt) * len / 2, z, 0.06, len, d * 1.7 / 4, color, 0, 0, side * tilt);
      }
    }
    // Ridge pole, front and back poles.
    const poleH = variant === 1 ? ridge * 0.55 : ridge;
    box(0, poleH, 0, 0.1, 0.1, d * 1.9, woodDark);
    box(0, poleH / 2, d * 0.9, 0.1, poleH, 0.1, wood);
    box(0, ridge / 2, -d * 0.9, 0.1, ridge, 0.1, wood);
    if (variant === 1) box(0.35, 0.06, d * 1.05, 0.08, 0.08, ridge * 0.5, wood, 0, 0.6);
    if (variant === 2) box(half * 0.55, ridge * 0.25, d * 0.95, half * 0.7, ridge * 0.4, 0.04, canvasWhite, 0.35, 0, 0.5);
    // Guy ropes and pegs.
    for (const side of [-1, 1]) {
      box(side * (half + 0.4), 0.08, d * 0.7, 0.08, 0.16, 0.08, woodDark);
      box(side * (half + 0.4), 0.08, -d * 0.7, 0.08, 0.16, 0.08, woodDark);
    }
    box(0, 0.03, 0, half * 2.1, 0.04, d * 1.75, '#a8875a');
  } else if (kind === 'pizza_camp_post') {
    // The camp post: a tall pole, a crossbar with a hanging board, and a big pizza slice standard on top.
    box(0, h * 0.45, 0, 0.26, h * 0.9, 0.26, wood);
    box(0, 0.12, 0, 0.7, 0.24, 0.7, woodDark);
    box(0, h * 0.62, 0, 1.6, 0.14, 0.16, woodDark);
    box(0, h * 0.5, 0.06, 1.2, 0.62, 0.08, '#ead9b0');
    for (const sx of [-0.52, 0.52]) box(sx, h * 0.585, 0.06, 0.04, 0.22, 0.04, rope);
    box(-0.2, h * 0.52, 0.11, 0.5, 0.08, 0.02, sauce);
    box(0.1, h * 0.46, 0.11, 0.7, 0.08, 0.02, woodDark);
    // Slice standard: a wedge of cheese pointing down, crust on top.
    const sliceY = h * 0.98;
    piece(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 6, 1, false, -Math.PI / 6, Math.PI / 3), 0, sliceY, 0, cheese, Math.PI / 2, 0, Math.PI);
    box(0, sliceY + 0.82, 0, 1.0, 0.24, 0.18, crust);
    for (const [x, y] of [[-0.18, 0.42], [0.16, 0.2], [0, -0.2]] as const) piece(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 8), x, sliceY + y, 0.08, pepperoni, Math.PI / 2);
    box(0.62, h * 0.82, 0, 0.9, 0.42, 0.04, canvasRed);
  } else if (kind === 'pizza_lookout') {
    // The archers' lookout: four posts, braced, a railed deck, a ladder and a pizza-roof canopy.
    const deck = h, s = Math.min(w, d) * 0.82;
    for (const [x, z] of [[-s, -s], [s, -s], [-s, s], [s, s]] as const) box(x, deck / 2, z, 0.24, deck, 0.24, wood);
    for (const z of [-s, s]) box(0, deck * 0.45, z, s * 2.3, 0.1, 0.1, woodDark, 0, 0, 0.62);
    for (const x of [-s, s]) box(x, deck * 0.45, 0, 0.1, 0.1, s * 2.3, woodDark, 0.62);
    box(0, deck - 0.1, 0, s * 2.4, 0.2, s * 2.4, '#8a6240');
    for (const z of [-s * 1.15, s * 1.15]) box(0, deck + 0.45, z, s * 2.4, 0.1, 0.08, woodDark);
    for (const x of [-s * 1.15, s * 1.15]) box(x, deck + 0.45, 0, 0.08, 0.1, s * 2.4, woodDark);
    for (const [x, z] of [[-s, -s], [s, -s], [-s, s], [s, s]] as const) box(x * 1.15, deck + 1.3, z * 1.15, 0.12, 2.6, 0.12, wood);
    piece(new THREE.ConeGeometry(s * 1.75, 0.9, 4), 0, deck + 3.0, 0, cheese, 0, Math.PI / 4);
    piece(new THREE.TorusGeometry(s * 1.3, 0.12, 5, 4), 0, deck + 2.58, 0, crust, Math.PI / 2, Math.PI / 4);
    for (const [x, z] of [[0.4, 0.3], [-0.5, 0.1], [0.1, -0.5]] as const) piece(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8), x, deck + 2.95, z, pepperoni);
    // Ladder up the south face.
    for (const x of [-0.32, 0.32]) box(x, deck / 2, s * 1.3, 0.08, deck + 0.4, 0.08, woodDark, -0.12);
    for (let i = 0; i < 6; i++) box(0, 0.35 + i * (deck / 6), s * 1.26 + i * 0.045, 0.64, 0.06, 0.07, wood);
    box(0, deck + 3.7, 0, 0.06, 1.0, 0.06, woodDark);
    box(0.32, deck + 4.0, 0, 0.6, 0.34, 0.03, canvasRed);
  } else return undefined;

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged ?? undefined;
}

export function pizzaPropGeometry(prop: MapProp): THREE.BufferGeometry | undefined {
  if (!SUPPORTED.has(prop.kind)) return undefined;
  const variant = prop.kind === 'pizza_tent' ? variantOf(prop) : 0;
  const key = [prop.kind, prop.halfWidth, prop.halfDepth, prop.height, variant].join('/');
  let geo = cache.get(key);
  if (!geo) {
    geo = model(prop.kind, prop.halfWidth, prop.halfDepth, prop.height, variant);
    if (!geo) return undefined;
    cache.set(key, geo);
  }
  const placed = geo.clone();
  if (prop.rotationY) placed.rotateY(prop.rotationY);
  placed.translate(prop.x, prop.baseY, prop.z);
  return placed;
}
