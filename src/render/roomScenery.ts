import * as THREE from 'three';
import { createNpcTexture } from '../assets/mobSprites';
import { houseResidents, type House } from '../sim/interiors';

const CAMERA_YAW = Math.PI / 4;
const CAMERA_HORIZ_DIST = Math.hypot(10.5, 10.5);
const VERTICAL_SPRITE_SCALE = 1 / (CAMERA_HORIZ_DIST / Math.hypot(14.2, CAMERA_HORIZ_DIST));

export function createRoomScenery(h: House): THREE.Group {
  const group = new THREE.Group();
  const tile = new THREE.BoxGeometry(1, 1, 1);
  const byColor = new Map<string, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  const outlines:THREE.Matrix4[]=[];
  const add = (x: number, y: number, z: number, w: number, height: number, d: number, color: string) => {
    transform.position.set(x, y, z);
    transform.scale.set(w, height, d);
    transform.updateMatrix();
    let bucket = byColor.get(color);
    if (!bucket) {
      bucket = [];
      byColor.set(color, bucket);
    }
    bucket.push(transform.matrix.clone());
    if(y>.05 && Math.min(w,height,d)>.10){
      transform.scale.set(w+.046,height+.04,d+.046);
      transform.updateMatrix();
      outlines.push(transform.matrix.clone());
    }
  };
  const ink = '#46383e';
  const timber = '#764a3b';
  const red = h.id.includes('apothecary') ? '#2f855a' : h.id.includes('orrery') ? '#553c9a' : h.id.includes('brine') ? '#2c7a7b' : '#a84f41';
  const plaster = h.id.includes('orrery') ? '#d8d2e8' : h.id.includes('brine') ? '#d9eeea' : '#e7cf9d';
  const gold = '#d5a75f';
  const floors =
    h.floor === 'alien_turf' ? ['#494063','#594d72','#383452'] : h.floor === 'town_plaza'
      ? ['#918b76', '#a19a82', '#aba58c']
      : h.floor === 'kiln_clay'
        ? ['#8b6758', '#997462', '#835f54']
        : h.floor === 'saltstone'
          ? ['#76a69c', '#84b5aa', '#6a988e']
          : h.floor === 'dusk_slate'
            ? ['#574d69', '#645978', '#4c435c']
            : ['#aa8055', '#9f7451', '#ba9166'];

  for (let z = 1; z < h.depth - 1; z++) {
    for (let x = 1; x < h.width - 1; x++) {
      add(x + 0.5, -0.09, z + 0.5, 0.99, 0.18, 0.99, floors[(x + z * 3 + Math.floor(x / 2)) % 3]);
    }
  }
  // Cutaway north and west walls keep the exit and all shop counters in view.
  add(h.width / 2, 1.05, 0.96, h.width - 1.8, 2.1, 0.18, plaster);
  add(0.96, 1.05, h.depth / 2, 0.18, 2.1, h.depth - 1.8, plaster);
  for (const y of [0.18, 1.86, 2.14]) {
    add(h.width / 2, y, 0.96, h.width - 1.6, 0.13, 0.27, timber);
    add(0.96, y, h.depth / 2, 0.27, 0.13, h.depth - 1.6, timber);
  }
  for (let x = 1.1; x < h.width - 1; x += 2.45) {
    add(x, 1.05, 1, 0.12, 2.15, 0.25, red);
    add(x + 0.8, 1.15, 1.08, 1.14, 0.91, 0.08, '#e7b56d');
    for (let j = -1; j <= 1; j++) add(x + 0.8 + j * 0.38, 1.15, 1.14, 0.05, 0.96, 0.06, timber);
    add(x + 0.8, 1.16, 1.14, 1.15, 0.06, 0.06, timber);
  }
  const cx = h.width / 2;
  add(cx, 0.012, h.depth - 3.5, 2.36, 0.024, 4.2, red);
  for (const dx of [-1.04, 1.04]) add(cx + dx, 0.03, h.depth - 3.5, 0.071, 0.025, 4.15, gold);
  add(cx, 0.035, h.depth - 1.35, 1.9, 0.07, 0.55, timber);
  for (const f of h.fixtures) {
    const x = f.x;
    const z = f.z;
    const w = f.w * 2;
    const d = f.d * 2;
    if (f.type === 'table' || f.type === 'bed') {
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) add(x + a * w * 0.38, 0.26, z + b * d * 0.33, 0.11, 0.52, 0.11, timber);
      }
      add(x, 0.57, z, w, 0.16, d, timber);
      if (f.type === 'bed') {
        add(x, 0.71, z, w * 0.91, 0.17, d * 0.91, '#565f70');
        add(x - 0.63, 0.82, z, 0.48, 0.1, d * 0.72, plaster);
        add(x + 0.43, 0.82, z, w * 0.52, 0.1, d * 0.9, red);
      } else {
        add(x, 0.7, z, w * 0.66, 0.04, d * 0.45, '#e6cf9f');
        add(x + w * 0.29, 0.76, z, 0.19, 0.19, 0.18, '#506a66');
      }
    } else if (f.type === 'hearth') {
      add(x, 0.68, z, w, 1.36, d, '#8c6960');
      add(x, 0.46, z + f.d, 0.98, 0.68, 0.09, ink);
      for (let i = 0; i < 5; i++) {
        add(x - 0.36 + i * 0.18, 0.33 + Math.sin(i) * 0.06, z + f.d + 0.06, 0.16, 0.27 + 0.11 * (i % 2), 0.11, i % 2 ? gold : '#d36743');
      }
      add(x, 1.63, z, w * 0.52, 0.65, d * 0.71, '#655552');
    } else if (f.type === 'anvil') {
      add(x, 0.32, z, w * 0.66, 0.64, d * 0.87, timber);
      add(x, 0.86, z, w * 0.5, 0.46, d * 0.81, ink);
      add(x, 1.08, z, w, 0.22, d, '#59616a');
    } else {
      for (const side of [-1, 1]) add(x + side * (f.w - 0.055), 0.99, z, 0.11, 1.98, d, timber);
      for (let i = 0; i < 3; i++) {
        add(x, 0.27 + i * 0.72, z, w, 0.1, d, timber);
        for (let j = 0; j < 4; j++) {
          add(x - f.w * 0.7 + j * w * 0.19, 0.52 + i * 0.67, z + 0.08, w * 0.13, 0.43, d * 0.63, [red, '#56827a', '#c4a16e', ink][(i + j) % 4]);
        }
      }
    }
  }
  for (const [color, matrices] of byColor) {
    const mesh = new THREE.InstancedMesh(tile, new THREE.MeshLambertMaterial({ color }), matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  const inkBatch=new THREE.InstancedMesh(tile,new THREE.MeshBasicMaterial({color:0x11151d,side:THREE.BackSide}),outlines.length);
  outlines.forEach((matrix,i)=>inkBatch.setMatrixAt(i,matrix));
  group.add(inkBatch);

  // Render the residents in the room.
  for (const npc of houseResidents(h)) {
    const tex = createNpcTexture(npc);
    const w = npc.child ? .92 : npc.resident==='golem' ? 1.55 : 1.32;
    const spriteH = w * (44 / 36) * VERTICAL_SPRITE_SCALE;
    const geo = new THREE.PlaneGeometry(w, spriteH);
    geo.translate(0, spriteH / 2, 0);
    const npcMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
    npcMesh.position.set(npc.x, 0, npc.z);
    npcMesh.rotation.y = CAMERA_YAW;
    group.add(npcMesh);

    const shGeo = new THREE.CircleGeometry(0.36, 12);
    shGeo.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    sh.position.set(npc.x, 0.02, npc.z);
    group.add(sh);
  }
  return group;
}
