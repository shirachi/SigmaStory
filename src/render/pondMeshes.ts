// Ponds: the layered basin of water, ice or lava, and its drifting surface.
import { TileTextureSet } from '../assets/tileTextures';
import { organicOvalRadiusScale } from '../sim/map';
import { PlayerState, PondDef } from '../sim/types';
import { ParticlePool } from './particlePool';
import * as THREE from 'three';

export class PondMeshes {
  private readonly waterMeshes: Array<{ mesh: THREE.Mesh; tex: THREE.CanvasTexture; baseY: number; isLava: boolean; cx: number; cz: number }> = [];

  constructor(private readonly particles: ParticlePool) {}

  update(player: Readonly<PlayerState>, dt: number, elapsedTime: number): void {
    for (const wm of this.waterMeshes) {
      const speed = wm.isLava ? 0.045 : 0.065;
      wm.tex.offset.x = (elapsedTime * speed) % 1;
      wm.tex.offset.y = Math.sin(elapsedTime * (wm.isLava ? 0.8 : 1.3) + wm.cx) * 0.08;
      // Occasional tiny rising lava ember spark when player is near a lava pool
      if (wm.isLava && Math.hypot(player.x - wm.cx, player.z - wm.cz) < 16 && Math.random() < dt * 2.4) {
        this.particles.spawnBurst(
          wm.cx + (Math.random() - 0.5) * 3.0,
          wm.baseY + 0.08,
          wm.cz + (Math.random() - 0.5) * 2.0,
          1,
          Math.random() > 0.4 ? 0xff9f1c : 0xffe066,
        );
      }
    }
  }

  build(pond: PondDef, parent: THREE.Group, tiles: TileTextureSet): void {
    const segments = 40;
    const bankY = pond.waterY;

    const makeShape = (mult: number) => {
      const shape = new THREE.Shape();
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const sc = organicOvalRadiusScale(a, pond.seed) * mult;
        const px0 = Math.cos(a) * pond.rx * sc;
        const pz0 = Math.sin(a) * pond.rz * sc;
        if (i === 0) shape.moveTo(px0, -pz0);
        else shape.lineTo(px0, -pz0);
      }
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      return geo;
    };

    // 1. Crisp black pixel ink outline framing the basin
    const ink = new THREE.Mesh(
      makeShape(1.1),
      new THREE.MeshBasicMaterial({ color: 0x12161f, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    ink.position.set(pond.cx, bankY + 0.01, pond.cz);
    parent.add(ink);

    // 2. Textured shoreline bank (sandy dirt, icy snow-crust, or charred volcanic basalt)
    const rimTex = pond.lava
      ? tiles.surfaces.obsidian[0]
      : pond.icy
        ? tiles.surfaces.snow[0]
        : tiles.surfaces.dirt[0];
    const bankTex = rimTex.clone();
    bankTex.wrapS = THREE.RepeatWrapping;
    bankTex.wrapT = THREE.RepeatWrapping;
    bankTex.repeat.set(0.6, 0.6);
    bankTex.needsUpdate = true;
    const rim = new THREE.Mesh(
      makeShape(1.06),
      new THREE.MeshLambertMaterial({ map: bankTex }),
    );
    rim.position.set(pond.cx, bankY + 0.018, pond.cz);
    rim.receiveShadow = true;
    parent.add(rim);

    // 3. Recessed dark inner basin wall shadow (gives clear sunken depth instead of flat sticker)
    const basinWallColor = pond.lava ? 0x3b0e0a : pond.icy ? 0x265b80 : 0x164263;
    const basinWall = new THREE.Mesh(
      makeShape(0.97),
      new THREE.MeshBasicMaterial({ color: basinWallColor }),
    );
    basinWall.position.set(pond.cx, bankY + 0.026, pond.cz);
    parent.add(basinWall);

    // 4. Bright shallow shoreline water / glowing molten lava edge
    const shallowColor = pond.lava ? 0xff7b00 : pond.icy ? 0x8cd7fa : 0x4db5e6;
    const shallow = new THREE.Mesh(
      makeShape(0.935),
      pond.lava
        ? new THREE.MeshBasicMaterial({ color: shallowColor })
        : new THREE.MeshLambertMaterial({ color: shallowColor }),
    );
    shallow.position.set(pond.cx, bankY + 0.034, pond.cz);
    shallow.receiveShadow = !pond.lava;
    parent.add(shallow);

    // 5. Animated deep pixel water / flowing magma core
    const baseTex = pond.lava ? tiles.lavaTex : pond.icy ? tiles.iceWater : tiles.surfaces.water[0];
    const tex = baseTex.clone();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.55, 0.55);
    tex.needsUpdate = true;

    const waterMat = pond.lava
      ? new THREE.MeshBasicMaterial({ map: tex })
      : new THREE.MeshLambertMaterial({ map: tex });
    const waterMesh = new THREE.Mesh(makeShape(0.83), waterMat);
    const surfaceY = bankY + 0.044;
    waterMesh.position.set(pond.cx, surfaceY, pond.cz);
    waterMesh.frustumCulled = false;
    waterMesh.receiveShadow = !pond.lava;
    parent.add(waterMesh);
    this.waterMeshes.push({ mesh: waterMesh, tex, baseY: surfaceY, isLava: Boolean(pond.lava), cx: pond.cx, cz: pond.cz });
  }
}
