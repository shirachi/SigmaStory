// Loot on the ground: XP orbs, coins, item icons and pouches, hovering over a small shadow.
import { itemIconRaster } from '../assets/itemIcons';
import { ITEM_BY_ID } from '../data/items';
import { WorldDrop } from '../sim/types';
import { addBlackOutline } from './outline';
import * as THREE from 'three';

interface DropVisual {
  group: THREE.Group;
  spinObj: THREE.Object3D;
  shadow: THREE.Mesh;
  phase: number;
  spinSpeed: number;
  wobble: boolean;
}

export class DropVisuals {
  private readonly dropVisuals = new Map<string, DropVisual>();
  /** One shared sprite material per item id, so every drop of an item reuses its icon texture. */
  private readonly dropIconMats = new Map<string, THREE.SpriteMaterial | null>();
  private readonly dropOrbGeo = new THREE.OctahedronGeometry(0.17, 0);
  private readonly dropCoinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.055, 10);
  private readonly dropCoinEmblemGeo = new THREE.BoxGeometry(0.12, 0.075, 0.12);
  private readonly dropBagGeo = new THREE.BoxGeometry(0.28, 0.24, 0.28);
  private readonly dropClaspGeo = new THREE.BoxGeometry(0.12, 0.12, 0.31);
  private readonly dropShadowGeo = new THREE.CircleGeometry(0.22, 10);
  private readonly dropShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b121c,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  constructor(private readonly scene: THREE.Scene) {
    this.dropShadowGeo.rotateX(-Math.PI / 2);
  }

  update(drops: readonly Readonly<WorldDrop>[], elapsedTime: number): void {
    const activeIds = new Set<string>();
    for (const d of drops) {
      activeIds.add(d.id);
      let vis = this.dropVisuals.get(d.id);
      if (!vis) {
        const group = new THREE.Group();
        const spinObj = new THREE.Group();
        let spinSpeed = 3.2;
        let wobble = false;

        if (d.kind === 'xp_orb') {
          const orb = new THREE.Mesh(this.dropOrbGeo, new THREE.MeshBasicMaterial({ color: 0x48cae4 }));
          addBlackOutline(orb, 1.25, 1.25, 1.25);
          spinObj.add(orb);
          spinSpeed = 3.4;
          wobble = true;
        } else if (d.kind === 'gold') {
          // Upright embossed two-tone gold coin that spins crisply in 3D!
          const coin = new THREE.Mesh(this.dropCoinGeo, new THREE.MeshBasicMaterial({ color: 0xffc300 }));
          coin.rotation.x = Math.PI / 2;
          addBlackOutline(coin, 1.22, 1.22, 1.22);
          const emblem = new THREE.Mesh(this.dropCoinEmblemGeo, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
          emblem.rotation.x = Math.PI / 2;
          spinObj.add(coin, emblem);
          spinSpeed = 4.2;
        } else if (d.itemId === 'sigma_trace') {
          const prism = new THREE.Mesh(this.dropOrbGeo, new THREE.MeshBasicMaterial({ color: 0x56f0ff }));
          prism.scale.setScalar(1.65);
          addBlackOutline(prism, 1.24, 1.24, 1.24);
          spinObj.add(prism);
          spinSpeed = 2.8;
          wobble = true;
        } else if (d.itemId && this.dropIconMaterial(d.itemId)) {
          // The item's own pixel icon, billboarded and bobbing above its shadow.
          const icon = new THREE.Sprite(this.dropIconMaterial(d.itemId)!);
          icon.scale.set(0.66, 0.66, 1);
          icon.position.y = 0.08;
          spinObj.add(icon);
          spinSpeed = 0;
        } else {
          // Rotating purple-and-gold loot pouch
          const bag = new THREE.Mesh(this.dropBagGeo, new THREE.MeshBasicMaterial({ color: 0xb15eff }));
          addBlackOutline(bag, 1.18, 1.18, 1.18);
          const clasp = new THREE.Mesh(this.dropClaspGeo, new THREE.MeshBasicMaterial({ color: 0xffd166 }));
          clasp.position.y = 0.04;
          spinObj.add(bag, clasp);
          spinSpeed = 2.5;
        }

        group.add(spinObj);
        const shadow = new THREE.Mesh(this.dropShadowGeo, this.dropShadowMat);
        this.scene.add(group);
        this.scene.add(shadow);

        const phase = (d.x * 1.7 + d.z * 2.3) % (Math.PI * 2);
        vis = { group, spinObj, shadow, phase, spinSpeed, wobble };
        this.dropVisuals.set(d.id, vis);
      }

      // Pronounced hovering sine wave + smooth 360° rotation + responsive ground shadow!
      const wave = Math.sin(elapsedTime * 3.8 + vis.phase);
      const hoverY = 0.16 + wave * 0.14;
      vis.group.position.set(d.x, d.y + hoverY, d.z);
      vis.spinObj.rotation.y = elapsedTime * vis.spinSpeed + vis.phase;
      vis.spinObj.rotation.z = vis.wobble ? Math.sin(elapsedTime * 3.0 + vis.phase) * 0.24 : 0;

      const shadowY = Math.max(0.03, d.y - 0.31);
      vis.shadow.position.set(d.x, shadowY, d.z);
      const sScale = 0.92 - wave * 0.2;
      vis.shadow.scale.set(sScale, 1, sScale * 0.8);
    }

    for (const [id, vis] of this.dropVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.group);
        this.scene.remove(vis.shadow);
        this.dropVisuals.delete(id);
      }
    }
  }

  private dropIconMaterial(itemId: string): THREE.SpriteMaterial | null {
    let mat = this.dropIconMats.get(itemId);
    if (mat !== undefined) return mat;
    const item = ITEM_BY_ID[itemId];
    mat = null;
    if (item) {
      const raster = itemIconRaster(item);
      const size = Math.round(Math.sqrt(raster.length / 4));
      // DataTexture rows start at the bottom: flip the top-down icon raster.
      const flipped = new Uint8Array(raster.length);
      const row = size * 4;
      for (let y = 0; y < size; y++) flipped.set(raster.subarray(y * row, (y + 1) * row), (size - 1 - y) * row);
      const tex = new THREE.DataTexture(flipped, size, size, THREE.RGBAFormat);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.35, depthWrite: true });
    }
    this.dropIconMats.set(itemId, mat);
    return mat;
  }
}
