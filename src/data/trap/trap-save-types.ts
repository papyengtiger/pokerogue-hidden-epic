import type { AbilityId } from "#enums/ability-id";
import type { ArenaTagSide } from "#enums/arena-tag-side";
import type { BiomeId } from "#enums/biome-id";
import type { MoveId } from "#enums/move-id";
import type { PokemonType } from "#enums/pokemon-type";
import type { TrapType } from "#enums/trap-type";
export interface TrapPokemonEffectSave {
  type: TrapType;
  targetSide: ArenaTagSide;
  triggeredIds: number[];
}
export interface TrapSealedItemSave {
  player: boolean;
  index: number;
  typeId: string;
  className: string;
  pokemonId?: number;
}
export interface TrapSealSave {
  sealedPokemon: number[];
  sealedItems: TrapSealedItemSave[];
  sealedMoves: [number, MoveId][];
  abilityMasks: [boolean, number][];
  itemBannedSides: boolean[];
  shopBanned: boolean;
}
export interface TrapChangedPokemonSave {
  pokemonId: number;
  types?: PokemonType[];
  ability?: AbilityId;
  passive?: AbilityId;
  moveData?: { moveId: MoveId; ppUsed: number; ppUp: number; maxPpOverride?: number }[];
}
export interface TrapResolvedSave {
  type: TrapType;
  variant: number;
  targetSide: ArenaTagSide;
  decision: "activated" | "disarmed";
}
export interface TrapSessionSaveData {
  version: 1;
  seed: string;
  wave: number;
  resolved: boolean;
  resolvedTrap?: TrapResolvedSave;
  activeEffect?: TrapPokemonEffectSave;
  seals?: TrapSealSave;
  changes?: TrapChangedPokemonSave[];
  warpDestination?: BiomeId;
}
