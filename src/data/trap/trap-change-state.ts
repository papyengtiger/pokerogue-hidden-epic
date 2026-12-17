import { applyOnGainAbAttrs, applyOnLoseAbAttrs } from "#abilities/apply-ab-attrs";
import { zmovesSpecies } from "#app/data/balance/zmoves";
import { globalScene } from "#app/global-scene";
import { isMaxMove, maxmovesSpecies } from "#balance/trs";
import { allAbilities, allMoves } from "#data/data-lists";
import { AbilityId } from "#enums/ability-id";
import { MoveId } from "#enums/move-id";
import { PokemonType } from "#enums/pokemon-type";
import type { Pokemon } from "#field/pokemon";
import { PokemonMove } from "#moves/pokemon-move";
import { randSeedInt } from "#utils/common";
import type { TrapChangedPokemonSave } from "./trap-save-types";

/** Temporary battle overrides; never write into the Pokemon's permanent data or summonData. */
export interface TrapChange {
  types?: PokemonType[];
  ability?: AbilityId;
  passive?: AbilityId;
  moves?: PokemonMove[];
}
let states = new WeakMap<object, Map<Pokemon, TrapChange>>();
export function resetTrapChangeState(): void {
  states = new WeakMap();
}
function state(create = false): Map<Pokemon, TrapChange> | undefined {
  const battle = globalScene?.currentBattle;
  if (!battle) {
    return undefined;
  }
  let result = states.get(battle);
  if (!result && create) {
    result = new Map();
    states.set(battle, result);
  }
  return result;
}
export function getTrapChange(pokemon: Pokemon): TrapChange | undefined {
  return state()?.get(pokemon);
}

export const TRAP_ORDINARY_TYPES: readonly PokemonType[] = [
  PokemonType.NORMAL,
  PokemonType.FIGHTING,
  PokemonType.FLYING,
  PokemonType.POISON,
  PokemonType.GROUND,
  PokemonType.ROCK,
  PokemonType.BUG,
  PokemonType.GHOST,
  PokemonType.STEEL,
  PokemonType.FIRE,
  PokemonType.WATER,
  PokemonType.GRASS,
  PokemonType.ELECTRIC,
  PokemonType.PSYCHIC,
  PokemonType.ICE,
  PokemonType.DRAGON,
  PokemonType.DARK,
  PokemonType.FAIRY,
];
function pick<T>(pool: readonly T[]): T | undefined {
  return pool.length > 0 ? pool[randSeedInt(pool.length)] : undefined;
}
export function isProtectedTrapType(type: PokemonType): boolean {
  return type === PokemonType.MYSTERY || type === PokemonType.STELLAR;
}
/** The three variants are independent: first, second, both. Second/both can add a secondary type. */
export function rollTrapTypes(original: readonly PokemonType[], variant: number): PokemonType[] | undefined {
  if (original.length === 0 || original.some(isProtectedTrapType) || variant < 1 || variant > 3) {
    return undefined;
  }
  const types = original.slice(0, 2);
  if (variant === 1 || variant === 3) {
    const first = pick(TRAP_ORDINARY_TYPES.filter(t => t !== original[0] && t !== types[1]));
    if (first === undefined) {
      return undefined;
    }
    types[0] = first;
  }
  if (variant === 2 || variant === 3) {
    const second = pick(TRAP_ORDINARY_TYPES.filter(t => t !== original[1] && t !== types[0]));
    if (second === undefined) {
      return undefined;
    }
    types[1] = second;
  }
  return types;
}
export function planTrapTypes(pokemon: Pokemon, variant: number): TrapChange | undefined {
  // Keep special native types and active special Tera types untouched. Do not overwrite Tera data.
  if (pokemon.isMysteryMonster() || (pokemon.isTerastallized && isProtectedTrapType(pokemon.getTeraType()))) {
    return undefined;
  }
  const effective = pokemon.getTypes(false, false);
  if (effective.some(isProtectedTrapType) || pokemon.getTypes(false, false, true).some(isProtectedTrapType)) {
    return undefined;
  }
  const types = rollTrapTypes(effective, variant);
  return types ? { types } : undefined;
}
export function planTrapAbilities(pokemon: Pokemon, variant: number): TrapChange | undefined {
  const oldAbility = pokemon.getAbility();
  const oldPassive = pokemon.hasPassive() ? pokemon.getPassiveAbility() : undefined;
  // Form-bound/non-replaceable abilities and unimplemented entries are not safe random assignments.
  const pool = Object.values(allAbilities).filter(
    a =>
      a
      && a.id !== AbilityId.NONE
      && a.isReplaceable
      && a.isCopiable
      && !a.name?.endsWith(" (N)")
      && (!pokemon.isFusion() || !a.hasAttr("NoFusionAbilityAbAttr")),
  );
  const result: TrapChange = {};
  if ((variant === 1 || variant === 3) && oldAbility?.isReplaceable) {
    result.ability = pick(pool.filter(a => a.id !== oldAbility.id && a.id !== oldPassive?.id))?.id;
  }
  if ((variant === 2 || variant === 3) && oldPassive?.isReplaceable) {
    result.passive = pick(pool.filter(a => a.id !== oldPassive.id && a.id !== (result.ability ?? oldAbility?.id)))?.id;
  }
  return result.ability !== undefined || result.passive !== undefined ? result : undefined;
}
export function planTrapMoves(pokemon: Pokemon): TrapChange | undefined {
  const original = pokemon.getMoveset().filter(m => m && m.moveId !== MoveId.NONE);
  if (original.length === 0) {
    return undefined;
  }
  const genericZ = [
    MoveId.BREAKNECK_BLITZ,
    MoveId.ALL_OUT_PUMMELING,
    MoveId.SUPERSONIC_SKYSTRIKE,
    MoveId.ACID_DOWNPOUR,
    MoveId.TECTONIC_RAGE,
    MoveId.CONTINENTAL_CRUSH,
    MoveId.SAVAGE_SPIN_OUT,
    MoveId.NEVER_ENDING_NIGHTMARE,
    MoveId.CORKSCREW_CRASH,
    MoveId.INFERNO_OVERDRIVE,
    MoveId.HYDRO_VORTEX,
    MoveId.BLOOM_DOOM,
    MoveId.GIGAVOLT_HAVOC,
    MoveId.SHATTERED_PSYCHE,
    MoveId.SUBZERO_SLAMMER,
    MoveId.DEVASTATING_DRAKE,
    MoveId.BLACK_HOLE_ECLIPSE,
    MoveId.TWINKLE_TACKLE,
  ];
  const special = new Set<number>([
    ...Object.keys(maxmovesSpecies).map(Number),
    ...Object.keys(zmovesSpecies).map(Number),
    ...genericZ,
  ]);
  // Include ordinary custom moves, but never temporary Z/Max, Struggle or unimplemented moves.
  const excluded = new Set(original.map(m => m.moveId));
  const pool = Object.values(allMoves).filter(
    m =>
      m
      && m.id !== MoveId.NONE
      && m.id !== MoveId.STRUGGLE
      && m.pp > 0
      && !isMaxMove(m.id)
      && !special.has(m.id)
      && !m.name?.endsWith(" (N)")
      && !excluded.has(m.id),
  );
  const unique = [...new Set(pool.map(m => m.id))];
  if (unique.length < original.length) {
    return undefined;
  }
  const moves: PokemonMove[] = [];
  for (let i = 0; i < original.length; i++) {
    const index = randSeedInt(unique.length);
    moves.push(new PokemonMove(unique.splice(index, 1)[0]));
  }
  return { moves };
}
function changedSlots(change: TrapChange): boolean[] {
  const slots: boolean[] = [];
  if (change.ability !== undefined) {
    slots.push(false);
  }
  if (change.passive !== undefined) {
    slots.push(true);
  }
  return slots;
}
/** Commit a single prepared result. Hooks only run for active Pokemon. */
export function applyTrapChange(pokemon: Pokemon, change: TrapChange): boolean {
  const changes = state(true);
  if (!changes || changes.has(pokemon) || pokemon.isFainted()) {
    return false;
  }
  const active = pokemon.isOnField();
  const slots = changedSlots(change);
  if (active) {
    for (const passive of slots) {
      if (pokemon.canApplyAbility(passive)) {
        applyOnLoseAbAttrs({ pokemon, passive });
      }
    }
  }
  changes.set(pokemon, change);
  if (change.moves) {
    pokemon.getMoveQueue().splice(0);
  }
  if (active) {
    for (const passive of slots) {
      if (pokemon.canApplyAbility(passive)) {
        applyOnGainAbAttrs({ pokemon, passive });
      }
    }
  }
  if (change.types || slots.length > 0) {
    pokemon.calculateStats();
  }
  if (active) {
    void pokemon.updateInfo(true);
  }
  return true;
}
/** Restore without ever replacing permanent moves, PP, abilities, passive unlock or species types. */
export function clearTrapChanges(): void {
  const battle = globalScene?.currentBattle;
  const changes = state();
  if (!battle || !changes?.size) {
    return;
  }
  for (const [pokemon, change] of changes) {
    if (pokemon.isOnField() && !pokemon.isFainted()) {
      for (const passive of changedSlots(change)) {
        if (pokemon.canApplyAbility(passive)) {
          applyOnLoseAbAttrs({ pokemon, passive });
        }
      }
    }
  }
  states.delete(battle);
  for (const [pokemon, change] of changes) {
    // Enemy Pokemon will be destroyed by BattleEndPhase. Restore player/companion effects only.
    if (!pokemon.isPlayer() || pokemon.isFainted()) {
      continue;
    }
    if (change.moves) {
      pokemon.getMoveQueue().splice(0);
    }
    if (pokemon.isOnField()) {
      for (const passive of changedSlots(change)) {
        if (pokemon.canApplyAbility(passive)) {
          applyOnGainAbAttrs({ pokemon, passive });
        }
      }
    }
    if (change.types || changedSlots(change).length > 0) {
      pokemon.calculateStats();
    }
    if (pokemon.isOnField()) {
      void pokemon.updateInfo(true);
    }
  }
}

export function exportTrapChanges(): TrapChangedPokemonSave[] | undefined {
  const changes = state();
  if (!changes?.size) {
    return undefined;
  }
  return [...changes].map(([pokemon, change]) => ({
    pokemonId: pokemon.id,
    types: change.types?.slice(),
    ability: change.ability,
    passive: change.passive,
    moveData: change.moves?.map(m => ({
      moveId: m.moveId,
      ppUsed: m.ppUsed,
      ppUp: m.ppUp,
      maxPpOverride: m.maxPpOverride,
    })),
  }));
}
export function restoreTrapChanges(saved?: TrapChangedPokemonSave[]): Pokemon[] {
  if (!Array.isArray(saved)) {
    return [];
  }
  const changes = state(true);
  if (!changes) {
    return [];
  }
  const party = [
    ...globalScene.getPlayerParty(),
    ...globalScene.getCompanionParty(),
    ...globalScene.getEnemyParty(),
  ].filter(Boolean);
  const restored: Pokemon[] = [];
  for (const entry of saved) {
    if (!entry || !Number.isInteger(entry.pokemonId)) {
      continue;
    }
    const pokemon = party.find(p => p.id === entry.pokemonId);
    if (!pokemon || changes.has(pokemon)) {
      continue;
    }
    const change: TrapChange = {};
    if (
      Array.isArray(entry.types)
      && entry.types.length > 0
      && entry.types.length <= 2
      && entry.types.every(t => TRAP_ORDINARY_TYPES.includes(t))
      && new Set(entry.types).size === entry.types.length
      && !pokemon.isMysteryMonster()
    ) {
      change.types = entry.types.slice();
    }
    if (entry.ability !== undefined && entry.ability !== AbilityId.NONE && allAbilities[entry.ability]) {
      change.ability = entry.ability;
    }
    if (entry.passive !== undefined && entry.passive !== AbilityId.NONE && allAbilities[entry.passive]) {
      change.passive = entry.passive;
    }
    if (
      Array.isArray(entry.moveData)
      && entry.moveData.length > 0
      && entry.moveData.length <= 4
      && entry.moveData.every(
        m =>
          m
          && m.moveId !== MoveId.NONE
          && allMoves[m.moveId]
          && Number.isFinite(m.ppUsed)
          && m.ppUsed >= 0
          && Number.isFinite(m.ppUp)
          && m.ppUp >= 0,
      )
    ) {
      change.moves = entry.moveData.map(m => new PokemonMove(m.moveId, m.ppUsed, m.ppUp, m.maxPpOverride));
    }
    if (Object.keys(change).length > 0) {
      changes.set(pokemon, change);
      restored.push(pokemon);
    }
  }
  return restored;
}
