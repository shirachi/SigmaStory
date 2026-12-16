import {acquire,release} from './castPool';
import {quality} from './combatBudget';
import * as THREE from 'three';
import {modern} from './jade';
import {shaft,varnish,DRAW_HEIGHT} from './flight';
import { CastArt } from './castArt';
import { breaker, fireCircle, tidalWake } from './elementalArt';
import {
  CLASS_SKILLS_TIER3, TIDAL_APEX_BACK, TIDAL_REACH, TIDAL_WAVE_TIME, WING_CHARGE_TIME,
  WING_SCISSOR_HALF_ARC_DEG,
} from '../data/items';
import { tidalFrontFromApex, tidalHalfWidth } from '../sim/tidalWave';
import type { PlayerState, ProjectileState, SimEvent, SummonState } from '../sim/types';
export type SparkFn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life: number, gravity: number) => void;
export type RingFn = (x: number, y: number, z: number, radius: number, color: number) => void;
interface FadeFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  kind: 'thrust' | 'wave' | 'pulse';
  angle: number;
  from: number;
  to: number;
  baseX: number;
  baseZ: number;
  reach: number;
  done: boolean;
}
interface FallingArrow {
  mesh: THREE.Mesh;
  delay: number;
  floorY: number;
  impact: boolean;
}
interface Sword {
  group: THREE.Group;
  blade: THREE.Mesh;
  core: THREE.Mesh;
  tip: THREE.Mesh;
  bladeMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  baseColor: number;
  side: number;
}
interface ShotVisual {
  group: THREE.Group;
  kind: 'arrow' | 'venom_arrow' | 'flame_arrow' | 'comet_arrow' | 'ice_javelin' | 'fireball' | 'arcane_bolt';
  seen: number;
  tail?: THREE.Mesh;
}
interface CenturionRig {
  group: THREE.Group;
  body: THREE.Group;
  spear: THREE.Group;
  arm: THREE.Mesh;
  yaw: number;
}
const MAX_FADE_FX = 40;
const MAX_FALLING_ARROWS = 36;
const ARROWS_PER_RING = 14;
import { BEAM_SCALE } from '../data/fourthJob';
const BEAM_REACH = CLASS_SKILLS_TIER3.Mage[0].reach;
const WING_HALF_ARC = (WING_SCISSOR_HALF_ARC_DEG * Math.PI) / 180;
const SHEAR_TIME = 0.16;
const SHEAR_HOLD = 0.1;
const SHEAR_FADE = 0.22;
const SHEAR_CROSS = 0.14;
const BLADE_START = 0.06;
const TIP_LEN = 0.11;
const TIP_REACH = TIP_LEN * 0.35 + 0.06 * Math.SQRT2;
const STRIKE_SWORD_SCALE = 2.1;
const WATER_BLADE = 0x3fc8ff;
const FLAME_BLADE = 0xff5a1f;
const WING_STRIKE_Y = 0.7;
const WING_CHARGE_Y = 0.9;
const WING_ORBIT_HUB = 0.32;
const WING_ORBIT_TILT = 0.3;
const TRAIL_CAP = 96;
const TRAIL_LIFE = 0.32;
const TRAIL_STEP = 0.06;
const TRAIL_IN_CHARGE = 0.5;
const TRAIL_IN_STRIKE = 0.7;
const WATER_TRAIL = 0x1f3cff;
const FLAME_TRAIL = 0xa00a18;
const WATER_ARC = 0x2f6bff;
const FLAME_ARC = 0xe0202a;
const CROSS_PURPLE = 0x8a2be2;
const ARC_SEGMENTS = 40;
const ARC_THICKNESS = 0.3;
const CROSS_ARC_HALF = 0.62;
const tmpVec = new THREE.Vector3();
const tmpColor = new THREE.Color();
interface WingPose {
  x: number;
  y: number;
  z: number;
  aim: number;
  theta: number;
  tilt: number;
  scale: number;
  blade: number;
  hub: number;
  trailIn: number;
}
interface SwordTrail {
  mesh: THREE.Mesh;
  position: THREE.BufferAttribute;
  color: THREE.BufferAttribute;
  samples: Float32Array;
  times: Float32Array;
  head: number;
  count: number;
  r: number;
  g: number;
  b: number;
}

function blankPose(): WingPose {
  return { x: 0, y: 0, z: 0, aim: 0, theta: 0, tilt: 0, scale: 1, blade: 1, hub: 0, trailIn: TRAIL_IN_CHARGE };
}

function crescentGeometry(a0: number, a1: number, thickness: number, segments: number): THREE.BufferGeometry {
  const pos = new Float32Array((segments + 1) * 6);
  const col = new Float32Array((segments + 1) * 8);
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const a = a0 + (a1 - a0) * u;
    const inner = 1 - thickness * Math.pow(Math.sin(Math.PI * u), 0.7);
    const c = Math.cos(a), s = Math.sin(a);
    pos.set([c, 0, s, c * inner, 0, s * inner], i * 6);
    col.set([1, 1, 1, 1, 1, 1, 1, 0.08], i * 8);
    if (i < segments) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}

export class SkillVfx {
  private readonly castArt:CastArt;
  private readonly inferno = fireCircle();
  private readonly wake = tidalWake();
  private wakeAge = Infinity;
  private readonly outlineMat = new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.BackSide });
  private readonly thrustGeo = new THREE.OctahedronGeometry(1).scale(.5,.065,.14).translate(.5,0,0);
  private readonly waveGeo = breaker(false);
  private readonly foamGeo = breaker(true);
  private readonly pulseDiscGeo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  private readonly pulseRingGeo = new THREE.RingGeometry(0.88, 1, 64).rotateX(-Math.PI / 2);
  private readonly fallingArrowGeo = shaft('comet_arrow').rotateZ(-Math.PI/2);
  private readonly beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);

  private readonly thrustMat = new THREE.MeshBasicMaterial({ color: 0xf1f7ff, transparent: true, opacity: 0.95, depthWrite: false });
  private readonly waveMat = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false });
  private readonly foamMat = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false });
  private readonly pulseDiscMat = new THREE.MeshBasicMaterial({
    color: 0xff4a00, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  private readonly pulseRingMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  private readonly arrowMat = varnish();

  private readonly gripGeo = new THREE.BoxGeometry(0.34, 0.07, 0.07).translate(-0.17, 0, 0);
  private readonly pommelGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(-0.38, 0, 0);
  private readonly guardGeo = new THREE.BoxGeometry(0.08, 0.08, 0.56).translate(0.02, 0, 0);
  private readonly swordBladeGeo = new THREE.BoxGeometry(1, 0.05, 0.17).translate(0.5, 0, 0);
  private readonly swordCoreGeo = new THREE.BoxGeometry(1, 0.062, 0.05).translate(0.5, 0, 0);
  private readonly swordTipGeo = new THREE.BoxGeometry(0.12, 0.05, 0.12).rotateY(Math.PI / 4);
  private readonly swordOutlineMat = new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.BackSide, transparent: true });
  private readonly gripMat = new THREE.MeshBasicMaterial({ color: 0x3b2a1e, transparent: true });
  private readonly goldMat = new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true });
  private readonly trailMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  private readonly slashArcGeo = crescentGeometry(WING_HALF_ARC, -SHEAR_CROSS, ARC_THICKNESS, ARC_SEGMENTS);
  private readonly crossArcGeo = crescentGeometry(-CROSS_ARC_HALF, CROSS_ARC_HALF, ARC_THICKNESS * 1.35, 24);
  private readonly crossCutGeo = (() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0.1, 0, 0, 0.55, 0, 0.05, 0.55, 0, -0.05, 1.04, 0, 0]), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5]), 4));
    geo.setIndex([0, 1, 2, 1, 3, 2]);
    geo.computeBoundingSphere();
    return geo;
  })();
  private readonly arcMat = (color: number) => new THREE.MeshBasicMaterial({
    color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  private readonly waterArcMat = this.arcMat(WATER_ARC);
  private readonly flameArcMat = this.arcMat(FLAME_ARC);
  private readonly crossArcMat = this.arcMat(CROSS_PURPLE);

  private readonly cTorsoGeo = new THREE.BoxGeometry(0.22, 0.34, 0.36);
  private readonly cChestGeo = new THREE.BoxGeometry(0.03, 0.22, 0.26);
  private readonly cBeltGeo = new THREE.BoxGeometry(0.24, 0.05, 0.38);
  private readonly cSkirtGeo = new THREE.CylinderGeometry(0.17, 0.12, 0.22, 6);
  private readonly cMistGeo = new THREE.ConeGeometry(0.13, 0.46, 6).rotateX(Math.PI);
  private readonly cPauldronGeo = new THREE.BoxGeometry(0.2, 0.08, 0.13);
  private readonly cHeadGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private readonly cHelmGeo = new THREE.BoxGeometry(0.19, 0.1, 0.19);
  private readonly cCheekGeo = new THREE.BoxGeometry(0.08, 0.1, 0.02);
  private readonly cCrestGeo = new THREE.BoxGeometry(0.05, 0.13, 0.32);
  private readonly cEyeGeo = new THREE.BoxGeometry(0.02, 0.025, 0.03);
  private readonly cArmGeo = new THREE.BoxGeometry(0.08, 0.2, 0.08).translate(0, -0.08, 0);
  private readonly cShieldGeo = new THREE.BoxGeometry(0.05, 0.4, 0.3);
  private readonly cBossGeo = new THREE.BoxGeometry(0.04, 0.09, 0.09);
  private readonly cShaftGeo = new THREE.BoxGeometry(1.32, 0.035, 0.035).translate(0.2, 0, 0);
  private readonly cSpearHeadGeo = new THREE.OctahedronGeometry(0.09, 0).scale(2.2, 0.6, 1);
  private readonly iceMat = new THREE.MeshBasicMaterial({ color: 0x8fd8ff });
  private readonly icePaleMat = new THREE.MeshBasicMaterial({ color: 0xe3f8ff });
  private readonly iceDeepMat = new THREE.MeshBasicMaterial({ color: 0x3a8fd6 });
  private readonly iceSteelMat = new THREE.MeshBasicMaterial({ color: 0x5fb8ef });
  private readonly mistMat = new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.7, depthWrite: false });
  private readonly mistFadeMat = new THREE.MeshBasicMaterial({ color: 0xdff7ff, transparent: true, opacity: 0.32, depthWrite: false });
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  private readonly whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  private readonly arrowShapes = {arrow:shaft('arrow'), flame_arrow:shaft('flame_arrow'),
    venom_arrow:shaft('venom_arrow'),comet_arrow:shaft('comet_arrow')};
  private readonly flareCore = new THREE.SphereGeometry(.24,16,10).scale(1.5,1,1);
  private readonly boltCore = new THREE.OctahedronGeometry(.24).scale(2.2,.8,.8);
  private readonly flareMetal = new THREE.MeshBasicMaterial({color:0xffe59d});
  private readonly boltMetal = new THREE.MeshBasicMaterial({color:0xd9fcff});
  private readonly flareSkin = new THREE.MeshBasicMaterial({color:0xff672c,side:THREE.DoubleSide});
  private readonly boltSkin = new THREE.MeshBasicMaterial({color:0x9c82fc,side:THREE.DoubleSide});
  private readonly shotHelix = (() => {
    const positions:number[]=[],index:number[]=[];
    for(let i=0;i<=36;i++){
      const u=i/36,r=.29*Math.sin(u*Math.PI)**.8,a=u*4.6;
      for(const phase of [a,a+.9])positions.push(.35-u*1.52,r*Math.cos(phase),r*Math.sin(phase));
      if(i){const j=i*2;index.push(j-2,j-1,j,j,j-1,j+1);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(index);return g;
  })();
  private readonly cometTailGeo = new THREE.ConeGeometry(0.19, 1.7, 8).rotateZ(Math.PI / 2).translate(-1.45, 0, 0);
  private readonly cometCoreGeo = new THREE.ConeGeometry(0.08, 1.1, 6).rotateZ(Math.PI / 2).translate(-1.15, 0, 0);
  private readonly javShaftGeo = new THREE.BoxGeometry(0.72, 0.04, 0.04).translate(-0.2, 0, 0);
  private readonly javHeadGeo = new THREE.OctahedronGeometry(0.08, 0).scale(2.2, 0.7, 0.9).translate(0.2, 0, 0);
  private readonly javFinGeo = new THREE.BoxGeometry(0.12, 0.1, 0.012).translate(-0.5, 0, 0);
  private readonly cometTailMat = new THREE.MeshBasicMaterial({
    color: 0xffa94d, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  private readonly cometCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b0, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  private readonly beamBraid = new THREE.Group();
  private readonly beamCore: THREE.Mesh;
  private readonly beamHalo: THREE.Mesh;
  private readonly wingGroup = new THREE.Group();
  private readonly swords: Sword[] = [];
  private readonly fx: FadeFx[] = [];
  private readonly arrows: FallingArrow[] = [];
  private readonly arrowPool: THREE.Mesh[] = [];
  private readonly centurions = new Map<string, CenturionRig>();
  private readonly centurionPool: CenturionRig[] = [];
  private readonly shots = new Map<string, ShotVisual>();
  private readonly shotPool: ShotVisual[] = [];
  private frame = 0;
  private shear: { life: number; x: number; y: number; z: number; angle: number; reach: number; crossed: boolean; crossAt: number } | null = null;
  private readonly trails: SwordTrail[] = [];
  private readonly pose = blankPose();
  private readonly lastPose = blankPose();
  private readonly lerpPose = blankPose();
  private hasLastPose = false;
  private trailClock = 0;
  private readonly slashGroup = new THREE.Group();
  private readonly waterArc: THREE.Mesh;
  private readonly crossArc: THREE.Mesh;
  private readonly crossCut: THREE.Mesh;

  constructor(private readonly scene: THREE.Scene, private readonly spark: SparkFn, private readonly ring: RingFn) {
    this.castArt=new CastArt(scene);
    this.wake.visible=false;
    scene.add(this.inferno.group,this.wake);
    this.beamHalo = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({
      color: 0xb197fc, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.beamCore = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: 0xf3f0ff, transparent: true, opacity: 0.95 }));
    this.beamHalo.visible = this.beamCore.visible = false;
    const strand=new THREE.CatmullRomCurve3(Array.from({length:85},(_,i)=>{
      const t=i/84, a=t*5*Math.PI, r=.14*(.45+.55*Math.sin(t*Math.PI));
      return new THREE.Vector3(t*BEAM_REACH,r*Math.cos(a),r*Math.sin(a));
    }));
    const braidGeo=new THREE.TubeGeometry(strand,84,.026,5,false);
    for(const [phase,color] of [[0,0xe9c3ff],[Math.PI,0x94edff]]){
      const thread=new THREE.Mesh(braidGeo,new THREE.MeshBasicMaterial({color}));
      thread.rotation.x=phase;this.beamBraid.add(thread);
    }
    this.beamBraid.visible=false;
    scene.add(this.beamHalo, this.beamCore,this.beamBraid);

    this.swords.push(this.buildSword(-1, WATER_BLADE, 0xe0fbff), this.buildSword(1, FLAME_BLADE, 0xfff0a0));
    for (const sword of this.swords) this.wingGroup.add(sword.group);
    this.wingGroup.visible = false;
    scene.add(this.wingGroup);

    this.trails.push(this.buildTrail(WATER_TRAIL, 'wing_trail_water'), this.buildTrail(FLAME_TRAIL, 'wing_trail_flame'));
    const arc = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, order: number) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      this.slashGroup.add(mesh);
      return mesh;
    };
    arc(this.slashArcGeo, this.flameArcMat, 'wing_arc_flame', 3);
    this.waterArc = arc(this.slashArcGeo, this.waterArcMat, 'wing_arc_water', 3);
    const mirroredAcrossAttackLine = -1;
    this.waterArc.scale.z = mirroredAcrossAttackLine;
    this.crossArc = arc(this.crossArcGeo, this.crossArcMat, 'wing_arc_cross', 4);
    this.crossCut = arc(this.crossCutGeo, this.crossArcMat, 'wing_cross_cut', 4);
    this.slashGroup.visible = false;
    scene.add(this.slashGroup);
  }

  handle(ev: SimEvent): void {
    switch (ev.type) {
      case 'cast_art': this.castArt.play(ev);break;
      case 'thrust':
        this.addFade('thrust', this.thrustMat, this.thrustGeo, ev.x, ev.y, ev.z, ev.angle, 0, 0, ev.reach, 0.13);
        this.spark(ev.x + Math.cos(ev.angle) * ev.reach, ev.y, ev.z + Math.sin(ev.angle) * ev.reach,
          Math.cos(ev.angle) * 3, 1.2, Math.sin(ev.angle) * 3, 0xffffff, 0.2, 4);
        break;
      case 'ember_storm': {
        for (let i = 0; i < 9; i++) {
          const a = ev.angle + (i / 8 - 0.5) * 2.4;
          const r = ev.reach * (0.55 + (i % 3) * 0.17);
          const color = i % 3 === 0 ? 0xfff3b0 : i % 3 === 1 ? 0xffb703 : 0xff5400;
          this.spark(ev.x + Math.cos(a) * r, ev.y, ev.z + Math.sin(a) * r,
            Math.cos(a) * 1.4, 1.8 + (i % 4) * 0.5, Math.sin(a) * 1.4, color, 0.55, -1.2);
        }
        break;
      }
      case 'scissor_slash':
        this.shear = { life: 0, x: ev.x, y: ev.y, z: ev.z, angle: ev.angle, reach: ev.reach, crossed: false, crossAt: 0 };
        break;
      case 'tidal_wave': {
        const ax = ev.x - Math.cos(ev.angle) * TIDAL_APEX_BACK;
        const az = ev.z - Math.sin(ev.angle) * TIDAL_APEX_BACK;
        this.wake.position.set(ev.x,ev.y-.23,ev.z);
        this.wake.rotation.y=-ev.angle;
        this.wakeAge=0;
        const life = TIDAL_WAVE_TIME + 0.14;
        this.addFade('wave', this.waveMat, this.waveGeo, ax, ev.y - 0.24, az, ev.angle, 2.4, 0.96, ev.reach, life);
        const foam = this.addFade('wave', this.foamMat, this.foamGeo, ax, ev.y - 0.24, az, ev.angle, 2.4, 0.99, ev.reach, life);
        if (foam) foam.done = true;
        break;
      }
      case 'inferno_pulse': {
        this.addFade('pulse', this.pulseDiscMat, this.pulseDiscGeo, ev.x, ev.y, ev.z, 0, 0.16, ev.radius, ev.radius, 0.6);
        this.addFade('pulse', this.pulseRingMat, this.pulseRingGeo, ev.x, ev.y + 0.02, ev.z, 0, 0.22, ev.radius, ev.radius, 0.5);
        this.addFade('pulse', this.pulseRingMat, this.pulseRingGeo, ev.x, ev.y + 0.03, ev.z, 0, 0.18, ev.radius * 0.6, ev.radius, 0.42);
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * Math.PI * 2;
          const r = ev.radius * (i % 2 ? 0.97 : 0.55);
          this.spark(ev.x + Math.cos(a) * r, ev.y + 0.15, ev.z + Math.sin(a) * r, Math.cos(a) * 1.2, 2.2 + (i % 3) * 0.6,
            Math.sin(a) * 1.2, i % 3 === 0 ? 0xfff3b0 : i % 3 === 1 ? 0xff922b : 0xff4500, 0.6, -1.4);
        }
        break;
      }
      case 'arrow_ring':
        this.ring(ev.x, ev.y, ev.z, ev.radius, 0xffe066);
        for (let i = 0; i < ARROWS_PER_RING && this.arrows.length < MAX_FALLING_ARROWS; i++) {
          const r = ev.radius * (i < 8 ? 0.95 : Math.sqrt((i - 7) / 7) * 0.8);
          const a = i * 2.39996;
          const mesh = this.arrowPool.pop() ?? new THREE.Mesh(this.fallingArrowGeo, this.arrowMat);
          mesh.position.set(ev.x + Math.cos(a) * r, ev.y + 5.5 + (i % 3) * 0.6, ev.z + Math.sin(a) * r);
          mesh.visible = true;
          this.scene.add(mesh);
          this.arrows.push({ mesh, delay: (i % 5) * 0.04, floorY: ev.y, impact: false });
        }
        break;
      case 'affliction_fx':
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1;
          this.spark(ev.x + Math.cos(a) * 0.2, ev.y, ev.z + Math.sin(a) * 0.2, Math.cos(a) * 0.4, 1.3, Math.sin(a) * 0.4, ev.color, 0.5, -0.6);
        }
        break;
      default:
        break;
    }
  }

  update(player: Readonly<PlayerState>, summons: readonly Readonly<SummonState>[], projectiles: readonly Readonly<ProjectileState>[],
    dt: number, time: number): void {
    this.castArt.update(dt);
    if(Number.isFinite(this.wakeAge)){
      this.wakeAge+=dt;
      this.wake.visible=this.wakeAge<TIDAL_WAVE_TIME+.28;
      if(!this.wake.visible) this.wakeAge=Infinity;
      else {
        const u=this.wake.material.uniforms, run=tidalFrontFromApex(this.wakeAge)-TIDAL_APEX_BACK;
        u.run.value=run;u.age.value=this.wakeAge;u.alpha.value=Math.min(1,(TIDAL_WAVE_TIME+.28-this.wakeAge)/.28);
        if(this.wakeAge<TIDAL_WAVE_TIME && Math.random()<dt*55){
          const a=-this.wake.rotation.y, c=Math.cos(a),s=Math.sin(a),side=(Math.random()*2-1)*tidalHalfWidth(run)*.92;
          this.spark(this.wake.position.x+c*run-s*side,this.wake.position.y+1.1+Math.random(),this.wake.position.z+s*run+c*side,
            c*2.5,2.4+Math.random(),s*2.5,0xcafdf4,.38,8);
        }
      }
    }
    const field=player.inferno;
    this.inferno.group.visible=!!field && !player.dead;
    if(field && !player.dead){
      this.inferno.clock.value=field.age;
      this.inferno.fade.value=Math.min(1,(5-field.age)*3);
      this.inferno.group.position.set(field.x,field.y+.065,field.z);
      this.inferno.group.scale.set(field.radius,1.35,field.radius);
      if(Math.random()<dt*32){
        const a=Math.random()*Math.PI*2,r=field.radius*(.78+Math.random()*.20);
        this.spark(field.x+r*Math.cos(a),field.y+.32,field.z+r*Math.sin(a),.15,1.5+Math.random(),.1,Math.random()<.5?0xff813e:0xffd776,.65,-.5);
      }
    }
    this.frame++;
    this.updateBeam(player, dt, time);
    this.updateWings(player, dt, time);
    this.updateCenturions(summons, dt, time);
    this.updateShots(projectiles, dt, time);
    this.updateFades(dt);
    this.updateArrows(dt);
  }

  static drawsProjectile(style: ProjectileState['style']): style is ShotVisual['kind'] {
    return style==='arrow'||style==='flame_arrow'||style==='venom_arrow'||style==='comet_arrow'||style==='ice_javelin'||style==='arcane_bolt'||style==='fireball';
  }

  private outline(mesh: THREE.Mesh, pad = 0.018, mat: THREE.Material = this.outlineMat): THREE.Mesh {
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const size = box.getSize(tmpVec);
    const sx = (size.x + 2 * pad) / Math.max(size.x, 1e-3);
    const sy = (size.y + 2 * pad) / Math.max(size.y, 1e-3);
    const sz = (size.z + 2 * pad) / Math.max(size.z, 1e-3);
    const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, cz = (box.min.z + box.max.z) / 2;
    const line = new THREE.Mesh(geo, mat);
    line.scale.set(sx, sy, sz);
    line.position.set(cx * (1 - sx), cy * (1 - sy), cz * (1 - sz));
    mesh.add(line);
    return mesh;
  }

  private part(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number,
    outlined = true, outlineMat: THREE.Material = this.outlineMat): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (outlined) this.outline(mesh, 0.018, outlineMat);
    parent.add(mesh);
    return mesh;
  }

  private buildSword(side: number, bladeColor: number, coreColor: number): Sword {
    const group = new THREE.Group();
    const bladeMat = new THREE.MeshBasicMaterial({ color: bladeColor, transparent: true, opacity: 0.95, depthWrite: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.95, depthWrite: false });
    const om = this.swordOutlineMat;
    group.name = side < 0 ? 'wing_sword_water' : 'wing_sword_flame';
    const grip = this.part(this.gripGeo, this.gripMat, group, 0, 0, 0, true, om);
    const pommel = this.part(this.pommelGeo, this.goldMat, group, 0, 0, 0, true, om);
    const guard = this.part(this.guardGeo, this.goldMat, group, 0, 0, 0, true, om);
    const blade = this.part(this.swordBladeGeo, bladeMat, group, BLADE_START, 0, 0, true, om);
    const core = this.part(this.swordCoreGeo, coreMat, group, BLADE_START, 0, 0, false);
    const tip = this.part(this.swordTipGeo, bladeMat, group, 0, 0, 0, true, om);
    tip.name = 'sword_tip';
    for (const mesh of [grip, pommel, guard, blade, tip]) mesh.renderOrder = 1;
    core.renderOrder = 2;
    const sword = { group, blade, core, tip, bladeMat, coreMat, baseColor: bladeColor, side };
    this.setSwordLength(sword, 1.5);
    return sword;
  }

  private setSwordLength(sword: Sword, bladeLength: number): void {
    sword.blade.scale.x = sword.core.scale.x = bladeLength;
    sword.tip.position.x = BLADE_START + bladeLength + TIP_LEN * 0.35;
  }

  private buildTrail(tint: number, name: string): SwordTrail {
    const geo = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(TRAIL_CAP * 6), 3);
    const color = new THREE.BufferAttribute(new Float32Array(TRAIL_CAP * 6), 3);
    position.setUsage(THREE.DynamicDrawUsage);
    color.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', position);
    geo.setAttribute('color', color);
    const index = new Uint16Array((TRAIL_CAP - 1) * 6);
    for (let i = 0; i < TRAIL_CAP - 1; i++) index.set([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2], i * 6);
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geo, this.trailMat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.visible = false;
    this.scene.add(mesh);
    tmpColor.setHex(tint);
    return {
      mesh, position, color, samples: new Float32Array(TRAIL_CAP * 6), times: new Float32Array(TRAIL_CAP), head: 0, count: 0,
      r: tmpColor.r, g: tmpColor.g, b: tmpColor.b,
    };
  }

  private buildCenturion(): CenturionRig {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    this.part(this.cTorsoGeo, this.iceMat, body, 0, 0, 0);
    this.part(this.cChestGeo, this.icePaleMat, body, 0.12, 0.03, 0);
    this.part(this.cBeltGeo, this.iceDeepMat, body, 0, -0.19, 0);
    this.part(this.cSkirtGeo, this.mistMat, body, 0, -0.32, 0);
    this.part(this.cMistGeo, this.mistFadeMat, body, 0, -0.64, 0, false);
    this.part(this.cPauldronGeo, this.icePaleMat, body, 0, 0.15, 0.23);
    this.part(this.cPauldronGeo, this.icePaleMat, body, 0, 0.15, -0.23);
    this.part(this.cHeadGeo, this.icePaleMat, body, 0.01, 0.28, 0);
    this.part(this.cHelmGeo, this.iceSteelMat, body, -0.005, 0.355, 0);
    this.part(this.cCheekGeo, this.iceSteelMat, body, 0.05, 0.26, 0.09);
    this.part(this.cCheekGeo, this.iceSteelMat, body, 0.05, 0.26, -0.09);
    this.part(this.cCrestGeo, this.whiteMat, body, -0.01, 0.47, 0);
    this.part(this.cEyeGeo, this.eyeMat, body, 0.09, 0.29, 0.04, false);
    this.part(this.cEyeGeo, this.eyeMat, body, 0.09, 0.29, -0.04, false);
    this.part(this.cShieldGeo, this.iceDeepMat, body, 0.12, -0.03, -0.27);
    this.part(this.cBossGeo, this.icePaleMat, body, 0.15, -0.03, -0.27);
    const arm = this.part(this.cArmGeo, this.iceMat, body, 0.02, 0.12, 0.25);
    const spear = new THREE.Group();
    spear.position.set(0.12, -0.02, 0.27);
    this.part(this.cShaftGeo, this.icePaleMat, spear, 0, 0, 0);
    this.part(this.cSpearHeadGeo, this.whiteMat, spear, 0.98, 0, 0);
    body.add(spear);
    return { group, body, spear, arm, yaw: 0 };
  }

  private buildShot(kind: ShotVisual['kind']): ShotVisual {
    const group = new THREE.Group();
    if (kind === 'fireball' || kind === 'arcane_bolt') {
      const fire = kind === 'fireball';
      const core = new THREE.Mesh(fire ? this.flareCore : this.boltCore, fire ? this.flareMetal : this.boltMetal);
      group.add(core);
      for(let i=0;i<3;i++) {
        const tongue=new THREE.Mesh(this.shotHelix,fire?this.flareSkin:this.boltSkin);
        tongue.rotation.x=i*Math.PI*2/3; group.add(tongue);
      }
      return {group,kind,seen:0};
    }
    if (kind !== 'ice_javelin') {
      const arrow=new THREE.Mesh(this.arrowShapes[kind],this.arrowMat);
      group.add(arrow);
      if(kind==='comet_arrow'){
        const tail=this.part(this.cometTailGeo,this.cometTailMat,group,0,0,0,false);
        this.part(this.cometCoreGeo,this.cometCoreMat,group,0,0,0,false);
        group.scale.setScalar(1.3);
        return {group,kind,seen:0,tail};
      }
      return {group,kind,seen:0};
    }
    this.part(this.javShaftGeo, this.icePaleMat, group, 0, 0, 0);
    this.part(this.javHeadGeo, this.whiteMat, group, 0, 0, 0);
    this.part(this.javFinGeo, this.iceMat, group, 0, 0, 0);
    this.part(this.javFinGeo, this.iceMat, group, 0, 0, 0).rotation.x = Math.PI / 2;
    return { group, kind, seen: 0 };
  }

  private addFade(kind: FadeFx['kind'], mat: THREE.MeshBasicMaterial, geo: THREE.BufferGeometry, x: number, y: number, z: number,
    angle: number, from: number, to: number, reach: number, maxLife: number): FadeFx | null {
    if (this.fx.length >= MAX_FADE_FX) return null;
    const mesh=acquire(geo,mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = -angle;
    if (kind === 'wave') {
      mesh.name = 'tidal_wave';
      mesh.scale.set(tidalFrontFromApex(0), from, tidalFrontFromApex(0));
    } else if (kind === 'pulse') {
      mesh.name = 'inferno_pulse';
      mesh.scale.setScalar(0.3);
    }
    this.scene.add(mesh);
    const fx: FadeFx = { mesh, life: 0, maxLife, kind, angle, from, to, baseX: x, baseZ: z, reach, done: false };
    this.fx.push(fx);
    return fx;
  }

  private updateFades(dt: number): void {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life += dt;
      const mat = f.mesh.material as THREE.MeshBasicMaterial;
      if (f.life >= f.maxLife) {
        this.scene.remove(f.mesh);
        release(f.mesh);
        this.fx.splice(i, 1);
        continue;
      }
      const t = f.life / f.maxLife;
      if (f.kind === 'thrust') {
        f.mesh.scale.set(f.reach * Math.min(1, 0.35 + t * 1.6), 1, 1 - t * 0.5);
        mat.opacity = 0.95 * (1 - t);
      } else if (f.kind === 'wave') {
        const k = tidalFrontFromApex(f.life);
        f.mesh.scale.set(k, f.from * (.35 + .95 * Math.sin(Math.min(1,f.life/TIDAL_WAVE_TIME)*Math.PI*.65)), k);
        const fade = f.life <= TIDAL_WAVE_TIME ? 1 : 1 - (f.life - TIDAL_WAVE_TIME) / (f.maxLife - TIDAL_WAVE_TIME);
        mat.opacity = f.to * fade;
        if (!f.done && f.life >= TIDAL_WAVE_TIME) {
          f.done = true;
          this.waveSplash(f);
        }
      } else {
        const grow = Math.min(1, f.life / f.from);
        const s = 0.3 + (f.to - 0.3) * (1 - (1 - grow) * (1 - grow));
        f.mesh.scale.setScalar(s);
        mat.opacity = (t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5) * (f.mesh.geometry === this.pulseDiscGeo ? 0.42 : 0.95);
      }
      mat.opacity*=quality.effects;
    }
  }

  private waveSplash(f: FadeFx): void {
    const c = Math.cos(f.angle), s = Math.sin(f.angle);
    const ox = f.baseX + c * TIDAL_APEX_BACK, oz = f.baseZ + s * TIDAL_APEX_BACK;
    const hw = tidalHalfWidth(TIDAL_REACH);
    for (let i = 0; i < 9; i++) {
      const u = (i / 8) * 2 - 1;
      const x = ox + c * (TIDAL_REACH - 0.2) - s * hw * u * 0.92;
      const z = oz + s * (TIDAL_REACH - 0.2) + c * hw * u * 0.92;
      this.spark(x, f.mesh.position.y + 0.9, z, c * 1.2, 2.4 + (i % 3) * 0.5, s * 1.2, i % 2 ? 0xeaf8ff : 0x74c0fc, 0.45, 6);
    }
  }

  private updateArrows(dt: number): void {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      if (a.delay > 0) {
        a.delay -= dt;
        continue;
      }
      a.mesh.position.y -= 24 * dt;
      if (a.mesh.position.y > a.floorY + 0.3) continue;
      if (!a.impact && i % 3 === 0) {
        this.spark(a.mesh.position.x, a.floorY + 0.15, a.mesh.position.z, 0, 1.6, 0, 0xffe066, 0.25, 6);
      }
      this.scene.remove(a.mesh);
      this.arrowPool.push(a.mesh);
      this.arrows.splice(i, 1);
    }
  }

  private updateBeam(player: Readonly<PlayerState>, dt: number, time: number): void {
    const lit = player.className === 'Mage' && player.jobTier >= 3 && player.beamTimer > 0 && !player.dead;
    this.beamCore.visible = this.beamHalo.visible = this.beamBraid.visible = lit;
    if (!lit) return;
    const dx = Math.cos(player.beamAngle);
    const dz = Math.sin(player.beamAngle);
    const x = player.x + dx * 0.45;
    const y = player.y + 0.8;
    const z = player.z + dz * 0.45;
    const pulse = 1 + Math.sin(time * 38) * 0.18;
    this.beamBraid.position.set(x,y,z);
    this.beamBraid.scale.setScalar(player.jobTier===4 ? BEAM_SCALE : 1);
    this.beamBraid.rotation.order='YXZ'; this.beamBraid.rotation.set(time*6,-player.beamAngle,0);
    this.placeBeam(this.beamCore, x, y, z, player.beamAngle, 0.075 * pulse);
    this.placeBeam(this.beamHalo, x, y, z, player.beamAngle, 0.21 * pulse);
    if (Math.random() < dt * 24) {
      const d = Math.random() * BEAM_REACH;
      this.spark(x + dx * d, y, z + dz * d, (Math.random() - 0.5) * 0.8, 0.9, (Math.random() - 0.5) * 0.8, 0xd0bfff, 0.3, 1);
    }
  }

  private placeBeam(mesh: THREE.Mesh, x: number, y: number, z: number, angle: number, radius: number): void {
    mesh.position.set(x, y, z);
    mesh.rotation.y = -angle;
    mesh.scale.set(BEAM_REACH, radius, radius).multiplyScalar(this.beamBraid.scale.x);
  }

  private updateWings(player: Readonly<PlayerState>, dt: number, time: number): void {
    this.trailClock += dt;
    if (this.shear) {
      this.updateShear(dt);
    } else {
      const strike = player.pendingStrike;
      const charging = player.className === 'Warrior' && player.jobTier === 3 && player.lastSkillSlot === 3 &&
        strike !== null && strike.pulse === undefined && player.attackAnimTimer > 0 && !player.dead;
      this.wingGroup.visible = charging;
      if (charging && strike) {
        const progress = Math.min(1, Math.max(0, 1 - strike.delay / WING_CHARGE_TIME));
        this.chargePose(player, progress);
        this.setSwordOpacity(1);
        this.applyPose(progress > 0.85 && Math.sin(time * 60) > 0);
        this.sampleTrails(dt);
        this.swordParticles(dt * (3 + progress * 5));
      } else {
        this.hasLastPose = false;
      }
    }
    this.drawTrails();
  }

  private chargePose(player: Readonly<PlayerState>, progress: number): void {
    const p = this.pose;
    const turn = progress * progress * (3 - 2 * progress);
    p.x = player.x;
    p.y = player.y + WING_CHARGE_Y + (WING_STRIKE_Y - WING_CHARGE_Y) * progress;
    p.z = player.z;
    p.aim = player.lastAttackAngle;
    p.theta = WING_HALF_ARC + Math.PI * 2 * (1 - turn);
    p.tilt = WING_ORBIT_TILT * (1 - progress);
    p.scale = 0.75 + progress * 0.75;
    p.blade = 1.5;
    p.hub = WING_ORBIT_HUB * (1 - progress);
    p.trailIn = TRAIL_IN_CHARGE;
  }

  private applyPose(flash: boolean): void {
    const p = this.pose;
    this.wingGroup.position.set(p.x, p.y, p.z);
    this.wingGroup.rotation.y = -p.aim;
    for (const sword of this.swords) {
      const a = sword.side * p.theta;
      sword.group.position.set(Math.cos(a) * p.hub, 0, Math.sin(a) * p.hub);
      sword.group.rotation.set(0, -a, p.tilt, 'YZX');
      sword.group.scale.setScalar(p.scale);
      this.setSwordLength(sword, p.blade);
      sword.bladeMat.color.setHex(flash ? 0xffffff : sword.baseColor);
    }
  }

  private updateShear(dt: number): void {
    const sh = this.shear!;
    sh.life += dt;
    const total = SHEAR_TIME + SHEAR_HOLD + SHEAR_FADE;
    if (sh.life >= total) {
      this.shear = null;
      this.wingGroup.visible = this.slashGroup.visible = false;
      this.hasLastPose = false;
      return;
    }
    this.wingGroup.visible = true;
    const k = Math.min(1, sh.life / SHEAR_TIME);
    const eased = k * k * (3 - 2 * k);
    const sweep = WING_HALF_ARC - (WING_HALF_ARC + SHEAR_CROSS) * eased;
    const p = this.pose;
    p.x = sh.x;
    p.y = sh.y;
    p.z = sh.z;
    p.aim = sh.angle;
    p.theta = sweep;
    p.tilt = 0;
    p.scale = STRIKE_SWORD_SCALE;
    p.blade = sh.reach / STRIKE_SWORD_SCALE - BLADE_START - TIP_REACH;
    p.hub = 0;
    p.trailIn = TRAIL_IN_STRIKE;
    this.applyPose(false);
    if (sh.life - dt < SHEAR_TIME) this.sampleTrails(dt);
    const fade = sh.life <= SHEAR_TIME + SHEAR_HOLD ? 1 : 1 - (sh.life - SHEAR_TIME - SHEAR_HOLD) / SHEAR_FADE;
    this.setSwordOpacity(fade);
    if (k < 1) this.swordParticles(0.25);
    if (!sh.crossed && sweep <= 0) {
      sh.crossed = true;
      sh.crossAt = sh.life;
      this.crossBurst(sh);
    }
    this.updateSlashArcs(sh, eased, fade, total);
  }

  private updateSlashArcs(sh: NonNullable<SkillVfx['shear']>, eased: number, fade: number, total: number): void {
    const g = this.slashGroup;
    g.visible = true;
    g.position.set(sh.x, sh.y - 0.04, sh.z);
    g.rotation.y = -sh.angle;
    g.scale.set(sh.reach, 1, sh.reach);
    this.slashArcGeo.setDrawRange(0, Math.round(ARC_SEGMENTS * eased) * 6);
    this.waterArcMat.opacity = this.flameArcMat.opacity = 0.9 * fade;
    this.crossArc.visible = this.crossCut.visible = sh.crossed;
    if (!sh.crossed) return;
    const since = sh.life - sh.crossAt;
    const c = Math.min(1, since / Math.max(1e-3, total - sh.crossAt));
    const pop = 0.88 + 0.14 * Math.min(1, since / 0.08);
    this.crossArc.scale.set(pop, 1, pop);
    this.crossCut.scale.set(1, 1, 1 + c * 2.5);
    this.crossArcMat.opacity = (1 - c) * (1 - c * 0.4);
  }

  private sampleTrails(dt: number): void {
    const p = this.pose;
    if (!this.hasLastPose) {
      for (const trail of this.trails) trail.count = 0;
      this.pushTrailSample(p, this.trailClock);
    } else {
      const l = this.lastPose;
      const q = this.lerpPose;
      const dAim = Math.atan2(Math.sin(p.aim - l.aim), Math.cos(p.aim - l.aim));
      const swing = Math.max(Math.abs(p.theta - l.theta), Math.abs(dAim));
      const steps = Math.min(12, Math.max(1, Math.ceil(swing / TRAIL_STEP)));
      for (let k = 1; k <= steps; k++) {
        const f = k / steps;
        q.x = l.x + (p.x - l.x) * f;
        q.y = l.y + (p.y - l.y) * f;
        q.z = l.z + (p.z - l.z) * f;
        q.aim = l.aim + dAim * f;
        q.theta = l.theta + (p.theta - l.theta) * f;
        q.tilt = l.tilt + (p.tilt - l.tilt) * f;
        q.scale = l.scale + (p.scale - l.scale) * f;
        q.blade = l.blade + (p.blade - l.blade) * f;
        q.hub = l.hub + (p.hub - l.hub) * f;
        q.trailIn = l.trailIn + (p.trailIn - l.trailIn) * f;
        this.pushTrailSample(q, this.trailClock - dt * (1 - f));
      }
    }
    Object.assign(this.lastPose, p);
    this.hasLastPose = true;
  }

  private pushTrailSample(p: WingPose, time: number): void {
    const ct = Math.cos(p.tilt), st = Math.sin(p.tilt);
    const tipDist = p.scale * (BLADE_START + p.blade + TIP_REACH);
    const inDist = tipDist * p.trailIn;
    for (let t = 0; t < this.trails.length; t++) {
      const trail = this.trails[t];
      const isWaterSword = t === 0;
      const psi = p.aim + (isWaterSword ? -1 : 1) * p.theta;
      const c = Math.cos(psi), s = Math.sin(psi);
      const hx = p.x + c * p.hub, hz = p.z + s * p.hub;
      const o = trail.head * 6;
      const buf = trail.samples;
      buf[o] = hx + c * ct * inDist;
      buf[o + 1] = p.y + st * inDist;
      buf[o + 2] = hz + s * ct * inDist;
      buf[o + 3] = hx + c * ct * tipDist;
      buf[o + 4] = p.y + st * tipDist;
      buf[o + 5] = hz + s * ct * tipDist;
      trail.times[trail.head] = time;
      trail.head = (trail.head + 1) % TRAIL_CAP;
      trail.count = Math.min(TRAIL_CAP, trail.count + 1);
    }
  }

  private drawTrails(): void {
    const now = this.trailClock;
    for (const trail of this.trails) {
      const pos = trail.position.array as Float32Array;
      const col = trail.color.array as Float32Array;
      const buf = trail.samples;
      let n = 0;
      for (; n < trail.count; n++) {
        const idx = (trail.head - 1 - n + TRAIL_CAP) % TRAIL_CAP;
        const age = Math.max(0, (now - trail.times[idx]) / TRAIL_LIFE);
        if (age >= 1) break;
        const fade = (1 - age) * (1 - age);
        const taper = age * 0.8;
        const o = idx * 6, v = n * 6;
        pos[v] = buf[o] + (buf[o + 3] - buf[o]) * taper;
        pos[v + 1] = buf[o + 1] + (buf[o + 4] - buf[o + 1]) * taper;
        pos[v + 2] = buf[o + 2] + (buf[o + 5] - buf[o + 2]) * taper;
        pos[v + 3] = buf[o + 3];
        pos[v + 4] = buf[o + 4];
        pos[v + 5] = buf[o + 5];
        const inner = fade * 0.15;
        col[v] = trail.r * inner;
        col[v + 1] = trail.g * inner;
        col[v + 2] = trail.b * inner;
        col[v + 3] = trail.r * fade;
        col[v + 4] = trail.g * fade;
        col[v + 5] = trail.b * fade;
      }
      trail.count = n;
      const shown = n >= 2;
      trail.mesh.visible = shown;
      trail.mesh.geometry.setDrawRange(0, shown ? (n - 1) * 6 : 0);
      if (shown) {
        trail.position.needsUpdate = true;
        trail.color.needsUpdate = true;
      }
    }
  }

  private crossBurst(sh: NonNullable<SkillVfx['shear']>): void {
    const c = Math.cos(sh.angle), s = Math.sin(sh.angle);
    for (let i = 0; i < 15; i++) {
      const d = sh.reach * (0.25 + (i % 5) * 0.16);
      const x = sh.x + c * d, z = sh.z + s * d;
      const side = i % 2 ? 1 : -1;
      if (i % 3 === 0) {
        this.spark(x, sh.y + 0.1, z, -s * side * 0.5, 1.1, c * side * 0.5, 0xf1f6fa, 0.85, -0.8);
      } else if (i % 3 === 1) {
        this.spark(x, sh.y, z, -s * side * 2.2, 2.6, c * side * 2.2, 0x74d7ff, 0.5, 7);
      } else {
        this.spark(x, sh.y, z, -s * side * 1.6, 2.2, c * side * 1.6, 0xff922b, 0.5, -1.5);
      }
    }
    for (let i = 0; i < 6; i++) {
      const d = sh.reach * (0.7 + i * 0.06);
      const side = i % 2 ? 1 : -1;
      this.spark(sh.x + c * d, sh.y + 0.05, sh.z + s * d, c * 1.5 - s * side * 1.2, 1.6, s * 1.5 + c * side * 1.2,
        i % 3 === 0 ? 0xe2c2ff : 0xa64dff, 0.55, -0.6);
    }
  }

  private setSwordOpacity(opacity: number): void {
    for (const sword of this.swords) sword.bladeMat.opacity = sword.coreMat.opacity = 0.95 * opacity;
    this.gripMat.opacity = this.goldMat.opacity = this.swordOutlineMat.opacity = opacity;
  }

  private swordParticles(chance: number): void {
    this.wingGroup.updateMatrixWorld(true);
    for (const sword of this.swords) {
      if (Math.random() > chance * 2) continue;
      tmpVec.set(BLADE_START + Math.random() * sword.blade.scale.x, 0, 0);
      sword.group.localToWorld(tmpVec);
      if (sword.side < 0) {
        this.spark(tmpVec.x, tmpVec.y, tmpVec.z, (Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6, Math.random() < 0.5 ? 0x74d7ff : 0xd0f4ff, 0.45, 8);
      } else {
        this.spark(tmpVec.x, tmpVec.y, tmpVec.z, (Math.random() - 0.5) * 0.5, 1.2, (Math.random() - 0.5) * 0.5, Math.random() < 0.5 ? 0xff7b00 : 0xffd166, 0.5, -1.6);
      }
    }
  }

  private updateCenturions(summons: readonly Readonly<SummonState>[], dt: number, time: number): void {
    for (const s of summons) {
      let rig = this.centurions.get(s.id);
      if (!rig) {
        rig = this.centurionPool.pop() ?? this.buildCenturion();
        rig.yaw = s.aimAngle;
        this.scene.add(rig.group);
        this.centurions.set(s.id, rig);
      }
      rig.group.position.set(s.x, s.y, s.z);
      let turn = s.aimAngle - rig.yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      rig.yaw += turn * Math.min(1, dt * 10);
      rig.group.rotation.y = -rig.yaw;
      const k = s.sinceThrow < 0.36 ? s.sinceThrow / 0.36 : 1;
      const lunge = k < 1 ? Math.sin(k * Math.PI) : 0;
      rig.spear.position.x = 0.12 + lunge * 0.42;
      rig.arm.rotation.z = lunge * 1.2;
      rig.body.rotation.z = -lunge * 0.18 + Math.sin(time * 2.2) * 0.04;
      rig.body.position.y = Math.sin(time * 3.1 + 1) * 0.03;
      rig.group.scale.setScalar(3 * (s.life < 1 ? 0.4 + s.life * 0.6 : 1));
      if (Math.random() < dt * 10) {
        this.spark(s.x, s.y - 0.7, s.z, (Math.random() - 0.5) * 0.5, -0.5, (Math.random() - 0.5) * 0.5, 0xe0fbff, 0.45, 0.4);
      }
    }
    if (this.centurions.size === summons.length) return;
    for (const [id, rig] of this.centurions) {
      if (summons.some((s) => s.id === id)) continue;
      this.scene.remove(rig.group);
      this.centurions.delete(id);
      this.centurionPool.push(rig);
    }
  }

  private updateShots(projectiles: readonly Readonly<ProjectileState>[], dt: number, time: number): void {
    for (const p of projectiles) {
      if (!SkillVfx.drawsProjectile(p.style)) continue;
      let shot = this.shots.get(p.id);
      if (!shot) {
        const idx = this.shotPool.findIndex((v) => v.kind === p.style);
        shot = idx >= 0 ? this.shotPool.splice(idx, 1)[0] : this.buildShot(p.style);
        this.scene.add(shot.group);
        this.shots.set(p.id, shot);
      }
      shot.seen = this.frame;
      const y=p.y+(modern&&p.style in this.arrowShapes?DRAW_HEIGHT-.72:0);
      shot.group.position.set(p.x,y,p.z);
      shot.group.rotation.y = -Math.atan2(p.vz, p.vx);
      shot.group.rotation.order='YXZ';
      const magic=p.style==='fireball'||p.style==='arcane_bolt';
      shot.group.rotation.x=magic ? time*9 : 0;
      if(magic)shot.group.scale.setScalar(p.style==='fireball' ? p.radius*2.65 : 1.25);
      if(!shot.tail && p.style!=='arrow' && Math.random()<dt*21){
        const color=p.style==='arcane_bolt'?0xbda0ff:p.style==='ice_javelin'?0xa1e9ff:p.style==='venom_arrow'?0x9add64:0xffa24a;
        this.spark(p.x-p.vx*.035,y,p.z-p.vz*.035,0,.45,0,color,.32,.3);
      }
      if (shot.tail) {
        shot.tail.scale.set(1 + Math.sin(time * 40) * 0.12, 1, 1);
        if (Math.random() < dt * 40) {
          this.spark(p.x - p.vx * 0.04, y, p.z - p.vz * 0.04, (Math.random() - 0.5) * 0.8, 0.5, (Math.random() - 0.5) * 0.8,
            Math.random() < 0.5 ? 0xffd43b : 0xff922b, 0.32, 0.5);
        }
      } else if (p.style === 'ice_javelin' && Math.random() < dt * 8) {
        this.spark(p.x, p.y, p.z, 0, 0.3, 0, 0xe0fbff, 0.25, 0.5);
      }
    }
    if (this.shots.size === 0) return;
    for (const [id, shot] of this.shots) {
      if (shot.seen === this.frame) continue;
      this.scene.remove(shot.group);
      this.shots.delete(id);
      this.shotPool.push(shot);
    }
  }
}
