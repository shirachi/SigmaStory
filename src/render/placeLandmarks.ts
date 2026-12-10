import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapProp, PropKind } from '../sim/types';

// Vertex-coloured, merged models for the landmark places (ice shrine, Mason's Tower, Saltwatch).
// Like courtyardArt and regionalBuildings, each prop becomes one geometry that the scene merges into its
// prop chunk with a black outline shell, so a place costs no extra materials or draw calls.
// The tower is the exception: it is too tall for the chunk window, so scene.ts mounts it on its own.

const SUPPORTED = new Set<PropKind>(['ice_shrine', 'cobble_tower', 'watchtower', 'outpost_tent']);
const cache = new Map<string, THREE.BufferGeometry>();

type Parts = THREE.BufferGeometry[];

function painter(parts: Parts) {
  const add = (src: THREE.BufferGeometry, x: number, y: number, z: number, color: string, rotX = 0, rotZ = 0, rotY = 0) => {
    const geo = src.index ? src.toNonIndexed() : src;
    geo.deleteAttribute('uv');
    geo.rotateX(rotX).rotateZ(rotZ).rotateY(rotY).translate(x, y, z);
    const rgb = new THREE.Color(color), values = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    geo.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(geo);
  };
  return {
    add,
    box: (x: number, y: number, z: number, w: number, h: number, d: number, c: string, rotX = 0, rotZ = 0, rotY = 0) =>
      add(new THREE.BoxGeometry(w, h, d), x, y, z, c, rotX, rotZ, rotY),
    round: (x: number, y: number, z: number, top: number, bottom: number, h: number, c: string, sides = 8) =>
      add(new THREE.CylinderGeometry(top, bottom, h, sides), x, y, z, c),
    cone: (x: number, y: number, z: number, r: number, h: number, c: string, sides = 6, flip = false, rotY = 0) =>
      add(new THREE.ConeGeometry(r, h, sides), x, y, z, c, flip ? Math.PI : 0, 0, rotY),
    /** A solid gable: triangle `2*halfW` wide and `rise` tall (base at y), running `length` along Z. */
    gable: (x: number, y: number, z: number, halfW: number, rise: number, length: number, c: string, rotY = 0) =>
      add(gableGeometry(halfW, rise, length), x, y, z, c, 0, 0, rotY),
  };
}

// Thin sloped slabs vanish under the merged outline shell (it is scaled about the model's centre), so
// roofs are solid prisms.
function gableGeometry(halfW: number, rise: number, length: number): THREE.BufferGeometry {
  const f = length / 2;
  const v = (x: number, y: number, z: number) => [x, y, z];
  const A = v(-halfW, 0, f), B = v(halfW, 0, f), C = v(0, rise, f);
  const D = v(-halfW, 0, -f), E = v(halfW, 0, -f), F = v(0, rise, -f);
  const tris = [A, B, C, E, D, F, B, E, F, B, F, C, D, A, C, D, C, F, A, D, E, A, E, B];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geo.computeVertexNormals();
  return geo;
}

/** A modest pillared temple of pale ice-stone: a gabled hall facing +Z with a crystal finial. */
function iceShrine(p: ReturnType<typeof painter>, w: number, d: number, h: number): void {
  const { box, round, cone, gable } = p;
  const stone = '#93abbd', ice = '#d3e9f4', pale = '#eef8fc', trim = '#a8cde2', deep = '#3e6a8a', glow = '#9be7ff';
  box(0, 0.25, 0, w * 2 + 0.6, 0.5, d * 2 + 0.6, stone);
  box(0, 0.12, d + 0.85, 3.4, 0.24, 1.1, stone);
  box(0, 0.36, d + 0.5, 3.0, 0.22, 0.7, trim);
  const wallH = h * 0.56;
  box(0, 0.5 + wallH / 2, -0.2, w * 2 - 0.9, wallH, d * 2 - 1.1, ice);
  // Portico: four columns under an architrave, with a dark doorway between the middle pair.
  for (const x of [-(w - 0.65), -w * 0.34, w * 0.34, w - 0.65]) {
    round(x, 0.5 + wallH / 2, d - 0.42, 0.27, 0.32, wallH, pale, 8);
    box(x, 0.58, d - 0.42, 0.78, 0.16, 0.78, trim);
    box(x, 0.5 + wallH - 0.08, d - 0.42, 0.76, 0.18, 0.76, trim);
  }
  box(0, 0.5 + wallH + 0.2, d - 0.42, w * 2 - 0.1, 0.4, 0.86, trim);
  box(0, 0.5 + wallH * 0.42, d - 0.7, 1.5, wallH * 0.84, 0.12, deep);
  box(0, 0.5 + wallH * 0.86, d - 0.66, 1.8, 0.16, 0.16, pale);
  for (const x of [-0.82, 0.82]) box(x, 0.5 + wallH * 0.43, d - 0.66, 0.14, wallH * 0.86, 0.16, pale);
  // Side windows of frosted glass.
  for (const side of [-1, 1]) for (const z of [-d * 0.45, d * 0.15]) {
    box(side * (w - 0.44), 0.5 + wallH * 0.58, z, 0.1, 0.9, 0.7, glow);
    box(side * (w - 0.42), 0.5 + wallH * 0.58, z, 0.1, 1.05, 0.12, pale);
  }
  // Gabled roof, ridge running front to back, with an ice pediment and a glowing oculus over the portico.
  const top = 0.5 + wallH + 0.4, rise = h - top - 0.2;
  box(0, top - 0.06, 0, w * 2 + 0.5, 0.16, d * 2 + 0.5, trim);
  gable(0, top, 0, w + 0.35, rise, d * 2 + 0.6, pale);
  gable(0, top + 0.05, d + 0.32, w - 0.2, rise - 0.5, 0.08, ice);
  box(0, top + rise * 0.38, d + 0.38, 0.62, 0.62, 0.06, glow);
  box(0, top + rise + 0.04, 0, 0.3, 0.16, d * 2 + 0.7, trim);
  const peak = top + rise;
  cone(0, peak + 0.9, d * 0.55, 0.42, 1.7, glow, 5);
  cone(0, peak + 0.25, d * 0.55, 0.62, 0.6, trim, 5);
  // Icicles along the architrave.
  for (let i = 0; i < 7; i++) cone(-w + 0.7 + i * (w * 2 - 1.4) / 6, 0.5 + wallH - 0.1 - (i % 3) * 0.05, d - 0.02, 0.11, 0.42 + (i % 3) * 0.12, pale, 4, true);
}

/** A cobblestone tower about six storeys of houses tall, banded every few metres, with a crenellated top. */
function cobbleTower(p: ReturnType<typeof painter>, w: number, h: number): void {
  const { box, round, cone } = p;
  const stones = ['#80776e', '#8b8278', '#776e66'], band = '#5a524b', dark = '#24201f', roof = '#7a3b2e', lit = '#ffcf6b';
  round(0, 0.3, 0, w + 0.45, w + 0.6, 0.6, band, 10);
  const shaftTop = h - 5.2;
  const segments = Math.round((shaftTop - 0.6) / 2.4);
  const segH = (shaftTop - 0.6) / segments;
  for (let i = 0; i < segments; i++) {
    const r0 = w - (i / segments) * 0.45, r1 = w - ((i + 1) / segments) * 0.45;
    round(0, 0.6 + segH * (i + 0.5), 0, r1, r0, segH, stones[i % 3], 10);
    if (i % 3 === 2) round(0, 0.6 + segH * (i + 1), 0, r1 + 0.16, r1 + 0.16, 0.24, band, 10);
    // Arrow slits on alternating faces, a few of them lit from within.
    const a = (i % 4) * (Math.PI / 2) + (i % 2) * Math.PI / 4;
    const rr = (r0 + r1) / 2 - 0.02;
    box(Math.sin(a) * rr, 0.6 + segH * (i + 0.5), Math.cos(a) * rr, 0.34, 0.8, 0.12, i % 5 === 3 ? lit : dark, 0, 0, a);    // Proud cobbles break up each course so the shaft reads as stacked fieldstone.
    for (let k = 0; k < 5; k++) {
      const b = a + 0.9 + k * 1.13 + (i % 3) * 0.4;
      const y = 0.6 + segH * (i + 0.2 + ((k * 37) % 7) / 10);
      box(Math.sin(b) * (rr + 0.04), y, Math.cos(b) * (rr + 0.04), 0.58, 0.3, 0.1, stones[(i + k + 1) % 3], 0, 0, b);
    }
  }
  // Door with a stone lintel, facing +Z.
  box(0, 1.35, w - 0.02, 1.2, 1.9, 0.2, dark);
  box(0, 2.42, w + 0.04, 1.6, 0.26, 0.26, band);
  for (const x of [-0.72, 0.72]) box(x, 1.35, w + 0.02, 0.22, 2.0, 0.24, band);
  // Parapet, merlons, a conical cap and a pennant.
  const topR = w - 0.45;
  round(0, shaftTop + 0.3, 0, topR + 0.45, topR + 0.2, 0.6, band, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    box(Math.sin(a) * (topR + 0.3), shaftTop + 0.95, Math.cos(a) * (topR + 0.3), 0.5, 0.7, 0.4, stones[i % 3], 0, 0, a);
  }
  round(0, shaftTop + 1.0, 0, topR, topR, 0.8, stones[1], 10);
  box(0, shaftTop + 1.2, topR - 0.02, 0.5, 0.6, 0.1, lit);
  cone(0, shaftTop + 3.4, 0, topR + 0.55, 3.6, roof, 10);
  round(0, h - 0.5, 0, 0.05, 0.05, 1.2, dark, 4);
  box(0.36, h - 0.25, 0, 0.62, 0.34, 0.04, '#c8433a');
}

/** A timber watchtower: splayed legs, cross braces, a ladder, a railed platform and a lamp under the roof. */
function watchtower(p: ReturnType<typeof painter>, w: number, h: number): void {
  const { box, cone } = p;
  const timber = '#6e4d34', dark = '#4a3322', plank = '#9a7650', roof = '#33566b', lamp = '#ffe39a', salt = '#d9e8e1';
  const deck = h * 0.74, leg = w - 0.3;
  box(0, 0.1, 0, w * 2 + 0.4, 0.2, w * 2 + 0.4, salt);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(sx * leg, deck / 2, sz * leg, 0.34, deck, 0.34, timber, sz * 0.05, -sx * 0.05);
  }
  for (const y of [deck * 0.3, deck * 0.66]) {
    for (const sz of [-1, 1]) box(0, y, sz * leg, leg * 2, 0.16, 0.16, dark);
    for (const sx of [-1, 1]) box(sx * leg, y, 0, 0.16, 0.16, leg * 2, dark);
  }
  for (const sz of [-1, 1]) box(0, deck * 0.48, sz * leg, leg * 2.6, 0.14, 0.12, dark, 0, 0.6);
  for (const sx of [-1, 1]) box(sx * leg, deck * 0.48, 0, 0.12, 0.14, leg * 2.6, dark, 0.6);
  // Ladder up the front (+Z) face.
  for (const x of [-0.32, 0.32]) box(x, deck / 2, leg + 0.32, 0.1, deck, 0.1, timber);
  for (let y = 0.5; y < deck; y += 0.55) box(0, y, leg + 0.32, 0.64, 0.07, 0.08, plank);
  // Platform, railings and a pyramid roof over a signal lamp.
  box(0, deck, 0, w * 2 + 0.5, 0.26, w * 2 + 0.5, plank);
  for (const s of [-1, 1]) {
    box(0, deck + 0.55, s * (w + 0.2), w * 2 + 0.5, 0.1, 0.1, timber);
    box(s * (w + 0.2), deck + 0.55, 0, 0.1, 0.1, w * 2 + 0.5, timber);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (w + 0.2), deck + 1.2, sz * (w + 0.2), 0.16, 2.4, 0.16, timber);
  box(0, deck + 0.75, 0, 0.5, 0.5, 0.5, lamp);
  box(0, deck + 0.42, 0, 0.7, 0.14, 0.7, dark);
  cone(0, deck + 2.95, 0, w * 1.75, 1.6, roof, 4, false, Math.PI / 4);
  box(0, h - 0.1, 0, 0.12, 0.6, 0.12, dark);
}

/** A canvas A-frame tent, ridge along local X, with a striped hem and an open dark flap. */
function tent(p: ReturnType<typeof painter>, w: number, d: number, h: number): void {
  const { box, gable } = p;
  const canvas = '#d9c9a3', stripe = '#33566b', pole = '#5a3f2a';
  gable(0, 0, 0, d, h, w * 2, canvas, Math.PI / 2);
  gable(0, 0, 0, d + 0.06, h * 0.16, w * 2 + 0.04, stripe, Math.PI / 2);
  box(w + 0.03, h * 0.3, 0, 0.04, h * 0.6, d * 0.6, '#3b3226');
  for (const x of [-w - 0.05, w + 0.05]) box(x, h / 2 + 0.1, 0, 0.1, h + 0.2, 0.1, pole);
}

export function placeLandmarkGeometry(prop: MapProp): THREE.BufferGeometry | undefined {
  if (!SUPPORTED.has(prop.kind)) return undefined;
  const { kind, halfWidth: w, halfDepth: d, height: h } = prop;
  const key = [kind, w, d, h].join('/');
  let model = cache.get(key);
  if (!model) {
    const parts: Parts = [];
    const p = painter(parts);
    if (kind === 'ice_shrine') iceShrine(p, w, d, h);
    else if (kind === 'cobble_tower') cobbleTower(p, w, h);
    else if (kind === 'watchtower') watchtower(p, w, h);
    else tent(p, w, d, h);
    model = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    cache.set(key, model);
  }
  return model.clone().rotateY(prop.rotationY ?? 0).translate(prop.x, prop.baseY, prop.z);
}

/** Props too tall for the 16×16 chunk window: the scene mounts them in their own frustum-culled group. */
export const isTallLandmark = (prop: MapProp): boolean => prop.kind === 'cobble_tower';
