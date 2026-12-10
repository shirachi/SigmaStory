import { canvasToPixelTexture, createPixelSurface } from './pixelArt';
import type { MobAnimFrames } from './mobSprites';

const palettes={
  reed_silt:['#8c9780','#a1aa8a','#647f6c'], bamboo_loam:['#587b59','#70915e','#405f4a'],
  tea_earth:['#9a9264','#b2a672','#737849'],kiln_clay:['#b77c64','#d69b76','#995e53'],
  temple_slate:['#81888c','#a2a7a0','#626974'],river_jade:['#4e8985','#93bdb0','#367670']
};
export function roadTiles(){
  const entries=Object.entries(palettes).map(([id,colors])=>[id,[0,1,2].map(seed=>{
    const {canvas,ctx}=createPixelSurface(24,24);
    ctx.fillStyle=colors[0];ctx.fillRect(0,0,24,24);
    for(let i=0;i<28;i++){
      const x=(i*13+seed*7+i*i)%24,z=(i*7+Math.floor(i/3)*5+seed*3)%24;
      ctx.fillStyle=colors[1+i%2];ctx.fillRect(x,z,id==='river_jade'?5:2,1);
      if(id==='bamboo_loam'||id==='reed_silt')ctx.fillRect(x+1,z-1,2,1);
    }
    if(id==='temple_slate'){
      ctx.fillStyle=colors[2];ctx.fillRect(0,11,24,1);ctx.fillRect(6,0,1,11);ctx.fillRect(19,12,1,12);
    }
    return canvasToPixelTexture(canvas);
  })]);
  return Object.fromEntries(entries) as Record<keyof typeof palettes,ReturnType<typeof canvasToPixelTexture>[]>;
}

type Animal='reed_heron'|'bamboo_marten'|'tea_hare'|'cinder_gecko'|'bell_crane'|'kilnmaster'|'bell_keeper';
function animalFrame(kind:Animal,pose:keyof MobAnimFrames) {
  const {canvas,ctx}=createPixelSurface(64,60);
  const ink='#2b3039', lit='#e6c776', plum='#944f53', jade='#76aaa0';
  const beat=pose==='move1'?2:pose==='move2'?-2:0, reach=pose==='attack'?7:pose==='windup'?-4:0;
  function block(x:number,y:number,w:number,h:number,c:string){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
  function oval(x:number,y:number,a:number,b:number,c:string){
    for(let j=-b;j<=b;j++){const half=Math.round(a*Math.sqrt(Math.max(0,1-j*j/(b*b))));block(x-half,y+j,half*2+1,1,c);}
  }
  function line(x:number,y:number,u:number,v:number,size:number,c:string){
    const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));for(let i=0;i<=n;i++)block(x+(u-x)*i/n,y+(v-y)*i/n,size,size,c);
  }
  const bird=kind==='reed_heron'||kind==='bell_crane',fur=kind==='tea_hare'?'#d0bba1':kind==='bamboo_marten'?'#b58964':'#a8614f';
  if(bird) {
    for(const s of [-1,1]){line(31+s*3,34,30+s*(4+beat),52,2,ink);block(29+s*(4+beat),53,7,2,'#8c7256');}
    oval(29,31,14,8,ink);oval(29,30,13,7,kind==='bell_crane'?'#bfb5b1':'#97aab0');
    line(36,28,40+reach,16,5,'#dfddc7');oval(43+reach,15,5,4,ink);oval(43+reach,14,5,3,'#d4d9c6');
    line(46+reach,15,54+reach,17,2,lit);block(44+reach,14,2,1,ink);
    for(let i=0;i<4;i++)line(30+i,26,12+i,34+beat+i,2,i%2?ink:'#667c80');
    if(kind==='bell_crane'){block(41+reach,10,5,2,plum);oval(34,31,3,3,lit);}
  }else if(kind==='kilnmaster'||kind==='bell_keeper'){
    const bell=kind==='bell_keeper', base=bell?'#537576':'#935342';
    for(const s of [-1,1]){block(24+s*6+beat,44,8,11,ink);block(24+s*6+beat,52,11,3,'#68574e');}
    oval(31,30,15,17,ink);oval(31,29,13,15,base);
    for(let i=0;i<4;i++)block(20-i,29+i*4,22+i*2,3,i%2?base:'#b88e63');
    oval(31,17,9,9,ink);oval(32,17,7,7,bell?'#cbb996':'#bd8463');block(30,16,9,2,ink);block(35,16,2,1,lit);
    if(bell){
      for(let i=0;i<7;i++)block(18+i*2,10-i,28-i*4,2,jade);
      line(42,47,49+reach,12,3,'#af895a');oval(50+reach,9,6,6,lit);oval(50+reach,9,4,4,ink);
      for(let i=0;i<3;i++){block(45+i*4+reach,12,2,6+i,lit);block(44+i*4+reach,17+i,4,4,'#b99454');}
    }else{
      block(22,9,18,5,'#714c42');block(19,13,24,3,lit);
      line(42,35,51+reach,19,4,'#ac8358');block(43+reach,15,16,8,ink);block(43+reach,15,16,3,'#b8a69a');
      block(24,23,13,13,'#613f36');block(26,26,7,4,'#f1ac63');
    }
    line(39,27,43+reach,30,5,base);oval(45+reach,30,3,3,'#ceb38c');
  }else{
    for(const s of [-1,1]){line(31+s*7,39,30+s*(8+beat),48,4,ink);block(28+s*(8+beat),49,9,3,fur);}
    oval(29,36,15,9,ink);oval(29,35,14,8,fur);oval(39+reach,28,8,7,ink);oval(40+reach,28,7,6,fur);
    if(kind==='tea_hare'){for(const s of [-1,1]){line(39+s*3+reach,24,34+s*8+reach,11,4,fur);line(39+s*3+reach,22,35+s*8+reach,13,1,plum);}oval(15,33,4,4,'#ead6af');}
    else {line(18,36,6,31+beat,5,fur);line(6,31+beat,4,24+beat,3,fur);block(36+reach,19,4,6,fur);}
    if(kind==='cinder_gecko') for(let i=0;i<6;i++)block(18+i*3,28-i%2*2,3,4,'#f5ac65');
    block(43+reach,26,2,2,ink);block(45+reach,31,4,2,ink);
  }
  if(pose==='hit'){ctx.globalCompositeOperation='source-atop';ctx.fillStyle='rgba(255,204,160,.45)';ctx.fillRect(0,0,64,60);}
  return canvasToPixelTexture(canvas);
}
export function roadFrames(kind:Animal):MobAnimFrames {
  return {idle:animalFrame(kind,'idle'),move1:animalFrame(kind,'move1'),move2:animalFrame(kind,'move2'),
    attack:animalFrame(kind,'attack'),windup:animalFrame(kind,'windup'),hit:animalFrame(kind,'hit')};
}
