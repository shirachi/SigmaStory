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
  const ice = h.style === 'ice_shrine', tower = h.style === 'cobble_tower';
  const ink = '#46383e';
  const timber = ice ? '#7fa3bd' : tower ? '#5a524b' : '#764a3b';
  const red = ice ? '#3e6a8a' : tower ? '#7a3b2e' : h.id.includes('apothecary') ? '#2f855a' : h.id.includes('orrery') ? '#553c9a' : h.id.includes('brine') ? '#2c7a7b' : '#a84f41';
  const plaster = ice ? '#dceef7' : tower ? '#8b8278' : h.id.includes('orrery') ? '#d8d2e8' : h.id.includes('brine') ? '#d9eeea' : '#e7cf9d';
  const gold = ice ? '#9be7ff' : '#d5a75f';
  const pane = ice ? '#bff0ff' : tower ? '#2b2522' : '#e7b56d';
  const floors =
    ice ? ['#b9d4e3', '#c8e0ec', '#a9c7d9'] : tower ? ['#6f675f', '#7b7369', '#655e57'] : h.floor === 'alien_turf' ? ['#494063','#594d72','#383452'] : h.floor === 'town_plaza'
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
    add(x + 0.8, 1.15, 1.08, 1.14, 0.91, 0.08, pane);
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
    } else if (f.type === 'pillar') {
      add(x, 0.12, z, w * 1.45, 0.24, d * 1.45, timber);
      add(x, 1.7, z, w, 3.2, d, plaster);
      add(x, 3.36, z, w * 1.4, 0.24, d * 1.4, timber);
      if (ice) for (const a of [-1, 1]) add(x + a * w * 0.56, 2.2, z + 0.1, 0.12, 0.7, 0.12, gold);
    } else if (f.type === 'altar') {
      add(x, 0.18, z, w + 0.5, 0.36, d + 0.5, timber);
      add(x, 0.7, z, w, 0.7, d, plaster);
      add(x, 1.08, z, w + 0.2, 0.08, d + 0.2, red);
      add(x, 1.55, z, 0.42, 0.85, 0.42, gold);
      for (const a of [-1, 1]) add(x + a * 0.36, 1.32, z, 0.22, 0.4, 0.22, gold);
    } else if (f.type === 'wall') {
      add(x, 1.05, z, w, 2.1, d, plaster);
      add(x, 2.14, z, w + 0.1, 0.13, d + 0.12, timber);
      add(x, 0.18, z, w + 0.06, 0.13, d + 0.1, timber);
    } else if (f.type === 'stair') {
      // A spiral stair round a stone newel, climbing out of sight toward the upper floors.
      add(x, 1.8, z, 0.4, 3.6, 0.4, timber);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.62, sx = Math.cos(a) * f.w * 0.55, sz = Math.sin(a) * f.d * 0.55;
        add(x + sx, 0.15 + i * 0.28, z + sz, f.w * 1.1, 0.14, 0.62, i % 2 ? plaster : timber);
      }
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
  if (ice) {
    // Frost along the back walls, crystal clusters in the corners and a pale runner up to the altar.
    for (let x = 1.6; x < h.width - 1.4; x += 1.3) add(x, 2.0 - (x * 7 % 3) * 0.12, 1.12, 0.12, 0.3 + (x * 5 % 3) * 0.12, 0.12, '#eef8fc');
    for (let z = 1.6; z < h.depth - 1.4; z += 1.3) add(1.12, 2.0 - (z * 7 % 3) * 0.12, z, 0.12, 0.3 + (z * 5 % 3) * 0.12, 0.12, '#eef8fc');
    for (const [x, z] of [[2, 2], [h.width - 2, 2], [2, h.depth - 2.4], [h.width - 2, h.depth - 2.4]]) {
      add(x, 0.6, z, 0.5, 1.2, 0.5, gold);
      add(x + 0.42, 0.38, z + 0.2, 0.32, 0.76, 0.32, '#d3e9f4');
      add(x - 0.3, 0.3, z + 0.34, 0.26, 0.6, 0.26, '#d3e9f4');
    }
    add(h.width / 2, 0.014, h.depth / 2, 1.6, 0.028, h.depth - 8, '#e6f4fb');
  } else if (tower) {
    // Iron torch brackets and loose rubble round the foot of the stair.
    for (const [x, z] of [[3, 1.2], [h.width - 3, 1.2], [1.2, 5], [1.2, h.depth - 4]]) {
      add(x, 1.5, z, 0.12, 0.5, 0.12, ink);
      add(x, 1.85, z, 0.22, 0.26, 0.22, '#ffb347');
    }
    for (let i = 0; i < 7; i++) add(4 + (i * 37 % 7), 0.1, 9 + (i * 23 % 4), 0.3, 0.2, 0.26, i % 2 ? '#6f675f' : '#8b8278');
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
    // Tagged so the scene can show only the residents standing in the room right now (encounters).
    npcMesh.userData.npcId = npc.id;
    group.add(npcMesh);

    const shGeo = new THREE.CircleGeometry(0.36, 12);
    shGeo.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    sh.position.set(npc.x, 0.02, npc.z);
    sh.userData.npcId = npc.id;
    group.add(sh);
  }
  return group;
}
