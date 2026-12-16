import { wyrmFacing } from '../sim/fourthCombat';
import { glow, path, star, type Brush, type Pixel } from './celestialArt';

const ink='#100d22', depth='#221936', armor='#39365c', steel='#66659a';
const fire=['#761940','#c03628','#ff7529','#ffc347','#fff4ad'];
const ice=['#102e6b','#1554aa','#26bce8','#74efff','#efffff'];
const skull=[
'...g............................................',
'...gG...........................................',
'....gGg...........i.............................',
'..g..gYGg.........Ii............................',
'..gg..gYYGgg.....iIIi........g..................',
'...gGg.gYYYGgg....iCIi.....gGg..................',
'....gYGGggGYYGgg...iCIii.gGYg...................',
'.....gYYYGGgGYYGgg.iCCCIgYGg....................',
'......ggGYYGGGGYGGgiICCiGGg.....................',
'..aa....ggGYYGgGgGYYYGGGGggga...................',
'...aSaa...ggGGgaaaagGYYYGggGa...................',
'....aSSaaaaagggSSSaaaaagGYYGGga.................',
'.....aaSSSSaaaaaaSSSSSaaaagGYYga................',
'.......aaaSSSaDDDDDaSSSSSSaaagGga..a............',
'..aa...aaDaaaaaDDDaaaaaaSSSSSaagga.Sa...........',
'...aSSaaaDSSSaaaaaaD...aaaSSSSSaaagYSaa.........',
'....aaSSSSaaDDDDaGGggg....aaSSSSSSaaGGSaa.......',
'......aaaDaaSSaaaagYWWYYg..DaaaSSSSSSSSSSaa.....',
'....aaSSSaDDaaaSSaaaGGYYGgDDDaDaaaaSSSSSSSSaa...',
'.....aaDaaSSaaDDaSSaaagggaaaDaaSSSSaaaaDaaaSSa..',
'...aaaSSSaDDaaaDDaaaaSSSSSaaaaaaaSSSSSSSDDDaSa..',
'....aSaDDDaaaSSSSaaDDaaaaaaSSSSSSaaaaaSSSSSSaa..',
'...aaDaSSSSSaaaaDDaSSaaDaaaagggggggggggaaaaaa...',
'.....aSSaaaDDaaaSSaaaaDaggYYWWWYgggGWWg..gWYg...',
'....aaDaaaSSSSaaaDaaDDggRggWYg..gg..gYg..gYg....',
'......aSSaaaDDaaDaaDggRRRrggYg.......gg..gg.....',
'......aaDaSSSaaDaagggRRrrrggg...................',
'.......aSSaDDaaaaggGRRrrrrrggggg................',
'......aSaDaaSSaaDaagGRRrrrgggggggggg..g.........',
'........aaSSaaaSSDDaggGGgggggggggGGGggYg........',
'.........aaDaaSSaaDDaagggYYYYYYYYYYYYGgg........',
'.........aSSaaaDaaSSaaaagggGGGGGGGGggg..........',
'........aaDD.aaSSaaaaSSSaaaaaaaaaaa.............',
'........a.....aaD..aaaaaSSSaaa..................',
'..............a.........aaa.....................'
];
let face:HTMLCanvasElement|undefined;
function head(){
  if(face)return face;
  face=document.createElement('canvas');
  face.width=51;face.height=38;
  const c=face.getContext('2d')!;
  const palette:Record<string,string>={g:'#863027',G:'#f28328',Y:'#ffd66b',W:'#fffbd6',a:armor,D:depth,S:steel,
    i:ice[1],I:ice[2],C:ice[3],R:'#b52e34',r:'#581733'};
  for(const outline of [true,false])skull.forEach((line,y)=>{
    for(let x=0;x<line.length;x++)if(line[x]!=='.'){
      c.fillStyle=outline?ink:palette[line[x]];
      c.fillRect(x+(outline?0:1),y+(outline?0:1),outline?3:1,outline?3:1);
    }
  });
  return face;
}

const frames:HTMLCanvasElement[]=[];
export function gait(frame:number){
  if(frames[frame])return frames[frame];
  const img=document.createElement('canvas');
  img.width=208;img.height=96;
  const c=img.getContext('2d')!;
  c.translate(124,86);
  const a=frame*Math.PI/12,bob=2*Math.cos(2*a);
  c.fillStyle='#100b2055';
  c.beginPath();c.ellipse(-6,-2,54,6,0,0,Math.PI*2);c.fill();
  function leg(front:boolean,near:boolean){
    c.save();c.translate(front?20:-28,near?1:-6);
    const phase=a+(front===near?0:Math.PI);
    const x=10*Math.cos(phase),y=-10*Math.max(0,Math.sin(phase));
    const knee=(front?-6:7)+x*.55;
    const rim=near?steel:armor;
    path(c,[-11,-32+bob,9,-34+bob,knee+7,y*.5-14,x+5,y-6,x+13,y-4,x+14,y,x-7,y,x-6,y-8,knee-7,y*.5-13],depth,ink,2);
    path(c,[-10,-33+bob,8,-32+bob,knee+5,-17+y*.5,knee-4,-16+y*.5],rim);
    path(c,[-11,-32+bob,7,-29+bob,knee,-22,knee-6,-21],near?armor:depth);
    path(c,[knee-5,-14+y*.5,knee+6,-16+y*.5,x+3,y-7,x-4,y-5],rim);
    path(c,[x-6,y-4,x+4,y-8,x+10,y-3,x,y],armor);
    for(let j=0;j<3;j++){
      const toe=x+4*j;
      path(c,[toe,y-4,toe+4,y-5,toe+7,y,toe,y],near?fire[4]:steel,ink);
    }
    if(Math.cos(phase)<-.73&&y===0){
      const f=Math.abs(Math.sin(phase));
      for(let j=0;j<7;j++){
        c.fillStyle=j%2?'#ffcc7c':'#cbb89e99';
        c.fillRect(x+(j-3)*(4+6*f),-f*(6+j%3*5),3,2);
      }
    }
    c.restore();
  }
  leg(false,false);leg(true,false);
  for(let j=19;j>=0;j--){
    const f=j/19,x=-26-j*4.6,y=-33+bob+f*21+f*8*Math.sin(f*6-a);
    c.save();c.translate(x,y);c.scale(1-.76*f,1-.82*f);
    path(c,[-13,-6,0,-16,12,-10,14,9,1,14,-13,7],depth,ink,2);
    path(c,[-13,-5,0,-15,10,-9,-1,-4],steel);
    path(c,[-12,-4,1,-9,10,-4,0,3],armor);
    path(c,[-10,3,1,8,9,4,0,11],ice[2]);
    if(j%2===0)path(c,[-5,-11,-18,-29,4,-14],ice[3],ink,2);
    c.restore();
  }
  c.save();c.translate(0,bob);
  path(c,[-45,-33,-32,-49,-6,-55,13,-51,27,-59,35,-49,27,-28,0,-17,-29,-20],depth,ink,3);
  for(let j=0;j<9;j++){
    const x=-37+j*8,y=-41-6*Math.sin(j*.39)-(j===8?9:0);
    const pal=j<5?ice:fire;
    c.save();c.translate(x,y);
    path(c,[-5,0,-16,-22,0,-13,6,-3,4,9,-6,16],armor,ink,2);
    path(c,[-12,-18,-1,-11,3,-5,-6,-7],pal[2]);
    path(c,[-12,-18,-1,-11,2,-8,-4,-10],pal[4]);
    path(c,[-6,-4,5,-2,-5,5],steel);
    path(c,[-6,7,4,3,-4,12],pal[1]);
    path(c,[-5,14,2,11,4,18,-3,21],fire[3]);
    c.restore();
  }
  path(c,[12,-34,19,-55,32,-61,46,-49,31,-33,22,-25],armor,ink,2);
  for(let i=0;i<4;i++)path(c,[18+i*3,-29-i*6,33+i*3,-40-i*5,28+i*3,-32-i*6],fire[2+i%3]);
  c.drawImage(head(),16,-70,51,38);
  glow(c,39,-52,6,fire[2]);
  c.fillStyle='#fffbe3';c.fillRect(37,-53,4,2);
  c.restore();
  leg(false,true);leg(true,true);
  frames[frame]=img;
  return img;
}
export function wyrm(c:Brush,anchor:Pixel,age:number,bearing:number,unit:number,speed=0){
  c.save();
  c.globalAlpha*=Math.max(0,Math.min(1,age*3,(15-age)*2.5));
  c.translate(Math.round(anchor.x),Math.round(anchor.y));
  c.scale(unit/32*wyrmFacing(bearing),unit/32);
  const pace=speed>0.25?Math.max(10,Math.min(34,speed*4.4)):0;
  const frame=pace>0?Math.floor(age*pace)%24:0;
  c.drawImage(gait(frame),-124,-86);
  const ramp=Math.floor((age+.4)/.75)%2===0?fire:ice;
  const y=-43+2*Math.cos(frame*Math.PI/6);
  glow(c,57,y,11,ramp[2]);
  star(c,58,y,4,ramp[4]);
  for(let j=0;j<9;j++){
    const f=(age*2+j*.382)%1;
    c.fillStyle=ramp[2+j%3];c.fillRect(59+f*18,y+Math.sin(j*5+age)*f*10,2,2);
  }
  c.restore();
}
