// Crates, stalls, fences, signs and other street furniture.
import { MapProp } from '../../sim/types';
import { VERTICAL_SPRITE_SCALE } from '../billboard';
import { addBlackOutline } from '../outline';
import { PropKit, PropWorld } from './propKit';
import * as THREE from 'three';

export function buildTownFurnitureProp(prop: MapProp, propsGroup: THREE.Group, kit: PropKit, pi: number, world: PropWorld): boolean {
  const {
    crateMat, barrelMats, barkMat, pillarStoneMat, houseRoofMat, awningBlueMat, awningGoldMat, awningGreenMat,
    darkTimberMat, warmWindowMat, forgeGlowMat, waterMat, brazierFireMat, awningRedMat, parchmentMat, ironBandMat,
    flowerColors, pillarShaftGeo, pillarCapGeo, fencePostGeo, fenceRailGeo, lanternGeo, lanternMat, signGeo,
    signMat, addBillboardProp,
  } = kit;
  switch (prop.kind) {
    case 'crate': {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(prop.halfWidth * 2, prop.height, prop.halfDepth * 2), crateMat);
      mesh.position.set(prop.x, prop.baseY + prop.height / 2, prop.z);
      mesh.rotation.y = prop.rotationY ?? 0.35;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      addBlackOutline(mesh, 1.08, 1.07, 1.08);
      propsGroup.add(mesh);
      break;
    }
    case 'barrel': {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(prop.halfWidth * 0.92, prop.halfWidth, prop.height, 10), barrelMats);
      mesh.position.set(prop.x, prop.baseY + prop.height / 2, prop.z);
      mesh.castShadow = true;
      addBlackOutline(mesh, 1.08, 1.06, 1.08);
      propsGroup.add(mesh);
      break;
    }
    case 'stall': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.76, 1.12), crateMat);
      counter.position.y = 0.38;
      addBlackOutline(counter, 1.06, 1.08, 1.06);
      g.add(counter);
      for (const px0 of [-0.9, 0.9]) {
        const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
        post.position.set(px0, 1.05, -0.42);
        post.scale.set(0.75, 1.4, 0.75);
        g.add(post);
      }
      const awningMat = pi % 3 === 0 ? houseRoofMat : pi % 3 === 1 ? awningBlueMat : awningGreenMat;
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.38), awningMat);
      awning.position.y = 1.68;
      awning.rotation.x = 0.14;
      addBlackOutline(awning, 1.05, 1.2, 1.05);
      g.add(awning);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.1, 0.14), awningGoldMat);
      trim.position.set(0, 1.54, 0.68);
      g.add(trim);
      propsGroup.add(g);
      break;
    }
    case 'fountain': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.22, 0.54, 8), pillarStoneMat);
      basin.position.y = 0.27;
      addBlackOutline(basin, 1.06, 1.1, 1.06);
      g.add(basin);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.58, 8), waterMat);
      water.position.y = 0.29;
      g.add(water);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.38, 6), pillarStoneMat);
      spire.position.y = 0.82;
      addBlackOutline(spire, 1.12, 1.06, 1.12);
      g.add(spire);
      const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.24, 0.24, 8), pillarStoneMat);
      topBowl.position.y = 1.45;
      addBlackOutline(topBowl, 1.1, 1.12, 1.1);
      g.add(topBowl);
      propsGroup.add(g);
      break;
    }
    case 'brazier': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 0.85, 6), pillarStoneMat);
      bowl.position.y = 0.42;
      addBlackOutline(bowl, 1.1, 1.06, 1.1);
      g.add(bowl);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brazierFireMat);
      flame.position.y = 1.05;
      g.add(flame);
      propsGroup.add(g);
      break;
    }
    case 'fence_h':
    case 'fence_v': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      if (prop.kind === 'fence_v') g.rotation.y = Math.PI / 2;
      for (const fx of [-0.78, 0.78]) {
        const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
        post.position.set(fx, 0.48, 0);
        post.castShadow = true;
        addBlackOutline(post, 1.15, 1.06, 1.15);
        g.add(post);
      }
      for (const fy of [0.34, 0.72]) {
        const rail = new THREE.Mesh(fenceRailGeo, crateMat);
        rail.position.set(0, fy, 0);
        addBlackOutline(rail, 1.03, 1.18, 1.2);
        g.add(rail);
      }
      propsGroup.add(g);
      break;
    }
    case 'pillar': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const shaft = new THREE.Mesh(pillarShaftGeo, pillarStoneMat);
      shaft.position.y = 0.88;
      shaft.castShadow = true;
      addBlackOutline(shaft, 1.1, 1.04, 1.1);
      g.add(shaft);
      const cap = new THREE.Mesh(pillarCapGeo, pillarStoneMat);
      cap.position.y = 1.82;
      addBlackOutline(cap, 1.08, 1.14, 1.08);
      g.add(cap);
      propsGroup.add(g);
      break;
    }
    case 'dummy': {
      const uprightH = 1.6 * VERTICAL_SPRITE_SCALE;
      const dGeo = new THREE.PlaneGeometry(1.15, uprightH);
      dGeo.translate(0, uprightH / 2, 0);
      const dMat = new THREE.MeshBasicMaterial({ map: world.tiles.dummy, transparent: true, alphaTest: 0.5 });
      const mesh = addBillboardProp(propsGroup, prop, dGeo, dMat, 0.85);
      world.dummies.visuals.set(prop.id, {
        mesh,
        material: dMat,
        baseX: prop.x,
        baseY: prop.baseY,
        baseZ: prop.z,
        knockX: 0,
        knockZ: 0,
        bendZ: 0,
        bendVelZ: 0,
        bendX: 0,
        bendVelX: 0,
        flashTimer: 0,
      });
      break;
    }
    case 'lantern':
      addBillboardProp(propsGroup, prop, lanternGeo, lanternMat, 0.55);
      break;
    case 'signpost':
      addBillboardProp(propsGroup, prop, signGeo, signMat, 0.65);
      break;
    case 'food_stand': {
      // Bustling RPG Street-Food Stand with striped red/gold awning, steaming grill & food bowls!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.3), crateMat);
      counter.position.y = 0.42;
      counter.castShadow = true;
      addBlackOutline(counter, 1.05, 1.08, 1.06);
      g.add(counter);
      // Glowing charcoal grill & skewers on top of counter
      const grill = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.55), ironBandMat);
      grill.position.set(-0.45, 0.9, 0);
      g.add(grill);
      const coals = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.4), forgeGlowMat);
      coals.position.set(-0.45, 0.96, 0);
      g.add(coals);
      for (const bx of [0.35, 0.72]) {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.16, 7), parchmentMat);
        bowl.position.set(bx, 0.93, 0.12);
        g.add(bowl);
      }
      for (const px0 of [-1.05, 1.05]) {
        const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
        post.position.set(px0, 1.2, -0.5);
        post.scale.set(0.8, 1.65, 0.8);
        g.add(post);
      }
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.24, 1.6), awningRedMat);
      awning.position.set(0, 2.02, 0);
      awning.rotation.x = 0.16;
      awning.castShadow = true;
      addBlackOutline(awning, 1.04, 1.18, 1.05);
      g.add(awning);
      for (const sx of [-0.75, 0, 0.75]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 1.62), awningGoldMat);
        stripe.position.set(sx, 2.03, 0);
        stripe.rotation.x = 0.16;
        g.add(stripe);
      }
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), warmWindowMat);
      lamp.position.set(0.95, 1.62, 0.62);
      g.add(lamp);
      propsGroup.add(g);
      break;
    }
    case 'flower_cart': {
      // Charming Wooden Town Flower Cart overflowing with pixel blossoms!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.52, 1.05), crateMat);
      bed.position.y = 0.56;
      bed.castShadow = true;
      addBlackOutline(bed, 1.06, 1.08, 1.06);
      g.add(bed);
      for (const wz of [-0.55, 0.55]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8), darkTimberMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0, 0.32, wz);
        addBlackOutline(wheel, 1.08, 1.12, 1.08);
        g.add(wheel);
      }
      for (let f = 0; f < 6; f++) {
        const fx = -0.58 + (f % 3) * 0.56;
        const fz = f < 3 ? -0.22 : 0.22;
        const bouquet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), flowerColors[(pi + f) % flowerColors.length]);
        bouquet.position.set(fx, 0.94, fz);
        addBlackOutline(bouquet, 1.12, 1.12, 1.12);
        g.add(bouquet);
      }
      propsGroup.add(g);
      break;
    }
    case 'bulletin_board': {
      // Interactive Town Guild Notice Board with roof canopy & pinned quest parchments!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      for (const px0 of [-0.88, 0.88]) {
        const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
        post.position.set(px0, 0.95, 0);
        post.scale.set(0.9, 1.9, 0.9);
        addBlackOutline(post, 1.12, 1.04, 1.12);
        g.add(post);
      }
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.05, 0.18), crateMat);
      board.position.y = 1.25;
      board.castShadow = true;
      addBlackOutline(board, 1.04, 1.06, 1.2);
      g.add(board);
      for (const [nx, ny] of [[-0.48, 1.4], [0.05, 1.32], [0.48, 1.15], [-0.24, 1.02]]) {
        const note = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.22), parchmentMat);
        note.position.set(nx, ny, 0.02);
        g.add(note);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.65), houseRoofMat);
      roof.position.y = 1.92;
      addBlackOutline(roof, 1.04, 1.18, 1.1);
      g.add(roof);
      propsGroup.add(g);
      break;
    }
    case 'campfire': {
      // Cozy Stone-Ringed Campfire (thaws frostbite & restores HP nearby!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      for (let s = 0; s < 7; s++) {
        const a = (s / 7) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), pillarStoneMat);
        st.position.set(Math.cos(a) * 0.52, 0.12, Math.sin(a) * 0.52);
        g.add(st);
      }
      for (const ry of [0.4, -0.7, 1.3]) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6), barkMat);
        lg.rotation.z = Math.PI / 2;
        lg.rotation.y = ry;
        lg.position.y = 0.14;
        g.add(lg);
      }
      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), brazierFireMat);
      outerFlame.position.y = 0.45;
      g.add(outerFlame);
      const innerFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), warmWindowMat);
      innerFlame.position.y = 0.42;
      g.add(innerFlame);
      propsGroup.add(g);
      break;
    }
    case 'fishing_pier': {
      // Weathered Timber Fishing Dock with Mooring Posts & Lantern!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 3.4), crateMat);
      deck.position.y = 0.28;
      deck.receiveShadow = true;
      addBlackOutline(deck, 1.03, 1.18, 1.03);
      g.add(deck);
      for (const [px0, pz0] of [[-1.15, -1.45], [1.15, -1.45], [-1.15, 1.45], [1.15, 1.45]]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 6), darkTimberMat);
        piling.position.set(px0, 0.48, pz0);
        addBlackOutline(piling, 1.15, 1.05, 1.15);
        g.add(piling);
      }
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), warmWindowMat);
      lamp.position.set(1.15, 1.2, 1.45);
      g.add(lamp);
      propsGroup.add(g);
      break;
    }
    default: return false;
  }
  return true;
}
