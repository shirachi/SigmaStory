const DAY_SECONDS = 24 * 60;
export const START_TIME = 9 * 60;

const GREEN_REGIONS = new Set([
  'training-meadow','havenbrook-town','east-wilds','whispering-woods','reed-ferry','kingfisher-grove','cloudstep-tea',
]);

export interface WorldTime {
  minute: number;
  daylight: number;
  night: boolean;
  dusk: number;
  raining: boolean;
  outsideRain: boolean;
}

function smooth(from:number, to:number, value:number): number {
  const t = Math.min(1,Math.max(0,(value-from)/(to-from)));
  return t*t*(3-2*t);
}

// One in-game minute per active real second. Rain stays on its regional schedule when you cross a boundary.
export function worldTime(seconds:number, zone:string, indoors:boolean): WorldTime {
  const day = Math.floor(seconds / DAY_SECONDS);
  const minute = seconds % DAY_SECONDS;
  const daylight = smooth(330,390,minute) * (1-smooth(1290,1350,minute));
  const dusk = Math.max(0,1-Math.abs(minute-360)/65,1-Math.abs(minute-1320)/65);
  const rainStart = 550 + (day*193)%560;
  const outsideRain=GREEN_REGIONS.has(zone) && minute>=rainStart && minute<rainStart+60;
  return {
    outsideRain,
    minute:Math.floor(minute),
    daylight,
    night: minute < 360 || minute >= 1320,
    dusk,
    raining: !indoors && outsideRain,
  };
}

export function clockLabel(minute:number): string {
  return String(Math.floor(minute/60)).padStart(2,'0') + ':' + String(minute%60).padStart(2,'0');
}

