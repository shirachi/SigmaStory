import {DRAW_HEIGHT,releaseOffset} from './flight';
import {modern} from './jade';
import { FLY_RATE, orbit, WHEEL_GROW } from '../sim/fourthCombat';
import { CLASS_SKILLS_TIER4 } from '../data/items';
import {quality} from './combatBudget';
import { wyrm,gait } from './solstice';
import { meteor,breaker, citadel, orb, reign } from './pixelSpells';
import { regaliaBlade, rift, swordArc, wheelWindup } from './sovereignArt';
import type { WorldSnapshot,Vec3 } from '../sim/types';
import { burst,colors,glow,path,sigil,star,TAU,weapon } from './celestialArt';
import type { GameRenderer } from './scene';
export class FourthVfx {
  private readonly layer=document.createElement('canvas');
  private readonly c=this.layer.getContext('2d')!;
  private active=false;
  constructor(private readonly world:HTMLCanvasElement,private readonly renderer:GameRenderer){
    this.layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated';
    this.layer.setAttribute('aria-hidden','true');
    world.after(this.layer);
    if(typeof requestIdleCallback==='function'){
      let i=0;
      const warm=(budget:IdleDeadline)=>{
        if(budget.timeRemaining()>3){
          if(i<24)meteor(Math.floor(i/6),i%6);else gait(i-24);
          i++;
        }
        if(i<48)requestIdleCallback(warm);
      };
      requestIdleCallback(warm);
    }
  }
  render(snapshot:WorldSnapshot) {
    const {player:p,mobs,renderPos:rp}=snapshot;
    const effects=p.fourth?.effects;
    const beam=p.jobTier===4 && p.beamTimer>0;
    const sky=p.skyVolley;
    const windup=p.className==='Warrior' && p.pendingStrike?.tier===4 && p.lastSkillSlot===1;
    const busy=!!(windup||effects?.length||sky?.following||beam||mobs.some(m=>m.alive && (m.stunTime??0)>1e-6));
    if(!busy&&!this.active)return;
    this.active=busy;
    const opacity=String(quality.effects);
    if(this.layer.style.opacity!==opacity)this.layer.style.opacity=opacity;
    const c=this.c,w=innerWidth,h=innerHeight;
    const width=Math.min(this.world.width,Math.ceil(w/2)),height=Math.min(this.world.height,Math.ceil(h/2));
    if(this.layer.width!==width||this.layer.height!==height){
      this.layer.width=width;this.layer.height=height;
      c.imageSmoothingEnabled=false;
      c.setTransform(width/w,0,0,height/h,0,0);
    }
    c.clearRect(0,0,w,h);
    if(!busy)return;
    const project=(q:Vec3)=>this.renderer.worldToScreen(q.x,q.y,q.z);
    const hero=project(rp),cam=this.renderer.cameraController.camera;
    const u=h*cam.zoom/(cam.top-cam.bottom);
    if(windup)wheelWindup(c,hero,u,CLASS_SKILLS_TIER4.Warrior[1].reach,1-p.pendingStrike!.delay/WHEEL_GROW);
    if(beam){
      const b=this.renderer.worldToScreen(rp.x,rp.y+.8,rp.z);
      const a=p.beamAngle;
      const v=this.renderer.worldToScreen(rp.x+Math.cos(a),rp.y+.8,rp.z+Math.sin(a));
      c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(v.y-b.y,v.x-b.x)+Math.PI/2);
      for(let j=0;j<3;j++)sigil(c,0,-u*(.5+j*.47),u*(.46+j*.21),colors[j+1],p.animTime*3+j,.32);
      glow(c,0,-u,u,'#92efff');c.restore();
    }
    for(const e of effects??[]){
      if(e.age<0)continue;
      const v=project(e),t=e.age/e.life;
      switch(e.kind){
        case 'slash':case 'wheel':swordArc(c,e.kind==='wheel'?hero:v,e,u);break;
        case 'regalia':
          for(let j=0;j<5;j++){
            const pos=orbit(rp,e,j);
            const ground=project({x:pos.x,y:rp.y,z:pos.z});
            const s=project(pos);
            regaliaBlade(c,ground,s,u,e.age,j);
          }
          break;
        case 'rift':rift(c,this.world,e,hero,w,h,u);break;
        case 'burst':burst(c,v.x,v.y,u*e.radius,colors[e.index%5],t);break;
        case 'blade':case 'hunt':case 'stream':case 'breath':{
          const next=this.renderer.worldToScreen(e.x+Math.cos(e.angle),e.y,e.z+Math.sin(e.angle));
          const a=Math.atan2(next.y-v.y,next.x-v.x);
          const blade=e.kind==='blade',l=(blade?2.65:1.45)*u;
          const hue=blade?colors[e.index]:e.kind==='stream'?colors[1]:Math.abs(e.index-5)<2?colors[4]:colors[0];
          if(e.kind==='breath'){
            c.save();c.translate(v.x,v.y-u*.47);c.rotate(a-Math.PI/2);
            orb(c,0,0,u*.49,colors[e.index],e.age,e.index);c.restore();
          }else{
            const b={x:v.x-l*Math.cos(a),y:v.y-u*.52-l*Math.sin(a)};
            if(!blade&&modern){
              const offset=releaseOffset(e.age,e.life);
              const tip=this.renderer.worldToScreen(e.x+Math.cos(e.angle)*offset,e.y+DRAW_HEIGHT,e.z+Math.sin(e.angle)*offset);
              glow(c,tip.x,tip.y,u*.32,hue);
            }else{
              glow(c,v.x,v.y-u*.52,u*.46,hue);weapon(c,b,a,l,hue,e.index,!blade);
            }
          }
          break;
        }
        case 'spire':citadel(c,e,u,h,project);break;
        case 'wave':breaker(c,e,u,project);break;
        case 'wyrm':wyrm(c,v,e.age,e.angle,u,Math.hypot(e.vx??0,e.vz??0));break;
        case 'nova':{
          sigil(c,hero.x,hero.y-u*1.84,u*1.15,colors[2],e.age*3,.36);
          glow(c,hero.x,hero.y-u*1.84,u*.84,colors[1]);
          reign(c,e.age,w,h,u);
          break;
        }
      }
    }
    if(sky?.following){
      sigil(c,hero.x,hero.y,u*1.3,'#93ffee',sky.elapsed);
      for(let i=0;i<36;i++){
        const k=(sky.elapsed/(FLY_RATE*2)+i*.22)%1,a=i*2.4+sky.elapsed;
        const r=sky.following*Math.sqrt((i+1)/36);
        const v=this.renderer.worldToScreen(rp.x+Math.cos(a)*r,sky.y,rp.z+Math.sin(a)*r);
        if(k<.75){if(!modern)weapon(c,{x:v.x,y:v.y-u*1.6-h*(1-k/.75)},Math.PI*.5,u*1.6,'#5bffdc',0,true);}
        else burst(c,v.x,v.y,u*.62,colors[4],(k-.75)*4);
      }
    }
    for(const m of mobs){
      if(!m.alive || (m.stunTime??0)<1e-6)continue;
      const v=project(m),r=u*Math.max(.52,m.height*.57,m.radius);
      if(v.x < -2*r||v.x>w+2*r||v.y<0||v.y>h+3*r)continue;
      c.save();c.translate(v.x,v.y-r);c.scale(r,r);
      if(m.iceTime){
        const k=Math.min(1,m.iceTime*6,.4+(2-m.iceTime)*6);
        c.scale(k,k);
        path(c,[-1,-.9,0,-.62,0,1.18,-1,.88],'#81eaff6b','white',.035);
        path(c,[1,-.9,0,-.62,0,1.18,1,.88],'#2f9aff75','#b2ffff',.04);
        path(c,[-1,-.9,0,-1.25,1,-.9,0,-.62],'#eaffffb0','#fff',.04);
        path(c,[-.95,-.77,-.44,-.58,-.96,.32],'#ffffff90');
        star(c,.81,-.72,.17+.1*Math.sin(m.iceTime*12),'white');
      }else for(let j=0;j<4;j++){
        const a=j*TAU/4+m.stunTime!*5;
        star(c,Math.cos(a)*.8,-1.31+Math.sin(a)*.34,.25,'#ffe762');
      }
      c.restore();
    }
  }
}
