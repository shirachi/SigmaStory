import * as T from 'three';
import type {PlayerClass, PlayerState} from '../sim/types';
import {CAMERA_YAW} from './billboard';
import {ink} from './jade';

const {sin,cos,PI,exp,min,max} = Math;
const lerp=T.MathUtils.lerp;
const ease=(rate:number,dt:number)=>1-exp(-rate*dt);
type Joints=Record<string,T.Object3D>;

export function followAngle(a:number,b:number,weight:number){
  return a+Math.atan2(sin(b-a),cos(b-a))*weight;
}

export function strideWeight(current:number,speed:number,dt:number){
  const target=min(1,speed/5);
  return current+T.MathUtils.clamp(target-current,-dt/.23,dt/.48);
}

export function strideDip(cycle:number,pace:number,sprint:number){
  const walk=.011+.04*cos(cycle)**2;
  const run=.134-.114*sin(cycle-.16*2*PI)**2;
  return pace*lerp(walk,run,sprint);
}

export function stepPose(phase:number,pace:number,dip:number,sprint=0){
  const u=phase/(2*PI)%1;
  const contact=.5-.18*sprint;
  const swing=max(0,(u-contact)/(1-contact));
  const recovery=sin(PI*swing);
  const reach=pace*(.308*(u<contact?1-2*u/contact:-cos(PI*swing))-.19*sprint*sin(2*PI*swing)*recovery);
  const lift=pace*recovery**2*(.19+sprint*(.19+.065*cos(PI*swing)));
  const height=.801-dip-lift;
  const bend=Math.acos(T.MathUtils.clamp((height*height+reach*reach-.427**2-.387**2)/(2*.427*.387),-1,1));
  const hip=-Math.atan2(reach,height)-Math.atan2(.387*sin(bend),.427+.387*cos(bend));
  return {hip,bend,toe:pace*recovery*(.48*sin(2*PI*swing)+.61*sprint)};
}

class Fabric {
  private mat:T.MeshLambertMaterial;
  private shape:T.BufferGeometry;
  private base:T.BufferAttribute;
  private pos:T.BufferAttribute;
  constructor(mesh:T.Mesh){
    const mat=mesh.material as T.MeshLambertMaterial;
    this.mat=mesh.material=mat.clone();
    this.mat.onBeforeCompile=mat.onBeforeCompile;
    this.mat.side=T.DoubleSide;
    this.base=mesh.geometry.getAttribute('position') as T.BufferAttribute;
    this.shape=mesh.geometry=mesh.geometry.clone();
    this.pos=this.shape.getAttribute('position') as T.BufferAttribute;
    this.pos.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    for(const child of mesh.children)if(child instanceof T.Mesh&&child.material===ink)child.visible=false;
  }
  dispose(){this.shape.dispose();this.mat.dispose();}
  wave(t:number,run:number,turn:number){
    for(let i=0;i<this.pos.count;i++){
      const x=this.base.getX(i),u=-x/.99;
      const wave=3.45*t-u*7.4,fold=sin(wave*.66+.8);
      const y=this.base.getY(i);
      this.pos.setXYZ(i,x*(.94-.57*run)+u*.045*fold,
        y+u*(.18*run+.088*sin(wave)+.029*sin(wave*1.68)),
        this.base.getZ(i)+u*(.13*fold-.71*run+.18*turn)+.041*sin(wave+6*y)*u);
    }
    this.pos.needsUpdate=true;
  }
}

class Bowstring {
  private shape:T.BufferGeometry;
  private mid:number[]=[];
  constructor(mesh:T.Mesh){
    this.shape=mesh.geometry=mesh.geometry.clone();
    const p=this.shape.getAttribute('position');
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getX(i))<.001&&Math.abs(p.getY(i)+.193)<.006)this.mid.push(i);
    }
    for(const edge of mesh.children)if(edge instanceof T.Mesh)edge.geometry=this.shape;
  }
  private palm=new T.Vector3();
  pull(draw:number,hand:T.Object3D,grip:T.Object3D){
    const p=this.shape.getAttribute('position');
    hand.localToWorld(this.palm.set(0,-.275,.052));
    grip.worldToLocal(this.palm);
    const k=T.MathUtils.smoothstep(draw,.56,.99);
    const y=lerp(-.193,this.palm.y,k);
    for(const i of this.mid)p.setXYZ(i,this.palm.x*k,y+(p.getY(i)<this.center?-.0045:.0045),this.palm.z*k);
    this.center=y;
    p.needsUpdate=true;
  }
  private center=-.193;
  dispose(){this.shape.dispose();}
}

export class Sunrunner{
  private t=0;
  private pace=0;
  private cycle=0;
  private yaw?:number;
  private twist=0;
  private air=0;
  private jump=0;
  private crouch=0;
  private hold=0;
  private cast=0;
  private arc=0;
  private angle=0;
  private cloth:Fabric;
  private string?:Bowstring;
  private aim=new T.Quaternion();
  private wrist=new T.Quaternion();
  private axes=new T.Euler();
  constructor(private parts:Joints,private role:PlayerClass){
    this.cloth=new Fabric(parts.tail as T.Mesh);
    if(role==='Archer'&&parts.grip)this.string=new Bowstring(parts.grip as T.Mesh);
  }
  dispose(){this.cloth.dispose();this.string?.dispose();}

  update(p:Readonly<PlayerState>,dt:number,landing:number,reduced:boolean){
    this.role=p.className;
    const speed=p.grounded&&!p.dead&&p.mountState!=='riding'?Math.hypot(p.vx,p.vz):0;
    this.pace=strideWeight(this.pace,speed,dt);
    const cadence=lerp(8.5,min(18,16.6+max(0,speed-5.4)),T.MathUtils.smoothstep(this.pace,.27,1));
    this.cycle=(this.cycle+dt*cadence*T.MathUtils.smoothstep(this.pace,0,.23))%(2*PI);
    this.t+=reduced?0:dt;
    const channel=p.beamTimer>0;
    const attack=!p.dead&&(p.attackAnimTimer>0||channel||!!p.skyVolley);
    const archer=p.className==='Archer';
    this.hold=attack?(archer?.63:channel?.16:.035):max(0,this.hold-dt);
    const active=!p.dead&&p.mountState==='none'&&(attack||this.hold>0);
    const phase=1-p.attackAnimTimer/max(.001,p.attackAnimDuration);
    const target=active?(archer||channel?1:min(1,phase*5,(1-phase)*5)):0;
    this.cast+=(target-this.cast)*ease(target>this.cast?34:16,dt);
    const swing=p.lastSkillSlot===0&&p.jobTier===4;
    const curve=swing?sin(phase*PI):T.MathUtils.smoothstep(phase,.09,.65)*2-1;
    this.arc+=(curve*this.cast-this.arc)*ease(23,dt);
    if(attack)this.angle=channel?p.beamAngle:p.lastAttackAngle;
    const aim=active?this.angle:p.facingAngle;
    const desired=PI/2-aim-CAMERA_YAW+.24*(1-this.pace)*(1-this.cast);
    const before=this.yaw??desired;
    this.yaw=followAngle(before,desired,ease(active?25:15,dt));
    this.twist+=(T.MathUtils.clamp((this.yaw-before)/max(.001,dt)*.11,-1,1)-this.twist)*ease(6,dt);
    this.air+=(Number(!p.grounded)-this.air)*ease(17,dt);
    this.jump+=(T.MathUtils.clamp(p.vy*.19,-1,1)-this.jump)*ease(14,dt);
    this.crouch+=(min(1,landing*10)-this.crouch)*ease(24,dt);
    this.pose(this.t,this.cycle,T.MathUtils.smoothstep(this.pace,0,.9),this.cast,this.arc,this.air,this.jump,this.crouch,p.lastSkillSlot,p.jobTier);
    return this.yaw;
  }

  preview(t:number,speed:number,phase:number,air:number,land:number){
    const cast=phase<0?0:min(1,phase*6,(1-phase)*6);
    this.pose(t,t*(speed>.75?16.6:8),speed,cast,cast*(2*T.MathUtils.smoothstep(phase,.1,.65)-1),Math.abs(air),air,land,0,1);
  }

  private pose(t:number,cycle:number,pace:number,cast:number,arc:number,air:number,jump:number,land:number,slot:number,tier:number){
    const {body,head,armL,armR,wristL,wristR,grip,tail}=this.parts;
    const sprint=T.MathUtils.smoothstep(pace,.48,1)*(1-air);
    const drive=sprint*(1-cast);
    const swing=cos(cycle+.43*sprint)*pace;
    const dip=strideDip(cycle,pace,sprint)+.116*land;
    const breath=.011*sin(t*2.86)*(1-pace);
    body.position.set(.034*sin(cycle)*pace,1.026-dip+breath,.013*pace);
    for(const s of [-1,1]){
      const key=s<0?'L':'R',leg=this.parts['leg'+key],knee=this.parts['knee'+key],shoe=this.parts['shoe'+key];
      const foot=stepPose(cycle+(s>0?PI:0),pace,dip,sprint);
      const lean=s*.145*(1-.74*pace);
      leg.position.y=.941-dip;
      leg.rotation.set(lerp(foot.hip,s<0?-.9-.37*jump:.04+.29*jump,air),s*.095,lean);
      knee.rotation.x=lerp(foot.bend,.92+.22*s*jump,air);
      shoe.rotation.set(foot.toe-knee.rotation.x-leg.rotation.x+.36*air,0,-lean);
    }
    const bow=this.role==='Archer',mage=this.role==='Mage';
    const raise=mage&&(slot===3||slot===2&&tier>=3||slot===1&&tier===2);
    const tidal=mage&&slot===1&&tier>=3;
    const focus=mage&&slot===0&&tier>=3;
    const wing=this.role==='Warrior'&&slot===3&&tier===3;
    const wheel=this.role==='Warrior'&&tier===4&&slot===1;
    const overhead=this.role==='Warrior'&&slot===3&&(tier===4||tier===2);
    const guard=!mage&&!bow&&(slot===2&&tier>=3||slot===3&&tier===1);
    const thrust=!mage&&!bow&&(slot===0&&tier===3||slot===2&&tier<=2);
    const cut=!bow&&!mage&&!guard&&!thrust;
    const twist=bow?.53*cast:wheel?arc*.9:overhead?.18*arc:cut?.6*arc:tidal?.48*arc:.24*cast;
    body.rotation.set(.12*pace+.28*drive+.19*land+.1*air+(thrust?.21:raise?-.13:.045)*cast,
      -(.175+.11*sprint)*swing*(1-cast)+twist,.035*sin(cycle)*pace-.08*this.twist);
    head.rotation.set(-.36-body.rotation.x*.58+breath,-body.rotation.y*.83-.15*(1-pace)*(1-cast),-.5*body.rotation.z);
    const stride=swing*(1-cast);
    const free=grip?1:0;
    const backswing=cut&&!overhead?-.82*arc:0;
    const reach=bow?-1.39:raise?-2.38:guard?-1.86:thrust||focus?-1.29:mage?-1.03:overhead?-1.65+arc:-.89;
    armL.rotation.set(lerp(-.12+.48*stride*(1-.64*free)+drive*(.31+.55*stride)-.3*air,reach,cast),-.13*stride,
      -.175-.28*air+(bow?-.03:cut?-.41:-.21)*cast+backswing*.28);
    wristL.rotation.set(lerp(-.26-.3*pace-.12*air-.48*drive,bow?-.15:raise?-.49:thrust?-.13:-.46,cast),0,bow?.14*cast:backswing*.4);
    armR.rotation.set(lerp(-.06-.55*stride+.17*air+drive*(.33-.37*stride),bow?-.74:raise||wing||focus?-1.13:tidal?-.68:.44,cast),0,
      .17+.38*air+(bow?.02:.42)*cast);
    wristR.rotation.set(-.29-.48*pace*(1-cast)-.58*drive-(bow?1.83:.28)*cast,0,bow?-.96*cast:0);
    tail.rotation.set(0,0,0);
    this.cloth.wave(t,pace,this.twist);
    if(!grip)return;
    let yaw=-.93,pitch=-.26,roll=.18;
    if(bow){
      yaw=lerp(-.81,-PI/2,cast);
      pitch=lerp(.92,PI/2,cast);
      roll=PI;

    }else if(mage){
      yaw=lerp(-2.46,-PI/2,cast)+(tidal?.62*arc:0);
      pitch=lerp(.98,raise?1.47:slot===2?.65:focus?0:.14,cast)-(tidal?.34*arc:0);
    }else if(cut){
      yaw+=-.51*cast+(wheel?1.64:overhead?.12:.95)*arc;
      pitch+=(wheel?.27:.6)*cast-(wheel?.09:overhead?1.2:.75)*arc;
      roll+=.81*cast;
    }else{
      yaw=lerp(yaw,-1.5,cast);
      pitch=lerp(pitch,guard?1.23:.04,cast);
    }
    this.aim.setFromEuler(this.axes.set(roll,yaw,pitch,'YZX'));
    this.wrist.copy(body.quaternion).multiply(armL.quaternion).multiply(wristL.quaternion);
    grip.quaternion.copy(this.wrist.invert()).multiply(this.aim);
    this.string?.pull(cast,wristR,grip);
  }
}
