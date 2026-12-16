import { itemIconHtml } from '../assets/itemIcons';
import { equippedSets, itemGearSet } from '../data/frontierGear';
import { ITEM_BY_ID } from '../data/items';
import { equipTargetSlot, RING_SLOTS } from '../sim/gearSlots';
import { isItemEquipped, recalcPlayerDerivedStats } from '../sim/player';
import { ItemDef, ItemStats, PlayerState } from '../sim/types';
function statLabels(stats: ItemStats): string[] {
  const parts: string[] = [];
  if (stats.atk) parts.push(`+${stats.atk} ATK`);
  if (stats.def) parts.push(`+${stats.def} DEF`);
  if (stats.maxHp) parts.push(`+${stats.maxHp} HP`);
  if (stats.maxMp) parts.push(`+${stats.maxMp} MP`);
  if (stats.critChance) parts.push(`+${Math.round(stats.critChance * 100)}% Crit`);
  if (stats.moveSpeed) parts.push(`+${stats.moveSpeed} Spd`);
  return parts;
}
export function setDetails(item: ItemDef, player: Readonly<PlayerState>): string {
  const set = itemGearSet(item.id);
  if (!set) return '';
  const count = equippedSets(player.equipped).get(set) ?? 0;
  return `<div class="item-card-desc"><strong>${set.name} · ${count}/5 equipped</strong><br>
    ${count >= 2 ? '✓' : '◇'} 2 pieces · ${statLabels(set.twoPiece).join(' · ')}<br>
    ${count >= 4 ? '✓' : '◇'} 4 pieces · ${set.fourPiece}</div>`;
}

export function buildStatDiffHtml(item: ItemDef, player: Readonly<PlayerState>): string {
  if (item.category !== 'equipment' || !item.slot) return '';
  if (isItemEquipped(player, item.id)) return '';
  if (item.classReq && item.classReq !== player.className) return '';

  const target = equipTargetSlot(player.equipped, item);
  if (!target) return `<div class="stat-diff-row"><span class="stat-diff-eq">All ${RING_SLOTS.length} ring slots are full · take one off first</span></div>`;
  const eqId = player.equipped[target];
  const eqItem = eqId ? ITEM_BY_ID[eqId] : null;
  const next = item.stats ?? {};
  const cur = eqItem?.stats ?? {};

  const diffs: Array<{ label: string; delta: number; suffix?: string }> = [
    { label: 'ATK', delta: (next.atk ?? 0) - (cur.atk ?? 0) },
    { label: 'DEF', delta: (next.def ?? 0) - (cur.def ?? 0) },
    { label: 'HP', delta: (next.maxHp ?? 0) - (cur.maxHp ?? 0) },
    { label: 'MP', delta: (next.maxMp ?? 0) - (cur.maxMp ?? 0) },
    {
      label: 'Crit',
      delta: Math.round(((next.critChance ?? 0) - (cur.critChance ?? 0)) * 100),
      suffix: '%',
    },
    {
      label: 'Spd',
      delta: Number(((next.moveSpeed ?? 0) - (cur.moveSpeed ?? 0)).toFixed(2)),
    },
  ];

  const chips = diffs
    .filter((d) => Math.abs(d.delta) > 0.001)
    .map((d) => {
      const sign = d.delta > 0 ? '+' : '';
      const cls = d.delta > 0 ? 'stat-diff-pos' : 'stat-diff-neg';
      return `<span class="${cls}">${sign}${d.delta}${d.suffix ?? ''} ${d.label}</span>`;
    });

  if (chips.length === 0) {
    return `<div class="stat-diff-row"><span class="stat-diff-eq">= Same stats as equipped</span></div>`;
  }
  const vsLabel = eqItem ? `vs ${eqItem.name}:` : 'vs Empty:';
  return `<div class="stat-diff-row"><span class="stat-diff-vs">${vsLabel}</span> ${chips.join(' ')}</div>`;
}

function buildEquipBeforeAfterHtml(item: ItemDef, player: Readonly<PlayerState>): string {
  if (item.category !== 'equipment' || !item.slot) {
    const st = item.stats;
    if (item.category === 'consumable') {
      const effects: string[] = [];
      if (st?.healHp) effects.push(`Restores +${st.healHp} HP`);
      if (st?.healMp) effects.push(`Restores +${st.healMp} MP`);
      if (st?.healHpFraction) effects.push(`Restores ${Math.round(st.healHpFraction * 100)}% Max HP`);
      if (st?.healMpFraction) effects.push(`Restores ${Math.round(st.healMpFraction * 100)}% Max MP`);
      if (st?.buffExpMult) effects.push(`${st.buffExpMult}× EXP (${st.buffDuration ?? 60}s)`);
      if (st?.buffAtk) effects.push(`+${st.buffAtk} ATK (${st.buffDuration ?? 45}s)`);
      if (st?.buffDef) effects.push(`+${st.buffDef} DEF (${st.buffDuration ?? 45}s)`);
      if (st?.buffSpeed) effects.push(`+${st.buffSpeed} Speed (${st.buffDuration ?? 45}s)`);
      if (st?.teleportTown) effects.push('Teleports to Havenbrook Town');
      if (st?.scrollChance) effects.push(`${Math.round(st.scrollChance * 100)}% Weapon ★+1 (+${st.scrollAtkBonus ?? 2} ATK)`);
      if (st?.cooldownRelief) effects.push(`-${st.cooldownRelief.seconds}s Skill ${st.cooldownRelief.slot + 1} CD`);
      return `
        <div class="inv-tt-sec-title">Use Effect</div>
        <div class="inv-tt-note">${effects.join('<br>') || item.description}</div>
        <div class="inv-tt-action-hint">Click slot to use</div>
      `;
    }
    if (item.category === 'material') {
      return `
        <div class="inv-tt-sec-title">Loot Value</div>
        <div class="inv-tt-note">Sell at any town shop for <strong style="color:var(--gold);">${item.sellValue}G</strong>.</div>
      `;
    }
    return `
      <div class="inv-tt-sec-title">Quest Item</div>
      <div class="inv-tt-note">Required for NPC quests or collection milestones.</div>
    `;
  }

  if (item.classReq && item.classReq !== player.className) {
    return `
      <div class="inv-tt-sec-title">Before → After</div>
      <div class="inv-tt-note" style="color:var(--danger-ink);">Exclusive to <strong>${item.classReq}</strong>.<br>Cannot be equipped by ${player.className}.</div>
    `;
  }

  const equipped = isItemEquipped(player, item.id);
  const target = equipTargetSlot(player.equipped, item);
  if (!target) {
    return `
      <div class="inv-tt-sec-title">If Equipped (Before → After)</div>
      <div class="inv-tt-note">All ${RING_SLOTS.length} ring slots are full. Click a worn ring on the paperdoll to take it off, then equip this one.</div>
    `;
  }
  const sim: PlayerState = {
    ...player,
    stats: { ...player.stats },
    equipped: { ...player.equipped, [target]: equipped ? null : item.id },
    inventory: player.inventory,
    quests: player.quests,
    skillCooldowns: [...player.skillCooldowns] as [number, number, number, number],
  };
  recalcPlayerDerivedStats(sim);

  const compareRows: Array<{ label: string; before: number; after: number; suffix?: string; decimals?: number }> = [
    { label: 'ATK', before: player.bonusAtk, after: sim.bonusAtk },
    { label: 'DEF', before: player.bonusDef, after: sim.bonusDef },
    { label: 'Max HP', before: player.maxHp, after: sim.maxHp },
    { label: 'Max MP', before: player.maxMp, after: sim.maxMp },
    {
      label: 'Crit',
      before: Math.round(player.critChance * 100),
      after: Math.round(sim.critChance * 100),
      suffix: '%',
    },
    {
      label: 'Speed',
      before: Number((5.4 + player.moveSpeedBonus).toFixed(2)),
      after: Number((5.4 + sim.moveSpeedBonus).toFixed(2)),
      decimals: 2,
    },
  ];

  const changed = compareRows.filter((r) => Math.abs(r.after - r.before) > 0.001);
  const title = equipped ? 'If Unequipped (Before → After)' : 'If Equipped (Before → After)';
  if (changed.length === 0) {
    return `
      <div class="inv-tt-sec-title">${title}</div>
    <div class="gear-pair"><span>${player.equipped[target]?ITEM_BY_ID[player.equipped[target]!]?.name:'Empty'}</span><span>${equipped?'Empty':item.name}</span></div>
      <div class="inv-tt-note">No stat change compared to current gear.</div>
      <div class="inv-tt-action-hint">${equipped ? 'Click to unequip' : `Click to equip (Lv.${item.levelReq})`}</div>
    `;
  }

  const rowsHtml = changed
    .map((r) => {
      const diff = Number((r.after - r.before).toFixed(r.decimals ?? 0));
      const pos = diff > 0;
      const cls = pos ? 'stat-diff-pos' : 'stat-diff-neg';
      const sign = pos ? '+' : '';
      const sfx = r.suffix ?? '';
      return `
        <div class="inv-tt-cmp-row">
          <span class="inv-tt-cmp-label">${r.label}</span>
          <span class="inv-tt-cmp-vals">
            <span class="inv-tt-before">${r.before}${sfx}</span>
            <span class="inv-tt-arrow">→</span>
            <span class="${cls}">${r.after}${sfx} (${sign}${diff}${sfx})</span>
          </span>
        </div>
      `;
    })
    .join('');

  const levelWarn = !equipped && item.levelReq > player.level
    ? `<div class="inv-tt-note" style="color:var(--danger-ink);margin-top:4px;">Requires Lv.${item.levelReq}</div>`
    : '';
  return `
    <div class="inv-tt-sec-title">${title}</div>
    <div class="gear-pair"><span>${player.equipped[target]?ITEM_BY_ID[player.equipped[target]!]?.name:'Empty'}</span><span>${equipped?'Empty':item.name}</span></div>
    <div class="inv-tt-cmp-list">${rowsHtml}</div>
    ${levelWarn}
    <div class="inv-tt-action-hint">${equipped ? 'Click slot to unequip' : 'Click slot to equip'}</div>
  `;
}

export function renderItemTooltipHtml(item: ItemDef, player: Readonly<PlayerState>, qty?: number): string {
  const equipped = isItemEquipped(player, item.id);
  const upgrades=player.inventory.find(e=>e.itemId===item.id)?.upgrades??[];
  const stars=upgrades.length?' ★+'+upgrades.length:'';
  const wrongClass = Boolean(item.classReq && item.classReq !== player.className);
  const badges: string[] = [];
  if (item.slot) badges.push(item.slot.toUpperCase());
  if (item.classReq) {
    badges.push(`<span style="color:${wrongClass ? 'var(--danger-ink)' : 'var(--teal-ink)'};">${item.classReq} Only</span>`);
  }
  if (item.levelReq > 1) badges.push(`Lv.${item.levelReq}+`);
  if (equipped) badges.push(`<span style="color:var(--gold);">★ Equipped</span>`);
  if (qty && qty > 1) badges.push(`Qty ×${qty}`);

  const statList: string[] = [];
  if (item.stats) {
    if (item.stats.atk) statList.push(`<li><span>Attack</span><strong>+${item.stats.atk}</strong></li>`);
    if (item.stats.def) statList.push(`<li><span>Defense</span><strong>+${item.stats.def}</strong></li>`);
    if (item.stats.maxHp) statList.push(`<li><span>Max HP</span><strong>+${item.stats.maxHp}</strong></li>`);
    if (item.stats.maxMp) statList.push(`<li><span>Max MP</span><strong>+${item.stats.maxMp}</strong></li>`);
    if (item.stats.critChance) {
      statList.push(`<li><span>Crit Chance</span><strong>+${Math.round(item.stats.critChance * 100)}%</strong></li>`);
    }
    if (item.stats.moveSpeed) statList.push(`<li><span>Move Speed</span><strong>+${item.stats.moveSpeed}</strong></li>`);
    if (item.stats.healHp) statList.push(`<li><span>Restore HP</span><strong>+${item.stats.healHp}</strong></li>`);
    if (item.stats.healMp) statList.push(`<li><span>Restore MP</span><strong>+${item.stats.healMp}</strong></li>`);
    if (item.stats.healHpFraction) {
      statList.push(`<li><span>Restore HP</span><strong>+${Math.round(item.stats.healHpFraction * 100)}%</strong></li>`);
    }
    if (item.stats.healMpFraction) {
      statList.push(`<li><span>Restore MP</span><strong>+${Math.round(item.stats.healMpFraction * 100)}%</strong></li>`);
    }
    if (item.stats.buffAtk) statList.push(`<li><span>ATK Buff</span><strong>+${item.stats.buffAtk} (${item.stats.buffDuration ?? 45}s)</strong></li>`);
    if (item.stats.buffDef) statList.push(`<li><span>DEF Buff</span><strong>+${item.stats.buffDef} (${item.stats.buffDuration ?? 45}s)</strong></li>`);
    if (item.stats.buffSpeed) statList.push(`<li><span>Speed Buff</span><strong>+${item.stats.buffSpeed} (${item.stats.buffDuration ?? 45}s)</strong></li>`);
    if (item.stats.buffExpMult) statList.push(`<li><span>EXP Multiplier</span><strong>${item.stats.buffExpMult}× (${item.stats.buffDuration ?? 60}s)</strong></li>`);
    if (item.stats.scrollChance) statList.push(`<li><span>Enhance Rate</span><strong>${Math.round(item.stats.scrollChance * 100)}%</strong></li>`);
  }
  if (item.sellValue > 0) {
    statList.push(`<li><span>Sell Price</span><strong style="color:var(--gold);">${item.sellValue}G</strong></li>`);
  }

  const statsUl = statList.length > 0
    ? `<ul class="inv-tt-stat-list">${statList.join('')}</ul>`
    : `<div class="inv-tt-note">No direct stat bonuses.</div>`;

  return `
    <div class="inv-tt-top">
      <div class="inv-tt-icon rarity-${item.rarity}">${itemIconHtml(item, 27)}</div>
      <div class="inv-tt-head">
        <div class="inv-tt-name rarity-text-${item.rarity}">${item.name}${stars}</div>
        <div class="inv-tt-badges">${badges.join(' · ')}</div>
        <div class="inv-tt-desc">${item.description}</div>
      </div>
    </div>
    <div class="inv-tt-split">
      <div class="inv-tt-left">
        <div class="inv-tt-sec-title">Item Stats</div>
        ${statsUl}
        ${upgrades.length?'<div class="inv-tt-note" style="color:var(--teal-ink)">Enhancement · +'+upgrades.reduce((a,b)=>a+b,0)+' ATK<br>Scrolls · +'+upgrades.join(' / +')+'</div>':''}
        ${setDetails(item, player)}
      </div>
      <div class="inv-tt-right">
        ${buildEquipBeforeAfterHtml(item, player)}
      </div>
    </div>
  `;
}

export function positionInvTooltip(invTooltip: HTMLElement, anchorX: number, anchorY: number): void {
  const pad = 14;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rect = invTooltip.getBoundingClientRect();
  const tw = rect.width || 440;
  const th = rect.height || 200;
  let x = anchorX - tw - 18;
  if (x < pad) x = anchorX + 18;
  if (x + tw + pad > vw) x = Math.max(pad, vw - tw - pad);
  let y = anchorY - 24;
  if (y + th + pad > vh) y = Math.max(pad, vh - th - pad);
  if (y < pad) y = pad;
  invTooltip.style.left = `${Math.round(x)}px`;
  invTooltip.style.top = `${Math.round(y)}px`;
}
