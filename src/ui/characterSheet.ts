import { skillIconHtml } from '../assets/skillIcons';
import { getActiveClassSkills } from '../data/items';
import { formatKeyCode } from '../input/keybinds';
import {
  DOUBLE_JUMP_LEVEL,
  getCdrPercent,
  getEffectiveSkillCooldown,
  getPlayerBaseDamage,
  getScaledSkillDamage,
  getSkillDamagePercent,
  SNAIL_MOUNT_LEVEL,
} from '../sim/player';
import { JOB_TIER_LEVELS, MAX_SKILL_LEVEL, MAX_TIER_SP, skillRankReqLevel } from '../sim/progression';
import { PlayerState, StatAllocation } from '../sim/types';
import { HudHost } from './hudHost';

export class CharacterSheet {
  activeJobTab: 1 | 2 | 3 | 4 = 1;
  private readonly charBody: HTMLElement;

  constructor(container: HTMLElement, private readonly host: Pick<HudHost, 'callbacks' | 'keybinds' | 'refreshSkillDock' | 'setModal'>) {
    this.charBody = container.querySelector('[data-role="char-body"]')!;
  }

  render(player: Readonly<PlayerState>): void {
    const statDefs: Array<[keyof StatAllocation, string, string]> = [
      ['str', 'STR', 'Warrior ATK, +2 Max HP, +DEF'],
      ['dex', 'DEX', 'Archer ATK, +Crit, +Move Speed'],
      ['int', 'INT', 'Mage ATK, +2 Max MP'],
      ['luk', 'LUK', '+Crit Chance & Fortune'],
      ['cdr', 'HST', `Ability Cooldowns: -${getCdrPercent(player.stats.cdr)}% (-2.5% per pt, max -40%)`],
    ];

    const statRows = statDefs
      .map(([key, label, hint]) => {
        const can1 = player.ap >= 1;
        const can5 = player.ap >= 5;
        const can10 = player.ap >= 10;
        return `
        <div class="stat-alloc-row">
          <div>
            <strong>${label}: ${player.stats[key]}</strong>
            <div style="font-size:9px;color:var(--hud-muted);">${hint}</div>
          </div>
          <div class="stat-btn-group">
            <button type="button" class="pixel-btn ${can1 ? 'primary' : ''}" data-add-stat="${key}" data-count="1" ${!can1 ? 'disabled' : ''}>+1</button>
            <button type="button" class="pixel-btn ${can5 ? 'primary' : ''}" data-add-stat="${key}" data-count="5" ${!can5 ? 'disabled' : ''}>+5</button>
            <button type="button" class="pixel-btn ${can10 ? 'primary' : ''}" data-add-stat="${key}" data-count="10" ${!can10 ? 'disabled' : ''}>+10</button>
          </div>
        </div>
      `;
      })
      .join('');

    const jobTabsHtml = `
      <div class="job-tier-tabs" role="tablist" aria-label="Arch Sigma Skill Tiers">
        ${([1, 2, 3, 4] as const)
          .map((t) => {
            const label = t === 1 ? '1st' : t === 2 ? '2nd' : t === 3 ? '3rd' : '4th';
            const unlockLv = JOB_TIER_LEVELS[t - 1];
            const locked = player.level < unlockLv;
            const active = this.activeJobTab === t;
            const equippedMark = player.jobTier === t ? '★' : '';
            return `<button type="button" class="tab-btn job-tab-btn ${active ? 'active' : ''} ${locked ? 'locked' : ''}" data-job-tab="${t}">${equippedMark}${label} <span class="job-tab-lv">Lv.${unlockLv}</span>${locked ? ' 🔒' : ''}</button>`;
          })
          .join('')}
      </div>
    `;

    const doubleJumpUnlocked = player.level >= DOUBLE_JUMP_LEVEL;
    const mountUnlocked = player.level >= SNAIL_MOUNT_LEVEL;
    const mountTransition = player.mountState === 'summoning' || player.mountState === 'dismissing';
    const mobilitySkills = `
      <div class="stat-alloc-row passive-skill-row ${doubleJumpUnlocked ? '' : 'skill-locked-row'}">
        <div><strong>${skillIconHtml('double_jump', 20, doubleJumpUnlocked ? 'skill-row-icon' : 'skill-row-icon greyed')} Double Jump</strong>
          <div class="skill-row-hint">Press ${formatKeyCode(this.host.keybinds().jump)} again in midair.</div></div>
        <span class="skill-level-tag">${doubleJumpUnlocked ? '✓ ' : ''}Lv.${DOUBLE_JUMP_LEVEL}</span>
      </div>
      <div class="stat-alloc-row mount-skill-row ${mountUnlocked ? '' : 'skill-locked-row'}">
        <div><strong>${skillIconHtml('snail_mount', 20, mountUnlocked ? 'skill-row-icon' : 'skill-row-icon greyed')} Giant Snail Mount [${formatKeyCode(this.host.keybinds().mount)}]</strong>
          <div class="skill-row-hint">${mountUnlocked ? '2× move speed · Triple Jump · +50% jump height · Combat locked while riding' : `Unlocks at Level ${SNAIL_MOUNT_LEVEL}`}</div></div>
        <button type="button" class="pixel-btn primary" data-toggle-mount="1" ${!mountUnlocked || mountTransition ? 'disabled' : ''}>${player.mountState === 'riding' ? 'Dismount' : mountUnlocked ? 'Mount' : '🔒'}</button>
      </div>`;
    let skillPaneHtml: string;
    {
      const tier = this.activeJobTab;
      const tierSkills = getActiveClassSkills(player.className,tier);
      const tierReq = JOB_TIER_LEVELS[tier - 1];
      const tierLocked = tier > 1 && player.level < tierReq;
      const ord = (t: number) => (t === 4 ? '4th' : t === 3 ? '3rd' : t === 2 ? '2nd' : '1st');
      const ranks = player.skillRanks[tier - 1];
      const pool = player.tierSp[tier - 1];
      const basicLearned = ranks[0] >= 1;
      const activateBtn = basicLearned
        ? `<button type="button" class="pixel-btn${tier > player.jobTier ? ' primary' : ''}" data-activate-tier="${tier}">${tier > player.jobTier ? `Activate ${ord(tier)} Tier` : `Use ${ord(tier)} Tier`}</button>`
        : `<span class="skill-row-hint">Learn ${tierSkills[0].name} to activate</span>`;
      const tierBanner = tierLocked
        ? `<div class="job-tier-status locked">🔒 ${ord(tier)} Arch Sigma Skills unlock at <strong>Level ${tierReq}</strong> (Current: LV.${player.level})${pool > 0 ? ` · ${pool} SP banked` : ''}</div>`
        : player.jobTier === tier
          ? `<div class="job-tier-status active">${tier === 1 ? '✓' : '⚡'} ${ord(tier)} Arch Sigma Active · Unlocks Lv.${tierReq}${tier > 1 ? ' (Evolved)' : ''}</div>`
          : `<div class="job-tier-status"><span>${ord(tier)} Arch Sigma (Unlocks Lv.${tierReq}) · Active: ${ord(player.jobTier)}</span>${activateBtn}</div>`;
      const spent = ranks.reduce((total, rank) => total + rank, 0);
      const poolLine = `<div class="job-sp-line"><strong>${ord(tier)} Job SP: ${pool}</strong><span>${spent}/${MAX_TIER_SP} points in this tab</span></div>`;

      const skillRows = tierSkills
        .map((s) => {
          const lv = ranks[s.slot];
          const pct = getSkillDamagePercent(s, lv);
          const dmg = getScaledSkillDamage(s, player);
          const cd = getEffectiveSkillCooldown(s, lv, player.stats.cdr);
          const reqLv = skillRankReqLevel(tier, s.slot);
          const levelOk = player.level >= reqLv;
          const learned = levelOk && lv >= 1;
          const room = levelOk && lv < MAX_SKILL_LEVEL;
          const can1 = room && pool >= 1;
          const can5 = room && pool >= 2;
          const can10 = room && pool >= 2;
          const linesTag = s.id==='a4_spire' ? ' ×12 hits ×6 arrows' : s.hitLines && s.hitLines > 1 ? ` ×${s.hitLines} hits` : s.shots && s.shots > 1 ? ` ×${s.shots} shots` : '';
          const rankTag = !levelOk
            ? `<span class="skill-unlock-level">[Lv.${reqLv}]</span>`
            : learned ? `(Lv.${lv}/${MAX_SKILL_LEVEL})` : `<span class="skill-unlock-level">(Lv.0/${MAX_SKILL_LEVEL})</span>`;
          return `
            <div class="stat-alloc-row skill-alloc-row ${learned ? '' : 'skill-locked-row'}">
              <div>
                <strong>${skillIconHtml(s.id, 24, learned ? 'skill-row-icon' : 'skill-row-icon greyed')} ${s.name} ${rankTag}</strong>
                ${levelOk && !learned ? `<div class="skill-learn-hint">Put a skill point in to unlock</div>` : ''}
                <div style="font-size:9px;color:var(--hud-muted);">${pct}% · ${dmg.min}-${dmg.max} dmg${linesTag} · ${s.mpCost} MP · ${cd}s CD</div>
                ${tier >= 3 ? `<div style="font-size:9px;color:var(--hud-muted);">${s.description}</div>` : ''}
              </div>
              <div class="stat-btn-group">
                <button type="button" class="pixel-btn ${can1 ? 'primary' : ''}" data-up-tier="${tier}" data-up-skill="${s.slot}" data-count="1" ${!can1 ? 'disabled' : ''}>+1</button>
                <button type="button" class="pixel-btn ${can5 ? 'primary' : ''}" data-up-tier="${tier}" data-up-skill="${s.slot}" data-count="5" ${!can5 ? 'disabled' : ''}>+5</button>
                <button type="button" class="pixel-btn ${can10 ? 'primary' : ''}" data-up-tier="${tier}" data-up-skill="${s.slot}" data-count="10" ${!can10 ? 'disabled' : ''}>+10</button>
              </div>
            </div>
          `;
        })
        .join('');

      skillPaneHtml = `${tierBanner}${poolLine}${skillRows}`;
    }

    const baseDmg = getPlayerBaseDamage(player);
    this.charBody.innerHTML = `
      <div class="char-top-bar">
        <span style="font-size:11px;color:var(--hud-muted);">LV.${player.level} ${player.className} · Base DMG: <strong>${baseDmg.min}-${baseDmg.max}</strong> · Active: <strong>${player.jobTier === 4 ? '4th' : player.jobTier === 3 ? '3rd' : player.jobTier === 2 ? '2nd' : '1st'} Arch Sigma</strong></span>
        ${jobTabsHtml}
      </div>
      <div class="inv-layout skills-layout">
        <section class="equip-col sheet-section">
          <h2 class="sheet-heading">Ability Points (AP): ${player.ap}</h2>
          ${statRows}
        </section>
        <section class="equip-col sheet-section">
          <h2 class="sheet-heading">Arch Sigma Skills (SP: ${player.tierSp[this.activeJobTab - 1]})</h2>
          ${skillPaneHtml}
          ${this.activeJobTab === 1 ? mobilitySkills : ''}
        </section>
      </div>
    `;

    this.charBody.querySelectorAll('[data-job-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.host.callbacks.onUiClick();
        this.activeJobTab = Number(b.getAttribute('data-job-tab')) as 1 | 2 | 3 | 4;
        this.render(player);
      });
    });
    this.charBody.querySelectorAll('[data-activate-tier]').forEach((b) => {
      b.addEventListener('click', () => {
        const tier = Number(b.getAttribute('data-activate-tier')) as 1 | 2 | 3 | 4;
        this.host.callbacks.onSetJobTier(tier);
        this.host.refreshSkillDock();
        this.render(player);
      });
    });
    this.charBody.querySelectorAll('[data-add-stat]').forEach((b) => {
      b.addEventListener('click', () => {
        const count = Number(b.getAttribute('data-count') || '1');
        this.host.callbacks.onAllocateStat(b.getAttribute('data-add-stat') as keyof StatAllocation, count);
        this.render(player);
      });
    });
    this.charBody.querySelectorAll('[data-up-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        const count = Number(b.getAttribute('data-count') || '1');
        const tier = Number(b.getAttribute('data-up-tier') || '1') as 1 | 2 | 3 | 4;
        this.host.callbacks.onUpgradeSkill(tier, Number(b.getAttribute('data-up-skill')) as 0 | 1 | 2 | 3, count);
        this.host.refreshSkillDock();
        this.render(player);
      });
    });
    this.charBody.querySelector('[data-toggle-mount]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      this.host.callbacks.onToggleMount();
      this.host.setModal(null);
    });
  }
}
