import { distributeAdaptiveEnemyLevels, distributeAdaptiveEnemyLevelsWithFloor, getAdaptiveEnemyLevelTarget } from "#app/ai/adaptive-level";
import { getLevelTotalExp } from "#data/exp";
import type { GameDifficulty } from "#enums/game-difficulty";
import type { EnemyPokemon } from "#field/pokemon";

interface AdaptiveLevelBattle {
  enemyParty: EnemyPokemon[];
  enemyLevels: number[] | undefined;
  waveIndex: number;
  getWaveLevelFloor?: () => number;
  getAdaptiveLevelCap?: () => number;
}

// Weak references provide a one-time guard for new opponents without adding a
// session field, mutating saved parties, or keeping defeated enemies alive.
const finalizedEnemies = new WeakSet<EnemyPokemon>();

export function markAdaptiveLevelParty(party: readonly EnemyPokemon[]): void {
  for (const enemy of party) if (enemy) finalizedEnemies.add(enemy);
}

/**
 * Fallback for a fresh, fully constructed party (including special encounters
 * that don't use the ordinary generation phase). Level/stats/EXP are updated
 * without regenerating any species, moves, abilities, items or boss bars.
 * Never touch restored or previously finalized enemies.
 */
export function finalizeAdaptiveLevelParty(
  battle: AdaptiveLevelBattle,
  difficulty: GameDifficulty,
  playerLevels: readonly number[],
  plannedLevels?: readonly number[],
  kecleonTheft = false,
): boolean {
  const party = battle.enemyParty;
  if (!party.length || Array.from(party).some(p => !p || p.isPopulatedFromDataSource || finalizedEnemies.has(p))) {
    return false;
  }

  const target = getAdaptiveEnemyLevelTarget(playerLevels, difficulty, kecleonTheft, battle.getAdaptiveLevelCap?.());
  if (!target) return false;
  const hasPlan = plannedLevels?.length === party.length
    && plannedLevels.every(level => Number.isSafeInteger(level) && level >= 1);
  const actual = party.map(p => p.level);
  const waveFloor = battle.getWaveLevelFloor?.() ?? 1;
  const original = battle.enemyLevels?.length === party.length ? battle.enemyLevels : undefined;
  // Scripted and boss bonuses may raise levels within the ordinary ceiling,
  // but cannot bypass it. Kecleon theft keeps its dedicated multiplier.
  const maximum = target.maximumLevel ?? Number.MAX_SAFE_INTEGER;
  const levels = kecleonTheft
    ? (hasPlan ? [...plannedLevels!] : distributeAdaptiveEnemyLevels(actual, target.average))
    : hasPlan
      ? actual.map((level, i) => Math.min(maximum, Math.max(level, plannedLevels![i])))
      : distributeAdaptiveEnemyLevelsWithFloor(actual, target.average, actual.map(
          (level, i) => Math.max(level, original?.[i] ?? 1, waveFloor),
        ), target.maximumLevel);
  if (!levels) return false;

  for (let i = 0; i < party.length; i++) {
    const enemy = party[i];
    const level = levels[i];
    if (enemy.level === level) continue;

    // Preserve the relative HP of pre-built narrative enemies and fainted HP.
    const oldMax = Math.max(1, enemy.getMaxHp());
    const oldHp = Number.isFinite(enemy.hp) ? enemy.hp : oldMax;
    enemy.level = level;
    enemy.exp = getLevelTotalExp(level, enemy.species.growthRate);
    enemy.levelExp = 0;
    enemy.calculateStats();
    const newMax = Math.max(1, enemy.getMaxHp());
    enemy.hp = oldHp <= 0 ? 0 : Math.max(1, Math.min(newMax, Math.round(oldHp / oldMax * newMax)));
    try {
      enemy.initBattleInfo();
      void enemy.updateInfo(true).catch(error => console.warn("[ADAPTIVE_LEVEL_INFO_UPDATE]", error));
    } catch (error) {
      console.warn("[ADAPTIVE_LEVEL_INFO_UPDATE]", error);
    }
  }
  battle.enemyLevels = [...levels];
  markAdaptiveLevelParty(party);
  console.info("[ADAPTIVE_LEVEL_PARTY_FINALIZED]", {
    wave: battle.waveIndex, difficulty, highestPlayerLevel: target.highestPlayerLevel,
    multiplier: target.multiplier, maximumLevel: target.maximumLevel, levels,
    average: levels.reduce((sum, level) => sum + level, 0) / levels.length,
  });
  return true;
}
