import { recording } from '../audio/recordings';
import type { AudioSettings } from '../audio/audioEngine';

export function playIntro(settings: AudioSettings) {
  const cover=document.createElement('section');
  cover.id='studio-intro';
  cover.innerHTML=`
    <div class="studio-mark">
      <div class="studio-bubble">someone cooked here</div>
      <div class="studio-portrait"><img src="/portrait.png" alt="Walter White in a black hat and glasses"><span class="studio-flash">✦</span></div>
      <div class="studio-name">SIGMA<span>STORY</span></div>
    </div>
    <button type="button" class="sound-start" hidden>Play with sound</button>
    <button type="button" class="intro-skip">Skip · Esc</button>`;
  document.body.append(cover);
  const clip=recording('cooked');
  clip.volume=settings.muted?0:settings.master*settings.sfx;
  const sound=cover.querySelector<HTMLButtonElement>('.sound-start')!;
  const key=(e:KeyboardEvent)=>{
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish();}
  };
  function finish(){
    if(cover.classList.contains('leaving'))return;
    window.removeEventListener('keydown',key,true);
    cover.classList.add('leaving');
    clearTimeout(timeout);clip.pause();
    setTimeout(()=>cover.remove(),1100);
  }
  window.addEventListener('keydown',key,true);
  cover.querySelector('.intro-skip')!.addEventListener('click',finish);
  let timeout=window.setTimeout(finish,5400);
  function animate(){
    clearTimeout(timeout);
    sound.hidden=true;
    cover.classList.add('speaking');
    timeout=window.setTimeout(finish,3950);
  }
  function begin(){
    if(!clip.volume){animate();return;}
    void clip.play().then(animate).catch(()=>{
      sound.hidden=false;
      clearTimeout(timeout);
      timeout=window.setTimeout(animate,2600);
    });
  }
  sound.onclick=begin;
  begin();
}
