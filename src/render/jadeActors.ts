import {Sunrunner} from './sunrunner';
import {ITEM_BY_ID} from '../data/items';
import {attach} from './tailor';
import type {CharacterAppearance,EquippedGear,NpcDef} from '../sim/types';
import * as T from 'three';
import {models,modern,outlined,paint,ink} from './jade';
import type {PlayerState,MobState} from '../sim/types';
import {monsterSizes} from '../sim/mobSizes';

const sin=Math.sin,pi=Math.PI;
const actorNames:Partial<Record<MobState['kind'],string>>={slime:'Slime',goblin:'Imp',mushroom:'Cap',ignis_rex:'Rex'};
export class Puppet{
  readonly root:T.Object3D;
  readonly parts:Record<string,T.Object3D>={};
  private base:number;
  private mat=paint.clone();
  runner?:Sunrunner;
  dispose(){this.runner?.dispose();this.root.removeFromParent();this.mat.dispose();}
  constructor(readonly name:string,app?:CharacterAppearance,gear?:Partial<EquippedGear>,npc?:NpcDef){
    const hero=app&&!npc;
    if(hero)name=name==='Flint'?'Sol':'Ray';
    this.root=outlined(models.get(name)!.clone());
    this.root.traverse(n=>{
      if(n.name)this.parts[n.name.replace(name+'_','')]=n;
      if(n instanceof T.Mesh&&n.material!==ink)n.material=this.mat;
    });
    if(app)attach(this.parts,this.mat,app,gear,npc);
    this.root.traverse(n=>{n.castShadow=false;});
    if(hero)this.runner=new Sunrunner(this.parts,ITEM_BY_ID[gear?.weapon??'']?.classReq??'Warrior');
    this.base=this.parts.body.position.y;
  }
  tint(damage:number,frozen=false){
    const impact=damage>0?Math.min(1,damage*12):0;
    this.mat.color.setHex(frozen?0x80eaff:impact?0xff8278:0xffffff);
    this.mat.emissive.setHex(impact?0x922712:this.runner?0x31262b:0x211c24);
    return impact;
  }
  pose(t:number,pace=0,phase=-1,air=0,land=0,death=0,damage=0,frozen=false){
    const {body,head,legL,legR,armL,armR,wristL,wristR,Dawnblade,Rod}=this.parts;
    const cycle=t*(pace>0.75?13:8.5),stride=sin(cycle)*pace;
    const attack=phase>=0?sin(pi*phase):0;
    const sweep=phase>=0?sin(pi*phase*2):0;
    const bounce=Math.abs(sin(cycle))*pace*.067;
    const impact=this.tint(damage,frozen);
    this.root.rotation.z=death*1.49;
    this.root.position.y=death*.32;
    if(this.runner){
      this.runner.preview(t,pace,phase,air,land);
      return;
    }
    body.position.y=this.base+.009+.009*sin(t*3.2)+bounce-.084*land;
    body.rotation.set(.15*pace+.18*land+.15*air-.26*impact+.25*attack,-.22*stride-.86*sweep,.05*stride);
    if(!head){
      body.rotation.z=.17*stride+.25*attack;
      body.position.y+=.075*(1+sin(t*4.1))+.15*attack;
      if(legL){legL.rotation.x=stride;legR.rotation.x=-stride;}
      return;
    }
    head.rotation.set(-.44+.04*sin(t*2.8)-.08*pace+.2*attack,.11*sin(t*1.6)+.19*stride,-.034*sin(t*2));
    legL.rotation.x=-.78*stride-1.03*Math.max(0,air)+.46*Math.min(0,air)-.46*land;
    legR.rotation.x=.78*stride+.54*air-.33*land;
    for(const [leg,step] of [[legL,stride],[legR,-stride]] as const){
      const knee=this.parts[leg===legL?'kneeL':'kneeR'];
      if(knee)knee.rotation.x=.51*Math.max(0,step)+.76*Math.abs(air)+.82*land;
    }
    const idle=.054*sin(t*3);
    armL.rotation.set(.62*stride-.2+idle-.37*air-1.65*attack,-.23+.9*sweep,-.13-.56*Math.abs(air)-.39*attack);
    armR.rotation.set(-.62*stride-.11-idle+.52*air+.48*attack,.1,.13+.59*Math.abs(air)+.41*attack);
    wristL.rotation.x=-.39-.26*pace-.22*air-.37*attack;
    wristR.rotation.x=Rod?-.25:-.19-.22*pace;
    const {tail,grip}=this.parts;
    if(tail){
      tail.rotation.set(.19*sin(t*3)+pace*.76,-.21+.19*sin(t*2.5),-.32-.13*sin(t*3.1)-.48*pace);
      legL.rotation.z=-.154;legR.rotation.z=.154;
      armL.rotation.set(-.25+.19*stride-.94*attack,.06-.88*sweep,-.15-.37*attack);
      wristL.rotation.x=-.238-.43*attack;
      if(grip){
        grip.rotation.set(.51+.64*attack,-.23-.78*attack-.62*sweep,-.185+.21*sweep+.93*attack+.04*sin(t*3));
      }
    }
    if(Rod)Rod.rotation.x=.36-idle;
    if(Dawnblade){
      Dawnblade.rotation.set(1.2+.28*pace+.37*air+1.45*attack,-.51+.35*stride-1.36*sweep,.49+.73*attack);
    }
    if(this.name.startsWith('Wild_')&&/bat|moth|heron|crane|dragon|strigoi/.test(this.name)){
      armL.rotation.z=-.65*sin(t*7)-attack;armR.rotation.z=-armL.rotation.z;
    }
    if(this.name==='Rex'){
      armL.rotation.x-=.85*attack;
      armR.rotation.x-=2.23*attack;
      head.rotation.y+=.5*sweep;
    }
  }
}
export class HeroModel{
  private actor?:Puppet;
  private death=0;

  private look="";
  update(group:T.Group,mesh:T.Mesh,p:Readonly<PlayerState>,dt:number,landing:number,reduced:boolean){
    const visible=modern;
    mesh.visible=!visible;
    if(this.actor)this.actor.root.visible=visible;
    if(!visible)return;
    const app=p.appearance,g=p.equipped;
    const look=[app.gender,app.hairStyle,app.build,app.skinColor,app.hairColor,g.weapon,g.armor,g.boots,g.helmet,g.accessory,g.ring1,g.ring2,g.ring3,g.ring4,g.ring5].join('/');
    if(!this.actor||this.look!==look){
      this.actor?.dispose();this.look=look;
      this.actor=new Puppet(app.gender==='female'?'Lark':'Flint',app,g);
      group.add(this.actor.root);
    }
    this.death=p.dead?Math.min(1,this.death+dt*3.8):0;
    this.actor.root.rotation.z=this.death*1.49;
    this.actor.root.position.y=this.death*.32;
    this.actor.tint(p.hitFlashTimer);
    this.actor.root.rotation.y=this.actor.runner!.update(p,dt,landing,reduced);
    this.actor.root.scale.set(app.build==='slim'?.92:app.build==='broad'?1.19:1.05,1.05,1.05);
    if(p.inWater)this.actor.root.position.y-=.32;
    if(p.mountState==='riding'){
      this.actor.parts.legL.rotation.x=this.actor.parts.legR.rotation.x=-1.06;
      this.actor.parts.kneeL.rotation.x=this.actor.parts.kneeR.rotation.x=1.12;
    }
  }
}

type ModelState={puppet:Puppet;anchor:T.Group;down:number};
export class Creatures{
  private actors=new Map<string,ModelState>();
  private active=new Set<string>();
  constructor(private scene:T.Scene){}
  begin(){this.active.clear();}
  show(m:Readonly<MobState>,sprite:T.Mesh,t:number,px:number,pz:number){
    const name=actorNames[m.kind]??"Wild_"+m.kind;
    if(!modern||!models.has(name)){sprite.layers.enable(0);return;}
    let state=this.actors.get(m.id);
    if(state&&state.puppet.name!==name){state.anchor.removeFromParent();state.puppet.dispose();state=undefined;}
    if(!state){
      const puppet=new Puppet(name),anchor=new T.Group();
      anchor.add(puppet.root);
      const target=(sprite.geometry as T.PlaneGeometry).parameters.width;
      anchor.scale.setScalar(name.startsWith('Wild_')?target*(/bat|moth|heron|crane|dragon|strigoi|octopus|crab/.test(name)?.62:.86):monsterSizes[m.size].scale*(name==='Imp'?.65:1));
      state={puppet,anchor,down:0};this.actors.set(m.id,state);
    }
    this.active.add(m.id);
    const {puppet,anchor}=state;
    if(!anchor.parent)this.scene.add(anchor);
    state.down=0;
    sprite.layers.disable(0);
    anchor.position.copy(sprite.position);
    const winding=m.state==='windup'||m.state==='ranged'||m.state==='special';
    const attacking=m.state==='attack'||m.state==='dash';
    const phase=winding?.24*Math.min(1,Math.max(0,1-m.stateTimer/.35)):attacking?.24+.76*Math.max(0,1-m.stateTimer/.28):-1;
    const angle=m.state==='idle'?.73:winding||attacking?Math.atan2(m.attackDirX,m.attackDirZ):Math.atan2(px-m.x,pz-m.z);
    anchor.rotation.y=angle;
    puppet.pose(t+m.animTime*.15,m.state==='move'||m.state==='dash'?.89:0,phase,m.grounded?0:1,0,0,m.hitFlashTimer,(m.freezeTimer??0)>0);
  }
  end(t:number,mobs:readonly Readonly<MobState>[]){
    for(const [id,state] of this.actors){
      if(this.active.has(id)||!state.anchor.parent)continue;
      const dead=modern&&mobs.some(m=>m.id===id&&!m.alive);
      if(dead){
        if(!state.down)state.down=t;
        const k=(t-state.down)/.32;
        if(k<1){state.puppet.pose(t,0,-1,0,0,k);continue;}
      }
      state.anchor.removeFromParent();
    }
  }
}
