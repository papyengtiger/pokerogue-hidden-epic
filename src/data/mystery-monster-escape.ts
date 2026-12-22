import { globalScene } from "#app/global-scene";
import { getGenesisBattlePlan } from "#data/genesis/genesis-battles";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { MarkId } from "#enums/mark-id";
import { GameModes } from "#enums/game-modes";
import { MysteryMonsterId } from "#enums/mystery-monster-id";
import type { MysteryMonster } from "#field/pokemon";

/** Only scripted monster battles, not every fixed trainer battle. */
const THE_OTHER_MONSTER_WAVES = new Set([8, 25, 55, 95, 145, 195]);

/** Named story bosses must also be protected if used in another game mode. */
const IMPORTANT_MYSTERY_MONSTERS = new Set<MysteryMonsterId>([
  MysteryMonsterId.MYSTERIUS,
  MysteryMonsterId.MEW20,
  MysteryMonsterId.AGNOS,
]);

/** A battle-level rule: keep it locked until the whole encounter is resolved. */
export function isImportantMysteryMonsterBattle(): boolean {
  const battle = globalScene.currentBattle;
  if (!battle || (battle as { isPracticeBattle?: boolean }).isPracticeBattle) {
    return false;
  }

  const mode = globalScene.gameMode.modeId;
  const wave = battle.waveIndex;
  if (mode === GameModes.PRACTICE) {
    return false;
  }
  if (mode === GameModes.GENESIS && getGenesisBattlePlan(wave) !== undefined) {
    return true;
  }
  if (mode === GameModes.THEOTHER && THE_OTHER_MONSTER_WAVES.has(wave)) {
    return true;
  }

  // Only the actual awakened Demonstery fight is locked during Mystery Time.
  // Do not lock all Mystery Monsters or an unawakened final floor.
  if (mysteryTimeManager.isMysteryTimeWave(wave)
      && globalScene.getEnemyParty().some(pokemon =>
        pokemon?.isMysteryMonster()
        && (pokemon as MysteryMonster).mysterySpecies.id === MysteryMonsterId.DEMONSTERY
      )) {
    return true;
  }

  // Check the whole roster, not just the current field or a single living boss.
  // A fainted boss or an off-field boss must not unlock the remaining battle.
  return globalScene
    .getEnemyParty()
    .some(
      pokemon =>
        pokemon?.isMysteryMonster() && IMPORTANT_MYSTERY_MONSTERS.has((pokemon as MysteryMonster).mysterySpecies.id),
    );
}

/** The marked Mysterian is always escapable, including traps that block normal Run. */
export function isGuaranteedMysteryTimeEscape(): boolean {
  const battle = globalScene.currentBattle;
  return !!battle && mysteryTimeManager.isMysteryTimeWave(battle.waveIndex)
    && !mysteryTimeManager.shouldSpawnBoss(battle.waveIndex)
    && globalScene.getEnemyField().some(pokemon =>
      pokemon?.isMysteryMonster()
      && (pokemon as MysteryMonster).mysterySpecies.id === MysteryMonsterId.MYSTERIAN
      && pokemon.mark === MarkId.MYSTERY && !pokemon.isFainted()
    );
}
