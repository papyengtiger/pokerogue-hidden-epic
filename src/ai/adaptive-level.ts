import { GameDifficulty } from "#enums/game-difficulty";

export interface AdaptiveEnemyLevelTarget {
  highestPlayerLevel: number;
  multiplier: number;
  average: number;
}

/** Player-relative target; ordinary encounters also retain their wave-based floor. */
export function getAdaptiveEnemyLevelTarget(
  playerLevels: readonly number[],
  difficulty: GameDifficulty,
  kecleonTheft = false,
): AdaptiveEnemyLevelTarget | null {
  const multiplier = difficulty === GameDifficulty.NORMAL ? (kecleonTheft ? 10 : 1)
    : difficulty === GameDifficulty.HARD ? (kecleonTheft ? 100 : 1.5)
    : difficulty === GameDifficulty.EXTREME ? (kecleonTheft ? 1000 : 2)
    : 0;
  if (!multiplier) return null; // EASY/unknown: preserve legacy rules.
  const valid = playerLevels.filter(level => Number.isFinite(level) && level >= 1);
  if (!valid.length) return null;
  const highestPlayerLevel = Math.max(...valid);
  const average = highestPlayerLevel * multiplier;
  if (!Number.isFinite(average) || average > Number.MAX_SAFE_INTEGER) return null;
  return { highestPlayerLevel, multiplier, average };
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
 * Preserve each legacy wave-level slot as a minimum, while raising the party
 * average to the original player-relative target when it is higher.
 * Allocate only the extra levels using the original party-strength weights.
 * No extra difficulty multiplier is applied to either input.
 */
export function distributeAdaptiveEnemyLevelsWithFloor(
  weights: readonly number[],
  average: number,
  waveLevels: readonly number[],
): number[] | null {
  if (!weights.length || waveLevels.length !== weights.length || !Number.isFinite(average) || average < 1) return null;
  const floors = waveLevels.map(level => Math.max(1, Math.floor(level)));
  if (!floors.every(Number.isSafeInteger)) return null;
  const floorTotal = floors.reduce((sum, level) => sum + level, 0);
  const targetTotal = Math.round(average * floors.length);
  if (!Number.isSafeInteger(floorTotal) || !Number.isSafeInteger(targetTotal)) return null;
  if (floorTotal >= targetTotal) return floors;
  const extra = targetTotal - floorTotal;
  const distribution = distributeAdaptiveEnemyLevels(weights, (extra + floors.length) / floors.length);
  return distribution?.map((level, i) => floors[i] + level - 1) ?? null;
}
