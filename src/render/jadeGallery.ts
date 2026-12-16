import {DEFAULT_APPEARANCE} from '../sim/types';
import {ITEM_BY_ID} from '../data/items';
import * as T from 'three';
import {models,outlined} from './jade';
import {Puppet} from './jadeActors';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

const items:Record<string,string>={
  Flint:'Male · Sunrunner',Lark:'Female · Sunrunner',
  Sunblade:'Warrior · Low guard',Longshot:'Archer · Low guard',Ember:'Mage · Low guard',
  Knight:'Dawnblade Warrior',Rex:'Ignis Rex',Sage:'Wizard Aldric',Smith:'Blacksmith Borin',Guest:'Path Traveller',Imp:'Baby Goblin',Slime:'Dew Slime',Cap:'Forest Mushroom',
  teaHouse:'Jade Pavilion',well:'Courtyard Well',festival:'Lantern Walk',lamp:'Silk Lantern',shrine:'Life Crystal',sign:'Trail Marker',
  chest:'Treasure Chest',barrel:'Oak Cask',crate:'Supply Crate',wall:'Courtyard Wall',fence:'Cedar Rail',spring:'Spring Cap',
  oakA:'Lantern Oak',oakB:'River Oak',oakC:'Honey Oak',blossom:'Plum Blossom',pine0:'Cedar Pine',pine1:'Highland Pine',
  bush0:'Pearl Shrub',bush1:'Rose Shrub',bush2:'Blue Shrub',grass:'Wild Grass',flowers:'Meadow Flowers',
  rock0:'Moss Stone',rock1:'River Stone',rock2:'Sun Stone',rock3:'Forest Stone'
};
for(const key of models.keys()){
  if(key.startsWith('Flight_'))items[key]='Fletching · '+key.slice(7).replaceAll('_',' ');
  if(key.startsWith('Kit_'))items[key]=ITEM_BY_ID[key.slice(4)]?.name??key;
  if(/^(Prop|Hall|Biome|Site|Room|Pet|MoonSnail|Host_|Tower_|Chest_|Lid_|Practice|Base_|Pivot_)/.test(key))items[key]=key.replaceAll('_',' ');
  if(key.startsWith('Wild_'))items[key]=key.slice(5).replaceAll('_',' ');
}
document.title='Golden Road · Model Gallery';
document.body.innerHTML=`<style>
*{box-sizing:border-box}body{margin:0;color:#fff1cb;background:#101c24;font:14px monospace}
main{display:grid;grid-template-columns:clamp(200px,26vw,315px) 1fr;height:100dvh}
aside{padding:24px 14px;background:#11212a;display:flex;flex-direction:column;min-height:0;border-right:1px solid #456065}
small{font-weight:bold;color:#f7c165;letter-spacing:2px}h1{margin:6px 0 22px;font:600 29px Georgia}
nav{overflow:auto;scrollbar-color:#52706e transparent}button{font:inherit;color:inherit;border:1px solid transparent;cursor:pointer;background:none;padding:11px;text-align:left;border-radius:4px}
nav button[hidden]{display:none}nav button{display:block;width:100%}button:hover{background:#223941}button.on{background:#195355;border-color:#6ea49c}b{color:#87aba7;margin-right:12px}
article{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#49675e,#192e36 68%,#101922)}canvas{width:100%;height:100%;display:block}
footer,header{position:absolute;left:5%;right:5%;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
footer{bottom:4%;color:#bed2c7}header{top:4%}strong{font:600 24px Georgia}footer button,select{background:#172931;border:1px solid #668881;color:#ffe6a8;font:inherit;padding:9px}
@media(max-width:700px){main{grid-template-columns:150px 1fr}body{font-size:11px}aside{padding:10px 4px}nav button[hidden]{display:none}nav button{padding:7px 3px}h1{font-size:20px}strong{font-size:16px}}
</style><main><aside><small>SIGMASTORY · 01</small><h1>Golden Road</h1><input type="search" aria-label="Filter models" placeholder="Find a model" style="width:100%;padding:7px"><nav></nav></aside>
<article><canvas></canvas><header><strong></strong><small>MODEL GALLERY</small></header>
<footer><span>Drag to orbit · Scroll to zoom</span><div><select aria-label="Animation"></select> <button>Turntable</button></div></footer></article></main>`;
const canvas=document.querySelector('canvas')!;
const render=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.01,200);
const orbit=new OrbitControls(camera,canvas);
orbit.enablePan=false;orbit.autoRotateSpeed=1.3;
const sun=new T.DirectionalLight(0xffeddb,2.2);
sun.position.set(4,9,6);
scene.add(sun,new T.HemisphereLight(0xfff8eb,0xb9d7ff,1.9));
const stand=new T.Group(),turn=new T.Group();
scene.add(stand,turn);
for(const [r,y,color] of [[1,-.025,0x334d50],[1.01,-.065,0xc59851],[1.02,-.102,0x102433]]){
  const tier=new T.Mesh(new T.CylinderGeometry(r,r,.05,48),new T.MeshLambertMaterial({color}));
  tier.position.y=y;stand.add(tier);
}
const nav=document.querySelector('nav')!,select=document.querySelector('select')!;
const btn=document.querySelector<HTMLButtonElement>('footer button')!;
btn.onclick=()=>{orbit.autoRotate=!orbit.autoRotate;btn.classList.toggle('on',orbit.autoRotate);};
for(const mode of ['Idle','Walk','Run','Jump','Attack','Hit','Death'])select.add(new Option(mode,mode));
let rig:Puppet|undefined;
const cache=new Map<string,{object:T.Object3D;actor?:Puppet}>();
for(const [i,[key,title]] of Object.entries(items).entries()){
  const entry=document.createElement('button');
  entry.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b>'+title;
  const demo=['rusty_blade','hunting_bow','oak_wand'][i-2];
  entry.disabled=!models.has(key)&&!demo;
  entry.onclick=()=>{
    nav.querySelector('.on')?.classList.remove('on');entry.classList.add('on');
    document.querySelector('strong')!.textContent=title;
    turn.clear();turn.position.y=0;
    let m=cache.get(key);
    if(!m){
      const female=i===1||i===3;
      const actor=i<5?new Puppet(female?'Lark':'Flint',{...DEFAULT_APPEARANCE,hairStyle:female?'ponytail':'spiky'},{weapon:demo}):i<13||/^(Wild_|Host_|Pet_)/.test(key)?new Puppet(key):undefined;
      actor?.pose(0);
      m={object:actor?.root??outlined(models.get(key)!.clone()),actor};
      if(key==='shrine'){
        const heart=outlined(models.get('shrineHeart')!.clone());
        heart.name='heart';heart.position.y=1.72;m.object.add(heart);
      }
      cache.set(key,m);
    }
    rig=m.actor;select.hidden=!rig;select.value='Idle';
    if(rig){rig.root.rotation.z=0;rig.pose(0);}
    turn.add(m.object);
    const box=new T.Box3().setFromObject(m.object);
    const size=box.getSize(new T.Vector3()),radius=Math.max(size.x,size.y,size.z)*.64;
    stand.scale.setScalar(radius);
    box.getCenter(orbit.target);
    camera.position.set(radius*(i<5?-.91:1.94),radius*(i<5?.44:1.95),radius*3.89).add(orbit.target);
    orbit.minDistance=radius*.99;orbit.maxDistance=radius*11;orbit.update();
  };
  nav.append(entry);
  if(!i)entry.click();
}
document.querySelector('input')!.oninput=e=>{
  const filter=(e.target as HTMLInputElement).value.trim().toLowerCase();
  for(const button of nav.querySelectorAll('button'))button.hidden=!button.textContent?.toLowerCase().includes(filter);
};
new ResizeObserver(()=>{
  camera.aspect=canvas.clientWidth/canvas.clientHeight;
  camera.fov=Math.max(29,Math.min(88,32/camera.aspect));camera.updateProjectionMatrix();
  render.setSize(canvas.clientWidth,canvas.clientHeight,false);
}).observe(canvas);
render.setAnimationLoop(ms=>{
  const t=ms/1000,mode=select.value,u=t%1.6/1.6;
  const jump=mode==='Jump'&&u<.7?u/.7:0;
  turn.position.y=jump*(1-jump)*3.6;
  rig?.pose(t,mode==='Run'?1:mode==='Walk'?.55:0,mode==='Attack'&&u<.65?u/.65:-1,jump?1-jump*2:0,mode==='Jump'?Math.max(0,1-Math.abs(u-.73)*12):0,mode==='Death'?Math.min(1,u*2):0,mode==='Hit'&&u<.16?.1:0);
  if(rig?.parts.tail)rig.parts.head.rotation.x+=.36;
  const heart=turn.children[0]?.getObjectByName('heart');
  if(heart){heart.position.y=1.72+.125*Math.sin(t*1.95);heart.rotation.y=t*.61;}
  orbit.update();render.render(scene,camera);
});
