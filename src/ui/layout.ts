import {quality} from '../render/combatBudget';

const storage='story.display.v1';
const panels=['hud-left-stack','hud-top-right-wrap','minimap-wrap','hud-combat-stack','pickup-feed'];
type Offset={x:number; y:number};
const saved={scale:100,particles:100,effects:100,adaptive:true,group:true,profile:'Custom',pixel:2,shadows:true,offsets:{} as Record<string,Offset>};
try{Object.assign(saved,JSON.parse(localStorage.getItem(storage)??'{}'));}catch{}
function save(){try{localStorage.setItem(storage,JSON.stringify(saved));}catch{}}
function arrange(){
  document.documentElement.style.setProperty('--story-scale',String(saved.scale/100));
  for(const name of panels){
    const panel=document.querySelector<HTMLElement>('.'+name);
    if(!panel)continue;
    panel.style.translate='';
    const offset=saved.offsets[name];
    if(!offset)continue;
    const rect=panel.getBoundingClientRect();
    const zoom=parseFloat(getComputedStyle(panel).zoom)||1;
    const dx=Math.max(-rect.left,Math.min(innerWidth-rect.right,offset.x*innerWidth));
    const dy=Math.max(-rect.top,Math.min(innerHeight-rect.bottom,offset.y*innerHeight));
    panel.style.translate=dx/zoom+'px '+dy/zoom+'px';
  }
}
function customize(root:HTMLElement){
  const controls=document.createElement('div');
  controls.className='layout-controls pixel-panel hud-interactive';
  controls.innerHTML='<strong>Drag outlined panels</strong> <button class="pixel-btn">Reset</button> <button class="pixel-btn primary">Done</button>';
  root.append(controls);
  const cleanup=new AbortController(),options={signal:cleanup.signal};
  root.classList.add('editing-layout');
  for(const name of panels){
    const panel=root.querySelector<HTMLElement>('.'+name)!;
    panel.addEventListener('pointerdown',e=>{
      e.preventDefault();e.stopPropagation();
      const x=e.clientX,y=e.clientY,offset=saved.offsets[name]??{x:0,y:0};
      panel.setPointerCapture(e.pointerId);
      panel.onpointermove=move=>{
        saved.offsets[name]={x:offset.x+(move.clientX-x)/innerWidth,y:offset.y+(move.clientY-y)/innerHeight};
        arrange();
      };
      panel.onlostpointercapture=()=>{panel.onpointermove=null;};
    },{...options,capture:true});
    panel.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();},{...options,capture:true});
  }
  controls.querySelector('button')!.onclick=()=>{saved.offsets={};arrange();};
  function finish(){
    save();cleanup.abort();controls.remove();root.classList.remove('editing-layout');
  }
  controls.querySelectorAll('button')[1].onclick=finish;
  window.addEventListener('keydown',e=>{
    e.stopImmediatePropagation();
    if(e.key==='Escape')finish();
  },{...options,capture:true});
}
export function preferences(root:HTMLElement,dirty:()=>void,graphics:(pixel:number,shadows:boolean)=>void,close:()=>void){
  const pane=root.querySelector<HTMLElement>('[data-role="settings-pane-video"]')!;
  const wrap=document.createElement('section');
  wrap.className='quality-tools';
  const profiles:Record<string,number[]>={Performance:[3,0,45,65],Balanced:[2,1,75,85],High:[2,1,100,100],Ultra:[1,1,100,100]};
  wrap.innerHTML=`<label>Graphics preset<select class="pixel-input"><option>Custom</option>${Object.keys(profiles).map(t=>'<option>'+t+'</option>').join('')}</select></label>
  <button type="button" class="pixel-btn">Move HUD</button>
  ${(['scale','particles','effects'] as const).map((key,i)=>'<label>'+['UI size','Particle density','Skill opacity'][i]+'<input type="range" min="'+[75,15,30][i]+'" max="'+[150,100,100][i]+'" step="5" value="'+saved[key]+'"><output>'+saved[key]+'%</output></label>').join('')}
  <label><input type="checkbox"> Adaptive particles</label><label><input type="checkbox"> Group hits</label>`;
  pane.prepend(wrap);
  const [scale,particles,effects,adaptive,group]=wrap.querySelectorAll('input');
  adaptive.checked=saved.adaptive;group.checked=saved.group;
  const preset=wrap.querySelector('select')!;
  preset.value=saved.profile;
  const pixel=pane.querySelector<HTMLSelectElement>('[data-setting="pixelScale"]')!;
  function sync(){
    quality.density=saved.particles/100;quality.effects=saved.effects/100;
    quality.group=saved.group;quality.adaptive=saved.adaptive;
    arrange();
  }
  pixel.value=String(saved.pixel);
  graphics(saved.pixel,saved.shadows);
  sync();window.addEventListener('resize',arrange);
  const labels=()=>wrap.querySelectorAll('output').forEach((el,i)=>el.value=[scale,particles,effects][i].value+'%');
  wrap.oninput=e=>{
    if(e.target===particles||e.target===effects)preset.value='Custom';
    labels();dirty();
  };
  preset.onchange=()=>{
    const profile=profiles[preset.value];if(!profile)return;
    const [resolution,shadow,density,opacity]=profile;
    pixel.value=String(resolution);particles.value=String(density);effects.value=String(opacity);
    graphics(resolution,!!shadow);labels();dirty();
  };
  pixel.addEventListener('change',()=>preset.value='Custom');
  pane.querySelector('[data-setting-toggle="shadows"]')?.addEventListener('click',()=>preset.value='Custom');
  wrap.querySelector('button')!.onclick=()=>{close();customize(root);};
  return (resolution:number,shadows:boolean)=>{
    Object.assign(saved,{scale:+scale.value,particles:+particles.value,effects:+effects.value,adaptive:adaptive.checked,group:group.checked,profile:preset.value,pixel:resolution,shadows});
    save();sync();
  };
}
