import { GameDifficulty } from "#enums/game-difficulty";

/** Single source of truth for ordinary enemy-level difficulty multipliers. */
export function getEnemyDifficultyLevelMultiplier(difficulty: GameDifficulty): number {
  switch (difficulty) {
    case GameDifficulty.EASY: return 0.5;
    case GameDifficulty.HARD: return 1.25;
    case GameDifficulty.EXTREME: return 1.5;
    default: return 1;
  }
}

/** The uncapped sentinel used by getMaxExpLevel must not become a real level. */
export function isFiniteEnemyLevelCap(cap: number | undefined): cap is number {
  return typeof cap === "number" && Number.isSafeInteger(cap) && cap >= 1 && cap < Number.MAX_SAFE_INTEGER;
}

export interface AdaptiveEnemyLevelTarget {
  highestPlayerLevel: number;
  multiplier: number;
  average: number;
  /** Hard upper bound for ordinary slots, including fixed/scripted enemies. */
  maximumLevel?: number;
}

/** Player-relative target; ordinary encounters also retain their wave-based floor. */
export function getAdaptiveEnemyLevelTarget(
  playerLevels: readonly number[],
  difficulty: GameDifficulty,
  kecleonTheft = false,
  levelCap?: number,
): AdaptiveEnemyLevelTarget | null {
  const ordinary = difficulty === GameDifficulty.NORMAL
    || difficulty === GameDifficulty.HARD || difficulty === GameDifficulty.EXTREME;
  const multiplier = !ordinary ? 0
    : kecleonTheft
      ? difficulty === GameDifficulty.NORMAL ? 10 : difficulty === GameDifficulty.HARD ? 100 : 1000
      : getEnemyDifficultyLevelMultiplier(difficulty);
  if (!multiplier) return null; // EASY/unknown: preserve legacy rules.
  const valid = playerLevels.filter(level => Number.isFinite(level) && level >= 1);
  if (!valid.length) return null;
  const highestPlayerLevel = Math.max(...valid);
  const average = Math.max(1, Math.floor(highestPlayerLevel * multiplier));
  if (!Number.isSafeInteger(average)) return null;
  const maximumLevel = !kecleonTheft && isFiniteEnemyLevelCap(levelCap)
    ? Math.max(1, Math.floor(Math.max(highestPlayerLevel, levelCap) * multiplier))
    : undefined;
  if (maximumLevel !== undefined && !Number.isSafeInteger(maximumLevel)) return null;
  return maximumLevel === undefined
    ? { highestPlayerLevel, multiplier, average }
    : { highestPlayerLevel, multiplier, average, maximumLevel };
}

/**
 * Distribute an exact integer total to preserve a party's prior relative
 * strength order, with each level >= 1. A half-level mean is attainable when
 * the party size is even; otherwise round the total to the nearest integer.
 * Weights are not difficulty multipliers, and their absolute scale is ignored.
 */
export function distributeAdaptiveEnemyLevels(
  weights: readonly number[],
  average: number,
): number[] | null {
  const count = weights.length;
  if (!count || !Number.isFinite(average) || average < 1) return null;
  const total = Math.max(count, Math.round(average * count));
  if (!Number.isSafeInteger(total)) return null;
  const clean = weights.map(w => Number.isFinite(w) && w > 0 ? w : 1);
  const maxWeight = Math.max(...clean);
  const relative = clean.map(w => w / maxWeight);
  const sum = relative.reduce((a, b) => a + b, 0);
  const quotas = relative.map(w => 1 + (total - count) * (w / sum));
  const levels = quotas.map(q => Math.floor(q));
  const remaining = total - levels.reduce((a, b) => a + b, 0);
  if (remaining < 0 || remaining > count) return null;
  const order = quotas.map((q, i) => ({ i, remainder: q - levels[i], weight: clean[i] }))
    .sort((a, b) => b.remainder - a.remainder || b.weight - a.weight || a.i - b.i);
  for (let i = 0; i < remaining; i++) levels[order[i].i]++;
  return levels;
}

/**
 * Preserve each legacy wave-level slot as a minimum within the encounter
 * ceiling, while raising the party average to the player-relative target.
 * Allocate only the extra levels using the original party-strength weights.
 * No extra difficulty multiplier is applied to either input.
 */
export function distributeAdaptiveEnemyLevelsWithFloor(
  weights: readonly number[],
  average: number,
  waveLevels: readonly number[],
  maximumLevel?: number,
): number[] | null {
  if (!weights.length || waveLevels.length !== weights.length || !Number.isFinite(average) || average < 1) return null;
  const ceiling = maximumLevel ?? Number.MAX_SAFE_INTEGER;
  if (!Number.isSafeInteger(ceiling) || ceiling < 1) return null;
  if (!waveLevels.every(Number.isFinite)) return null;
  const floors = waveLevels.map(level => Math.min(ceiling, Math.max(1, Math.floor(level))));
  if (!floors.every(Number.isSafeInteger)) return null;
  const floorTotal = floors.reduce((sum, level) => sum + level, 0);
  const targetTotal = Math.round(Math.min(average, ceiling) * floors.length);
  if (!Number.isSafeInteger(floorTotal) || !Number.isSafeInteger(targetTotal)) return null;
  if (floorTotal >= targetTotal) return floors;

  // Spread only the missing levels. Reallocate points that hit a capped slot.
  // Each pass either finishes the distribution or saturates at least one slot.
  let extra = targetTotal - floorTotal;
  const levels = [...floors];
  while (extra > 0) {
    const active = levels.map((level, i) => level < ceiling ? i : -1).filter(i => i >= 0);
    if (!active.length) break;
    const distribution = distributeAdaptiveEnemyLevels(
      active.map(i => weights[i]), (extra + active.length) / active.length,
    );
    if (!distribution) return null;
    let allocated = 0;
    active.forEach((i, j) => {
      const added = Math.min(ceiling - levels[i], distribution[j] - 1, extra - allocated);
      levels[i] += added;
      allocated += added;
    });
    if (!allocated) return null;
    extra -= allocated;
  }
  return extra === 0 ? levels : null;
}
