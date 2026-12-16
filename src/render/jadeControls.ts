import type {WebGLRenderer} from 'three';
import {models,modern,switchArt} from './jade';

let output:HTMLElement|undefined;
let begin=0,frames=0,calls=0,max=0,previous=0;
let active=()=>false;
let bar:HTMLElement|undefined;
export function previewControls(playing:()=>boolean){
  active=playing;
  bar=document.createElement('div');
  bar.hidden=true;
  bar.style.cssText='position:fixed;left:12px;top:37%;z-index:11;font:bold 12px monospace;pointer-events:auto;color:#ffebb8';
  bar.innerHTML='<div style="background:#14212bec;border:1px solid #ecc272;padding:4px;box-shadow:0 2px #2a1516;display:grid;gap:3px;border-radius:5px"><button type="button"></button><a href="?gallery" target="_blank" rel="noopener">Model gallery ↗</a><button type="button">F7 · Benchmark</button><output hidden></output></div>';
  for(const element of bar.querySelectorAll<HTMLElement>('a,button'))element.style.cssText='font:inherit;background:#164e51;border:1px solid #53877c;color:#fff1ce;padding:5px 7px;cursor:pointer;text-align:left;text-decoration:none;border-radius:2px';
  const [toggle,perf]=bar.querySelectorAll('button');
  const label=()=>{toggle.textContent=modern?'F8 · Jade Road':'F8 · Classic';};
  label();
  if(!models.size)toggle.disabled=true;
  toggle.onclick=()=>{switchArt();label();begin=0;toggle.blur();};
  output=bar.querySelector('output')!;
  output.style.cssText='white-space:pre;font-size:11px;line-height:1.65;padding:4px';
  perf.onclick=()=>{output!.hidden=!output!.hidden;begin=0;perf.blur();};
  for(const type of ['pointerdown','mousedown','click'])bar.addEventListener(type,e=>e.stopPropagation());
  window.addEventListener('keydown',e=>{
    if(!playing()||e.repeat)return;
    if(e.code==='F8'||e.code==='F7'){
      e.preventDefault();e.stopImmediatePropagation();
      (e.code==='F8'?toggle:perf).click();
    }
  },true);
  document.body.append(bar);
}
export function measure(renderer:WebGLRenderer){
  if(!bar||!output)return;
  const hide=output.hidden||!active()||!!document.querySelector('[data-modal]:not(.hidden):not([hidden])');
  if(bar.hidden!==hide)bar.hidden=hide;
  if(output.hidden||hide){begin=0;return;}
  const now=performance.now();
  if(!begin){begin=previous=now;calls=frames=max=0;output.textContent='Sampling…';return;}
  frames++;calls+=renderer.info.render.calls;
  max=Math.max(max,now-previous);previous=now;
  if(now-begin>=1250){
    output.textContent=Math.round(frames*1000/(now-begin))+' FPS\n'+Math.round(calls/frames)+' draws\n'+max.toFixed(1)+' ms peak';
    begin=now;calls=frames=max=0;
  }
}
