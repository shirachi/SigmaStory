export const BOSS_RESPAWN_SECONDS = 300;
export const MINI_BOSS_XP_MULT = 4;
export const BOSS_XP_MULT = 10;

const KILL_BRACKETS: ReadonlyArray<readonly [start: number, end: number, kStart: number, kEnd: number]> = [
  [1, 10, 40, 47],
  [11, 20, 48, 56],
  [21, 30, 56, 64],
  [31, 40, 64, 72],
  [41, 50, 73, 80],
  [51, 60, 81, 88],
  [61, 70, 89, 96],
  [71, 80, 97, 104],
  [81, 90, 105, 112],
  [91, 99, 113, 120],
];

export const MAIN_QUEST_XP_BY_BRACKET: readonly number[] = [
  800,
  2750,
  6000,
  10800,
  17700,
  26700,
  38200,
  52500,
  70000,
  90000,
];

export const SIDE_QUEST_XP_BY_BRACKET: readonly number[] = [
  150,
  750,
  2000,
  3600,
  5900,
  8900,
  12700,
  17500,
  23300,
  30000,
];

export function levelBracketIndex(level: number): number {
  const clamped = Math.max(1, Math.min(100, Math.floor(level)));
  return Math.min(9, Math.floor((clamped - 1) / 10));
}

export function mobXpForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.floor(0.15 * lv * lv + 5 * lv + 10);
}

export function bossXpForLevel(level: number, multiplier = BOSS_XP_MULT): number {
  return mobXpForLevel(level) * multiplier;
}

export function miniBossXpForLevel(level: number, multiplier = MINI_BOSS_XP_MULT): number {
  return mobXpForLevel(level) * multiplier;
}

export function killsNeededForLevel(level: number): number {
  const lv = Math.max(1, Math.min(99, Math.floor(level)));
  const [start, end, kStart, kEnd] = KILL_BRACKETS[Math.min(9, Math.floor((lv - 1) / 10))];
  return kStart + ((lv - start) / (end - start)) * (kEnd - kStart);
}

export function playerXpForNextLevel(level: number): number {
  const n = Number(level);
  if (n === 0 || n >= 100) return 0;
  if (!Number.isFinite(n) || n < 0) return Number.NaN;
  const lv = Math.floor(n);
  const raw = mobXpForLevel(lv) * killsNeededForLevel(lv);
  if (lv <= 10) return Math.round(raw);
  if (lv === 61) return 77700;
  return Math.floor(raw / 10) * 10;
}

export function mainQuestXpForLevel(level: number): number {
  return MAIN_QUEST_XP_BY_BRACKET[levelBracketIndex(level)];
}

export function sideQuestXpForLevel(level: number): number {
  return SIDE_QUEST_XP_BY_BRACKET[levelBracketIndex(level)];
}
