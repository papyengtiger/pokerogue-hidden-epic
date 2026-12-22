import { globalScene } from "#app/global-scene";
import { isGenesisStoryWave } from "#data/genesis/genesis-battles";
import { isTheOtherLeagueWave } from "#data/theother/theother-league-waves";
import { GameModes } from "#enums/game-modes";

/** Deterministic story/final/gym protection; never run the random trainer roll here.
 * Ordinary tenth floors may be the END of a chase/Time, but not a new shop/house.
 */
export function isProtectedSideEventWave(wave: number): boolean {
  if (!Number.isInteger(wave) || wave < 1) return true;
  const mode = globalScene.gameMode;
  if (!mode) return true;
  const id = mode.modeId;

  // Retain the existing stricter classic/Challenge rule (also HARD extension).
  if (mode.isClassic && wave >= 180) return true;
  if (id === GameModes.THEOTHER && wave >= 291) return true;
  if ((id === GameModes.ANOTHER || id === GameModes.GENESIS) && wave >= 391) return true;

  if (id === GameModes.THEOTHER) {
    if ([8, 25, 55, 95, 145, 195].includes(wave) || isTheOtherLeagueWave(wave)) return true;
    if ((wave >= 191 && wave <= 200) || (wave >= 281 && wave <= 290)) return true;
  }
  if (id === GameModes.GENESIS && isGenesisStoryWave(wave)) return true;
  if (id === GameModes.ANOTHER || id === GameModes.GENESIS) {
    if ((wave >= 191 && wave <= 200) || (wave >= 381 && wave <= 390)) return true;
  }

  if (mode.isWaveFinal(wave) || wave % 50 === 0 || mode.isFixedBattle(wave)) return true;

  // Mirror only the deterministic gym branches of GameMode.isWaveTrainer.
  if (id === GameModes.WEEKLY) return [10, 30, 50, 70, 90, 110, 130, 149].includes(wave);
  if (id === GameModes.MONTHLY) return [30, 50, 70, 90, 110, 130, 150, 170, 192, 194, 196, 198, 199].includes(wave);
  if (mode.hasTrainers && !mode.isDaily && id !== GameModes.TUTORIAL
      && wave % 30 === (globalScene.offsetGym ? 0 : 20)) return true;

  return false;
}

/** Shop/house may never start on a tenth floor, even with forced rolls. */
export function isNewShopOrHouseBlocked(wave: number): boolean {
  return wave % 10 === 0 || isProtectedSideEventWave(wave);
}

/** A multi-floor event stops immediately before the first important floor. */
export function capSideEventEnd(start: number, proposedEnd: number): number {
  if (!Number.isInteger(start) || !Number.isInteger(proposedEnd) || start < 1 || proposedEnd < start) return start - 1;
  // Both managers use a single 10-floor block. Clamp malformed legacy values too.
  const end = Math.min(proposedEnd, Math.floor((start - 1) / 10) * 10 + 10);
  for (let wave = start; wave <= end; wave++) {
    if (isProtectedSideEventWave(wave)) return wave - 1;
  }
  return end;
}

/** ME status belongs to this Battle, not the previous floor's ME. */
export function isMysteryEncounterOnWave(wave: number): boolean {
  const battle = globalScene.currentBattle;
  return !!battle && battle.waveIndex === wave && battle.isBattleMysteryEncounter();
}
