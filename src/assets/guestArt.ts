import {canvasToPixelTexture,createPixelSurface,px} from './pixelArt';
import type {MobAnimFrames} from './mobSprites';

const ink='#161225',mint='#8ee859',jade='#379346',dark='#185644',shine='#ddff98',gold='#f4ae44',cream='#fff5bb';
function brush(ctx:CanvasRenderingContext2D){
  const box=(x:number,y:number,w:number,h:number,c=ink)=>px(ctx,x,y,w,h,c);
  const oval=(x:number,y:number,w:number,h:number,c:string)=>{
    for(let j=-h;j<=h;j++){
      const r=Math.round(w*Math.sqrt(1-j*j/(h*h)));
      box(x-r,y+j,r*2+1,1,c);
    }
  };
  const gem=(x:number,y:number,w:number,h:number,c:string,light:string)=>{
    oval(x,y,w,h,ink);oval(x,y,w-1,h-1,c);oval(x-1,y-1,Math.max(1,w-2),Math.max(1,h-2),light);
  };
  return {box,oval,gem};
}

export function guestTexture(id:string,pose=0){
  const {canvas,ctx}=createPixelSurface(36,44);
  const {box,oval,gem}=brush(ctx);
  if(id==='dunn'){
    for(const x of [11,22]){box(x,30,2,6);box(x,35,4,2);box(x+2,36,2,5);box(x+1,40,5,2);}
    box(2,23,32,2);box(2,20,2,5);box(32,24,2,5);
    gem(18,22,13,13,'#532779','#9642ab');oval(14,17,6,5,'#be62c7');
    box(16,4,2,9,'#573626');gem(22,6,6,3,jade,mint);box(9,15,4,2,'#ffcde5');
    for(const x of [11,21]){box(x,19,4,6);box(x,19,2,2,cream);}
    box(14,27,8,2);box(16,29,4,1);box(8,25,4,1,'#ff809e');
  }else if(id==='lumi'){
    oval(17,10,14,8,gold);oval(17,10,12,6,cream);oval(17,10,10,5,'#a87533');
    box(8,24,20,18);box(9,25,18,15,'#d08532');box(12,25,10,15,cream);box(15,25,3,15,'#278d91');
    for(const x of [6,28]){
      gem(x,28,5,5,gold,cream);gem(x,34,4,5,'#659954','#bcdb70');box(x,32,3,2,gold);
    }
    box(1,12,32,6);box(2,13,30,3,'#b3d674');
    gem(17,17,11,10,'#548954','#b8dc76');oval(19,9,10,4,cream);
    box(7,10,15,3,gold);box(10,15,4,2);box(18,15,4,2);box(9,14,5,1);box(8,21,14,2);
    for(const x of [9,20])box(x,19,2,5,cream);
    box(26,13,3,11,cream);box(2,34,8,3,'#74332b');box(3,33,6,2,cream);
  }else if(id==='mouse'){
    gem(17,35,10,6,'#766573','#b4a0a3');gem(11,33,6,6,'#857682','#dfc9b6');
    gem(16,27,4,4,'#b28487','#f8aca6');box(8,31,2,3);box(4,35,3,2);box(24,35,10,2,'#e29992');box(32,31,2,5,'#e29992');
    box(13,24,5,2,mint);
  }else{
    for(const x of [14,20]){box(x,32,3,10,dark);box(x-1,40,5,2);}
    gem(18,23,5+pose,15,dark,jade);
    for(const side of [-1,1]){
      const x=18+side*12;
      const elbow=26-pose*3;
      box(side===1?22:x,elbow,9,4,dark);
      gem(x,elbow,2+pose,3,dark,mint);
      if(pose>1)gem(18+side*8,elbow+1,4,pose,dark,mint);
      const top=elbow+8-pose*5;
      box(x-1,Math.min(top,elbow),3,Math.abs(top-elbow)+1,jade);
      gem(x,top,3,3,dark,mint);
    }
    gem(18,12,7,9,jade,mint);box(14,7,3,2,shine);box(14,11,2,3);box(20,11,2,3);
    oval(18,18,6,5,ink);box(14,16,9,3,mint);box(12,16,5,2);box(19,16,6,2);
    box(16,19,5,1,cream);box(13,30,11,2,gold);
    if(id==='dave_calm'){
      oval(18,29,8,4,'#a03e33');box(9,25,19,2,cream);box(19,20,1,6,gold);box(22,20,1,6,gold);
      box(14,12,2,2,mint);box(20,12,2,2,mint);
    }
  }
  return canvasToPixelTexture(canvas);
}

export function apeFrames():MobAnimFrames{
  const frame=(lift:number,stride:number,hit=false)=>{
    const {canvas,ctx}=createPixelSurface(64,64);
    const {box,gem,oval}=brush(ctx);
    const y=26+Math.abs(stride)-lift;
    for(const dir of [-1,1]){
      gem(32+dir*10,51+stride*dir,8,8,dark,jade);
      gem(32+dir*12,57+stride*dir,7,3,dark,mint);
    }
    gem(32,y+10,17,17,dark,jade);oval(32,y+10,10,12,'#97cb5b');
    for(const d of [-1,1]){
      gem(32+d*14,y+3,11,12,dark,mint);
      const fist=44-lift*4+stride*d;
      gem(32+d*21,Math.round((fist+y)/2),9,13,dark,jade);
      gem(32+d*22,fist,9,10,dark,mint);
      for(let j=0;j<3;j++)box(26+d*22+j*4,fist+2,3,5,dark);
      box(27+d*14,y-4,5,2,shine);
    }
    gem(32,y-8,12,12,dark,mint);box(22,y-10,21,9,dark);
    for(const x of [25,35]){box(x,y-8,5,3,hit?cream:'#ff662a');box(x+2,y-8,2,2,cream);}
    gem(32,y+4,10,8,ink,'#392238');box(23,y,7,2);box(34,y,8,2);
    box(27,y+4,11,4,'#c03f40');box(26,y+2,3,5,cream);box(36,y+2,3,5,cream);
    box(29,y+12,7,3,ink);
    return canvasToPixelTexture(canvas);
  };
  return {idle:frame(0,0),move1:frame(1,2),move2:frame(1,-2),windup:frame(8,0),attack:frame(-2,0),hit:frame(3,0,true)};
}

export function wardrobe(ctx:CanvasRenderingContext2D,k:number,child:boolean){
  const {box,gem}=brush(ctx);
  const y=child?17:12;
  const cloth='hsl('+(k*137%360)+',56%,44%)',trim='hsl('+((k*71+80)%360)+',84%,71%)';
  const style=k%7;
  if(style===0){box(8,y-4,20,6);box(9,y-3,18,4,cloth);box(6,y,24,2,trim);}
  if(style===1){gem(18,y-1,8,5,ink,cloth);box(9,y,18,2,trim);}
  if(style===2){box(11,y,14,2,trim);box(24,y-2,3,8,cloth);box(26,y+4,4,2,trim);}
  if(style===3){for(let i=0;i<6;i++)box(17-i,y-6+i,i*2+2,2,cloth);box(10,y,16,2,trim);}
  if(style===4){box(10,y-1,16,3,cloth);box(13,y-7,10,6,cloth);box(13,y-3,10,2,trim);}
  if(style===5){gem(12,y-1,3,4,ink,cloth);gem(24,y-1,3,4,ink,cloth);box(10,y,16,2,trim);}
  if(style===6){box(10,y,16,2,cloth);box(14,y-3,8,4,trim);box(16,y-5,4,4,cloth);}
  for(let j=0;j<6;j++)box(12+j*2,26+(child?5:0)+(Math.floor(k/7)%2?j:5-j),2,2,trim);
  if(k%3===0){box(10,y+5,16,1);box(11,y+6,6,3,'#5d636d');box(19,y+6,6,3,'#5d636d');}
  if(k%4===1)gem(27,32,3,4,cloth,trim);
}

export function hollowFrames(form:number):MobAnimFrames{
  const frame=(pose:number,stride:number,hit=false)=>{
    const {canvas,ctx}=createPixelSurface(64,64);
    const {box,gem,oval}=brush(ctx);
    const y=[36,17,23][form]+Math.abs(stride)-pose,bat=form===2,ghost=form===1;
    const bone='#ebd4ad',glow=hit?'#ffffff':['#ff5a35','#5bffeb','#ff2873'][form];
    const skin=hit?'#d26b6d':['#635668','#316574','#69455e'][form];
    for(const side of [-1,1]){
      const step=side*stride;
      if(bat)for(let i=0;i<25;i++){
        const top=y+7-Math.floor(Math.sin(i*.064)*19)+Math.round(i*stride/8);
        const h=6+Math.floor((25-i)*.7)+Math.abs(i%8-4);
        box(32+side*(6+i),top,2,h,ink);
        if(i%8>0)box(32+side*(6+i),top+2,1,h-6,'#93334e');
      }
      if(!ghost){
        gem(32+side*7,49+step,5,10,ink,skin);
        box(26+side*8,56+step,11,4);box(27+side*8,57+step,6,2,bone);
      }
      const x=32+side*(ghost?13:17);
      gem(x,y+9+step,ghost?4:7,9,ink,skin);
      for(let k=-1;k<=1;k++)box(x+k*3,y+15+step,2,6-Math.abs(k)*2,bone);
      for(let i=0;i<13;i++)box(30+side*(8+Math.floor(i*.42)),y-5-i,5-Math.floor(i/3),3,i>8?bone:ink);
    }
    if(ghost)for(let i=0;i<7;i++)gem(32+Math.round(4*Math.sin(i+stride)),y+8+i*4,9-i,6,ink,i%2?skin:glow);
    if(bat)gem(32,y+15,9,12,ink,skin);
    const w=form===0?17:10;
    gem(32,y,w,12,ink,skin);
    oval(32,y+4,w-3,7,ink);
    for(let i=5-w;i<w-4;i+=4){
      box(31+i,y-1,2,3+Math.abs(i)%4,bone);
      box(32+i,y+7,2,3,bone);
    }
    for(const side of [-1,1]){
      box(29+side*5,y-6,6,3,glow);box(31+side*5,y-6,2,2,cream);
      if(!bat)box(30+side*3,y-10,4,2,glow);
    }
    return canvasToPixelTexture(canvas);
  };
  return {idle:frame(0,0),move1:frame(1,2),move2:frame(-1,-2),windup:frame(4,0),attack:frame(-4,1),hit:frame(1,0,true)};
}

export function stoneMask(id:string){
  const {canvas,ctx}=createPixelSurface(36,44);
  const {box,gem}=brush(ctx);
  const i=['onyx_vow','keeper_0','keeper_1','keeper_2'].indexOf(id);
  const ash='#454159',ridge='#82768a',brass='#dfa258',red=['#c63632','#7534a5','#a4592d','#196961'][i];
  for(const side of [-1,1]){
    const x=16+side*5;
    box(x-4,33,8,10);box(x-3,34,6,6,ash);box(x-3,37,6,1,brass);
  }
  box(8,20,19,17);box(10,21,15,14,red);box(13,22,9,14,ash);
  for(let j=0;j<4;j++)box(13,24+j*3,8,1,ridge);
  for(const side of [-1,1]){
    const x=17+side*10;
    gem(x,26,5,7,ink,ash);gem(x,22,6,4,brass,ridge);
    box(x-3,29,6,4);box(x-2,30,4,2,brass);
    if(i===0||i===3)for(let j=0;j<5;j++)box(x+side*j,19-j,3,3,brass);
  }
  box(7,18,20,4);box(8,19,18,2,red);
  gem(17,13,10,8,ash,ridge);
  box(8,12,17,6);box(10,17,13,3,ash);
  for(const side of [-1,1]){
    const x=16+side*5;
    box(x-3,13,5,2,'#ff5c2c');box(x-1,14,2,1,cream);
    for(let j=0;j<3;j++)box(x+side*j,12-j,4,2,ash);
    const rise=[7,3,5,2][i];
    for(let j=0;j<rise;j++)box(15+side*(8+Math.floor(j/2)),10-j,4-Math.floor(j/3),2,j>rise-3?cream:brass);
  }
  box(15,10,2,9,brass);
  gem(16,8,3,3,brass,red);
  if(i===1)box(10,4,14,2,brass);
  if(i===2)for(let x=11;x<23;x+=3)box(x,17,1,4,cream);
  if(!i){box(3,18,3,23);box(4,18,1,21,brass);gem(4,15,4,6,brass,red);}
  return canvasToPixelTexture(canvas);
}
