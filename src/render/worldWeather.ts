import * as THREE from 'three';
import type { WorldTime } from '../sim/worldClock';

const DAY_SKY=new THREE.Color('#26394d');
const NIGHT_SKY=new THREE.Color('#0e1730');
const TWILIGHT_SKY=new THREE.Color('#643f53');
const DAY_LIGHT=new THREE.Color('#ffedd1');
const NIGHT_LIGHT=new THREE.Color('#9eb3ff');
const TWILIGHT_LIGHT=new THREE.Color('#ffc296');
const NIGHT_AMBIENT = new THREE.Color('#9eb5e2');
const DAY_AMBIENT = new THREE.Color('#fff5e0');
const RAIN_SKY=new THREE.Color('#374b5d');
const STRANDS=64;

export class WorldWeather {
  readonly rain: THREE.LineSegments;
  private readonly positions = new Float32Array(STRANDS*6);
  private readonly clockSky = new THREE.Color();

  constructor() {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));
    this.rain=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
      color:'#b9d3ed',transparent:true,opacity:.6,depthWrite:false,
    }));
    this.rain.frustumCulled=false;
    this.rain.visible=false;
  }

  update(time:WorldTime, elapsed:number, x:number, y:number, z:number, inside:boolean, reducedMotion:boolean,
    background:THREE.Color, ambient:THREE.HemisphereLight, sun:THREE.DirectionalLight):void {
    const day=time.daylight;
    this.clockSky.copy(NIGHT_SKY).lerp(DAY_SKY,day).lerp(TWILIGHT_SKY,time.dusk*.61);
    if(time.raining) this.clockSky.lerp(RAIN_SKY,.72);
    background.copy(inside?NIGHT_SKY:this.clockSky);
    ambient.color.copy(NIGHT_AMBIENT).lerp(DAY_AMBIENT,inside?1:day);
    ambient.intensity=inside?1.12:(.64+day*.55)*(time.raining?.86:1);
    sun.color.copy(NIGHT_LIGHT).lerp(DAY_LIGHT,inside?1:day).lerp(TWILIGHT_LIGHT,inside?0:time.dusk);
    sun.intensity=inside?1.03:(.23+day*1.1)*(time.raining?.48:1);
    this.rain.visible=time.raining&&!inside&&!reducedMotion;
    if(!this.rain.visible) return;

    // A single dynamic draw call. Recycle each strand at the edge of the local view.
    const floorX=Math.floor(x/3)*3, floorZ=Math.floor(z/3)*3;
    for(let i=0;i<STRANDS;i++){
      const k=i*6, height=9-(elapsed*14+i*5.17)%10;
      const px=floorX+(i*7.327)%22-11+height*.13;
      const pz=floorZ+(i*3.813)%22-11+height*.08;
      this.positions[k]=px; this.positions[k+1]=y+height; this.positions[k+2]=pz;
      this.positions[k+3]=px+.084; this.positions[k+4]=y+height+.65; this.positions[k+5]=pz+.052;
    }
    this.rain.geometry.attributes.position.needsUpdate=true;
  }
}

