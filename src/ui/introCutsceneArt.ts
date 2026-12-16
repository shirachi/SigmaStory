import type { CharacterAppearance, PlayerClass } from '../sim/types';

export type HeroPose = 'stand' | 'crouch' | 'charge' | 'burst';

const CLASS_TUNIC: Record<PlayerClass, [string, string]> = {
  Warrior: ['#c93b3b', '#f2c14e'],
  Mage: ['#3b62d9', '#7ef2ff'],
  Archer: ['#2e8b57', '#e9c46a'],
};

function skinColor(appearance: CharacterAppearance): string {
  return appearance.skinColor || '#f1c29b';
}

function hairColor(appearance: CharacterAppearance): string {
  return appearance.hairColor || '#3a2618';
}

export function drawCutsceneBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  burstPower: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  if (burstPower > 0.05) {
    sky.addColorStop(0, '#181430');
    sky.addColorStop(0.55, '#4b2f52');
    sky.addColorStop(1, '#f4b956');
  } else {
    sky.addColorStop(0, '#10152b');
    sky.addColorStop(0.58, '#26345c');
    sky.addColorStop(1, '#586f8c');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255, 246, 200, 0.75)';
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 197 + 41) % 1000) / 1000 * w;
    const sy = ((i * 113 + 19) % 450) / 1000 * h;
    ctx.globalAlpha = (0.45 + 0.55 * Math.sin(t * 3.1 + i * 1.7)) * 0.7;
    const r = i % 3 === 0 ? 2.4 : 1.5;
    ctx.fillRect(Math.round(sx), Math.round(sy), r, r);
  }
  ctx.globalAlpha = 1;

  const horizonY = h * 0.63;
  ctx.fillStyle = '#1b263d';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let i = 0; i <= 12; i++) {
    ctx.lineTo((i / 12) * w, horizonY - 26 - Math.sin(i * 1.35) * 34 - (i % 2 === 0 ? 18 : 0));
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  const ground = ctx.createLinearGradient(0, horizonY, 0, h);
  ground.addColorStop(0, '#2e5c39');
  ground.addColorStop(0.45, '#254a2e');
  ground.addColorStop(1, '#162c1c');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  ctx.fillStyle = 'rgba(104, 186, 102, 0.28)';
  for (let i = 0; i < 36; i++) {
    const gx = ((i * 173 + 29) % 1000) / 1000 * w;
    const gy = horizonY + 14 + ((i * 89) % 340) / 1000 * h;
    ctx.fillRect(Math.round(gx), Math.round(gy), 12, 3);
    ctx.fillRect(Math.round(gx + 3), Math.round(gy - 4), 4, 4);
  }
}

export function drawCutsceneHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  className: PlayerClass,
  appearance: CharacterAppearance,
  pose: HeroPose,
  t: number,
): void {
  const [tunic, accent] = CLASS_TUNIC[className];
  const skin = skinColor(appearance);
  const hair = hairColor(appearance);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 44, pose === 'burst' ? 42 : 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pose === 'charge' || pose === 'burst') {
    const auraR = pose === 'burst' ? 76 + Math.sin(t * 28) * 9 : 46 + Math.sin(t * 18) * 6;
    const grad = ctx.createRadialGradient(0, -6, 6, 0, -6, auraR);
    grad.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 220, 102, 0.65)');
    grad.addColorStop(1, 'rgba(255, 196, 61, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -6, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawLimb = (x1: number, y1: number, x2: number, y2: number, color: string, width: number) => {
    ctx.strokeStyle = '#11131d';
    ctx.lineWidth = width + 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  if (pose === 'burst') {
    const flutter = Math.sin(t * 36) * 5;
    ctx.fillStyle = accent;
    ctx.strokeStyle = '#11131d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(-48, 22 + flutter);
    ctx.lineTo(0, 16);
    ctx.lineTo(48, 22 - flutter);
    ctx.lineTo(14, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawLimb(-10, 14, -38, 46, '#2f3548', 11);
    drawLimb(10, 14, 38, 46, '#2f3548', 11);
    drawLimb(-36, 44, -44, 48, accent, 10);
    drawLimb(36, 44, 44, 48, accent, 10);
    drawLimb(-14, -12, -56, -42, tunic, 10);
    drawLimb(14, -12, 56, -42, tunic, 10);
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#11131d';
    ctx.lineWidth = 2.8;
    for (const [hx, hy] of [[-58, -44], [58, -44]] as const) {
      ctx.beginPath();
      ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = tunic;
    ctx.beginPath();
    ctx.roundRect(-16, -20, 32, 38, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-16, 4, 32, 7);

    ctx.save();
    ctx.translate(0, -34);
    ctx.rotate(-0.14 + Math.sin(t * 42) * 0.04);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-17, -4);
    ctx.lineTo(-22, -20);
    ctx.lineTo(-8, -14);
    ctx.lineTo(0, -26);
    ctx.lineTo(9, -14);
    ctx.lineTo(22, -19);
    ctx.lineTo(17, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffef0';
    ctx.beginPath();
    ctx.ellipse(-6, -3, 3.4, 2.2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(6, -3, 3.4, 2.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6c1020';
    ctx.strokeStyle = '#11131d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 6.5, 6.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, 2, 8, 2.5);
    ctx.restore();
    ctx.restore();
    return;
  }

  const crouchY = pose === 'crouch' ? 12 : pose === 'charge' ? 8 : 0;
  const shiver = pose === 'charge' ? Math.sin(t * 50) * 2.2 : pose === 'crouch' ? Math.sin(t * 26) * 1.4 : 0;
  ctx.translate(shiver, crouchY);
  drawLimb(-8, 14, -14, 38 - crouchY * 0.5, '#2f3548', 10);
  drawLimb(8, 14, 14, 38 - crouchY * 0.5, '#2f3548', 10);

  ctx.fillStyle = tunic;
  ctx.strokeStyle = '#11131d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-15, -18, 30, 34, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(-15, 3, 30, 6);

  if (pose === 'crouch') {
    drawLimb(-13, -10, -24, -22, tunic, 9);
    drawLimb(13, -10, 24, -22, tunic, 9);
  } else if (pose === 'charge') {
    drawLimb(-14, -10, -26, 6, tunic, 9);
    drawLimb(14, -10, 26, 6, tunic, 9);
  } else {
    drawLimb(-14, -10, -22, 12, tunic, 9);
    drawLimb(14, -10, 22, 12, tunic, 9);
  }

  ctx.strokeStyle = '#11131d';
  ctx.lineWidth = 3;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -32, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -35, 16, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(13, -27);
  ctx.lineTo(-13, -27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (pose === 'crouch') {
    ctx.strokeStyle = '#11131d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -33);
    ctx.lineTo(-3, -30);
    ctx.lineTo(-8, -28);
    ctx.moveTo(8, -33);
    ctx.lineTo(3, -30);
    ctx.lineTo(8, -28);
    ctx.stroke();
  } else {
    ctx.fillStyle = pose === 'charge' ? '#fff3a0' : '#11131d';
    ctx.beginPath();
    ctx.arc(-5, -31, 2.5, 0, Math.PI * 2);
    ctx.arc(5, -31, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBurstLight(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  bt: number,
  burstSpan: number,
): void {
  const fade = Math.max(0, 1 - bt / burstSpan);
  const pillarW = Math.min(w * 0.42, (110 + bt * 190) * (w / 1280));
  const pGrad = ctx.createLinearGradient(cx - pillarW, 0, cx + pillarW, 0);
  pGrad.addColorStop(0, 'rgba(255, 209, 102, 0)');
  pGrad.addColorStop(0.32, `rgba(255, 224, 118, ${(0.45 * fade).toFixed(3)})`);
  pGrad.addColorStop(0.5, `rgba(255, 255, 245, ${(0.85 * fade).toFixed(3)})`);
  pGrad.addColorStop(0.68, `rgba(255, 224, 118, ${(0.45 * fade).toFixed(3)})`);
  pGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = pGrad;
  ctx.fillRect(cx - pillarW, 0, pillarW * 2, h);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + bt * 0.9;
    const len = Math.max(w, h) * 0.9;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 255, 240, ${(0.5 * fade).toFixed(3)})` : `rgba(255, 209, 102, ${(0.38 * fade).toFixed(3)})`;
    ctx.lineWidth = (i % 3 === 0 ? 5 : 2.5) * (w / 1280);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  for (let ring = 0; ring < 3; ring++) {
    const rt = bt - ring * 0.14;
    if (rt <= 0 || rt > 1.35) continue;
    const r = rt * Math.max(w, h) * 0.72;
    ctx.strokeStyle = ring === 0 ? `rgba(255, 255, 255, ${(1 - rt / 1.35).toFixed(3)})` : `rgba(255, 214, 102, ${(0.85 * (1 - rt / 1.35)).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, (16 - ring * 4) * (1 - rt / 1.35));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawSigmaShout(ctx: CanvasRenderingContext2D, w: number, h: number, unit: number, bt: number): void {
  const pop = Math.min(1, bt / 0.18);
  const scale = 0.88 + 0.18 * Math.sin(pop * Math.PI * 0.72) + (bt < 1.2 ? Math.sin(bt * 45) * 0.018 : 0);
  const alpha = bt > 2.4 ? Math.max(0, 1 - (bt - 2.4) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w * 0.5, h * 0.22);
  ctx.scale(scale, scale);
  ctx.font = `900 ${Math.round(58 * unit)}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = '"I WILL BE SIGMA!"';
  ctx.lineWidth = 11 * unit;
  ctx.strokeStyle = '#180d05';
  ctx.strokeText(text, 0, 0);
  const grad = ctx.createLinearGradient(0, -32 * unit, 0, 32 * unit);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, '#fff0a6');
  grad.addColorStop(1, '#ffaa1d');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(255, 209, 102, 0.95)';
  ctx.shadowBlur = 24 * unit;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function drawWarningCaption(ctx: CanvasRenderingContext2D, w: number, h: number, unit: number, label: string): void {
  ctx.save();
  ctx.font = `800 ${Math.round(20 * unit)}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9b0';
  ctx.strokeStyle = 'rgba(10, 12, 20, 0.85)';
  ctx.lineWidth = 5 * unit;
  ctx.strokeText(label, w * 0.5, h * 0.16);
  ctx.fillText(label, w * 0.5, h * 0.16);
  ctx.restore();
}
