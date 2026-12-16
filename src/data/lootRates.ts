import type { ItemDef, MobKind } from '../sim/types';

export const MOB_EQUIP_DROP_CHANCE = 0.01;
export const BOSS_EQUIP_DROP_CHANCE = 0.05;
export const MOB_SIGMA_TRACE_CHANCE = 0.0025;
export const BOSS_SIGMA_TRACE_CHANCE = 0.02;
export const MOB_MATERIAL_DROP_CHANCE = 0.1;
export const MAIN_QUEST_DROP_CHANCE = 0.15;

export const MAIN_QUEST_DROP_ITEMS: ReadonlySet<string> = new Set<string>([
  'spore_cap',
  'wolf_fang',
  'molten_core',
  'hot_cocoa',
  'molt_plate',
  'seer_lens',
  'dial_filament',
  'shadow_scale',
  'plasma_cell',
  'star_antler_shard',
  'jester_visor',
  'hotdog_lance_tip',
  'hotdog_relish_scale',
]);

export const BOSS_MOB_KINDS: ReadonlySet<MobKind> = new Set<MobKind>([
  'ignis_rex',
  'cloud_colossus',
  'kilnmaster',
  'bell_keeper',
  'pearl_regent',
  'last_astronomer',
  'xenon_octopus',
  'frank_king',
  'wave_ape','rimebound_yaroslav',
]);

const BOSS_TROPHY_MATERIALS = new Set<string>([
  'ignis_heart',
  'stormheart_core',
  'regent_seal',
  'zenith_key',
  'xenon_octopus_ink',
  'frank_crown_shard',
]);

export interface LootRule {
  itemId: string;
  chance: number;
}

export function normalizeMobLootTables(
  tables: Record<MobKind, LootRule[]>,
  expansionLoot: Partial<Record<MobKind, LootRule[]>>,
  itemById: Readonly<Record<string, ItemDef>>,
): void {
  for (const [kind, extra] of Object.entries(expansionLoot) as Array<[MobKind, LootRule[]]>) {
    tables[kind] = [...tables[kind], ...extra];
  }
  for (const kind of Object.keys(tables) as MobKind[]) {
    if (kind === 'healing_pillar') continue;
    const isBoss = BOSS_MOB_KINDS.has(kind);
    const traceChance = isBoss ? BOSS_SIGMA_TRACE_CHANCE : MOB_SIGMA_TRACE_CHANCE;
    let hasTrace = false;
    tables[kind] = tables[kind].map((rule) => {
      if (rule.itemId === 'sigma_trace') {
        hasTrace = true;
        return { itemId: 'sigma_trace', chance: traceChance };
      }
      const item = itemById[rule.itemId];
      if (!item) return rule;
      if (MAIN_QUEST_DROP_ITEMS.has(rule.itemId)) {
        return { itemId: rule.itemId, chance: MAIN_QUEST_DROP_CHANCE };
      }
      if (item.category === 'equipment') {
        return { itemId: rule.itemId, chance: isBoss ? BOSS_EQUIP_DROP_CHANCE : MOB_EQUIP_DROP_CHANCE };
      }
      if (item.category === 'material') {
        if (isBoss && BOSS_TROPHY_MATERIALS.has(item.id)) return rule;
        return { itemId: rule.itemId, chance: MOB_MATERIAL_DROP_CHANCE };
      }
      return rule;
    });
    if (!hasTrace) {
      tables[kind].push({ itemId: 'sigma_trace', chance: traceChance });
    }
  }
}
