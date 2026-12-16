import { relic } from './relicArt';
import { CLEAVE_ARC, REGALIA_RISE_TIME, REGALIA_STAGGER, regaliaRise, RIFT_TIME, type Manifestation } from '../sim/fourthCombat';
import { colors, glow, path, sigil, star, weapon, TAU, type Pixel, type Brush } from './celestialArt';
const shade=['#891533','#d33920','#f97724','#ffd253','#fffde0'];
const cold=['#461565','#7e37bc','#397aff','#70f7ff','#fcffff'];
const solar=['#56164e','#b82c58','#ff7840','#ffe48a','#ffffff'];
function ribbon(c:Brush,r:number,start:number,end:number,width:number,taper:number,color:string) {
  c.beginPath();
  const n=Math.ceil(12+Math.abs(end-start)*12);
  for(let i=0;i<=n;i++){
    const k=i/n,a=start+(end-start)*k,d=r*(1-taper*k*k);
    c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
  }
  for(let i=n;i>=0;i--){
    const k=i/n,a=start+(end-start)*k,d=r*(1-taper*k*k)-width*Math.sin(k*Math.PI);
    c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
  }
  c.closePath();c.fillStyle=color;c.fill();
}
export function drawBlade(c:Brush,p:Pixel,length:number,angle:number,palette:string[]){
  relic(c,p,angle,length,palette===solar?6:5);
}
export function wheelWindup(c:Brush,p:Pixel,u:number,reach:number,k:number){
  const len=u*reach*Math.max(0,k)**1.4;
  const x=p.x-u*.16,y=p.y-u*.48;
  glow(c,x,y,u*(.26+k*.62),shade[2]);
  drawBlade(c,{x,y},len,-Math.PI+.28*(1-k),shade);
}
export function swordArc(c:Brush,p:Pixel,e:Manifestation,u:number){
  const wheel=e.kind==='wheel',t=e.age/e.life,hand=e.index===1?-1:1;
  const ramp=wheel?shade:[solar,cold,shade][e.index];
  const r=e.radius*u,progress=Math.min(1,t*(wheel?1.85:2.7));
  const span=wheel?TAU:CLEAVE_ARC*2;
  const a=wheel?-Math.PI+span*progress:e.angle+Math.PI/4+hand*span*(progress-.5);
  c.save();c.translate(p.x,p.y-u*.48);c.scale(1,.69);
  c.globalAlpha=Math.min(1,(1-t)*1.65);
  const sweep=span*progress;
  const length=wheel?Math.min(sweep,TAU*.73):sweep;
  for(let j=0;j<5;j++){
    ribbon(c,r*(1-j*.021),a,a-hand*length,r*(.25-.047*j),.12,ramp[j]+(j===0?'aa':'ed'));
  }
  for(let j=0;j<13;j++){
    const speed=(j*.618)%1;
    const angle=a-hand*length*speed;
    const dist=r*(.72+.32*((j*7)%13)/13);
    ribbon(c,dist,angle,angle-hand*length*.19,r*.016,.08,ramp[j%3+2]);
    if(j%2===0)star(c,Math.cos(angle)*dist,Math.sin(angle)*dist,u*.104,ramp[4]);
  }
  if(progress<1){
    for(let j=0;j<8;j++){
      const f=j/8,tip=a-hand*length*f*.48;
      const x=Math.cos(tip),y=Math.sin(tip),d=r*(.96-.54*f);
      path(c,[0,0,x*d-y*r*.1,y*d+x*r*.1,x*d,y*d],ramp[3]+(j>3?'26':'55'));
    }
    if(wheel)drawBlade(c,{x:0,y:0},r,a,ramp);
    else{
      weapon(c,{x:0,y:0},a,u*1.84,ramp[3],0);
      path(c,[0,0,Math.cos(a-.095)*r*.72,Math.sin(a-.095)*r*.72,Math.cos(a)*r,Math.sin(a)*r,Math.cos(a+.08)*r*.63,Math.sin(a+.08)*r*.63],ramp[3]+'c4');
      ribbon(c,u*1.76,a,a-hand*length,u*.53,.45,ramp[4]);
    }
    glow(c,r*.87*Math.cos(a),r*.87*Math.sin(a),u*1.12,ramp[3]);
  }
  if(!wheel && progress===1){
    const mid=e.angle+Math.PI/4;
    for(let j=0;j<4;j++){
      const b=mid+(j-1.5)*.27;
      const d=r*(1-t*.42);
      path(c,[0,0,Math.cos(b-.05)*d,Math.sin(b-.05)*d,Math.cos(b)*r*.88,Math.sin(b)*r*.88],ramp[3]+'98');
    }
  }
  if(wheel){
    for(let j=0;j<3;j++)ribbon(c,r*(.89+j*.045),a+j,a+j-TAU*.91,r*.032,0,ramp[2+j]);
  }
  c.restore();
}
export function regaliaBlade(c:Brush,ground:Pixel,target:Pixel,u:number,age:number,index:number){
  const hue=colors[index];
  const len=u*2.6;
  const rise=regaliaRise(age,index);
  const sway=.26*Math.sin(age*2+index);
  const fissureFade=rise<1?1:Math.max(0,1-(age-index*REGALIA_STAGGER-REGALIA_RISE_TIME)/.28);
  if(fissureFade>0){
    c.save();c.globalAlpha*=fissureFade;
    const spread=u*(.28+.62*Math.min(1,rise*1.4+.2));
    glow(c,ground.x,ground.y,u*(.55+.55*rise),hue);
    c.fillStyle='#140d21cc';
    c.beginPath();c.ellipse(ground.x,ground.y+u*.06,spread,u*.2,0,0,TAU);c.fill();
    path(c,[ground.x-spread*1.15,ground.y+u*.05,ground.x-spread*.4,ground.y-u*.1,ground.x+spread*.15,ground.y+u*.16,ground.x+spread*1.15,ground.y+u*.04,ground.x+spread*.35,ground.y+u*.22,ground.x-spread*.45,ground.y+u*.19],hue,'#fffbe6',1.2);
    sigil(c,ground.x,ground.y+u*.06,u*(.4+.32*Math.min(1,rise+.15)),hue,age*2.8+index,.42);
    c.restore();
  }
  if(rise<=0)return;
  if(rise<1){
    const ease=1-(1-rise)**3;
    const startY=ground.y+len+u*.08;
    const pos={x:ground.x+(target.x-ground.x)*ease,y:startY+(target.y-startY)*ease};
    const angle=-Math.PI/2+sway*ease*ease;
    c.save();c.beginPath();
    c.rect(ground.x-u*4.5,ground.y-len*3-u*4.5,u*9,len*3+u*4.58);
    c.clip();
    glow(c,pos.x,pos.y-len*.45,u*.79,hue);
    weapon(c,pos,angle,len,hue,index);
    c.restore();
    for(let k=0;k<7;k++){
      const p=(rise*1.8+k*.19)%1;
      const sx=ground.x+Math.cos(k*2.1+index)*u*(.2+.72*p);
      const sy=ground.y-u*(.12+p*1.45)+p*p*u*.5;
      const sz=u*(.11*(1-p)+.04);
      c.fillStyle=k%2?'#3d2b24':hue;
      c.fillRect(sx-sz*.5,sy-sz*.5,sz,sz);
      if(k%3===0)star(c,sx,sy-u*.15,sz*1.1,'#fff7cc');
    }
    return;
  }
  const angle=-Math.PI/2+sway;
  glow(c,target.x,target.y,u*.79,hue);
  weapon(c,target,angle,len,hue,index);
  sigil(c,target.x,target.y+u*.26,u*.55,hue,age*2);
}
export function rift(c:Brush,canvas:HTMLCanvasElement,e:Manifestation,p:Pixel,w:number,h:number,u:number){
  const t=e.age/RIFT_TIME,diag=Math.hypot(w,h);
  const grip={x:p.x,y:p.y-u*.57};
  const blAngle=Math.atan2(h-grip.y,-grip.x);
  const blDist=Math.hypot(grip.x,h-grip.y);
  const fullLen=blDist*1.2;
  const slamAngle=Math.PI*.34;
  if(t<1){
    const growSplit=.54;
    const charge=Math.min(1,t/growSplit);
    const swing=Math.max(0,(t-growSplit)/(1-growSplit));
    const ease=swing*swing;
    const a=blAngle+(slamAngle-blAngle)*ease;
    const length=fullLen*charge**1.3;
    c.save();c.translate(grip.x,grip.y);
    if(swing>0){
      for(let j=0;j<5;j++)ribbon(c,length*(1-j*.05),a,blAngle,length*.18,.24,solar[j]+'a8');
    }
    for(let j=0;j<25;j++){
      const phase=(j*.618+charge+t)%1;
      const dx=length*phase,dy=(1-phase)*u*Math.sin(j*4+t*6);
      star(c,dx*Math.cos(a)-dy*Math.sin(a),dx*Math.sin(a)+dy*Math.cos(a),u*.14,solar[3]);
    }
    c.restore();
    drawBlade(c,grip,length,a,solar);
    glow(c,grip.x,grip.y,u*(.4+t),solar[2]);
    if(swing>.72){
      const imp=(swing-.72)/.28;
      const reach=Math.min(blDist*.68,u*5.4);
      const sx=grip.x+Math.cos(slamAngle)*reach;
      const sy=Math.min(h-u*.28,grip.y+Math.sin(slamAngle)*reach);
      glow(c,sx,sy,u*(1.2+imp*2.4),solar[2]);
      c.save();c.strokeStyle='#fffbe2';c.lineWidth=2+u*.08*(1-imp*.4);
      c.beginPath();c.ellipse(sx,sy,u*(.8+imp*3.2),u*(.32+imp*1.05),0,0,TAU);c.stroke();
      for(let j=0;j<10;j++){
        const sa=-Math.PI*(.12+.76*j/9);
        const sd=u*(.9+imp*2.3*(.6+(j%3)*.25));
        path(c,[sx,sy,sx+Math.cos(sa-.08)*sd*.45,sy+Math.sin(sa-.08)*sd*.45,sx+Math.cos(sa)*sd,sy+Math.sin(sa)*sd],solar[2+j%3]);
      }
      c.restore();
    }
    return;
  }
  const k=(e.age-RIFT_TIME)/(e.life-RIFT_TIME);
  const cx=w*.5,cy=h*.5;
  const diagAngle=Math.atan2(h,-w);
  const slashRun=Math.min(1,k/.16);
  const gap=Math.sin(Math.PI*Math.sqrt(k))*h*.048;
  c.save();c.translate(cx,cy);c.rotate(diagAngle);
  c.fillStyle='#170d2c';c.fillRect(-diag,-gap,diag*2,gap*2);
  for(const side of [-1,1]){
    c.save();c.scale(1,side);c.beginPath();c.rect(-diag,gap,diag*2,diag);c.clip();c.scale(1,side);
    c.translate(gap*.55*side,gap*side);c.rotate(-diagAngle);
    c.drawImage(canvas,-cx,-cy,w,h);c.restore();
  }
  c.globalAlpha=1-k;
  const cutEnd=-diag*.5+diag*slashRun;
  for(let j=0;j<4;j++){
    c.fillStyle=solar[j+1];
    const thickness=(4-j)**2*.065*gap+Math.max(0,1-slashRun)*u*.18*(4-j);
    c.fillRect(-diag*.5,-thickness,cutEnd+diag*.5,thickness*2);
  }
  if(slashRun<1){
    glow(c,cutEnd,0,u*1.8,'#fff9d6');
    star(c,cutEnd,0,u*1.2,'#ffffff');
  }
  for(let j=0;j<68;j++){
    const x=Math.sin(j*1.61)*diag*.52,y=gap*4*Math.sin(j*9);
    if(x>cutEnd)continue;
    if(j%6===0)star(c,x,y,gap*.69,'#fff5b9');
    else path(c,[x,y,x+gap,y-2,x+gap*.21,y+3],solar[2+j%3]);
  }
  c.restore();
}
