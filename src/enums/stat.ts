import type { Negate } from "#types/type-helpers";
import type { IntClosedRange } from "type-fest";

/** Enum that comprises all possible stat-related attributes, in-battle and permanent, of a Pokemon. */
export enum Stat {
  /** Hit Points */
  HP = 0,
  /** Attack */
  ATK,
  /** Defense */
  DEF,
  /** Special Attack */
  SPATK,
  /** Special Defense */
  SPDEF,
  /** Speed */
  SPD,
  /** Accuracy */
  ACC,
  /** Evasiveness */
  EVA,
}

/** A constant array comprised of the {@linkcode Stat} values that make up {@linkcode PermanentStat}. */
export const PERMANENT_STATS = [Stat.HP, Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD] as const;
/** Type used to describe the core, permanent stats of a Pokemon. */
export type PermanentStat = (typeof PERMANENT_STATS)[number];

/** A constant array comprised of the {@linkcode Stat} values that make up {@linkcode EFfectiveStat}. */
export const EFFECTIVE_STATS = [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD] as const;
/** Type used to describe the intersection of core stats and stats that have stages in battle. */
export type EffectiveStat = (typeof EFFECTIVE_STATS)[number];

/** A constant array comprised of {@linkcode Stat} the values that make up {@linkcode BattleStat}. */
export const BATTLE_STATS = [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD, Stat.ACC, Stat.EVA] as const;
/** Type used to describe the stats that have stages which can be incremented and decremented in battle. */
export type BattleStat = (typeof BATTLE_STATS)[number];

/** Check runtime input before indexing a Pokémon's stat-stage array. */
export function isBattleStat(stat: unknown): stat is BattleStat {
  return typeof stat === "number" && (BATTLE_STATS as readonly number[]).includes(stat);
}

/** A constant array comprised of {@linkcode Stat} the values that make up {@linkcode TempBattleStat}. */
export const TEMP_BATTLE_STATS = [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD, Stat.ACC] as const;
/** Type used to describe the stats that have X item (`TEMP_STAT_STAGE_BOOSTER`) equivalents. */
export type TempBattleStat = (typeof TEMP_BATTLE_STATS)[number];

/** Union type representing the possible values of a single stat stage. */
export type StatStage = IntClosedRange<0, 6> | Negate<IntClosedRange<0, 6>>;

/**
 * Provides the translation key corresponding to the amount of stat stages and whether those stat stages
 * are positive or negative.
 * @param stages the amount of stages
 * @param isIncrease dictates a negative (`false`) or a positive (`true`) stat stage change
 * @returns the translation key fitting the conditions described by {@linkcode stages} and {@linkcode isIncrease}
 */
export function getStatStageChangeDescriptionKey(stages: number, isIncrease: boolean) {
  if (stages === 1) {
    return isIncrease ? "battle:statRose" : "battle:statFell";
  }
  if (stages === 2) {
    return isIncrease ? "battle:statSharplyRose" : "battle:statHarshlyFell";
  }
  if (stages > 2 && stages <= 6) {
    return isIncrease ? "battle:statRoseDrastically" : "battle:statSeverelyFell";
  }
  return isIncrease ? "battle:statWontGoAnyHigher" : "battle:statWontGoAnyLower";
}

/**
 * Provides the translation key corresponding to a given stat which can be translated into its full name.
 * @param stat the {@linkcode Stat} to be translated
 * @returns the translation key corresponding to the given {@linkcode Stat}
 */
export function getStatKey(stat: Stat) {
  const name = typeof stat === "number" ? Stat[stat] : undefined;
  if (typeof name !== "string") {
    console.warn("[Stat] Invalid stat translation request", { stat, stack: new Error().stack });
    // A generic, existing translation is safer than mislabeling the stat or crashing.
    return "battle:stats";
  }
  return `pokemonInfo:stat.${name.toLowerCase()}`;
}

/**
 * Provides the translation key corresponding to a given stat which can be translated into its shortened name.
 * @param stat the {@linkcode Stat} to be translated
 * @returns the translation key corresponding to the given {@linkcode Stat}
 */
export function getShortenedStatKey(stat: PermanentStat) {
  const name = typeof stat === "number" && PERMANENT_STATS.includes(stat) ? Stat[stat] : undefined;
  if (typeof name !== "string") {
    console.warn("[Stat] Invalid shortened stat translation request", { stat, stack: new Error().stack });
    return "battle:stats";
  }
  return `pokemonInfo:stat.${name.toLowerCase()}Shortened`;
}
