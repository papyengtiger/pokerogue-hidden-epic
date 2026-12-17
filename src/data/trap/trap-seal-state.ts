import { applyOnGainAbAttrs, applyOnLoseAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { BattlerTagType } from "#enums/battler-tag-type";
import type { MoveId } from "#enums/move-id";
import type { Pokemon } from "#field/pokemon";
import type { TrapSealSave } from "./trap-save-types";

/** Battle-local state: never mutate the original ability, moves or inventory. */
interface SealState {
  sealedPokemon: Set<number>;
  sealedItems: Set<object>;
  sealedMoves: Map<number, MoveId>;
  abilityMasks: Map<boolean, number>;
  itemBannedSides: Set<boolean>;
  shopBanned: boolean;
}
let states = new WeakMap<object, SealState>();
export function resetTrapSealState(): void {
  states = new WeakMap();
}
function getState(create = false): SealState | undefined {
  const battle = globalScene?.currentBattle;
  if (!battle) {
    return undefined;
  }
  let state = states.get(battle);
  if (!state && create) {
    state = {
      sealedPokemon: new Set(),
      sealedItems: new Set(),
      sealedMoves: new Map(),
      abilityMasks: new Map(),
      itemBannedSides: new Set(),
      shopBanned: false,
    };
    states.set(battle, state);
  }
  return state;
}
export function isTrapPokemonSealed(pokemon: Pick<Pokemon, "id">): boolean {
  return getState()?.sealedPokemon.has(pokemon.id) ?? false;
}
export function isTrapItemSealed(item: object): boolean {
  return getState()?.sealedItems.has(item) ?? false;
}
export function isTrapItemBanned(player: boolean): boolean {
  return getState()?.itemBannedSides.has(player) ?? false;
}
export function isTrapAbilitySealed(pokemon: Pick<Pokemon, "isPlayer">, passive = false): boolean {
  const mask = getState()?.abilityMasks.get(pokemon.isPlayer()) ?? 0;
  return !!(mask & (passive ? 2 : 1));
}
export function isTrapShopBanned(): boolean {
  return getState()?.shopBanned ?? false;
}
export function sealTrapPokemon(pokemon: Pokemon): void {
  getState(true)?.sealedPokemon.add(pokemon.id);
}
export function sealTrapItem(item: object): void {
  getState(true)?.sealedItems.add(item);
}
export function banTrapItems(player: boolean): void {
  getState(true)?.itemBannedSides.add(player);
}
export function banTrapShop(): void {
  const state = getState(true);
  if (state) {
    state.shopBanned = true;
  }
}
export function sealTrapAbilities(player: boolean, mask: number): void {
  const state = getState(true);
  if (!state) {
    return;
  }
  const before = state.abilityMasks.get(player) ?? 0;
  const field = player ? globalScene.getPlayerField() : globalScene.getEnemyField();
  // Existing field effects (e.g. Neutralizing Gas) must lose their source before suppression.
  for (const p of field) {
    if (!p?.isOnField() || p.isFainted()) {
      continue;
    }
    for (const passive of [false, true]) {
      const bit = passive ? 2 : 1;
      if (mask & bit && !(before & bit) && p.canApplyAbility(passive)) {
        applyOnLoseAbAttrs({ pokemon: p, passive });
      }
    }
  }
  state.abilityMasks.set(player, before | mask);
}
export function sealTrapMove(pokemon: Pokemon, move: MoveId): void {
  getState(true)?.sealedMoves.set(pokemon.id, move);
  restoreTrapMoveSeal(pokemon);
}
export function restoreTrapMoveSeal(pokemon: Pokemon): void {
  const move = getState()?.sealedMoves.get(pokemon.id);
  if (
    move !== undefined
    && pokemon.isOnField()
    && !pokemon.isFainted()
    && !pokemon.getTag(BattlerTagType.TRAP_MOVE_SEAL)
  ) {
    pokemon.addTag(BattlerTagType.TRAP_MOVE_SEAL, 0, move);
  }
}
/** Combat effects end on this wave; shop restriction lasts through the reward shop. */
export function clearTrapCombatSeals(): void {
  const state = getState();
  const masks = new Map(state?.abilityMasks);
  const recalculate = !!state && (state.sealedItems.size > 0 || state.itemBannedSides.size > 0 || masks.size > 0);
  // A serialized move tag can exist after a reload even without the battle-local map.
  state?.abilityMasks.clear();
  state?.sealedPokemon.clear();
  state?.sealedItems.clear();
  state?.sealedMoves.clear();
  state?.itemBannedSides.clear();
  for (const p of [
    ...globalScene.getPlayerParty(),
    ...globalScene.getCompanionParty(),
    ...globalScene.getEnemyParty(),
  ]) {
    if (!p) {
      continue;
    }
    p.findAndRemoveTags(tag => tag.tagType === BattlerTagType.TRAP_MOVE_SEAL);
    if (recalculate && p.isPlayer() && !p.isFainted()) {
      p.calculateStats();
      if (p.isOnField()) {
        void p.updateInfo(true);
      }
    }
    if (!p.isPlayer() || !p.isOnField() || p.isFainted()) {
      continue;
    }
    const mask = masks.get(true) ?? 0;
    for (const passive of [false, true]) {
      if (mask & (passive ? 2 : 1) && p.canApplyAbility(passive)) {
        applyOnGainAbAttrs({ pokemon: p, passive });
      }
    }
  }
}

export function exportTrapSeals(): TrapSealSave | undefined {
  const s = getState();
  if (!s) {
    return undefined;
  }
  return {
    sealedPokemon: [...s.sealedPokemon],
    sealedMoves: [...s.sealedMoves],
    abilityMasks: [...s.abilityMasks],
    itemBannedSides: [...s.itemBannedSides],
    shopBanned: s.shopBanned,
    sealedItems: [true, false].flatMap(player =>
      globalScene
        .findModifiers(() => true, player)
        .flatMap((item, index) =>
          s.sealedItems.has(item)
            ? [
                {
                  player,
                  index,
                  typeId: item.type.id,
                  className: item.constructor.name,
                  pokemonId: "pokemonId" in item ? Number(item.pokemonId) : undefined,
                },
              ]
            : [],
        ),
    ),
  };
}
export function restoreTrapSeals(saved?: TrapSealSave): void {
  if (
    !saved
    || !Array.isArray(saved.sealedPokemon)
    || !Array.isArray(saved.sealedItems)
    || !Array.isArray(saved.sealedMoves)
    || !Array.isArray(saved.abilityMasks)
    || !Array.isArray(saved.itemBannedSides)
  ) {
    return;
  }
  const s = getState(true);
  if (!s) {
    return;
  }
  const party = [
    ...globalScene.getPlayerParty(),
    ...globalScene.getCompanionParty(),
    ...globalScene.getEnemyParty(),
  ].filter(Boolean);
  const ids = new Set(party.map(p => p.id));
  const candidateIds = new Set(saved.sealedPokemon.filter(id => ids.has(id)));
  // A malformed/stale snapshot must never seal every usable Pokemon of either side.
  for (const player of [true, false]) {
    const side = party.filter(p => p.isPlayer() === player && !p.isFainted() && (!player || p.isAllowedInBattle()));
    if (side.some(p => !candidateIds.has(p.id))) {
      for (const p of side) {
        if (candidateIds.has(p.id)) {
          s.sealedPokemon.add(p.id);
        }
      }
    }
  }
  for (const pair of saved.sealedMoves) {
    if (Array.isArray(pair) && ids.has(pair[0]) && Number.isInteger(pair[1])) {
      s.sealedMoves.set(pair[0], pair[1]);
    }
  }
  for (const pair of saved.abilityMasks) {
    if (Array.isArray(pair) && typeof pair[0] === "boolean" && [1, 2, 3].includes(pair[1])) {
      s.abilityMasks.set(pair[0], pair[1]);
    }
  }
  for (const player of saved.itemBannedSides) {
    if (typeof player === "boolean") {
      s.itemBannedSides.add(player);
    }
  }
  s.shopBanned = saved.shopBanned === true;
  for (const savedItem of saved.sealedItems) {
    if (!savedItem || typeof savedItem.player !== "boolean" || !Number.isInteger(savedItem.index)) {
      continue;
    }
    const item = globalScene.findModifiers(() => true, savedItem.player)[savedItem.index];
    if (
      item
      && item.type.id === savedItem.typeId
      && item.constructor.name === savedItem.className
      && ("pokemonId" in item ? Number(item.pokemonId) : undefined) === savedItem.pokemonId
    ) {
      s.sealedItems.add(item);
    }
  }
  // Tags and arena effects are loaded by the existing session loader; don't trigger abilities twice.
}
