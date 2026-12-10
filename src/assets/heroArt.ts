import { CharacterAppearance, EquipSlot, PlayerClass } from '../sim/types';
import { FRAME_HEIGHT, FRAME_WIDTH, HeroPose, SOLE } from './heroAnimation';
import { gearPalette, ItemLook } from './itemLook';

type Point = [number, number];
type Color = string;
const ink = '#192032', deep = '#303047', gold = '#c28c49', glint = '#ffe2a2', rust = '#8a4f30';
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
  constructor(image: { data: Uint8ClampedArray; width: number }) {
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

/** The visual recipe of each equipped item; a missing slot draws the class default (hair, rags, class weapon). */
export type GearLooks = Partial<Record<EquipSlot, ItemLook | null>>;

const HARD_ARMOR = new Set<string>(['plate', 'mail', 'cuirass', 'shell', 'brigandine', 'suit']);
const DRAPE_ARMOR = new Set<string>(['cloak', 'cape', 'mantle']);
const TALL_BOOTS = new Set<string>(['boots', 'striders', 'treads', 'sabatons', 'greaves', 'waders', 'spurs', 'snowshoes']);
const METAL_BOOTS = new Set<string>(['sabatons', 'greaves']);
const COVERING_HELMS = new Set<string>(['cap', 'hat', 'wizardhat', 'hood', 'coif', 'helm', 'visor', 'divingbell']);
const HOODS = new Set<string>(['hood', 'coif', 'divingbell']);
/** Forward and backward weapon extent along the aim line, in pixels from the grip. */
const WEAPON_REACH: Record<string, readonly [number, number]> = {
  dagger: [14, 3], shortsword: [17, 4], sword: [22, 4], broadsword: [22, 4], greatsword: [24, 6], claymore: [24, 6],
  blade: [22, 4], cleaver: [18, 4], pendulum: [22, 4], axe: [26, 6], hammer: [21, 6], club: [20, 5], anchor: [21, 7],
  pike: [23, 17], spear: [23, 17], lance: [22, 6], wand: [13, 2], rod: [17, 6], staff: [20, 11], scepter: [20, 6],
  crozier: [19, 11], siphon: [21, 6], axis: [23, 11], catalyst: [14, 2], crossbow: [15, 4],
};

/** Pixels a helmet rises above the head's usual top, so the portrait crop can make room for it. */
export function helmetRise(look: ItemLook | null | undefined): number {
  if (!look) return 0;
  return ({ wizardhat: 6, halo: 3, crown: 2, hat: 1, helm: look.tier >= 1 ? 3 : 0, circlet: look.tier >= 4 ? 1 : 0 } as Record<string, number>)[look.archetype] ?? 0;
}

export function makeHeroArtist(cls: PlayerClass, app: CharacterAppearance, gear: GearLooks = {}) {
  const c = colors[cls];
  const skin = app.skinColor, skinShadow = mix(skin, '#793d3d', .38), skinLight = mix(skin, '#ffebc8', .35);
  const hair = app.hairColor, hairDark = mix(hair, ink, .56), hairLight = mix(hair, '#e4c496', .34);
  const build = app.build === 'broad' ? 2 : app.build === 'slim' ? -1 : 0;

  // Armor: rags (or nothing) keep the burlap starter look; real armor recolours torso, sleeves and cape.
  const armor = gear.armor ?? null;
  const rags = !armor || armor.archetype === 'rags';
  const ap = armor ? gearPalette(armor) : null;
  const hard = !!armor && HARD_ARMOR.has(armor.archetype);
  const drape = !!armor && DRAPE_ARMOR.has(armor.archetype);
  const armorTier = armor?.tier ?? 0;
  let cloth: Color, clothLight: Color, clothDark: Color, body: Color, bodyLight: Color, bodyDark: Color;
  if (rags) {
    cloth = ap ? mix(ap.cloth[1], '#a08365', .25) : mix(c.cloth, '#a08365', .32);
    clothLight = mix(cloth, '#fff4d8', .3); clothDark = mix(c.dark, '#68584f', .45);
    body = ap ? mix('#998269', ap.cloth[1], .22) : '#998269';
    bodyLight = mix(body, '#fff4d8', .3); bodyDark = mix(body, '#2a2236', .35);
  } else if (hard) {
    [clothDark, cloth, clothLight] = ap!.cloth;
    [bodyDark, body, bodyLight] = ap!.metal;
  } else if (drape) {
    [clothDark, cloth, clothLight] = ap!.cloth;
    body = mix(c.body, ap!.cloth[1], .35); bodyLight = mix(body, '#fff4d8', .3); bodyDark = mix(body, '#2a2236', .4);
  } else {
    [bodyDark, body, bodyLight] = ap!.cloth;
    cloth = mix(ap!.cloth[1], ap!.trim[1], .45); clothLight = mix(cloth, '#fff4d8', .3); clothDark = mix(cloth, '#2a2236', .4);
  }
  const armorTrim = ap ? (armorTier >= 4 ? gold : ap.trim[1]) : gold;
  const skirt = (cls === 'Mage' && rags) || armor?.archetype === 'robe' || armor?.archetype === 'mantle';
  const tails = armor?.archetype === 'coat';
  const capeEnd = drape ? 19 : skirt && cls === 'Mage' ? 17 : rags ? 10 : armor?.archetype === 'robe' ? 16 : hard ? 13 : 15;
  const pauldron = cls === 'Warrior' || armor?.archetype === 'plate' || armor?.archetype === 'shell' || armor?.archetype === 'cuirass';

  // Boots: height, bulk and colour from knee to toe.
  const boots = gear.boots ?? null;
  const bp = boots ? gearPalette(boots) : null;
  const bootRamp = bp ? (METAL_BOOTS.has(boots!.archetype) ? bp.metal : bp.cloth) : null;
  const tall = !!boots && TALL_BOOTS.has(boots.archetype);
  const wraps = !boots || boots.archetype === 'wraps';
  const bulky = !!boots && (boots.archetype === 'treads' || boots.archetype === 'sabatons' || boots.archetype === 'snowshoes');

  const helmet = gear.helmet ?? null;
  const hp = helmet ? gearPalette(helmet) : null;
  const covered = !!helmet && COVERING_HELMS.has(helmet.archetype);
  const hooded = !!helmet && HOODS.has(helmet.archetype);

  const acc = gear.accessory ?? null;
  const accColor = acc ? gearPalette(acc).accent[1] : glint;
  const accMetal = acc ? (acc.tier >= 4 ? gold : gearPalette(acc).metal[2]) : gold;

  const weaponLook = gear.weapon ?? null;
  const wp = weaponLook ? gearPalette(weaponLook) : null;

  function helmetBehind(g: PixelFrame, x: number, y: number, row: number): void {
    if (!helmet || !hp) return;
    const at = (dx: number, dy: number): Point => [x + dx, y + dy];
    const poly = (points: Point[], color: Color) => g.poly(points.map(([dx,dy]) => at(dx,dy)), color);
    const kind = helmet.archetype;
    if (kind === 'divingbell') {
      poly([[-12,-2],[-10,-9],[-5,-13],[5,-13],[10,-9],[12,-2],[11,6],[7,11],[-7,11],[-11,6]], ink);
      poly([[-11,-2],[-9,-8],[-5,-12],[5,-12],[9,-8],[11,-2],[10,5],[6,10],[-6,10],[-10,5]], hp.metal[1]);
      g.line(at(-8,-7),at(-3,-11),2,hp.metal[2]);
      g.box(x-9,y+8,19,3,hp.trim[1]);
    } else if (kind === 'hood' || kind === 'coif') {
      const fill = kind === 'coif' ? hp.metal : hp.cloth;
      poly([[-11,-3],[-9,-10],[-3,-13],[4,-13],[9,-10],[11,-3],[11,6],[9,12],[-10,12],[-11,5]], ink);
      poly([[-10,-3],[-8,-9],[-3,-12],[4,-12],[8,-9],[10,-3],[10,6],[8,11],[-9,11],[-10,5]], fill[1]);
      g.line(at(-8,-6),at(-9,8),2,fill[2]);
      if (row >= 3) g.line(at(0,-11),at(0,10),1,fill[0]);
    }
    void row;
  }

  function helmetFront(g: PixelFrame, x: number, y: number, row: number, sway: number): void {
    if (!helmet || !hp) return;
    const back = row >= 3, side = row === 2, front = row <= 1;
    const turn = side ? 3 : row === 1 ? 2 : 0;
    const at = (dx: number, dy: number): Point => [x + dx, y + dy];
    const poly = (points: Point[], color: Color) => g.poly(points.map(([dx,dy]) => at(dx,dy)), color);
    const kind = helmet.archetype, tier = helmet.tier;
    const [mDark, metal, mLight] = hp.metal, [cDark, clothC, cLight] = hp.cloth;
    const trim = tier >= 4 ? gold : hp.trim[1], gem = hp.accent[1];
    const worn = tier <= 1;
    switch (kind) {
      case 'bandana': {
        poly([[-9,-8],[8,-9],[9,-3],[-9,-2]], ink);
        poly([[-8,-7],[8,-8],[8,-4],[-8,-3]], clothC);
        g.line(at(-7,-7),at(7,-8),1,cLight);
        const w = Math.round(sway * .4);
        poly([[-9,-6],[-14+w,-1],[-12+w,1],[-8,-3]], ink);
        g.line(at(-9,-5),at(-13+w,0),1,cDark);
        if (worn) g.box(x+2,y-4,1,1,cDark);
        break;
      }
      case 'cap': {
        poly([[-9,-2],[-9,-8],[-5,-12],[3,-12],[8,-10],[10,-3]], ink);
        poly([[-8,-3],[-8,-8],[-4,-11],[3,-11],[7,-9],[9,-4]], clothC);
        g.line(at(-6,-8),at(-2,-10),1,cLight);
        if (helmet.theme === 'frost' || helmet.theme === 'fur') { g.box(x-9,y-5,19,3,ink); g.box(x-8,y-5,17,2,'#e8e4dc'); }
        else if (front) { g.box(x-9,y-4,19,2,ink); g.box(x-8,y-4,17,1,trim); }
        else if (side) { poly([[3,-5],[13,-4],[12,-1],[3,-2]], ink); poly([[4,-4],[12,-3],[4,-3]], trim); }
        if (worn) g.box(x+3,y-9,1,1,cDark);
        break;
      }
      case 'hat': {
        if (helmet.theme === 'bamboo') {
          poly([[0,-17],[15,-3],[0,-1],[-15,-3]], ink);
          poly([[0,-15],[13,-4],[0,-2],[-13,-4]], clothC);
          for (const dx of [-6,0,6]) g.line(at(0,-14),at(dx*1.6,-3),1,cDark);
          g.line(at(-4,-10),at(0,-14),1,cLight);
          if (worn) { g.box(x-12,y-4,2,1,cDark); g.box(x+9,y-6,1,2,cDark); }
        } else {
          poly([[-14,-4],[-8,-7],[8,-7],[14,-4],[8,-1],[-8,-1]], ink);
          poly([[-12,-4],[-8,-6],[8,-6],[12,-4],[8,-2],[-8,-2]], clothC);
          poly([[-8,-5],[-7,-15],[7,-15],[8,-5]], ink);
          poly([[-7,-5],[-6,-14],[6,-14],[7,-5]], clothC);
          g.box(x-7,y-7,14,2,trim);
        }
        break;
      }
      case 'wizardhat': {
        poly([[-13,-4],[-8,-7],[8,-7],[13,-4],[8,-1],[-8,-1]], ink);
        poly([[-11,-4],[-8,-6],[8,-6],[11,-4],[8,-2],[-8,-2]], clothC);
        poly([[-8,-5],[-3,-15],[3,-19],[11,-21],[6,-15],[8,-5]], ink);
        poly([[-7,-5],[-2,-15],[3,-18],[8,-20],[5,-15],[7,-5]], clothC);
        g.line(at(-3,-13),at(2,-17),1,cLight);
        g.box(x-7,y-7,14,2,trim);
        if (tier >= 2) { g.box(x-1,y-12,1,1,gem); g.box(x+3,y-15,1,1,glint); }
        if (helmet.theme === 'storm') { g.box(x-12,y-9,5,2,'#e8eef8'); g.box(x-10,y-11,3,2,'#e8eef8'); }
        break;
      }
      case 'hood':
      case 'coif': {
        const fill = kind === 'coif' ? hp.metal : hp.cloth;
        if (back) {
          poly([[-10,-3],[-8,-9],[-3,-12],[4,-12],[8,-9],[10,-3],[10,8],[-9,8]], fill[1]);
          g.line(at(-6,-9),at(-8,6),1,fill[2]);
        } else {
          poly([[-9,-3],[-7,-10],[0,-12],[7,-10],[9,-3],[9,1],[6,-4],[-5,-4],[-8,1]], fill[1]);
          g.line(at(-7,-8),at(-2,-11),1,fill[2]);
          g.line(at(-6,-4),at(6,-4),1,kind === 'coif' ? fill[0] : helmet.theme === 'frost' || helmet.theme === 'fur' ? '#e8e4dc' : trim);
        }
        if (kind === 'coif') for (let dy = -9; dy < 8; dy += 2) for (let dx = -8; dx < 9; dx += 3) {
          if (back || dy < -4 || Math.abs(dx - turn) > 7) g.box(x+dx+(dy & 2 ? 1 : 0),y+dy,1,1,fill[0]);
        }
        if (helmet.theme === 'spore') { poly([[-10,-6],[-6,-13],[6,-13],[10,-6]], gem); g.box(x-3,y-11,2,1,'#f5e6c8'); g.box(x+3,y-10,1,1,'#f5e6c8'); }
        if (helmet.theme === 'star' && tier >= 4) { g.line(at(-6,-10),at(-10,-16),1,gold); g.line(at(6,-10),at(10,-16),1,gold); }
        if (helmet.theme === 'tide') { poly([[-9,-6],[-14,-10],[-9,-9]], '#f1e6f4'); poly([[9,-6],[14,-10],[9,-9]], '#f1e6f4'); }
        if (helmet.theme === 'obsidian') poly([[-5,-11],[-4,-15],[-2,-12],[0,-16],[2,-12],[4,-15],[5,-11]], gold);
        if (worn) g.box(x-8,y+6,2,2,fill[0]);
        break;
      }
      case 'helm':
      case 'visor': {
        poly([[-10,0],[-10,-7],[-5,-12],[3,-13],[8,-11],[11,-5],[11,0]], ink);
        poly([[-9,-1],[-9,-7],[-5,-11],[3,-12],[8,-10],[10,-5],[10,-1]], metal);
        g.line(at(-7,-7),at(-3,-10),2,mLight);
        g.box(x-9,y-3,19,1,trim);
        if (!back) {
          if (kind === 'visor') {
            const plasma = helmet.theme === 'plasma';
            poly([[-7+turn,-2],[9,-3],[10,3],[8,8],[2,10],[-5,8]], ink);
            poly([[-6+turn,-2],[8,-2],[9,3],[7,7],[2,9],[-4,7]], plasma ? '#26304a' : metal);
            if (!plasma) g.box(x-4+turn,y,12-turn,1,helmet.theme === 'magma' || helmet.theme === 'brass' ? gem : ink);
            else { g.box(x-4+turn,y,12-turn,2,gem); g.box(x-3+turn,y,3,1,glint); }
          } else {
            if (front) g.box(x+turn,y-2,2,5,metal);
            g.box(x-9,y-1,3,7,metal); g.box(x-9,y-1,1,7,mDark);
            if (front) { g.box(x+8,y-1,2,6,metal); }
          }
        } else {
          g.box(x-9,y-1,19,5,metal); g.box(x-9,y+3,19,1,mDark);
        }
        if (tier >= 4) {
          poly([[-9,-6],[-15,-12],[-13,-6],[-10,-3]], gold); poly([[10,-6],[16,-12],[14,-6],[11,-3]], gold);
          g.box(x,y-10,2,2,gem);
        } else if (tier >= 1 && kind === 'helm') {
          poly([[0,-12],[-3,-16],[-9,-15],[-6,-11]], ink);
          poly([[0,-12],[-3,-15],[-8,-14],[-5,-11]], helmet.theme === 'magma' ? gem : clothC);
        }
        if (helmet.theme === 'storm') { poly([[-9,-5],[-14,-10],[-12,-4]], '#e8eef8'); poly([[10,-5],[15,-10],[13,-4]], '#e8eef8'); }
        if (worn) { g.box(x+4,y-9,1,2,rust); g.box(x-6,y-5,1,1,mDark); }
        if (tier >= 3) for (const dx of [-7,-3,1,5]) g.box(x+dx,y-3,1,1,glint);
        break;
      }
      case 'crown': {
        poly([[-8,-6],[-8,-10],[8,-10],[8,-6]], ink);
        for (const [dx, h] of [[-6,4],[0,6],[6,4]] as const) poly([[dx-3,-9],[dx,-9-h-1],[dx+3,-9]], ink);
        g.box(x-7,y-9,15,3,gold);
        for (const [dx, h] of [[-6,4],[0,6],[6,4]] as const) { poly([[dx-2,-9],[dx,-9-h],[dx+2,-9]], gold); g.box(x+dx,y-9-h,1,1,gem); }
        g.line(at(-7,-9),at(7,-9),1,glint);
        if (!back) g.box(x-1+turn/2,y-8,2,2,gem);
        if (worn) g.box(x+4,y-8,1,2,mix(gold,ink,.4));
        break;
      }
      case 'circlet':
      case 'halo':
      case 'sight': {
        const band = kind === 'sight' ? clothC : tier >= 4 ? gold : metal;
        g.box(x-9,y-6,19,2,ink); g.box(x-8,y-6,17,1,band);
        if (!back) {
          if (kind === 'sight') {
            const ex = side ? 5 : row === 1 ? 6 : 4;
            g.box(x+ex-2,y-1,5,5,ink); g.box(x+ex-1,y,3,3,gold); g.box(x+ex,y+1,1,1,gem);
          } else {
            g.box(x-1+turn,y-7,3,3,ink); g.box(x+turn,y-6,1,1,gem);
            if (tier >= 4) { g.line(at(turn,-8),at(turn,-11),1,gold); g.box(x+turn,y-12,1,1,glint); }
          }
        }
        if (helmet.theme === 'frost') { g.line(at(-4,-6),at(-4,-10),1,'#e8fbff'); g.line(at(5,-6),at(5,-10),1,'#e8fbff'); }
        if (kind === 'halo') { g.line(at(-6,-17),at(7,-17),1,gold); g.box(x-7,y-16,1,1,gold); g.box(x+8,y-16,1,1,gold); g.line(at(-4,-17),at(4,-17),1,glint); }
        break;
      }
      case 'divingbell': {
        if (back) {
          g.box(x-4,y-4,9,9,hp.trim[1]); g.box(x-3,y-3,7,7,mDark);
        } else {
          const fx = x + 1 + turn / 2;
          g.box(fx-7,y-6,14,14,ink);
          g.box(fx-6,y-5,12,12,hp.trim[1]);
          g.box(fx-5,y-4,10,10,mix(skin,'#9fc2d6',.45));
          g.box(fx-3,y-1,2,2,ink); g.box(fx+2,y-1,2,2,ink);
          g.box(fx-4,y-3,2,1,'#ffffff');
        }
        g.box(x-1,y-14,3,2,hp.trim[1]);
        break;
      }
      default:
        break;
    }
    void mDark;
  }

  function head(g: PixelFrame, x: number, y: number, row: number, blink: boolean, clothSway: number): void {
    const back = row >= 3, side = row === 2;
    const at = (dx: number, dy: number): Point => [x + dx, y + dy];
    const poly = (points: Point[], color: Color) => g.poly(points.map(([dx,dy]) => at(dx,dy)), color);
    helmetBehind(g, x, y, row);
    if (!hooded) {
      poly([[-8,-3],[-7,-7],[-3,-10],[3,-10],[7,-8],[9,-4],[9,3],[7,8],[4,10],[-2,10],[-6,7],[-8,3]], ink);
      poly([[-7,-4],[-4,-8],[3,-9],[7,-6],[8,-2],[7,4],[4,7],[-3,7],[-7,4]], hair);
    }
    const tail = app.hairStyle === 'ponytail';
    if ((tail || app.hairStyle === 'long') && !hooded) {
      const sx = back ? -4 : -7, wind = Math.round(clothSway * .3);
      poly([[sx,-5],[sx-4,-4],[sx-5,0],[sx-4,7],[sx-6+wind,13],[sx+wind,11],[sx+2,4]], hairDark);
      g.line(at(sx-2,-2), at(sx-3,5), 2, hairLight);
      if (tail) g.box(x+sx-2,y-5,4,2,gold);
    }
    const turn = side ? 3 : row === 1 ? 2 : 0;
    if (!back) {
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
      if (!hooded) g.box(x-6+turn,y+1,2,3,skin);
      if (acc?.archetype === 'earring') { g.box(x-6+turn,y+4,1,1,accMetal); g.box(x-6+turn,y+5,1,2,accColor); }
      else if (cls === 'Mage' && !hooded) g.box(x-6+turn,y+4,1,2,glint);
      if (acc?.archetype === 'lens' && !helmet) {
        const ex = side ? 5 : row === 1 ? 6 : 4;
        g.box(x+ex-1,y,4,4,accMetal); g.box(x+ex,y+1,2,2,mix(accColor,'#ffffff',.5));
      }
    } else if (!hooded) {
      poly([[-7,0],[6,-3],[8,1],[7,6],[4,8],[-3,8],[-6,5]], hairDark);
      if (row === 3) g.box(x+6,y+2,2,3,skinShadow);
      g.line(at(-5,1),at(-2,4),1,hairLight);
    }
    if (!covered) {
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
    helmetFront(g, x, y, row, clothSway);
    if (acc?.archetype === 'feather') {
      g.line(at(-6,-7),at(-11,-15),3,ink);
      g.line(at(-6,-7),at(-11,-15),1,accColor);
      g.box(x-11,y-16,1,1,accMetal);
    }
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
    // Weapons foreshorten when they point at the frame edge, so long pikes and greatswords never clip.
    let reach = 1, rear = 1;
    const room = (length: number): number => {
      let k = 1;
      const tx = grip[0] + length * aim[0], ty = grip[1] + length * aim[1];
      if (tx > FRAME_WIDTH - 4) k = Math.min(k, (FRAME_WIDTH - 4 - grip[0]) / (tx - grip[0]));
      if (tx < 3) k = Math.min(k, (grip[0] - 3) / (grip[0] - tx));
      if (ty > FRAME_HEIGHT - 4) k = Math.min(k, (FRAME_HEIGHT - 4 - grip[1]) / (ty - grip[1]));
      if (ty < 3) k = Math.min(k, (grip[1] - 3) / (grip[1] - ty));
      return Math.max(.4, k);
    };
    const fit = (forward: number, back: number) => { reach = room(forward); rear = room(-back); };
    const warp = (length: number, across: number): Point => {
      const l = length * (length > 0 ? reach : rear);
      return [grip[0]+l*aim[0]-across*dy, grip[1]+l*aim[1]+across*dx];
    };
    const armed = pose.skill >= 0;
    const shape = (coords: Point[], col: Color) => g.poly(coords.map(([l,n]) => warp(l,n)), col);
    const stroke = (a: Point, b: Point, width: number, col: Color) => g.line(warp(a[0],a[1]), warp(b[0],b[1]), width, col);

    function leg(near: boolean): void {
      const foot = near ? pose.nearFoot : pose.farFoot;
      const spread = near ? 3 : -3;
      const root: Point = [hip[0]+spread,hip[1]];
      const toe: Point = [center+spread+foot[0]*side, SOLE-2+foot[1]+foot[0]*depth*.3];
      const knee: Point = [(root[0]+toe[0])/2 + Math.max(1, (15 - (toe[1]-root[1])) * .63), (root[1]+toe[1])/2-1];
      g.line(root,knee,6,ink); g.line(knee,toe,bulky ? 6 : 5,ink);
      g.line(root,knee,4,near ? bodyDark : deep);
      if (!bootRamp) {
        g.line(knee,toe,3,near ? '#85654e' : '#534652');
      } else if (tall) {
        g.line(knee,toe,bulky ? 4 : 3,near ? bootRamp[1] : bootRamp[0]);
        g.box(knee[0]-2,knee[1]-1,5,2,ink);
        g.box(knee[0]-1,knee[1]-1,4,1,boots!.tier >= 4 ? gold : bp!.trim[1]);
      } else {
        g.line(knee,toe,3,near ? deep : '#262636');
      }
      if (wraps && bootRamp) {
        const mid: Point = [(knee[0]+toe[0])/2, (knee[1]+toe[1])/2];
        g.line(knee,toe,3,near ? bootRamp[1] : bootRamp[0]);
        g.box(mid[0]-1,mid[1],3,1,bootRamp[0]);
        if (boots!.tier === 0 && near) g.box(mid[0],mid[1]+2,1,1,skin);
      }
      if (!tall || METAL_BOOTS.has(boots?.archetype ?? '')) g.box(knee[0]-1,knee[1]+1,3,2,near ? bodyLight : bodyDark);
      const tw = bulky ? 7 : 6, th = bulky ? 5 : 4;
      g.box(toe[0]-2,toe[1]-2,tw,th,ink);
      const toeCol = bootRamp ? (near ? bootRamp[2] : bootRamp[1]) : near ? '#ae855b' : '#79604e';
      g.box(toe[0]-1,toe[1]-2,tw-2,2,toeCol);
      if (boots?.archetype === 'slippers' && row === 2) { g.box(toe[0]+3,toe[1]-3,2,2,ink); g.box(toe[0]+3,toe[1]-3,1,1,toeCol); }
      if (boots && boots.tier >= 4 && near) g.box(toe[0]+tw-4,toe[1]-2,1,1,glint);
      if (boots?.theme === 'plasma' && near) g.box(toe[0]-1,toe[1]+th-2,tw-2,1,bp!.accent[2]);
      if (boots?.archetype === 'spurs' && near) g.box(toe[0]-3,toe[1]-1,2,1,gold);
    }
    function arm(shoulder: Point, palm: Point, front: boolean): void {
      const elbow: Point = [(shoulder[0]+palm[0])/2 + (front ? -1 : -3), (shoulder[1]+palm[1])/2 + (armed ? 2 : 4)];
      g.line(shoulder,elbow,6,ink); g.line(elbow,palm,5,ink);
      g.line(shoulder,elbow,4,front ? cloth : clothDark);
      g.line(elbow,palm,3,front ? bodyLight : bodyDark);
      g.box(palm[0]-1,palm[1]-1,3,3,skinShadow);
      g.box(palm[0],palm[1]-1,2,2,front ? skinLight : skin);
      if (front && acc && ['ring', 'signet', 'band', 'loop'].includes(acc.archetype)) {
        g.box(palm[0]-1,palm[1]+1,2,1,accMetal); g.box(palm[0],palm[1]+1,1,1,accColor);
      }
    }

    // Default class weapons (empty weapon slot).
    function classWeapon(): void {
      fit(cls === 'Mage' ? 21 : 24, cls === 'Mage' ? 12 : 6);
      if (cls === 'Warrior') {
        const fire = pose.skill === 1 && pose.phase >= 1 && pose.phase <= 3;
        shape([[2,-2],[5,-3],[17,-2],[22,0],[17,3],[5,3],[2,2]],ink);
        shape([[4,-1],[6,-2],[17,-1],[20,0],[15,2],[5,2]],fire ? '#e8794f' : '#84aabf');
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
        drawBow(1, 1, false, '#c68a54', '#e5be7c', '#d6d8b7', null);
      }
    }

    function drawBow(scale: number, thick: number, recurve: boolean, limb: Color, riser: Color, string: Color, tip: Color | null): void {
      const knots = ([[-4,-13],[-3,-9],[0,-7],[2,-3],[2,3],[0,7],[-3,9],[-4,13]] as Point[]).map(([l,n]) => [l, n * scale] as Point);
      if (recurve) { knots.unshift([-2, -13 * scale - 2]); knots.push([-2, 13 * scale + 2]); }
      for (let i=1; i<knots.length; i++) stroke(knots[i-1],knots[i],2 + thick,ink);
      for (let i=1; i<knots.length; i++) stroke(knots[i-1],knots[i],thick,i === Math.floor(knots.length / 2) ? riser : limb);
      const first = knots[recurve ? 1 : 0], last = knots[knots.length - (recurve ? 2 : 1)];
      const nock = pose.draw ? free : warp(-4,0);
      g.line(warp(...first),nock,1,string); g.line(nock,warp(...last),1,string);
      if (tip) { g.box(...warp(...knots[0]),1,1,tip); g.box(...warp(...knots[knots.length - 1]),1,1,tip); }
      if (pose.draw) {
        g.line(nock,warp(8,0),1,'#efd799');
        g.poly([warp(9,0),warp(5,-2),warp(5,2)],'#c3dacf');
      }
    }

    function weapon(): void {
      if (!weaponLook || !wp) { classWeapon(); return; }
      const kind = weaponLook.archetype, tier = weaponLook.tier;
      const [forward, back] = WEAPON_REACH[kind] ?? [16, 6];
      fit(forward + 2, back + 2);
      const fire = cls === 'Warrior' && pose.skill === 1 && pose.phase >= 1 && pose.phase <= 3;
      const steel = fire ? '#e8794f' : tier === 0 ? mix(wp.metal[1], '#9aa4ac', .45) : wp.metal[1], shine = fire ? '#fff1ac' : wp.metal[3], dull = wp.metal[0];
      const gem = cls === 'Mage' && pose.skill === 1 ? '#f59a58' : wp.accent[1];
      const trim = tier >= 4 ? gold : wp.trim[1], wood = tier <= 1 ? '#8a6a48' : wp.grip[2];
      const hot = ['magma', 'obsidian', 'plasma', 'frost', 'holy', 'shadow', 'storm'].includes(weaponLook.theme);
      const hilt = (back: number, guard: number) => {
        g.line(warp(-back,0),warp(2,0),3,deep); g.line(warp(-back,0),warp(-back+1,0),3,tier >= 4 ? gold : trim);
        g.line(warp(2,-guard),warp(2,guard),2,trim);
        if (tier >= 3) g.box(...warp(2,0),1,1,tier >= 4 ? gem : glint);
      };
      const bladeShape = (len: number, half: number, belly = 0, curve = 0) => {
        const snapped = tier === 0;
        const tipL = snapped ? len - 2 : len;
        const outer: Point[] = snapped
          ? [[2,-half],[4,-half-1],[tipL,-half],[tipL+1,0],[tipL-1,1],[tipL+1,half+belly],[4,half+1+belly],[2,half+belly]]
          : [[2,-half],[4,-half-1],[tipL-4-half,-half-curve],[tipL+1,-curve],[tipL-3-half,half+1+belly],[4,half+1+belly],[2,half+belly]];
        shape(outer, ink);
        const inner: Point[] = snapped
          ? [[4,-half+1],[tipL-1,-half+1],[tipL-1,half+belly-1],[4,half+belly]]
          : [[4,-half+1],[tipL-4-half,-half+1-curve],[tipL-1,-curve],[tipL-4-half,half+belly],[4,half+belly]];
        shape(inner, steel);
        g.line(warp(5,-half+1),warp(tipL-4-half,-half+1-curve),1,shine);
        if (tier >= 5) g.line(warp(5,(belly)/2),warp(tipL-4,(belly)/2),1,wp.accent[2]);
        else if (hot && !snapped && !fire) g.line(warp(5,half+belly),warp(tipL-4-half,half+belly),1,wp.accent[1]);
        if (tier <= 1) { g.box(...warp(len * .5,0),1,1,rust); if (tier === 0) { g.box(...warp(len * .3,1),2,1,rust); g.box(...warp(len * .7,-.5),1,1,rust); g.box(...warp(len * .4,half+belly),1,1,dull); } }
      };
      switch (kind) {
        case 'dagger': bladeShape(13, 1.5); hilt(3, 3); break;
        case 'shortsword': bladeShape(16, 2); hilt(4, 3.5); break;
        case 'sword': bladeShape(21, 2); hilt(4, 4); break;
        case 'broadsword': bladeShape(21, 2, 1); hilt(4, 4.5); break;
        case 'greatsword': bladeShape(23, 2.5, 1); hilt(6, 5.5); break;
        case 'claymore':
          bladeShape(23, 2.5, .5); hilt(6, 5.5);
          g.box(...warp(3.5,-6),2,2,trim); g.box(...warp(3.5,6),2,2,trim);
          break;
        case 'blade': bladeShape(21, 1.5, 1.5, 1.5); hilt(4, 3.5); break;
        case 'cleaver':
          shape([[2,-3],[16,-3],[17,5],[3,6]], ink);
          shape([[3,-2],[15,-2],[16,4],[4,5]], steel);
          g.line(warp(4,-2),warp(15,-2),1,shine);
          g.box(...warp(13,1),1,1,ink);
          if (tier <= 1) g.box(...warp(9,4.5),1,1,ink);
          hilt(4, 3);
          break;
        case 'pendulum': {
          g.line(warp(-4,0),warp(13,0),3,ink); g.line(warp(-4,0),warp(13,0),1,gold);
          const [px, py] = warp(17,0);
          g.box(px-4,py-4,9,9,ink); g.box(px-3,py-3,7,7,gold); g.box(px-2,py-2,5,5,steel); g.box(px,py,1,1,gem); g.box(px-2,py-2,2,1,shine);
          break;
        }
        case 'axe':
        case 'hammer':
        case 'club':
        case 'anchor': {
          if (kind === 'club') {
            shape([[-5,-2],[16,-3.5],[19,0],[16,3.5],[-5,2]], ink);
            shape([[-4,-1],[15,-2.5],[17,0],[15,2.5],[-4,1]], wood);
            for (const [l, n] of [[9,-3],[13,-4],[11,3],[15,3.5]] as Point[]) g.box(...warp(l, n + Math.sign(n)), 1, 1, steel);
            break;
          }
          g.line(warp(-6,0),warp(kind === 'anchor' ? 16 : 17,0),3,ink);
          g.line(warp(-5,0),warp(kind === 'anchor' ? 15 : 16,0),1,kind === 'anchor' ? steel : wood);
          if (kind === 'axe') {
            shape([[10,0],[18,0],[20,5],[17,10],[12,9],[9,4]], ink);
            shape([[11,1],[17,1],[19,5],[16,8],[12,7],[10,4]], steel);
            g.line(warp(18,2),warp(16,8),1,fire ? shine : hot ? wp.accent[1] : shine);
            if (tier >= 3) { shape([[12,-1],[16,-1],[17,-4],[13,-4]], ink); shape([[13,-1],[15,-1],[16,-3],[13,-3]], steel); }
            if (tier <= 1) g.box(...warp(18,5),1,1,ink);
          } else if (kind === 'hammer') {
            shape([[12,-5],[20,-5],[20,5],[12,5]], ink);
            shape([[13,-4],[19,-4],[19,4],[13,4]], steel);
            g.line(warp(14,-4),warp(14,4),1,trim); g.line(warp(18,-4),warp(18,4),1,trim);
            g.line(warp(13,-3),warp(19,-3),1,shine);
            if (hot) g.box(...warp(16,0),1,1,wp.accent[2]);
          } else {
            const [rx, ry] = warp(18,0);
            g.box(rx-2,ry-2,5,5,ink); g.box(rx-1,ry-1,3,3,steel); g.box(rx,ry,1,1,ink);
            stroke([13,-5],[13,5],3,ink); stroke([13,-4],[13,4],1,steel);
            for (const s of [-1, 1]) {
              stroke([-6,0],[-4,s*5],3,ink); stroke([-4,s*5],[0,s*6],3,ink);
              stroke([-6,0],[-4,s*5],1,steel); stroke([-4,s*5],[0,s*6],1,steel);
            }
            if (tier >= 4) g.line(warp(-2,0),warp(12,0),1,gold);
          }
          break;
        }
        case 'pike':
        case 'spear': {
          g.line(warp(-17,0),warp(16,0),3,ink); g.line(warp(-16,0),warp(15,0),1,wood);
          shape([[14,-2.5],[18,-3],[22,0],[18,3],[14,2.5]], ink);
          shape([[15,-1.5],[18,-2],[21,0],[18,2],[15,1.5]], steel);
          g.line(warp(15,-1),warp(20,0),1,shine);
          if (kind === 'pike') { shape([[15,2],[17,6],[19,5],[17,2]], ink); g.box(...warp(16.5,3.5),1,1,steel); }
          g.line(warp(13,-2),warp(13,2),2,trim);
          if (hot) g.box(...warp(18,0),1,1,wp.accent[2]);
          break;
        }
        case 'lance': {
          g.line(warp(-6,0),warp(2,0),3,ink); g.line(warp(-5,0),warp(2,0),1,deep);
          shape([[3,-4],[21,0],[3,4]], ink);
          shape([[4,-3],[19,0],[4,3]], steel);
          g.line(warp(5,-2),warp(18,0),1,shine);
          stroke([2,-5],[2,5],3,ink); stroke([2,-4],[2,4],1,trim);
          if (tier >= 4) g.line(warp(6,1),warp(16,0),1,gold);
          break;
        }
        case 'wand': case 'rod': case 'staff': case 'scepter': case 'crozier': case 'siphon': case 'axis': {
          const span = kind === 'wand' ? [-2, 10] : kind === 'rod' || kind === 'scepter' || kind === 'siphon' ? [-6, 12] : [-11, 14];
          const shaftCol = kind === 'scepter' || kind === 'siphon' ? (tier >= 3 ? gold : steel) : wood;
          g.line(warp(span[0],0),warp(span[1],0),3,ink); g.line(warp(span[0]+1,-.5),warp(span[1]-1,-.5),1,shaftCol);
          const top = span[1];
          if (kind === 'staff' || kind === 'axis') {
            if (tier >= 1) { g.line(warp(top-5,-2),warp(top,-4),2,trim); g.line(warp(top-5,2),warp(top,4),2,trim); }
            g.poly([warp(top-4,0),warp(top,-3),warp(top+5,0),warp(top,3)],ink);
            g.poly([warp(top-2,0),warp(top,-2),warp(top+3,0),warp(top,2)],tier === 0 ? mix(gem,'#7a6a58',.4) : gem);
            if (tier >= 1) g.box(...warp(top+1,-1),1,2,'#eaffee');
            if (kind === 'axis') { for (const [l, n] of [[top-3,-6],[top+5,5],[top+7,-3]] as Point[]) g.box(...warp(l,n),2,2,gold); }
          } else if (kind === 'wand') {
            g.box(...warp(top+1,-1),3,3,ink); g.box(...warp(top+1.5,-.5),2,2,gem);
          } else if (kind === 'rod') {
            const [rx, ry] = warp(top+2,0);
            g.box(rx-3,ry-3,6,6,ink); g.box(rx-2,ry-2,4,4,weaponLook.theme === 'brass' ? gold : gem); g.box(rx-1,ry-1,1,1,'#eaffee');
          } else if (kind === 'scepter') {
            g.poly([warp(top-2,0),warp(top+2,-4),warp(top+7,0),warp(top+2,4)],ink);
            g.poly([warp(top-1,0),warp(top+2,-3),warp(top+5,0),warp(top+2,3)],trim);
            g.box(...warp(top+2,-.5),2,2,gem);
          } else if (kind === 'crozier') {
            const hook: Point[] = [[top,0],[top+3,-2],[top+4,-5],[top+2,-7],[top-1,-6]];
            for (let i = 1; i < hook.length; i++) stroke(hook[i-1],hook[i],4,ink);
            for (let i = 1; i < hook.length; i++) stroke(hook[i-1],hook[i],2,trim);
            g.box(...warp(top+1,-4),1,1,gem);
          } else {
            const [bx, by] = warp(top+2,0);
            g.box(bx-3,by-3,7,7,ink); g.box(bx-2,by-2,5,5,'#9fc2d6'); g.box(bx-1,by-1,3,3,gem);
            g.line(warp(top+5,0),warp(top+8,0),3,ink); g.line(warp(top+5,0),warp(top+7,0),1,steel);
          }
          if (tier >= 4 && kind !== 'wand') g.line(warp(top-8,-.5),warp(top-6,-.5),1,gold);
          break;
        }
        case 'catalyst': {
          const [cx, cy] = warp(9,-5);
          g.poly([[cx,cy-6],[cx+4,cy],[cx,cy+6],[cx-4,cy]],ink);
          g.poly([[cx,cy-4],[cx+2.5,cy],[cx,cy+4],[cx-2.5,cy]],gem);
          g.box(cx-1,cy-2,1,2,'#eaffee');
          g.box(cx-7,cy+1,2,1,trim); g.box(cx+6,cy-2,2,1,trim);
          break;
        }
        case 'crossbow': {
          g.line(warp(-4,0),warp(14,0),4,ink); g.line(warp(-3,0),warp(13,0),2,wood);
          stroke([12,-8],[12,8],3,ink); stroke([12,-7],[12,7],1,steel);
          g.line(warp(12,-7),warp(6,0),1,'#d6d8b7'); g.line(warp(12,7),warp(6,0),1,'#d6d8b7');
          break;
        }
        default: {
          // Bows: limb material from tier, size from archetype.
          const limb = tier >= 3 ? wp.metal[1] : wp.cloth[1];
          const scale = kind === 'shortbow' ? .82 : kind === 'longbow' ? 1.15 : kind === 'greatbow' ? 1.12 : 1;
          drawBow(scale, kind === 'greatbow' ? 2 : 1, kind === 'recurve', limb, tier >= 4 ? gold : wp.grip[2],
            tier >= 4 ? glint : tier === 0 ? '#a89a7a' : '#d6d8b7', tier >= 2 ? trim : null);
        }
      }
    }
    function cape(): void {
      const wind = pose.cloth;
      const left = -w - 1, end = capeEnd;
      poly([[left,0],[w-2,1],[w-1,end-2],[2+wind/3,end],[wind-3,end-2],[left+wind,end+1],[left+wind+1,7]],ink);
      poly([[left+1,1],[w-3,2],[w-2,end-3],[wind/2,end-2],[left+wind+2,end-1]],clothDark);
      poly([[left+2,1],[w-4,2],[wind/3,end-4],[left+wind+2,end-2]],cloth);
      g.line(at(left+3,3),at(left+wind+3,end-3),1,clothLight);
      if (armorTier >= 4) g.line(at(left+wind+2,end-1),at(wind/2,end-2),1,gold);
      if (rags || armorTier === 0) { g.box(chest[0]+left+wind+3,chest[1]+end-2,1,2,ink); g.box(chest[0]+wind/2-2,chest[1]+end-3,1,1,ink); }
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
    if (skirt) {
      const long = armor?.archetype === 'robe' ? 2 : 0;
      poly([[-w+2,5],[0,8],[w-1,5],[w+2,16+long],[3,18+long],[0,14+long],[-3,18+long],[-w-1,16+long]],bodyDark);
      g.line(at(0,7),at(-3,15+long),2,cloth); g.line(at(1,8),at(3,16+long),1,armorTrim);
      if (armorTier >= 4) g.line(at(-w,16+long),at(w+1,16+long),1,gold);
    } else if (tails) {
      poly([[-w+1,8],[w-1,8],[w+1,18],[2,17],[1,13],[-1,17],[-w-1,18]],bodyDark);
      g.line(at(-w+1,9),at(-w,17),1,body);
      if (armorTier >= 4) g.line(at(2,17),at(w+1,18),1,gold);
    } else if (hard) {
      g.line(at(-w+2,6),at(0,8),1,bodyLight); g.line(at(0,8),at(w-2,6),1,bodyLight);
      if (armor?.archetype === 'mail') for (let yy = 1; yy < 12; yy += 2) for (let xx = -w+2; xx < w-2; xx += 2) g.box(chest[0]+xx+(yy & 2 ? 1 : 0),chest[1]+yy,1,1,bodyDark);
      if (armor?.archetype === 'brigandine') for (let yy = 2; yy < 12; yy += 3) for (let xx = -w+3; xx < w-2; xx += 3) g.box(chest[0]+xx,chest[1]+yy,1,1,bodyLight);
      if (armor?.archetype === 'suit') { g.box(chest[0]-2,chest[1]+2,4,3,ink); g.box(chest[0]-1,chest[1]+3,2,1,ap!.accent[1]); }
    } else if (cls === 'Warrior' && !rags) {
      g.line(at(-w+2,6),at(0,8),1,bodyLight); g.line(at(0,8),at(w-2,6),1,bodyLight);
    }
    if (rags) { g.box(chest[0]-w+2,chest[1]+12,1,2,ink); g.box(chest[0]+w-3,chest[1]+11,1,2,ink); g.box(chest[0]-2,chest[1]+4,1,1,bodyDark); }
    if (armor?.archetype === 'vest' && !back) g.line(at(1,1),at(1,9),1,bodyDark);
    g.line(at(-w+1,9),at(w-1,10),2,armorTier >= 3 && !rags ? mix(armorTrim,'#503e3a',.4) : '#503e3a');
    g.box(chest[0]+1,chest[1]+9,3,2,rags ? '#8a7a5a' : armorTrim);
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
    poly([[-w-2,-2],[-1,-4],[w,-3],[w+1,0],[3,4],[-2,3],[-w,1]], clothDark);
    poly([[-w,-2],[0,-3],[w-1,-2],[4,1],[0,2],[-4,0]],cloth);
    if (drape) g.line(at(-w,-1),at(w-1,-1),1,armorTrim);
    g.box(chest[0]+3,chest[1],2,2,acc?.archetype === 'pin' ? accColor : armorTrim);
    if (acc && !back && ['pendant', 'amulet', 'medal', 'charm', 'token', 'seal', 'pearl', 'stone'].includes(acc.archetype)) {
      g.line(at(-3,-2),at(0,3),1,accMetal); g.line(at(4,-2),at(1,3),1,accMetal);
      g.box(chest[0]-1,chest[1]+3,3,3,ink); g.box(chest[0],chest[1]+4,1,1,accColor);
      if (acc.archetype === 'medal' || acc.archetype === 'amulet') g.box(chest[0]-1,chest[1]+4,1,1,accMetal);
    }
    if (!back) weapon();
    arm(nearShoulder,grip,true);
    if (pauldron) {
      const big = hard && cls !== 'Warrior' ? 0 : hard ? 1 : 0;
      const plate = rags ? '#a57359' : hard ? body : c.body, plateHi = rags ? '#e0b484' : hard ? bodyLight : c.shine;
      poly([[w-4,-2],[w,-3-big],[w+3+big,0],[w+3+big,3+big],[w-2,4],[w-4,2]],ink);
      poly([[w-3,-1],[w,-2-big],[w+2+big,0],[w+1+big,2+big],[w-2,2]],plate);
      g.box(chest[0]+w-2,chest[1]-1-big,3,1,plateHi);
      if (armorTier >= 4 && !rags) g.box(chest[0]+w,chest[1]+1+big,2,1,gold);
      else if (armorTier >= 2 && hard) g.box(chest[0]+w+1,chest[1],1,1,glint);
    }
    head(g, Math.round(chest[0]+(row===1 || row===2 ? 1 : 0)), Math.round(chest[1]-10), row, pose.blink, pose.cloth);
    // The drawing fingers sit on the bowstring; the other hand wraps the riser.
    const bowArm = weaponLook ? ['shortbow', 'bow', 'longbow', 'greatbow', 'recurve'].includes(weaponLook.archetype) : cls === 'Archer';
    if (bowArm && pose.draw && !back) g.box(free[0],free[1]-1,2,2,skinLight);
  };
}
