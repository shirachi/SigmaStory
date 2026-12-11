// What is affecting the hero: debuff icons above the skill bar, buff chips and the combo counter.
import { skillIconHtml } from '../assets/skillIcons';
import { getActiveClassSkills } from '../data/items';
import { PlayerState } from '../sim/types';

export class StatusEffects {
  private lastBuffHtml = '';
  private lastDebuffSig = '';
  private readonly buffRow: HTMLElement;
  private readonly comboPill: HTMLElement;
  private readonly debuffDock: HTMLElement;

  constructor(container: HTMLElement) {
    this.buffRow = container.querySelector('[data-role="buff-row"]')!;
    this.comboPill = container.querySelector('[data-role="combo-pill"]')!;
    this.debuffDock = container.querySelector('[data-role="debuff-dock"]')!;
  }

  update(player: Readonly<PlayerState>): void {
    // Active Debuff Icons right ABOVE the Skills Bar (1 symbol per debuff + hover tooltip with effect & duration!)
    const activeDebuffs: Array<{
      id: string;
      symbol: string;
      name: string;
      desc: string;
      timeText: string;
      badge: string;
      tone: string;
    }> = [];
    if (player.inLava) {
      activeDebuffs.push({
        id: 'lava',
        symbol: '🌋',
        name: 'Molten Lava',
        desc: 'Submerged in lava! Deals 4% Max HP fire damage every second and slows movement.',
        timeText: 'Active while in lava',
        badge: '4%/s',
        tone: 'lava',
      });
    } else if (player.burnTimer > 0) {
      activeDebuffs.push({
        id: 'burn',
        symbol: '🔥',
        name: 'Burning',
        desc: 'On fire! Deals 0.1%–1.0% Max HP fire damage per second and halts passive HP regen.',
        timeText: `${player.burnTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.burnTimer)}s`,
        tone: 'burn',
      });
    }
    if (player.chillTimer > 0) {
      activeDebuffs.push({
        id: 'chill',
        symbol: '❄',
        name: 'Frostbite Chill',
        desc: 'Chilled to the bone! Movement speed reduced by 22%.',
        timeText: `${player.chillTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.chillTimer)}s`,
        tone: 'chill',
      });
    }
    if (player.poisonTimer > 0) {
      activeDebuffs.push({
        id: 'poison',
        symbol: '☠',
        name: 'Toxic Spores',
        desc: 'Poisoned! Deals 1.5% Max HP venom damage every second.',
        timeText: `${player.poisonTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.poisonTimer)}s`,
        tone: 'poison',
      });
    }
    if (player.shockTimer > 0) {
      activeDebuffs.push({
        id: 'shock',
        symbol: '⚡',
        name: 'Plasma Shock',
        desc: 'Disrupted by alien plasma! Total DEF reduced by 20%.',
        timeText: `${player.shockTimer.toFixed(1)}s remaining`,
        badge: `${Math.ceil(player.shockTimer)}s`,
        tone: 'shock',
      });
    }

    const debuffSig = activeDebuffs.map((d) => `${d.id}:${d.badge}`).join('|');
    if (debuffSig !== this.lastDebuffSig) {
      this.lastDebuffSig = debuffSig;
      this.debuffDock.innerHTML = activeDebuffs
        .map(
          (d) => `
          <div class="debuff-icon-slot tone-${d.tone}" tabindex="0" aria-label="${d.name}: ${d.desc} (${d.timeText})">
            <span class="debuff-symbol">${d.symbol}</span>
            <span class="debuff-timer">${d.badge}</span>
            <div class="debuff-tooltip">
              <div class="debuff-tt-title">${d.symbol} ${d.name}</div>
              <div class="debuff-tt-desc">${d.desc}</div>
              <div class="debuff-tt-time">⏱ ${d.timeText}</div>
            </div>
          </div>
        `,
        )
        .join('');
    }

    // Active Buff Chips (cached so DOM only mutates when timers change!)
    const chips: Array<{ text: string; cls: string }> = [];
    if (player.inWater) chips.push({ text: '🌊 SWIMMING', cls: 'buff-chip swim-chip' });
    if (player.expBuffTimer > 0) chips.push({ text: `2x EXP ${Math.ceil(player.expBuffTimer)}s`, cls: 'buff-chip' });
    if (player.atkBuffTimer > 0) chips.push({ text: `+6 ATK ${Math.ceil(player.atkBuffTimer)}s`, cls: 'buff-chip' });
    if (player.defBuffTimer > 0) chips.push({ text: `+5 DEF ${Math.ceil(player.defBuffTimer)}s`, cls: 'buff-chip' });
    if (player.speedBuffTimer > 0) chips.push({ text: `HASTE ${Math.ceil(player.speedBuffTimer)}s`, cls: 'buff-chip' });
    // Skill buffs carry their skill's pixel icon (data URLs are cached, so this string stays cheap to diff).
    if (player.buffTimer > 0) {
      const roar = getActiveClassSkills(player.className, player.jobTier)[3];
      const icon = skillIconHtml(roar.kind === 'warcry_aoe' ? roar.id : 'w_war_cry', 14, 'buff-chip-icon');
      chips.push({ text: `${icon}AURA ${Math.ceil(player.buffTimer)}s`, cls: 'buff-chip' });
    }
    if (player.guardBuffTimer > 0) chips.push({ text: `${skillIconHtml('w3_iron_bastion', 14, 'buff-chip-icon')}BASTION ${Math.ceil(player.guardBuffTimer)}s`, cls: 'buff-chip' });
    const nextBuffHtml = chips.map((c) => `<span class="${c.cls}">${c.text}</span>`).join('');
    if (nextBuffHtml !== this.lastBuffHtml) {
      this.lastBuffHtml = nextBuffHtml;
      this.buffRow.innerHTML = nextBuffHtml;
    }

    // MapleStory Combo Streak Pill
    if (player.comboCount >= 2) {
      const bonus = Math.min(50, Math.floor(player.comboCount / 3) * 10);
      this.comboPill.classList.remove('hidden');
      this.comboPill.textContent = `⚡ ${player.comboCount}x COMBO${bonus > 0 ? ` (+${bonus}% XP)` : ''}`;
    } else {
      this.comboPill.classList.add('hidden');
    }
  }
}
