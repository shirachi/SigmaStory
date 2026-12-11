// Trees, rocks, flowers and other things that grow or lie about.
import { MapProp } from '../../sim/types';
import { addBlackOutline } from '../outline';
import { PropKit, PropWorld } from './propKit';
import * as THREE from 'three';

export function buildNatureProp(prop: MapProp, propsGroup: THREE.Group, kit: PropKit, pi: number, world: PropWorld): boolean {
  const {
    barkMat, deadBarkMat, oakLeafMat, pineLeafMat, snowPineLeafMat, bushLeafMat, volcanicRockMat, darkTimberMat,
    warmWindowMat, forgeGlowMat, cloudMat, crystalMat, parchmentMat, shroomCapMat, shroomRimMat, iceCrystalMat,
    coralMat, hayMat, flowerColors, oakTrunkGeo, oakPuff0, oakPuff1, pineTrunkGeo, pineCone0, pineCone1,
    pineCone2, deadTrunkGeo, deadBranchGeo, bushGeo, smallRockGeo, largeBoulderMainGeo, largeBoulderSideGeo,
    spireMainGeo, spireSideGeo, crystalGeo, flowerStemGeo, flowerPetalsGeo, logGeo, cloudPuffGeo, getBiomeRockMat,
  } = kit;
  switch (prop.kind) {
    case 'tree': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? ((pi * 1.1) % 6.28);
      const trunk = new THREE.Mesh(oakTrunkGeo, barkMat);
      trunk.position.y = 0.68;
      trunk.castShadow = true;
      addBlackOutline(trunk, 1.12, 1.03, 1.12);
      g.add(trunk);
      const puffMain = new THREE.Mesh(oakPuff0, oakLeafMat);
      puffMain.position.set(0, 1.95, 0);
      puffMain.scale.set(1.06, 0.84, 1.06);
      puffMain.castShadow = true;
      addBlackOutline(puffMain, 1.07, 1.07, 1.07);
      g.add(puffMain);
      for (const [cx0, cy0, cz0] of [
        [-0.5, 1.65, 0.25],
        [0.5, 1.68, -0.2],
      ]) {
        const puff = new THREE.Mesh(oakPuff1, oakLeafMat);
        puff.position.set(cx0, cy0, cz0);
        puff.scale.set(1.04, 0.84, 1.04);
        puff.castShadow = true;
        addBlackOutline(puff, 1.07, 1.07, 1.07);
        g.add(puff);
      }
      propsGroup.add(g);
      break;
    }
    case 'tree_pine':
    case 'tree_snow_pine': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const lMat = prop.kind === 'tree_snow_pine' ? snowPineLeafMat : pineLeafMat;
      const trunk = new THREE.Mesh(pineTrunkGeo, barkMat);
      trunk.position.y = 0.5;
      trunk.castShadow = true;
      addBlackOutline(trunk, 1.14, 1.04, 1.14);
      g.add(trunk);
      const tiers: Array<[THREE.BufferGeometry, number, number]> = [
        [pineCone0, 1.1, 0],
        [pineCone1, 1.82, 0.4],
        [pineCone2, 2.48, 0.8],
      ];
      for (const [geo, ty, rot] of tiers) {
        const cone = new THREE.Mesh(geo, lMat);
        cone.position.y = ty;
        cone.rotation.y = rot;
        cone.castShadow = true;
        addBlackOutline(cone, 1.08, 1.06, 1.08);
        g.add(cone);
      }
      propsGroup.add(g);
      break;
    }
    case 'obsidian_crystal': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? (pi * 0.7);
      const spire = new THREE.Mesh(crystalGeo, crystalMat);
      spire.position.y = 1.02;
      spire.castShadow = true;
      addBlackOutline(spire, 1.1, 1.06, 1.1);
      g.add(spire);
      const sideShard = new THREE.Mesh(crystalGeo, crystalMat);
      sideShard.position.set(0.38, 0.56, 0.18);
      sideShard.scale.set(0.55, 0.58, 0.55);
      sideShard.rotation.z = -0.35;
      addBlackOutline(sideShard, 1.12, 1.08, 1.12);
      g.add(sideShard);
      propsGroup.add(g);
      break;
    }
    case 'tree_dead': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? (pi * 0.9);
      const trunk = new THREE.Mesh(deadTrunkGeo, deadBarkMat);
      trunk.position.y = 0.88;
      trunk.rotation.z = 0.08;
      trunk.castShadow = true;
      addBlackOutline(trunk, 1.14, 1.04, 1.14);
      g.add(trunk);
      for (const [bx, by, bz, rz, rx] of [
        [-0.38, 1.65, 0.1, 0.75, 0.15],
        [0.42, 1.82, -0.12, -0.68, -0.2],
        [0.08, 2.05, 0.28, -0.2, 0.6],
      ]) {
        const branch = new THREE.Mesh(deadBranchGeo, deadBarkMat);
        branch.position.set(bx, by, bz);
        branch.rotation.set(rx, 0, rz);
        addBlackOutline(branch, 1.18, 1.05, 1.18);
        g.add(branch);
      }
      propsGroup.add(g);
      break;
    }
    case 'cloud_puff': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      for (const [cx0, cy0, cz0, s] of [
        [0, 0.2, 0, 1.12],
        [-0.75, 0.08, 0.18, 0.82],
        [0.72, 0.1, -0.15, 0.85],
        [0.15, 0.42, 0.2, 0.72],
      ]) {
        const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
        puff.position.set(cx0, cy0, cz0);
        puff.scale.set(1.2 * s, 0.72 * s, 1.1 * s);
        addBlackOutline(puff, 1.06, 1.08, 1.06);
        g.add(puff);
      }
      propsGroup.add(g);
      break;
    }
    case 'bush': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const puff = new THREE.Mesh(bushGeo, bushLeafMat);
      puff.position.y = 0.34;
      puff.scale.set(1.18, 0.85, 1.18);
      puff.castShadow = true;
      addBlackOutline(puff, 1.1, 1.1, 1.1);
      g.add(puff);
      propsGroup.add(g);
      break;
    }
    case 'flower_bed': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      for (let f = 0; f < 4; f++) {
        const ang = (f * Math.PI) / 2 + (pi % 5) * 0.4;
        const r = 0.22 + (f % 2) * 0.14;
        const fx = Math.cos(ang) * r;
        const fz = Math.sin(ang) * r;
        const stem = new THREE.Mesh(flowerStemGeo, bushLeafMat);
        stem.position.set(fx, 0.08, fz);
        g.add(stem);
        const petal = new THREE.Mesh(flowerPetalsGeo, flowerColors[(pi + f) % flowerColors.length]);
        petal.position.set(fx, 0.2, fz);
        g.add(petal);
      }
      propsGroup.add(g);
      break;
    }
    case 'log_bench': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const log = new THREE.Mesh(logGeo, barkMat);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.26;
      log.castShadow = true;
      addBlackOutline(log, 1.1, 1.05, 1.1);
      g.add(log);
      propsGroup.add(g);
      break;
    }
    case 'rock': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? (pi * 1.3);
      const rMat = getBiomeRockMat(prop);
      const rock = new THREE.Mesh(smallRockGeo, rMat);
      rock.position.y = 0.34;
      rock.scale.set(1.22, 0.82, 1.06);
      rock.castShadow = true;
      addBlackOutline(rock, 1.1, 1.12, 1.1);
      g.add(rock);
      propsGroup.add(g);
      break;
    }
    case 'boulder_large': {
      // Massive multi-tiered pixelated boulder formation (2.5× larger than regular rocks!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? ((pi * 0.85) % 6.28);
      const rMat = getBiomeRockMat(prop);
      const main = new THREE.Mesh(largeBoulderMainGeo, rMat);
      main.position.set(0, 0.84, 0);
      main.scale.set(1.25, 0.92, 1.08);
      main.castShadow = true;
      main.receiveShadow = true;
      addBlackOutline(main, 1.06, 1.07, 1.06);
      g.add(main);
      const sideA = new THREE.Mesh(largeBoulderSideGeo, rMat);
      sideA.position.set(0.88, 0.52, 0.44);
      sideA.scale.set(1.12, 0.86, 1.04);
      sideA.castShadow = true;
      addBlackOutline(sideA, 1.08, 1.08, 1.08);
      g.add(sideA);
      const sideB = new THREE.Mesh(smallRockGeo, rMat);
      sideB.position.set(-0.92, 0.36, -0.35);
      sideB.scale.set(1.2, 0.85, 1.15);
      addBlackOutline(sideB, 1.1, 1.1, 1.1);
      g.add(sideB);
      propsGroup.add(g);
      break;
    }
    case 'rock_spire': {
      // Towering jagged biome-tinted rock megalith / mountain crag!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? ((pi * 1.15) % 6.28);
      const rMat = getBiomeRockMat(prop);
      const main = new THREE.Mesh(spireMainGeo, rMat);
      main.position.set(0, 1.5, 0);
      main.scale.set(1.18, 1.05, 1.05);
      main.castShadow = true;
      main.receiveShadow = true;
      addBlackOutline(main, 1.07, 1.04, 1.07);
      g.add(main);
      const flank = new THREE.Mesh(spireSideGeo, rMat);
      flank.position.set(0.75, 0.86, 0.36);
      flank.rotation.z = -0.22;
      flank.castShadow = true;
      addBlackOutline(flank, 1.08, 1.05, 1.08);
      g.add(flank);
      const baseSlab = new THREE.Mesh(largeBoulderSideGeo, rMat);
      baseSlab.position.set(-0.62, 0.46, -0.24);
      baseSlab.scale.set(1.05, 0.72, 1.0);
      addBlackOutline(baseSlab, 1.08, 1.1, 1.08);
      g.add(baseSlab);
      propsGroup.add(g);
      break;
    }
    case 'bounce_shroom': {
      // Giant Glowing Purple Spring Mushroom Launch Pad!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.58, 8), parchmentMat);
      stem.position.y = 0.29;
      addBlackOutline(stem, 1.1, 1.08, 1.1);
      g.add(stem);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.32, 10), shroomCapMat);
      cap.position.y = 0.68;
      cap.castShadow = true;
      addBlackOutline(cap, 1.06, 1.12, 1.06);
      g.add(cap);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.07, 6, 12), shroomRimMat);
      rim.position.y = 0.72;
      rim.rotation.x = Math.PI / 2;
      g.add(rim);
      for (const [sx, sz] of [[-0.4, 0.25], [0.42, -0.2], [0.05, 0.45], [-0.25, -0.38]]) {
        const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6), shroomRimMat);
        spot.position.set(sx, 0.85, sz);
        g.add(spot);
      }
      propsGroup.add(g);
      break;
    }
    case 'ice_crystal': {
      // Clustered Translucent Glacier Ice Crystal Spires!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? (pi * 0.9);
      const main = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.35, 6), iceCrystalMat);
      main.position.y = 1.16;
      main.castShadow = true;
      addBlackOutline(main, 1.08, 1.04, 1.08);
      g.add(main);
      for (const [cx0, cy0, cz0, rz, sc] of [[-0.42, 0.68, 0.2, 0.32, 0.62], [0.4, 0.78, -0.18, -0.28, 0.7]]) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.45 * sc, 1.85 * sc, 5), iceCrystalMat);
        shard.position.set(cx0, cy0, cz0);
        shard.rotation.z = rz;
        addBlackOutline(shard, 1.09, 1.05, 1.09);
        g.add(shard);
      }
      propsGroup.add(g);
      break;
    }
    case 'magma_vent': {
      // Smoking Basalt Volcanic Magma Vent with glowing molten core!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 0.85, 7), volcanicRockMat);
      cone.position.y = 0.42;
      cone.castShadow = true;
      addBlackOutline(cone, 1.06, 1.08, 1.06);
      g.add(cone);
      const caldera = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 7), forgeGlowMat);
      caldera.position.y = 0.84;
      g.add(caldera);
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), warmWindowMat);
      spark.position.y = 1.18;
      g.add(spark);
      world.ambience.floatingCrystals.push({ mesh: spark, baseY: 1.18, phase: pi * 0.5 });
      propsGroup.add(g);
      break;
    }
    case 'coral_arch': {
      // Brineglass Coastal Reef Coral Archway!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.32, 7, 12, Math.PI), coralMat);
      arch.position.y = 0.15;
      arch.castShadow = true;
      addBlackOutline(arch, 1.05, 1.05, 1.08);
      g.add(arch);
      for (const sx of [-1.45, 1.45]) {
        const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), iceCrystalMat);
        base.position.set(sx, 0.3, 0);
        addBlackOutline(base, 1.08, 1.08, 1.08);
        g.add(base);
      }
      propsGroup.add(g);
      break;
    }
    case 'hay_bale': {
      // Strapped Golden Farm Hay Bale (Climbable!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? (pi * 0.5);
      const bale = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.88), hayMat);
      bale.position.y = 0.39;
      bale.castShadow = true;
      addBlackOutline(bale, 1.06, 1.08, 1.06);
      g.add(bale);
      for (const bx of [-0.32, 0.32]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.92), darkTimberMat);
        strap.position.set(bx, 0.39, 0);
        g.add(strap);
      }
      propsGroup.add(g);
      break;
    }
    default: return false;
  }
  return true;
}
