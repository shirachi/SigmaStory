// The boss health bar, its phase label and the two full-screen boss banners.
import { bossPhaseMarks, bossPhaseName, isBossShielded } from '../sim/bossPhases';
import { MobState } from '../sim/types';
import { TextCache } from './textCache';

export class BossBar {
  private bossFlashTimer = 0;
  private bossPhaseBannerTimer = 0;
  private lastBossKind: MobState['kind'] | null = null;
  private lastBossPhase = -1;
  private lastBossEnraged = false;
  private readonly bossWrap: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly bossHpText: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bossPhaseLabel: HTMLElement;
  private readonly bossTicks: HTMLElement[];
  private readonly bossPhaseBanner: HTMLElement;
  private readonly bossCataclysmBanner: HTMLElement;
  private lastFill = '';
  private readonly text = new TextCache();

  constructor(container: HTMLElement) {
    this.bossWrap = container.querySelector('[data-role="boss-wrap"]')!;
    this.bossName = container.querySelector('[data-role="boss-name"]')!;
    this.bossHpText = container.querySelector('[data-role="boss-hp-text"]')!;
    this.bossFill = container.querySelector('[data-role="boss-fill"]')!;
    this.bossPhaseLabel = container.querySelector('[data-role="boss-phase"]')!;
    this.bossTicks = Array.from(container.querySelectorAll<HTMLElement>('[data-role="boss-tick"]'));
    this.bossPhaseBanner = container.querySelector('[data-role="boss-phase-banner"]')!;
    this.bossCataclysmBanner = container.querySelector('[data-role="boss-cataclysm-banner"]')!;
  }

  /** Shows the bar for the boss being fought, or hides it. */
  update(activeBoss: Readonly<MobState> | null, mobs: readonly Readonly<MobState>[]): void {
    if (activeBoss) {
      this.bossWrap.classList.remove('hidden');
      const pillars=activeBoss.healingTimer===undefined ? 0 : mobs.filter(m=>m.ownerId===activeBoss.id&&m.alive).length;
      this.text.set(this.bossName,`LV.${activeBoss.level} ${activeBoss.name}` + (pillars ? ' · Healing pillars '+pillars : ''));
      this.text.set(this.bossHpText, `${activeBoss.hp} / ${activeBoss.maxHp}`);
      this.updateBossPhaseBar(activeBoss);
    } else {
      this.bossWrap.classList.add('hidden');
    }
  }

  /** Counts the banners down and hides them when their time is up. */
  tickBanners(dt: number): void {
    // Tick Boss Fullscreen Cataclysm Alert Overlay
    if (this.bossFlashTimer > 0) {
      this.bossFlashTimer = Math.max(0, this.bossFlashTimer - dt);
      if (this.bossFlashTimer === 0) {
        this.bossCataclysmBanner.classList.add('hidden');
      }
    }
    if (this.bossPhaseBannerTimer > 0) {
      this.bossPhaseBannerTimer = Math.max(0, this.bossPhaseBannerTimer - dt);
      if (this.bossPhaseBannerTimer === 0) this.bossPhaseBanner.classList.add('hidden');
    }
  }

  /** Phase label, 70/50/30% tick marks and the enrage pulse; every DOM write is diffed. */
  private updateBossPhaseBar(boss: Readonly<MobState>): void {
    const phaseIndex = boss.phaseIndex ?? 0;
    const enraged = Boolean(boss.enraged);
    if (boss.kind !== this.lastBossKind) {
      this.lastBossKind = boss.kind;
      this.lastBossPhase = -1;
      const marks = bossPhaseMarks(boss.kind);
      this.bossTicks.forEach((tick, i) => {
        tick.style.display = i < marks.length ? '' : 'none';
        if (i < marks.length) tick.style.left = `${marks[i] * 100}%`;
      });
    }
    if (phaseIndex !== this.lastBossPhase) {
      this.lastBossPhase = phaseIndex;
      this.bossTicks.forEach((tick, i) => tick.classList.toggle('passed', phaseIndex > i));
    }
    if (enraged !== this.lastBossEnraged) {
      this.lastBossEnraged = enraged;
      this.bossWrap.classList.toggle('enraged', enraged);
    }
    const roar = (boss.phaseTimer ?? 0) > 0 ? ' · ROAR' : '';
    const shell = isBossShielded(boss) ? ' · Shelled' : '';
    this.text.set(this.bossPhaseLabel, `${enraged ? 'ENRAGED · ' : 'Phase · '}${bossPhaseName(boss)}${shell}${roar}`);
    const fill = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
    if (this.lastFill !== fill) {
      this.lastFill = fill;
      this.bossFill.style.transform = fill;
    }
  }

  showBossPhaseBanner(bossName: string, phaseName: string, banner: string, enraged: boolean, final: boolean): void {
    this.bossPhaseBannerTimer = 2.8;
    const card = document.createElement('div');
    card.className = 'boss-phase-card';
    const title = document.createElement('strong');
    title.textContent = phaseName;
    const who = document.createElement('em');
    who.textContent = bossName;
    const detail = document.createElement('span');
    detail.textContent = banner;
    card.append(who, title, detail);
    this.bossPhaseBanner.replaceChildren(card);
    this.bossPhaseBanner.classList.remove('hidden', 'enraged', 'final');
    if (enraged) this.bossPhaseBanner.classList.add('enraged');
    if (final) this.bossPhaseBanner.classList.add('final');
  }

  showBossCataclysmAlert(bossName: string, isBlast: boolean, detail: string): void {
    this.bossFlashTimer = isBlast ? 1.4 : 4.0;
    this.bossCataclysmBanner.classList.remove('hidden', 'warn-mode', 'blast-mode');
    this.bossCataclysmBanner.classList.add(isBlast ? 'blast-mode' : 'warn-mode');
    this.bossCataclysmBanner.innerHTML = `<div class="boss-cataclysm-card"><strong>🐙 ${bossName}</strong><span>${detail}</span></div>`;
  }
}
