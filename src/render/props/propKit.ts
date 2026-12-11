// Materials and shapes shared by every prop of a kind, so hundreds of props cost a handful of GPU resources.
import { TileTextureSet } from '../../assets/tileTextures';
import { SKY_Z } from '../../sim/map';
import { MapProp } from '../../sim/types';
import { authoredX, authoredZ } from '../../sim/worldLayout';
import { Ambience } from '../ambience';
import { CAMERA_YAW, VERTICAL_SPRITE_SCALE } from '../billboard';
import { GateVisuals } from '../gateVisuals';
import { TrainingDummies } from '../trainingDummies';
import * as THREE from 'three';

/** What a prop builder may touch besides the prop it draws. */
export interface PropWorld {
  readonly tiles: TileTextureSet;
  readonly ambience: Ambience;
  readonly dummies: TrainingDummies;
  readonly gates: GateVisuals;
}

export type PropKit = ReturnType<typeof createPropKit>;

export function createPropKit(tiles: TileTextureSet) {
  // Shared materials (zero redundant GPU shader clones across hundreds of props!)
  const crateMat = new THREE.MeshLambertMaterial({ map: tiles.crate });
  const barrelMats = [
    new THREE.MeshLambertMaterial({ map: tiles.barrelSide }),
    new THREE.MeshLambertMaterial({ map: tiles.barrelTop }),
    new THREE.MeshLambertMaterial({ map: tiles.barrelTop }),
  ];
  const barkMat = new THREE.MeshLambertMaterial({ map: tiles.barkTex });
  const deadBarkMat = new THREE.MeshLambertMaterial({ map: tiles.deadBarkTex });
  const oakLeafMat = new THREE.MeshLambertMaterial({ map: tiles.oakLeafTex });
  const pineLeafMat = new THREE.MeshLambertMaterial({ map: tiles.pineLeafTex });
  const snowPineLeafMat = new THREE.MeshLambertMaterial({ map: tiles.snowPineLeafTex });
  const bushLeafMat = new THREE.MeshLambertMaterial({ map: tiles.bushLeafTex });
  const pillarStoneMat = new THREE.MeshLambertMaterial({ map: tiles.pillarStoneTex });
  const mossyRockMat = new THREE.MeshLambertMaterial({ map: tiles.mossyRockTex });
  const snowRockMat = new THREE.MeshLambertMaterial({ map: tiles.mossyRockTex, color: '#d8e7f5' });
  const volcanicRockMat = new THREE.MeshLambertMaterial({ map: tiles.mossyRockTex, color: '#4c3e4a' });
  const skyRockMat = new THREE.MeshLambertMaterial({ map: tiles.pillarStoneTex, color: '#cdd9ea' });
  const houseWallMat = new THREE.MeshLambertMaterial({ map: tiles.houseWallTex });
  const houseRoofMat = new THREE.MeshLambertMaterial({ map: tiles.houseRoofTex });
  const innRoofMat = new THREE.MeshLambertMaterial({ map: tiles.houseRoofTex, color: '#8f3b2e' });
  const slateRoofMat = new THREE.MeshLambertMaterial({ map: tiles.ruinedRoofTex, color: '#3b5b8c' });
  const hallRoofMat = new THREE.MeshLambertMaterial({ map: tiles.ruinedRoofTex, color: '#524075' });
  const awningBlueMat = new THREE.MeshLambertMaterial({ color: '#3b82f6' });
  const awningGoldMat = new THREE.MeshLambertMaterial({ color: '#eab308' });
  const awningGreenMat = new THREE.MeshLambertMaterial({ color: '#2f9e44' });
  const darkTimberMat = new THREE.MeshLambertMaterial({ color: '#593b27' });
  const warmWindowMat = new THREE.MeshBasicMaterial({ color: '#ffe082' });
  const forgeGlowMat = new THREE.MeshBasicMaterial({ color: '#ff6b1a' });
  const goldTrimMat = new THREE.MeshLambertMaterial({ color: '#f5c451' });
  const waterMat = new THREE.MeshBasicMaterial({ color: '#48cae4' });
  const ruinedWallMat = new THREE.MeshLambertMaterial({ map: tiles.ruinedWallTex });
  const ruinedRoofMat = new THREE.MeshLambertMaterial({ map: tiles.ruinedRoofTex });
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#eef6ff' });
  const crystalMat = new THREE.MeshLambertMaterial({ color: '#7b2cbf', emissive: '#3c096c' });
  const alienWallMat = new THREE.MeshLambertMaterial({ color: '#2b1d45' });
  const alienWallTrimMat = new THREE.MeshLambertMaterial({ color: '#4c2c7a' });
  const alienNeonPinkMat = new THREE.MeshBasicMaterial({ color: '#ff3df2' });
  const alienNeonCyanMat = new THREE.MeshBasicMaterial({ color: '#3ef7ff' });
  const alienGuardArmorMat = new THREE.MeshLambertMaterial({ color: '#3a235e' });
  const brazierFireMat = new THREE.MeshBasicMaterial({ color: '#ff7b00' });
  const awningRedMat = new THREE.MeshLambertMaterial({ color: '#d9483b' });
  const parchmentMat = new THREE.MeshLambertMaterial({ color: '#f3e5c2' });
  const shrineGlowMat = new THREE.MeshBasicMaterial({ color: '#66ffcc' });
  const shroomCapMat = new THREE.MeshLambertMaterial({ color: '#b5179e', emissive: '#480ca8' });
  const shroomRimMat = new THREE.MeshBasicMaterial({ color: '#56f0ff' });
  const iceCrystalMat = new THREE.MeshLambertMaterial({ color: '#8ce9ff', emissive: '#1e6091' });
  const coralMat = new THREE.MeshLambertMaterial({ color: '#ff758f', emissive: '#590d22' });
  const toriiRedMat = new THREE.MeshLambertMaterial({ color: '#c92a2a' });
  const hayMat = new THREE.MeshLambertMaterial({ color: '#e6b84c' });
  const sailMat = new THREE.MeshLambertMaterial({ color: '#f5ebd6' });
  const brassMat = new THREE.MeshLambertMaterial({ color: '#d4a348' });
  const ironBandMat = new THREE.MeshLambertMaterial({ color: '#3d4554' });
  // Training-ground armory: polished plate, bronze and a leather jerkin for the armor stands.
  const plateMats = [
    new THREE.MeshLambertMaterial({ color: '#aab4c3', emissive: '#262d38' }),
    new THREE.MeshLambertMaterial({ color: '#b07a3b', emissive: '#2e1c0c' }),
    new THREE.MeshLambertMaterial({ color: '#7a4a2a' }),
  ];
  const bladeMat = new THREE.MeshLambertMaterial({ color: '#dfe6ee' });
  const visorMat = new THREE.MeshBasicMaterial({ color: '#11151d' });
  const standPostGeo = new THREE.BoxGeometry(0.14, 1.9, 0.14);
  const standBaseGeo = new THREE.BoxGeometry(0.8, 0.12, 0.8);
  const standArmGeo = new THREE.BoxGeometry(1.0, 0.1, 0.1);
  const breastplateGeo = new THREE.BoxGeometry(0.62, 0.72, 0.36);
  const pauldronGeo = new THREE.BoxGeometry(0.3, 0.2, 0.42);
  const tassetGeo = new THREE.BoxGeometry(0.56, 0.26, 0.32);
  const helmGeo = new THREE.BoxGeometry(0.38, 0.4, 0.38);
  const visorGeo = new THREE.BoxGeometry(0.3, 0.07, 0.04);
  const plumeGeo = new THREE.BoxGeometry(0.08, 0.32, 0.3);
  const rackPostGeo = new THREE.BoxGeometry(0.14, 1.5, 0.14);
  const rackBarGeo = new THREE.BoxGeometry(1.9, 0.1, 0.12);
  const rackBladeGeo = new THREE.BoxGeometry(0.1, 1.15, 0.03);
  const rackGuardGeo = new THREE.BoxGeometry(0.32, 0.07, 0.07);
  const rackHaftGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.55, 5);
  const rackTipGeo = new THREE.ConeGeometry(0.08, 0.26, 4);
  const flowerColors = [
    new THREE.MeshBasicMaterial({ color: '#ff6b6b' }),
    new THREE.MeshBasicMaterial({ color: '#ffd43b' }),
    new THREE.MeshBasicMaterial({ color: '#74c0fc' }),
    new THREE.MeshBasicMaterial({ color: '#f783ac' }),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  ];

  // Shared geometries (massive draw/memory optimization for dense 3×3 zones!)
  const shadowGeo = new THREE.CircleGeometry(0.45, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b121c, transparent: true, opacity: 0.28, depthWrite: false });
  const oakTrunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 1.35, 6);
  const oakPuff0 = new THREE.DodecahedronGeometry(0.88, 1);
  const oakPuff1 = new THREE.DodecahedronGeometry(0.6, 1);
  const pineTrunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.0, 6);
  const pineCone0 = new THREE.ConeGeometry(1.06, 1.05, 6);
  const pineCone1 = new THREE.ConeGeometry(0.82, 0.98, 6);
  const pineCone2 = new THREE.ConeGeometry(0.54, 0.9, 6);
  const deadTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1.75, 6);
  const deadBranchGeo = new THREE.CylinderGeometry(0.06, 0.11, 0.9, 5);
  const bushGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const smallRockGeo = new THREE.DodecahedronGeometry(0.52, 0);
  const largeBoulderMainGeo = new THREE.DodecahedronGeometry(1.22, 0);
  const largeBoulderSideGeo = new THREE.DodecahedronGeometry(0.78, 0);
  const spireMainGeo = new THREE.ConeGeometry(1.1, 3.1, 6);
  const spireSideGeo = new THREE.ConeGeometry(0.68, 1.85, 5);
  const crystalGeo = new THREE.ConeGeometry(0.48, 2.1, 5);
  const pillarShaftGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.75, 8);
  const pillarCapGeo = new THREE.BoxGeometry(0.68, 0.22, 0.68);
  const fencePostGeo = new THREE.BoxGeometry(0.18, 0.95, 0.18);
  const fenceRailGeo = new THREE.BoxGeometry(1.85, 0.14, 0.12);
  const flowerStemGeo = new THREE.BoxGeometry(0.14, 0.16, 0.14);
  const flowerPetalsGeo = new THREE.BoxGeometry(0.22, 0.12, 0.22);
  const logGeo = new THREE.CylinderGeometry(0.24, 0.26, 1.65, 7);
  const cloudPuffGeo = new THREE.DodecahedronGeometry(0.75, 1);
  const lanternGeo = new THREE.PlaneGeometry(1.0, 1.6 * VERTICAL_SPRITE_SCALE);
  lanternGeo.translate(0, (1.6 * VERTICAL_SPRITE_SCALE) / 2, 0);
  const lanternMat = new THREE.MeshBasicMaterial({ map: tiles.lantern, transparent: true, alphaTest: 0.5 });
  const signGeo = new THREE.PlaneGeometry(1.08, 1.22 * VERTICAL_SPRITE_SCALE);
  signGeo.translate(0, (1.22 * VERTICAL_SPRITE_SCALE) / 2, 0);
  const signMat = new THREE.MeshBasicMaterial({ map: tiles.signpost, transparent: true, alphaTest: 0.5 });

  const getBiomeRockMat = (prop: MapProp): THREE.MeshLambertMaterial => {
    if (prop.z < SKY_Z) return skyRockMat;
    const sourceZ = authoredZ(prop.z);
    const sourceX = authoredX(prop.x,sourceZ);
    if (sourceX < 168) return snowRockMat;
    if (sourceX >= 288 && sourceZ < 206) return volcanicRockMat;
    return mossyRockMat;
  };

  const addBillboardProp = (
    parent: THREE.Group,
    prop: MapProp,
    geo: THREE.PlaneGeometry,
    mat: THREE.MeshBasicMaterial,
    sScale = 1,
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(prop.x, prop.baseY, prop.z);
    mesh.rotation.y = CAMERA_YAW;
    parent.add(mesh);

    if (sScale > 0) {
      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.position.set(prop.x, prop.baseY + 0.02, prop.z + 0.05);
      sh.scale.set(sScale, 1, sScale * 0.75);
      parent.add(sh);
    }
    return mesh;
  };

  return {
    crateMat,
    barrelMats,
    barkMat,
    deadBarkMat,
    oakLeafMat,
    pineLeafMat,
    snowPineLeafMat,
    bushLeafMat,
    pillarStoneMat,
    mossyRockMat,
    snowRockMat,
    volcanicRockMat,
    skyRockMat,
    houseWallMat,
    houseRoofMat,
    innRoofMat,
    slateRoofMat,
    hallRoofMat,
    awningBlueMat,
    awningGoldMat,
    awningGreenMat,
    darkTimberMat,
    warmWindowMat,
    forgeGlowMat,
    goldTrimMat,
    waterMat,
    ruinedWallMat,
    ruinedRoofMat,
    cloudMat,
    crystalMat,
    alienWallMat,
    alienWallTrimMat,
    alienNeonPinkMat,
    alienNeonCyanMat,
    alienGuardArmorMat,
    brazierFireMat,
    awningRedMat,
    parchmentMat,
    shrineGlowMat,
    shroomCapMat,
    shroomRimMat,
    iceCrystalMat,
    coralMat,
    toriiRedMat,
    hayMat,
    sailMat,
    brassMat,
    ironBandMat,
    plateMats,
    bladeMat,
    visorMat,
    standPostGeo,
    standBaseGeo,
    standArmGeo,
    breastplateGeo,
    pauldronGeo,
    tassetGeo,
    helmGeo,
    visorGeo,
    plumeGeo,
    rackPostGeo,
    rackBarGeo,
    rackBladeGeo,
    rackGuardGeo,
    rackHaftGeo,
    rackTipGeo,
    flowerColors,
    shadowGeo,
    shadowMat,
    oakTrunkGeo,
    oakPuff0,
    oakPuff1,
    pineTrunkGeo,
    pineCone0,
    pineCone1,
    pineCone2,
    deadTrunkGeo,
    deadBranchGeo,
    bushGeo,
    smallRockGeo,
    largeBoulderMainGeo,
    largeBoulderSideGeo,
    spireMainGeo,
    spireSideGeo,
    crystalGeo,
    pillarShaftGeo,
    pillarCapGeo,
    fencePostGeo,
    fenceRailGeo,
    flowerStemGeo,
    flowerPetalsGeo,
    logGeo,
    cloudPuffGeo,
    lanternGeo,
    lanternMat,
    signGeo,
    signMat,
    getBiomeRockMat,
    addBillboardProp,
  };
}
