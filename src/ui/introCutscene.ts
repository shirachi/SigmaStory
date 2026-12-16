import '../styles/9-celebrations.css';
import { DEFAULT_APPEARANCE, type CharacterAppearance, type PlayerClass } from '../sim/types';
import {
  drawBurstLight,
  drawCutsceneBackdrop,
  drawCutsceneHero,
  drawSigmaShout,
  drawWarningCaption,
  type HeroPose,
} from './introCutsceneArt';
import { drawCutsceneMonster, type CutsceneMonsterKind } from './introCutsceneMonsters';

const DURATION_SECONDS = 10.0;
const CHARGE_START = 3.5;
const BURST_TIME = 5.55;
const AFTERMATH_TIME = 8.35;

interface CutsceneActor {
  kind: CutsceneMonsterKind;
  startX: number;
  startY: number;
  swarmX: number;
  swarmY: number;
  blastVx: number;
  blastVy: number;
  spin: number;
  scale: number;
  phase: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const ROSTER: readonly CutsceneMonsterKind[] = [
  'slime',
  'goblin',
  'mushroom',
  'bat',
  'skeleton',
  'frost_wolf',
  'magma_golem',
  'clown_astronaut',
  'hotdog_dog',
  'slime',
  'goblin',
  'bat',
  'mushroom',
  'skeleton',
];

function buildActors(): CutsceneActor[] {
  return ROSTER.map((kind, i) => {
    const angle = (i / ROSTER.length) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.14);
    const edgeDist = 0.62 + (i % 3) * 0.08;
    const swarmR = 0.095 + (i % 4) * 0.032;
    const speed = 1.45 + (i % 5) * 0.24;
    return {
      kind,
      startX: 0.5 + Math.cos(angle) * edgeDist,
      startY: 0.54 + Math.sin(angle) * edgeDist * 0.62,
      swarmX: 0.5 + Math.cos(angle) * swarmR,
      swarmY: 0.59 + Math.sin(angle) * swarmR * 0.56,
      blastVx: Math.cos(angle) * speed,
      blastVy: Math.sin(angle) * speed - 0.35,
      spin: (i % 2 === 0 ? 1 : -1) * (9 + (i % 4) * 3.5),
      scale: kind === 'magma_golem' ? 1.25 : kind === 'slime' ? 0.92 : 1.04,
      phase: i * 1.17,
    };
  });
}

export class IntroCutscene {
  private readonly overlay: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly onSfx: (sound: string) => void;
  private active = false;
  private elapsed = 0;
  private className: PlayerClass = 'Warrior';
  private appearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private actors: CutsceneActor[] = [];
  private sparks: Spark[] = [];
  private hitCueCount = 0;
  private chargePlayed = false;
  private burstPlayed = false;

  constructor(root: HTMLElement, onSfx: (sound: string) => void) {
    this.onSfx = onSfx;
    this.overlay = document.createElement('div');
    this.overlay.className = 'intro-cutscene-overlay hidden';
    this.overlay.setAttribute('data-modal', 'intro');

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'intro-cutscene-canvas';
    this.overlay.appendChild(this.canvas);

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'intro-cutscene-skip';
    skipBtn.setAttribute('data-btn', 'skip-intro');
    skipBtn.textContent = 'Skip [Esc / Space]';
    skipBtn.addEventListener('click', () => this.finish());
    this.overlay.appendChild(skipBtn);

    root.appendChild(this.overlay);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize cutscene 2D context');
    this.ctx = ctx;

    window.addEventListener('keydown', this.handleKeyDown, true);
  }

  isPlaying(): boolean {
    return this.active;
  }

  start(className: PlayerClass, appearance: CharacterAppearance): void {
    this.className = className;
    this.appearance = { ...appearance };
    this.actors = buildActors();
    this.sparks = [];
    this.elapsed = 0;
    this.hitCueCount = 0;
    this.chargePlayed = false;
    this.burstPlayed = false;
    this.active = true;
    this.overlay.classList.remove('hidden', 'fading-out');
    this.syncSize();
    this.renderFrame(0);
  }

  finish(): void {
    if (!this.active) return;
    this.active = false;
    this.overlay.classList.add('hidden');
    this.overlay.classList.remove('fading-out');
  }

  update(dt: number): void {
    if (!this.active) return;
    this.elapsed += dt;
    if (this.elapsed >= DURATION_SECONDS) {
      this.finish();
      return;
    }
    this.overlay.classList.toggle('fading-out', this.elapsed >= DURATION_SECONDS - 0.55);
    this.triggerAudioCues();
    this.updateSparks(dt);
    this.syncSize();
    this.renderFrame(this.elapsed);
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.active || e.code === 'F3') return;
    if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.finish();
    }
  };

  private triggerAudioCues(): void {
    if (this.elapsed >= 0.9 && this.elapsed < CHARGE_START) {
      const want = Math.min(5, Math.floor((this.elapsed - 0.9) / 0.52) + 1);
      if (want > this.hitCueCount) {
        this.hitCueCount = want;
        this.onSfx('cutscene_ambush');
        this.spawnBurstSparks(0.5, 0.58, 10, '#ff6b6b');
      }
    }
    if (!this.chargePlayed && this.elapsed >= CHARGE_START) {
      this.chargePlayed = true;
      this.onSfx('cutscene_charge');
    }
    if (!this.burstPlayed && this.elapsed >= BURST_TIME) {
      this.burstPlayed = true;
      this.onSfx('cutscene_burst');
      this.spawnBurstSparks(0.5, 0.54, 48, '#ffe066');
      this.spawnBurstSparks(0.5, 0.54, 28, '#ffffff');
    }
  }

  private spawnBurstSparks(nx: number, ny: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.sin(i * 3.1) * 0.25;
      const spd = 0.25 + ((i * 37) % 100) / 100 * 1.1;
      this.sparks.push({
        x: nx,
        y: ny,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + (i % 5) * 1.6,
        color,
        life: 0,
        maxLife: 0.45 + (i % 4) * 0.18,
      });
    }
  }

  private updateSparks(dt: number): void {
    if (this.elapsed >= CHARGE_START && this.elapsed < BURST_TIME && this.sparks.length < 44) {
      const a = this.elapsed * 9.3;
      this.sparks.push({
        x: 0.5 + Math.cos(a) * 0.14,
        y: 0.65,
        vx: -Math.cos(a) * 0.18,
        vy: -0.42 - (this.sparks.length % 3) * 0.12,
        size: 4,
        color: this.sparks.length % 2 === 0 ? '#fff9d6' : '#ffd166',
        life: 0,
        maxLife: 0.55,
      });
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

  private renderFrame(t: number): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const unit = Math.min(w, h) / 680;
    const burstSpan = AFTERMATH_TIME - BURST_TIME;
    const burstPower = t >= BURST_TIME && t < AFTERMATH_TIME ? 1 - (t - BURST_TIME) / burstSpan : 0;

    let shake = 0;
    if (t >= 0.9 && t < CHARGE_START) shake = 5 * unit;
    else if (t >= CHARGE_START && t < BURST_TIME) shake = (3 + (t - CHARGE_START) * 5) * unit;
    else if (t >= BURST_TIME && t < BURST_TIME + 1.1) shake = 18 * unit * (1 - (t - BURST_TIME) / 1.1);

    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(t * 73) * shake, Math.cos(t * 89) * shake * 0.7);
    drawCutsceneBackdrop(ctx, w, h, t, burstPower);

    if (t >= CHARGE_START && t < AFTERMATH_TIME) {
      const dim = t < BURST_TIME ? ((t - CHARGE_START) / (BURST_TIME - CHARGE_START)) * 0.45 : burstPower * 0.25;
      ctx.fillStyle = `rgba(8, 10, 24, ${dim.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    const heroX = w * 0.5;
    const heroY = h * (t >= BURST_TIME && t < AFTERMATH_TIME ? 0.54 : 0.61);
    if (t >= BURST_TIME && t < AFTERMATH_TIME) drawBurstLight(ctx, heroX, heroY, w, h, t - BURST_TIME, burstSpan);

    const pose: HeroPose = t < 0.85 ? 'stand' : t < CHARGE_START ? 'crouch' : t < BURST_TIME ? 'charge' : t < AFTERMATH_TIME ? 'burst' : 'stand';
    const heroScale = (pose === 'burst' ? 1.65 : pose === 'charge' ? 1.38 : 1.25) * unit;
    drawCutsceneHero(ctx, heroX, heroY, heroScale, this.className, this.appearance, pose, t);
    this.drawActors(ctx, w, h, unit, t);
    this.drawSparks(ctx, w, h, unit);

    if (t >= BURST_TIME && t < BURST_TIME + 0.16) {
      ctx.fillStyle = `rgba(255, 253, 232, ${(1 - (t - BURST_TIME) / 0.16).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (t >= BURST_TIME + 0.08 && t < AFTERMATH_TIME + 0.25) drawSigmaShout(ctx, w, h, unit, t - BURST_TIME);
    else if (t < 0.85) drawWarningCaption(ctx, w, h, unit, 'AMBUSHED IN THE WILDS...');
    else if (t >= CHARGE_START + 0.25 && t < BURST_TIME) drawWarningCaption(ctx, w, h, unit, 'A RADIANT TRACE AWAKENS...');

    ctx.restore();
    const enter = Math.min(1, t / 0.45);
    const exit = t > DURATION_SECONDS - 0.8 ? Math.max(0, (DURATION_SECONDS - t) / 0.8) : 1;
    const barH = h * 0.085 * enter * exit;
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  private drawActors(ctx: CanvasRenderingContext2D, w: number, h: number, unit: number, t: number): void {
    for (const actor of this.actors) {
      let ax: number;
      let ay: number;
      let rot = 0;
      const blasted = t >= BURST_TIME;
      if (t < 1.35) {
        const ease = 1 - Math.pow(1 - Math.min(1, t / 1.35), 3);
        ax = (actor.startX + (actor.swarmX - actor.startX) * ease) * w;
        ay = (actor.startY + (actor.swarmY - actor.startY) * ease) * h - Math.abs(Math.sin(t * 9 + actor.phase)) * 18 * unit;
      } else if (t < BURST_TIME) {
        const lunge = Math.sin(t * 11 + actor.phase) * 0.032;
        const pushBack = t >= CHARGE_START ? ((t - CHARGE_START) / (BURST_TIME - CHARGE_START)) * 0.05 : 0;
        const dx = actor.swarmX - 0.5;
        const dy = actor.swarmY - 0.59;
        const d = Math.hypot(dx, dy) || 1;
        ax = (actor.swarmX + (dx / d) * (lunge + pushBack)) * w;
        ay = (actor.swarmY + (dy / d) * (lunge + pushBack)) * h - Math.abs(Math.sin(t * 10 + actor.phase)) * 14 * unit;
        rot = Math.sin(t * 14 + actor.phase) * 0.16;
      } else {
        const bt = t - BURST_TIME;
        ax = (actor.swarmX + actor.blastVx * bt) * w;
        ay = (actor.swarmY + actor.blastVy * bt + 0.55 * bt * bt) * h;
        rot = actor.spin * bt;
      }
      if (ax < -120 || ax > w + 120 || ay < -120 || ay > h + 120) continue;
      drawCutsceneMonster(ctx, actor.kind, ax, ay, actor.scale * unit, rot, blasted);
    }
  }

  private drawSparks(ctx: CanvasRenderingContext2D, w: number, h: number, unit: number): void {
    for (const sp of this.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      const sx = sp.x * w;
      const sy = sp.y * h;
      const r = sp.size * unit;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.lineTo(sx + r * 0.35, sy - r * 0.35);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx + r * 0.35, sy + r * 0.35);
      ctx.lineTo(sx, sy + r);
      ctx.lineTo(sx - r * 0.35, sy + r * 0.35);
      ctx.lineTo(sx - r, sy);
      ctx.lineTo(sx - r * 0.35, sy - r * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
