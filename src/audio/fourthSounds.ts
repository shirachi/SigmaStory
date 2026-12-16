type Layer = [voice: 'edge'|'air'|'bass'|'chime'|'growl'|'pluck', from:number, to:number, duration:number, gain:number, delay?:number];
const steel = (f:number,d=0):Layer => ['edge',f,f*.88,.37,.15,d];
const wind = (a:number,b:number,t:number,g:number,d=0):Layer => ['air',a,b,t,g,d];
const boom = (power:number,d=0):Layer => ['bass',174,43,.37,power,d];
const gem = (f:number,d=0,g=.15):Layer => ['chime',f,f*1.003,.54,g,d];
const release:Layer=['pluck',740,159,.105,.21];
const chimes=(notes:number[],spacing:number)=>notes.map((n,i)=>gem(n,i*spacing,.126));
const cues:Record<string,Layer[]>={
  w4_flare:[wind(3600,440,.13,.56),['pluck',465,95,.105,.23],['edge',1380,845,.14,.09]],
  w4_eclipse:[wind(480,3200,.21,.42),wind(3800,160,.48,.7,.075),steel(728),steel(1090,.03),boom(.48,.13)],
  w4_regalia:[wind(290,2600,.58,.29),...chimes([330,494,659,988,1318],.071),steel(662,.33)],
  w4_launch:[wind(4300,460,.34,.63),steel(1420),steel(1140,.065),['pluck',440,146,.24,.24]],
  w4_stab:[steel(480),wind(1950,320,.11,.43),boom(.2)],
  w4_rift:[['growl',58,193,.56,.27],wind(115,2900,.53,.43),['edge',230,925,.5,.135],steel(1370,.22)],
  w4_split:[boom(.62),wind(4900,220,.63,.78),steel(442),steel(669,.04),steel(888,.08),['growl',113,37,.86,.19,.055]],
  a4_stream:[release,wind(4200,1100,.094,.33),['chime',1190,640,.08,.064]],
  a4_hunt:[release,wind(560,4450,.27,.52),['pluck',522,170,.24,.2,.055],['growl',177,295,.24,.14]],
  a4_burst:[boom(.27),wind(2400,92,.25,.53),['growl',240,83,.24,.1]],
  a4_gale:[wind(220,2050,.52,.38),...chimes([440,660,880,990],.047)],
  a4_rain:[wind(3200,700,.18,.36),['pluck',790,324,.1,.15],['pluck',615,198,.1,.12,.04]],
  a4_spire:[release,wind(350,3800,.29,.36),['edge',397,1298,.32,.13]],
  a4_mark:[boom(.28),steel(990),...chimes([740,988,1480],.045)],
  a4_storm:[wind(3900,280,.35,.61),boom(.45),steel(741),['pluck',517,95,.16,.23,.045]],
  m4_prism:[['chime',278,1112,.23,.2],wind(730,4200,.29,.26),gem(1112,.064)],
  m4_hum:[['growl',139,139,.32,.088],['chime',556,561,.25,.09],wind(2410,1700,.26,.125)],
  m4_shelf:[0,.23,.46].flatMap((d,i):Layer[]=>[wind(260,2850,.34,.44,d),wind(1850,190,.25,.33,d+.12),gem([1175,1479,1760][i],d+.05),steel(2230,d+.13)]),
  m4_wyrm:[['growl',148,48,1.2,.37],['growl',104,53,1,.23,.09],wind(390,2150,.7,.38),...chimes([587,880,1175],.095)],
  m4_fire:[wind(380,2100,.36,.5),['growl',167,75,.32,.21]],
  m4_frost:[wind(2800,640,.34,.38),gem(932),gem(1397,.035)],
  m4_breath:[boom(.21),wind(1100,240,.29,.4)],
  m4_nova:[...chimes([392,587,785,1175,1568],.034),wind(140,3600,.37,.45),['growl',77,154,.29,.19]],
  m4_impact0:[boom(.33),wind(1850,160,.19,.45)],
  m4_impact1:[gem(1175,0,.11),wind(4400,1150,.126,.39),['bass',206,69,.17,.21]],
  m4_impact2:[wind(4150,310,.086,.52),['pluck',1110,126,.12,.15],boom(.25)],
  m4_impact3:[gem(785,0,.112),wind(1750,820,.14,.35),['bass',108,52,.21,.25]]
};
export const SOUND_RATE=32000;
export function synthesizeCue(id:string) {
  const layers=cues[id];
  const pcm=new Float32Array(Math.ceil(SOUND_RATE*Math.max(...layers.map(l=>l[3]+(l[5]??0)))));
  let seed=34729;
  for(const [voice,from,to,duration,gain,delay=0] of layers) {
    const frames=Math.floor(duration*SOUND_RATE),start=Math.floor(delay*SOUND_RATE);
    let phase=0,low=0,band=0;
    for(let i=0;i<frames;i++){
      const t=i/frames,seconds=i/SOUND_RATE;
      const f=from*(to/from)**(voice==='bass'?Math.sqrt(t):t);
      phase+=2*Math.PI*f/SOUND_RATE;
      const attack=Math.min(1,seconds/(voice==='air'?.019:voice==='growl'?.035:.002));
      let v:number;
      if(voice==='air'){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const k=2*Math.sin(Math.PI*f/SOUND_RATE);
        low+=k*band;
        band+=k*(seed/2147483648-1-low-.74*band);
        v=band*1.55;
      } else if(voice==='growl'){
        v=Math.sin(phase+2.2*Math.sin(phase*.535)+.69*Math.sin(phase*3.03))*(.72+.28*Math.sin(phase*.27));
      } else if(voice==='chime'){
        v=Math.sin(phase+1.6*Math.sin(phase*2.01)*Math.exp(-10*t));
      } else if(voice==='edge'){
        v=.55*Math.sin(phase)+.33*Math.sin(phase*1.498)+.24*Math.sin(phase*2.71)+.14*Math.sin(phase*4.12);
      } else if(voice==='pluck'){
        v=Math.sin(phase)+.48*Math.sin(phase*2.03)+.2*Math.sin(phase*3.1);
      } else v=Math.sin(phase)+.26*Math.sin(phase*2);
      pcm[start+i]+=gain*v*attack*(1-t)**(voice==='air'||voice==='growl'?1.38:2.6);
    }
  }
  for(let i=0;i<pcm.length;i++)pcm[i]=.82*Math.tanh(pcm[i]*1.28);
  return pcm;
}
export class FourthSounds {
  private readonly samples=new Map<string,AudioBuffer>();
  private readonly recent=new Map<string,number>();
  private variant=0;
  activeUntil=0;
  prepare(ctx:AudioContext){
    if(typeof requestIdleCallback!=='function')return;
    const queue=Object.keys(cues);
    const next=(idle:IdleDeadline)=>{
      if(idle.timeRemaining()>5)this.sample(ctx,queue.pop()!);
      if(queue.length)requestIdleCallback(next);
    };
    requestIdleCallback(next);
  }
  private sample(ctx:AudioContext,id:string){
    let buffer=this.samples.get(id);
    if(!buffer){
      const pcm=synthesizeCue(id);
      buffer=ctx.createBuffer(1,pcm.length,SOUND_RATE);
      buffer.copyToChannel(pcm,0);
      this.samples.set(id,buffer);
    }
    return buffer;
  }
  play(ctx:AudioContext,id:string,volume:number){
    if(!Object.hasOwn(cues,id))return false;
    const now=ctx.currentTime;
    const gap=id==='m4_hum'?.146:id.endsWith('burst')||id.endsWith('stab')?.062:.029;
    if(!volume || now-(this.recent.get(id)??-1)<gap)return true;
    this.recent.set(id,now);
    this.activeUntil=now+.5;
    const buffer=this.sample(ctx,id);
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    gain.gain.value=volume;
    source.buffer=buffer;
    if(id!=='m4_hum')source.playbackRate.value=[1,.965,1.035,1.01][this.variant++%4];
    source.connect(gain).connect(ctx.destination);
    source.start();
    return true;
  }
}
