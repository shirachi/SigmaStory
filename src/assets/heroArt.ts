import { CharacterAppearance, PlayerClass } from '../sim/types';
import { FRAME_HEIGHT, FRAME_WIDTH, HeroPose, SOLE } from './heroAnimation';

type Point = [number, number];
type Color = string;
const ink = '#192032', deep = '#303047', gold = '#c28c49', glint = '#ffe2a2';
const packedColors = new Map<string, number>();

function rgba(hex: Color): number {
  let packed = packedColors.get(hex);
  if (packed !== undefined) return packed;
  const n = parseInt(hex.slice(1), 16);
  packed = ((0xff << 24) | ((n & 255) << 16) | (n & 65280) | (n >>> 16)) >>> 0;
  packedColors.set(hex, packed);
  return packed;
}

function mix(a: Color, b: Color, t: number): Color {
  const left = parseInt(a.slice(1), 16), right = parseInt(b.slice(1), 16);
  const channels = [16, 8, 0].map(shift =>
    Math.round(((left >> shift) & 255) * (1 - t) + ((right >> shift) & 255) * t).toString(16).padStart(2, '0'));
  return '#' + channels.join('');
}

// Integer spans give both diagonals and small skin details a crisp edge at game resolution.
export class PixelFrame {
  private readonly data: Uint32Array;
  x = 0;
  y = 0;
  constructor(image: ImageData) {
    this.data = new Uint32Array(image.data.buffer);
    this.width = image.width;
  }
  private readonly width: number;

  box(x: number, y: number, w: number, h: number, color: Color): void {
    const left = Math.max(0, Math.round(x)), right = Math.min(FRAME_WIDTH, Math.round(x + w));
    const top = Math.max(0, Math.round(y)), bottom = Math.min(FRAME_HEIGHT, Math.round(y + h));
    if (right <= left) return;
    const pixel = rgba(color);
    for (let row = top; row < bottom; row++) {
      const start = (row + this.y) * this.width + this.x;
      this.data.fill(pixel, start + left, start + right);
    }
  }

  line(a: Point, b: Point, width: number, color: Color): void {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let i = 0; i <= steps; i++) {
      this.box(a[0] + dx * i / steps - (width - 1) / 2, a[1] + dy * i / steps - (width - 1) / 2, width, width, color);
    }
  }

  poly(points: Point[], color: Color): void {
    let top = FRAME_HEIGHT, bottom = 0;
    for (const [,y] of points) { top = Math.min(y, top); bottom = Math.max(y, bottom); }
    const cuts: number[] = [];
    for (let y = Math.max(0, Math.ceil(top - .5)); y < Math.min(FRAME_HEIGHT, bottom - .5); y++) {
      cuts.length = 0;
      const sample = y + .5;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[j], b = points[i];
        if ((a[1] <= sample) === (b[1] <= sample)) continue;
        cuts.push(a[0] + (sample - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
      cuts.sort((a,b) => a - b);
      for (let i = 0; i < cuts.length; i += 2) {
        const left = Math.ceil(cuts[i] - .5);
        this.box(left, y, Math.ceil(cuts[i + 1] - .5) - left, 1, color);
      }
    }
  }
}

const colors = {
  Warrior: {cloth: '#903d4a', light: '#d36b67', dark: '#542b43', body: '#667f99', shine: '#a4c4d0', shadow: '#3d4b67'},
  Mage:    {cloth: '#56458c', light: '#9584cf', dark: '#332e59', body: '#446e91', shine: '#82b3bf', shadow: '#344660'},
  Archer:  {cloth: '#396957', light: '#8eb378', dark: '#284644', body: '#8d6347', shine: '#c49b67', shadow: '#55454a'},
};

export function makeHeroArtist(cls: PlayerClass, app: CharacterAppearance, rags: boolean) {
  const c = colors[cls];
  const skin = app.skinColor, skinShadow = mix(skin, '#793d3d', .38), skinLight = mix(skin, '#ffebc8', .35);
  const hair = app.hairColor, hairDark = mix(hair, ink, .56), hairLight = mix(hair, '#e4c496', .34);
  const cloth = rags ? mix(c.cloth, '#a08365', .32) : c.cloth;
  const body = rags ? '#998269' : c.body, bodyLight = rags ? '#c6af86' : c.shine;
  const bodyDark = rags ? '#68584f' : c.shadow;
  const build = app.build === 'broad' ? 2 : app.build === 'slim' ? -1 : 0;

  function head(g: PixelFrame, x: number, y: number, row: number, blink: boolean, clothSway: number): void {
    const back = row >= 3, side = row === 2;
    const at = (dx: number, dy: number): Point => [x + dx, y + dy];
    const poly = (points: Point[], color: Color) => g.poly(points.map(([dx,dy]) => at(dx,dy)), color);
    poly([[-8,-3],[-7,-7],[-3,-10],[3,-10],[7,-8],[9,-4],[9,3],[7,8],[4,10],[-2,10],[-6,7],[-8,3]], ink);
    poly([[-7,-4],[-4,-8],[3,-9],[7,-6],[8,-2],[7,4],[4,7],[-3,7],[-7,4]], hair);
    const tail = app.hairStyle === 'ponytail';
    if (tail || app.hairStyle === 'long') {
      const sx = back ? -4 : -7, wind = Math.round(clothSway * .3);
      poly([[sx,-5],[sx-4,-4],[sx-5,0],[sx-4,7],[sx-6+wind,13],[sx+wind,11],[sx+2,4]], hairDark);
      g.line(at(sx-2,-2), at(sx-3,5), 2, hairLight);
      if (tail) g.box(x+sx-2,y-5,4,2,gold);
    }
    if (!back) {
      const turn = side ? 3 : row === 1 ? 2 : 0;
      poly([[-6+turn,-2],[3,-4],[7,-3],[8,0],[side ? 10 : 8,2],[8,4],[6,7],[3,9],[-1,8],[-4,5]], skinShadow);
      poly([[-4+turn,-2],[4,-4],[7,-2],[7,1],[side ? 9 : 7,2],[6,5],[4,7],[0,7],[-3,4]], skin);
      g.box(x+4,y+2,2,2,skinLight);
      const eyes = side ? [5] : row === 1 ? [-1,6] : [-3,4];
      for (const ex of eyes) {
        g.box(x+ex-1,y-1,3,1,hairDark);
        g.box(x+ex,y+1,2,blink ? 1 : 3,ink);
        if (!blink) g.box(x+ex+1,y+1,1,1,'#fff0d6');
      }
      g.box(x+2+turn,y+6,2,1,skinShadow);
      g.box(x-6+turn,y+1,2,3,skin);
      if (cls === 'Mage') g.box(x-6+turn,y+4,1,2,glint);
    } else {
      poly([[-7,0],[6,-3],[8,1],[7,6],[4,8],[-3,8],[-6,5]], hairDark);
      if (row === 3) g.box(x+6,y+2,2,3,skinShadow);
      g.line(at(-5,1),at(-2,4),1,hairLight);
    }
    if (app.hairStyle === 'spiky') {
      poly([[-9,0],[-9,-7],[-6,-6],[-6,-10],[-3,-9],[-1,-13],[1,-10],[6,-12],[5,-9],[9,-9],[7,-5],[3,-3],[1,0],[0,-3],[-5,0],[-6,3]], hairDark);
      poly([[-7,-5],[-5,-8],[-3,-7],[0,-10],[1,-8],[5,-9],[4,-7],[7,-7],[3,-5],[-2,-3],[-5,-3]], hair);
    } else if (app.hairStyle === 'mohawk') {
      poly([[-6,-4],[-5,-9],[-2,-10],[0,-15],[2,-12],[5,-14],[6,-10],[5,-6],[1,-4],[-2,-2]], hairDark);
      poly([[-4,-6],[-1,-10],[1,-12],[2,-10],[4,-11],[3,-7],[-1,-5]], hair);
      g.box(x-6,y-3,2,2,skinShadow);
    } else {
      poly([[-8,1],[-8,-5],[-5,-9],[-1,-10],[4,-9],[8,-7],[8,-5],[5,-4],[2,-1],[1,-3],[-4,-1],[-6,4]], hairDark);
      poly([[-7,-3],[-5,-7],[-1,-9],[4,-8],[7,-6],[2,-5],[-2,-2],[-2,-4]], hair);
      if (app.hairStyle === 'long') g.line(at(6,-4),at(7,8),2,hairDark);
    }
    g.line(at(-5,-6),at(0,-8),1,hairLight);
    g.box(x+1,y-8,2,1,hairLight);
  }

  return (g: PixelFrame, row: number, pose: HeroPose): void => {
    const side = [0.5,.83,1,.83,.5][row];
    const depth = [1,.63,0,-.63,-1][row];
    const back = row >= 3;
    const center = FRAME_WIDTH / 2;
    const hip: Point = [center + pose.lean * .3, 51 + pose.dip];
    const chest: Point = [center + pose.lean, 39 + pose.dip];
    const w = (row === 2 ? 5 : 7) + build;
    const at = (dx: number, dy: number): Point => [chest[0]+dx,chest[1]+dy];
    const poly = (points: Point[], color: Color) => g.poly(points.map(([dx,dy]) => at(dx,dy)), color);
    const hand = (offset: Point): Point => at(offset[0] * side + (offset[0] > 0 ? 2 : -2), offset[1] + offset[0] * depth * .22);
    const grip = hand(pose.hand), free = hand(pose.free);
    const farShoulder = at(-w+1,1), nearShoulder = at(w-1,1);
    const angle = pose.angle * Math.PI / 180;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const aim: Point = [dx * side, dy + dx * depth * .65];
    const warp = (length: number, across: number): Point =>
      [grip[0]+length*aim[0]-across*dy, grip[1]+length*aim[1]+across*dx];
    const armed = pose.skill >= 0;

    function leg(near: boolean): void {
      const foot = near ? pose.nearFoot : pose.farFoot;
      const spread = near ? 3 : -3;
      const root: Point = [hip[0]+spread,hip[1]];
      const toe: Point = [center+spread+foot[0]*side, SOLE-2+foot[1]+foot[0]*depth*.3];
      const knee: Point = [(root[0]+toe[0])/2 + Math.max(1, (15 - (toe[1]-root[1])) * .63), (root[1]+toe[1])/2-1];
      g.line(root,knee,6,ink); g.line(knee,toe,5,ink);
      g.line(root,knee,4,near ? bodyDark : deep);
      g.line(knee,toe,3,near ? '#85654e' : '#534652');
      g.box(knee[0]-1,knee[1]+1,3,2,near ? bodyLight : bodyDark);
      g.box(toe[0]-2,toe[1]-2,6,4,ink);
      g.box(toe[0]-1,toe[1]-2,4,2,near ? '#ae855b' : '#79604e');
    }
    function arm(shoulder: Point, palm: Point, front: boolean): void {
      const elbow: Point = [(shoulder[0]+palm[0])/2 + (front ? -1 : -3), (shoulder[1]+palm[1])/2 + (armed ? 2 : 4)];
      g.line(shoulder,elbow,6,ink); g.line(elbow,palm,5,ink);
      g.line(shoulder,elbow,4,front ? cloth : c.dark);
      g.line(elbow,palm,3,front ? bodyLight : bodyDark);
      g.box(palm[0]-1,palm[1]-1,3,3,skinShadow);
      g.box(palm[0],palm[1]-1,2,2,front ? skinLight : skin);
    }
    function weapon(): void {
      if (cls === 'Warrior') {
        const blade = (coords: Point[], col: Color) => g.poly(coords.map(([l,n]) => warp(l,n)),col);
        const fire = pose.skill === 1 && pose.phase >= 1 && pose.phase <= 3;
        blade([[2,-2],[5,-3],[17,-2],[22,0],[17,3],[5,3],[2,2]],ink);
        blade([[4,-1],[6,-2],[17,-1],[20,0],[15,2],[5,2]],fire ? '#e8794f' : '#84aabf');
        g.line(warp(5,-1),warp(17,-1),1,fire ? '#fff1ac' : '#dcf4ed');
        g.line(warp(-4,0),warp(2,0),3,deep); g.line(warp(-4,0),warp(-3,0),3,gold);
        g.line(warp(2,-4),warp(2,4),2,gold); g.line(warp(2,-3),warp(2,-1),1,glint);
      } else if (cls === 'Mage') {
        g.line(warp(-11,0),warp(14,0),3,ink); g.line(warp(-10,-.5),warp(12,-.5),1,'#ba8a59');
        g.line(warp(9,-2),warp(14,-4),2,gold); g.line(warp(9,2),warp(14,4),2,gold);
        g.poly([warp(10,0),warp(14,-3),warp(19,0),warp(14,3)],ink);
        g.poly([warp(12,0),warp(14,-2),warp(17,0),warp(14,2)],pose.skill === 1 ? '#f59a58' : '#72dfde');
        g.box(...warp(15,-1),1,2,'#eaffee');
      } else {
        const bow = (forward: number, cross: number): Point => warp(forward,cross);
        const knots = [[-4,-13],[-3,-9],[0,-7],[2,-3],[2,3],[0,7],[-3,9],[-4,13]] as Point[];
        for (let i=1; i<knots.length; i++) {
          g.line(bow(...knots[i-1]),bow(...knots[i]),3,ink);
        }
        for (let i=1; i<knots.length; i++) {
          g.line(bow(...knots[i-1]),bow(...knots[i]),1,i===4 ? '#e5be7c' : '#c68a54');
        }
        const nock = pose.draw ? free : bow(-4,0);
        g.line(bow(-4,-13),nock,1,'#d6d8b7'); g.line(nock,bow(-4,13),1,'#d6d8b7');
        if (pose.draw) {
          g.line(nock,bow(8,0),1,'#efd799');
          g.poly([bow(9,0),bow(5,-2),bow(5,2)],'#c3dacf');
        }
      }
    }
    function cape(): void {
      const wind = pose.cloth;
      const left = -w - 1, end = cls === 'Mage' ? 17 : rags ? 10 : 15;
      poly([[left,0],[w-2,1],[w-1,end-2],[2+wind/3,end],[wind-3,end-2],[left+wind,end+1],[left+wind+1,7]],ink);
      poly([[left+1,1],[w-3,2],[w-2,end-3],[wind/2,end-2],[left+wind+2,end-1]],c.dark);
      poly([[left+2,1],[w-4,2],[wind/3,end-4],[left+wind+2,end-2]],cloth);
      g.line(at(left+3,3),at(left+wind+3,end-3),1,c.light);
    }

    leg(false);
    if (!back) cape();
    leg(true);
    arm(farShoulder,free,false);
    if (back) weapon();
    poly([[-w,-2],[w-2,-3],[w+1,0],[w-1,8],[w,14],[2,16],[-w,14],[-w+1,6]],ink);
    poly([[-w+1,0],[w-2,-1],[w-1,3],[w-2,8],[w-1,13],[1,14],[-w+1,12]],bodyDark);
    poly([[-w+1,0],[w-2,0],[w-2,5],[1,9],[-w+2,6]],body);
    g.line(at(-w+2,1),at(0,2),2,bodyLight);
    if (cls === 'Mage') {
      poly([[-w+2,5],[0,8],[w-1,5],[w+2,16],[3,18],[0,14],[-3,18],[-w-1,16]],bodyDark);
      g.line(at(0,7),at(-3,15),2,cloth); g.line(at(1,8),at(3,16),1,gold);
    } else if (cls === 'Warrior' && !rags) {
      g.line(at(-w+2,6),at(0,8),1,bodyLight); g.line(at(0,8),at(w-2,6),1,bodyLight);
    }
    g.line(at(-w+1,9),at(w-1,10),2,'#503e3a');
    g.box(chest[0]+1,chest[1]+9,3,2,gold);
    if (back) cape();
    if (cls === 'Archer') {
      const quiverX = -w - 1;
      g.line(at(quiverX,1),at(quiverX+5,10),4,deep);
      for (let i=0;i<3;i++) {
        g.line(at(quiverX+i,1),at(quiverX+i-3,-5-i),1,gold);
        g.line(at(quiverX+i-3,-4-i),at(quiverX+i-4,-6-i),2,'#a9ccba');
      }
      g.line(at(-w+2,0),at(w-1,11),2,'#72513d');
    }
    poly([[-w-2,-2],[-1,-4],[w,-3],[w+1,0],[3,4],[-2,3],[-w,1]], c.dark);
    poly([[-w,-2],[0,-3],[w-1,-2],[4,1],[0,2],[-4,0]],cloth);
    g.box(chest[0]+3,chest[1],2,2,gold);
    if (!back) weapon();
    arm(nearShoulder,grip,true);
    if (cls === 'Warrior') {
      poly([[w-4,-2],[w,-3],[w+3,0],[w+3,3],[w-2,4],[w-4,2]],ink);
      poly([[w-3,-1],[w,-2],[w+2,0],[w+1,2],[w-2,2]],rags ? '#a57359' : c.body);
      g.box(chest[0]+w-2,chest[1]-1,3,1,rags ? '#e0b484' : c.shine);
    }
    head(g, Math.round(chest[0]+(row===1 || row===2 ? 1 : 0)), Math.round(chest[1]-10), row, pose.blink, pose.cloth);
    // The drawing fingers sit on the bowstring; the other hand wraps the riser.
    if (cls === 'Archer' && pose.draw && !back) g.box(free[0],free[1]-1,2,2,skinLight);
  };
}
