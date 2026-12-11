// Ruins, the Xenon structures and the two guarded gates.
import { MapProp } from '../../sim/types';
import { addBlackOutline } from '../outline';
import { buildHotDogGuard } from '../placeProps';
import { PropKit, PropWorld } from './propKit';
import * as THREE from 'three';

export function buildRuinOrAlienProp(prop: MapProp, propsGroup: THREE.Group, kit: PropKit, pi: number, world: PropWorld): boolean {
  const {
    crateMat, pillarStoneMat, mossyRockMat, darkTimberMat, goldTrimMat, ruinedWallMat, ruinedRoofMat,
    alienWallMat, alienWallTrimMat, alienNeonPinkMat, alienNeonCyanMat, alienGuardArmorMat, smallRockGeo,
  } = kit;
  switch (prop.kind) {
    case 'ruined_castle': {
      // Destroyed Medieval Castle Keep for Mob Hunting Areas: jagged battlements, broken turret & mossy rubble!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const keep = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 4.2), ruinedWallMat);
      keep.position.set(0, 1.3, 0);
      keep.castShadow = true;
      keep.receiveShadow = true;
      addBlackOutline(keep, 1.03, 1.03, 1.03);
      g.add(keep);
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 3.8, 7), pillarStoneMat);
      turret.position.set(-2.1, 1.9, -1.5);
      turret.rotation.z = 0.09;
      turret.castShadow = true;
      addBlackOutline(turret, 1.05, 1.03, 1.05);
      g.add(turret);
      const brokenWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.8), ruinedWallMat);
      brokenWall.position.set(1.6, 2.65, -0.8);
      brokenWall.rotation.z = -0.18;
      addBlackOutline(brokenWall, 1.05, 1.06, 1.05);
      g.add(brokenWall);
      for (const [rx, rz] of [[2.6, 1.9], [-2.5, 2.0], [0.4, 2.3]]) {
        const rubble = new THREE.Mesh(smallRockGeo, mossyRockMat);
        rubble.position.set(rx, 0.35, rz);
        rubble.scale.set(1.3, 0.8, 1.2);
        addBlackOutline(rubble, 1.1, 1.1, 1.1);
        g.add(rubble);
      }
      propsGroup.add(g);
      break;
    }
    case 'ruined_hut': {
      // Destroyed Frontier Wooden Hut for Mob Hunting Areas: leaning timbers, collapsed roof & debris!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const hutWall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 2.0), darkTimberMat);
      hutWall.position.y = 0.62;
      hutWall.castShadow = true;
      addBlackOutline(hutWall, 1.05, 1.06, 1.05);
      g.add(hutWall);
      const roofCollapse = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.3), ruinedRoofMat);
      roofCollapse.position.set(0.18, 1.42, 0);
      roofCollapse.rotation.z = -0.32;
      roofCollapse.castShadow = true;
      addBlackOutline(roofCollapse, 1.05, 1.25, 1.05);
      g.add(roofCollapse);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.35), crateMat);
      plank.position.set(1.35, 0.12, 0.9);
      plank.rotation.y = 0.45;
      g.add(plank);
      propsGroup.add(g);
      break;
    }
    case 'alien_spire': {
      // Bioluminescent Alien Crystal Obelisk for Lv.70+ Xenon Expanse!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? (pi * 0.8);
      const spireMat = new THREE.MeshLambertMaterial({ color: '#ff3df2', emissive: '#6e148c' });
      const glowMat = new THREE.MeshBasicMaterial({ color: '#3ef7ff' });
      const tall = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.6, 5), spireMat);
      tall.position.y = 1.8;
      tall.castShadow = true;
      addBlackOutline(tall, 1.08, 1.04, 1.08);
      g.add(tall);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 6, 12), glowMat);
      ring.position.y = 2.35;
      ring.rotation.x = Math.PI / 2 - 0.25;
      g.add(ring);
      propsGroup.add(g);
      break;
    }
    case 'alien_pod': {
      // Hovering UFO-like Alien Monolith / Stasis Pod for Lv.70+ Xenon Expanse!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.1, 0.55, 10), new THREE.MeshLambertMaterial({ color: '#453478' }));
      saucer.position.y = 1.05;
      saucer.castShadow = true;
      addBlackOutline(saucer, 1.05, 1.1, 1.05);
      g.add(saucer);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.78, 8, 6), alienNeonCyanMat);
      dome.position.y = 1.42;
      dome.scale.set(1, 0.72, 1);
      addBlackOutline(dome, 1.08, 1.08, 1.08);
      g.add(dome);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 0.95, 8), new THREE.MeshBasicMaterial({ color: '#ff3df2', transparent: true, opacity: 0.42 }));
      beam.position.y = 0.48;
      g.add(beam);
      propsGroup.add(g);
      break;
    }
    case 'alien_wall': {
      // Towering Obsidian-Violet Xenon Containment Wall blocking off Xenon Expanse from the rest of the world!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const w = prop.halfWidth * 2;
      const h = prop.height;
      const d = prop.halfDepth * 2;
      const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), alienWallMat);
      main.position.y = h / 2;
      main.castShadow = true;
      main.receiveShadow = true;
      addBlackOutline(main, 1.015, 1.02, 1.04);
      g.add(main);
      // Armored upper parapet walkway & alien battlements
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.45, d + 0.34), alienWallTrimMat);
      parapet.position.y = h - 0.15;
      addBlackOutline(parapet, 1.02, 1.08, 1.05);
      g.add(parapet);
      for (const bx of [-3.0, -1.0, 1.0, 3.0]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.32), alienWallTrimMat);
        merlon.position.set(bx, h + 0.32, -d / 2 - 0.02);
        addBlackOutline(merlon, 1.08, 1.08, 1.12);
        g.add(merlon);
      }
      // Glowing neon magenta & cyan containment conduits along both wall faces!
      for (const zSign of [-1, 1]) {
        const conduit = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.24, 0.1), alienNeonPinkMat);
        conduit.position.set(0, h * 0.56, zSign * (d / 2 + 0.04));
        g.add(conduit);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, 0.1), alienNeonCyanMat);
        trim.position.set(0, h * 0.24, zSign * (d / 2 + 0.04));
        g.add(trim);
      }
      // Armored buttress pillars at each segment edge
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.95, h + 0.25, d + 0.55), alienWallTrimMat);
      buttress.position.set(-w / 2, h / 2 + 0.1, 0);
      addBlackOutline(buttress, 1.06, 1.03, 1.05);
      g.add(buttress);
      propsGroup.add(g);
      break;
    }
    case 'alien_guard': {
      // Armored Alien Laser Sentinel perched proudly on top of the Xenon Border Wall (y = 4.8)!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY + 4.8, prop.z);
      // Turret pedestal
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.32, 8), alienWallTrimMat);
      base.position.y = 0.16;
      addBlackOutline(base, 1.08, 1.12, 1.08);
      g.add(base);
      // Armored Alien Guard torso & shoulders
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.56), alienGuardArmorMat);
      torso.position.y = 0.78;
      torso.castShadow = true;
      addBlackOutline(torso, 1.09, 1.08, 1.1);
      g.add(torso);
      // Bulbous alien helmet & glowing cyan visor facing north toward approaching players
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), alienGuardArmorMat);
      head.position.y = 1.48;
      head.scale.set(1.05, 1.12, 1.0);
      addBlackOutline(head, 1.1, 1.1, 1.1);
      g.add(head);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.22), alienNeonCyanMat);
      visor.position.set(0, 1.48, -0.34);
      g.add(visor);
      // Antenna beacon + twin glowing plasma laser cannon barrels!
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 5), alienNeonPinkMat);
      antenna.position.set(0, 2.02, 0);
      g.add(antenna);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), alienNeonPinkMat);
      beacon.position.set(0, 2.34, 0);
      g.add(beacon);
      for (const sx of [-0.48, 0.48]) {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.1, 6), alienWallTrimMat);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.set(sx, 0.92, -0.58);
        addBlackOutline(cannon, 1.12, 1.06, 1.12);
        g.add(cannon);
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), alienNeonPinkMat);
        muzzle.position.set(sx, 0.92, -1.16);
        g.add(muzzle);
      }
      propsGroup.add(g);
      break;
    }
    case 'alien_gate': {
      // GRAND DETAILED XENON RIFT GATE — Twin colossal armored pylons, overhead plasma arch, glowing crest & buttresses!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      for (const sx of [-4.8, 4.8]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.1, 7.2, 2.4), alienWallMat);
        pylon.position.set(sx, 3.6, 0);
        pylon.castShadow = true;
        pylon.receiveShadow = true;
        addBlackOutline(pylon, 1.03, 1.02, 1.03);
        g.add(pylon);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.8, 4), alienWallTrimMat);
        cap.position.set(sx, 8.05, 0);
        cap.rotation.y = Math.PI / 4;
        addBlackOutline(cap, 1.05, 1.05, 1.05);
        g.add(cap);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), alienNeonCyanMat);
        orb.position.set(sx, 9.25, 0);
        g.add(orb);
        for (const zSign of [-1, 1]) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.14), alienNeonPinkMat);
          strip.position.set(sx, 3.5, zSign * 1.24);
          g.add(strip);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.14), alienNeonCyanMat);
          trim.position.set(sx, 5.8, zSign * 1.24);
          g.add(trim);
        }
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.35, 2.5), alienWallTrimMat);
      lintel.position.set(0, 6.75, 0);
      lintel.castShadow = true;
      addBlackOutline(lintel, 1.02, 1.05, 1.03);
      g.add(lintel);
      const archCore = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.36, 2.66), alienNeonPinkMat);
      archCore.position.set(0, 6.75, 0);
      g.add(archCore);
      const crestRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.16, 6, 12), alienNeonCyanMat);
      crestRing.position.set(0, 8.35, 0);
      g.add(crestRing);
      const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), alienNeonPinkMat);
      crestGem.position.set(0, 8.35, 0);
      g.add(crestGem);
      propsGroup.add(g);
      break;
    }
    case 'hotdog_gate_guard': {
      const guard = buildHotDogGuard(prop);
      world.gates.hotDogGuards.push(guard);
      propsGroup.add(guard.root);
      break;
    }
    case 'alien_gate_seal': {
      // Unlockable glowing laser barrier spanning the Grand Xenon Rift Gate (vanishes when q_xenon_gate_3 is completed!)
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const curtain = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 5.8, 0.22),
        new THREE.MeshBasicMaterial({ color: '#ff3df2', transparent: true, opacity: 0.34, depthWrite: false }),
      );
      curtain.position.y = 3.0;
      g.add(curtain);
      for (const by of [1.1, 2.3, 3.5, 4.7]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.18, 0.32), alienNeonCyanMat);
        bar.position.y = by;
        g.add(bar);
      }
      const lockEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), goldTrimMat);
      lockEmblem.position.set(0, 3.0, 0);
      addBlackOutline(lockEmblem, 1.12, 1.12, 1.12);
      g.add(lockEmblem);
      world.gates.alienGateSealMesh = g;
      propsGroup.add(g);
      break;
    }
    case 'ruined_house': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const mainWall = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.35, 2.2), ruinedWallMat);
      mainWall.position.set(-0.1, 0.68, 0);
      mainWall.castShadow = true;
      mainWall.receiveShadow = true;
      addBlackOutline(mainWall, 1.05, 1.05, 1.05);
      g.add(mainWall);
      const upperChunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 1.8), ruinedWallMat);
      upperChunk.position.set(-0.7, 1.55, -0.1);
      upperChunk.castShadow = true;
      addBlackOutline(upperChunk, 1.06, 1.08, 1.06);
      g.add(upperChunk);
      const brokenRoof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 2.5), ruinedRoofMat);
      brokenRoof.position.set(-0.25, 1.92, 0);
      brokenRoof.rotation.z = -0.34;
      brokenRoof.castShadow = true;
      addBlackOutline(brokenRoof, 1.05, 1.25, 1.05);
      g.add(brokenRoof);
      const rubble = new THREE.Mesh(smallRockGeo, mossyRockMat);
      rubble.position.set(1.2, 0.28, 0.8);
      addBlackOutline(rubble, 1.1, 1.1, 1.1);
      g.add(rubble);
      propsGroup.add(g);
      break;
    }
    case 'broken_fountain': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.08, 0.48, 8), pillarStoneMat);
      basin.position.y = 0.24;
      basin.rotation.z = 0.06;
      addBlackOutline(basin, 1.06, 1.1, 1.06);
      g.add(basin);
      const dryBed = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.42, 8), mossyRockMat);
      dryBed.position.y = 0.23;
      g.add(dryBed);
      const snappedSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.72, 6), pillarStoneMat);
      snappedSpire.position.set(0.08, 0.56, 0);
      snappedSpire.rotation.z = -0.28;
      addBlackOutline(snappedSpire, 1.12, 1.08, 1.12);
      g.add(snappedSpire);
      propsGroup.add(g);
      break;
    }
    case 'broken_pillar': {
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      g.rotation.y = prop.rotationY ?? 0;
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.25, 7), pillarStoneMat);
      stump.position.y = 0.62;
      stump.rotation.z = 0.08;
      stump.castShadow = true;
      addBlackOutline(stump, 1.1, 1.05, 1.1);
      g.add(stump);
      const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.78, 7), pillarStoneMat);
      fallen.position.set(0.45, 0.22, 0.25);
      fallen.rotation.z = Math.PI / 2 - 0.15;
      addBlackOutline(fallen, 1.1, 1.08, 1.1);
      g.add(fallen);
      propsGroup.add(g);
      break;
    }
    case 'alien_beacon': {
      // Xenon Expanse Pulsing Telemetry Pylon!
      const g = new THREE.Group();
      g.position.set(prop.x, prop.baseY, prop.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 1.45, 6), alienWallTrimMat);
      base.position.y = 0.72;
      base.castShadow = true;
      addBlackOutline(base, 1.08, 1.05, 1.08);
      g.add(base);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), alienNeonCyanMat);
      core.position.y = 2.05;
      addBlackOutline(core, 1.12, 1.12, 1.12);
      g.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 12), alienNeonPinkMat);
      ring.position.y = 2.05;
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      world.ambience.floatingCrystals.push({ mesh: core, baseY: 2.05, phase: pi * 0.9 });
      propsGroup.add(g);
      break;
    }
    default: return false;
  }
  return true;
}
