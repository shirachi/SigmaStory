import {modern} from './jade';
import { NOVA_AREA_SCALE, ORB_FLIGHT,ORB_BLAST,ORB_COUNT,orbLanding, WAVE_WIDTH, MARK_TIME, SPIRE_INTERVAL, spireLanding, type Manifestation } from '../sim/fourthCombat';
import type { Vec3 } from '../sim/types';
import { burst,glow,star,path,weapon,TAU,type Brush,type Pixel } from './celestialArt';
type Project=(point:Vec3)=>Pixel;
const ramps=[
  ['#460d30','#9a1b26','#f04414','#ff9e17','#fff06a','#fffee4'],
  ['#0b194b','#183d8e','#137dc3','#3ad5f7','#aefbff','#ffffff'],
  ['#270b58','#4e1f91','#834df7','#cb7aff','#ffe1ff','#ffffff'],
  ['#082549','#074961','#029781','#29dd95','#aaff8f','#ffffcd']
];
const sprites:HTMLCanvasElement[]=[];
export function meteor(kind:number,frame:number){
  const index=frame+kind*6;
  if(sprites[index])return sprites[index];
  const sprite=document.createElement('canvas');
  sprite.width=64;sprite.height=64;
  const c=sprite.getContext('2d')!,ramp=ramps[kind];
  const pixels=c.createImageData(64,64);
  const palette=ramp.map(hex=>parseInt(hex.slice(1),16));
  for(let y=-31;y<=31;y++)for(let x=-31;x<=31;x++){
    const d=Math.sqrt(x*x+y*y)/30,a=Math.atan2(y,x);
    const noise=Math.sin(a*6+frame*TAU/6+d*6)+.4*Math.sin(a*13-frame*TAU/6+d*4);
    const band=d+.091*noise;
    if(d>1+.035*noise)continue;
    const gleam=kind===1?Math.abs(Math.sin(a*3))<.088:kind===2?Math.abs(noise)<.128:Math.abs(Math.sin(band*10))<.21;
    const shade=d>.945?0:gleam||d<.23?5:band<.44?4:band<.59?3:band<.7?2:band<.8?1:d<.87?2:4;
    const i=((y+32)*64+x+32)*4,color=palette[shade];
    pixels.data[i]=color>>16;pixels.data[i+1]=(color>>8)&255;pixels.data[i+2]=color&255;pixels.data[i+3]=255;
  }
  c.putImageData(pixels,0,0);
  sprites[index]=sprite;
  return sprite;
}
export function orb(c:Brush,x:number,y:number,r:number,hue:string,t:number,kind:number){
  const ramp=ramps[kind];
  c.save();c.translate(x,y);c.scale(r,r);
  glow(c,0,0,1.68,hue);
  for(let i=0;i<13;i++){
    const dx=(i-6)*.142;
    const tip=-1.24-(1-Math.abs(dx))*(1.2+.75*Math.sin(i*9+t*23));
    const mid=dx+.14*Math.cos(i+t*14);
    path(c,[dx-.18,-.21,mid-.1,tip*.61,mid,tip,dx+.26,-.28],ramp[1+i%3]+'bf');
    path(c,[dx-.1,-.38,mid,tip*.8,dx+.09,-.53],ramp[3+i%2]);
    c.fillStyle=ramp[4];c.fillRect(mid,tip-.25,.075,.16);
  }
  c.drawImage(meteor(kind,Math.floor(t*17)%6),-1,-1,2,2);
  star(c,-.26,-.14,.38,'#fff');
  c.restore();
}
const blasts=new Map<string,HTMLCanvasElement>();
function detonation(c:Brush,x:number,y:number,u:number,t:number,hue:string){
  if(t<0||t>=1)return;
  const frame=Math.floor(t*16),key=hue+frame;
  let img=blasts.get(key);
  if(!img){
    img=document.createElement('canvas');img.width=img.height=256;
    drawBlast(img.getContext('2d')!,128,128,32,(frame+.5)/16,hue);
    blasts.set(key,img);
  }
  c.drawImage(img,x-u*4,y-u*4,u*8,u*8);
}
function drawBlast(c:Brush,x:number,y:number,u:number,t:number,hue:string){
  if(t<0||t>=1)return;
  burst(c,x,y,u*2.5,hue,t);
  c.save();c.globalAlpha*=1-t;
  for(let j=0;j<13;j++){
    const a=j*2.4,dx=Math.cos(a)*u,dy=Math.sin(a)*u;
    const h=u*(1.2+Math.sin(a)*.6)*(1-t);
    const px=x+dx*t*2,py=y+dy*t*.72;
    path(c,[px-u*.19,py,px+dx*.65,py-h,px+u*.18,py],hue);
    path(c,[px-u*.13,py,px+dx*.49,py-h*.76,px,py],'#fffbea');
  }
  c.restore();
}
export function reign(c:Brush,t:number,w:number,h:number,u:number){
  const su=u*NOVA_AREA_SCALE;
  for(let i=0;i<ORB_COUNT;i++){
    const delta=t-orbLanding(i);
    if(delta < -ORB_FLIGHT || delta>=ORB_BLAST)continue;
    const fx=((i*.618034+.33)%1)-.5,fy=((i*.383+.11)%1)-.5;
    const x=w*(.5+.86*NOVA_AREA_SCALE*fx),y=h*(.585+.59*NOVA_AREA_SCALE*fy);
    const kind=i%4,hue=ramps[kind][3];
    if(delta>=0){detonation(c,x,y,su,delta/ORB_BLAST,hue);continue;}
    const progress=1+delta/Math.min(orbLanding(i),ORB_FLIGHT);
    const dist=(1-progress**1.26)*(y+su*1.56);
    c.save();c.translate(x+dist*.91,y-dist);c.rotate(.738);
    orb(c,0,0,su*1.3,hue,t+i,kind);c.restore();
  }
}
export function breaker(c:Brush,e:Manifestation,u:number,project:Project){
  const t=e.age/e.life,d=e.radius*t,w=1+d*WAVE_WIDTH;
  const dx=Math.cos(e.angle),dz=Math.sin(e.angle),lean=(dx-dz)*u*.45;
  const count=34;
  c.save();c.globalAlpha*=Math.min(1,(1-t)*7);
  for(let i=0;i<=count;i++){
    const f=i/count,offset=(f*2-1)*w;
    const p=project({x:e.x+d*dx-dz*offset,y:e.y,z:e.z+d*dz+dx*offset});
    const h=u*(.58+Math.sin(f*Math.PI)*1.44+.22*Math.sin(f*16+t*8)+.31*Math.sin(i*2.3));
    c.save();c.translate(p.x,p.y);
    const r=u*.34;
    path(c,[-lean*2,0,-r-lean*.55,-h*.56,lean*.4,-h,r,0],'#113a82','#112553',2);
    path(c,[-r,0,-lean*.4-r,-h*.52,lean*.4,-h,r,0],'#147bcc');
    path(c,[-r*.9,-h*.38,lean*.4,-h,r*.8,-h*.15],'#24ceef');
    path(c,[lean*.4,-h,lean*.4+r,-h*.78,0,-h*.31],'#a7f6ff');
    const spike=h*(1+.09*Math.sin(i*6+t*21));
    path(c,[-r*.7,-h*.64,lean*.5,-spike,lean*.5+r*.93,-h*.84,lean*.34,-h*.7,lean*.47,-h*.84],'#efffff');
    path(c,[-r,0,r,-h*.26,r*.4,0],'#7bedff');
    c.fillStyle='#caffff';
    c.fillRect(lean*.6,-spike-r*(1+Math.sin(i*3+t*22)),3,4);
    if(i%3===0)star(c,lean*.6,-spike-r*.4,r*.45,'#fff');
    c.restore();
  }
  c.restore();
}
export function citadel(c:Brush,e:Manifestation,u:number,height:number,project:Project){
  const marker=project(e);
  const from=project(e.origin),flight=Math.min(1,e.age/MARK_TIME);
  const x=from.x+(marker.x-from.x)*flight,y=from.y+(marker.y-from.y)*flight-4*u*flight*(1-flight);
  const a=flight===1?1.34:Math.atan2(marker.y-from.y+4*u*(2*flight-1),marker.x-from.x);
  if(!modern)weapon(c,{x:x-u*1.7*Math.cos(a),y:y-u*1.7*Math.sin(a)},a,1.7*u,'#ffe984',0,true);
  if(!e.field)return;
  glow(c,x,y,u*1.3,'#ffb738');
  for(let wave=0;wave<6;wave++){
    const k=(e.age-MARK_TIME)/SPIRE_INTERVAL-wave;
    if(k<0||k>2.2)continue;
    for(let j=0;j<8;j++){
      const site=project(spireLanding(e,wave*8+j));
      const shade=['#ffe060','#69ffdc','#a5eaff'][wave%3];
      const progress=Math.max(0,(k-.04*j)/(1-.04*j));
      if(progress<=0)continue;
      const len=u*(j%3===0?4.72:2.5);
      if(!modern&&k<1.24){
        const top=site.y-len-height*(1-Math.min(1,progress*progress));
        c.save();c.globalAlpha*=j%3===0?1:.72;
        weapon(c,{x:site.x+len*.14,y:top},1.71,len,shade,j,true);c.restore();
      }
      if(j%3===0)detonation(c,site.x,site.y,u*1.2,k-1,shade);
      else burst(c,site.x,site.y,u*1.65,shade,k-1);
    }
  }
}
