import { relic } from './relicArt';
export type Brush=CanvasRenderingContext2D;
export type Pixel={x:number;y:number};
export const TAU=Math.PI*2;
export const colors=['#ff692b','#42edff','#d191ff','#ffdb46','#42ffc0'];
const ink='#221934';
export function path(c:Brush,points:number[],fill:string|CanvasGradient,edge?:string,width=1){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
}
export function glow(c:Brush,x:number,y:number,r:number,hue:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#ffffffe0');g.addColorStop(.24,hue+'c0');g.addColorStop(1,hue+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function star(c:Brush,x:number,y:number,r:number,hue:string){
  path(c,[x,y-r,x+r*.17,y-r*.16,x+r*.72,y,x+r*.17,y+r*.16,x,y+r,x-r*.17,y+r*.16,x-r*.72,y,x-r*.17,y-r*.16],hue);
}
const rings=new Map<string,HTMLCanvasElement>();
export function sigil(c:Brush,x:number,y:number,r:number,hue:string,t:number,ratio=.68){
  let ring=rings.get(hue);
  if(!ring){
    ring=document.createElement('canvas');ring.width=ring.height=224;
    const ctx=ring.getContext('2d')!;
    ctx.setTransform(100,0,0,100,112,112);
    drawSigil(ctx,hue);
    rings.set(hue,ring);
  }
  c.save();c.translate(x,y);c.scale(r,r*ratio);c.rotate(t);
  c.drawImage(ring,-1.12,-1.12,2.24,2.24);
  c.restore();
}
function drawSigil(c:Brush,hue:string){
  for(let j=0;j<3;j++){
    c.strokeStyle=j===1?'#fffbe2':hue;c.lineWidth=j===0?.025:.009;
    c.beginPath();c.arc(0,0,[1,.974,.79][j],0,TAU);c.stroke();
  }
  for(let n=0;n<24;n++){
    c.rotate(TAU/24);
    if(n%3===0){
      path(c,[0,-1.08,.065,-.9,0,-.69,-.065,-.9],hue,'#fffde1',.01);
      star(c,0,-.907,.071,'#fff');
    }else{
      c.strokeStyle='#fffddf';c.beginPath();c.moveTo(-.033,-.91);c.lineTo(.012,-.84);c.lineTo(.03,-.93);c.stroke();
    }
  }
}
export function burst(c:Brush,x:number,y:number,r:number,hue:string,t:number){
  if(t<0||t>=1)return;
  c.save();c.globalAlpha*=1-t;
  const k=Math.sqrt(t);
  glow(c,x,y,r*(.6+k),hue);
  c.strokeStyle='#fffee0';c.lineWidth=1+r*.038*(1-t);
  c.beginPath();c.ellipse(x,y,r*k,r*k*.57,0,0,TAU);c.stroke();
  for(let i=0;i<24;i++){
    const a=i*2.4,d=r*(.42+.67*(i%5)/4);
    const sx=x+Math.cos(a)*d*k,sy=y+Math.sin(a)*d*k*.73-r*t*(1-t);
    path(c,[sx,sy,sx+3,sy+3,x+(sx-x)*k,y+(sy-y)*k],i%2?'#fffdec':hue);
    if(!(i%3))star(c,sx,sy,r*.096,hue);
  }
  c.restore();
}
export function weapon(c:Brush,p:Pixel,a:number,len:number,hue:string,index:number,arrow=false){
  if(!arrow)return relic(c,p,a,len,index%5);
  c.save();c.translate(p.x,p.y);c.rotate(a);c.scale(len/100,len/100);
  const g=c.createLinearGradient(0,0,98,0);
  g.addColorStop(0,hue+'00');g.addColorStop(.72,hue+'99');g.addColorStop(1,'#fffee4');
  path(c,[-76,0,63,-7,96,0,63,7],g);
  if(arrow){
    path(c,[-94,0,61,-2,67,0,61,2],hue+'a8');
    for(const side of [-1,1]){
      path(c,[-48,side*6,27,side*2,9,side*6],hue+'b8');
      path(c,[62,side*2,46,side*9,74,side*5,63,0],ink);
      path(c,[61,side*3,52,side*7,70,side*5],hue);
      c.fillStyle=hue;
      for(let j=0;j<4;j++)c.fillRect(-19*j,side*(5+((index+j)*3)%7),3,2);
    }
    path(c,[0,-1.55,84,-1.55,84,1.55,0,1.55],'#ffe3a1',ink,1.6);
    for(const s of [-1,1]){
      path(c,[69,0,63,s*11,100,0],s>0?hue:'#fff',ink,1.4);
      path(c,[69,0,72,s*5,97,0],s>0?ink:hue);
      for(let j=0;j<3;j++){
        const x=j*6;
        path(c,[x,-s,x-6,s*8,x+1,s*8,x+9,0],j===1?'#ffeaae':hue,ink,.85);
      }
    }
    path(c,[62,0,69,-4,78,0,69,4],hue,'#fff9b4',1);
  }
  c.restore();
}
