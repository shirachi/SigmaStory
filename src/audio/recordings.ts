const sounds = new Map<string,HTMLAudioElement>();
export function recording(name:string) {
  if (!sounds.has(name)) sounds.set(name,new Audio('/audio/'+name+'.mp3'));
  return sounds.get(name)!;
}

export function playRecording(name:string,volume:number){
  const clip=recording(name);
  clip.currentTime=0;
  clip.volume=Math.min(1,Math.max(0,volume));
  void clip.play().catch(()=>undefined);
}
