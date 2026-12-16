import * as THREE from 'three';
import { getRegionAmbience, type WeatherOverlayStyle } from '../data/regionAmbience';
import type { WorldTime } from '../sim/worldClock';

const DAY_SKY = new THREE.Color('#26394d');
const NIGHT_SKY = new THREE.Color('#0e1730');
const TWILIGHT_SKY = new THREE.Color('#643f53');
const DAY_LIGHT = new THREE.Color('#ffedd1');
const NIGHT_LIGHT = new THREE.Color('#9eb3ff');
const TWILIGHT_LIGHT = new THREE.Color('#ffc296');
const NIGHT_AMBIENT = new THREE.Color('#9eb5e2');
const DAY_AMBIENT = new THREE.Color('#fff5e0');
const RAIN_SKY = new THREE.Color('#374b5d');
const STRANDS = 64;

export class WorldWeather {
  readonly rain: THREE.LineSegments;
  private readonly material: THREE.LineBasicMaterial;
  private readonly positions = new Float32Array(STRANDS * 6);
  private readonly clockSky = new THREE.Color();
  private readonly regionTint = new THREE.Color();
  private lastColorKey = '';

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.LineBasicMaterial({
      color: '#b9d3ed',
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    this.rain = new THREE.LineSegments(geo, this.material);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
  }

  update(
    time: WorldTime,
    elapsed: number,
    x: number,
    y: number,
    z: number,
    inside: boolean,
    reducedMotion: boolean,
    background: THREE.Color,
    ambient: THREE.HemisphereLight,
    sun: THREE.DirectionalLight,
    zoneId = 'training-meadow',
  ): void {
    const region = getRegionAmbience(zoneId);
    const day = time.daylight;
    this.clockSky.copy(NIGHT_SKY).lerp(DAY_SKY, day).lerp(TWILIGHT_SKY, time.dusk * 0.61);
    if (!inside) {
      this.regionTint.set(region.skyTint);
      this.clockSky.lerp(this.regionTint, region.skyTintStrength);
    }
    if (time.raining) this.clockSky.lerp(RAIN_SKY, 0.72);
    background.copy(inside ? NIGHT_SKY : this.clockSky);
    ambient.color.copy(NIGHT_AMBIENT).lerp(DAY_AMBIENT, inside ? 1 : day);
    ambient.intensity = inside ? 1.12 : (0.64 + day * 0.55) * (time.raining ? 0.86 : 1);
    sun.color.copy(NIGHT_LIGHT).lerp(DAY_LIGHT, inside ? 1 : day).lerp(TWILIGHT_LIGHT, inside ? 0 : time.dusk);
    sun.intensity = inside ? 1.03 : (0.23 + day * 1.1) * (time.raining ? 0.48 : 1);

    if (inside || reducedMotion) {
      this.rain.visible = false;
      return;
    }

    this.rain.visible = true;
    const raining = time.raining;
    const style: WeatherOverlayStyle | 'rain' = raining ? 'rain' : (zoneId === 'vermilion-kilns' ? 'embers' : region.overlay);
    const colorStr = raining ? '#b9d3ed' : (zoneId === 'vermilion-kilns' ? '#ff922b' : region.overlayColor);
    const opacity = raining ? 0.6 : region.overlayOpacity;
    const activeCount = raining ? STRANDS : Math.min(STRANDS, region.overlayStrands);

    if (this.lastColorKey !== colorStr) {
      this.lastColorKey = colorStr;
      this.material.color.set(colorStr);
    }
    this.material.opacity = opacity;
    this.rain.geometry.setDrawRange(0, activeCount * 2);

    const floorX = Math.floor(x / 3) * 3;
    const floorZ = Math.floor(z / 3) * 3;

    for (let i = 0; i < activeCount; i++) {
      const k = i * 6;
      const baseX = floorX + ((i * 7.327) % 22) - 11;
      const baseZ = floorZ + ((i * 3.813) % 22) - 11;

      if (style === 'rain') {
        const h = 9 - ((elapsed * 14 + i * 5.17) % 10);
        const px = baseX + h * 0.13;
        const pz = baseZ + h * 0.08;
        this.positions[k] = px;
        this.positions[k + 1] = y + h;
        this.positions[k + 2] = pz;
        this.positions[k + 3] = px + 0.084;
        this.positions[k + 4] = y + h + 0.65;
        this.positions[k + 5] = pz + 0.052;
      } else if (style === 'snow') {
        const h = 7.5 - ((elapsed * 2.1 + i * 3.91) % 8.2);
        const sway = Math.sin(elapsed * 1.8 + i * 1.3) * 0.65;
        const px = baseX + sway - h * 0.18;
        const pz = baseZ + Math.cos(elapsed * 1.4 + i) * 0.45;
        this.positions[k] = px;
        this.positions[k + 1] = y + h;
        this.positions[k + 2] = pz;
        this.positions[k + 3] = px - 0.09;
        this.positions[k + 4] = y + h + 0.14;
        this.positions[k + 5] = pz + 0.06;
      } else if (style === 'embers' || style === 'rift_spores') {
        const h = 0.25 + ((elapsed * 1.85 + i * 2.73) % 6.2);
        const swirl = Math.sin(elapsed * 2.3 + i * 1.7) * 0.48;
        const px = baseX + swirl;
        const pz = baseZ + Math.cos(elapsed * 2.0 + i * 1.1) * 0.48;
        this.positions[k] = px;
        this.positions[k + 1] = y + h;
        this.positions[k + 2] = pz;
        this.positions[k + 3] = px + 0.045;
        this.positions[k + 4] = y + h + 0.17;
        this.positions[k + 5] = pz + 0.045;
      } else if (style === 'leaves') {
        const h = 6.4 - ((elapsed * 1.15 + i * 4.13) % 6.8);
        const flutter = Math.sin(elapsed * 2.4 + i * 1.9) * 0.85;
        const px = baseX + flutter + (6.4 - h) * 0.24;
        const pz = baseZ + Math.cos(elapsed * 1.7 + i * 1.4) * 0.55;
        const tilt = Math.sin(elapsed * 4.2 + i) * 0.09;
        this.positions[k] = px;
        this.positions[k + 1] = y + h;
        this.positions[k + 2] = pz;
        this.positions[k + 3] = px + 0.14;
        this.positions[k + 4] = y + h + 0.06 + tilt;
        this.positions[k + 5] = pz + 0.09;
      } else if (style === 'wind_wisps' || style === 'sea_spray') {
        const drift = (elapsed * 4.6 + i * 3.3) % 22;
        const px = floorX - 11 + drift;
        const h = 0.7 + ((i * 1.93) % 4.6) + Math.sin(elapsed * 1.6 + i) * 0.28;
        const pz = baseZ + Math.sin(elapsed * 1.3 + i) * 0.35;
        this.positions[k] = px;
        this.positions[k + 1] = y + h;
        this.positions[k + 2] = pz;
        this.positions[k + 3] = px + (style === 'wind_wisps' ? 0.42 : 0.22);
        this.positions[k + 4] = y + h + 0.05;
        this.positions[k + 5] = pz + 0.06;
      } else {
        const h = 0.65 + ((i * 1.67) % 4.4) + Math.sin(elapsed * 1.1 + i * 1.3) * 0.42;
        const px = baseX + Math.sin(elapsed * 0.75 + i * 1.7) * 0.6;
        const pz = baseZ + Math.cos(elapsed * 0.68 + i * 1.2) * 0.6;
        this.positions[k] = px;
        this.positions[k + 1] = y + h;
        this.positions[k + 2] = pz;
        this.positions[k + 3] = px + 0.07;
        this.positions[k + 4] = y + h + 0.09;
        this.positions[k + 5] = pz + 0.07;
      }
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }
}
