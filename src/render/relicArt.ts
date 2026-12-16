import type { Brush, Pixel } from './celestialArt';

const relics:HTMLCanvasElement[]=[];
const gems=['#fa5344','#85edff','#eabb59','#73f2b9','#cb90ff','#ff782e','#ff3555'];
function forge(id:number){
  if(relics[id])return relics[id];
  const image=document.createElement('canvas');
  image.width=266;image.height=86;
  const c=image.getContext('2d')!,ink='#0c0d17',gold='#c39452',light='#ffe3a3',bronze='#694126';
  const edge=gems[id];
  c.translate(10,43);
  const facet=(fill:string,...p:number[])=>{
    c.beginPath();
    for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.closePath();c.fillStyle=fill;c.fill();
  };
  const diamond=(x:number,y:number,r:number,h:number,col:string)=>facet(col,x-r,y,x,y-h,x+r,y,x,y+h);
  const base=[10,7,12,9,8,11,13][id];
  for(let x=40;x<=250;x++){
    const f=(x-40)/210;
    const shift=id===1?-21*f**3:id===3?3*Math.sin(f*26)*(1-f):0;
    const step=(id===2||id===6)&&f<.24&&f>.12?-3:id===5&&f>.62?3:0;
    const width=base*(1-.36*f)+step;
    const r=Math.round(width*Math.min(1,(1-f)*(id===4?3:5)));
    const y=Math.round(shift),gleam=(x+id*17)%83<12;
    const stripe=(from:number,to:number,color:string)=>{
      c.fillStyle=color;c.fillRect(x,y+from,1,to-from+1);
    };
    stripe(-r-2,r+2,ink);
    stripe(-r,r,gleam?'#ffffff':'#dce8f4');
    if(r<2)continue;
    stripe(-r+2,r-1,gleam?'#bed1ea':'#8696b3');
    stripe(0,r-2,id===6?'#302639':'#344053');
    stripe(Math.ceil(.65*r),r-1,gleam?'#b6ccdf':'#627694');
    if(f<.79&&r>3){
      stripe(-2,2,ink);
      stripe(-2,-2,'#56647d');
      if(f<.65&&x%18>2)stripe(0,0,edge);
    }
  }
  for(let i=0;i<5;i++){
    const x=69+i*18,y=id===1?-21*((x-40)/210)**3:id===3?3*Math.sin((x-40)*26/210)*(1-(x-40)/210):0;
    diamond(x,y,5,3,ink);diamond(x,y,3,2,edge);diamond(x,y,1,1,light);
  }
  c.fillStyle=ink;c.fillRect(-6,-6,51,13);
  for(let j=0;j<8;j++){
    const x=j*5;
    facet('#593536',x,-4,x+5,-4,x+2,4,x-2,4);
    facet('#b37b59',x,-4,x+3,-4,x+1,-1,x-1,-1);
  }
  diamond(0,0,10,10,ink);diamond(0,0,8,8,gold);diamond(0,0,6,6,bronze);diamond(0,0,4,4,edge);
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    const tip=[37,20,56,40,64,72,26][id],h=[35,28,36,26,30,34,39][id];
    facet(ink,29,0,35,18,tip-4,h,tip+9,h+2,50,12,66,0);
    facet(bronze,32,0,38,18,tip,h-2,tip+5,h,48,11,63,0);
    facet(gold,33,1,40,17,tip+4,h-1,44,14,51,3);
    facet(light,33,0,40,17,tip+3,h-1,38,17);
    if(id===6||id===2||id===4){
      facet(ink,38,7,52,23,81,15,54,15,53,8);
      facet(gold,41,8,53,21,73,16,54,17);
    }
    diamond(41,13,3,4,ink);diamond(41,13,2,2,light);
    c.restore();
  }
  diamond(43,0,23,13,ink);diamond(43,0,19,11,gold);diamond(43,0,16,9,bronze);
  diamond(43,0,12,8,ink);diamond(43,0,9,6,edge);diamond(41,-2,5,2,'#fffada');
  relics[id]=image;
  return image;
}
export function relic(c:Brush,p:Pixel,a:number,len:number,id:number){
  if(len<=1)return;
  c.save();c.translate(p.x,p.y);c.rotate(a);
  c.scale(len/250,len/250*(id<5?1.23:1));
  c.drawImage(forge(id),-10,-43);c.restore();
}
