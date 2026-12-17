import { globalScene } from "#app/global-scene";
import { GameModes } from "#enums/game-modes";
import { SpeciesId } from "#enums/species-id";
import type { Pokemon } from "#field/pokemon";

/** Only the scripted final encounters are protected; ordinary encounters of these species are unchanged. */
export function isUncatchableStoryFinalBoss(pokemon: Pokemon | null | undefined): boolean {
  const { gameMode, currentBattle } = globalScene;
  if (
    !pokemon
    || pokemon.isMysteryMonster()
    || !gameMode
    || !currentBattle
    || !gameMode.isWaveFinal(currentBattle.waveIndex)
  ) {
    return false;
  }

  const speciesId = pokemon.species.speciesId;
  switch (gameMode.modeId) {
    case GameModes.CLASSIC:
      return speciesId === SpeciesId.ETERNATUS;
    case GameModes.THEOTHER:
      return speciesId === SpeciesId.RAYQUAZA;
    case GameModes.ANOTHER:
      return speciesId === SpeciesId.NECROZMA;
    default:
      return false;
  }
}
