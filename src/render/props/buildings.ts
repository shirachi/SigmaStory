// Havenbrook's houses, shops and public buildings.
import { MapProp } from '../../sim/types';
import { addBlackOutline } from '../outline';
import { PropKit } from './propKit';
import * as THREE from 'three';

export function buildBuildingProp(prop: MapProp, propsGroup: THREE.Group, kit: PropKit): boolean {
  const {
    bushLeafMat, pillarStoneMat, houseWallMat, houseRoofMat, innRoofMat, slateRoofMat, hallRoofMat, awningBlueMat,
    awningGreenMat, darkTimberMat, warmWindowMat, forgeGlowMat, goldTrimMat, waterMat, pillarShaftGeo,
    fencePostGeo,
  } = kit;
  switch (prop.kind) {
    case 'house': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.85, 2.5), houseWallMat);
      body.position.y = 0.92;
      body.castShadow = true;
      body.receiveShadow = true;
      addBlackOutline(body, 1.04, 1.04, 1.04);
      g.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 4), houseRoofMat);
      roof.position.y = 2.52;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      addBlackOutline(roof, 1.05, 1.05, 1.05);
      g.add(roof);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.95, 0.48), pillarStoneMat);
      chimney.position.set(0.95, 2.5, -0.55);
      addBlackOutline(chimney, 1.08, 1.06, 1.08);
      g.add(chimney);
      // Glowing cottage windows & timber door
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.1), darkTimberMat);
      door.position.set(0, 0.54, 1.26);
      g.add(door);
      for (const wx of [-0.95, 0.95]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.1), warmWindowMat);
        win.position.set(wx, 1.08, 1.26);
        g.add(win);
      }
      propsGroup.add(g);
      break;
    }
    case 'town_inn': {
      // Grand two-story Timber Tavern & Inn with overhang, glowing windows, balcony & chimney!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.65, 3.2), pillarStoneMat);
      groundFloor.position.y = 0.82;
      groundFloor.castShadow = true;
      groundFloor.receiveShadow = true;
      addBlackOutline(groundFloor, 1.03, 1.04, 1.03);
      g.add(groundFloor);
      const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.55, 3.5), houseWallMat);
      upperFloor.position.y = 2.38;
      upperFloor.castShadow = true;
      addBlackOutline(upperFloor, 1.03, 1.04, 1.03);
      g.add(upperFloor);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.85, 1.7, 4), innRoofMat);
      roof.position.y = 3.98;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      addBlackOutline(roof, 1.04, 1.05, 1.04);
      g.add(roof);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.4, 0.62), pillarStoneMat);
      chimney.position.set(1.5, 3.9, -0.75);
      addBlackOutline(chimney, 1.08, 1.05, 1.08);
      g.add(chimney);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.12), darkTimberMat);
      door.position.set(0, 0.64, 1.62);
      g.add(door);
      for (const wx of [-1.45, 1.45]) {
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.12), warmWindowMat);
        w1.position.set(wx, 0.92, 1.62);
        g.add(w1);
      }
      for (const wx of [-1.5, 0, 1.5]) {
        const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.12), warmWindowMat);
        w2.position.set(wx, 2.4, 1.77);
        g.add(w2);
      }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.14), goldTrimMat);
      sign.position.set(0.9, 1.5, 1.95);
      addBlackOutline(sign, 1.08, 1.1, 1.15);
      g.add(sign);
      propsGroup.add(g);
      break;
    }
    case 'town_smithy': {
      // Stone & Timber Blacksmith Forge with glowing orange hearth, chimney stack & anvil porch!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const workshop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 2.9), pillarStoneMat);
      workshop.position.set(-0.2, 0.95, 0);
      workshop.castShadow = true;
      workshop.receiveShadow = true;
      addBlackOutline(workshop, 1.04, 1.04, 1.04);
      g.add(workshop);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 3.3), slateRoofMat);
      roof.position.set(-0.2, 2.02, 0);
      roof.rotation.z = -0.14;
      roof.castShadow = true;
      addBlackOutline(roof, 1.04, 1.15, 1.04);
      g.add(roof);
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.2, 0.85), pillarStoneMat);
      stack.position.set(-1.35, 1.6, -0.75);
      stack.castShadow = true;
      addBlackOutline(stack, 1.06, 1.03, 1.06);
      g.add(stack);
      const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 0.2), forgeGlowMat);
      hearth.position.set(-0.9, 0.65, 1.46);
      g.add(hearth);
      const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.42), darkTimberMat);
      anvil.position.set(1.25, 0.28, 1.05);
      addBlackOutline(anvil, 1.1, 1.1, 1.1);
      g.add(anvil);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 2.4), darkTimberMat);
      canopy.position.set(1.5, 1.55, 0.25);
      addBlackOutline(canopy, 1.05, 1.2, 1.05);
      g.add(canopy);
      propsGroup.add(g);
      break;
    }
    case 'town_tower': {
      // Tall Stone Watchtower / Mage Guild Spire with pointed royal-blue roof & golden finial!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.6, 3.8, 8), pillarStoneMat);
      base.position.y = 1.9;
      base.castShadow = true;
      base.receiveShadow = true;
      addBlackOutline(base, 1.05, 1.02, 1.05);
      g.add(base);
      const parapet = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.55, 0.48, 8), houseWallMat);
      parapet.position.y = 3.92;
      addBlackOutline(parapet, 1.05, 1.08, 1.05);
      g.add(parapet);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.88, 2.3, 8), slateRoofMat);
      spire.position.y = 5.25;
      spire.castShadow = true;
      addBlackOutline(spire, 1.05, 1.04, 1.05);
      g.add(spire);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldTrimMat);
      finial.position.y = 6.52;
      g.add(finial);
      for (const wy of [1.45, 2.85]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.15), warmWindowMat);
        win.position.set(0, wy, 1.46);
        g.add(win);
      }
      propsGroup.add(g);
      break;
    }
    case 'town_apothecary': {
      // New Building Type #1: Emerald-shingle Apothecary Potion House with glowing green vial sign & herb boxes!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.0, 2.9), houseWallMat);
      body.position.y = 1.0;
      body.castShadow = true;
      body.receiveShadow = true;
      addBlackOutline(body, 1.04, 1.04, 1.04);
      g.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 1.65, 4), awningGreenMat);
      roof.position.y = 2.82;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      addBlackOutline(roof, 1.05, 1.05, 1.05);
      g.add(roof);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.16), new THREE.MeshBasicMaterial({ color: '#51cf66' }));
      sign.position.set(0, 1.72, 1.54);
      addBlackOutline(sign, 1.1, 1.1, 1.2);
      g.add(sign);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.2, 0.12), darkTimberMat);
      door.position.set(0, 0.62, 1.48);
      g.add(door);
      for (const wx of [-1.18, 1.18]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.12), warmWindowMat);
        win.position.set(wx, 1.12, 1.48);
        g.add(win);
        const herb = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.34), bushLeafMat);
        herb.position.set(wx, 0.76, 1.62);
        g.add(herb);
      }
      propsGroup.add(g);
      break;
    }
    case 'town_library': {
      // New Building Type #2: Grand Two-Story Town Library & Clockhouse with teal-slate spire & stained glass!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const lower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 3.2), pillarStoneMat);
      lower.position.y = 1.1;
      lower.castShadow = true;
      lower.receiveShadow = true;
      addBlackOutline(lower, 1.03, 1.03, 1.03);
      g.add(lower);
      const belfry = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.2), houseWallMat);
      belfry.position.y = 2.95;
      belfry.castShadow = true;
      addBlackOutline(belfry, 1.04, 1.04, 1.04);
      g.add(belfry);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.85, 4), awningBlueMat);
      spire.position.y = 4.62;
      spire.rotation.y = Math.PI / 4;
      spire.castShadow = true;
      addBlackOutline(spire, 1.05, 1.05, 1.05);
      g.add(spire);
      const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 10), goldTrimMat);
      clock.rotation.x = Math.PI / 2;
      clock.position.set(0, 2.95, 1.16);
      g.add(clock);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.38, 0.12), darkTimberMat);
      door.position.set(0, 0.7, 1.63);
      g.add(door);
      for (const wx of [-1.42, 1.42]) {
        const stained = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.92, 0.12), new THREE.MeshBasicMaterial({ color: '#74c0fc' }));
        stained.position.set(wx, 1.18, 1.63);
        g.add(stained);
      }
      propsGroup.add(g);
      break;
    }
    case 'town_hall': {
      // Grand Havenbrook Guild Hall / Town Hall with twin columns, vaulted slate roof & gold crest!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const hallBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.5, 3.6), houseWallMat);
      hallBody.position.y = 1.25;
      hallBody.castShadow = true;
      hallBody.receiveShadow = true;
      addBlackOutline(hallBody, 1.03, 1.03, 1.03);
      g.add(hallBody);
      const hallRoof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 1.95, 4), hallRoofMat);
      hallRoof.position.y = 3.45;
      hallRoof.rotation.y = Math.PI / 4;
      hallRoof.castShadow = true;
      addBlackOutline(hallRoof, 1.04, 1.04, 1.04);
      g.add(hallRoof);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.2), goldTrimMat);
      crest.position.set(0, 2.15, 1.84);
      addBlackOutline(crest, 1.08, 1.08, 1.2);
      g.add(crest);
      for (const cx0 of [-1.45, 1.45]) {
        const col = new THREE.Mesh(pillarShaftGeo, pillarStoneMat);
        col.position.set(cx0, 1.0, 2.05);
        col.scale.set(0.95, 1.15, 0.95);
        addBlackOutline(col, 1.1, 1.04, 1.1);
        g.add(col);
      }
      const grandDoor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, 0.15), darkTimberMat);
      grandDoor.position.set(0, 0.78, 1.82);
      g.add(grandDoor);
      propsGroup.add(g);
      break;
    }
    case 'town_well': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.68, 8), pillarStoneMat);
      rim.position.y = 0.34;
      rim.castShadow = true;
      addBlackOutline(rim, 1.08, 1.08, 1.08);
      g.add(rim);
      const wellWater = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.62, 8), waterMat);
      wellWater.position.y = 0.36;
      g.add(wellWater);
      for (const px0 of [-0.62, 0.62]) {
        const post = new THREE.Mesh(fencePostGeo, darkTimberMat);
        post.position.set(px0, 1.1, 0);
        post.scale.set(0.9, 1.45, 0.9);
        addBlackOutline(post, 1.12, 1.05, 1.12);
        g.add(post);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.72, 4), houseRoofMat);
      roof.position.y = 2.02;
      roof.rotation.y = Math.PI / 4;
      addBlackOutline(roof, 1.07, 1.08, 1.07);
      g.add(roof);
      propsGroup.add(g);
      break;
    }
    case 'town_arch': {
      // Grand Stone Welcome Archway (walk-through center!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      for (const sx of [-1.75, 1.75]) {
        const col = new THREE.Mesh(pillarShaftGeo, pillarStoneMat);
        col.position.set(sx, 1.25, 0);
        col.scale.set(1.2, 1.45, 1.2);
        col.castShadow = true;
        addBlackOutline(col, 1.08, 1.04, 1.08);
        g.add(col);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, 0.85), pillarStoneMat);
      lintel.position.set(0, 2.75, 0);
      lintel.castShadow = true;
      addBlackOutline(lintel, 1.04, 1.12, 1.08);
      g.add(lintel);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.92), goldTrimMat);
      crest.position.set(0, 2.8, 0);
      g.add(crest);
      const hangingLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), warmWindowMat);
      hangingLamp.position.set(0, 2.25, 0);
      g.add(hangingLamp);
      propsGroup.add(g);
      break;
    }
    default: return false;
  }
  return true;
}
