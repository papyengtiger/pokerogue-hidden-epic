import { globalScene } from "#app/global-scene";
import { GameDifficulty } from "#enums/game-difficulty";
import { Stat } from "#enums/stat";
import type { Pokemon } from "#field/pokemon";
import { randSeedInt } from "#utils/common";

type EntryBoostStat = Stat.ATK | Stat.DEF | Stat.SPATK | Stat.SPDEF | Stat.SPD;

/** Runtime-only: a new battle object is created when the wave checkpoint is loaded. */
const scheduledEntryBoosts = new WeakMap<object, Set<number>>();

export function isDifficultyEntryBoostEnabled(): boolean {
  const difficulty = globalScene.gameMode.difficulty;
  return difficulty === GameDifficulty.HARD || difficulty === GameDifficulty.EXTREME;
}

/**
 * Queue the usual grouped stat change once per enemy per live battle instance.
 * Loading the wave-start checkpoint recreates the battle, so its entry effects run again.
 */
export function queueDifficultyEntryBoost(
  pokemon: Pokemon,
  count: number,
  stages: number,
): EntryBoostStat[] | undefined {
  const battle = globalScene.currentBattle;
  if (!battle || !isDifficultyEntryBoostEnabled() || pokemon.isPlayer() || pokemon.isFainted() || count < 1) {
    return;
  }

  let scheduled = scheduledEntryBoosts.get(battle);
  if (!scheduled) {
    scheduled = new Set<number>();
    scheduledEntryBoosts.set(battle, scheduled);
  }
  if (scheduled.has(pokemon.id)) {
    return;
  }

  const candidates: EntryBoostStat[] = [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD];
  const selected: EntryBoostStat[] = [];
  if (count >= candidates.length) {
    selected.push(...candidates);
  } else {
    // Use the same run/wave/Pokémon seed on fresh entry and reload; do not consume
    // the main encounter RNG or allow a refresh to reroll the boosted stats.
    globalScene.executeWithSeedOffset(
      () => {
        for (let i = 0; i < count; i++) {
          selected.push(candidates.splice(randSeedInt(candidates.length), 1)[0]);
        }
      },
      0,
      JSON.stringify(["difficulty-entry-boost", globalScene.seed, battle.waveIndex, pokemon.id]),
    );
  }

  // Reserve before queueing to prevent duplicate callbacks, repeat summons and
  // wild/trainer call sites from applying this initial bonus twice in one battle.
  scheduled.add(pokemon.id);
  globalScene.phaseManager.pushNew(
    "StatStageChangePhase",
    pokemon.getBattlerIndex(),
    true,
    selected,
    stages,
    true,
    false, // ignoreAbilities
    true, // canBeCopied
    null, // onChange
    false, // comingFromMirrorArmorUser
    false, // comingFromStickyWeb
    pokemon.id, // expectedPokemonId: never boost a replacement in the same slot
    true, // groupEntryBoost
  );

  return selected;
}
