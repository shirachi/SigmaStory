// The four skill slots at the bottom of the screen and their cooldowns.
import { skillIconHtml } from '../assets/skillIcons';
import { getActiveClassSkills } from '../data/items';
import { formatKeyCode } from '../input/keybinds';
import { getScaledSkillDamage, isMountCombatLocked, isSkillUnlocked, skillRank } from '../sim/player';
import { skillRankReqLevel } from '../sim/progression';
import { PlayerState } from '../sim/types';
import { HudHost } from './hudHost';

export class SkillDock {
  private lastSkillSig = '';
  private skillSlots: HTMLElement[] = [];
  private skillTimers: HTMLElement[] = [];
  private readonly skillDock: HTMLElement;

  constructor(container: HTMLElement, private readonly host: Pick<HudHost, 'keybinds'>) {
    this.skillDock = container.querySelector('[data-role="skill-dock"]')!;
  }

  /** Rebuilds the slots on the next update even if nothing about the hero changed. */
  invalidate(): void {
    this.lastSkillSig = '';
  }

  update(player: Readonly<PlayerState>): void {
    this.ensureSkillDockBuilt(player);
    const skills = getActiveClassSkills(player.className, player.jobTier);
    for (let i = 0; i < 4; i++) {
      const slotEl = this.skillSlots[i];
      const cdEl = this.skillTimers[i];
      const cd = player.skillCooldowns[i];
      const unlocked = isSkillUnlocked(player, i);
      const enoughMp = player.mp >= skills[i].mpCost;
      slotEl?.classList.toggle('disabled', !unlocked || (!enoughMp && cd <= 0.01));
      if (cdEl) {
        if (unlocked && !isMountCombatLocked(player) && cd > 0.01) {
          cdEl.classList.remove('hidden');
          cdEl.textContent = `${cd.toFixed(1)}s`;
        } else {
          cdEl.classList.add('hidden');
        }
      }
    }
  }

  private ensureSkillDockBuilt(player: Readonly<PlayerState>): void {
    const keySig = `${this.host.keybinds().skill0}_${this.host.keybinds().skill1}_${this.host.keybinds().skill2}_${this.host.keybinds().skill3}`;
    const sig = `${player.className}_${player.jobTier}_${player.level}_${player.bonusAtk}_${player.weaponStars}_${player.skillRanks.join('/')}_${player.stats.str}_${player.stats.dex}_${player.stats.int}_${player.atkBuffTimer > 0}_${player.buffTimer > 0}_${player.activeGearSet}_${player.activeGearSet === 'parallax' && player.mp >= 0.75 * player.maxMp}_${player.activeGearSet === 'nightjar' && !player.grounded}_${isMountCombatLocked(player)}_${keySig}`;
    if (this.lastSkillSig === sig) return;
    this.lastSkillSig = sig;

    const slotHints = [
      `${formatKeyCode(this.host.keybinds().skill0)} / LMB`,
      `${formatKeyCode(this.host.keybinds().skill1)} / RMB`,
      formatKeyCode(this.host.keybinds().skill2),
      formatKeyCode(this.host.keybinds().skill3),
    ];

    const skills = getActiveClassSkills(player.className, player.jobTier);
    const mountLocked = isMountCombatLocked(player);
    this.skillDock.innerHTML = skills
      .map((s) => {
        const unlocked = isSkillUnlocked(player, s.slot);
        const reqLv = skillRankReqLevel(player.jobTier, s.slot);
        const levelOk = player.level >= reqLv;
        const dmg = getScaledSkillDamage(s, player);
        const costTxt = s.mpCost > 0 ? `${s.mpCost}MP · ` : '';
        const linesTxt = s.hitLines && s.hitLines > 1 ? `×${s.hitLines}` : s.shots && s.shots > 1 ? `×${s.shots}` : '';
        const lockedTxt = levelOk ? 'Put a skill point in to unlock' : `Unlocks at Level ${reqLv}`;
        return `
          <div class="pixel-panel skill-slot ${unlocked ? '' : 'locked'} ${mountLocked ? 'mount-locked' : ''} ${s.tier === 2 ? 'tier2-skill' : s.tier === 3 ? 'tier3-skill' : ''}" data-skill-slot="${s.slot}" aria-disabled="${!unlocked || mountLocked}" title="${unlocked ? s.name : `${s.name}: ${lockedTxt}`}">
            <div class="skill-icon" aria-hidden="true">${skillIconHtml(s.id, 32)}${unlocked && !mountLocked ? '' : '<span class="skill-lock-badge">🔒</span>'}</div>
            <div class="skill-meta">
              <span class="skill-title">${s.name} ${unlocked ? `Lv.${skillRank(player, player.jobTier, s.slot)}` : levelOk ? '(Lv.0)' : `(Lv.${reqLv})`}</span>
              <span class="skill-sub">${mountLocked ? 'Locked while mounted' : unlocked ? `${slotHints[s.slot]} · ${costTxt}${dmg.min}-${dmg.max}${linesTxt}` : lockedTxt}</span>
            </div>
            <div class="skill-cd-overlay hidden" data-skill-cd="${s.slot}"></div>
          </div>
        `;
      })
      .join('');
    this.skillSlots = Array.from(this.skillDock.querySelectorAll('[data-skill-slot]'));
    this.skillTimers = Array.from(this.skillDock.querySelectorAll('[data-skill-cd]'));
  }
}
