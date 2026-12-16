import '../styles/9-celebrations.css';
import { rankGuardians } from './rankGuardians';
import { SOCIAL_RANKS } from '../data/items';
const DISPLAY_SECONDS = 4.8;
const FADE_SECONDS = 0.45;
interface RankSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
}

const SPARK_COLORS = ['#ffffff', '#fff3b0', '#ffe066', '#ffb703', '#c8f7dc'] as const;

export class RankCelebration {
  private readonly wrap: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly crestEl: HTMLDivElement;
  private readonly oldEl: HTMLSpanElement;
  private readonly newEl: HTMLSpanElement;
  private readonly starsEl: HTMLDivElement;
  private readonly bonusEl: HTMLDivElement;
  private timer = 0;
  private emitAcc = 0;
  private sparks: RankSpark[] = [];

  constructor(root: HTMLElement) {
    this.wrap = document.createElement('div');
    this.wrap.className = 'rank-celebration-wrap hidden';
    this.wrap.setAttribute('data-role', 'rank-celebration');
    this.wrap.setAttribute('aria-live', 'polite');

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'rank-celebration-canvas';
    this.wrap.appendChild(this.canvas);

    const card = document.createElement('div');
    card.className = 'rank-celebration-card';
    card.innerHTML =
      '<div class="rank-celebration-shimmer"></div>' +
      '<div class="rank-celebration-crest" data-role="rank-crest">✦ RANK PROMOTION ✦</div>' +
      '<div class="rank-celebration-congrats">Congratulations! You have risen in rank!</div>' +
      '<div class="rank-celebration-transition">' +
      '<span class="rank-celebration-old" data-role="rank-old"></span>' +
      '<span class="rank-celebration-arrow">➜</span>' +
      '<span class="rank-celebration-new" data-role="rank-new"></span>' +
      '</div>' +
      '<div class="rank-celebration-stars" data-role="rank-stars"></div>' +
      '<div class="rank-celebration-bonus" data-role="rank-bonus"></div>';
    this.wrap.appendChild(card);
    root.appendChild(this.wrap);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize rank celebration 2D context');
    this.ctx = ctx;
    this.crestEl = card.querySelector('[data-role="rank-crest"]') as HTMLDivElement;
    this.oldEl = card.querySelector('[data-role="rank-old"]') as HTMLSpanElement;
    this.newEl = card.querySelector('[data-role="rank-new"]') as HTMLSpanElement;
    this.starsEl = card.querySelector('[data-role="rank-stars"]') as HTMLDivElement;
    this.bonusEl = card.querySelector('[data-role="rank-bonus"]') as HTMLDivElement;
  }

  show(newRank: string, level: number, previousRank?: string): void {
    const idx = Math.max(0, SOCIAL_RANKS.findIndex((r) => r.name === newRank));
    const entry = SOCIAL_RANKS[idx] ?? SOCIAL_RANKS[0];
    const prevName = previousRank && previousRank !== newRank
      ? previousRank
      : (SOCIAL_RANKS[Math.max(0, idx - 1)]?.name ?? 'Goy Slop');

    this.crestEl.textContent = `✦ RANK PROMOTION · LV.${level} ✦`;
    this.oldEl.textContent = prevName;
    this.newEl.textContent = entry.name.toUpperCase();
    const filled = Math.min(SOCIAL_RANKS.length, idx + 1);
    this.starsEl.textContent = '★'.repeat(filled) + '☆'.repeat(Math.max(0, SOCIAL_RANKS.length - filled));
    this.bonusEl.textContent = `Permanent Rank Bonus: +${entry.bonusAtk} ATK`;

    this.timer = DISPLAY_SECONDS;
    this.emitAcc = 0;
    this.sparks = [];
    this.wrap.classList.remove('hidden');
    void this.wrap.offsetWidth;
    this.wrap.classList.add('visible');
    this.syncSize();
    this.burstSparks(54);
    this.renderSparks();
  }

  update(dt: number): void {
    if (this.timer <= 0) return;
    this.timer = Math.max(0, this.timer - dt);
    if (this.timer <= FADE_SECONDS) {
      this.wrap.classList.remove('visible');
    }
    if (this.timer === 0) {
      this.wrap.classList.add('hidden');
      this.sparks = [];
      return;
    }

    this.emitAcc += dt;
    if (this.timer > FADE_SECONDS + 0.4 && this.emitAcc >= 0.09 && this.sparks.length < 72) {
      this.emitAcc = 0;
      this.burstSparks(4);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 0.14 * dt;
      sp.rot += sp.vRot * dt;
    }

    this.syncSize();
    this.renderSparks();
  }

  private burstSparks(count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.08 + Math.random() * 0.28;
      this.sparks.push({
        x: 0.5 + (Math.random() - 0.5) * 0.24,
        y: 0.5 + (Math.random() - 0.5) * 0.12,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.12,
        size: 4 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 5,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
        life: 0,
        maxLife: 0.9 + Math.random() * 1.15,
      });
    }
  }

  private syncSize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(window.innerWidth * dpr));
    const h = Math.max(200, Math.round(window.innerHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private renderSparks(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.clearRect(0, 0, w, h);
    rankGuardians(ctx,this.crestEl.parentElement!.getBoundingClientRect(),DISPLAY_SECONDS-this.timer,dpr);

    for (const sp of this.sparks) {
      const t = sp.life / sp.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const sx = sp.x * w;
      const sy = sp.y * h;
      const r = sp.size * dpr * (0.65 + 0.35 * Math.sin(t * Math.PI));
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(sx, sy);
      ctx.rotate(sp.rot);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.3, -r * 0.3);
      ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.3, r * 0.3);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.3, r * 0.3);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-r * 0.3, -r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
