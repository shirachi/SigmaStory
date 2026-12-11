// Shrines, chests, windmills, statues and the training ground's armory.
import { MapProp } from '../../sim/types';
import { addBlackOutline } from '../outline';
import { buildGoldenBell } from '../placeProps';
import { PropKit, PropWorld } from './propKit';
import * as THREE from 'three';

export function buildMonumentProp(prop: MapProp, propsGroup: THREE.Group, kit: PropKit, pi: number, world: PropWorld): boolean {
  const {
    crateMat, pillarStoneMat, skyRockMat, houseWallMat, houseRoofMat, awningBlueMat, awningGreenMat,
    darkTimberMat, warmWindowMat, goldTrimMat, alienNeonCyanMat, awningRedMat, shrineGlowMat, toriiRedMat,
    sailMat, brassMat, ironBandMat, plateMats, bladeMat, visorMat, standPostGeo, standBaseGeo, standArmGeo,
    breastplateGeo, pauldronGeo, tassetGeo, helmGeo, visorGeo, plumeGeo, rackPostGeo, rackBarGeo, rackBladeGeo,
    rackGuardGeo, rackHaftGeo, rackTipGeo,
  } = kit;
  switch (prop.kind) {
    case 'golden_bell': {
      const bell = buildGoldenBell(prop);
      world.ambience.swingingBells.push(bell.pivot);
      propsGroup.add(bell.root);
      break;
    }
    case 'healing_shrine': {
      // Glowing Sanctuary Healing Shrine (Interactive [E] Full HP/MP + Debuff Cleanse + Aura!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.05, 0.42, 8), pillarStoneMat);
      base.position.y = 0.21;
      base.castShadow = true;
      addBlackOutline(base, 1.06, 1.1, 1.06);
      g.add(base);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.9, 6), pillarStoneMat);
      ped.position.y = 0.82;
      addBlackOutline(ped, 1.08, 1.06, 1.08);
      g.add(ped);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), shrineGlowMat);
      crystal.position.y = 1.85;
      crystal.scale.set(0.85, 1.45, 0.85);
      addBlackOutline(crystal, 1.12, 1.08, 1.12);
      g.add(crystal);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 6, 14), goldTrimMat);
      halo.position.y = 1.85;
      halo.rotation.x = Math.PI / 2 - 0.2;
      g.add(halo);
      world.ambience.floatingCrystals.push({ mesh: crystal, baseY: 1.85, phase: pi * 0.7 });
      propsGroup.add(g);
      break;
    }
    case 'treasure_chest': {
      // Interactive RPG Golden-Banded Treasure Chest (lid animates open when looted!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.74), darkTimberMat);
      body.position.y = 0.26;
      body.castShadow = true;
      addBlackOutline(body, 1.07, 1.08, 1.08);
      g.add(body);
      for (const bx of [-0.36, 0.36]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.54, 0.78), goldTrimMat);
        band.position.set(bx, 0.27, 0);
        g.add(band);
      }
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), goldTrimMat);
      clasp.position.set(0, 0.44, 0.39);
      g.add(clasp);
      // Hinged lid pivot at rear top edge
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.52, -0.37);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.26, 0.76), crateMat);
      lid.position.set(0, 0.12, 0.37);
      addBlackOutline(lid, 1.06, 1.12, 1.07);
      lidPivot.add(lid);
      const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.78), goldTrimMat);
      lidTrim.position.set(0, 0.23, 0.37);
      lidPivot.add(lidTrim);
      g.add(lidPivot);
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), warmWindowMat);
      glow.position.set(0, 1.12, 0);
      g.add(glow);
      world.ambience.floatingCrystals.push({ mesh: glow, baseY: 1.12, phase: pi * 1.1 });
      world.ambience.chestVisuals.set(prop.id, { lidPivot, glow, opened: false });
      propsGroup.add(g);
      break;
    }
    case 'windmill': {
      // Iconic Rotating RPG Wooden Windmill Tower!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.65, 5.0, 8), houseWallMat);
      tower.position.y = 2.5;
      tower.castShadow = true;
      tower.receiveShadow = true;
      addBlackOutline(tower, 1.04, 1.02, 1.04);
      g.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.45, 8), houseRoofMat);
      cap.position.y = 5.65;
      cap.castShadow = true;
      addBlackOutline(cap, 1.05, 1.06, 1.05);
      g.add(cap);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.18), darkTimberMat);
      door.position.set(0, 0.65, 1.54);
      g.add(door);
      // 4-Blade Rotating Sail Hub!
      const hub = new THREE.Group();
      hub.position.set(0, 4.35, 1.32);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 6), darkTimberMat);
      axle.rotation.x = Math.PI / 2;
      hub.add(axle);
      for (let b = 0; b < 4; b++) {
        const arm = new THREE.Group();
        arm.rotation.z = (b * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.12), darkTimberMat);
        spar.position.set(0, 1.42, 0.12);
        arm.add(spar);
        const canvasSail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.15, 0.06), sailMat);
        canvasSail.position.set(0.38, 1.55, 0.14);
        addBlackOutline(canvasSail, 1.08, 1.03, 1.4);
        arm.add(canvasSail);
        hub.add(arm);
      }
      world.ambience.windmillSails.push(hub);
      g.add(hub);
      propsGroup.add(g);
      break;
    }
    case 'banner_pole': {
      // Tall Royal Town Pennant Banner Pole!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.3, 6), darkTimberMat);
      pole.position.y = 1.65;
      pole.castShadow = true;
      addBlackOutline(pole, 1.25, 1.02, 1.25);
      g.add(pole);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), goldTrimMat);
      finial.position.y = 3.42;
      g.add(finial);
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), darkTimberMat);
      crossbar.position.set(0.38, 2.95, 0);
      g.add(crossbar);
      const flagMat = pi % 3 === 0 ? awningBlueMat : pi % 3 === 1 ? awningRedMat : awningGreenMat;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.45, 0.07), flagMat);
      flag.position.set(0.42, 2.18, 0);
      addBlackOutline(flag, 1.06, 1.04, 1.5);
      g.add(flag);
      const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.09), goldTrimMat);
      emblem.position.set(0.42, 2.28, 0);
      g.add(emblem);
      propsGroup.add(g);
      break;
    }
    case 'armor_stand': {
      // Training-ground armor stand: timber cross on a plinth wearing a full suit.
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const plate = plateMats[pi % plateMats.length];
      const base = new THREE.Mesh(standBaseGeo, darkTimberMat);
      base.position.y = 0.06;
      addBlackOutline(base, 1.06, 1.3, 1.06);
      g.add(base);
      const post = new THREE.Mesh(standPostGeo, darkTimberMat);
      post.position.y = 0.95;
      post.castShadow = true;
      addBlackOutline(post, 1.3, 1.02, 1.3);
      g.add(post);
      const arm = new THREE.Mesh(standArmGeo, darkTimberMat);
      arm.position.y = 1.62;
      g.add(arm);
      const chest = new THREE.Mesh(breastplateGeo, plate);
      chest.position.y = 1.3;
      chest.castShadow = true;
      addBlackOutline(chest, 1.07, 1.05, 1.1);
      g.add(chest);
      for (const side of [-1, 1]) {
        const pauldron = new THREE.Mesh(pauldronGeo, plate);
        pauldron.position.set(side * 0.44, 1.62, 0);
        addBlackOutline(pauldron, 1.1, 1.15, 1.08);
        g.add(pauldron);
      }
      const tasset = new THREE.Mesh(tassetGeo, pi % 3 === 2 ? darkTimberMat : plate);
      tasset.position.y = 0.84;
      addBlackOutline(tasset, 1.06, 1.12, 1.08);
      g.add(tasset);
      const belt = new THREE.Mesh(visorGeo, goldTrimMat);
      belt.scale.set(2.1, 1, 9.5);
      belt.position.y = 0.98;
      g.add(belt);
      const helm = new THREE.Mesh(helmGeo, plate);
      helm.position.y = 1.96;
      helm.castShadow = true;
      addBlackOutline(helm, 1.08, 1.07, 1.08);
      g.add(helm);
      const visor = new THREE.Mesh(visorGeo, visorMat);
      visor.position.set(0, 1.98, 0.2);
      g.add(visor);
      if (pi % 3 !== 2) {
        const plume = new THREE.Mesh(plumeGeo, pi % 3 === 0 ? awningRedMat : awningBlueMat);
        plume.position.y = 2.3;
        addBlackOutline(plume, 1.2, 1.08, 1.08);
        g.add(plume);
      }
      propsGroup.add(g);
      break;
    }
    case 'weapon_rack': {
      // Practice weapon rack: two swords, a spear and a staff leaning on a timber frame.
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(rackPostGeo, darkTimberMat);
        post.position.set(side * 0.88, 0.75, 0);
        post.castShadow = true;
        addBlackOutline(post, 1.3, 1.03, 1.3);
        g.add(post);
      }
      for (const y of [0.32, 1.28]) {
        const bar = new THREE.Mesh(rackBarGeo, darkTimberMat);
        bar.position.set(0, y, 0);
        addBlackOutline(bar, 1.02, 1.3, 1.3);
        g.add(bar);
      }
      for (const x of [-0.55, -0.2]) {
        const blade = new THREE.Mesh(rackBladeGeo, bladeMat);
        blade.position.set(x, 0.86, 0.1);
        blade.rotation.x = -0.12;
        addBlackOutline(blade, 1.4, 1.03, 1.6);
        g.add(blade);
        const guard = new THREE.Mesh(rackGuardGeo, goldTrimMat);
        guard.position.set(x, 1.46, 0.03);
        g.add(guard);
      }
      const spear = new THREE.Mesh(rackHaftGeo, darkTimberMat);
      spear.position.set(0.22, 0.86, 0.1);
      spear.rotation.x = -0.1;
      addBlackOutline(spear, 1.5, 1.02, 1.5);
      g.add(spear);
      const tip = new THREE.Mesh(rackTipGeo, bladeMat);
      tip.position.set(0.22, 1.74, 0.02);
      addBlackOutline(tip, 1.15, 1.08, 1.15);
      g.add(tip);
      const staff = new THREE.Mesh(rackHaftGeo, brassMat);
      staff.position.set(0.58, 0.86, 0.1);
      staff.rotation.x = -0.1;
      addBlackOutline(staff, 1.5, 1.02, 1.5);
      g.add(staff);
      propsGroup.add(g);
      break;
    }
    case 'statue': {
      // Carved Hero / Guardian Memorial Statue on stepped stone plinth!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.65, 1.45), pillarStoneMat);
      plinth.position.y = 0.32;
      plinth.castShadow = true;
      addBlackOutline(plinth, 1.05, 1.08, 1.05);
      g.add(plinth);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.52), skyRockMat);
      torso.position.y = 1.28;
      torso.castShadow = true;
      addBlackOutline(torso, 1.08, 1.05, 1.08);
      g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), skyRockMat);
      head.position.y = 2.18;
      addBlackOutline(head, 1.1, 1.1, 1.1);
      g.add(head);
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.1), goldTrimMat);
      sword.position.set(0.46, 1.48, 0.2);
      sword.rotation.z = -0.18;
      addBlackOutline(sword, 1.2, 1.04, 1.3);
      g.add(sword);
      propsGroup.add(g);
      break;
    }
    case 'star_telescope': {
      // Dusk Orrery Brass Celestial Telescope on Carved Stone Tripod!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0.6;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, 1.15, 6), pillarStoneMat);
      stand.position.y = 0.58;
      stand.castShadow = true;
      addBlackOutline(stand, 1.08, 1.06, 1.08);
      g.add(stand);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 1.85, 8), brassMat);
      tube.position.set(0, 1.55, 0.12);
      tube.rotation.x = Math.PI / 3;
      tube.castShadow = true;
      addBlackOutline(tube, 1.1, 1.04, 1.1);
      g.add(tube);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8), alienNeonCyanMat);
      lens.position.set(0, 2.02, 0.92);
      lens.rotation.x = Math.PI / 3;
      g.add(lens);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 12), goldTrimMat);
      ring.position.set(0, 1.55, 0);
      ring.rotation.y = Math.PI / 4;
      g.add(ring);
      propsGroup.add(g);
      break;
    }
    case 'torii_gate': {
      // Iconic Vermilion Lacquered Silk Road Shrine Torii Gate!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      for (const sx of [-1.6, 1.6]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.2, 7), toriiRedMat);
        pillar.position.set(sx, 1.6, 0);
        pillar.castShadow = true;
        addBlackOutline(pillar, 1.1, 1.03, 1.1);
        g.add(pillar);
        const shoe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.45, 7), ironBandMat);
        shoe.position.set(sx, 0.22, 0);
        g.add(shoe);
      }
      const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.24, 0.28), toriiRedMat);
      lowerBeam.position.set(0, 2.55, 0);
      addBlackOutline(lowerBeam, 1.03, 1.12, 1.12);
      g.add(lowerBeam);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.36, 0.42), ironBandMat);
      topBeam.position.set(0, 3.25, 0);
      topBeam.castShadow = true;
      addBlackOutline(topBeam, 1.03, 1.1, 1.1);
      g.add(topBeam);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 0.14), goldTrimMat);
      plaque.position.set(0, 2.9, 0);
      g.add(plaque);
      propsGroup.add(g);
      break;
    }
    case 'crystal_lamp': {
      // Ornate Arcane Crystal Lamppost for Dusk Orrery Bridges & Plazas!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.35, 6), ironBandMat);
      post.position.y = 1.18;
      post.castShadow = true;
      addBlackOutline(post, 1.2, 1.02, 1.2);
      g.add(post);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), alienNeonCyanMat);
      gem.position.y = 2.55;
      addBlackOutline(gem, 1.12, 1.12, 1.12);
      g.add(gem);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 10), goldTrimMat);
      cap.position.y = 2.55;
      cap.rotation.x = Math.PI / 2;
      g.add(cap);
      propsGroup.add(g);
      break;
    }
    default: return false;
  }
  return true;
}
