export type CutsceneMonsterKind =
  | 'slime'
  | 'goblin'
  | 'mushroom'
  | 'bat'
  | 'skeleton'
  | 'frost_wolf'
  | 'magma_golem'
  | 'clown_astronaut'
  | 'hotdog_dog';

export function drawCutsceneMonster(
  ctx: CanvasRenderingContext2D,
  kind: CutsceneMonsterKind,
  x: number,
  y: number,
  scale: number,
  rot: number,
  blasted: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#11131d';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'slime': {
      ctx.fillStyle = '#52e06b';
      ctx.beginPath();
      ctx.arc(0, 4, 18, Math.PI, 0);
      ctx.lineTo(20, 16);
      ctx.quadraticCurveTo(0, 21, -20, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-7, -4, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'goblin': {
      ctx.fillStyle = '#7ac756';
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(-24, -18);
      ctx.lineTo(-10, -2);
      ctx.moveTo(12, -10);
      ctx.lineTo(24, -18);
      ctx.lineTo(10, -2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -6, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(-10, 6, 20, 14);
      ctx.strokeRect(-10, 6, 20, 14);
      break;
    }
    case 'mushroom': {
      ctx.fillStyle = '#f1e4c6';
      ctx.fillRect(-10, 0, 20, 18);
      ctx.strokeRect(-10, 0, 20, 18);
      ctx.fillStyle = '#d94848';
      ctx.beginPath();
      ctx.arc(0, 1, 21, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff4d6';
      ctx.beginPath();
      ctx.arc(-8, -8, 4, 0, Math.PI * 2);
      ctx.arc(7, -10, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bat': {
      ctx.fillStyle = '#6c3bb8';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-26, -12);
      ctx.lineTo(-20, 8);
      ctx.lineTo(-8, 4);
      ctx.lineTo(0, 8);
      ctx.lineTo(8, 4);
      ctx.lineTo(20, 8);
      ctx.lineTo(26, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b1d66';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'skeleton': {
      ctx.fillStyle = '#ece9df';
      ctx.beginPath();
      ctx.arc(0, -8, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7e8899';
      ctx.beginPath();
      ctx.arc(0, -11, 14, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#636d7d';
      ctx.fillRect(-11, 5, 22, 16);
      ctx.strokeRect(-11, 5, 22, 16);
      break;
    }
    case 'frost_wolf': {
      ctx.fillStyle = '#b9e7ff';
      ctx.beginPath();
      ctx.ellipse(0, 4, 21, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'magma_golem': {
      ctx.fillStyle = '#3a2b2e';
      ctx.beginPath();
      ctx.roundRect(-20, -20, 40, 38, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ff6b1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(0, 2);
      ctx.lineTo(12, -8);
      ctx.moveTo(-8, 12);
      ctx.lineTo(8, 6);
      ctx.stroke();
      break;
    }
    case 'clown_astronaut': {
      ctx.fillStyle = '#eaf4ff';
      ctx.beginPath();
      ctx.arc(0, -6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(-12, 8, 24, 14);
      ctx.strokeRect(-12, 8, 24, 14);
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'hotdog_dog': {
      ctx.fillStyle = '#f2b857';
      ctx.beginPath();
      ctx.roundRect(-22, -8, 44, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b8432e';
      ctx.beginPath();
      ctx.roundRect(-24, -4, 48, 11, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 1);
      ctx.lineTo(-6, -2);
      ctx.lineTo(2, 3);
      ctx.lineTo(10, -2);
      ctx.lineTo(16, 2);
      ctx.stroke();
      break;
    }
  }

  ctx.fillStyle = blasted ? '#ffffff' : '#ff3b3b';
  ctx.strokeStyle = '#11131d';
  ctx.lineWidth = 2;
  if (blasted) {
    for (const ex of [-5, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3, -5);
      ctx.lineTo(ex + 3, 1);
      ctx.moveTo(ex + 3, -5);
      ctx.lineTo(ex - 3, 1);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(-5, -2, 2.6, 0, Math.PI * 2);
    ctx.arc(5, -2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
