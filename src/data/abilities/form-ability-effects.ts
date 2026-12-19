import { AbilityId } from "#enums/ability-id";
import { MoveCategory } from "#enums/move-category";
import { SpeciesId } from "#enums/species-id";
import type { Pokemon } from "#field/pokemon";
import type { Move } from "#moves/move";

// Form-changing ability effects are independent of the holder's actual species/form.
const nativeSpecies: Partial<Record<AbilityId, readonly SpeciesId[]>> = {
  [AbilityId.FORECAST]: [SpeciesId.CASTFORM],
  [AbilityId.FLOWER_GIFT]: [SpeciesId.CHERRIM],
  [AbilityId.ZEN_MODE]: [SpeciesId.DARMANITAN, SpeciesId.GALAR_DARMANITAN],
  [AbilityId.STANCE_CHANGE]: [SpeciesId.AEGISLASH],
  [AbilityId.SHIELDS_DOWN]: [SpeciesId.MINIOR],
  [AbilityId.SCHOOLING]: [SpeciesId.WISHIWASHI],
  [AbilityId.DISGUISE]: [SpeciesId.MIMIKYU],
  [AbilityId.POWER_CONSTRUCT]: [SpeciesId.ZYGARDE],
  [AbilityId.GULP_MISSILE]: [SpeciesId.CRAMORANT],
  [AbilityId.ICE_FACE]: [SpeciesId.EISCUE],
  [AbilityId.HUNGER_SWITCH]: [SpeciesId.MORPEKO],
  [AbilityId.ZERO_TO_HERO]: [SpeciesId.PALAFIN],
  [AbilityId.TERA_SHIFT]: [SpeciesId.TERAPAGOS],
};
export function nativeFormHolder(pokemon: Pokemon, ability: AbilityId): boolean {
  return !pokemon.isFusion() && !!nativeSpecies[ability]?.includes(pokemon.species.speciesId);
}

interface FormEffectState {
  stanceOffensive: boolean;
  powerUsed: boolean;
  powerHealPending: boolean;
  hunger: boolean;
  heroActivated: boolean;
  heroReturnPending: boolean;
  disguiseSpent: boolean;
  iceSpent: boolean;
}
const formStates = new WeakMap<object, FormEffectState>();
export function formEffectState(pokemon: Pokemon): FormEffectState {
  const key = pokemon.battleData;
  let state = formStates.get(key);
  if (!state) {
    state = {
      stanceOffensive: false,
      powerUsed: false,
      powerHealPending: false,
      hunger: false,
      heroActivated: false,
      heroReturnPending: false,
      disguiseSpent: false,
      iceSpent: false,
    };
    formStates.set(key, state);
  }
  return state;
}

export function finishPowerHeal(pokemon: Pokemon): void {
  const state = formEffectState(pokemon);
  if (state.powerHealPending && !pokemon.isFainted()) {
    state.powerHealPending = false;
    pokemon.heal(Math.floor(pokemon.getMaxHp() / 2));
  }
}

export function adjustForecastWeatherMultiplier(multiplier: number): number {
  return multiplier > 1 ? 1 + (multiplier - 1) * 2 : multiplier === 0.5 ? 0.25 : multiplier;
}

interface FormMoveState {
  moveId: number;
  ratios: number[];
  hungerTargets: Set<number>;
}
const moveStates = new WeakMap<object, FormMoveState>();
export function beginFormMove(pokemon: Pokemon, move: Move): FormMoveState {
  const state: FormMoveState = { moveId: move.id, ratios: [], hungerTargets: new Set<number>() };
  moveStates.set(pokemon.turnData, state);
  return state;
}
export function formMoveState(pokemon: Pokemon, move: Move): FormMoveState {
  const state = moveStates.get(pokemon.turnData);
  return state?.moveId === move.id ? state : beginFormMove(pokemon, move);
}
export function extraStrikeMultiplier(pokemon: Pokemon, move: Move): number | undefined {
  const state = moveStates.get(pokemon.turnData);
  if (state?.moveId !== move.id) {
    return undefined;
  }
  const remaining = pokemon.turnData.hitsLeft;
  return remaining > 0 && remaining <= state.ratios.length ? state.ratios[state.ratios.length - remaining] : undefined;
}

const originalMoves = new WeakMap<Move, Move>();
export function originalFormMove(move: Move): Move {
  return originalMoves.get(move) ?? move;
}
export function withFormMoveCategory(move: Move, category: MoveCategory): Move {
  const original = originalFormMove(move);
  if (original.category === category) {
    return original;
  }
  // Per-use view; never mutate the shared move definition in allMoves.
  const view = Object.create(original) as Move;
  Object.defineProperty(view, "category", { value: category, configurable: true });
  originalMoves.set(view, original);
  return view;
}
export function zenCategory(pokemon: Pokemon, category: MoveCategory, ignore = false): MoveCategory {
  if (category === MoveCategory.STATUS || ignore || !pokemon.hasAbility(AbilityId.ZEN_MODE)) {
    return category;
  }
  return pokemon.getHpRatio() > 0.5 ? MoveCategory.PHYSICAL : MoveCategory.SPECIAL;
}
