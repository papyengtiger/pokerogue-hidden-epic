import {
  extraStrikeMultiplier,
  finishPowerHeal,
  formEffectState,
  formMoveState,
  nativeFormHolder,
} from "#abilities/form-ability-effects";
/* biome-ignore-start lint/correctness/noUnusedImports: tsdoc imports */
import type { BattleScene } from "#app/battle-scene";
import type { SpeciesFormChangeRevertWeatherFormTrigger } from "#data/form-change-triggers";
/* biome-ignore-end lint/correctness/noUnusedImports: tsdoc imports */

import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { blocksNonDirectDamage } from "#abilities/block-non-direct-damage"; // 경로 맞게
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import type { EntryHazardTag, SuppressAbilitiesTag } from "#data/arena-tag";
import type { BattlerTag } from "#data/battler-tags";
import { GroundedTag, TrappedTag } from "#data/battler-tags";
import { getBerryEffectFunc } from "#data/berry";
import { allAbilities, allMoves } from "#data/data-lists";
import { SpeciesFormChangeAbilityTrigger, SpeciesFormChangeWeatherTrigger } from "#data/form-change-triggers";
import { Gender } from "#data/gender";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { getPokeballName } from "#data/pokeball";
import { pokemonFormChanges } from "#data/pokemon-forms";
import type { PokemonSpecies } from "#data/pokemon-species";
import { getNonVolatileStatusEffects, getStatusEffectDescriptor, getStatusEffectHealText } from "#data/status-effect";
import { TerrainType } from "#data/terrain";
import { getTypeDamageMultiplier } from "#data/type";
import type { Weather } from "#data/weather";
import { AbilityId } from "#enums/ability-id";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattleSpec } from "#enums/battle-spec";
import { BattleType } from "#enums/battle-type";
import { BattlerIndex } from "#enums/battler-index";
import { BattlerTagLapseType } from "#enums/battler-tag-lapse-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import type { BerryType } from "#enums/berry-type";
import { BiomeId } from "#enums/biome-id";
import { ChallengeType } from "#enums/challenge-type";
import { Command } from "#enums/command";
import { HitResult } from "#enums/hit-result";
import { CommonAnim } from "#enums/move-anims-common";
import { MoveCategory } from "#enums/move-category";
import { MoveFlags } from "#enums/move-flags";
import { MoveFlags2 } from "#enums/move-flags-2";
import { MoveId } from "#enums/move-id";
import { MoveResult } from "#enums/move-result";
import { MoveTarget } from "#enums/move-target";
import { MoveUseMode } from "#enums/move-use-mode";
import { MysteryEncounterMode } from "#enums/mystery-encounter-mode";
import { PokemonAnimType } from "#enums/pokemon-anim-type";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import type { BattleStat, EffectiveStat } from "#enums/stat";
import { BATTLE_STATS, EFFECTIVE_STATS, getStatKey, Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { SwitchType } from "#enums/switch-type";
import { WeatherType } from "#enums/weather-type";
import { BerryUsedEvent } from "#events/battle-scene";
import type { EnemyPokemon, Pokemon } from "#field/pokemon";
import {
  AbilityGuardItemModifier,
  AngeOrbeModifier,
  BerryModifier,
  BoostEnergyModifier,
  CursedRuinModifier,
  HitHealModifier,
  IgnoreWeatherEffectsItemModifier,
  PokemonHeldItemModifier,
  PowerUpDiskModifier,
  PreventExplosionItemModifier,
  RunSuccessModifier,
  SpeciesStatBoosterModifier,
  VictoryBadgeModifier,
} from "#modifiers/modifier";
import { BerryModifierType, ModifierType } from "#modifiers/modifier-type";
import { applyMoveAttrs } from "#moves/apply-attrs";
import type { Move } from "#moves/move";
import { getMoveTargets } from "#moves/move-utils";
import type { PokemonMove } from "#moves/pokemon-move";
import type { StatStageChangePhase } from "#phases/stat-stage-change-phase";
import { questManager } from "#system/quest-manager";
import type {
  AbAttrCondition,
  AbAttrMap,
  AbAttrString,
  PokemonAttackCondition,
  PokemonDefendCondition,
  PokemonStatStageChangeCondition,
} from "#types/ability-types";
import type { Localizable } from "#types/locales";
import type { Closed, Exact } from "#types/type-helpers";
import { applyChallenges } from "#utils/challenge-utils";
import type { Constructor } from "#utils/common";
import {
  BooleanHolder,
  coerceArray,
  NumberHolder,
  randSeedFloat,
  randSeedInt,
  randSeedItem,
  toDmgValue,
} from "#utils/common";
import { groupStatChange } from "#utils/stat-change";
import { toCamelCase } from "#utils/strings";
import i18next from "i18next";

export class Ability implements Localizable {
  public id: AbilityId;

  private nameAppend: string;
  public name: string;
  public description: string;
  public generation: number;
  public readonly postSummonPriority: number;
  public isBypassFaint: boolean;
  public isIgnorable: boolean;
  public isSuppressable = true;
  public isCopiable = true;
  public isReplaceable = true;
  public attrs: AbAttr[];
  public conditions: AbAttrCondition[];

  constructor(id: AbilityId, generation: number, postSummonPriority = 0) {
    this.id = id;

    this.nameAppend = "";
    this.generation = generation;
    this.postSummonPriority = postSummonPriority;
    this.attrs = [];
    this.conditions = [];

    this.localize();
  }

  public get isSwappable(): boolean {
    return this.isCopiable && this.isReplaceable;
  }

  localize(): void {
    const i18nKey = toCamelCase(AbilityId[this.id]);

    this.name = this.id ? `${i18next.t(`ability:${i18nKey}.name`)}${this.nameAppend}` : "";
    this.description = this.id ? (i18next.t(`ability:${i18nKey}.description`) as string) : "";
  }

  /**
   * Get all ability attributes that match `attrType`
   * @param attrType - any attribute that extends {@linkcode AbAttr}
   * @returns Array of attributes that match `attrType`, Empty Array if none match.
   */
  getAttrs<T extends AbAttrString>(attrType: T): AbAttrMap[T][] {
    const targetAttr = AbilityAttrs[attrType];
    if (!targetAttr) {
      return [];
    }
    // TODO: figure out how to remove the `as AbAttrMap[T][]` cast
    return this.attrs.filter((a): a is AbAttrMap[T] => a instanceof targetAttr) as AbAttrMap[T][];
  }

  /**
   * Check if an ability has an attribute that matches `attrType`
   * @param attrType - any attribute that extends {@linkcode AbAttr}
   * @returns true if the ability has attribute `attrType`
   */
  hasAttr<T extends AbAttrString>(attrType: T): boolean {
    const targetAttr = AbilityAttrs[attrType];
    if (!targetAttr) {
      return false;
    }
    return this.attrs.some(attr => attr instanceof targetAttr);
  }

  /**
   * Create a new {@linkcode AbAttr} instance and add it to this {@linkcode Ability}.
   * @param attrType - The constructor of the {@linkcode AbAttr} to create.
   * @param args - The arguments needed to instantiate the given class.
   * @returns `this`
   */
  attr<T extends Constructor<AbAttr>>(AttrType: T, ...args: ConstructorParameters<T>): this {
    const attr = new AttrType(...args);
    this.attrs.push(attr);

    return this;
  }

  /**
   * Create a new {@linkcode AbAttr} instance with the given condition and add it to this {@linkcode Ability}.
   * Checked before all other conditions, and is unique to the individual {@linkcode AbAttr} being created.
   * @param condition - The {@linkcode AbAttrCondition} to add.
   * @param attrType - The constructor of the {@linkcode AbAttr} to create.
   * @param args - The arguments needed to instantiate the given class.
   * @returns `this`
   */
  conditionalAttr<T extends Constructor<AbAttr>>(
    condition: AbAttrCondition,
    attrType: T,
    ...args: ConstructorParameters<T>
  ): this {
    const attr = new attrType(...args);
    attr.addCondition(condition);
    this.attrs.push(attr);

    return this;
  }

  /**
   * Make this ability trigger even if the user faints.
   * @returns `this`
   * @remarks
   * This is also required for abilities to trigger when revived via Reviver Seed.
   */
  bypassFaint(): this {
    this.isBypassFaint = true;
    return this;
  }

  /**
   * Make this ability ignorable by effects like {@linkcode MoveId.SUNSTEEL_STRIKE | Sunsteel Strike} or {@linkcode AbilityId.MOLD_BREAKER | Mold Breaker}.
   * @returns `this`
   */
  ignorable(): this {
    this.isIgnorable = true;
    return this;
  }

  /**
   * Make this ability unsuppressable by effects like {@linkcode MoveId.GASTRO_ACID | Gastro Acid} or {@linkcode AbilityId.NEUTRALIZING_GAS | Neutralizing Gas}.
   * @returns `this`
   */
  unsuppressable(): this {
    this.isSuppressable = false;
    return this;
  }

  /**
   * Make this ability uncopiable by effects like {@linkcode MoveId.ROLE_PLAY | Role Play} or {@linkcode AbilityId.TRACE | Trace}.
   * @returns `this`
   */
  uncopiable(): this {
    this.isCopiable = false;
    return this;
  }

  /**
   * Make this ability unreplaceable by effects like {@linkcode MoveId.SIMPLE_BEAM | Simple Beam} or {@linkcode MoveId.ENTRAINMENT | Entrainment}.
   * @returns `this`
   */
  unreplaceable(): this {
    this.isReplaceable = false;
    return this;
  }

  /**
   * Add a condition for this ability to be applied.
   * Applies to **all** attributes of the given ability.
   * @param condition - The {@linkcode AbAttrCondition} to add
   * @returns `this`
   * @see {@linkcode AbAttr.canApply} for setting conditions per attribute type
   * @see {@linkcode conditionalAttr} for setting individual conditions per attribute instance
   * @todo Review if this is necessary anymore - this is used extremely sparingly
   */
  condition(condition: AbAttrCondition): this {
    this.conditions.push(condition);

    return this;
  }

  /**
   * Mark an ability as partially implemented.
   * Partial abilities are expected to have some of their core functionality implemented, but may lack
   * certain notable features or interactions with other moves or abilities.
   * @returns `this`
   */
  partial(): this {
    this.nameAppend += " (P)";
    return this;
  }

  /**
   * Mark an ability as unimplemented.
   * Unimplemented abilities are ones which have _none_ of their basic functionality enabled.
   * @returns `this`
   */
  unimplemented(): this {
    this.nameAppend += " (N)";
    return this;
  }

  /**
   * Mark an ability as having one or more edge cases.
   * It may lack certain niche interactions with other moves/abilities, but still functions
   * as intended in most cases.
   * Does not show up in game and is solely for internal dev use.
   *
   * When using this, make sure to **document the edge case** (or else this becomes pointless).
   * @returns `this`
   */
  edgeCase(): this {
    return this;
  }
}

/**
 * Base set of parameters passed to every ability attribute's {@linkcode AbAttr.apply | apply} method.
 *
 * Extended by sub-classes to contain additional parameters pertaining to the ability type(s) being triggered.
 */
export interface AbAttrBaseParams {
  /** The pokemon that has the ability being applied */
  readonly pokemon: Pokemon;

  /**
   * Whether the ability's effects are being simulated (for instance, during AI damage calculations).
   *
   * @remarks
   * Used to prevent message flyouts and other effects from being triggered.
   * @defaultValue `false`
   */
  readonly simulated?: boolean;

  /**
   * (For callers of {@linkcode applyAbAttrs}): If provided, **only** apply ability attributes of the passive (true) or active (false).
   *
   * This should almost always be left undefined, as otherwise it will *only* apply attributes of *either* the pokemon's passive (true) or
   * non-passive (false) ability. In almost all cases, you want to apply attributes that are from either.
   *
   * (For implementations of {@linkcode AbAttr}): This will *never* be undefined, and will be `true` if the ability being applied
   * is the pokemon's passive, and `false` otherwise.
   */
  passive?: boolean;
}

export interface AbAttrParamsWithCancel extends AbAttrBaseParams {
  /** Whether the ability application results in the interaction being cancelled */
  readonly cancelled: BooleanHolder;
}

/**
 * Abstract class for all ability attributes.
 *
 * Each {@linkcode Ability} may have any number of individual attributes, each functioning independently from one another.
 */
export abstract class AbAttr {
  /**
   * Whether to show this ability as a flyout when applying its effects.
   * Should be kept in parity with mainline where possible.
   * @defaultValue `true`
   */
  public showAbility = true;
  /** The additional condition associated with this AbAttr, if any. */
  private extraCondition?: AbAttrCondition;

  /**
   * Return whether this attribute is of the given type.
   *
   * @remarks
   * Used to avoid requiring the caller to have imported the specific attribute type, avoiding circular dependencies.
   *
   * @param attr - The attribute to check against
   * @returns Whether the attribute is an instance of the given type
   */
  public is<K extends AbAttrString>(attr: K): this is AbAttrMap[K] {
    const targetAttr = AbilityAttrs[attr];
    if (!targetAttr) {
      return false;
    }
    return this instanceof targetAttr;
  }

  /**
   * @param showAbility - Whether to show this ability as a flyout during battle; default `true`.
   * Should be kept in parity with mainline where possible.
   */
  constructor(showAbility = true) {
    this.showAbility = showAbility;
  }

  /**
   * Apply this attribute's effects without checking conditions.
   *
   * @remarks
   * **Never call this method directly!** \
   * Use {@linkcode applyAbAttrs} instead.
   */
  apply(_params: AbAttrBaseParams): void {}

  /**
   * Return the trigger message to show when this attribute is executed.
   * @param _params - The parameters passed to this attribute's {@linkcode apply} function; must match type exactly
   * @param _abilityName - The name of the current ability.
   * @privateRemarks
   * If more fields are provided than needed, any excess can be discarded using destructuring.
   * @todo Remove `null` from signature in lieu of using an empty string
   */
  getTriggerMessage(_params: Exact<Parameters<this["apply"]>[0]>, _abilityName: string): string | null {
    return null;
  }

  /**
   * Check whether this attribute can have its effects successfully applied.
   * Applies to **all** instances of the given attribute.
   * @param _params - The parameters passed to this attribute's {@linkcode apply} function; must match type exactly
   * @privateRemarks
   * If more fields are provided than needed, any excess can be discarded using destructuring.
   */
  canApply(_params: Exact<Parameters<this["apply"]>[0]>): boolean {
    return true;
  }

  /**
   * Return the additional condition associated with this particular AbAttr instance, if any.
   * @returns The extra condition for this {@linkcode AbAttr}, or `null` if none exist
   * @todo Make this use `undefined` instead of `null`
   * @todo Prevent this from being overridden by sub-classes
   */
  getCondition(): AbAttrCondition | null {
    return this.extraCondition || null;
  }

  addCondition(condition: AbAttrCondition): AbAttr {
    this.extraCondition = condition;
    return this;
  }
}

export class BlockRecoilDamageAttr extends AbAttr {
  declare private readonly _: never;
  constructor() {
    super(false);
  }

  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

export interface DoubleBattleChanceAbAttrParams extends AbAttrBaseParams {
  /** Holder for the chance of a double battle that may be modified by the ability */
  chance: NumberHolder;
}

/**
 * Attribute for abilities that increase the chance of a double battle
 * occurring.
 * @see {@linkcode apply}
 */
export class DoubleBattleChanceAbAttr extends AbAttr {
  declare private readonly _: never;
  constructor() {
    super(false);
  }

  /**
   * Increase the chance of a double battle occurring, storing the result in `chance`
   */
  override apply({ chance }: DoubleBattleChanceAbAttrParams): void {
    // This is divided by 4 as the chance is generated as a number from 0 to chance.value using Utils.randSeedInt
    // A double battle will initiate if the generated number is 0.
    chance.value /= 4;
  }
}

export interface ShinyChanceAbAttrParams extends AbAttrBaseParams {
  /** Holder for the shiny threshold (numerator out of 65536). Higher = more shiny */
  threshold: NumberHolder;

  /**
   * Optional: context gate
   * - isWild: 야생인지
   * - isPlayer: 플레이어 소유인지
   * - hasTrainer: 트레이너전 상대인지
   */
  isWild?: boolean;
  isPlayer?: boolean;
  hasTrainer?: boolean;
}

/**
 * Attribute for abilities that increase shiny odds by multiplying threshold.
 * Example: x2, x4, etc.
 */
export class ShinyChanceAbAttr extends AbAttr {
  declare private readonly _: never;

  constructor(
    private readonly multiplier: number = 2,
    private readonly cap: number = 65535, // threshold는 65536 미만이 안전
  ) {
    super(false);
  }

  override apply({ threshold, isWild, isPlayer, hasTrainer }: ShinyChanceAbAttrParams): void {
    // ✅ 원하면 적용 범위를 제한 가능 (예: 야생/플레이어만 적용)
    // 트레이너전 상대에게는 안 주고 싶으면 아래처럼:
    if (hasTrainer && !isPlayer) {
      return;
    }

    // 예: 야생에게만 적용하고 싶다면
    // if (!isWild) return;
    const before = threshold.value;
    const next = Math.floor(threshold.value * this.multiplier);
    threshold.value = Math.min(next, this.cap);
    console.log("[AB SHINY]", {
      ability: this.abilityId ?? "unknown",
      before,
      after: threshold.value,
      multiplier: this.multiplier,
    });
  }
}

export interface MarkChanceAbAttrParams extends AbAttrBaseParams {
  /** Multiplier passed to the wild mark roll. */
  rateMultiplier: NumberHolder;
}

/**
 * Increases the chance of naturally occurring wild encounter marks.
 * Stacks multiplicatively with the Mark Charm and other applicable abilities.
 */
export class MarkChanceAbAttr extends AbAttr {
  declare private readonly _: never;

  constructor(private readonly multiplier: number = 2) {
    super(false);
  }

  override apply({ rateMultiplier }: MarkChanceAbAttrParams): void {
    if (Number.isFinite(this.multiplier) && this.multiplier >= 1) {
      rateMultiplier.value *= this.multiplier;
    }
  }
}

export class PostBattleInitAbAttr extends AbAttr {
  declare private readonly _: never;
}

export class PostBattleInitFormChangeAbAttr extends PostBattleInitAbAttr {
  private formFunc: (p: Pokemon) => number;

  constructor(formFunc: (p: Pokemon) => number) {
    super(false);

    this.formFunc = formFunc;
  }

  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    const formIndex = this.formFunc(pokemon);
    return formIndex !== pokemon.formIndex && !simulated;
  }

  override apply({ pokemon }: AbAttrBaseParams): void {
    globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
  }
}

export class PostTeraFormChangeStatChangeAbAttr extends AbAttr {
  private stats: BattleStat[];
  private stages: number;

  constructor(stats: BattleStat[], stages: number) {
    super();

    this.stats = stats;
    this.stages = stages;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    const statStageChangePhases: StatStageChangePhase[] = [];

    if (!simulated) {
      const phaseManager = globalScene.phaseManager;
      statStageChangePhases.push(
        phaseManager.create("StatStageChangePhase", pokemon.getBattlerIndex(), true, this.stats, this.stages),
      );

      for (const statStageChangePhase of statStageChangePhases) {
        phaseManager.unshiftPhase(statStageChangePhase);
      }
    }
  }
}

/**
 * Clears a specified weather whenever this attribute is called.
 */
export class ClearWeatherAbAttr extends AbAttr {
  // TODO: evaluate why this is a field and constructor parameter even though it is never checked
  private weather: WeatherType[];

  /**
   * @param weather {@linkcode WeatherType[]} - the weather to be removed
   */
  constructor(weather: WeatherType[]) {
    super(true);

    this.weather = weather;
  }

  /**
   * @param _params - No parameters are used for this attribute.
   */
  override canApply(_params: AbAttrBaseParams): boolean {
    return globalScene.arena.canSetWeather(WeatherType.NONE);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetWeather(WeatherType.NONE, pokemon);
    }
  }
}

/**
 * Clears a specified terrain whenever this attribute is called.
 */
export class ClearTerrainAbAttr extends AbAttr {
  // TODO: evaluate why this is a field and constructor parameter even though it is never checked
  private terrain: TerrainType[];

  /**
   * @param terrain {@linkcode TerrainType[]} - the terrain to be removed
   */
  constructor(terrain: TerrainType[]) {
    super(true);

    this.terrain = terrain;
  }

  override canApply(_: AbAttrBaseParams): boolean {
    return globalScene.arena.canSetTerrain(TerrainType.NONE);
  }

  public override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetTerrain(TerrainType.NONE, true, pokemon);
    }
  }
}

type PreDefendAbAttrCondition = (pokemon: Pokemon, attacker: Pokemon, move: Move) => boolean;

/**
 * Shared interface for AbAttrs that interact with a move that is being used by or against the user.
 *
 * Often extended by other interfaces to add more parameters.
 * Used, e.g. by {@linkcode PreDefendAbAttr} and {@linkcode PostAttackAbAttr}
 */
export interface AugmentMoveInteractionAbAttrParams extends AbAttrBaseParams {
  /** The move used by (or against, for defend attributes) the pokemon with the ability */
  move: Move;
  /** The pokemon on the other side of the interaction */
  opponent: Pokemon;
}

/**
 * Shared interface for parameters of several {@linkcode PreDefendAbAttr} ability attributes that modify damage.
 */
export interface PreDefendModifyDamageAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Holder for the amount of damage that will be dealt by a move */
  damage: NumberHolder;
}

/**
 * Class for abilities that apply effects before the defending Pokemon takes damage.
 *
 * ⚠️ This attribute must not be called via `applyAbAttrs` as its subclasses violate the Liskov Substitution Principle.
 */
export abstract class PreDefendAbAttr extends AbAttr {
  declare private readonly _: never;
}

export class AbilityGuardPreDefendAbAttr extends PreDefendAbAttr {
  override canApplyPreDefend(
    pokemon: Pokemon,
    passive: boolean,
    simulated: boolean,
    attacker: Pokemon,
    move: Move | null,
    cancelled: BooleanHolder | null,
    args: any[],
  ): boolean {
    return (
      globalScene.arena.ignoreAbilities && pokemon.getActiveHeldItems().some(i => i instanceof AbilityGuardItemModifier)
    );
  }

  override applyPreDefend(
    pokemon: Pokemon,
    passive: boolean,
    simulated: boolean,
    attacker: Pokemon,
    move: Move | null,
    cancelled: BooleanHolder | null,
    args: any[],
  ): void {
    console.debug(`[DEBUG] ${pokemon.name}의 AbilityGuard 발동 → ignoreAbilities 해제`);
    globalScene.arena.setIgnoreAbilities(false);
  }
}

export class PreDefendFullHpEndureAbAttr extends PreDefendAbAttr {
  override canApply({ pokemon, damage }: PreDefendModifyDamageAbAttrParams): boolean {
    return (
      pokemon.isFullHp() // Checks if pokemon has wonder_guard (which forces 1hp)
      && pokemon.getMaxHp() > 0 // Damage >= hp
      && damage.value >= pokemon.hp // Cannot apply if the pokemon already has sturdy from some other source
      && !pokemon.getTag(BattlerTagType.STURDY)
    );
  }

  override apply({ pokemon, simulated }: PreDefendModifyDamageAbAttrParams): void {
    if (!simulated) {
      pokemon.addTag(BattlerTagType.STURDY, 1);
    }
  }
}

export class BlockItemTheftAbAttr extends AbAttr {
  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }

  getTriggerMessage({ pokemon }: AbAttrBaseParams, abilityName: string) {
    return i18next.t("abilityTriggers:blockItemTheft", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

export interface StabBoostAbAttrParams extends AbAttrBaseParams {
  /** Holds the resolved STAB multiplier after ability application */
  multiplier: NumberHolder;
}

export class StabBoostAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override canApply({ multiplier }: StabBoostAbAttrParams): boolean {
    return multiplier.value > 1;
  }

  override apply({ multiplier }: StabBoostAbAttrParams): void {
    multiplier.value += 0.5;
  }
}

export class ReceivedMoveDamageMultiplierAbAttr extends PreDefendAbAttr {
  protected readonly condition: PokemonDefendCondition;
  private readonly damageMultiplier: number;

  constructor(condition: PokemonDefendCondition, damageMultiplier: number, showAbility = false) {
    super(showAbility);

    this.condition = condition;
    this.damageMultiplier = damageMultiplier;
  }

  override canApply({ pokemon, opponent: attacker, move }: PreDefendModifyDamageAbAttrParams): boolean {
    return this.condition(pokemon, attacker, move);
  }

  override apply({ damage }: PreDefendModifyDamageAbAttrParams): void {
    damage.value = toDmgValue(damage.value * this.damageMultiplier);
  }
}

/**
 * Reduces the damage dealt to an allied Pokemon. Used by Friend Guard.
 * @see {@linkcode applyPreDefend}
 */
export class AlliedFieldDamageReductionAbAttr extends PreDefendAbAttr {
  private damageMultiplier: number;

  constructor(damageMultiplier: number) {
    super();
    this.damageMultiplier = damageMultiplier;
  }

  /**
   * Apply the damage reduction multiplier to the damage value.
   */
  override apply({ damage }: PreDefendModifyDamageAbAttrParams): void {
    damage.value = toDmgValue(damage.value * this.damageMultiplier);
  }
}

export class ReceivedTypeDamageMultiplierAbAttr extends ReceivedMoveDamageMultiplierAbAttr {
  constructor(moveType: PokemonType, damageMultiplier: number) {
    super((_target, user, move) => user.getMoveType(move) === moveType, damageMultiplier, false);
  }
}

/**
 * Shared interface used by several {@linkcode PreDefendAbAttr} abilities that influence the computed type effectiveness
 */
export interface TypeMultiplierAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Holds the type multiplier of an attack. In the case of an immunity, this value will be set to `0`. */
  typeMultiplier: NumberHolder;
  /** Its particular meaning depends on the ability attribute, though usually means that the "no effect" message should not be played */
  cancelled: BooleanHolder;
}

/**
 * Extra defensive matchup contributed by an ability; never changes actual typing.
 * Apply after the real type chart (and its immunity-piercing rules), but before
 * ability-based immunities and other damage effects.
 */
export interface DefenseTypeAffinityAbAttrParams extends TypeMultiplierAbAttrParams {
  readonly moveType: PokemonType;
}

export class DefenseTypeAffinityAbAttr extends AbAttr {
  constructor(private readonly defenseType: PokemonType) {
    super(false);
  }

  override canApply({ pokemon, opponent, move, moveType }: DefenseTypeAffinityAbAttrParams): boolean {
    return (
      pokemon !== opponent
      && move.category !== MoveCategory.STATUS
      && moveType !== PokemonType.STELLAR
      && !move.hasAttr("TypelessAttr")
    );
  }

  override apply({ moveType, typeMultiplier }: DefenseTypeAffinityAbAttrParams): void {
    // Honor both Original and Hidden Epic matchup tables and type-effectiveness challenges.
    const affinity = new NumberHolder(getTypeDamageMultiplier(moveType, this.defenseType));
    applyChallenges(ChallengeType.TYPE_EFFECTIVENESS, affinity);
    typeMultiplier.value *= affinity.value;
  }
}

/**
 * Determines whether a Pokemon is immune to a move because of an ability.
 * @see {@linkcode applyPreDefend}
 * @see {@linkcode getCondition}
 */
export class TypeImmunityAbAttr extends PreDefendAbAttr {
  private immuneType: PokemonType | null;
  private condition: AbAttrCondition | null;

  // TODO: Change `NonSuperEffectiveImmunityAbAttr` to not pass `null` as immune type
  constructor(immuneType: PokemonType | null, condition?: AbAttrCondition) {
    super(true);

    this.immuneType = immuneType;
    this.condition = condition ?? null;
  }

  override canApply({ move, opponent: attacker, pokemon }: TypeMultiplierAbAttrParams): boolean {
    return (
      ![MoveTarget.BOTH_SIDES, MoveTarget.ENEMY_SIDE, MoveTarget.USER_SIDE].includes(move.moveTarget)
      && attacker !== pokemon
      && attacker.getMoveType(move) === this.immuneType
    );
  }

  override apply({ typeMultiplier }: TypeMultiplierAbAttrParams): void {
    typeMultiplier.value = 0;
  }

  getImmuneType(): PokemonType | null {
    return this.immuneType;
  }

  override getCondition(): AbAttrCondition | null {
    return this.condition;
  }
}

export class AttackTypeImmunityAbAttr extends TypeImmunityAbAttr {
  // biome-ignore lint/complexity/noUselessConstructor: Changes the type of `immuneType`
  constructor(immuneType: PokemonType, condition?: AbAttrCondition) {
    super(immuneType, condition);
  }

  override canApply(params: TypeMultiplierAbAttrParams): boolean {
    const { move } = params;
    return (
      move.category !== MoveCategory.STATUS
      && !move.hasAttr("NeutralDamageAgainstFlyingTypeMultiplierAttr")
      && super.canApply(params)
    );
  }
}

export class LevitateImmunityAbAttr extends AttackTypeImmunityAbAttr {
  override canApply(params: TypeMultiplierAbAttrParams): boolean {
    return !canShootingDown(params.opponent, params.pokemon, params.move) && super.canApply(params);
  }
}

export class TypeImmunityHealAbAttr extends TypeImmunityAbAttr {
  // biome-ignore lint/complexity/noUselessConstructor: Changes the type of `immuneType`
  constructor(immuneType: PokemonType) {
    super(immuneType);
  }

  override apply(params: TypeMultiplierAbAttrParams): void {
    super.apply(params);
    const { pokemon, cancelled, simulated, passive } = params;
    if (!pokemon.isFullHp() && !simulated) {
      const abilityName = (!passive ? pokemon.getAbility() : pokemon.getPassiveAbility()).name;
      globalScene.phaseManager.unshiftNew(
        "PokemonHealPhase",
        pokemon.getPhaseKey(),
        toDmgValue(pokemon.getMaxHp() / 4),
        i18next.t("abilityTriggers:typeImmunityHeal", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          abilityName,
        }),
        true,
      );
      cancelled.value = true; // Suppresses "No Effect" message
    }
  }
}

class TypeImmunityStatStageChangeAbAttr extends TypeImmunityAbAttr {
  private stat: BattleStat;
  private stages: number;

  constructor(immuneType: PokemonType, stat: BattleStat, stages: number, condition?: AbAttrCondition) {
    super(immuneType, condition);

    this.stat = stat;
    this.stages = stages;
  }

  override apply(params: TypeMultiplierAbAttrParams): void {
    const { cancelled, simulated, pokemon } = params;
    super.apply(params);
    cancelled.value = true; // Suppresses "No Effect" message
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        true,
        [this.stat],
        this.stages,
      );
    }
  }
}

class TypeImmunityAddBattlerTagAbAttr extends TypeImmunityAbAttr {
  private tagType: BattlerTagType;
  private turnCount: number;

  constructor(immuneType: PokemonType, tagType: BattlerTagType, turnCount: number, condition?: AbAttrCondition) {
    super(immuneType, condition);

    this.tagType = tagType;
    this.turnCount = turnCount;
  }

  override apply(params: TypeMultiplierAbAttrParams): void {
    const { cancelled, simulated, pokemon } = params;
    super.apply(params);
    cancelled.value = true; // Suppresses "No Effect" message
    if (!simulated) {
      pokemon.addTag(this.tagType, this.turnCount, undefined, pokemon.id);
    }
  }
}

export class NonSuperEffectiveImmunityAbAttr extends TypeImmunityAbAttr {
  constructor(condition?: AbAttrCondition) {
    super(null, condition);
  }

  override canApply({ move, typeMultiplier }: TypeMultiplierAbAttrParams): boolean {
    return move.is("AttackMove") && typeMultiplier.value < 2;
  }

  override apply({ typeMultiplier, cancelled }: TypeMultiplierAbAttrParams): void {
    cancelled.value = true; // Suppresses "No Effect" message
    typeMultiplier.value = 0;
  }

  getTriggerMessage({ pokemon }: TypeMultiplierAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:nonSuperEffectiveImmunity", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

/**
 * Attribute implementing the effects of {@link https://bulbapedia.bulbagarden.net/wiki/Tera_Shell_(Ability) | Tera Shell}
 * When the source is at full HP, incoming attacks will have a maximum 0.5x type effectiveness multiplier.
 * @extends PreDefendAbAttr
 */
export class FullHpResistTypeAbAttr extends PreDefendAbAttr {
  /**
   * Allow application if the pokemon with the ability is at full hp and the mvoe is not fixed damage
   */
  override canApply({ typeMultiplier, move, pokemon }: TypeMultiplierAbAttrParams): boolean {
    return (
      typeMultiplier instanceof NumberHolder
      && !move?.hasAttr("FixedDamageAttr")
      && pokemon.isFullHp()
      && typeMultiplier.value > 0.5
    );
  }

  /**
   * Reduce the type multiplier to 0.5 if the source is at full HP.
   */
  override apply({ typeMultiplier, pokemon }: TypeMultiplierAbAttrParams): void {
    typeMultiplier.value = 0.5;
    pokemon.turnData.moveEffectiveness = 0.5;
  }

  getTriggerMessage({ pokemon }: TypeMultiplierAbAttrParams, _abilityName: string): string {
    return i18next.t("abilityTriggers:fullHpResistType", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
    });
  }
}

export interface FieldPriorityMoveImmunityAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Holds whether the pokemon is immune to the move being used */
  cancelled: BooleanHolder;
}

export class FieldPriorityMoveImmunityAbAttr extends PreDefendAbAttr {
  override canApply({ move, opponent: attacker }: FieldPriorityMoveImmunityAbAttrParams): boolean {
    return (
      !(move.moveTarget === MoveTarget.USER || move.moveTarget === MoveTarget.NEAR_ALLY)
      && move.getPriority(attacker) > 0
      && !move.isMultiTarget()
    );
  }

  override apply({ cancelled }: FieldPriorityMoveImmunityAbAttrParams): void {
    cancelled.value = true;
  }
}

export interface MoveImmunityAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Holds whether the standard "no effect" message (due to a type-based immunity) should be suppressed */
  cancelled: BooleanHolder;
}
// TODO: Consider examining whether this move immunity ability attribute
// can be merged with the MoveTypeMultiplierAbAttr in some way.
export class MoveImmunityAbAttr extends PreDefendAbAttr {
  private immuneCondition: PreDefendAbAttrCondition;
  private flag?: MoveFlags | MoveFlags2;

  constructor(immuneCondition: PreDefendAbAttrCondition, flag?: MoveFlags | MoveFlags2) {
    super(true);

    this.immuneCondition = immuneCondition;
    this.flag = flag;
  }

  override canApply({ pokemon, opponent: attacker, move }: MoveImmunityAbAttrParams): boolean {
    // TODO: Investigate whether this method should be checking against `cancelled`, specifically
    // if not checking this results in multiple flyouts showing when multiple abilities block the move.
    return this.immuneCondition(pokemon, attacker, move);
  }

  override apply({ cancelled }: MoveImmunityAbAttrParams): void {
    cancelled.value = true;
  }

  override getTriggerMessage({ pokemon }: MoveImmunityAbAttrParams, _abilityName: string): string {
    return i18next.t("abilityTriggers:moveImmunity", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) });
  }
}

export interface PreDefendModifyAccAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Holds the accuracy of the move after the ability is applied */
  accuracy: NumberHolder;
}

/**
 * Reduces the accuracy of status moves used against the Pokémon with this ability to 50%.
 * Used by Wonder Skin.
 */
export class WonderSkinAbAttr extends PreDefendAbAttr {
  constructor() {
    super(false);
  }

  override canApply({ move, accuracy }: PreDefendModifyAccAbAttrParams): boolean {
    return move.category === MoveCategory.STATUS && accuracy.value >= 50;
  }

  override apply({ accuracy }: PreDefendModifyAccAbAttrParams): void {
    accuracy.value = 50;
  }
}

export class MoveImmunityStatStageChangeAbAttr extends MoveImmunityAbAttr {
  private stat: BattleStat;
  private stages: number;

  constructor(immuneCondition: PreDefendAbAttrCondition, stat: BattleStat, stages: number) {
    super(immuneCondition);
    this.stat = stat;
    this.stages = stages;
  }

  override canApply(params: MoveImmunityAbAttrParams): boolean {
    // TODO: Evaluate whether it makes sense to check against simulated here.
    // We likely want to check 'simulated' when the apply method enqueues the phase
    return !params.simulated && super.canApply(params);
  }

  override apply(params: MoveImmunityAbAttrParams): void {
    super.apply(params);
    // TODO: We probably should not unshift the phase if this is simulated
    globalScene.phaseManager.unshiftNew(
      "StatStageChangePhase",
      params.pokemon.getBattlerIndex(),
      true,
      [this.stat],
      this.stages,
    );
  }
}

/**
 * Shared parameters for ability attributes that apply an effect after move was used by or against the the user.
 */
export interface PostMoveInteractionAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Stores the hit result of the move used in the interaction */
  readonly hitResult: HitResult;
  /** The amount of damage dealt in the interaction */
  readonly damage: number;

  // ✅ 추가: “접촉 여부”와 “접촉 반응 억제(미라/정전기/거친피부/울퉁불퉁멧 등)” 플래그
  readonly isContact?: boolean;
  readonly suppressContactReactions?: boolean;
}

export class PostDefendAbAttr extends AbAttr {
  declare private readonly _: never;
  override canApply(_params: PostMoveInteractionAbAttrParams): boolean {
    return true;
  }
  override apply(_params: PostMoveInteractionAbAttrParams): void {}
}

export class PostDefendContactAbAttr extends PostDefendAbAttr {
  override canApply(params: PostMoveInteractionAbAttrParams): boolean {
    if (params.suppressContactReactions) {
      return false;
    }
    return true;
  }
}

/** Class for abilities that make drain moves deal damage to user instead of healing them. */
export class ReverseDrainAbAttr extends PostDefendAbAttr {
  override canApply({ move }: PostMoveInteractionAbAttrParams): boolean {
    return move.hasAttr("HitHealAttr");
  }

  /**
   * Determines if a damage and draining move was used to check if this ability should stop the healing.
   * Examples include: Absorb, Draining Kiss, Bitter Blade, etc.
   * Also displays a message to show this ability was activated.
   */
  override apply({ simulated, opponent: attacker }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:reverseDrain", { pokemonNameWithAffix: getPokemonNameWithAffix(attacker) }),
      );
    }
  }
}

export class PostDefendStatStageChangeAbAttr extends PostDefendAbAttr {
  private condition: PokemonDefendCondition;
  private stats: BattleStat[];
  private stages: number;
  private selfTarget: boolean;
  private allOthers: boolean;

  constructor(
    condition: PokemonDefendCondition,
    stats: BattleStat | BattleStat[],
    stages: number,
    selfTarget = true,
    allOthers = false,
  ) {
    super(true);

    this.condition = condition;
    this.stats = Array.isArray(stats) ? stats : [stats];
    this.stages = stages;
    this.selfTarget = selfTarget;
    this.allOthers = allOthers;
  }

  override canApply({ pokemon, opponent: attacker, move }: PostMoveInteractionAbAttrParams): boolean {
    return this.condition(pokemon, attacker, move);
  }

  override apply({ simulated, pokemon, opponent: attacker }: PostMoveInteractionAbAttrParams): void {
    if (simulated) {
      return;
    }

    if (this.allOthers) {
      const ally = pokemon.getAlly();
      const otherPokemon = ally != null ? pokemon.getOpponents().concat([ally]) : pokemon.getOpponents();

      for (const other of otherPokemon) {
        globalScene.phaseManager.unshiftNew(
          "StatStageChangePhase",
          other.getBattlerIndex(),
          false,
          this.stats,
          this.stages,
        );
      }
    } else {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        (this.selfTarget ? pokemon : attacker).getBattlerIndex(),
        this.selfTarget,
        this.stats,
        this.stages,
      );
    }
  }
}

export class PostDefendHpGatedStatStageChangeAbAttr extends PostDefendAbAttr {
  private condition: PokemonDefendCondition;
  private hpGate: number;
  private stats: BattleStat[];
  private stages: number;
  private selfTarget: boolean;

  constructor(
    condition: PokemonDefendCondition,
    hpGate: number,
    stats: BattleStat[],
    stages: number,
    selfTarget = true,
  ) {
    super(true);

    this.condition = condition;
    this.hpGate = hpGate;
    this.stats = stats;
    this.stages = stages;
    this.selfTarget = selfTarget;
  }

  override canApply({ pokemon, opponent: attacker, move, damage }: PostMoveInteractionAbAttrParams): boolean {
    const hpGateFlat: number = Math.ceil(pokemon.getMaxHp() * this.hpGate);
    return this.condition(pokemon, attacker, move) && pokemon.hp <= hpGateFlat && pokemon.hp + damage > hpGateFlat;
  }

  override apply({ simulated, pokemon, opponent }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        (this.selfTarget ? pokemon : opponent).getBattlerIndex(),
        true,
        this.stats,
        this.stages,
      );
    }
  }
}

export class PostDefendApplyArenaTrapTagAbAttr extends PostDefendAbAttr {
  private condition: PokemonDefendCondition;
  private arenaTagType: ArenaTagType;

  constructor(condition: PokemonDefendCondition, tagType: ArenaTagType) {
    super(true);

    this.condition = condition;
    this.arenaTagType = tagType;
  }

  override canApply({ pokemon, opponent: attacker, move }: PostMoveInteractionAbAttrParams): boolean {
    const tag = globalScene.arena.getTag(this.arenaTagType) as EntryHazardTag;
    return (
      this.condition(pokemon, attacker, move)
      && (!globalScene.arena.getTag(this.arenaTagType) || tag.layers < tag.maxLayers)
    );
  }

  override apply({ simulated, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      globalScene.arena.addTag(
        this.arenaTagType,
        0,
        undefined,
        pokemon.id,
        pokemon.isPlayer() ? ArenaTagSide.ENEMY : ArenaTagSide.PLAYER,
      );
    }
  }
}

export class PostDefendApplyBattlerTagAbAttr extends PostDefendAbAttr {
  private condition: PokemonDefendCondition;
  private tagType: BattlerTagType;
  constructor(condition: PokemonDefendCondition, tagType: BattlerTagType) {
    super(true);

    this.condition = condition;
    this.tagType = tagType;
  }

  override canApply({ pokemon, opponent: attacker, move }: PostMoveInteractionAbAttrParams): boolean {
    return this.condition(pokemon, attacker, move);
  }

  override apply({ simulated, pokemon, move }: PostMoveInteractionAbAttrParams): void {
    if (!pokemon.getTag(this.tagType) && !simulated) {
      pokemon.addTag(this.tagType, undefined, undefined, pokemon.id);
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:windPowerCharged", {
          pokemonName: getPokemonNameWithAffix(pokemon),
          moveName: move.name,
        }),
      );
    }
  }
}

export class PostDefendTypeChangeAbAttr extends PostDefendAbAttr {
  private type: PokemonType;

  override canApply({
    opponent: attacker,
    move,
    pokemon,
    hitResult,
    simulated,
  }: PostMoveInteractionAbAttrParams): boolean {
    this.type = attacker.getMoveType(move);
    const pokemonTypes = pokemon.getTypes(true);
    return hitResult < HitResult.NO_EFFECT && (simulated || pokemonTypes.length !== 1 || pokemonTypes[0] !== this.type);
  }

  override apply({ pokemon, opponent: attacker, move }: PostMoveInteractionAbAttrParams): void {
    const type = attacker.getMoveType(move);
    pokemon.summonData.types = [type];
  }

  override getTriggerMessage({ pokemon }: PostMoveInteractionAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:postDefendTypeChange", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
      typeName: i18next.t(`pokemonInfo:type.${toCamelCase(PokemonType[this.type])}`),
    });
  }
}

export class PostDefendTerrainChangeAbAttr extends PostDefendAbAttr {
  private terrainType: TerrainType;

  constructor(terrainType: TerrainType) {
    super();

    this.terrainType = terrainType;
  }

  override canApply({ hitResult }: PostMoveInteractionAbAttrParams): boolean {
    return hitResult < HitResult.NO_EFFECT && globalScene.arena.canSetTerrain(this.terrainType);
  }

  override apply({ simulated, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      globalScene.arena.trySetTerrain(this.terrainType, false, pokemon);
    }
  }
}

export class SpicySprayAbAttr extends PostDefendAbAttr {
  override canApply({
    pokemon,
    opponent: attacker,
    move,
    damage,
    simulated,
  }: PostMoveInteractionAbAttrParams): boolean {
    return (
      !simulated
      && attacker !== pokemon
      && !attacker.isFainted()
      && move.category !== MoveCategory.STATUS
      && damage > 0
      && !attacker.status
      && attacker.canSetStatus(StatusEffect.BURN, true, false, pokemon)
    );
  }

  override apply({ pokemon, opponent: attacker, simulated }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      attacker.trySetStatus(StatusEffect.BURN, pokemon);
    }
  }
}

export class PostDefendContactApplyStatusEffectAbAttr extends PostDefendContactAbAttr {
  private chance: number;
  private effects: StatusEffect[];

  constructor(chance: number, ...effects: StatusEffect[]) {
    super(true);

    this.chance = chance;
    this.effects = effects;
  }

  override canApply({
    pokemon,
    move,
    opponent: attacker,
    suppressContactReactions,
  }: PostMoveInteractionAbAttrParams): boolean {
    if (suppressContactReactions) {
      return false;
    }

    const effect =
      this.effects.length === 1 ? this.effects[0] : this.effects[pokemon.randBattleSeedInt(this.effects.length)];

    return (
      move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon })
      && !attacker.status
      && (this.chance === -1 || pokemon.randBattleSeedInt(100) < this.chance)
      && attacker.canSetStatus(effect, true, false, pokemon)
    );
  }

  override apply({ opponent: attacker, pokemon }: PostMoveInteractionAbAttrParams): void {
    // TODO: Probably want to check against simulated here
    const effect =
      this.effects.length === 1 ? this.effects[0] : this.effects[pokemon.randBattleSeedInt(this.effects.length)];
    attacker.trySetStatus(effect, pokemon);
  }
}

export class EffectSporeAbAttr extends PostDefendContactApplyStatusEffectAbAttr {
  constructor() {
    super(10, StatusEffect.POISON, StatusEffect.PARALYSIS, StatusEffect.SLEEP);
  }

  override canApply(params: PostMoveInteractionAbAttrParams): boolean {
    const attacker = params.opponent;
    return !(attacker.isOfType(PokemonType.GRASS) || attacker.hasAbility(AbilityId.OVERCOAT)) && super.canApply(params);
  }
}

export class PostDefendContactApplyTagChanceAbAttr extends PostDefendContactAbAttr {
  private chance: number;
  private tagType: BattlerTagType;
  private turnCount: number | undefined;

  constructor(chance: number, tagType: BattlerTagType, turnCount?: number) {
    super();

    this.tagType = tagType;
    this.chance = chance;
    this.turnCount = turnCount;
  }

  override canApply({ move, pokemon, opponent, suppressContactReactions }: PostMoveInteractionAbAttrParams): boolean {
    if (suppressContactReactions) {
      return false;
    }

    return (
      move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: opponent, target: pokemon })
      && pokemon.randBattleSeedInt(100) < this.chance
      && opponent.canAddTag(this.tagType)
    );
  }

  override apply({ pokemon, simulated, opponent, move }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      opponent.addTag(this.tagType, this.turnCount, move.id, pokemon.id);
    }
  }
}

/**
 * Set stat stages when the user gets hit by a critical hit
 *
 * @privateRemarks
 * It is the responsibility of the caller to ensure that this ability attribute is only applied
 * when the user has been hit by a critical hit; such an event is not checked here.
 *
 * @sealed
 */
export class PostReceiveCritStatStageChangeAbAttr extends AbAttr {
  private stat: BattleStat;
  private stages: number;

  constructor(stat: BattleStat, stages: number) {
    super();

    this.stat = stat;
    this.stages = stages;
  }

  override apply({ simulated, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        true,
        [this.stat],
        this.stages,
      );
    }
  }
}

/** Reflect half of the actual HP damage from an opponent's damaging move. */
export class RetaliationAbAttr extends PostDefendAbAttr {
  override canApply({
    pokemon,
    opponent: attacker,
    move,
    hitResult,
    damage,
    simulated,
  }: PostMoveInteractionAbAttrParams): boolean {
    if (
      simulated
      || !pokemon.isOpponent(attacker)
      || attacker.isFainted()
      || attacker.switchOutStatus
      || move.category === MoveCategory.STATUS
      || !Number.isFinite(damage)
      || damage <= 0
    ) {
      return false;
    }

    const damagingHits: HitResult[] = [
      HitResult.EFFECTIVE,
      HitResult.SUPER_EFFECTIVE,
      HitResult.NOT_VERY_EFFECTIVE,
      HitResult.EXTREMELY_EFFECTIVE,
      HitResult.MOSTLY_INEFFECTIVE,
      HitResult.ONE_HIT_KO,
    ];
    return damagingHits.includes(hitResult) && !blocksNonDirectDamage(attacker, simulated);
  }

  override apply(params: PostMoveInteractionAbAttrParams): void {
    if (!this.canApply(params)) {
      return;
    }
    const { opponent: attacker, damage } = params;
    const reflectedDamage = Math.max(1, Math.floor(damage / 2));
    // Indirect damage must not create an attack record or another direct-hit
    // reaction. Do not supply a source or move, so reflections cannot recurse.
    const applied = attacker.damageAndUpdate(reflectedDamage, {
      result: HitResult.INDIRECT,
      indirect: true,
      recordAttacksReceived: false,
      accumulateBide: false,
      postDamageOncePerMove: false,
    });
    attacker.turnData.damageTaken += applied;
  }
}

/** Triggered only when a damaging move fails its actual accuracy roll. */
export class DodgeCounterAbAttr extends AbAttr {
  override canApply({
    pokemon,
    opponent: attacker,
    move,
    hitResult,
    damage,
    simulated,
  }: PostMoveInteractionAbAttrParams): boolean {
    return (
      !simulated
      && hitResult === HitResult.MISS
      && pokemon.isOpponent(attacker)
      && !pokemon.isFainted()
      && !attacker.isFainted()
      && !attacker.switchOutStatus
      && move.category !== MoveCategory.STATUS
      && Number.isFinite(damage)
      && damage > 0
      && !move.hitsSubstitute(attacker, pokemon)
      && !move.doesFlagEffectApply({ flag: MoveFlags.IGNORE_ABILITIES, user: attacker, target: pokemon })
      && !blocksNonDirectDamage(attacker, simulated)
    );
  }

  override apply({ opponent: attacker, damage }: PostMoveInteractionAbAttrParams): void {
    const applied = attacker.damageAndUpdate(Math.max(1, Math.floor(damage)), {
      result: HitResult.INDIRECT,
      indirect: true,
      recordAttacksReceived: false,
      accumulateBide: false,
      postDamageOncePerMove: false,
    });
    attacker.turnData.damageTaken += applied;
  }
}

export class PostDefendContactDamageAbAttr extends PostDefendContactAbAttr {
  private damageRatio: number;

  constructor(damageRatio: number) {
    super();
    this.damageRatio = damageRatio;
  }

  override canApply({
    simulated,
    move,
    opponent: attacker,
    pokemon,
    suppressContactReactions,
  }: PostMoveInteractionAbAttrParams): boolean {
    if (suppressContactReactions) {
      return false;
    }

    const makesContact =
      !simulated && move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon });

    if (!makesContact) {
      return false;
    }

    // ✅ 매직가드/새벽비드/스터디밀 등 “비직접 데미지 면역”이면 발동 자체를 막음
    if (blocksNonDirectDamage(attacker, simulated)) {
      return false;
    }

    return true;
  }

  override apply({ opponent: attacker }: PostMoveInteractionAbAttrParams): void {
    const dmg = toDmgValue(attacker.getMaxHp() * (1 / this.damageRatio));
    attacker.damageAndUpdate(dmg, { result: HitResult.INDIRECT });
    attacker.turnData.damageTaken += dmg;
  }

  override getTriggerMessage({ pokemon }: PostMoveInteractionAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:postDefendContactDamage", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

/**
 * @description: This ability applies the Perish Song tag to the attacking pokemon
 * and the defending pokemon if the move makes physical contact and neither pokemon
 * already has the Perish Song tag.
 * @class PostDefendPerishSongAbAttr
 * @extends {PostDefendAbAttr}
 */
export class PostDefendPerishSongAbAttr extends PostDefendContactAbAttr {
  private turns: number;

  constructor(turns: number) {
    super();

    this.turns = turns;
  }

  override canApply({
    move,
    opponent: attacker,
    pokemon,
    suppressContactReactions,
  }: PostMoveInteractionAbAttrParams): boolean {
    if (suppressContactReactions) {
      return false;
    }

    return (
      move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon })
      && !attacker.getTag(BattlerTagType.PERISH_SONG)
    );
  }

  override apply({ simulated, opponent: attacker, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      attacker.addTag(BattlerTagType.PERISH_SONG, this.turns);
      pokemon.addTag(BattlerTagType.PERISH_SONG, this.turns);
    }
  }

  override getTriggerMessage({ pokemon }: PostMoveInteractionAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:perishBody", {
      pokemonName: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

export class PostDefendWeatherChangeAbAttr extends PostDefendAbAttr {
  private weatherType: WeatherType;
  protected condition?: PokemonDefendCondition;

  constructor(weatherType: WeatherType, condition?: PokemonDefendCondition) {
    super();

    this.weatherType = weatherType;
    this.condition = condition;
  }

  override canApply({ pokemon, opponent: attacker, move }: PostMoveInteractionAbAttrParams): boolean {
    return (
      !(this.condition && !this.condition(pokemon, attacker, move))
      && !globalScene.arena.weather?.isImmutable()
      && globalScene.arena.canSetWeather(this.weatherType)
    );
  }

  override apply({ simulated, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      globalScene.arena.trySetWeather(this.weatherType, pokemon);
    }
  }
}

export class PostDefendAbilitySwapAbAttr extends PostDefendContactAbAttr {
  override canApply({ move, opponent: attacker, pokemon }: PostMoveInteractionAbAttrParams): boolean {
    return (
      move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon })
      && attacker.getAbility().isSwappable
    );
  }

  override apply({ simulated, opponent: attacker, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      const tempAbility = attacker.getAbility();
      attacker.setTempAbility(pokemon.getAbility());
      pokemon.setTempAbility(tempAbility);
    }
  }

  override getTriggerMessage({ pokemon }: PostMoveInteractionAbAttrParams, _abilityName: string): string {
    return i18next.t("abilityTriggers:postDefendAbilitySwap", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
    });
  }
}

export class PostDefendAbilityGiveAbAttr extends PostDefendContactAbAttr {
  private ability: AbilityId;

  constructor(ability: AbilityId) {
    super();
    this.ability = ability;
  }

  override canApply({
    move,
    opponent: attacker,
    pokemon,
    suppressContactReactions,
  }: PostMoveInteractionAbAttrParams): boolean {
    if (suppressContactReactions) {
      return false;
    }

    return (
      move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon })
      && attacker.getAbility().isSuppressable
      && !attacker.getAbility().hasAttr("PostDefendAbilityGiveAbAttr")
    );
  }

  override apply({ simulated, opponent: attacker }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      attacker.setTempAbility(allAbilities[this.ability]);
    }
  }

  override getTriggerMessage({ pokemon }: PostMoveInteractionAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:postDefendAbilityGive", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

export class PostDefendMoveDisableAbAttr extends PostDefendContactAbAttr {
  private readonly chance: number;

  constructor(chance: number) {
    super();

    this.chance = chance;
  }

  override canApply({
    move,
    opponent: attacker,
    pokemon,
    suppressContactEffects,
  }: PostMoveInteractionAbAttrParams & { suppressContactEffects?: boolean }): boolean {
    if (suppressContactEffects) {
      return false;
    }

    return (
      attacker.getTag(BattlerTagType.DISABLED) == null
      && move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon })
      && (this.chance === -1 || pokemon.randBattleSeedInt(100) < this.chance)
    );
  }

  override apply({ simulated, opponent, pokemon }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      opponent.addTag(BattlerTagType.DISABLED, 4, 0, pokemon.id);
    }
  }
}

export interface PostStatStageChangeAbAttrParams extends AbAttrBaseParams {
  /** The stats that were changed */
  stats: BattleStat[];
  /** The amount of stages that the stats changed by */
  stages: number;
  /** Whether the source of the stat stages were from the user's own move */
  selfTarget: boolean;
}

export class PostStatStageChangeAbAttr extends AbAttr {
  declare private readonly _: never;

  override canApply(_params: Closed<PostStatStageChangeAbAttrParams>) {
    return true;
  }

  override apply(_params: Closed<PostStatStageChangeAbAttrParams>) {}
}

export class PostStatStageChangeStatStageChangeAbAttr extends PostStatStageChangeAbAttr {
  private condition: PokemonStatStageChangeCondition;
  private statsToChange: BattleStat[];
  private stages: number;

  constructor(condition: PokemonStatStageChangeCondition, statsToChange: BattleStat[], stages: number) {
    super(true);

    this.condition = condition;
    this.statsToChange = statsToChange;
    this.stages = stages;
  }

  override canApply({ pokemon, stats, stages, selfTarget }: PostStatStageChangeAbAttrParams): boolean {
    return this.condition(pokemon, stats, stages) && !selfTarget;
  }

  /**
   * Add additional stat changes when one of the pokemon's own stats change
   */
  override apply({ simulated, pokemon }: PostStatStageChangeAbAttrParams): void {
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        true,
        this.statsToChange,
        this.stages,
      );
    }
  }
}

export abstract class PreAttackAbAttr extends AbAttr {
  declare private readonly _: never;
}

export interface ModifyMoveEffectChanceAbAttrParams extends AbAttrBaseParams {
  /** The move being used by the attacker */
  move: Move;
  /** Holds the additional effect chance. Must be between `0` and `1` */
  chance: NumberHolder;
}

/**
 * Modifies moves additional effects with multipliers, ie. Sheer Force, Serene Grace.
 */
export class MoveEffectChanceMultiplierAbAttr extends AbAttr {
  private chanceMultiplier: number;

  constructor(chanceMultiplier: number) {
    super(false);
    this.chanceMultiplier = chanceMultiplier;
  }

  override canApply({ chance, move }: ModifyMoveEffectChanceAbAttrParams): boolean {
    const exceptMoves = [
      MoveId.ORDER_UP,
      MoveId.ELECTRO_SHOT,
      MoveId.MAX_FLARE,
      MoveId.MAX_FLUTTERBY,
      MoveId.MAX_LIGHTNING,
      MoveId.MAX_STRIKE,
      MoveId.MAX_KNUCKLE,
      MoveId.MAX_PHANTASM,
      MoveId.MAX_HAILSTORM,
      MoveId.MAX_OOZE,
      MoveId.MAX_GEYSER,
      MoveId.MAX_AIRSTREAM,
      MoveId.MAX_STARFALL,
      MoveId.MAX_WYRMWIND,
      MoveId.MAX_MINDSTORM,
      MoveId.MAX_ROCKFALL,
      MoveId.MAX_QUAKE,
      MoveId.MAX_DARKNESS,
      MoveId.MAX_OVERGROWTH,
      MoveId.MAX_STEELSPIKE,
      MoveId.G_MAX_WILDFIRE,
      MoveId.G_MAX_BEFUDDLE,
      MoveId.G_MAX_VOLT_CRASH,
      MoveId.G_MAX_GOLD_RUSH,
      MoveId.G_MAX_CHI_STRIKE,
      MoveId.G_MAX_TERROR,
      MoveId.G_MAX_RESONANCE,
      MoveId.G_MAX_CUDDLE,
      MoveId.G_MAX_REPLENISH,
      MoveId.G_MAX_MALODOR,
      MoveId.G_MAX_STONESURGE,
      MoveId.G_MAX_WIND_RAGE,
      MoveId.G_MAX_STUN_SHOCK,
      MoveId.G_MAX_FINALE,
      MoveId.G_MAX_DEPLETION,
      MoveId.G_MAX_GRAVITAS,
      MoveId.G_MAX_VOLCALITH,
      MoveId.G_MAX_SANDBLAST,
      MoveId.G_MAX_SNOOZE,
      MoveId.G_MAX_TARTNESS,
      MoveId.G_MAX_SWEETNESS,
      MoveId.G_MAX_SMITE,
      MoveId.G_MAX_STEELSURGE,
      MoveId.G_MAX_MELTDOWN,
      MoveId.G_MAX_FOAM_BURST,
      MoveId.G_MAX_CENTIFERNO,
      MoveId.G_MAX_VINE_LASH,
      MoveId.G_MAX_CANNONADE,
      MoveId.G_MAX_DRUM_SOLO,
      MoveId.G_MAX_FIREBALL,
      MoveId.G_MAX_HYDROSNIPE,
      MoveId.G_MAX_ONE_BLOW,
      MoveId.G_MAX_RAPID_FLOW,
      MoveId.SOLAR_BEAM,
      MoveId.SOLAR_BLADE,
      MoveId.SALT_CURE,
      MoveId.SAPPY_SEED
    ];
    return !(chance.value <= 0 || exceptMoves.includes(move.id));
  }

  override apply({ chance }: ModifyMoveEffectChanceAbAttrParams): void {
    chance.value *= this.chanceMultiplier;
    chance.value = Math.min(chance.value, 100);
  }
}

/**
 * Sets incoming moves additional effect chance to zero, ignoring all effects from moves. ie. Shield Dust.
 */
export class IgnoreMoveEffectsAbAttr extends PreDefendAbAttr {
  constructor(showAbility = false) {
    super(showAbility);
  }

  override canApply({ chance, move }: ModifyMoveEffectChanceAbAttrParams): boolean {
    // ✅ 대미지 기술의 "부가효과"만 차단 (코버트클록 컨셉)
    const isSecondaryEffect = move.category !== MoveCategory.STATUS && move.power > 0;
    return isSecondaryEffect && chance.value > 0;
  }

  override apply({ chance }: ModifyMoveEffectChanceAbAttrParams): void {
    chance.value = 0;
  }
}

export interface FieldPreventExplosiveMovesAbAttrParams extends AbAttrBaseParams {
  /** Holds whether the explosive move should be prevented*/
  cancelled: BooleanHolder;
}

export class FieldPreventExplosiveMovesAbAttr extends AbAttr {
  // TODO: investigate whether we need to check against `cancelled` in a `canApply` method
  override apply({ cancelled }: FieldPreventExplosiveMovesAbAttrParams): void {
    cancelled.value = true;
  }
}

export interface FieldMultiplyStatAbAttrParams extends AbAttrBaseParams {
  /** The kind of stat that is being checked for modification */
  stat: Stat;
  /** Holds the value of the stat after multipliers */
  statVal: NumberHolder;
  /** The target of the stat multiplier */
  target: Pokemon;
  /** Holds whether another multiplier has already been applied to the stat.
   *
   * @remarks
   * Intended to be used to prevent the multiplier from stacking
   * with other instances of the ability */
  hasApplied: BooleanHolder;
}

/**
 * Multiplies a Stat if the checked Pokemon lacks this ability.
 * If this ability cannot stack, a BooleanHolder can be used to prevent this from stacking.
 */
export class FieldMultiplyStatAbAttr extends AbAttr {
  private stat: Stat;
  private multiplier: number;
  /**
   * Whether this ability can stack with others of the same type for this stat.
   * @defaultValue `false`
   * @todo Remove due to being literally useless - the ruin abilities are hardcoded to never stack in game
   */
  private canStack: boolean;

  constructor(stat: Stat, multiplier: number, canStack = false) {
    super(false);

    this.stat = stat;
    this.multiplier = multiplier;
    this.canStack = canStack;
  }

  canApply({ hasApplied, target, stat }: FieldMultiplyStatAbAttrParams): boolean {
    return (
      this.canStack
      || (!hasApplied.value
        && this.stat === stat
        && target.getAbilityAttrs("FieldMultiplyStatAbAttr").every(attr => attr.stat !== stat))
    );
  }

  /**
   * Atttempt to multiply a Pokemon's Stat.
   */
  apply(params: FieldMultiplyStatAbAttrParams): void {
    const { statVal, hasApplied, stat, target } = params;

    // 재앙 특성 보유자 (필드 루프에서 넘긴 pokemon)
    const ruinOwner = (params as any).pokemon as Pokemon | undefined;

    const baseMult = this.multiplier; // 보통 0.75
    const effectiveMult = ruinOwner ? CursedRuinModifier.getEffectiveRuinMultiplier(ruinOwner, baseMult) : baseMult;

    const before = statVal.value;

    // 🔎 디버그 로그
    console.log(
      `[RUIN_APPLY] owner=${ruinOwner?.name ?? "unknown"} ability=${ruinOwner?.abilityId} `
        + `target=${target?.name} stat=${Stat[stat]} baseMult=${baseMult} effMult=${effectiveMult} `
        + `hasItem=${ruinOwner ? CursedRuinModifier.hasCursedRuin(ruinOwner) : false}`,
    );

    // 실제 적용
    statVal.value *= effectiveMult;
    hasApplied.value = true;

    const after = statVal.value;

    console.log(`[RUIN_RESULT] ${Stat[stat]} ${before} -> ${after} (x${effectiveMult})`);
  }
}

export interface MoveTypeChangeAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  // TODO: Replace the number holder with a holder for the type.
  /** Holds the type of the move, which may change after ability application */
  moveType: NumberHolder;
  /** Holds the power of the move, which may change after ability application */
  power: NumberHolder;
}

export class MoveTypeChangeAbAttr extends PreAttackAbAttr {
  private readonly newType: PokemonType;
  private readonly powerMultiplier: number;
  private readonly condition?: PokemonAttackCondition;

  constructor(
    newType: PokemonType,
    powerMultiplier: number,
    // TODO: all moves with this attr solely check the move being used...
    condition?: PokemonAttackCondition,
  ) {
    super(false);
    this.newType = newType;
    this.powerMultiplier = powerMultiplier;
    this.condition = condition;
  }

  /**
   * Determine if the move type change attribute can be applied.
   *
   * Can be applied if:
   * - The ability's condition is met, e.g. pixilate only boosts normal moves,
   * - The move is not forbidden from having its type changed by an ability, e.g. {@linkcode MoveId.MULTI_ATTACK}
   * - The user is not Terastallized and using Tera Blast
   * - The user is not a Terastallized Terapagos using Stellar-type Tera Starstorm
   */
  override apply({ pokemon, move, moveType, power, passive }: MoveTypeChangeAbAttrParams): void {
    // 실제 Move 객체를 사용해야 hasFlag 등의 메서드가 정상 작동합니다.
    // 기술 정보 화면에서도 조건을 안전하게 확인합니다.
    if (this.condition && (!move || !this.condition(pokemon, null as any, move))) {
      return;
    }

    const abilityName = passive
      ? (pokemon.getPassiveAbility?.()?.name ?? "패시브")
      : (pokemon.getAbility?.()?.name ?? "특성");

    const before = power.value;

    moveType.value = this.newType;

    (power as any).__practiceLabel = abilityName;

    power.value = Math.floor(power.value * this.powerMultiplier);

    (power as any).__practicePowerFactor = {
      label: abilityName,
      before,
      after: power.value,
    };
  }
}

/**
 * Attribute to change the user's type to that of the move currently being executed.
 * Used by {@linkcode AbilityId.PROTEAN} and {@linkcode AbilityId.LIBERO}.
 */
export class PokemonTypeChangeAbAttr extends PreAttackAbAttr {
  private moveType: PokemonType = PokemonType.UNKNOWN;
  constructor() {
    super(true);
  }

  override canApply({ move, pokemon }: AugmentMoveInteractionAbAttrParams): boolean {
    if (
      pokemon.isTerastallized
      || move.id === MoveId.STRUGGLE /*
       * Skip moves that call other moves because these moves generate a following move that will trigger this ability attribute
       * See: https://bulbapedia.bulbagarden.net/wiki/Category:Moves_that_call_other_moves
       */
      || move.hasAttr("CallMoveAttr")
      || move.hasAttr("NaturePowerAttr") // TODO: remove this line when nature power is made to extend from `CallMoveAttr`
    ) {
      return false;
    }

    // Skip changing type if we're already of the given type as-is
    const moveType = pokemon.getMoveType(move);
    if (pokemon.getTypes().every(t => t === moveType)) {
      return false;
    }

    this.moveType = moveType;
    return true;
  }

  override apply({ simulated, pokemon, move }: AugmentMoveInteractionAbAttrParams): void {
    const moveType = pokemon.getMoveType(move);

    if (!simulated) {
      this.moveType = moveType;
      pokemon.summonData.types = [moveType];
      pokemon.updateInfo();
    }
  }

  getTriggerMessage({ pokemon }: AugmentMoveInteractionAbAttrParams, _abilityName: string): string {
    return i18next.t("abilityTriggers:pokemonTypeChange", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      moveType: i18next.t(`pokemonInfo:type.${toCamelCase(PokemonType[this.moveType])}`),
    });
  }
}

/**
 * Parameters for abilities that modify the hit count and damage of a move
 */
export interface AddSecondStrikeAbAttrParams extends Omit<AugmentMoveInteractionAbAttrParams, "opponent"> {
  /** Holder for the number of hits. May be modified by ability application */
  hitCount?: NumberHolder;
  /** Holder for the damage multiplier _of the current hit_ */
  multiplier?: NumberHolder;
}

/**
 * Class for abilities that add additional strikes to single-target moves.
 * Used by {@linkcode MoveId.PARENTAL_BOND | Parental Bond}.
 */
export class AddSecondStrikeAbAttr extends PreAttackAbAttr {
  /**
   * @param damageMultiplier - The damage multiplier for the second strike, relative to the first
   */
  constructor(private damageMultiplier: number | readonly number[]) {
    super(false);
  }

  /**
   * Return whether the move can be multi-strike enhanced.
   */
  override canApply({ pokemon, move }: AddSecondStrikeAbAttrParams): boolean {
    return move.canBeMultiStrikeEnhanced(pokemon, true);
  }

  /**
   * Add one to the move's hit count, and, if the pokemon has only one hit left, sets the damage multiplier
   * to the damage multiplier of this ability.
   */
  override apply({ hitCount, multiplier, pokemon, move, simulated }: AddSecondStrikeAbAttrParams): void {
    const ratios = typeof this.damageMultiplier === "number" ? [this.damageMultiplier] : this.damageMultiplier;
    if (hitCount?.value) {
      hitCount.value += ratios.length;
      if (!simulated) {
        formMoveState(pokemon, move).ratios.push(...ratios);
      }
    }
    if (multiplier?.value) {
      const ratio = extraStrikeMultiplier(pokemon, move);
      if (ratio !== undefined) {
        multiplier.value = ratio;
      }
    }
  }
}

/**
 * Common interface for parameters used by abilities that modify damage/power of a move before an attack
 */
export interface PreAttackModifyDamageAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /**
   * The amount of damage dealt by the move. May be modified by ability application.
   */
  damage: NumberHolder;
}

/**
 * Class for abilities that boost the damage of moves
 * For abilities that boost the base power of moves, see VariableMovePowerAbAttr
 * @param damageMultiplier the amount to multiply the damage by
 * @param condition the condition for this ability to be applied
 */
export class DamageBoostAbAttr extends PreAttackAbAttr {
  private damageMultiplier: number;
  private condition: PokemonAttackCondition;

  constructor(damageMultiplier: number, condition: PokemonAttackCondition) {
    super(false);
    this.damageMultiplier = damageMultiplier;
    this.condition = condition;
  }

  override canApply({ pokemon, opponent: target, move }: PreAttackModifyDamageAbAttrParams): boolean {
    return this.condition(pokemon, target, move);
  }

  override apply({ pokemon, damage, passive }: PreAttackModifyDamageAbAttrParams): void {
    const abilityName = passive
      ? (pokemon.getPassiveAbility?.()?.name ?? "패시브")
      : (pokemon.getAbility?.()?.name ?? "특성");

    (damage as any).__practiceLabel = abilityName;

    damage.value = toDmgValue(damage.value * this.damageMultiplier);
  }
}

/** Boosts direct move damage against a target with a non-volatile status. */
export class WeaknessBreakAbAttr extends DamageBoostAbAttr {
  constructor() {
    super(2, (_user, target, move) => {
      const effect = target?.status?.effect;
      return (
        move.category !== MoveCategory.STATUS
        && (target?.hasAbility(AbilityId.COMATOSE)
          || (effect != null
            && [
              StatusEffect.POISON,
              StatusEffect.TOXIC,
              StatusEffect.PARALYSIS,
              StatusEffect.BURN,
              StatusEffect.SLEEP,
              StatusEffect.FREEZE,
              StatusEffect.FROSTBITE,
            ].includes(effect)))
      );
    });
  }
}

/**
 * A battle-level escape restriction is not a trapping effect inflicted by a battler.
 * Match CommandPhase's global escape gates, with an explicit final-boss safeguard.
 */
export function isBattleEscapeRestricted(): boolean {
  const { currentBattle: battle, arena } = globalScene;
  if (!battle || !arena) {
    return true;
  }
  if (
    battle.battleSpec === BattleSpec.FINAL_BOSS
    || arena.biomeType === BiomeId.END
    || battle.battleType === BattleType.TRAINER
    || battle.mysteryEncounter?.encounterMode === MysteryEncounterMode.TRAINER_BATTLE
    || battle.mysteryEncounter?.fleeAllowed === false
    || kecleonShopManager.isTheftBattleActive()
  ) {
    return true;
  }

  const enemy = globalScene.getEnemyPokemon(false);
  return (
    !!enemy
    && (questManager.isActiveCatchQuestTarget(enemy.species.speciesId, battle.waveIndex)
      || questManager.isActiveHeldItemQuestPokemon(enemy.id, battle.waveIndex))
  );
}

/** Only a real opposing-side trap, not a self/field/system restriction, qualifies. */
export function canTrapPunisher(source: Pokemon, target: Pokemon, move: Move): boolean {
  if (
    !target
    || source === target
    || source.isPlayer() === target.isPlayer()
    || move.category === MoveCategory.STATUS
    || move.hasAttr("FixedDamageAttr")
    || move.hasAttr("OneHitKOAttr")
    || typeof source.isTrapped !== "function"
    || typeof target.isTrapped !== "function"
    || isBattleEscapeRestricted()
    || source.isTrapped()
    || !target.isTrapped()
  ) {
    return false;
  }

  // Move-based trapping: Mean Look, Thousand Waves, binding moves, etc.
  // No Retreat, Ingrain and other self-inflicted locks are not eligible.
  const trap = target.getTag(TrappedTag);
  const trapSource = trap?.getSourcePokemon();
  if (trapSource && trapSource.isPlayer() === source.isPlayer()) {
    return true;
  }

  // Ability-based trapping: use the same dispatcher/conditions as switching.
  const trapped = new BooleanHolder(false);
  const allies = source.isPlayer() ? globalScene.getPlayerField(true) : globalScene.getEnemyField(true);
  for (const ally of allies) {
    if (ally.isActive(true) && !ally.isFainted() && !ally.switchOutStatus) {
      applyAbAttrs("CheckTrappedAbAttr", { pokemon: ally, opponent: target, trapped, simulated: true });
      if (trapped.value) {
        return true;
      }
    }
  }
  return false;
}

export class TrapPunisherAbAttr extends DamageBoostAbAttr {
  constructor() {
    super(2, canTrapPunisher);
  }
}

export interface PreAttackModifyPowerAbAttrParams extends AugmentMoveInteractionAbAttrParams {
  /** Holds the base power of the move, which may be modified after ability application */
  power: NumberHolder;
}

/*
This base class *is* allowed to be invoked directly by `applyAbAttrs`.
As such, we require that all subclasses have compatible `apply` parameters.
To do this, we use the `Closed` type. This ensures that any subclass of `VariableMovePowerAbAttr`
may not modify the type of apply's parameter to an interface that introduces new fields
or changes the type of existing fields.
*/
export abstract class VariableMovePowerAbAttr extends PreAttackAbAttr {
  override canApply(_params: Closed<PreAttackModifyPowerAbAttrParams>): boolean {
    return true;
  }
  override apply(_params: Closed<PreAttackModifyPowerAbAttrParams>): void {}
}

export class MovePowerBoostAbAttr extends VariableMovePowerAbAttr {
  private condition: PokemonAttackCondition;
  private powerMultiplier: number;

  constructor(condition: PokemonAttackCondition, powerMultiplier: number, showAbility = false) {
    super(showAbility);
    this.condition = condition;
    this.powerMultiplier = powerMultiplier;
  }

  override canApply({ pokemon, opponent, move }: PreAttackModifyPowerAbAttrParams): boolean {
    return this.condition(pokemon, opponent, move);
  }

  override apply({ pokemon, power, passive }: PreAttackModifyPowerAbAttrParams): void {
    const abilityName = passive
      ? (pokemon.getPassiveAbility?.()?.name ?? "패시브")
      : (pokemon.getAbility?.()?.name ?? "특성");

    (power as any).__practiceLabel = abilityName;

    power.value = Math.floor(power.value * this.powerMultiplier);
  }
}

export class MoveTypePowerBoostAbAttr extends MovePowerBoostAbAttr {
  constructor(boostedType: PokemonType, powerMultiplier?: number) {
    super((pokemon, _defender, move) => pokemon?.getMoveType(move) === boostedType, powerMultiplier || 1.5, false);
  }
}

export class LowHpMoveTypePowerBoostAbAttr extends MoveTypePowerBoostAbAttr {
  // biome-ignore lint/complexity/noUselessConstructor: Changes the constructor params
  constructor(boostedType: PokemonType) {
    super(boostedType);
  }

  getCondition(): AbAttrCondition {
    return pokemon => pokemon.getHpRatio() <= 0.33;
  }
}

/**
 * Abilities which cause a variable amount of power increase.
 */
export class VariableMovePowerBoostAbAttr extends VariableMovePowerAbAttr {
  private mult: (user: Pokemon, target: Pokemon, move: Move) => number;

  /**
   * @param mult - A function which takes the user, target, and move, and returns the power multiplier. 1 means no multiplier.
   * @param showAbility - Whether to show the ability when it activates.
   */
  constructor(mult: (user: Pokemon, target: Pokemon, move: Move) => number, showAbility = true) {
    super(showAbility);
    this.mult = mult;
  }

  override canApply({ pokemon, opponent, move }: PreAttackModifyPowerAbAttrParams): boolean {
    return this.mult(pokemon, opponent, move) !== 1;
  }

  override apply({ pokemon, opponent, move, power }: PreAttackModifyPowerAbAttrParams): void {
    const multiplier = this.mult(pokemon, opponent, move);
    power.value *= multiplier;
  }
}

/**
 * Boosts the power of a Pokémon's move under certain conditions.
 */
export class FieldMovePowerBoostAbAttr extends AbAttr {
  // TODO: Refactor this class? It extends from base AbAttr but has preAttack methods and gets called directly instead of going through applyAbAttrsInternal
  private condition: PokemonAttackCondition;
  private powerMultiplier: number;

  /**
   * @param condition - A function that determines whether the power boost condition is met.
   * @param powerMultiplier - The multiplier to apply to the move's power when the condition is met.
   */
  constructor(condition: PokemonAttackCondition, powerMultiplier: number) {
    super(false);
    this.condition = condition;
    this.powerMultiplier = powerMultiplier;
  }

  public getCondition(): PokemonAttackCondition {
    return this.condition;
  }

  canApply(_params: PreAttackModifyPowerAbAttrParams): boolean {
    return true; // logic for this attr is handled in move.ts instead of normally
  }

  apply({ pokemon, opponent, move, power }: PreAttackModifyPowerAbAttrParams): void {
    if (this.condition(pokemon, opponent, move)) {
      power.value *= this.powerMultiplier;
    }
  }
}

/**
 * Boosts the power of a specific type of move.
 */
export class PreAttackFieldMoveTypePowerBoostAbAttr extends FieldMovePowerBoostAbAttr {
  /**
   * @param boostedType - The type of move that will receive the power boost.
   * @param powerMultiplier - The multiplier to apply to the move's power, defaults to 1.5 if not provided.
   */
  constructor(boostedType: PokemonType, powerMultiplier?: number) {
    super(
      (pokemon, _defender, move) => pokemon != null && move != null && pokemon.getMoveType(move) === boostedType,
      powerMultiplier ?? 1.5,
    );
  }
}

/**
 * Boosts the power of a specific type of move for all Pokemon in the field.
 * @extends PreAttackFieldMoveTypePowerBoostAbAttr
 */
export class FieldMoveTypePowerBoostAbAttr extends PreAttackFieldMoveTypePowerBoostAbAttr {}

export class FieldAllMovePowerBoostAbAttr extends FieldMovePowerBoostAbAttr {
  constructor(powerMultiplier: number = 4 / 3) {
    super(() => true, powerMultiplier);
  }
}

export class ConditionalFieldAllMovePowerBoostAbAttr extends FieldAllMovePowerBoostAbAttr {
  private readonly condition: (source: Pokemon, target: Pokemon, move: Move) => boolean;

  constructor(condition: (source: Pokemon, target: Pokemon, move: Move) => boolean, powerMultiplier: number) {
    super(powerMultiplier);
    this.condition = condition;
  }

  // ✅ 네 수집 로직이 이걸 보고 필터링함
  getCondition() {
    return this.condition;
  }
}

export class ConditionalDynamicFieldAllMovePowerBoostAbAttr extends FieldMovePowerBoostAbAttr {
  private readonly cond: (owner: Pokemon, target: Pokemon, move: Move) => boolean;
  private readonly multFn: (owner: Pokemon) => number;

  constructor(cond: (owner: Pokemon, target: Pokemon, move: Move) => boolean, multFn: (owner: Pokemon) => number) {
    super(() => true, 1);
    this.cond = cond;
    this.multFn = multFn;
  }

  getCondition() {
    return this.cond;
  }

  override apply({ pokemon: owner, simulated, power }: any): void {
    const mult = this.multFn(owner);
    power.value *= mult;

    if (!simulated) {
      console.log("[ANGE_AURA_DYNAMIC_APPLY]", owner.name, "mult=", mult);
    }
  }
}

/**
 * Boosts the power of a specific type of move for the user and its allies.
 * @extends PreAttackFieldMoveTypePowerBoostAbAttr
 */
export class UserFieldMoveTypePowerBoostAbAttr extends PreAttackFieldMoveTypePowerBoostAbAttr {}

/**
 * Boosts the power of moves in specified categories.
 * @extends FieldMovePowerBoostAbAttr
 */
export class AllyMoveCategoryPowerBoostAbAttr extends FieldMovePowerBoostAbAttr {
  constructor(boostedCategories: MoveCategory[], powerMultiplier: number) {
    super((_pokemon, defender, move) => {
      // ✅ AI 평가/특수 호출에서 move/defender가 없을 수 있음 → 그냥 스킵
      if (!move || !defender) {
        return false;
      }
      return boostedCategories.includes(move.category);
    }, powerMultiplier);
  }
}

export interface StatMultiplierAbAttrParams extends AbAttrBaseParams {
  /** The move being used by the user in the interaction*/
  move: Move;
  /** The stat to determine modification for*/
  stat: BattleStat;
  /** Holds the value of the stat, which may change after ability application. */
  statVal: NumberHolder;
}

export class StatMultiplierAbAttr extends AbAttr {
  declare private readonly _: never;

  // ✅ 단일 또는 복수 스탯 지원 (BattleStat로 통일)
  private stats: BattleStat[];
  private multiplier: number;
  private condition: PokemonAttackCondition | null;

  constructor(statOrStats: BattleStat | BattleStat[], multiplier: number, condition?: PokemonAttackCondition) {
    super(false);

    this.stats = Array.isArray(statOrStats) ? statOrStats : [statOrStats];
    this.multiplier = multiplier;
    this.condition = condition ?? null;
  }

  override canApply({ pokemon, move, stat }: StatMultiplierAbAttrParams): boolean {
    return this.stats.includes(stat) && (!this.condition || this.condition(pokemon, null, move));
  }

  override apply({ pokemon, statVal, stat, passive }: StatMultiplierAbAttrParams): void {
    const abilityName = passive
      ? (pokemon.getPassiveAbility?.()?.name ?? "패시브")
      : (pokemon.getAbility?.()?.name ?? "특성");

    const statName = Stat[stat] ?? "스탯";

    (statVal as any).__practiceLabel = `${abilityName}(${statName})`;

    // ACC and EVA hold fractional multipliers, not integer battle stats.
    if (stat === Stat.ACC || stat === Stat.EVA) {
      statVal.value *= this.multiplier;
    } else {
      statVal.value = Math.floor(statVal.value * this.multiplier);
    }

    globalScene.applyModifiers(PowerUpDiskModifier, pokemon.isPlayer(), pokemon, stat, statVal);

    const isVictoryStarLike =
      Math.abs(this.multiplier - 1.3) < 1e-9
      && [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD, Stat.EVA, Stat.ACC].includes(stat);

    if (isVictoryStarLike) {
      globalScene.applyModifiers(VictoryBadgeModifier, pokemon.isPlayer(), pokemon, statVal);
    }
  }
}

export interface AllyStatMultiplierAbAttrParams extends StatMultiplierAbAttrParams {
  /**
   * Whether abilities are being ignored during the interaction (e.g. due to a Mold-Breaker like effect).
   *
   * Note that some abilities that provide stat multipliers to allies apply their boosts regardless of this flag.
   */
  ignoreAbility: boolean;
}

/**
 * Multiplies a Stat from an ally pokemon's ability.
 */
export class AllyStatMultiplierAbAttr extends AbAttr {
  private stat: BattleStat;
  private multiplier: number;
  private ignorable: boolean;

  /**
   * @param stat - The stat being modified
   * @param multiplier - The multiplier to apply to the stat
   * @param ignorable - Whether the multiplier can be ignored by mold breaker-like moves and abilities
   */
  constructor(stat: BattleStat, multiplier: number, ignorable = true) {
    super(false);

    this.stat = stat;
    this.multiplier = multiplier;
    this.ignorable = ignorable;
  }

  /**
   * Multiply a Pokemon's Stat due to an Ally's ability.
   */
  apply({ statVal }: AllyStatMultiplierAbAttrParams) {
    statVal.value *= this.multiplier;
  }

  /**
   * @returns Whether the ability with this attribute can apply to the checked stat
   */
  canApply({ stat, ignoreAbility }: AllyStatMultiplierAbAttrParams): boolean {
    return stat === this.stat && !(ignoreAbility && this.ignorable);
  }
}

export interface AllyHeldItemShareAbAttrParams extends AbAttrBaseParams {
  /** 아이템 실제 소유자 */
  owner: Pokemon;

  /** 효과를 받으려는 포켓몬 */
  target: Pokemon;

  /** 적용 대상 아이템 modifier */
  modifier: PokemonHeldItemModifier;

  /** 틀깨기/특성무시 여부 */
  ignoreAbility: boolean;

  /** 공유 허용 여부 (false → true 로 바꾸면 공유) */
  allow: BooleanHolder;
}

/**
 * Allows sharing held item effects with allies.
 * (공생 특성용 AbAttr)
 */
export class AllyHeldItemShareAbAttr extends AbAttr {
  private ignorable: boolean;

  /**
   * @param ignorable - Whether this sharing can be ignored by mold breaker–like effects
   */
  constructor(ignorable = true) {
    super(false);
    this.ignorable = ignorable;
  }

  /**
   * Allow item sharing
   */
  apply({ allow }: AllyHeldItemShareAbAttrParams): void {
    allow.value = true;
  }

  /**
   * Whether sharing can apply in this context
   */
  canApply({ owner, target, ignoreAbility }: AllyHeldItemShareAbAttrParams): boolean {
    // 같은 편만 공유
    if (owner.isPlayer() !== target.isPlayer()) {
      return false;
    }

    // 둘 다 필드 위에 있어야 함
    if (!owner.isOnField() || !target.isOnField()) {
      return false;
    }

    // 특성 무시 중이면 ignorable 여부 확인
    if (ignoreAbility && this.ignorable) {
      return false;
    }

    return true;
  }
}

/**
 * Takes effect whenever the user's move succesfully executes, such as gorilla tactics' move-locking.
 * (More specifically, whenever a move is pushed to the move history)
 */
export class ExecutedMoveAbAttr extends AbAttr {
  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

/**
 * Ability attribute for {@linkcode AbilityId.GORILLA_TACTICS | Gorilla Tactics}
 * to lock the user into its first selected move.
 */
export class GorillaTacticsAbAttr extends ExecutedMoveAbAttr {
  constructor(showAbility = false) {
    super(showAbility);
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    // TODO: Consider whether checking against simulated makes sense here
    return !pokemon.getTag(BattlerTagType.GORILLA_TACTICS);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      pokemon.addTag(BattlerTagType.GORILLA_TACTICS);
    }
  }
}

/*
Subclasses that override the `canApply` and `apply` are not allowed to change the type of their parameters.
This is enforced via the `Closed` type.
*/
/**
 * Base class for abilities that apply some effect after the user's move successfully executes.
 */
export abstract class PostAttackAbAttr extends AbAttr {
  private attackCondition: PokemonAttackCondition;

  /** The default `attackCondition` requires that the selected move is a damaging move */
  constructor(
    attackCondition: PokemonAttackCondition = (_user, _target, move) => move.category !== MoveCategory.STATUS,
    showAbility = true,
  ) {
    super(showAbility);

    this.attackCondition = attackCondition;
  }

  /**
   * By default, this method checks that the move used is a damaging attack before
   * applying the effect of any inherited class.
   * This can be changed by providing a different {@linkcode attackCondition} to the constructor.
   * @see {@linkcode ConfusionOnStatusEffectAbAttr} for an example of an effect that does not require a damaging move.
   */
  override canApply({ pokemon, opponent, move }: Closed<PostMoveInteractionAbAttrParams>): boolean {
    return this.attackCondition(pokemon, opponent, move);
  }

  override apply(_params: Closed<PostMoveInteractionAbAttrParams>): void {}
}

/** Restores half of the actual HP damage dealt by each successful attack hit. */
export class InhaleAbAttr extends PostAttackAbAttr {
  override canApply({ pokemon, opponent, move, damage, simulated }: PostMoveInteractionAbAttrParams): boolean {
    return (
      !simulated
      && pokemon !== opponent
      && !pokemon.isFainted()
      && !pokemon.isFullHp()
      && !pokemon.getTag(BattlerTagType.HEAL_BLOCK)
      && move.category !== MoveCategory.STATUS
      && Number.isFinite(damage)
      && damage > 0
    );
  }

  override apply(params: PostMoveInteractionAbAttrParams): void {
    if (!this.canApply(params)) {
      return;
    }
    const { pokemon, damage } = params;
    const healAmount = toDmgValue(damage * 0.5);
    globalScene.phaseManager.unshiftNew(
      "PokemonHealPhase",
      pokemon.getPhaseKey(),
      healAmount,
      i18next.t("battle:regainHealth", { pokemonName: getPokemonNameWithAffix(pokemon) }),
      false,
      true,
    );
  }
}

export class PostAttackStealHeldItemAbAttr extends PostAttackAbAttr {
  private stealCondition: PokemonAttackCondition | null;
  private stolenItem?: PokemonHeldItemModifier;

  constructor(stealCondition?: PokemonAttackCondition) {
    super();

    this.stealCondition = stealCondition ?? null;
  }

  override canApply(params: PostMoveInteractionAbAttrParams): boolean {
    const { simulated, pokemon, opponent, move, hitResult } = params;
    // TODO: Revisit the hitResult check here.
    // The PostAttackAbAttr should should only be invoked in cases where the move successfully connected,
    // calling `super.canApply` already checks that the move was a damage move and not a status move.
    if (
      super.canApply(params)
      && !simulated
      && hitResult < HitResult.NO_EFFECT
      && (!this.stealCondition || this.stealCondition(pokemon, opponent, move))
    ) {
      const heldItems = this.getTargetHeldItems(opponent).filter(i => i.isTransferable);
      if (heldItems.length > 0) {
        // Ensure that the stolen item in testing is the same as when the effect is applied
        this.stolenItem = heldItems[pokemon.randBattleSeedInt(heldItems.length)];
        if (globalScene.canTransferHeldItemModifier(this.stolenItem, pokemon)) {
          return true;
        }
      }
    }
    this.stolenItem = undefined;
    return false;
  }

  override apply({ opponent, pokemon }: PostMoveInteractionAbAttrParams): void {
    const heldItems = this.getTargetHeldItems(opponent).filter(i => i.isTransferable);
    if (!this.stolenItem) {
      this.stolenItem = heldItems[pokemon.randBattleSeedInt(heldItems.length)];
    }
    if (globalScene.tryTransferHeldItemModifier(this.stolenItem, pokemon, false)) {
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:postAttackStealHeldItem", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          defenderName: opponent.name,
          stolenItemType: this.stolenItem.type.name,
        }),
      );
    }
    this.stolenItem = undefined;
  }

  getTargetHeldItems(target: Pokemon): PokemonHeldItemModifier[] {
    return globalScene.findModifiers(
      m => m instanceof PokemonHeldItemModifier && m.pokemonId === target.id,
      target.isPlayer(),
    ) as PokemonHeldItemModifier[];
  }
}

export class PostAttackApplyStatusEffectAbAttr extends PostDefendContactAbAttr {
  private contactRequired: boolean;
  private chance: number;
  private effects: StatusEffect[];

  constructor(contactRequired: boolean, chance: number, ...effects: StatusEffect[]) {
    super();

    this.contactRequired = contactRequired;
    this.chance = chance;
    this.effects = effects;
  }

  override canApply(params: PostMoveInteractionAbAttrParams): boolean {
    const { simulated, pokemon, move, opponent } = params;
    if (
      super.canApply(params)
      && (simulated
        || (!opponent.hasAbilityWithAttr("IgnoreMoveEffectsAbAttr")
          && pokemon !== opponent
          && (!this.contactRequired
            || move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: pokemon, target: opponent }))
          && pokemon.randBattleSeedInt(100) < this.chance
          && !pokemon.status))
    ) {
      const effect =
        this.effects.length === 1 ? this.effects[0] : this.effects[pokemon.randBattleSeedInt(this.effects.length)];
      return simulated || opponent.canSetStatus(effect, true, false, pokemon);
    }

    return false;
  }

  apply({ pokemon, opponent }: PostMoveInteractionAbAttrParams): void {
    const effect =
      this.effects.length === 1 ? this.effects[0] : this.effects[pokemon.randBattleSeedInt(this.effects.length)];
    opponent.trySetStatus(effect, pokemon);
  }
}

export class PostAttackContactApplyStatusEffectAbAttr extends PostAttackApplyStatusEffectAbAttr {
  constructor(chance: number, ...effects: StatusEffect[]) {
    super(true, chance, ...effects);
  }
}

export class PostAttackApplyBattlerTagAbAttr extends PostAttackAbAttr {
  private contactRequired: boolean;
  private chance: (user: Pokemon, target: Pokemon, move: Move) => number;
  private effects: BattlerTagType[];

  constructor(
    contactRequired: boolean,
    chance: (user: Pokemon, target: Pokemon, move: Move) => number,
    ...effects: BattlerTagType[]
  ) {
    super(undefined, false);

    this.contactRequired = contactRequired;
    this.chance = chance;
    this.effects = effects;
  }

  override canApply(params: PostMoveInteractionAbAttrParams): boolean {
    const { pokemon, move, opponent } = params;
    /**Battler tags inflicted by abilities post attacking are also considered additional effects.*/
    return (
      super.canApply(params)
      && !opponent.hasAbilityWithAttr("IgnoreMoveEffectsAbAttr")
      && pokemon !== opponent
      && (!this.contactRequired
        || move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: opponent, target: pokemon }))
      && pokemon.randBattleSeedInt(100) < this.chance(opponent, pokemon, move)
      && !pokemon.status
    );
  }

  override apply({ pokemon, simulated, opponent }: PostMoveInteractionAbAttrParams): void {
    if (!simulated) {
      const effect =
        this.effects.length === 1 ? this.effects[0] : this.effects[pokemon.randBattleSeedInt(this.effects.length)];
      opponent.addTag(effect);
    }
  }
}

export class PostDefendStealHeldItemAbAttr extends PostDefendAbAttr {
  private condition?: PokemonDefendCondition;
  private stolenItem?: PokemonHeldItemModifier;

  constructor(condition?: PokemonDefendCondition) {
    super();

    this.condition = condition;
  }

  override canApply({ simulated, pokemon, opponent, move, hitResult }: PostMoveInteractionAbAttrParams): boolean {
    if (!simulated && hitResult < HitResult.NO_EFFECT && (!this.condition || this.condition(pokemon, opponent, move))) {
      const heldItems = this.getTargetHeldItems(opponent).filter(i => i.isTransferable);
      if (heldItems.length > 0) {
        this.stolenItem = heldItems[pokemon.randBattleSeedInt(heldItems.length)];
        if (globalScene.canTransferHeldItemModifier(this.stolenItem, pokemon)) {
          return true;
        }
      }
    }
    return false;
  }

  override apply({ pokemon, opponent }: PostMoveInteractionAbAttrParams): void {
    const heldItems = this.getTargetHeldItems(opponent).filter(i => i.isTransferable);
    if (!this.stolenItem) {
      this.stolenItem = heldItems[pokemon.randBattleSeedInt(heldItems.length)];
    }
    if (globalScene.tryTransferHeldItemModifier(this.stolenItem, pokemon, false)) {
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:postDefendStealHeldItem", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          attackerName: opponent.name,
          stolenItemType: this.stolenItem.type.name,
        }),
      );
    }
    this.stolenItem = undefined;
  }

  getTargetHeldItems(target: Pokemon): PokemonHeldItemModifier[] {
    return globalScene.findModifiers(
      m => m instanceof PokemonHeldItemModifier && m.pokemonId === target.id,
      target.isPlayer(),
    ) as PokemonHeldItemModifier[];
  }
}

/**
 * Shared parameters used for abilities that apply an effect after the user is inflicted with a status condition.
 */
export interface PostSetStatusAbAttrParams extends AbAttrBaseParams {
  /** The pokemon that set the status condition, or `undefined` if not set by a pokemon */
  sourcePokemon?: Pokemon;
  /** The status effect that was set */
  effect: StatusEffect;
}

/*
Subclasses that override the `canApply` and `apply` methods of `PostSetStatusAbAttr` are not allowed to change the
type of their parameters. This is enforced via the Closed type.
*/
/**
 * Base class for defining all {@linkcode Ability} Attributes after a status effect has been set.
 */
export class PostSetStatusAbAttr extends AbAttr {
  canApply(_params: Closed<PostSetStatusAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostSetStatusAbAttrParams>): void {}
}

/**
 * If another Pokemon burns, paralyzes, poisons, or badly poisons this Pokemon,
 * that Pokemon receives the same non-volatile status condition as part of this
 * ability attribute. For Synchronize ability.
 */
export class SynchronizeStatusAbAttr extends PostSetStatusAbAttr {
  /**
   * @returns Whether the status effect that was set is one of the synchronizable statuses:
   * - {@linkcode StatusEffect.BURN | Burn}
   * - {@linkcode StatusEffect.PARALYSIS | Paralysis}
   * - {@linkcode StatusEffect.POISON | Poison}
   * - {@linkcode StatusEffect.TOXIC | Toxic}
   */
  override canApply({ sourcePokemon, effect }: PostSetStatusAbAttrParams): boolean {
    /** Synchronizable statuses */
    const syncStatuses = new Set<StatusEffect>([
      StatusEffect.BURN,
      StatusEffect.PARALYSIS,
      StatusEffect.POISON,
      StatusEffect.TOXIC,
    ]);

    // synchronize does not need to check canSetStatus because the ability shows even if it fails to set the status
    return (sourcePokemon ?? false) && syncStatuses.has(effect);
  }

  /**
   * If the `StatusEffect` that was set is Burn, Paralysis, Poison, or Toxic, and the status
   * was set by a source Pokemon, set the source Pokemon's status to the same `StatusEffect`.
   */
  override apply({ simulated, effect, sourcePokemon, pokemon }: PostSetStatusAbAttrParams): void {
    if (!simulated && sourcePokemon) {
      sourcePokemon.trySetStatus(effect, pokemon);
    }
  }
}

/**
 * Base class for abilities that apply an effect after the user knocks out an opponent in battle.
 *
 * Not to be confused with {@linkcode PostKnockOutAbAttr}, which applies after any pokemon is knocked out in battle.
 */
export class PostVictoryAbAttr extends AbAttr {
  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

export class PostVictoryStatStageChangeAbAttr extends PostVictoryAbAttr {
  private readonly changes: readonly StatChange[] | ((p: Pokemon) => readonly StatChange[]);

  constructor(
    changesOrStat:
      | readonly StatChange[]
      | ((p: Pokemon) => readonly StatChange[])
      | BattleStat
      | ((p: Pokemon) => BattleStat),
    stages?: number,
  ) {
    super();

    if (typeof stages === "number") {
      this.changes = (p: Pokemon) => [
        {
          stat:
            typeof changesOrStat === "function"
              ? (changesOrStat as (p: Pokemon) => BattleStat)(p)
              : (changesOrStat as BattleStat),
          stages,
        },
      ];
    } else {
      this.changes = changesOrStat as readonly StatChange[] | ((p: Pokemon) => readonly StatChange[]);
    }
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }

    const changes = typeof this.changes === "function" ? this.changes(pokemon) : this.changes;

    globalScene.phaseManager.unshiftNew("StatStageChangePhase", {
      battlerIndex: pokemon.getBattlerIndex(),
      changes,
      sourcePokemon: pokemon,
    });
  }
}

/** Raises the user's critical-hit stage by one after directly knocking out an opponent. */
export class CriticalChargeAbAttr extends PostVictoryAbAttr {
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.getCritStackStage() < 3;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated && pokemon.getCritStackStage() < 3) {
      // Existing tag overlap adds one stack; getCritStage already counts these stacks.
      pokemon.addTag(BattlerTagType.CRIT_STACKING_BOOST);
    }
  }
}

export class PostVictoryFormChangeAbAttr extends PostVictoryAbAttr {
  private formFunc: (p: Pokemon) => number;

  constructor(formFunc: (p: Pokemon) => number) {
    super(true);

    this.formFunc = formFunc;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const formIndex = this.formFunc(pokemon);
    return formIndex !== pokemon.formIndex;
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    }
  }
}

/**
 * Shared parameters used for abilities that apply an effect after a Pokemon (other than the user) is knocked out.
 */
export interface PostKnockOutAbAttrParams extends AbAttrBaseParams {
  /** The Pokemon that was knocked out */
  victim: Pokemon;
}

/**
 * Base class for ability attributes that apply after a Pokemon (other than the user) is knocked out, including indirectly.
 *
 * Not to be confused with {@linkcode PostVictoryAbAttr}, which applies after the user directly knocks out an opponent.
 */
export abstract class PostKnockOutAbAttr extends AbAttr {
  canApply(_params: Closed<PostKnockOutAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostKnockOutAbAttrParams>): void {}
}

export class PostKnockOutStatStageChangeAbAttr extends PostKnockOutAbAttr {
  private stat: BattleStat | ((p: Pokemon) => BattleStat);
  private stages: number;

  constructor(stat: BattleStat | ((p: Pokemon) => BattleStat), stages: number) {
    super();

    this.stat = stat;
    this.stages = stages;
  }

  override apply({ pokemon, victim, simulated }: PostKnockOutAbAttrParams): void {
    if (pokemon === victim) {
      return; // 자기 자신 KO는 무시
    }
    if (!simulated) {
      const stat = typeof this.stat === "function" ? this.stat(pokemon) : this.stat;
      globalScene.phaseManager.unshiftNew("StatStageChangePhase", pokemon.getBattlerIndex(), true, [stat], this.stages);
    }
  }
}

export class CopyFaintedAllyAbilityAbAttr extends PostKnockOutAbAttr {
  override canApply({ pokemon, victim }: PostKnockOutAbAttrParams): boolean {
    return pokemon.isPlayer() === victim.isPlayer() && victim.getAbility().isCopiable;
  }

  override apply({ pokemon, simulated, victim }: PostKnockOutAbAttrParams): void {
    if (!simulated) {
      pokemon.setTempAbility(victim.getAbility());
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:copyFaintedAllyAbility", {
          pokemonNameWithAffix: getPokemonNameWithAffix(victim),
          abilityName: allAbilities[victim.getAbility().id].name,
        }),
      );
    }
  }
}

export interface IgnoreOpponentStatStagesAbAttrParams extends AbAttrBaseParams {
  /** The stat to check for ignorability */
  stat: BattleStat;
  /** Holds whether the stat is ignored by the ability */
  ignored: BooleanHolder;
}
/**
 * Ability attribute for ignoring the opponent's stat changes
 * @param stats the stats that should be ignored
 */
export class IgnoreOpponentStatStagesAbAttr extends AbAttr {
  private stats: readonly BattleStat[];

  constructor(stats?: BattleStat[]) {
    super(false);

    this.stats = stats ?? BATTLE_STATS;
  }

  /**
   * @returns Whether `stat` is one of the stats ignored by the ability
   */
  override canApply({ stat }: IgnoreOpponentStatStagesAbAttrParams): boolean {
    return this.stats.includes(stat);
  }

  /**
   * Sets the ignored holder to true.
   */
  override apply({ ignored }: IgnoreOpponentStatStagesAbAttrParams): void {
    ignored.value = true;
  }
}

/**
 * Abilities with this attribute prevent the user from being affected by Intimidate.
 * @sealed
 */
export class IntimidateImmunityAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }

  getTriggerMessage({ pokemon }: AbAttrParamsWithCancel, abilityName: string, ..._args: any[]): string {
    return i18next.t("abilityTriggers:intimidateImmunity", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

export class PostIntimidateStatStageChangeAbAttr extends AbAttr {
  private stats: BattleStat[];
  private stages: number;
  private overwrites: boolean;

  constructor(stats: BattleStat[], stages: number, overwrites?: boolean) {
    super(true);
    this.stats = stats;
    this.stages = stages;
    this.overwrites = !!overwrites;
  }

  override apply({ pokemon, simulated, cancelled }: AbAttrParamsWithCancel): void {
    if (!simulated) {
      globalScene.phaseManager.pushNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        false,
        this.stats,
        this.stages,
      );
    }
    cancelled.value ||= this.overwrites;
  }
}

/**
 * Base class for defining all {@linkcode Ability} Attributes post summon
 * @see {@linkcode applyPostSummon()}
 */
/** Entry damage using the Hidden Epic confusion damage formula, without ability multipliers. */
/** Grants Protect on actual entry, including a successful Protect history entry. */
/** Recover HP on actual entry, without consuming a move or action. */
export class EmergencyHealAbAttr extends AbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return (
      !simulated
      && pokemon.isActive(true)
      && !pokemon.isFainted()
      && !pokemon.isFullHp()
      && !pokemon.getTag(BattlerTagType.HEAL_BLOCK)
    );
  }

  override apply({ pokemon, simulated, passive }: AbAttrBaseParams): void {
    if (
      simulated
      || !pokemon.isActive(true)
      || pokemon.isFainted()
      || pokemon.isFullHp()
      || pokemon.getTag(BattlerTagType.HEAL_BLOCK)
    ) {
      return;
    }
    const abilityName = (passive ? pokemon.getPassiveAbility() : pokemon.getAbility()).name;
    globalScene.phaseManager.unshiftNew(
      "PokemonHealPhase",
      pokemon.getPhaseKey(),
      toDmgValue(pokemon.getMaxHp() * 0.33),
      i18next.t("abilityTriggers:passiveRegen", {
        pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
        abilityName,
      }),
      true,
    );
  }
}

export class BattleBunkerAbAttr extends AbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return !simulated && pokemon.isActive(true) && !pokemon.isFainted() && !pokemon.getTag(BattlerTagType.PROTECTED);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || pokemon.isFainted() || !pokemon.isActive(true)) {
      return;
    }
    if (pokemon.addTag(BattlerTagType.PROTECTED, 0, MoveId.PROTECT, pokemon.id)) {
      // ProtectAttr reads successful move history, including indirect moves.
      // Do not run MovePhase, spend PP or consume the selected action.
      pokemon.pushMoveHistory({
        move: MoveId.PROTECT,
        targets: [pokemon.getBattlerIndex()],
        result: MoveResult.SUCCESS,
        useMode: MoveUseMode.INDIRECT,
      });
    }
  }
}

export class BattleForceAbAttr extends AbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return (
      !simulated
      && pokemon.isActive(true)
      && !pokemon.isFainted()
      && pokemon.getOpponents().some(target => !target.isFainted())
    );
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || pokemon.isFainted()) {
      return;
    }

    // Use stored stats and the existing stage formula, not the ability/item
    // multiplier pipeline used by getEffectiveStat or normal attack damage.
    const stat = (mon: Pokemon, kind: Stat.ATK | Stat.SPATK | Stat.DEF | Stat.SPDEF): number =>
      Math.max(
        1,
        Math.floor(
          mon.getStat(kind, false) * mon.getStatStageMultiplier(kind, undefined, undefined, true, false, true, true),
        ),
      );
    const atk = stat(pokemon, Stat.ATK);
    const spa = stat(pokemon, Stat.SPATK);
    const physical = atk >= spa;
    const offense = physical ? atk : spa;

    for (const target of pokemon.getOpponents().filter(p => !p.isFainted())) {
      const defense = stat(target, physical ? Stat.DEF : Stat.SPDEF);
      const damage = Math.max(
        1,
        toDmgValue(
          ((((2 * pokemon.level) / 5 + 2) * 40 * offense) / defense / 50 + 2)
            * (pokemon.randBattleSeedIntRange(85, 100) / 100),
        ),
      );
      target.damageAndUpdate(damage, {
        result: HitResult.EFFECTIVE,
        recordAttacksReceived: false,
        accumulateBide: false,
        postDamageOncePerMove: false,
      });
    }
  }
}

export abstract class PostSummonAbAttr extends AbAttr {
  /** Should the ability activate when gained in battle? This will almost always be true */
  private activateOnGain: boolean;

  constructor(showAbility = true, activateOnGain = true) {
    super(showAbility);
    this.activateOnGain = activateOnGain;
  }

  /**
   * @returns Whether the ability should activate when gained in battle
   */
  shouldActivateOnGain(): boolean {
    return this.activateOnGain;
  }

  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  /**
   * Applies ability post summon (after switching in)
   */
  apply(_params: Closed<AbAttrBaseParams>): void {}
}

/**
 * Base class for ability attributes which remove an effect on summon
 */
export abstract class PostSummonRemoveEffectAbAttr extends PostSummonAbAttr {}

/**
 * Removes specified arena tags when a Pokemon is summoned.
 */
export class PostSummonRemoveArenaTagAbAttr extends PostSummonAbAttr {
  private arenaTags: ArenaTagType[];

  /**
   * @param arenaTags {@linkcode ArenaTagType[]} - the arena tags to be removed
   */
  constructor(arenaTags: ArenaTagType[]) {
    super(true);

    this.arenaTags = arenaTags;
  }

  override canApply(_params: AbAttrBaseParams): boolean {
    return globalScene.arena.tags.some(tag => this.arenaTags.includes(tag.tagType));
  }

  override apply({ simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      for (const arenaTag of this.arenaTags) {
        globalScene.arena.removeTag(arenaTag);
      }
    }
  }
}

export class PostSummonReduceOpponentStatsAbAttr extends PostSummonAbAttr {
  private stats: Stat[];
  private multiplier: number;

  constructor(stats: Stat[], multiplier: number) {
    super(true); // PostSummon 시 적용
    this.stats = stats;
    this.multiplier = multiplier;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }

    const opponents = pokemon.getOpponents();

    for (const opponent of opponents) {
      for (const stat of this.stats) {
      }

      for (const stat of this.stats) {
        const statVal = new NumberHolder(opponent.getStat(stat));
        const hasApplied = new BooleanHolder(false);

        const fieldMultiply = new FieldMultiplyStatAbAttr(stat, this.multiplier);
        if (fieldMultiply.canApply({ stat, target: opponent, statVal, hasApplied })) {
          fieldMultiply.apply({ stat, target: opponent, statVal, hasApplied });
          // 소수점 버림 처리
          opponent.setStat(stat, Math.floor(statVal.value));
          console.log(` → ${Stat[stat]} after reduction: ${Math.floor(statVal.value)}`);
        }
      }
    }
  }
}

/**
 * Generic class to add an arena tag upon switching in
 */
export class PostSummonAddArenaTagAbAttr extends PostSummonAbAttr {
  private readonly tagType: ArenaTagType;
  private readonly turnCount: number;
  private readonly side?: ArenaTagSide;
  private readonly quiet?: boolean;
  private sourceId: number;

  constructor(showAbility: boolean, tagType: ArenaTagType, turnCount: number, side?: ArenaTagSide, quiet?: boolean) {
    super(showAbility);
    this.tagType = tagType;
    this.turnCount = turnCount;
    this.side = side;
    this.quiet = quiet;
  }

  public override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    this.sourceId = pokemon.id;
    if (!simulated) {
      globalScene.arena.addTag(this.tagType, this.turnCount, undefined, this.sourceId, this.side, this.quiet);
    }
  }
}

/** Sets both defensive screens on the summoning Pokemon's side. */
export class ScreenMakerAbAttr extends PostSummonAbAttr {
  constructor() {
    super(true);
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    return (
      !blocksFieldCreationByAbsoluteZone(pokemon)
      && [ArenaTagType.REFLECT, ArenaTagType.LIGHT_SCREEN].some(tag => !globalScene.arena.getTagOnSide(tag, side))
    );
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || blocksFieldCreationByAbsoluteZone(pokemon)) {
      return;
    }

    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    for (const tag of [ArenaTagType.REFLECT, ArenaTagType.LIGHT_SCREEN]) {
      if (!globalScene.arena.getTagOnSide(tag, side)) {
        globalScene.arena.addTag(tag, 5, undefined, pokemon.id, side);
      }
    }
  }
}

export class PostSummonMessageAbAttr extends PostSummonAbAttr {
  private messageFunc: (pokemon: Pokemon) => string;

  constructor(messageFunc: (pokemon: Pokemon) => string) {
    super(true);

    this.messageFunc = messageFunc;
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.phaseManager.queueMessage(this.messageFunc(pokemon));
    }
  }
}

export class PostSummonUnnamedMessageAbAttr extends PostSummonAbAttr {
  //Attr doesn't force pokemon name on the message
  private message: string;

  constructor(message: string) {
    super(true);

    this.message = message;
  }

  override apply({ simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.phaseManager.queueMessage(this.message);
    }
  }
}

export class PostSummonAddBattlerTagAbAttr extends PostSummonAbAttr {
  private tagType: BattlerTagType;
  private turnCount: number;

  constructor(tagType: BattlerTagType, turnCount: number, showAbility?: boolean) {
    super(showAbility);

    this.tagType = tagType;
    this.turnCount = turnCount;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.canAddTag(this.tagType);
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      pokemon.addTag(this.tagType, this.turnCount);
    }
  }
}

/**
 * Removes Specific battler tags when a Pokemon is summoned
 *
 * This should realistically only ever activate on gain rather than on summon
 */
export class PostSummonRemoveBattlerTagAbAttr extends PostSummonRemoveEffectAbAttr {
  private immuneTags: BattlerTagType[];

  /**
   * @param immuneTags - The {@linkcode BattlerTagType | battler tags} the Pokémon is immune to.
   */
  constructor(...immuneTags: BattlerTagType[]) {
    super();
    this.immuneTags = immuneTags;
  }

  public override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return this.immuneTags.some(tagType => !!pokemon.getTag(tagType));
  }

  public override apply({ pokemon }: AbAttrBaseParams): void {
    this.immuneTags.forEach(tagType => pokemon.removeTag(tagType));
  }
}

export class PostSummonStatStageChangeAbAttr extends PostSummonAbAttr {
  private stats: BattleStat[];
  private stages: number;
  private selfTarget: boolean;
  private intimidate: boolean;
  // Ability attributes are shared by all Pokémon. Keep the guard per source Pokémon,
  // battle and summon-data instance, not globally or by target battler slot.
  private readonly lastOpponentDrop = new WeakMap<
    Pokemon,
    {
      battle: typeof globalScene.currentBattle;
      summonData: Pokemon["summonData"];
    }
  >();

  constructor(stats: BattleStat[], stages: number, selfTarget?: boolean, intimidate?: boolean) {
    super(true);

    this.stats = [...stats];
    this.stages = stages;
    this.selfTarget = !!selfTarget;
    this.intimidate = !!intimidate;
  }

  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    if (this.selfTarget || this.stages >= 0 || simulated) {
      return true;
    }
    if (pokemon.getOpponents().length === 0) {
      return false;
    }
    const last = this.lastOpponentDrop.get(pokemon);
    return !last || last.battle !== globalScene.currentBattle || last.summonData !== pokemon.summonData;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || !this.canApply({ pokemon, simulated })) {
      return;
    }

    if (this.selfTarget) {
      // we unshift the StatStageChangePhase to put it right after the showAbility and not at the end of the
      // phase list (which could be after CommandPhase for example)
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        true,
        this.stats,
        this.stages,
      );
      return;
    }

    if (this.stages < 0) {
      // Mark before any nested ability/phase scheduling to prevent re-entrant application.
      this.lastOpponentDrop.set(pokemon, {
        battle: globalScene.currentBattle,
        summonData: pokemon.summonData,
      });
    }
    const seen = new Set<number>();
    for (const opponent of pokemon.getOpponents()) {
      if (seen.has(opponent.id)) {
        continue;
      }
      seen.add(opponent.id);
      const cancelled = new BooleanHolder(false);
      if (this.intimidate) {
        const params: AbAttrParamsWithCancel = { pokemon: opponent, cancelled, simulated };
        applyAbAttrs("IntimidateImmunityAbAttr", params);
        applyAbAttrs("PostIntimidateStatStageChangeAbAttr", params);

        if (opponent.getTag(BattlerTagType.SUBSTITUTE)) {
          cancelled.value = true;
        }
      }
      if (!cancelled.value) {
        globalScene.phaseManager.unshiftNew(
          "StatStageChangePhase",
          opponent.getBattlerIndex(),
          false,
          [...this.stats],
          this.stages,
          true,
          false,
          true,
          null,
          false,
          false,
          opponent.id,
        );
      }
    }
  }
}

export class PostSummonAllyHealAbAttr extends PostSummonAbAttr {
  private readonly healRatio: number;
  private readonly showAnim: boolean;

  constructor(healRatio: number, showAnim = false) {
    super();

    this.healRatio = healRatio || 4;
    this.showAnim = showAnim;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.getAlly()?.isActive(true) ?? false;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    const target = pokemon.getAlly();
    if (!simulated && target != null) {
      globalScene.phaseManager.unshiftNew(
        "PokemonHealPhase",
        target.getPhaseKey(),
        toDmgValue(pokemon.getMaxHp() / this.healRatio),
        i18next.t("abilityTriggers:postSummonAllyHeal", {
          pokemonNameWithAffix: getPokemonNameWithAffix(target),
          pokemonName: pokemon.name,
        }),
        true,
        !this.showAnim,
      );
    }
  }
}

export interface PostHealAbAttrParams extends AbAttrBaseParams {
  healed: number; // 실제 회복량
  preHealHpRatio: number; // ✅ 회복 직전 HP 비율(핵심)
  revive?: boolean; // (선택) 부활힐 제외하고 싶으면
}

export class DefeatistHealBonusAbAttr extends AbAttr {
  override canApply({ pokemon, healed, preHealHpRatio, revive }: PostHealAbAttrParams): boolean {
    if (healed <= 0) {
      return false; // 1이라도 회복했을 때만
    }
    if (revive) {
      return false; // 부활힐에도 주고 싶으면 이 줄 삭제
    }
    if (preHealHpRatio > 0.5) {
      return false; // ✅ "회복 직전" 무기력 상태일 때만
    }

    const bd: any = ((pokemon as any).battleData ??= {});
    if (bd.defeatistHealBonusUsed) {
      return false; // ✅ 전투당 1회
    }

    return true;
  }

  override apply({ pokemon, simulated }: PostHealAbAttrParams): void {
    const bd: any = ((pokemon as any).battleData ??= {});
    bd.defeatistHealBonusUsed = true;

    if (simulated) {
      return;
    }

    globalScene.phaseManager.unshiftNew(
      "StatStageChangePhase",
      pokemon.getBattlerIndex(),
      true,
      [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD],
      1,
      true, // showMessage 쓰는 프로젝트면 넣고
      false,
      false,
    );
  }
}

/**
 * Resets an ally's temporary stat boots to zero with no regard to
 * whether this is a positive or negative change
 * @param pokemon The {@link Pokemon} with this {@link AbAttr}
 * @param passive N/A
 * @param args N/A
 * @returns if the move was successful
 */
export class PostSummonClearAllyStatStagesAbAttr extends PostSummonAbAttr {
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.getAlly()?.isActive(true) ?? false;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    const target = pokemon.getAlly();
    if (!simulated && target != null) {
      for (const s of BATTLE_STATS) {
        target.setStatStage(s, 0);
      }

      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:postSummonClearAllyStats", {
          pokemonNameWithAffix: getPokemonNameWithAffix(target),
        }),
      );
    }
  }
}

/**
 * Download raises either the Attack stat or Special Attack stat by one stage depending on the foe's currently lowest defensive stat:
 * it will raise Attack if the foe's current Defense is lower than its current Special Defense stat;
 * otherwise, it will raise Special Attack.
 */
export class DownloadAbAttr extends PostSummonAbAttr {
  private enemyDef: number;
  private enemySpDef: number;
  private enemyCountTally: number;
  private stats: BattleStat[];

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    this.enemyDef = 0;
    this.enemySpDef = 0;
    this.enemyCountTally = 0;

    for (const opponent of pokemon.getOpponents()) {
      this.enemyCountTally++;
      this.enemyDef += opponent.getEffectiveStat(Stat.DEF);
      this.enemySpDef += opponent.getEffectiveStat(Stat.SPDEF);
    }
    this.enemyDef = Math.round(this.enemyDef / this.enemyCountTally);
    this.enemySpDef = Math.round(this.enemySpDef / this.enemyCountTally);
    return this.enemyDef > 0 && this.enemySpDef > 0;
  }

  /**
   * Checks to see if it is the opening turn (starting a new game), if so, Download won't work. This is because Download takes into account
   * vitamins and items, so it needs to use the Stat and the stat alone.
   */
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (this.enemyDef < this.enemySpDef) {
      this.stats = [Stat.ATK];
    } else {
      this.stats = [Stat.SPATK];
    }

    if (!simulated) {
      globalScene.phaseManager.unshiftNew("StatStageChangePhase", pokemon.getBattlerIndex(), false, this.stats, 1);
    }
  }
}

export class PostSummonWeatherChangeAbAttr extends PostSummonAbAttr {
  private weatherType: WeatherType;

  constructor(weatherType: WeatherType) {
    super();

    this.weatherType = weatherType;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    // The ability should not trigger while an opposing Absolute Zone holder is active.
    // Once it leaves the field the live lookup becomes false automatically.
    if (blocksFieldCreationByAbsoluteZone(pokemon)) {
      return false;
    }
    const weatherReplaceable =
      this.weatherType === WeatherType.HEAVY_RAIN
      || this.weatherType === WeatherType.HARSH_SUN
      || this.weatherType === WeatherType.STRONG_WINDS
      || !globalScene.arena.weather?.isImmutable();
    return weatherReplaceable && globalScene.arena.canSetWeather(this.weatherType);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetWeather(this.weatherType, pokemon);
    }
  }
}

/**
 * Terraform Zero on a holder without Terapagos's native Stellar transformation.
 * Clear both effects in one ability application so the once-per-battle condition
 * cannot consume the weather removal before the terrain removal.
 */
export class TerraformZeroOnSummonAbAttr extends PostSummonAbAttr {
  constructor() {
    // Only actual entry, not gaining this ability while already on the field.
    super(true, false);
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    if (
      (pokemon.species.speciesId === SpeciesId.TERAPAGOS && !pokemon.isFusion())
      || blocksFieldCreationByAbsoluteZone(pokemon)
      || pokemon.waveData.abilitiesApplied.has(AbilityId.TERAFORM_ZERO)
    ) {
      return false;
    }

    const arena = globalScene.arena;
    return arena.canSetWeather(WeatherType.NONE) || arena.canSetTerrain(TerrainType.NONE);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }

    const arena = globalScene.arena;
    let cleared = false;
    if (arena.canSetWeather(WeatherType.NONE)) {
      cleared = arena.trySetWeather(WeatherType.NONE, pokemon) || cleared;
    }
    if (arena.canSetTerrain(TerrainType.NONE)) {
      cleared = arena.trySetTerrain(TerrainType.NONE, true, pokemon) || cleared;
    }
    if (cleared) {
      pokemon.waveData.abilitiesApplied.add(AbilityId.TERAFORM_ZERO);
    }
  }
}

export class PostSummonTerrainChangeAbAttr extends PostSummonAbAttr {
  private terrainType: TerrainType;

  constructor(terrainType: TerrainType) {
    super();

    this.terrainType = terrainType;
  }

  override canApply(_params: AbAttrBaseParams): boolean {
    return globalScene.arena.canSetTerrain(this.terrainType);
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetTerrain(this.terrainType, false, pokemon);
    }
  }
}

/**
 * Heals a status effect if the Pokemon is afflicted with it upon switch in (or gain)
 */
export class PostSummonHealStatusAbAttr extends PostSummonRemoveEffectAbAttr {
  private readonly immuneEffects: readonly StatusEffect[];
  private statusHealed: StatusEffect;

  /**
   * @param immuneEffects - The {@linkcode StatusEffect}s the Pokémon is immune to.
   */
  constructor(...immuneEffects: StatusEffect[]) {
    super();
    this.immuneEffects = immuneEffects;
  }

  public override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const status = pokemon.status?.effect;
    const immuneEffects = this.immuneEffects;
    return status != null && (immuneEffects.length === 0 || immuneEffects.includes(status));
  }

  public override apply({ pokemon }: AbAttrBaseParams): void {
    // TODO: should probably check against simulated...
    const status = pokemon.status?.effect;
    if (status != null) {
      this.statusHealed = status;
      pokemon.resetStatus(false);
      pokemon.updateInfo();
    }
  }

  public override getTriggerMessage({ pokemon }: AbAttrBaseParams): string | null {
    if (this.statusHealed) {
      return getStatusEffectHealText(this.statusHealed, getPokemonNameWithAffix(pokemon));
    }
    return null;
  }
}

export class PostSummonFormChangeAbAttr extends PostSummonAbAttr {
  private formFunc: (p: Pokemon) => number;

  constructor(formFunc: (p: Pokemon) => number) {
    super(true);

    this.formFunc = formFunc;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return this.formFunc(pokemon) !== pokemon.formIndex;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    }
  }
}

/**
 * Attempts to copy a pokemon's ability
 *
 * @remarks
 * Hardcodes idiosyncrasies specific to trace, so should not be used for other abilities
 * that might copy abilities in the future
 * @sealed
 */
export class PostSummonCopyAbilityAbAttr extends PostSummonAbAttr {
  private target: Pokemon;
  private targetAbilityName: string;

  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    const targets = pokemon
      .getOpponents()
      .filter(t => t.getAbility().isCopiable || t.getAbility().id === AbilityId.WONDER_GUARD);
    if (targets.length === 0) {
      return false;
    }

    let target: Pokemon;
    // simulated call always chooses first target so as to not advance RNG
    if (targets.length > 1 && !simulated) {
      target = targets[randSeedInt(targets.length)];
    } else {
      target = targets[0];
    }

    this.target = target;
    this.targetAbilityName = allAbilities[target.getAbility().id].name;
    return true;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    // Protect against this somehow being called before canApply by ensuring target is defined
    if (!simulated && this.target) {
      pokemon.setTempAbility(this.target.getAbility());
      setAbilityRevealed(this.target);
      pokemon.updateInfo();
    }
  }

  getTriggerMessage({ pokemon }, _abilityName: string): string {
    return i18next.t("abilityTriggers:trace", {
      pokemonName: getPokemonNameWithAffix(pokemon),
      targetName: getPokemonNameWithAffix(this.target),
      abilityName: this.targetAbilityName,
    });
  }
}

/**
 * Removes supplied status effects from the user's field.
 */
export class PostSummonUserFieldRemoveStatusEffectAbAttr extends PostSummonAbAttr {
  private statusEffect: StatusEffect[];

  /**
   * @param statusEffect - The status effects to be removed from the user's field.
   */
  constructor(...statusEffect: StatusEffect[]) {
    super(false);

    this.statusEffect = statusEffect;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const party = pokemon.isPlayer() ? globalScene.getPlayerField() : globalScene.getEnemyField();
    return party.filter(p => p.isAllowedInBattle()).length > 0;
  }

  /**
   * Removes supplied status effect from the user's field when user of the ability is summoned.
   */
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }
    const party = pokemon.isPlayer() ? globalScene.getPlayerField() : globalScene.getEnemyField();
    const allowedParty = party.filter(p => p.isAllowedInBattle());

    for (const pokemon of allowedParty) {
      if (pokemon.status && this.statusEffect.includes(pokemon.status.effect)) {
        globalScene.phaseManager.queueMessage(
          getStatusEffectHealText(pokemon.status.effect, getPokemonNameWithAffix(pokemon)),
        );
        pokemon.resetStatus(false);
        pokemon.updateInfo();
      }
    }
  }
}

/** Attempt to copy the stat changes on an ally pokemon */
export class PostSummonCopyAllyStatsAbAttr extends PostSummonAbAttr {
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    if (!globalScene.currentBattle.double) {
      return false;
    }

    const ally = pokemon.getAlly();
    return !(ally == null || ally.getStatStages().every(s => s === 0));
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }
    const ally = pokemon.getAlly();
    if (ally != null) {
      for (const s of BATTLE_STATS) {
        pokemon.setStatStage(s, ally.getStatStage(s));
      }
      pokemon.updateInfo();
    }
  }

  getTriggerMessage({ pokemon }: AbAttrBaseParams, _abilityName: string): string {
    return i18next.t("abilityTriggers:costar", {
      pokemonName: getPokemonNameWithAffix(pokemon),
      allyName: getPokemonNameWithAffix(pokemon.getAlly()),
    });
  }
}

/**
 * Attribute used by {@linkcode AbilityId.IMPOSTER} to transform into a random opposing pokemon on entry.
 */
export class PostSummonTransformAbAttr extends PostSummonAbAttr {
  private targetIndex: BattlerIndex = BattlerIndex.ATTACKER;
  constructor() {
    super(true, false);
  }

  /**
   * Return the correct opponent for Imposter to copy, barring enemies with fusions, substitutes and illusions.
   * @param user - The {@linkcode Pokemon} with this ability.
   * @returns The {@linkcode Pokemon} to transform into, or `undefined` if none are eligible.
   * @remarks
   * This sets the private `targetIndex` field to the target's {@linkcode BattlerIndex} on success.
   */
  private getTarget(user: Pokemon): Pokemon | undefined {
    // As opposed to the mainline behavior of "always copy the opposite slot",
    // PKR Imposter instead attempts to copy a random eligible opposing Pokemon meeting Transform's criteria.
    // If none are eligible to copy, it will not activate.
    const targets = user.getOpponents().filter(opp => user.canTransformInto(opp));
    if (targets.length === 0) {
      return;
    }

    const mon = targets[user.randBattleSeedInt(targets.length)];
    this.targetIndex = mon.getBattlerIndex();
    return mon;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const target = this.getTarget(pokemon);

    return !!target;
  }

  override apply({ pokemon }: AbAttrBaseParams): void {
    globalScene.phaseManager.unshiftNew("PokemonTransformPhase", pokemon.getBattlerIndex(), this.targetIndex, true);
  }
}

/**
 * Reverts weather-based forms to their normal forms when the user is summoned.
 * Used by Cloud Nine and Air Lock.
 * @extends PostSummonAbAttr
 */
export class PostSummonWeatherSuppressedFormChangeAbAttr extends PostSummonAbAttr {
  override canApply(_params: AbAttrBaseParams): boolean {
    return getPokemonWithWeatherBasedForms().length > 0;
  }

  /**
   * Triggers {@linkcode Arena.triggerWeatherBasedFormChangesToNormal | triggerWeatherBasedFormChangesToNormal}
   */
  override apply({ simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.triggerWeatherBasedFormChangesToNormal();
    }
  }
}

/**
 * Triggers weather-based form change when summoned into an active weather.
 * Used by Forecast and Flower Gift.
 * @extends PostSummonAbAttr
 */
export class PostSummonFormChangeByWeatherAbAttr extends PostSummonAbAttr {
  private ability: AbilityId;

  constructor(ability: AbilityId) {
    super(true);

    this.ability = ability;
  }

  /**
   * Determine if the pokemon has a forme change that is triggered by the weather
   */
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    if (!nativeFormHolder(pokemon, this.ability)) {
      return false;
    }
    // 날씨 효과를 무시하는 아이템 확인 (예: Utility Umbrella)
    const ignoreWeather = globalScene
      .getActiveModifiers(IgnoreWeatherEffectsItemModifier)
      .some(mod => mod.pokemonId === pokemon.id);

    if (ignoreWeather) {
      console.log("Utility Umbrella active - Weather-based form change ignored on summon.");
      return false; // 발동 자체가 불가능하도록 처리
    }

    return !!pokemonFormChanges[pokemon.species.speciesId]?.some(
      fc => fc.findTrigger(SpeciesFormChangeWeatherTrigger) && fc.canChange(pokemon),
    );
  }

  /**
   * Calls the {@linkcode BattleScene.triggerPokemonFormChange | triggerPokemonFormChange}
   */
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeWeatherTrigger);
    }
  }
}

/**
 * Attribute implementing the effects of {@link https://bulbapedia.bulbagarden.net/wiki/Commander_(Ability) | Commander}.
 * When the source of an ability with this attribute detects a Dondozo as their active ally, the source "jumps
 * into the Dondozo's mouth", sharply boosting the Dondozo's stats, cancelling the source's moves, and
 * causing attacks that target the source to always miss.
 */
export class CommanderAbAttr extends AbAttr {
  constructor() {
    super(true);
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    // If the ally Dondozo is fainted or was previously "commanded" by
    // another Pokemon, this effect cannot apply.

    // TODO: Should this work with X + Dondozo fusions?
    const ally = pokemon.getAlly();
    return (
      globalScene.currentBattle?.double
      && ally != null
      && ally.isActive(true)
      && ally.species.speciesId === SpeciesId.DONDOZO
      && !(ally.isFainted() || ally.getTag(BattlerTagType.COMMANDED))
    );
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      // Lapse the source's semi-invulnerable tags (to avoid visual inconsistencies)
      pokemon.lapseTags(BattlerTagLapseType.MOVE_EFFECT);
      // Play an animation of the source jumping into the ally Dondozo's mouth
      globalScene.triggerPokemonBattleAnim(pokemon, PokemonAnimType.COMMANDER_APPLY);
      // Apply boosts from this effect to the ally Dondozo
      pokemon.getAlly()?.addTag(BattlerTagType.COMMANDED, 0, MoveId.NONE, pokemon.id);
      // Cancel the source Pokemon's next move (if a move is queued)
      globalScene.phaseManager.tryRemovePhase("MovePhase", phase => phase.pokemon === pokemon);
    }
  }
}

/**
 * Base class for ability attributes that apply their effect when their user switches out.
 */
export abstract class PreSwitchOutAbAttr extends AbAttr {
  constructor(showAbility = true) {
    super(showAbility);
  }

  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

/**
 * Resets all status effects on the user when it switches out.
 */
export class PreSwitchOutResetStatusAbAttr extends PreSwitchOutAbAttr {
  constructor() {
    super(false);
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.status != null;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      pokemon.resetStatus();
      pokemon.updateInfo();
    }
  }
}

/**
 * Clears Desolate Land/Primordial Sea/Delta Stream upon the Pokemon switching out.
 */
export class PreSwitchOutClearWeatherAbAttr extends PreSwitchOutAbAttr {
  override apply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    // TODO: Evaluate why this is returning a boolean rather than relay
    const weatherType = globalScene.arena.weather?.weatherType;
    let turnOffWeather = false;

    // Clear weather only if user's ability matches the weather and no other pokemon has the ability.
    switch (weatherType) {
      case WeatherType.HARSH_SUN:
        if (
          pokemon.hasAbility(AbilityId.DESOLATE_LAND)
          && globalScene
            .getField(true)
            .filter(p => p !== pokemon)
            .filter(p => p.hasAbility(AbilityId.DESOLATE_LAND)).length === 0
        ) {
          turnOffWeather = true;
        }
        break;
      case WeatherType.HEAVY_RAIN:
        if (
          pokemon.hasAbility(AbilityId.PRIMORDIAL_SEA)
          && globalScene
            .getField(true)
            .filter(p => p !== pokemon)
            .filter(p => p.hasAbility(AbilityId.PRIMORDIAL_SEA)).length === 0
        ) {
          turnOffWeather = true;
        }
        break;
      case WeatherType.STRONG_WINDS:
        if (
          pokemon.hasAbility(AbilityId.DELTA_STREAM)
          && globalScene
            .getField(true)
            .filter(p => p !== pokemon)
            .filter(p => p.hasAbility(AbilityId.DELTA_STREAM)).length === 0
        ) {
          turnOffWeather = true;
        }
        break;
    }

    if (simulated) {
      return turnOffWeather;
    }

    if (turnOffWeather) {
      globalScene.arena.trySetWeather(WeatherType.NONE);
      return true;
    }

    return false;
  }
}

export class PreSwitchOutHealAbAttr extends PreSwitchOutAbAttr {
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return !pokemon.isFainted() && !pokemon.isFullHp();
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || pokemon.isFainted()) {
      return;
    }
    const healAmount = Math.max(1, Math.floor(pokemon.getMaxHp() / 3));
    // Use the normal healing API so Hidden Epic's healing seal remains effective.
    if (pokemon.heal(healAmount) > 0) {
      void pokemon.updateInfo();
    }
  }
}

/**
 * Attribute for form changes that occur on switching out
 * @see {@linkcode applyPreSwitchOut}
 */
export class PreSwitchOutFormChangeAbAttr extends PreSwitchOutAbAttr {
  private formFunc: (p: Pokemon) => number;

  constructor(formFunc: (p: Pokemon) => number) {
    super();

    this.formFunc = formFunc;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return this.formFunc(pokemon) !== pokemon.formIndex;
  }

  /**
   * On switch out, trigger the form change to the one defined in the ability
   */
  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    }
  }
}

/**
 * Base class for ability attributes that apply their effect just before the user leaves the field
 */
export class PreLeaveFieldAbAttr extends AbAttr {
  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

/**
 * Clears Desolate Land/Primordial Sea/Delta Stream upon the Pokemon switching out.
 */
export class PreLeaveFieldClearWeatherAbAttr extends PreLeaveFieldAbAttr {
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const weatherType = globalScene.arena.weather?.weatherType;
    // Clear weather only if user's ability matches the weather and no other pokemon has the ability.
    switch (weatherType) {
      case WeatherType.HARSH_SUN:
        if (
          pokemon.hasAbility(AbilityId.DESOLATE_LAND)
          && globalScene
            .getField(true)
            .filter(p => p !== pokemon)
            .filter(p => p.hasAbility(AbilityId.DESOLATE_LAND)).length === 0
        ) {
          return true;
        }
        break;
      case WeatherType.HEAVY_RAIN:
        if (
          pokemon.hasAbility(AbilityId.PRIMORDIAL_SEA)
          && globalScene
            .getField(true)
            .filter(p => p !== pokemon)
            .filter(p => p.hasAbility(AbilityId.PRIMORDIAL_SEA)).length === 0
        ) {
          return true;
        }
        break;
      case WeatherType.STRONG_WINDS:
        if (
          pokemon.hasAbility(AbilityId.DELTA_STREAM)
          && globalScene
            .getField(true)
            .filter(p => p !== pokemon)
            .filter(p => p.hasAbility(AbilityId.DELTA_STREAM)).length === 0
        ) {
          return true;
        }
        break;
    }
    return false;
  }

  override apply({ simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetWeather(WeatherType.NONE);
    }
  }
}

/**
 * Updates the active {@linkcode SuppressAbilitiesTag} when a pokemon with {@linkcode AbilityId.NEUTRALIZING_GAS} leaves the field
 *
 * @sealed
 */
export class PreLeaveFieldRemoveSuppressAbilitiesSourceAbAttr extends PreLeaveFieldAbAttr {
  constructor() {
    super(false);
  }

  public override canApply(_params: AbAttrBaseParams): boolean {
    return !!globalScene.arena.getTag(ArenaTagType.NEUTRALIZING_GAS);
  }

  public override apply(_params: AbAttrBaseParams): void {
    const suppressTag = globalScene.arena.getTag(ArenaTagType.NEUTRALIZING_GAS) as SuppressAbilitiesTag;
    suppressTag.onSourceLeave(globalScene.arena);
  }
}

export interface PreStatStageChangeAbAttrParams extends AbAttrBaseParams {
  /** The stat being affected by the stat stage change */
  stat: BattleStat;
  /** The amount of stages to change by (negative if the stat is being decreased) */
  stages: number;
  /**
   * The source of the stat stage drop. May be omitted if the source of the stat drop is the user itself.
   *
   * @remarks
   * Currently, only used by {@linkcode ReflectStatStageChangeAbAttr} in order to reflect the stat stage change
   */
  source?: Pokemon;
  /** Holder that will be set to true if the stat stage change should be cancelled due to the ability */
  cancelled: BooleanHolder;
}

/**
 * Base class for ability attributes that apply their effect before a stat stage change.
 */
export abstract class PreStatStageChangeAbAttr extends AbAttr {
  canApply(_params: Closed<PreStatStageChangeAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PreStatStageChangeAbAttrParams>): void {}
}

/**
 * Reflect all {@linkcode BattleStat} reductions caused by other Pokémon's moves and Abilities.
 * Currently only applies to Mirror Armor.
 */
export class ReflectStatStageChangeAbAttr extends PreStatStageChangeAbAttr {
  /** {@linkcode BattleStat} to reflect */
  private reflectedStat?: BattleStat;

  override canApply({ source, cancelled }: PreStatStageChangeAbAttrParams): boolean {
    return !!source && !cancelled.value;
  }

  /**
   * Apply the {@linkcode ReflectStatStageChangeAbAttr} to an interaction
   */
  override apply({ source, cancelled, stat, simulated, stages }: PreStatStageChangeAbAttrParams): void {
    if (!source) {
      return;
    }
    this.reflectedStat = stat;
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        source.getBattlerIndex(),
        false,
        [stat],
        stages,
        true,
        false,
        true,
        null,
        true,
      );
    }
    cancelled.value = true;
  }

  getTriggerMessage({ pokemon }: PreStatStageChangeAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:protectStat", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
      statName: this.reflectedStat ? i18next.t(getStatKey(this.reflectedStat)) : i18next.t("battle:stats"),
    });
  }
}

/**
 * Protect one or all {@linkcode BattleStat} from reductions caused by other Pokémon's moves and Abilities
 */
export class ProtectStatAbAttr extends PreStatStageChangeAbAttr {
  /** {@linkcode BattleStat} to protect or `undefined` if **all** {@linkcode BattleStat} are protected */
  private readonly protectedStat?: BattleStat;

  constructor(protectedStat?: BattleStat) {
    super();
    if (protectedStat != null) {
      this.protectedStat = protectedStat;
    }
  }

  override canApply({ stat, cancelled }: PreStatStageChangeAbAttrParams): boolean {
    return !cancelled.value && (this.protectedStat == null || stat === this.protectedStat);
  }

  /**
   * Apply the {@linkcode ProtectedStatAbAttr} to an interaction
   */
  override apply({ cancelled }: PreStatStageChangeAbAttrParams): void {
    cancelled.value = true;
  }

  override getTriggerMessage({ pokemon }: PreStatStageChangeAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:protectStat", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
      statName: this.protectedStat ? i18next.t(getStatKey(this.protectedStat)) : i18next.t("battle:stats"),
    });
  }
}

export interface ConfusionOnStatusEffectAbAttrParams extends AbAttrBaseParams {
  /** The status effect that was applied */
  effect: StatusEffect;
  /** The move that applied the status effect */
  move: Move;
  /** The opponent that was inflicted with the status effect */
  opponent: Pokemon;
}

/**
 * This attribute applies confusion to the target whenever the user
 * directly poisons them with a move, e.g. Poison Puppeteer.
 * Called in {@linkcode StatusEffectAttr}.
 */
export class ConfusionOnStatusEffectAbAttr extends AbAttr {
  /** List of effects to apply confusion after */
  private effects: ReadonlySet<StatusEffect>;

  constructor(...effects: StatusEffect[]) {
    super();
    this.effects = new Set(effects);
  }

  /**
   * @returns Whether the ability can apply confusion to the opponent
   */
  override canApply({ opponent, effect }: ConfusionOnStatusEffectAbAttrParams): boolean {
    return this.effects.has(effect) && !opponent.isFainted() && opponent.canAddTag(BattlerTagType.CONFUSED);
  }

  /**
   * Applies confusion to the target pokemon.
   */
  override apply({ opponent, simulated, pokemon, move }: ConfusionOnStatusEffectAbAttrParams): void {
    console.log("[ABATTR][CONFUSION_ON_STATUS]", {
      source: pokemon.name,
      sourceId: pokemon.id,
      target: opponent.name,
      effect: StatusEffect[(arguments as any)[0]?.effect ?? -1],
      move: MoveId[move.id],
    });
    if (!simulated) {
      opponent.addTag(
        BattlerTagType.CONFUSED,
        pokemon.randBattleSeedIntRange(2, 5),
        move.id,
        pokemon.id, // ✅ sourceId = 혼란 건 포켓몬
      );
    }
  }
}

export interface PreSetStatusAbAttrParams extends AbAttrBaseParams {
  /** The status effect being applied */
  effect: StatusEffect;
  /** Holds whether the status effect is prevented by the ability */
  cancelled: BooleanHolder;
}

export class PreSetStatusAbAttr extends AbAttr {
  /** Return whether the ability attribute can be applied */
  canApply(_params: Closed<PreSetStatusAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PreSetStatusAbAttrParams>): void {}
}

/**
 * Provides immunity to status effects to specified targets.
 */
export class PreSetStatusEffectImmunityAbAttr extends PreSetStatusAbAttr {
  protected immuneEffects: StatusEffect[];

  /**
   * @param immuneEffects - An array of {@linkcode StatusEffect}s to prevent application.
   * If none are provided, will block **all** status effects regardless of type.
   */
  constructor(...immuneEffects: StatusEffect[]) {
    super();

    this.immuneEffects = immuneEffects;
  }

  override canApply({ effect }: PreSetStatusAbAttrParams): boolean {
    return (this.immuneEffects.length === 0 && effect !== StatusEffect.FAINT) || this.immuneEffects.includes(effect);
  }

  /**
   * Applies immunity to supplied status effects.
   */
  override apply({ cancelled }: PreSetStatusAbAttrParams): void {
    cancelled.value = true;
  }

  override getTriggerMessage({ pokemon, effect }: PreSetStatusAbAttrParams, abilityName: string): string {
    return this.immuneEffects.length > 0
      ? i18next.t("abilityTriggers:statusEffectImmunityWithName", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          abilityName,
          statusEffectName: getStatusEffectDescriptor(effect),
        })
      : i18next.t("abilityTriggers:statusEffectImmunity", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          abilityName,
        });
  }
}

// NOTE: There is a good amount of overlapping code between this
// and PreSetStatusEffectImmunity. However, we need these classes to be distinct
// as this one's apply method requires additional parameters
// TODO: Find away to avoid the code duplication without sacrificing
// the subclass split
/**
 * Provides immunity to status effects to the user.
 */
export class StatusEffectImmunityAbAttr extends PreSetStatusEffectImmunityAbAttr {}

export interface UserFieldStatusEffectImmunityAbAttrParams extends AbAttrBaseParams {
  /** The status effect being applied */
  effect: StatusEffect;
  /** Holds whether the status effect is prevented by the ability */
  cancelled: BooleanHolder;
  /** The target of the status effect */
  target: Pokemon;
  // TODO: It may be the case that callers are passing `null` in the case that the pokemon setting the status is the same as the target.
  // Evaluate this and update the tsdoc accordingly.
  /** The source of the status effect, or null if it is not coming from a pokemon */
  source: Pokemon | null;
}

/**
 * Provides immunity to status effects to the user's field.
 */
export class UserFieldStatusEffectImmunityAbAttr extends AbAttr {
  protected immuneEffects: StatusEffect[];

  /**
   * @param immuneEffects - An array of {@linkcode StatusEffect}s to prevent application.
   * If none are provided, will block **all** status effects regardless of type.
   */
  constructor(...immuneEffects: StatusEffect[]) {
    super();

    this.immuneEffects = immuneEffects;
  }

  override canApply({ effect, cancelled }: UserFieldStatusEffectImmunityAbAttrParams): boolean {
    return (
      (!cancelled.value && this.immuneEffects.length === 0 && effect !== StatusEffect.FAINT)
      || this.immuneEffects.includes(effect)
    );
  }

  /**
   * Set the `cancelled` value to true, indicating that the status effect is prevented.
   */
  override apply({ cancelled }: UserFieldStatusEffectImmunityAbAttrParams): void {
    cancelled.value = true;
  }
}

/**
 * Conditionally provides immunity to status effects for the user's field.
 *
 * Used by {@linkcode AbilityId.FLOWER_VEIL | Flower Veil}.
 */
export class ConditionalUserFieldStatusEffectImmunityAbAttr extends UserFieldStatusEffectImmunityAbAttr {
  /**
   * The condition for the field immunity to be applied.
   * @param target - The target of the status effect
   * @param source - The source of the status effect
   */
  private condition: (target: Pokemon, source: Pokemon | null) => boolean;

  /**
   * @param immuneEffects - An array of {@linkcode StatusEffect}s to prevent application.
   * If none are provided, will block **all** status effects regardless of type.
   */
  constructor(condition: (target: Pokemon, source: Pokemon | null) => boolean, ...immuneEffects: StatusEffect[]) {
    super(...immuneEffects);

    this.condition = condition;
  }

  /**
   * Evaluate the condition to determine if the {@linkcode ConditionalUserFieldStatusEffectImmunityAbAttr} can be applied.
   * @returns Whether the ability can be applied to cancel the status effect.
   */
  override canApply(params: UserFieldStatusEffectImmunityAbAttrParams): boolean {
    return this.condition(params.target, params.source) && super.canApply(params);
  }

  /**
   * Set the `cancelled` value to true, indicating that the status effect is prevented.
   */
  override apply({ cancelled }: UserFieldStatusEffectImmunityAbAttrParams): void {
    cancelled.value = true;
  }
}

export interface ConditionalUserFieldProtectStatAbAttrParams extends AbAttrBaseParams {
  /** The stat being affected by the stat stage change */
  stat: BattleStat;
  /** Holds whether the stat stage change is prevented by the ability */
  cancelled: BooleanHolder;
  // TODO: consider making this required and not inherit from PreStatStageChangeAbAttr
  /** The target of the stat stage change */
  target?: Pokemon;
}

/**
 * Conditionally provides immunity to stat drop effects to the user's field.
 *
 * Used by {@linkcode AbilityId.FLOWER_VEIL | Flower Veil}.
 */
export class ConditionalUserFieldProtectStatAbAttr extends PreStatStageChangeAbAttr {
  /** {@linkcode BattleStat} to protect or `undefined` if **all** {@linkcode BattleStat} are protected */
  protected protectedStat?: BattleStat;

  /** If the method evaluates to true, the stat will be protected. */
  protected condition: (target: Pokemon) => boolean;

  constructor(condition: (target: Pokemon) => boolean, _protectedStat?: BattleStat) {
    super();
    this.condition = condition;
  }

  /**
   * @returns Whether the ability can be used to cancel the stat stage change.
   */
  override canApply({ stat, cancelled, target }: ConditionalUserFieldProtectStatAbAttrParams): boolean {
    if (!target) {
      return false;
    }
    return !cancelled.value && (this.protectedStat == null || stat === this.protectedStat) && this.condition(target);
  }

  /**
   * Apply the {@linkcode ConditionalUserFieldStatusEffectImmunityAbAttr} to an interaction
   */
  override apply({ cancelled }: ConditionalUserFieldProtectStatAbAttrParams): void {
    cancelled.value = true;
  }
}

export interface PreApplyBattlerTagAbAttrParams extends AbAttrBaseParams {
  /** The tag being applied */
  tag: BattlerTag;
  /** Holds whether the tag is prevented by the ability */
  cancelled: BooleanHolder;
}

/**
 * Base class for ability attributes that apply their effect before a BattlerTag {@linkcode BattlerTag} is applied.
 *
 * ⚠️ Subclasses violate Liskov Substitution Principle, so this class must not be provided to {@linkcode applyAbAttrs}
 */
export abstract class PreApplyBattlerTagAbAttr extends AbAttr {
  canApply(_params: PreApplyBattlerTagAbAttrParams): boolean {
    return true;
  }

  apply(_params: PreApplyBattlerTagAbAttrParams): void {}
}

// Intentionally not exported because this shouldn't be able to be passed to `applyAbAttrs`. It only exists so that
// PreApplyBattlerTagImmunityAbAttr and UserFieldPreApplyBattlerTagImmunityAbAttr can avoid code duplication
// while preserving type safety. (Since the UserField version require an additional parameter, target, in its apply methods)
abstract class BaseBattlerTagImmunityAbAttr<P extends PreApplyBattlerTagAbAttrParams> extends PreApplyBattlerTagAbAttr {
  protected immuneTagTypes: BattlerTagType[];

  constructor(immuneTagTypes: BattlerTagType | BattlerTagType[]) {
    super(true);

    this.immuneTagTypes = coerceArray(immuneTagTypes);
  }

  override canApply({ cancelled, tag }: P): boolean {
    return !cancelled.value && this.immuneTagTypes.includes(tag.tagType);
  }

  override apply({ cancelled }: P): void {
    cancelled.value = true;
  }

  override getTriggerMessage({ pokemon, tag }: P, abilityName: string): string {
    return i18next.t("abilityTriggers:battlerTagImmunity", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
      battlerTagName: tag.getDescriptor(),
    });
  }
}

// TODO: The battler tag ability attributes are in dire need of improvement
// It is unclear why there is a `PreApplyBattlerTagImmunityAbAttr` class that isn't used,
// and then why there's a BattlerTagImmunityAbAttr class as well.

/**
 * Provides immunity to BattlerTags {@linkcode BattlerTag} to specified targets.
 *
 * This does not check whether the tag is already applied; that check should happen in the caller.
 */
export class PreApplyBattlerTagImmunityAbAttr extends BaseBattlerTagImmunityAbAttr<PreApplyBattlerTagAbAttrParams> {}

/**
 * Provides immunity to BattlerTags {@linkcode BattlerTag} to the user.
 */
export class BattlerTagImmunityAbAttr extends PreApplyBattlerTagImmunityAbAttr {}

export interface UserFieldBattlerTagImmunityAbAttrParams extends PreApplyBattlerTagAbAttrParams {
  /** The pokemon that the battler tag is being applied to */
  target: Pokemon;
}
/**
 * Provides immunity to BattlerTags {@linkcode BattlerTag} to the user's field.
 */
export class UserFieldBattlerTagImmunityAbAttr extends BaseBattlerTagImmunityAbAttr<UserFieldBattlerTagImmunityAbAttrParams> {}

export class ConditionalUserFieldBattlerTagImmunityAbAttr extends UserFieldBattlerTagImmunityAbAttr {
  private condition: (target: Pokemon) => boolean;

  /**
   * Determine whether the {@linkcode ConditionalUserFieldBattlerTagImmunityAbAttr} can be applied by passing the target pokemon to the condition.
   * @returns Whether the ability can be used to cancel the battler tag
   */
  override canApply(params: UserFieldBattlerTagImmunityAbAttrParams): boolean {
    return super.canApply(params) && this.condition(params.target);
  }

  constructor(condition: (target: Pokemon) => boolean, immuneTagTypes: BattlerTagType | BattlerTagType[]) {
    super(immuneTagTypes);

    this.condition = condition;
  }
}

export interface BlockCritAbAttrParams extends AbAttrBaseParams {
  /**
   * Holds a boolean that will be set to `true` if the user's ability prevents the attack from being a critical hit
   */
  readonly blockCrit: BooleanHolder;
}

export class BlockCritAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  /**
   * Apply the block crit ability by setting the value in the provided boolean holder to `true`.
   */
  override apply({ blockCrit }: BlockCritAbAttrParams): void {
    blockCrit.value = true;
  }
}

export interface BonusCritAbAttrParams extends AbAttrBaseParams {
  /** Holds the crit stage that may be modified by ability application */
  critStage: NumberHolder;
}

export class BonusCritAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  /**
   * Apply the bonus crit ability by increasing the value in the provided number holder by 1
   */
  override apply({ critStage }: BonusCritAbAttrParams): void {
    critStage.value += 1;
  }
}

export interface MultCritAbAttrParams extends AbAttrBaseParams {
  /** The critical hit multiplier that may be modified by ability application */
  critMult: NumberHolder;
}

export class MultCritAbAttr extends AbAttr {
  public multAmount: number;

  constructor(multAmount: number) {
    super(false);

    this.multAmount = multAmount;
  }

  override canApply({ critMult }: MultCritAbAttrParams): boolean {
    return critMult.value > 1;
  }

  override apply({ critMult }: MultCritAbAttrParams): void {
    critMult.value *= this.multAmount;
  }
}

export interface ConditionalCritAbAttrParams extends AbAttrBaseParams {
  /** Holds a boolean that will be set to true if the attack is guaranteed to crit */
  target: Pokemon;
  /** The move being used */
  move: Move;
  /** Holds whether the attack will critically hit */
  isCritical: BooleanHolder;
}

/**
 * Guarantees a critical hit according to the given condition, except if target prevents critical hits. ie. Merciless
 */
export class ConditionalCritAbAttr extends AbAttr {
  private condition: PokemonAttackCondition;

  constructor(condition: PokemonAttackCondition, _checkUser?: boolean) {
    super(false);

    this.condition = condition;
  }

  override canApply({ isCritical, pokemon, target, move }: ConditionalCritAbAttrParams): boolean {
    return !isCritical.value && this.condition(pokemon, target, move);
  }

  override apply({ isCritical }: ConditionalCritAbAttrParams): void {
    isCritical.value = true;
  }
}

export class BlockNonDirectDamageAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

/**
 * This attribute will block any status damage that you put in the parameter.
 */
export class BlockStatusDamageAbAttr extends AbAttr {
  private effects: StatusEffect[];

  /**
   * @param effects - The status effect(s) that will be blocked from damaging the ability pokemon
   */
  constructor(...effects: StatusEffect[]) {
    super(false);

    this.effects = effects;
  }

  override canApply({ pokemon }: AbAttrParamsWithCancel): boolean {
    return !!pokemon.status?.effect && this.effects.includes(pokemon.status.effect);
  }

  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

export class BlockOneHitKOAbAttr extends AbAttr {
  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

export interface ChangeMovePriorityAbAttrParams extends AbAttrBaseParams {
  /** The move being used */
  move: Move;
  /** The priority of the move being used */
  priority: NumberHolder;
}

/**
 * This governs abilities that alter the priority of moves
 * Abilities: Prankster, Gale Wings, Triage, Mycelium Might, Stall
 * Note - Quick Claw has a separate and distinct implementation outside of priority
 *
 * @sealed
 */
export class ChangeMovePriorityAbAttr extends AbAttr {
  private moveFunc: (pokemon: Pokemon, move: Move) => boolean;
  private changeAmount: number;

  /**
   * @param moveFunc - applies priority-change to moves that meet the condition
   * @param changeAmount - The amount of priority added or subtracted
   */
  constructor(moveFunc: (pokemon: Pokemon, move: Move) => boolean, changeAmount: number) {
    super(false);

    this.moveFunc = moveFunc;
    this.changeAmount = changeAmount;
  }

  override canApply({ pokemon, move }: ChangeMovePriorityAbAttrParams): boolean {
    return this.moveFunc(pokemon, move);
  }

  override apply({ priority }: ChangeMovePriorityAbAttrParams): void {
    priority.value += this.changeAmount;
  }
}

export class IgnoreContactAbAttr extends AbAttr {
  declare private readonly _: never;
}

/**
 * Shared interface for attributes that respond to a weather.
 */
export interface PreWeatherEffectAbAttrParams extends AbAttrParamsWithCancel {
  /** The weather effect for the interaction. `null` is treated as no weather */
  weather: Weather | null;
}

export abstract class PreWeatherEffectAbAttr extends AbAttr {
  override canApply(_params: Closed<PreWeatherEffectAbAttrParams>): boolean {
    return true;
  }

  override apply(_params: Closed<PreWeatherEffectAbAttrParams>): void {}
}

/**
 * Base class for abilities that apply an effect before a weather effect is applied.
 */
export abstract class PreWeatherDamageAbAttr extends PreWeatherEffectAbAttr {}

export class BlockWeatherDamageAttr extends PreWeatherDamageAbAttr {
  private weatherTypes: WeatherType[];

  constructor(...weatherTypes: WeatherType[]) {
    super(false);

    this.weatherTypes = weatherTypes;
  }

  override canApply({ weather }: PreWeatherEffectAbAttrParams): boolean {
    if (!weather) {
      return false;
    }
    const weatherType = weather.weatherType;
    return this.weatherTypes.length === 0 || this.weatherTypes.includes(weatherType);
  }

  override apply({ cancelled }: PreWeatherEffectAbAttrParams): void {
    cancelled.value = true;
  }
}

export class SuppressWeatherEffectAbAttr extends PreWeatherEffectAbAttr {
  public readonly affectsImmutable: boolean;

  constructor(affectsImmutable = false) {
    super(true);

    this.affectsImmutable = affectsImmutable;
  }

  override canApply({ weather }: PreWeatherEffectAbAttrParams): boolean {
    if (!weather) {
      return false;
    }
    return this.affectsImmutable || weather.isImmutable();
  }

  override apply({ cancelled }: PreWeatherEffectAbAttrParams): void {
    cancelled.value = true;
  }
}

/**
 * Condition function to applied to abilities related to Sheer Force.
 * Checks if last move used against target was affected by a Sheer Force user and:
 * Disables: Color Change, Pickpocket, Berserk, Anger Shell
 * @returns An {@linkcode AbAttrCondition} to disable the ability under the proper conditions.
 */
function getSheerForceHitDisableAbCondition(): AbAttrCondition {
  return (pokemon: Pokemon) => {
    const lastReceivedAttack = pokemon.turnData.attacksReceived[0];
    if (!lastReceivedAttack) {
      return true;
    }

    const lastAttacker = pokemon.getOpponents().find(p => p.id === lastReceivedAttack.sourceId);
    if (!lastAttacker) {
      return true;
    }

    /** `true` if the last move's chance is above 0 and the last attacker's ability is sheer force */
    const SheerForceAffected =
      allMoves[lastReceivedAttack.move].chance >= 0 && lastAttacker.hasAbility(AbilityId.SHEER_FORCE);

    return !SheerForceAffected;
  };
}

function getWeatherCondition(...weatherTypes: WeatherType[]): AbAttrCondition {
  return (pokemon: Pokemon) => {
    if (!globalScene?.arena) {
      return false;
    }

    const requestsSun = weatherTypes.includes(WeatherType.SUNNY) || weatherTypes.includes(WeatherType.HARSH_SUN);

    const hasMegaSol =
      pokemon.getAbility().hasAttr("MegaSolAbAttr") || pokemon.getPassiveAbility()?.hasAttr("MegaSolAbAttr");

    if (requestsSun && hasMegaSol) {
      return true;
    }

    if (globalScene.arena.weather?.isEffectSuppressed()) {
      return false;
    }

    const weatherType = globalScene.arena.weather?.weatherType;

    return weatherType !== undefined && weatherTypes.includes(weatherType);
  };
}

function getAnticipationCondition(): AbAttrCondition {
  return (pokemon: Pokemon) => {
    for (const opponent of pokemon.getOpponents()) {
      for (const move of opponent.moveset) {
        // ignore null/undefined moves
        if (!move) {
          continue;
        }
        // the move's base type (not accounting for variable type changes) is super effective
        if (
          move.getMove().is("AttackMove")
          && pokemon.getAttackTypeEffectiveness(move.getMove().type, opponent, true, undefined, move.getMove()) >= 2
        ) {
          return true;
        }
        // move is a OHKO
        if (move.getMove().hasAttr("OneHitKOAttr")) {
          return true;
        }
        // edge case for hidden power, type is computed
        if (move.getMove().id === MoveId.HIDDEN_POWER) {
          const iv_val = Math.floor(
            (((opponent.ivs[Stat.HP] & 1)
              + (opponent.ivs[Stat.ATK] & 1) * 2
              + (opponent.ivs[Stat.DEF] & 1) * 4
              + (opponent.ivs[Stat.SPD] & 1) * 8
              + (opponent.ivs[Stat.SPATK] & 1) * 16
              + (opponent.ivs[Stat.SPDEF] & 1) * 32)
              * 15)
              / 63,
          );

          const type = [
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
          ][iv_val];

          if (pokemon.getAttackTypeEffectiveness(type, opponent) >= 2) {
            return true;
          }
        }
      }
    }
    return false;
  };
}

/**
 * Creates an ability condition that causes the ability to fail if that ability
 * has already been used by that pokemon that battle. It requires an ability to
 * be specified due to current limitations in how conditions on abilities work.
 * @param {AbilityId} ability The ability to check if it's already been applied
 * @returns {AbAttrCondition} The condition
 */
function getOncePerBattleCondition(ability: AbilityId): AbAttrCondition {
  return (pokemon: Pokemon) => {
    return !pokemon.waveData.abilitiesApplied.has(ability);
  };
}

/**
 * @sealed
 */
export class ForewarnAbAttr extends PostSummonAbAttr {
  constructor() {
    super(true);
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    // 시뮬레이션 단계에서는 아무 것도 하지 않음
    if (simulated) {
      return;
    }

    let maxPowerSeen = 0;
    let maxMove = "";
    for (const opponent of pokemon.getOpponents()) {
      for (const move of opponent.moveset) {
        if (!move) {
          continue;
        }

        const m = move.getMove();
        let movePower = 0;

        if (m.is("StatusMove")) {
          movePower = 1;
        } else if (m.hasAttr("OneHitKOAttr")) {
          movePower = 150;
        } else if (m.id === MoveId.COUNTER || m.id === MoveId.MIRROR_COAT || m.id === MoveId.METAL_BURST) {
          movePower = 120;
        } else if (m.power === -1) {
          movePower = 80;
        } else {
          movePower = m.power ?? 0;
        }

        if (movePower > maxPowerSeen) {
          maxPowerSeen = movePower;
          maxMove = move.getName();
        }
      }
    }

    if (maxMove) {
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:forewarn", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          moveName: maxMove,
        }),
      );
    }
  }
}

/**
 * Ability attribute that reveals the abilities of all opposing Pokémon when the Pokémon with this ability is summoned.
 * @sealed
 */
export class FriskAbAttr extends PostSummonAbAttr {
  constructor() {
    super(true);
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      for (const opponent of pokemon.getOpponents()) {
        globalScene.phaseManager.queueMessage(
          i18next.t("abilityTriggers:frisk", {
            pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
            opponentName: opponent.name,
            opponentAbilityName: opponent.getAbility().name,
          }),
        );
        setAbilityRevealed(opponent);
      }
    }
  }
}

export interface PostWeatherChangeAbAttrParams extends AbAttrBaseParams {
  /** The kind of the weather that was just changed to */
  weather: WeatherType;
}

/**
 * Base class for ability attributes that apply their effect after a weather change.
 */
export abstract class PostWeatherChangeAbAttr extends AbAttr {
  canApply(_params: Closed<PostWeatherChangeAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostWeatherChangeAbAttrParams>): void {}
}

/**
 * Triggers weather-based form change when weather changes.
 * Used by Forecast and Flower Gift.
 *
 * @sealed
 */
export class PostWeatherChangeFormChangeAbAttr extends PostWeatherChangeAbAttr {
  private ability: AbilityId;
  private formRevertingWeathers: WeatherType[];

  constructor(ability: AbilityId, formRevertingWeathers: WeatherType[]) {
    super(false);

    this.ability = ability;
    this.formRevertingWeathers = formRevertingWeathers;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    const isCastformWithForecast =
      pokemon.species.speciesId === SpeciesId.CASTFORM && this.ability === AbilityId.FORECAST;
    const isCherrimWithFlowerGift =
      pokemon.species.speciesId === SpeciesId.CHERRIM && this.ability === AbilityId.FLOWER_GIFT;

    return !pokemon.isFusion() && (isCastformWithForecast || isCherrimWithFlowerGift);
  }

  /**
   * Calls {@linkcode Arena.triggerWeatherBasedFormChangesToNormal | triggerWeatherBasedFormChangesToNormal} when the
   * weather changed to form-reverting weather, otherwise calls {@linkcode Arena.triggerWeatherBasedFormChanges | triggerWeatherBasedFormChanges}
   */
  override apply({ simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }

    // TODO: investigate why this is not using the weatherType parameter
    // and is instead reading the weather from the global scene

    const weatherType = globalScene.arena.weather?.weatherType;

    if (weatherType && this.formRevertingWeathers.includes(weatherType)) {
      globalScene.arena.triggerWeatherBasedFormChangesToNormal();
    } else {
      globalScene.arena.triggerWeatherBasedFormChanges();
    }
  }
}

/**
 * Add a battler tag to the pokemon when the weather changes.
 * @sealed
 */
export class PostWeatherChangeAddBattlerTagAttr extends PostWeatherChangeAbAttr {
  private tagType: BattlerTagType;
  private turnCount: number;
  private weatherTypes: WeatherType[];

  constructor(tagType: BattlerTagType, turnCount: number, ...weatherTypes: WeatherType[]) {
    super();

    this.tagType = tagType;
    this.turnCount = turnCount;
    this.weatherTypes = weatherTypes;
  }

  override canApply({ weather, pokemon }: PostWeatherChangeAbAttrParams): boolean {
    // 날씨 효과를 무시하는 아이템 확인 (예: Utility Umbrella)
    const ignoreWeather = globalScene
      .getActiveModifiers(IgnoreWeatherEffectsItemModifier)
      .some(mod => mod.pokemonId === pokemon.id);

    if (ignoreWeather) {
      console.log("Utility Umbrella active - Weather-based tag add ignored.");
      return false; // 발동 불가
    }

    return this.weatherTypes.includes(weather) && pokemon.canAddTag(this.tagType);
  }

  override apply({ simulated, pokemon }: PostWeatherChangeAbAttrParams): void {
    if (!simulated) {
      pokemon.addTag(this.tagType, this.turnCount);
    }
  }
}

export type PostWeatherLapseAbAttrParams = Omit<PreWeatherEffectAbAttrParams, "cancelled">;
export class PostWeatherLapseAbAttr extends AbAttr {
  protected weatherTypes: WeatherType[];

  constructor(...weatherTypes: WeatherType[]) {
    super();

    this.weatherTypes = weatherTypes;
  }

  canApply(_params: Closed<PostWeatherLapseAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostWeatherLapseAbAttrParams>): void {}

  getCondition(): AbAttrCondition {
    return getWeatherCondition(...this.weatherTypes);
  }
}

export class PostWeatherLapseHealAbAttr extends PostWeatherLapseAbAttr {
  private healFactor: number;

  constructor(healFactor: number, ...weatherTypes: WeatherType[]) {
    super(...weatherTypes);

    this.healFactor = healFactor;
  }

  override canApply({ pokemon }: PostWeatherLapseAbAttrParams): boolean {
    // 날씨 효과를 무시하는 아이템 확인 (예: Utility Umbrella)
    const ignoreWeather = globalScene
      .getActiveModifiers(IgnoreWeatherEffectsItemModifier)
      .some(mod => mod.pokemonId === pokemon.id);

    if (ignoreWeather) {
      console.log("Utility Umbrella active - Weather-based healing ignored.");
      return false; // 발동 불가
    }

    return !pokemon.isFullHp();
  }

  override apply({ pokemon, passive, simulated }: PostWeatherLapseAbAttrParams): void {
    const abilityName = (!passive ? pokemon.getAbility() : pokemon.getPassiveAbility()).name;
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "PokemonHealPhase",
        pokemon.getPhaseKey(),
        toDmgValue(pokemon.getMaxHp() / (16 / this.healFactor)),
        i18next.t("abilityTriggers:postWeatherLapseHeal", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          abilityName,
        }),
        true,
      );
    }
  }
}

export class MegaSolAbAttr extends AbAttr {
  constructor() {
    super(false);
  }
}

export class PostWeatherLapseDamageAbAttr extends PostWeatherLapseAbAttr {
  private damageFactor: number;

  constructor(damageFactor: number, ...weatherTypes: WeatherType[]) {
    super(...weatherTypes);
    this.damageFactor = damageFactor;
  }

  override canApply({ pokemon, simulated }: PostWeatherLapseAbAttrParams): boolean {
    const ignoreWeather = globalScene
      .getActiveModifiers(IgnoreWeatherEffectsItemModifier)
      .some(mod => mod.pokemonId === pokemon.id);

    if (ignoreWeather) {
      console.log("Utility Umbrella active - Weather-based damage ignored.");
      return false;
    }

    // ✅ 매직가드/새벽비드/스터디밀 등 “비직접 데미지 면역”이면 날씨 틱 무효
    if (blocksNonDirectDamage(pokemon, !!simulated)) {
      return false;
    }

    return true;
  }

  override apply({ simulated, pokemon, passive }: PostWeatherLapseAbAttrParams): void {
    if (!simulated) {
      const abilityName = (!passive ? pokemon.getAbility() : pokemon.getPassiveAbility()).name;
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:postWeatherLapseDamage", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          abilityName,
        }),
      );
      pokemon.damageAndUpdate(toDmgValue(pokemon.getMaxHp() / (16 / this.damageFactor)), {
        result: HitResult.INDIRECT,
      });
    }
  }
}

export interface PostTerrainChangeAbAttrParams extends AbAttrBaseParams {
  /** The terrain type that is being changed to */
  terrain: TerrainType;
}

export class PostTerrainChangeAbAttr extends AbAttr {
  canApply(_params: Closed<PostTerrainChangeAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostTerrainChangeAbAttrParams>): void {}
}

export class PostTerrainChangeAddBattlerTagAttr extends PostTerrainChangeAbAttr {
  private tagType: BattlerTagType;
  private turnCount: number;
  private terrainTypes: TerrainType[];

  constructor(tagType: BattlerTagType, turnCount: number, ...terrainTypes: TerrainType[]) {
    super();

    this.tagType = tagType;
    this.turnCount = turnCount;
    this.terrainTypes = terrainTypes;
  }

  override canApply({ pokemon, terrain }: PostTerrainChangeAbAttrParams): boolean {
    return !!this.terrainTypes.find(t => t === terrain) && pokemon.canAddTag(this.tagType);
  }

  override apply({ pokemon, simulated }: PostTerrainChangeAbAttrParams): void {
    if (!simulated) {
      pokemon.addTag(this.tagType, this.turnCount);
    }
  }
}

function getTerrainCondition(...terrainTypes: TerrainType[]): AbAttrCondition {
  return (_pokemon: Pokemon) => {
    const terrainType = globalScene.arena.terrain?.terrainType;
    return !!terrainType && terrainTypes.indexOf(terrainType) > -1;
  };
}

export class BoostEnergyTagAttr extends AbAttr {
  constructor(private defaultTagType: BattlerTagType = BattlerTagType.HIGHEST_STAT_BOOST) {
    super();
  }

  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    if (simulated) {
      return false;
    }

    const boostItem = globalScene
      .getActiveModifiers(BoostEnergyModifier, pokemon.isPlayer())
      .find(mod => mod.pokemonId === pokemon.id);

    if (!boostItem) {
      console.warn(`[BoostEnergyTagAttr] ${pokemon.name} BoostEnergyModifier 없음`);
      return false;
    }

    const tagType = this.getTagTypeForAbility(pokemon);

    return pokemon.canAddTag(tagType);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }
    if (!this.canApply({ pokemon, simulated })) {
      return;
    }

    const tagType = this.getTagTypeForAbility(pokemon);

    pokemon.addTag(tagType, 0);

    console.log(`[BoostEnergyTagAttr] ${pokemon.name}에 ${BattlerTagType[tagType]} 태그 부여`);

    pokemon.updateInfo();
  }

  private getTagTypeForAbility(_user: Pokemon): BattlerTagType {
    // Use the tag configured on the triggering ability, not pokemon.abilityId.
    // The active ability may differ from a passive ability.
    return this.defaultTagType;
  }
}

export class PostTurnAbAttr extends AbAttr {
  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

/** Allows normal actions during sleep, at the cost of end-of-turn HP. */
export class SomnambulismAbAttr extends PostTurnAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return (
      !simulated
      && !pokemon.isFainted()
      && pokemon.isActive(true)
      && (pokemon.status?.effect === StatusEffect.SLEEP || pokemon.hasAbility(AbilityId.COMATOSE))
      && !blocksNonDirectDamage(pokemon, false)
    );
  }

  override apply(params: AbAttrBaseParams): void {
    const { pokemon } = params;
    if (!this.canApply(params)) {
      return;
    }
    const damage = Math.max(1, Math.floor(pokemon.getMaxHp() / 8));
    pokemon.damageAndUpdate(toDmgValue(damage), { result: HitResult.INDIRECT });
  }
}

export class PassiveRegenAbAttr extends PostTurnAbAttr {
  private healFactor: number;
  private targets: Pokemon[] = [];

  constructor(healFactor = 1) {
    super(true); // PostTurnAbAttr의 "모든 아군 고려" 옵션을 true로 설정
    this.healFactor = healFactor;
  }

  override canApply({ pokemon }: PostTurnAbAttrParams): boolean {
    this.targets = [];

    // 자기 자신
    if (!pokemon.isFullHp()) {
      this.targets.push(pokemon);
    }

    // 아군
    const ally = pokemon.getAlly();
    if (ally && !ally.isFullHp()) {
      this.targets.push(ally);
    }

    return this.targets.length > 0;
  }

  override apply({ pokemon, passive, simulated }: PostTurnAbAttrParams): void {
    if (simulated || this.targets.length === 0) {
      return;
    }

    const abilityName = (!passive ? pokemon.getAbility() : pokemon.getPassiveAbility()).name;

    for (const target of this.targets) {
      const healAmount = toDmgValue(target.getMaxHp() / (16 / this.healFactor));

      globalScene.phaseManager.unshiftNew(
        "PokemonHealPhase",
        target.getPhaseKey(),
        healAmount,
        i18next.t("abilityTriggers:passiveRegen", {
          pokemonNameWithAffix: getPokemonNameWithAffix(target),
          abilityName,
        }),
        true,
      );
    }
  }
}

/**
 * This attribute will heal 1/8th HP if the ability pokemon has the correct status.
 *
 * @sealed
 */
export class PostTurnStatusHealAbAttr extends PostTurnAbAttr {
  private readonly effects: readonly StatusEffect[];

  /**
   * @param effects - The status effect(s) that will qualify healing the ability pokemon
   */
  constructor(...effects: StatusEffect[]) {
    super(false);

    this.effects = effects;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.status != null && this.effects.includes(pokemon.status.effect) && !pokemon.isFullHp();
  }

  override apply({ simulated, passive, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      const abilityName = (passive ? pokemon.getPassiveAbility() : pokemon.getAbility()).name;
      globalScene.phaseManager.unshiftNew(
        "PokemonHealPhase",
        pokemon.getPhaseKey(),
        toDmgValue(pokemon.getMaxHp() / 8),
        i18next.t("abilityTriggers:poisonHeal", { pokemonName: getPokemonNameWithAffix(pokemon), abilityName }),
        true,
      );
    }
  }
}

/**
 * After the turn ends, resets the status of either the user or their ally.
 * @param allyTarget Whether to target the user's ally; default `false` (self-target)
 *
 * @sealed
 */
export class PostTurnResetStatusAbAttr extends PostTurnAbAttr {
  private allyTarget: boolean;
  private target: Pokemon | undefined;

  constructor(allyTarget = false) {
    super(true);
    this.allyTarget = allyTarget;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    if (this.allyTarget) {
      this.target = pokemon.getAlly();
    } else {
      this.target = pokemon;
    }

    const effect = this.target?.status?.effect;
    return !!effect && effect !== StatusEffect.FAINT;
  }

  override apply({ simulated }: AbAttrBaseParams): void {
    if (!simulated && this.target?.status) {
      globalScene.phaseManager.queueMessage(
        getStatusEffectHealText(this.target.status?.effect, getPokemonNameWithAffix(this.target)),
      );
      this.target.resetStatus(false);
      this.target.updateInfo();
    }
  }
}

/**
 * Attribute to try and restore eaten berries after the turn ends.
 * Used by {@linkcode AbilityId.HARVEST}.
 */
export class PostTurnRestoreBerryAbAttr extends PostTurnAbAttr {
  /**
   * Array containing all {@linkcode BerryType | BerryTypes} that are under cap and able to be restored.
   * Stored inside the class for a minor performance boost
   */
  private berriesUnderCap: BerryType[];

  /**
   * @param procChance - function providing chance to restore an item
   * @see {@linkcode createEatenBerry()}
   */
  constructor(private procChance: (pokemon: Pokemon) => number) {
    super();
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    // Ensure we have at least 1 recoverable berry (at least 1 berry in berriesEaten is not capped)
    const cappedBerries = new Set(
      globalScene
        .getModifiers(BerryModifier, pokemon.isPlayer())
        .filter(bm => bm.pokemonId === pokemon.id && bm.getCountUnderMax() < 1)
        .map(bm => bm.berryType),
    );

    this.berriesUnderCap = pokemon.battleData.berriesEaten.filter(bt => !cappedBerries.has(bt));

    if (this.berriesUnderCap.length === 0) {
      return false;
    }

    // Clamp procChance to [0, 1]. Skip if didn't proc (less than pass)
    const pass = randSeedFloat();
    return this.procChance(pokemon) >= pass;
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      this.createEatenBerry(pokemon);
    }
  }

  /**
   * Create a new berry chosen randomly from all berries the pokemon ate this battle
   * @param pokemon - The {@linkcode Pokemon} with this ability
   * @returns `true` if a new berry was created
   */
  createEatenBerry(pokemon: Pokemon): boolean {
    // Pick a random available berry to yoink
    const randomIdx = randSeedInt(this.berriesUnderCap.length);
    const chosenBerryType = this.berriesUnderCap[randomIdx];
    pokemon.battleData.berriesEaten.splice(randomIdx, 1); // Remove berry from memory
    const chosenBerry = new BerryModifierType(chosenBerryType);

    // Add the randomly chosen berry or update the existing one
    const berryModifier = globalScene.findModifier(
      m => m instanceof BerryModifier && m.berryType === chosenBerryType && m.pokemonId === pokemon.id,
      pokemon.isPlayer(),
    ) as BerryModifier | undefined;

    if (berryModifier) {
      berryModifier.stackCount++;
    } else {
      const newBerry = new BerryModifier(chosenBerry, pokemon.id, chosenBerryType, 1);
      if (pokemon.isPlayer()) {
        globalScene.addModifier(newBerry);
      } else {
        globalScene.addEnemyModifier(newBerry);
      }
    }

    globalScene.updateModifiers(pokemon.isPlayer());
    globalScene.phaseManager.queueMessage(
      i18next.t("abilityTriggers:postTurnLootCreateEatenBerry", {
        pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
        berryName: chosenBerry.name,
      }),
    );
    return true;
  }
}

/**
 * Attribute to track and re-trigger last turn's berries at the end of the `BerryPhase`.
 * Must only be used by Cud Chew! Do _not_ reuse this attribute for anything else
 * Used by {@linkcode AbilityId.CUD_CHEW}.
 * @sealed
 */
export class CudChewConsumeBerryAbAttr extends AbAttr {
  /**
   * @returns `true` if the pokemon ate anything last turn
   */
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return pokemon.summonData.berriesEatenLast.length > 0;
  }

  override apply({ pokemon }: AbAttrBaseParams): void {
    // TODO: Consider respecting the `simulated` flag
    globalScene.phaseManager.unshiftNew(
      "CommonAnimPhase",
      pokemon.getBattlerIndex(),
      pokemon.getBattlerIndex(),
      CommonAnim.USE_ITEM,
    );

    // Re-apply effects of all berries previously scarfed.
    // This doesn't count as "eating" a berry (for unnerve/stuff cheeks/unburden) as no item is consumed.
    for (const berryType of pokemon.summonData.berriesEatenLast) {
      getBerryEffectFunc(berryType)(pokemon);
      const bMod = new BerryModifier(new BerryModifierType(berryType), pokemon.id, berryType, 1);
      globalScene.eventTarget.dispatchEvent(new BerryUsedEvent(bMod)); // trigger message
    }

    // uncomment to make cheek pouch work with cud chew
    // applyAbAttrs("HealFromBerryUseAbAttr", {pokemon});
  }
}

/**
 * Consume a berry at the end of the turn if the pokemon has one.
 *
 * Must be used in conjunction with {@linkcode CudChewConsumeBerryAbAttr}, and is
 * only used by {@linkcode AbilityId.CUD_CHEW}.
 */
export class CudChewRecordBerryAbAttr extends PostTurnAbAttr {
  constructor() {
    super(false);
  }

  /**
   * Move this {@linkcode Pokemon}'s `berriesEaten` array from `PokemonTurnData`
   * into `PokemonSummonData` on turn end.
   * Both arrays are cleared on switch.
   */
  override apply({ pokemon }: AbAttrBaseParams): void {
    pokemon.summonData.berriesEatenLast = pokemon.turnData.berriesEaten;
  }
}

/**
 * Attribute used for {@linkcode AbilityId.MOODY} to randomly raise and lower stats at turn end.
 */
export class MoodyAbAttr extends PostTurnAbAttr {
  constructor() {
    super(true);
  }
  /**
   * Randomly increases one stat stage by 2 and decreases a different stat stage by 1
   * Any stat stages at +6 or -6 are excluded from being increased or decreased, respectively
   * If the pokemon already has all stat stages raised to 6, it will only decrease one stat stage by 1
   * If the pokemon already has all stat stages lowered to -6, it will only increase one stat stage by 2
   */
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }
    const canRaise = EFFECTIVE_STATS.filter(s => pokemon.getStatStage(s) < 6);
    let canLower = EFFECTIVE_STATS.filter(s => pokemon.getStatStage(s) > -6);

    if (!simulated) {
      if (canRaise.length > 0) {
        const raisedStat = canRaise[pokemon.randBattleSeedInt(canRaise.length)];
        canLower = canRaise.filter(s => s !== raisedStat);
        globalScene.phaseManager.unshiftNew("StatStageChangePhase", pokemon.getBattlerIndex(), true, [raisedStat], 2);
      }
      if (canLower.length > 0) {
        const loweredStat = canLower[pokemon.randBattleSeedInt(canLower.length)];
        globalScene.phaseManager.unshiftNew("StatStageChangePhase", pokemon.getBattlerIndex(), true, [loweredStat], -1);
      }
    }
  }
}

/** @sealed */
export class SpeedBoostAbAttr extends PostTurnAbAttr {
  constructor() {
    super(true);
  }

  override canApply({ simulated, pokemon }: AbAttrBaseParams): boolean {
    // todo: Consider moving the `simulated` check to the `apply` method
    return simulated || (!pokemon.turnData.switchedInThisTurn && !pokemon.turnData.failedRunAway);
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || !pokemon.isActive(true) || !this.canApply({ pokemon, simulated })) {
      return;
    }

    // Prefer the unique Pokémon ID over a mutable battler slot. IDs 0..3 are
    // interpreted as slots by PokemonPhase, so use a slot key for those rare IDs.
    const battlerIndex = pokemon.getBattlerIndex();
    const targetKey = pokemon.id > BattlerIndex.ENEMY_2 ? pokemon.id : battlerIndex;

    const phase = globalScene.phaseManager.create(
      "StatStageChangePhase",
      targetKey,
      true,
      [Stat.SPD],
      1,
      true,
      false,
      true,
      null,
      false,
      false,
      pokemon.id,
    );

    // Bind this specific queued phase to the ability holder, not a field array
    // position. The stat phase's active/on-field check still skips a holder that
    // has fainted or switched out before execution.
    phase.getPokemon = () => pokemon;
    phase.player = pokemon.isPlayer();
    const fieldIndex = pokemon.getFieldIndex();
    if (fieldIndex >= 0) {
      phase.fieldIndex = fieldIndex;
    }

    globalScene.phaseManager.unshiftPhase(phase);
  }
}

export class PostTurnHealAbAttr extends PostTurnAbAttr {
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return !pokemon.isFullHp();
  }

  override apply({ simulated, pokemon, passive }: AbAttrBaseParams): void {
    if (!simulated) {
      const abilityName = (!passive ? pokemon.getAbility() : pokemon.getPassiveAbility()).name;
      globalScene.phaseManager.unshiftNew(
        "PokemonHealPhase",
        pokemon.getPhaseKey(),
        toDmgValue(pokemon.getMaxHp() / 16),
        i18next.t("abilityTriggers:postTurnHeal", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          abilityName,
        }),
        true,
      );
    }
  }
}

/** @sealed */
export class PostTurnFormChangeAbAttr extends PostTurnAbAttr {
  private formFunc: (p: Pokemon) => number;

  constructor(formFunc: (p: Pokemon) => number) {
    super(true);

    this.formFunc = formFunc;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return this.formFunc(pokemon) !== pokemon.formIndex;
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    }
  }
}

/**
 * Attribute used for abilities (Bad Dreams) that damages the opponents for being asleep
 * @sealed
 */
/** A power construct transformation and its heal are separate from species. */
function canActivatePowerConstruct(pokemon: Pokemon): boolean {
  return !pokemon.isFainted() && pokemon.getHpRatio() <= 0.5 && !formEffectState(pokemon).powerUsed;
}
function activatePowerConstruct(pokemon: Pokemon): void {
  if (!canActivatePowerConstruct(pokemon)) {
    return;
  }
  const state = formEffectState(pokemon);
  state.powerUsed = true;
  state.powerHealPending = true;
  if (
    nativeFormHolder(pokemon, AbilityId.POWER_CONSTRUCT)
    && ["50-pc", "10-pc"].includes(pokemon.getFormKey())
    && pokemonFormChanges[pokemon.species.speciesId]?.some(
      fc => fc.findTrigger(SpeciesFormChangeAbilityTrigger) && fc.canChange(pokemon),
    )
  ) {
    globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
  } else {
    finishPowerHeal(pokemon);
    pokemon.updateInfo();
  }
}
class PowerConstructSummonAbAttr extends PostSummonAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return !simulated && canActivatePowerConstruct(pokemon);
  }
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      activatePowerConstruct(pokemon);
    }
  }
}
class PowerConstructTurnAbAttr extends PostTurnAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return !simulated && canActivatePowerConstruct(pokemon);
  }
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      activatePowerConstruct(pokemon);
    }
  }
}
class HungerTurnAbAttr extends PostTurnAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return (
      !simulated
      && !pokemon.isFainted()
      && (!nativeFormHolder(pokemon, AbilityId.HUNGER_SWITCH) || !pokemon.isTerastallized)
    );
  }
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }
    if (nativeFormHolder(pokemon, AbilityId.HUNGER_SWITCH)) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    } else {
      const state = formEffectState(pokemon);
      state.hunger = !state.hunger;
    }
  }
}
class HungerAttackAbAttr extends PostAttackAbAttr {
  override canApply({ pokemon, opponent, move, damage, simulated }: PostMoveInteractionAbAttrParams): boolean {
    return (
      !simulated
      && damage > 0
      && pokemon !== opponent
      && !opponent.isFainted()
      && move.category !== MoveCategory.STATUS
      && !move.hitsSubstitute(pokemon, opponent)
      && !opponent.hasAbilityWithAttr("IgnoreMoveEffectsAbAttr")
      && !formMoveState(pokemon, move).hungerTargets.has(opponent.id)
    );
  }
  override apply({ pokemon, opponent, move, simulated }: PostMoveInteractionAbAttrParams): void {
    if (simulated) {
      return;
    }
    const state = formMoveState(pokemon, move);
    if (state.hungerTargets.has(opponent.id)) {
      return;
    }
    state.hungerTargets.add(opponent.id);
    if (pokemon.randBattleSeedInt(100) >= 50) {
      return;
    }
    const hungry = nativeFormHolder(pokemon, AbilityId.HUNGER_SWITCH)
      ? pokemon.getFormKey() === "hangry"
      : formEffectState(pokemon).hunger;
    if (hungry) {
      opponent.addTag(BattlerTagType.FLINCHED, 1, move.id, pokemon.id);
    } else {
      opponent.trySetStatus(StatusEffect.PARALYSIS, pokemon);
    }
  }
}
class HeroSwitchOutAbAttr extends PreSwitchOutAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return !simulated && !pokemon.isFainted();
  }
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || pokemon.isFainted()) {
      return;
    }
    const state = formEffectState(pokemon);
    state.heroActivated = true;
    state.heroReturnPending = true;
    if (nativeFormHolder(pokemon, AbilityId.ZERO_TO_HERO) && pokemon.getFormKey() === "zero") {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    }
  }
}
class HeroReturnAbAttr extends PostSummonAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return !simulated && formEffectState(pokemon).heroReturnPending;
  }
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated || !formEffectState(pokemon).heroReturnPending) {
      return;
    }
    formEffectState(pokemon).heroReturnPending = false;
    globalScene.phaseManager.unshiftNew(
      "StatStageChangePhase",
      pokemon.getBattlerIndex(),
      true,
      [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD],
      1,
    );
  }
}

export class PostTurnHurtIfSleepingAbAttr extends PostTurnAbAttr {
  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return pokemon.getOpponents().some(opp => {
      const isSleeping = opp.status?.effect === StatusEffect.SLEEP || opp.hasAbility(AbilityId.COMATOSE);
      if (!isSleeping || opp.switchOutStatus) {
        return false;
      }

      // ✅ 매직가드/새벽비드/스터디밀 등 “간접 데미지 면역”이면 대상 아님
      return !blocksNonDirectDamage(opp, !!simulated);
    });
  }

  // Bad Dreams: Deal damage to all sleeping opponents equal to 1/8 max hp
  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }

    // ✅ attacker(pokemon=다크라이) 기준: 실제 장착 모디파이어를 globalScene에서 직접 가져오기
    const attackerHeldMods = globalScene.findActiveModifiers(
      m => (m as any).pokemonId === pokemon.id,
      pokemon.isPlayer(),
    );

    // ✅ 키 정규화 (getKey가 undefined거나 prefix가 붙어도 OK)
    const normalizeKey = (raw: any): string | undefined => {
      if (raw == null) {
        return;
      }
      let k = String(raw);

      const prefixes = [
        "modifierType:SpeciesBoosterItem.",
        "modifierType:SpeciesStatBoosterItem.",
        "SpeciesBoosterItem.",
        "SpeciesStatBoosterItem.",
      ];
      for (const p of prefixes) {
        if (k.startsWith(p)) {
          k = k.slice(p.length);
        }
      }
      if (k.includes(".")) {
        k = k.split(".").pop()!;
      }
      return k;
    };

    const hasNightmareSymbol = attackerHeldMods.some(m => {
      if (!(m instanceof SpeciesStatBoosterModifier)) {
        return false;
      }
      if (!m.hasMatchingSpecies?.(pokemon)) {
        return false;
      }

      const rawKey =
        m.getKey?.()
        ?? (m as any).key
        ?? (m as any).type?.key
        ?? (m as any).type?.getPregenArgs?.()?.[0]
        ?? (m as any).type?.id;

      return normalizeKey(rawKey) === "NIGHTMARE_SYMBOLE";
    });

    const dotMult = hasNightmareSymbol ? 2 : 1;

    for (const opp of pokemon.getOpponents()) {
      const isSleeping = opp.status?.effect === StatusEffect.SLEEP || opp.hasAbility(AbilityId.COMATOSE);
      if (!isSleeping || opp.switchOutStatus) {
        continue;
      }

      // ✅ 매직가드/새벽비드/스터디밀이면 Bad Dreams 도트 무효
      if (blocksNonDirectDamage(opp, false)) {
        continue;
      }

      const base = Math.max(Math.floor(opp.getMaxHp() / 8), 1);
      const dmg = Math.max(Math.floor(base * dotMult), 1);

      opp.damageAndUpdate(toDmgValue(dmg), { result: HitResult.INDIRECT });

      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:badDreams", { pokemonName: getPokemonNameWithAffix(opp) }),
      );
    }
  }
}

/**
 * Grabs the last failed Pokeball used
 * @sealed
 * @see {@linkcode applyPostTurn}
 */
export class FetchBallAbAttr extends PostTurnAbAttr {
  override canApply({ simulated, pokemon }: AbAttrBaseParams): boolean {
    return !simulated && globalScene.currentBattle.lastUsedPokeball != null && pokemon.isPlayer();
  }

  /**
   * Adds the last used Pokeball back into the player's inventory
   */
  override apply({ pokemon }: AbAttrBaseParams): void {
    const lastUsed = globalScene.currentBattle.lastUsedPokeball!;
    globalScene.pokeballCounts[lastUsed]++;
    globalScene.currentBattle.lastUsedPokeball = null;
    globalScene.phaseManager.queueMessage(
      i18next.t("abilityTriggers:fetchBall", {
        pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
        pokeballName: getPokeballName(lastUsed),
      }),
    );
  }
}

export class PostBiomeChangeAbAttr extends AbAttr {
  declare private readonly _: never;
}

export class PostBiomeChangeWeatherChangeAbAttr extends PostBiomeChangeAbAttr {
  private weatherType: WeatherType;

  constructor(weatherType: WeatherType) {
    super();

    this.weatherType = weatherType;
  }

  override canApply(_params: AbAttrBaseParams): boolean {
    return (globalScene.arena.weather?.isImmutable() ?? false) && globalScene.arena.canSetWeather(this.weatherType);
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetWeather(this.weatherType, pokemon);
    }
  }
}

/** @sealed */
export class PostBiomeChangeTerrainChangeAbAttr extends PostBiomeChangeAbAttr {
  private terrainType: TerrainType;

  constructor(terrainType: TerrainType) {
    super();

    this.terrainType = terrainType;
  }

  override canApply(_params: AbAttrBaseParams): boolean {
    return globalScene.arena.canSetTerrain(this.terrainType);
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.arena.trySetTerrain(this.terrainType, false, pokemon);
    }
  }
}

export interface PostMoveUsedAbAttrParams extends AbAttrBaseParams {
  /** The move that was used */
  move: PokemonMove;
  /** The source of the move */
  source: Pokemon;
  /** The targets of the move */
  targets: BattlerIndex[];
}

/**
 * Triggers just after a move is used either by the opponent or the player
 */
export class PostMoveUsedAbAttr extends AbAttr {
  canApply(_params: Closed<PostMoveUsedAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostMoveUsedAbAttrParams>): void {}
}

/**
 * Triggers after a dance move is used either by the opponent or the player
 * @extends PostMoveUsedAbAttr
 */
export class PostDancingMoveAbAttr extends PostMoveUsedAbAttr {
  constructor(private readonly triggerFlag: MoveFlags = MoveFlags.DANCE_MOVE) {
    super();
  }

  override canApply({ source, pokemon, move }: PostMoveUsedAbAttrParams): boolean {
    if (!move.getMove().hasFlag(this.triggerFlag)) {
      return false;
    }
    // List of tags that prevent the Dancer from replicating the move
    const forbiddenTags = [
      BattlerTagType.FLYING,
      BattlerTagType.UNDERWATER,
      BattlerTagType.UNDERGROUND,
      BattlerTagType.HIDDEN,
    ];
    // The move to replicate cannot come from the Dancer
    return (
      source.getBattlerIndex() !== pokemon.getBattlerIndex()
      && !pokemon.summonData.tags.some(tag => forbiddenTags.includes(tag.tagType))
    );
  }

  /**
   * Resolves the Dancer ability by replicating the move used by the source of the dance
   * either on the source itself or on the target of the dance
   */
  override apply({ source, pokemon, move, targets, simulated }: PostMoveUsedAbAttrParams): void {
    if (!simulated) {
      pokemon.turnData.extraTurns++;
      // If the move is an AttackMove or a StatusMove the Dancer must replicate the move on the source of the Dance
      if (move.getMove().is("AttackMove") || move.getMove().is("StatusMove")) {
        const target =
          this.triggerFlag === MoveFlags.SOUND_BASED
            ? this.getEchoTargets(pokemon, source, move, targets)
            : this.getTarget(pokemon, source, targets);
        if (target.length === 0) {
          pokemon.turnData.extraTurns--;
          return;
        }
        globalScene.phaseManager.unshiftNew("MovePhase", pokemon, target, move, MoveUseMode.INDIRECT);
      } else if (move.getMove().is("SelfStatusMove")) {
        // If the move is a SelfStatusMove (ie. Swords Dance) the Dancer should replicate it on itself
        globalScene.phaseManager.unshiftNew(
          "MovePhase",
          pokemon,
          [pokemon.getBattlerIndex()],
          move,
          MoveUseMode.INDIRECT,
        );
      }
    }
  }

  private getEchoTargets(
    pokemon: Pokemon,
    source: Pokemon,
    move: PokemonMove,
    targets: BattlerIndex[],
  ): BattlerIndex[] {
    // Recompute spread, self, party and field move targets for the copying Pokemon.
    const legal = getMoveTargets(pokemon, move.moveId);
    if (legal.multiple || legal.targets.length <= 1) {
      return legal.targets;
    }

    // Single-target move: prefer the original target for allies, or the original user for enemies.
    const preferred = this.getTarget(pokemon, source, targets).find(target => legal.targets.includes(target));
    return [preferred ?? legal.targets[0]];
  }

  /**
   * Get the correct targets of Dancer ability
   *
   * @param dancer - Pokemon with Dancer ability
   * @param source - Source of the dancing move
   * @param targets - Targets of the dancing move
   */
  getTarget(dancer: Pokemon, source: Pokemon, targets: BattlerIndex[]): BattlerIndex[] {
    if (dancer.isPlayer()) {
      return source.isPlayer() ? targets : [source.getBattlerIndex()];
    }
    return source.isPlayer() ? [source.getBattlerIndex()] : targets;
  }
}

/**
 * Triggers after the Pokemon loses or consumes an item
 * @extends AbAttr
 */
export class PostItemLostAbAttr extends AbAttr {
  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

/**
 * Applies a Battler Tag to the Pokemon after it loses or consumes an item
 */
export class PostItemLostApplyBattlerTagAbAttr extends PostItemLostAbAttr {
  private tagType: BattlerTagType;
  constructor(tagType: BattlerTagType) {
    super(false);
    this.tagType = tagType;
  }

  override canApply({ pokemon, simulated }: AbAttrBaseParams): boolean {
    return !pokemon.getTag(this.tagType) && !simulated;
  }

  /**
   * Adds the last used Pokeball back into the player's inventory
   * @param pokemon {@linkcode Pokemon} with this ability
   * @param _args N/A
   */
  override apply({ pokemon }: AbAttrBaseParams): void {
    pokemon.addTag(this.tagType);
  }
}

export interface StatStageChangeMultiplierAbAttrParams extends AbAttrBaseParams {
  /** Holder for the stages after applying the ability.  */
  numStages: NumberHolder;
}
export class StatStageChangeMultiplierAbAttr extends AbAttr {
  private multiplier: number;

  constructor(multiplier: number) {
    super(false);

    this.multiplier = multiplier;
  }

  override apply({ numStages }: StatStageChangeMultiplierAbAttrParams): void {
    numStages.value *= this.multiplier;
  }
}

export interface StatStageChangeCopyAbAttrParams extends AbAttrBaseParams {
  /** The stats to change */
  stats: BattleStat[];
  /** The number of stages that were changed by the original */
  numStages: number;
}

export class StatStageChangeCopyAbAttr extends AbAttr {
  override apply({ pokemon, stats, numStages, simulated }: StatStageChangeCopyAbAttrParams): void {
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        true,
        stats,
        numStages,
        true,
        false,
        false,
      );
    }
  }
}

export class BypassBurnDamageReductionAbAttr extends AbAttr {
  declare private readonly _: never;
  constructor() {
    super(false);
  }

  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

export class BypassFreezeDamageReductionAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override apply(pokemon: Pokemon, passive: boolean, simulated: boolean, cancelled: BooleanHolder, args: any[]): void {
    cancelled.value = true;
  }
}

export interface ReduceBurnDamageAbAttrParams extends AbAttrBaseParams {
  /** Holds the damage done by the burn */
  burnDamage: NumberHolder;
}

/**
 * Causes Pokemon to take reduced damage from the {@linkcode StatusEffect.BURN | Burn} status
 * @param multiplier Multiplied with the damage taken
 */
export class ReduceBurnDamageAbAttr extends AbAttr {
  constructor(protected multiplier: number) {
    super(false);
  }

  /**
   * Applies the damage reduction
   */
  override apply({ burnDamage }: ReduceBurnDamageAbAttrParams): void {
    burnDamage.value = toDmgValue(burnDamage.value * this.multiplier);
  }
}

export interface DoubleBerryEffectAbAttrParams extends AbAttrBaseParams {
  /** The value of the berry effect that will be doubled by the ability's application */
  effectValue: NumberHolder;
}

export class DoubleBerryEffectAbAttr extends AbAttr {
  override apply({ effectValue }: DoubleBerryEffectAbAttrParams): void {
    effectValue.value *= 2;
  }
}

/**
 * Attribute to prevent opposing berry use while on the field.
 * Used by {@linkcode AbilityId.UNNERVE}, {@linkcode AbilityId.AS_ONE_GLASTRIER} and {@linkcode AbilityId.AS_ONE_SPECTRIER}
 */
export class PreventBerryUseAbAttr extends AbAttr {
  /**
   * Prevent use of opposing berries.
   */
  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

/**
 * A Pokemon with this ability heals by a percentage of their maximum hp after eating a berry
 * @param healPercent - Percent of Max HP to heal
 */
export class HealFromBerryUseAbAttr extends AbAttr {
  /** Percent of Max HP to heal */
  private healPercent: number;

  constructor(healPercent: number) {
    super();

    // Clamp healPercent so its between [0,1].
    this.healPercent = Math.max(Math.min(healPercent, 1), 0);
  }

  override apply({ simulated, passive, pokemon }: AbAttrBaseParams): void {
    if (simulated) {
      return;
    }

    const { name: abilityName } = passive ? pokemon.getPassiveAbility() : pokemon.getAbility();
    globalScene.phaseManager.unshiftNew(
      "PokemonHealPhase",
      pokemon.getPhaseKey(),
      toDmgValue(pokemon.getMaxHp() * this.healPercent),
      i18next.t("abilityTriggers:healFromBerryUse", {
        pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
        abilityName,
      }),
      true,
    );
  }
}

export interface RunSuccessAbAttrParams extends AbAttrBaseParams {
  /** Holder for the likelihood that the pokemon will flee */
  chance: NumberHolder;
}

export class RunSuccessAbAttr extends AbAttr {
  override apply({ chance }: RunSuccessAbAttrParams): void {
    chance.value = 256;
  }
}

/** Allows a living party member to detect the presence of a natural trap before it activates.
 * Detection does not reveal the trap's identity or destroy it.
 * TrapManager queries this marker before summoning; no battle ability flyout is needed.
 */
export class TrapDetectionAbAttr extends AbAttr {
  constructor() {
    super(false);
  }
}

type ArenaTrapCondition = (user: Pokemon, target: Pokemon) => boolean;

/**
 * Base class for checking if a Pokemon is trapped by arena trap
 * @extends AbAttr
 * @field {@linkcode arenaTrapCondition} Conditional for trapping abilities.
 * For example, Magnet Pull will only activate if opponent is Steel type.
 * @see {@linkcode applyCheckTrapped}
 */
export class CheckTrappedAbAttr extends AbAttr {
  protected arenaTrapCondition: ArenaTrapCondition;
  constructor(condition: ArenaTrapCondition) {
    super(false);
    this.arenaTrapCondition = condition;
  }

  override canApply(_params: Closed<CheckTrappedAbAttrParams>): boolean {
    return true;
  }

  override apply(_params: Closed<CheckTrappedAbAttrParams>): void {}
}

export interface CheckTrappedAbAttrParams extends AbAttrBaseParams {
  /** The pokemon to attempt to trap */
  opponent: Pokemon;
  /** Holds whether the other Pokemon will be trapped or not */
  trapped: BooleanHolder;
}

/**
 * Determines whether a Pokemon is blocked from switching/running away
 * because of a trapping ability or move.
 */
export class ArenaTrapAbAttr extends CheckTrappedAbAttr {
  override canApply({ pokemon, opponent }: CheckTrappedAbAttrParams): boolean {
    // 연막탄 소지자 또는 RunSuccessModifier 적용된 경우 트랩 무시
    const hasRunSuccess =
      pokemon.hasActiveHeldItemOfType(ModifierType.SMOKE_BALL) || globalScene?.hasModifier(RunSuccessModifier, pokemon);

    if (hasRunSuccess) {
      return false;
    }

    // 기본 트랩 조건
    return (
      this.arenaTrapCondition(pokemon, opponent)
      && !(
        opponent.getTypes(true).includes(PokemonType.GHOST)
        || (opponent.getTypes(true).includes(PokemonType.STELLAR) && opponent.getTypes().includes(PokemonType.GHOST))
      )
      && !opponent.hasAbility(AbilityId.RUN_AWAY)
    );
  }

  override apply({ trapped }: CheckTrappedAbAttrParams): void {
    trapped.value = true;
  }

  override getTriggerMessage({ pokemon }: CheckTrappedAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:arenaTrap", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

export interface MaxMultiHitAbAttrParams extends AbAttrBaseParams {
  /** The number of hits that the move will do */
  hits: NumberHolder;
}

export class MaxMultiHitAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override apply({ hits }: MaxMultiHitAbAttrParams): void {
    hits.value = 0;
  }
}

export interface PostBattleAbAttrParams extends AbAttrBaseParams {
  /** Whether the battle that just ended was a victory */
  victory: boolean;
}

export abstract class PostBattleAbAttr extends AbAttr {
  declare private readonly _: never;
  constructor(showAbility = true) {
    super(showAbility);
  }

  canApply(_params: Closed<PostBattleAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostBattleAbAttrParams>): void {}
}

export class PostBattleLootAbAttr extends PostBattleAbAttr {
  private randItem?: PokemonHeldItemModifier;

  override canApply({ simulated, victory, pokemon }: PostBattleAbAttrParams): boolean {
    const postBattleLoot = globalScene.currentBattle.postBattleLoot;
    if (!simulated && postBattleLoot.length > 0 && victory) {
      this.randItem = randSeedItem(postBattleLoot);
      return globalScene.canTransferHeldItemModifier(this.randItem, pokemon, 1);
    }
    return false;
  }

  override apply({ pokemon }: PostBattleAbAttrParams): void {
    const postBattleLoot = globalScene.currentBattle.postBattleLoot;
    if (!this.randItem) {
      this.randItem = randSeedItem(postBattleLoot);
    }

    if (globalScene.tryTransferHeldItemModifier(this.randItem, pokemon, true, 1, true, undefined, false)) {
      postBattleLoot.splice(postBattleLoot.indexOf(this.randItem), 1);
      globalScene.phaseManager.queueMessage(
        i18next.t("abilityTriggers:postBattleLoot", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          itemName: this.randItem.type.name,
        }),
      );
    }
    this.randItem = undefined;
  }
}

/**
 * Shared parameters for ability attributes that trigger after the user faints.
 */
export interface PostFaintAbAttrParams extends AbAttrBaseParams {
  /** The pokemon that caused the user to faint, or `undefined` if not caused by a Pokemon */
  readonly attacker?: Pokemon;
  /** The move that caused the user to faint, or `undefined` if not caused by a move */
  readonly move?: Move;
  /** The result of the hit that caused the user to faint */
  // TODO: Do we need this? It's unused by all classes
  readonly hitResult?: HitResult;
}

export abstract class PostFaintAbAttr extends AbAttr {
  canApply(_params: Closed<PostFaintAbAttrParams>): boolean {
    return true;
  }

  apply(_params: Closed<PostFaintAbAttrParams>): void {}
}

/**
 * Used for weather suppressing abilities to trigger weather-based form changes upon being fainted.
 * Used by Cloud Nine and Air Lock.
 * @sealed
 */
export class PostFaintUnsuppressedWeatherFormChangeAbAttr extends PostFaintAbAttr {
  override canApply(_params: PostFaintAbAttrParams): boolean {
    return getPokemonWithWeatherBasedForms().length > 0;
  }

  /**
   * Triggers {@linkcode Arena.triggerWeatherBasedFormChanges | triggerWeatherBasedFormChanges}
   * when the user of the ability faints
   */
  override apply({ simulated }: PostFaintAbAttrParams): void {
    if (!simulated) {
      globalScene.arena.triggerWeatherBasedFormChanges();
    }
  }
}

export class PostFaintFormChangeAbAttr extends PostFaintAbAttr {
  private formFunc: (p: Pokemon) => number;

  constructor(formFunc: (p: Pokemon) => number) {
    super(true);

    this.formFunc = formFunc;
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return this.formFunc(pokemon) !== pokemon.formIndex;
  }

  override apply({ pokemon, simulated }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeAbilityTrigger, false);
    }
  }
}

export class PostFaintContactDamageAbAttr extends PostFaintAbAttr {
  private damageRatio: number;

  constructor(damageRatio: number) {
    super(true);
    this.damageRatio = damageRatio;
  }

  override canApply({ pokemon, attacker, move, simulated }: PostFaintAbAttrParams): boolean {
    if (
      move === undefined
      || attacker === undefined
      || !move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user: attacker, target: pokemon })
    ) {
      return false;
    }

    const cancelled = new BooleanHolder(false);

    // ✅ 어빌리티 적용
    globalScene.getField(true).forEach(p => {
      applyAbAttrs("FieldPreventExplosiveMovesAbAttr", { pokemon: p, cancelled, simulated });
    });

    if (cancelled.value) {
      return false;
    }

    // 습기향로를 지닌 공격자는 유폭의 접촉 피해를 받지 않는다.
    // 활성 지닌도구와 공통 발동 조건을 확인하여 적/아군 및 도구 봉쇄를 처리한다.
    const hasDampIncense = attacker.getActiveHeldItems().some(
      item => item instanceof PreventExplosionItemModifier && item.shouldApply(attacker),
    );

    if (hasDampIncense) {
      return false;
    }

    // ✅ 매직가드/새벽비드/스터디밀 등 “간접 데미지 면역”이면 발동 차단
    return !blocksNonDirectDamage(attacker, !!simulated);
  }

  override apply({ simulated, pokemon, attacker }: PostFaintAbAttrParams): void {
    if (!attacker || simulated) {
      return;
    }

    const damage = toDmgValue(attacker.getMaxHp() * (1 / this.damageRatio));

    if ((globalScene.currentBattle as any)?.isPracticeBattle) {
      const result = (globalScene as any).practiceTurnResult;

      const abilityName = pokemon.getAbility?.()?.name ?? pokemon.getPassiveAbility?.()?.name ?? "기절 후 접촉 피해";

      console.log("[PRACTICE_POST_FAINT_CONTACT_DAMAGE]", {
        ability: abilityName,
        target: attacker.getName?.(),
        damage,
        resultExists: !!result,
      });

      if (result) {
        const arr = attacker.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(`기절 후 효과(${abilityName}) ${damage}`);
      }
    }

    attacker.damageAndUpdate(damage, { result: HitResult.INDIRECT });
    attacker.turnData.damageTaken += damage;
  }

  getTriggerMessage({ pokemon }: PostFaintAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:postFaintContactDamage", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

/**
 * Attribute used for abilities that damage opponents causing the user to faint
 * equal to the amount of damage the last attack inflicted.
 *
 * Used for {@linkcode AbilityId.INNARDS_OUT | Innards Out}.
 * @sealed
 */
export class PostFaintHPDamageAbAttr extends PostFaintAbAttr {
  override apply({ simulated, pokemon, move, attacker }: PostFaintAbAttrParams): void {
    if (!move || !attacker || simulated || attacker.getAlly() === pokemon) {
      return;
    }

    if (blocksNonDirectDamage(attacker, false)) {
      return;
    }

    const lastAttack = pokemon.turnData.attacksReceived?.[0];

    if (!lastAttack) {
      console.log("[POST_FAINT_HP_DAMAGE_SKIP]", {
        pokemon: pokemon.getName?.(),
        attacker: attacker.getName?.(),
        reason: "no attacksReceived",
      });
      return;
    }

    const abilityName = pokemon.getAbility?.()?.name;
    const passiveName = pokemon.getPassiveAbility?.()?.name;

    const hasInnardsOut = abilityName === "내용물분출" || passiveName === "내용물분출";

    if (!hasInnardsOut) {
      console.log("[POST_FAINT_HP_DAMAGE_SKIP_NOT_INNARDS_OUT]", {
        pokemon: pokemon.getName?.(),
        abilityName,
        passiveName,
      });
      return;
    }

    console.log("[POST_FAINT_HP_DAMAGE_SOURCE]", {
      pokemon: pokemon.getName?.(),
      attacker: attacker.getName?.(),
      lastAttack,
      lastAttackKeys: Object.keys(lastAttack ?? {}),
      rawDamage: lastAttack.damage,
      rawDamageKeys: typeof lastAttack.damage === "object" ? Object.keys(lastAttack.damage ?? {}) : null,
      practiceLastDamage: (globalScene as any).practiceTurnResult?.lastDamage,
    });

    const rawDamage = lastAttack.damage;

    let damage = 0;

    if (typeof rawDamage === "number") {
      damage = rawDamage;
    } else if (rawDamage && typeof rawDamage === "object") {
      damage =
        Number((rawDamage as any).damage)
        || Number((rawDamage as any).value)
        || Number((rawDamage as any).amount)
        || Number((rawDamage as any).hpDamage)
        || Number((rawDamage as any).appliedDamage)
        || Number((rawDamage as any).totalDamage)
        || 0;
    }

    if (!damage) {
      damage =
        Number((lastAttack as any).damage)
        || Number((lastAttack as any).damageAmount)
        || Number((lastAttack as any).appliedDamage)
        || Number((lastAttack as any).totalDamage)
        || 0;
    }

    console.log("[POST_FAINT_HP_DAMAGE_RESOLVED]", {
      rawDamage,
      damage,
    });

    console.log("[POST_FAINT_HP_DAMAGE_FULL]", {
      pokemon: pokemon.getName?.(),
      lastAttack,
      rawDamage,
      rawDamageKeys: rawDamage && typeof rawDamage === "object" ? Object.keys(rawDamage) : [],
    });

    if (!Number.isFinite(damage) || damage <= 0) {
      console.log("[POST_FAINT_HP_DAMAGE_INVALID]", {
        pokemon: pokemon.getName?.(),
        lastAttack,
        rawDamage,
        damage,
      });
      return;
    }

    if ((globalScene.currentBattle as any)?.isPracticeBattle) {
      const result = (globalScene as any).practiceTurnResult;

      if (result) {
        const arr = attacker.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(`기절 후 효과(내용물분출) ${damage}`);
      }
    }

    attacker.damageAndUpdate(damage, {
      result: HitResult.INDIRECT,
    });

    attacker.turnData.damageTaken += damage;
  }

  override getTriggerMessage({ pokemon }: PostFaintAbAttrParams, abilityName: string): string {
    return i18next.t("abilityTriggers:postFaintHpDamage", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      abilityName,
    });
  }
}

export interface RedirectMoveAbAttrParams extends AbAttrBaseParams {
  /** The id of the move being redirected */
  moveId: MoveId;
  /** The target's battler index before redirection */
  targetIndex: NumberHolder;
  /** The Pokemon that used the move being redirected */
  sourcePokemon: Pokemon;
}

/**
 * Base class for abilities that redirect moves to the pokemon with this ability.
 */
export abstract class RedirectMoveAbAttr extends AbAttr {
  override canApply({ pokemon, moveId, targetIndex, sourcePokemon }: RedirectMoveAbAttrParams): boolean {
    if (!this.canRedirect(moveId, sourcePokemon)) {
      return false;
    }
    const newTarget = pokemon.getBattlerIndex();
    return targetIndex.value !== newTarget;
  }

  override apply({ pokemon, targetIndex }: RedirectMoveAbAttrParams): void {
    const newTarget = pokemon.getBattlerIndex();
    targetIndex.value = newTarget;
  }

  protected canRedirect(moveId: MoveId, _user: Pokemon): boolean {
    const move = allMoves[moveId];
    return !![MoveTarget.NEAR_OTHER, MoveTarget.OTHER].find(t => move.moveTarget === t);
  }
}

/**
 * @sealed
 */
export class RedirectTypeMoveAbAttr extends RedirectMoveAbAttr {
  public type: PokemonType;

  constructor(type: PokemonType) {
    super();
    this.type = type;
  }

  protected override canRedirect(moveId: MoveId, user: Pokemon): boolean {
    return super.canRedirect(moveId, user) && user.getMoveType(allMoves[moveId]) === this.type;
  }
}

export class BlockRedirectAbAttr extends AbAttr {
  declare private readonly _: never;
}

export interface ReduceStatusEffectDurationAbAttrParams extends AbAttrBaseParams {
  /** The status effect in question */
  statusEffect: StatusEffect;
  /** Holds the number of turns until the status is healed, which may be modified by ability application. */
  duration: NumberHolder;
}

/**
 * Used by Early Bird, makes the pokemon wake up faster
 * @param statusEffect - The {@linkcode StatusEffect} to check for
 * @see {@linkcode apply}
 * @sealed
 */
export class ReduceStatusEffectDurationAbAttr extends AbAttr {
  private statusEffect: StatusEffect;

  constructor(statusEffect: StatusEffect) {
    super(false);

    this.statusEffect = statusEffect;
  }

  override canApply({ statusEffect }: ReduceStatusEffectDurationAbAttrParams): boolean {
    return statusEffect === this.statusEffect;
  }

  /**
   * Reduces the number of sleep turns remaining by an extra 1 when applied
   * @param args - The args passed to the `AbAttr`:
   * - `[0]` - The {@linkcode StatusEffect} of the Pokemon
   * - `[1]` - The number of turns remaining until the status is healed
   */
  override apply({ duration }: ReduceStatusEffectDurationAbAttrParams): void {
    duration.value -= 1;
  }
}

/**
 * Base class for abilities that apply an effect when the user is flinched.
 */
export abstract class FlinchEffectAbAttr extends AbAttr {
  constructor() {
    super(true);
  }

  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }

  apply(_params: Closed<AbAttrBaseParams>): void {}
}

export class FlinchStatStageChangeAbAttr extends FlinchEffectAbAttr {
  private stats: BattleStat[];
  private stages: number;

  constructor(stats: BattleStat[], stages: number) {
    super();

    this.stats = stats;
    this.stages = stages;
  }

  override apply({ simulated, pokemon }: AbAttrBaseParams): void {
    if (!simulated) {
      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        pokemon.getBattlerIndex(),
        true,
        this.stats,
        this.stages,
      );
    }
  }
}

export class IncreasePpAbAttr extends AbAttr {
  declare private readonly _: never;
}

/** @sealed */
export class ForceSwitchOutImmunityAbAttr extends AbAttr {
  override apply({ cancelled }: AbAttrParamsWithCancel): void {
    cancelled.value = true;
  }
}

export interface ReduceBerryUseThresholdAbAttrParams extends AbAttrBaseParams {
  /** Holds the hp ratio for the berry to proc, which may be modified by ability application */
  hpRatioReq: NumberHolder;
}

/** @sealed */
export class ReduceBerryUseThresholdAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override canApply({ pokemon, hpRatioReq }: ReduceBerryUseThresholdAbAttrParams): boolean {
    const hpRatio = pokemon.getHpRatio();
    return hpRatioReq.value < hpRatio;
  }

  override apply({ hpRatioReq }: ReduceBerryUseThresholdAbAttrParams): void {
    hpRatioReq.value *= 2;
  }
}

export interface WeightMultiplierAbAttrParams extends AbAttrBaseParams {
  /** The weight of the Pokemon, which may be modified by ability application */
  weight: NumberHolder;
}

/**
 * Ability attribute used for abilites that change the ability owner's weight
 * Used for Heavy Metal (doubling weight) and Light Metal (halving weight)
 * @sealed
 */
export class WeightMultiplierAbAttr extends AbAttr {
  private multiplier: number;

  constructor(multiplier: number) {
    super(false);

    this.multiplier = multiplier;
  }

  override apply({ weight }: WeightMultiplierAbAttrParams): void {
    weight.value *= this.multiplier;
  }
}

export interface SyncEncounterNatureAbAttrParams extends AbAttrBaseParams {
  /** The Pokemon whose nature is being synced */
  target: Pokemon;
}

/** @sealed */
export class SyncEncounterNatureAbAttr extends AbAttr {
  constructor() {
    super(false);
  }

  override apply({ target, pokemon }: SyncEncounterNatureAbAttrParams): void {
    target.setNature(pokemon.getNature());
  }
}

export interface MoveAbilityBypassAbAttrParams extends AbAttrBaseParams {
  /** The move being used */
  move: Move;
  /** Holds whether the move's ability should be ignored */
  cancelled: BooleanHolder;
}

export class MoveAbilityBypassAbAttr extends AbAttr {
  private moveIgnoreFunc: (pokemon: Pokemon, move: Move) => boolean;

  constructor(moveIgnoreFunc?: (pokemon: Pokemon, move: Move) => boolean) {
    super(false);

    this.moveIgnoreFunc = moveIgnoreFunc || ((_pokemon, _move) => true);
  }

  override canApply({ pokemon, move, cancelled }: MoveAbilityBypassAbAttrParams): boolean {
    return !cancelled.value && this.moveIgnoreFunc(pokemon, move);
  }

  override apply({ cancelled }: MoveAbilityBypassAbAttrParams): void {
    cancelled.value = true;
  }
}

export interface HeldItemBypassAbAttrParams extends AbAttrBaseParams {
  modifier?: Modifier;
  cancelled: BooleanHolder;
}

export class HeldItemBypassAbAttr extends AbAttr {
  private ignoreFunc: (pokemon: Pokemon, modifier?: Modifier) => boolean;

  constructor(ignoreFunc?: (pokemon: Pokemon, modifier?: Modifier) => boolean) {
    super(false);
    this.ignoreFunc = ignoreFunc || (() => true);
  }

  override canApply({ pokemon, modifier, cancelled }: HeldItemBypassAbAttrParams): boolean {
    return !cancelled.value && this.ignoreFunc(pokemon, modifier);
  }

  override apply({ cancelled }: HeldItemBypassAbAttrParams): void {
    cancelled.value = true;
  }
}

export class AlwaysHitAbAttr extends AbAttr {
  declare private readonly _: never;
}

/** Attribute for abilities that allow moves that make contact to ignore protection (i.e. Unseen Fist) */
export class IgnoreProtectOnContactAbAttr extends AbAttr {
  declare private readonly _: never;
}

/** Only aerial targets, not underground, underwater or other semi-invulnerable states. */
export function canShootingDown(source: Pokemon, target: Pokemon, move: Move): boolean {
  return (
    source !== target
    && move.category !== MoveCategory.STATUS
    && !move.hasAttr("FixedDamageAttr")
    && !move.hasAttr("OneHitKOAttr")
    && !target.getTag(BattlerTagType.IGNORE_FLYING)
    && !globalScene.arena.hasTag(ArenaTagType.GRAVITY)
    && (target.isOfType(PokemonType.FLYING, true, true)
      || target.hasAbility(AbilityId.LEVITATE)
      || !!target.getTag(BattlerTagType.FLOATING)
      || !!target.getTag(BattlerTagType.TELEKINESIS)
      || !!target.getTag(BattlerTagType.FLYING))
    && source.hasAbility(AbilityId.SHOOTING_DOWN)
    && !blocksOffensiveAbility(target, source, move)
  );
}

export class ShootingDownAbAttr extends PostAttackAbAttr {
  override canApply({ pokemon, opponent, move, damage, simulated }: PostMoveInteractionAbAttrParams): boolean {
    return !simulated && damage > 0 && !opponent.isFainted() && canShootingDown(pokemon, opponent, move);
  }

  override apply({ pokemon, opponent, move, simulated }: PostMoveInteractionAbAttrParams): void {
    if (simulated || !opponent.addTag(BattlerTagType.IGNORE_FLYING, 1, move.id, pokemon.id)) {
      return;
    }
    if (opponent.getTag(BattlerTagType.FLYING)) {
      opponent.addTag(BattlerTagType.INTERRUPTED, 1, move.id, pokemon.id);
    }
    for (const tag of [BattlerTagType.FLYING, BattlerTagType.FLOATING, BattlerTagType.TELEKINESIS]) {
      opponent.removeTag(tag);
    }
    globalScene.phaseManager.queueMessage(
      i18next.t("moveTriggers:fallDown", {
        targetPokemonName: getPokemonNameWithAffix(opponent),
      }),
    );
  }
}

export class ImpregnableAbAttr extends AbAttr {}

/** Target-local offensive ability suppression; never suppresses the attacker globally. */
export function blocksOffensiveAbility(target: Pokemon | null | undefined, source: Pokemon, move: Move): boolean {
  return (
    !!target
    && target !== source
    && move.category !== MoveCategory.STATUS
    && target.hasActiveImpregnable()
    && !move.doesFlagEffectApply({ flag: MoveFlags.IGNORE_ABILITIES, user: source, target, skipAbilityBypass: true })
  );
}

/** Stalwart bypasses Substitute and Disguise, but not other defenses. */
export function canStalwartBypass(source: Pokemon, target: Pokemon, move: Move): boolean {
  return source !== target && source.hasAbility(AbilityId.STALWART) && !blocksOffensiveAbility(target, source, move);
}

export class SiegeAssaultAbAttr extends AbAttr {
  declare private readonly _: never;
}

export class IgnoreProtectOnDrillAbAttr extends AbAttr {
  declare private readonly _: never;
}

export interface InfiltratorAbAttrParams extends AbAttrBaseParams {
  /** Holds a flag indicating that infiltrator's bypass is active */
  bypassed: BooleanHolder;
}

/**
 * Attribute implementing the effects of {@link https://bulbapedia.bulbagarden.net/wiki/Infiltrator_(Ability) | Infiltrator}.
 * Allows the source's moves to bypass the effects of opposing Light Screen, Reflect, Aurora Veil, Safeguard, Mist, and Substitute.
 * @sealed
 */
export class InfiltratorAbAttr extends AbAttr {
  declare private readonly _: never;
  constructor() {
    super(false);
  }

  /** @returns Whether bypassed has not yet been set */
  override canApply({ bypassed }: InfiltratorAbAttrParams): boolean {
    return !bypassed.value;
  }

  /**
   * Sets a flag to bypass screens, Substitute, Safeguard, and Mist
   */
  override apply({ bypassed }: InfiltratorAbAttrParams): void {
    bypassed.value = true;
  }
}

/**
 * Attribute implementing the effects of {@link https://bulbapedia.bulbagarden.net/wiki/Magic_Bounce_(ability) | Magic Bounce}.
 * Allows the source to bounce back {@linkcode MoveFlags.REFLECTABLE | Reflectable}
 *  moves as if the user had used {@linkcode MoveId.MAGIC_COAT | Magic Coat}.
 * @sealed
 * @todo Make reflection a part of this ability's effects
 */
export class ReflectStatusMoveAbAttr extends AbAttr {
  declare private readonly _: never;
}

// TODO: Make these ability attributes be flags instead of dummy attributes
/** @sealed */
export class NoTransformAbilityAbAttr extends AbAttr {
  declare private readonly _: never;
  constructor() {
    super(false);
  }
}

/** @sealed */
export class NoFusionAbilityAbAttr extends AbAttr {
  declare private readonly _: never;
  constructor() {
    super(false);
  }
}

export interface IgnoreTypeImmunityAbAttrParams extends AbAttrBaseParams {
  /** The type of the move being used */
  readonly moveType: PokemonType;
  /** The type being checked for */
  readonly defenderType: PokemonType;
  /** Holds whether the type immunity should be bypassed */
  cancelled: BooleanHolder;
}

/** @sealed */
export class IgnoreTypeImmunityAbAttr extends AbAttr {
  private defenderType: PokemonType;
  private allowedMoveTypes: PokemonType[];

  constructor(
    defenderType: PokemonType | null, // null = 모든 방어 타입
    allowedMoveTypes: PokemonType[] | null, // null = 모든 공격 타입
  ) {
    super(false);
    this.defenderType = defenderType;
    this.allowedMoveTypes = allowedMoveTypes;
  }

  override canApply({ moveType, defenderType }: IgnoreTypeImmunityAbAttrParams): boolean {
    const defenderOk = this.defenderType === null || this.defenderType === defenderType;

    const moveOk = this.allowedMoveTypes === null || this.allowedMoveTypes.includes(moveType);

    return defenderOk && moveOk;
  }

  override apply({ cancelled }: IgnoreTypeImmunityAbAttrParams): void {
    cancelled.value = true;
  }
}

export interface IgnoreTypeStatusEffectImmunityAbAttrParams extends AbAttrParamsWithCancel {
  /** The status effect being applied */
  readonly statusEffect: StatusEffect;
  /** Holds whether the type immunity should be bypassed */
  readonly defenderType: PokemonType;
}

/**
 * Ignores the type immunity to Status Effects of the defender if the defender is of a certain type
 * @sealed
 */
export class IgnoreTypeStatusEffectImmunityAbAttr extends AbAttr {
  private statusEffect: StatusEffect[];
  private defenderType: PokemonType[];

  constructor(statusEffect: StatusEffect[], defenderType: PokemonType[]) {
    super(false);

    this.statusEffect = statusEffect;
    this.defenderType = defenderType;
  }

  override canApply({ statusEffect, defenderType, cancelled }: IgnoreTypeStatusEffectImmunityAbAttrParams): boolean {
    return !cancelled.value && this.statusEffect.includes(statusEffect) && this.defenderType.includes(defenderType);
  }

  override apply({ cancelled }: IgnoreTypeStatusEffectImmunityAbAttrParams): void {
    cancelled.value = true;
  }
}

/**
 * Gives money to the user after the battle.
 *
 * @extends PostBattleAbAttr
 */
export class MoneyAbAttr extends PostBattleAbAttr {
  override canApply({ simulated, victory }: PostBattleAbAttrParams): boolean {
    // TODO: Consider moving the simulated check to the apply method
    return !simulated && victory;
  }

  override apply(_params: PostBattleAbAttrParams): void {
    globalScene.currentBattle.moneyScattered += globalScene.getWaveMoneyAmount(0.2);
  }
}

// TODO: Consider removing this class and just using the PostSummonStatStageChangeAbAttr with a conditionalAttr
// that checks for the presence of the tag.
/**
 * Applies a stat change after a Pokémon is summoned,
 * conditioned on the presence of a specific arena tag.
 * @sealed
 */
export class PostSummonStatStageChangeOnArenaAbAttr extends PostSummonStatStageChangeAbAttr {
  /** The type of arena tag that conditions the stat change. */
  private arenaTagType: ArenaTagType;

  /**
   * Creates an instance of PostSummonStatStageChangeOnArenaAbAttr.
   * Initializes the stat change to increase Attack by 1 stage if the specified arena tag is present.
   *
   * @param tagType - The type of arena tag to check for.
   */
  constructor(tagType: ArenaTagType) {
    super([Stat.ATK], 1, true, false);
    this.arenaTagType = tagType;
  }

  override canApply(params: AbAttrBaseParams): boolean {
    const side = params.pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    return (globalScene.arena.getTagOnSide(this.arenaTagType, side) ?? false) && super.canApply(params);
  }
}

/**
 * Takes no damage from the first hit of a damaging move.
 * This is used in the Disguise and Ice Face abilities.
 *
 * Does not apply to a user's substitute
 * @sealed
 */
export class FormBlockDamageAbAttr extends ReceivedMoveDamageMultiplierAbAttr {
  private multiplier: number;
  private tagType: BattlerTagType;
  private recoilDamageFunc?: (pokemon: Pokemon) => number;
  private triggerMessageFunc: (pokemon: Pokemon, abilityName: string) => string;

  constructor(
    condition: PokemonDefendCondition,
    multiplier: number,
    tagType: BattlerTagType,
    triggerMessageFunc: (pokemon: Pokemon, abilityName: string) => string,
    recoilDamageFunc?: (pokemon: Pokemon) => number,
  ) {
    super(condition, multiplier);

    this.multiplier = multiplier;
    this.tagType = tagType;
    this.recoilDamageFunc = recoilDamageFunc;
    this.triggerMessageFunc = triggerMessageFunc;
  }

  override canApply({ pokemon, opponent, move }: PreDefendModifyDamageAbAttrParams): boolean {
    // TODO: Investigate whether the substitute check can be removed, as it should be accounted for in the move effect phase
    return this.condition(pokemon, opponent, move) && !move.hitsSubstitute(opponent, pokemon);
  }

  /**
   * Applies the pre-defense ability to the Pokémon.
   * Removes the appropriate `BattlerTagType` when hit by an attack and is in its defense form.
   */
  override apply({ pokemon, simulated, damage }: PreDefendModifyDamageAbAttrParams): void {
    damage.value = this.multiplier;
    if (!simulated) {
      const state = formEffectState(pokemon);
      if (this.tagType === BattlerTagType.DISGUISE) {
        state.disguiseSpent = true;
      }
      if (this.tagType === BattlerTagType.ICE_FACE) {
        state.iceSpent = true;
      }
      pokemon.removeTag(this.tagType);
      if (this.recoilDamageFunc) {
        pokemon.damageAndUpdate(this.recoilDamageFunc(pokemon), {
          result: HitResult.INDIRECT,
          ignoreSegments: true,
          ignoreFaintPhase: true,
        });
      }
    }
  }

  /**
   * Gets the message triggered when the Pokémon avoids damage using the form-changing ability.
   * @returns The trigger message.
   */
  override getTriggerMessage({ pokemon }: PreDefendModifyDamageAbAttrParams, abilityName: string): string {
    return this.triggerMessageFunc(pokemon, abilityName);
  }
}

/**
 * Base class for defining {@linkcode Ability} attributes before summon
 * (should use {@linkcode PostSummonAbAttr} for most ability)
 * @see {@linkcode applyPreSummon()}
 */
export class PreSummonAbAttr extends AbAttr {
  declare private readonly _: never;
  apply(_params: Closed<AbAttrBaseParams>): void {}

  canApply(_params: Closed<AbAttrBaseParams>): boolean {
    return true;
  }
}

/** @sealed */
export class IllusionPreSummonAbAttr extends PreSummonAbAttr {
  /**
   * Apply a new illusion when summoning Zoroark if the illusion is available
   *
   * @param pokemon - The Pokémon with the Illusion ability.
   */
  override apply({ pokemon }: AbAttrBaseParams): void {
    const party: Pokemon[] = (pokemon.isPlayer() ? globalScene.getPlayerParty() : globalScene.getEnemyParty()).filter(
      p => p.isAllowedInBattle(),
    );
    let illusionPokemon: Pokemon | PokemonSpecies;
    if (pokemon.hasTrainer()) {
      illusionPokemon = party.filter(p => p !== pokemon).at(-1) || pokemon;
    } else {
      illusionPokemon = globalScene.arena.randomSpecies(globalScene.currentBattle.waveIndex, pokemon.level);
    }
    pokemon.setIllusion(illusionPokemon);
  }

  /** @returns Whether the illusion can be applied. */
  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    if (pokemon.hasTrainer()) {
      const party: Pokemon[] = (pokemon.isPlayer() ? globalScene.getPlayerParty() : globalScene.getEnemyParty()).filter(
        p => p.isAllowedInBattle(),
      );
      const lastPokemon: Pokemon = party.filter(p => p !== pokemon).at(-1) || pokemon;
      const speciesId = lastPokemon.species.speciesId;

      // If the last conscious Pokémon in the party is a Terastallized Ogerpon or Terapagos, Illusion will not activate.
      // Illusion will also not activate if the Pokémon with Illusion is Terastallized and the last Pokémon in the party is Ogerpon or Terapagos.
      if (
        lastPokemon === pokemon
        || ((speciesId === SpeciesId.OGERPON || speciesId === SpeciesId.TERAPAGOS)
          && (lastPokemon.isTerastallized || pokemon.isTerastallized))
      ) {
        return false;
      }
    }
    return !pokemon.summonData.illusionBroken;
  }
}

/** @sealed */
export class IllusionBreakAbAttr extends AbAttr {
  declare private readonly _: never;
  // TODO: Consider adding a `canApply` method that checks if the pokemon has an active illusion
  override apply({ pokemon }: AbAttrBaseParams): void {
    pokemon.breakIllusion();
    pokemon.summonData.illusionBroken = true;
  }
}

/** @sealed */
export class PostDefendIllusionBreakAbAttr extends PostDefendAbAttr {
  /**
   * Destroy the illusion upon taking damage
   * @returns - Whether the illusion was destroyed.
   */
  override apply({ pokemon }: PostMoveInteractionAbAttrParams): void {
    pokemon.breakIllusion();
    pokemon.summonData.illusionBroken = true;
  }

  override canApply({ pokemon, hitResult }: PostMoveInteractionAbAttrParams): boolean {
    const breakIllusion: HitResult[] = [
      HitResult.EFFECTIVE,
      HitResult.SUPER_EFFECTIVE,
      HitResult.NOT_VERY_EFFECTIVE,
      HitResult.ONE_HIT_KO,
      HitResult.EXTREMELY_EFFECTIVE,
      HitResult.MOSTLY_INEFFECTIVE,
    ];
    return breakIllusion.includes(hitResult) && !!pokemon.summonData.illusion;
  }
}

export class IllusionPostBattleAbAttr extends PostBattleAbAttr {
  /**
   * Break the illusion once the battle ends
   *
   * @param pokemon - The Pokémon with the Illusion ability.
   * @param _passive - Unused
   * @param _args - Unused
   * @returns - Whether the illusion was applied.
   */
  override apply({ pokemon }: PostBattleAbAttrParams): void {
    pokemon.breakIllusion();
  }
}

export interface BypassSpeedChanceAbAttrParams extends AbAttrBaseParams {
  /** Holds whether the speed check is bypassed after ability application */
  bypass: BooleanHolder;
}

/**
 * If a Pokémon with this Ability selects a damaging move, it has a 30% chance of going first in its priority bracket. If the Ability activates, this is announced at the start of the turn (after move selection).
 * @sealed
 */
export class BypassSpeedChanceAbAttr extends AbAttr {
  public chance: number;

  /**
   * @param chance - Probability of the ability activating
   */
  constructor(chance: number) {
    super(true);
    this.chance = chance;
  }

  override canApply({ bypass, simulated, pokemon }: BypassSpeedChanceAbAttrParams): boolean {
    // TODO: Consider whether we can move the simulated check to the `apply` method
    // May be difficult as we likely do not want to modify the randBattleSeed
    const turnCommand = globalScene.currentBattle.turnCommands[pokemon.getBattlerIndex()];
    const isCommandFight = turnCommand?.command === Command.FIGHT;
    const move = turnCommand?.move?.move ? allMoves[turnCommand.move.move] : null;
    const isDamageMove = move?.category === MoveCategory.PHYSICAL || move?.category === MoveCategory.SPECIAL;
    return (
      !simulated && !bypass.value && pokemon.randBattleSeedInt(100) < this.chance && isCommandFight && isDamageMove
    );
  }

  /**
   * bypass move order in their priority bracket when pokemon choose damaging move
   */
  override apply({ bypass }: BypassSpeedChanceAbAttrParams): void {
    bypass.value = true;
  }

  override getTriggerMessage({ pokemon }: BypassSpeedChanceAbAttrParams, _abilityName: string): string {
    return i18next.t("abilityTriggers:quickDraw", { pokemonName: getPokemonNameWithAffix(pokemon) });
  }
}

export interface PreventBypassSpeedChanceAbAttrParams extends AbAttrBaseParams {
  /** Holds whether the speed check is bypassed after ability application */
  bypass: BooleanHolder;
  /** Holds whether the Pokemon can check held items for Quick Claw's effects */
  canCheckHeldItems: BooleanHolder;
}

/**
 * This attribute checks if a Pokemon's move meets a provided condition to determine if the Pokemon can use Quick Claw
 * It was created because Pokemon with the ability Mycelium Might cannot access Quick Claw's benefits when using status moves.
 * @sealed
 */
export class PreventBypassSpeedChanceAbAttr extends AbAttr {
  private condition: (pokemon: Pokemon, move: Move) => boolean;

  /**
   * @param condition - checks if a move meets certain conditions
   */
  constructor(condition: (pokemon: Pokemon, move: Move) => boolean) {
    super(true);
    this.condition = condition;
  }

  override canApply({ pokemon }: PreventBypassSpeedChanceAbAttrParams): boolean {
    // TODO: Consider having these be passed as parameters instead of being retrieved here
    const turnCommand = globalScene.currentBattle.turnCommands[pokemon.getBattlerIndex()];
    const isCommandFight = turnCommand?.command === Command.FIGHT;
    const move = turnCommand?.move?.move ? allMoves[turnCommand.move.move] : null;
    return isCommandFight && this.condition(pokemon, move!);
  }

  override apply({ bypass, canCheckHeldItems }: PreventBypassSpeedChanceAbAttrParams): void {
    bypass.value = false;
    canCheckHeldItems.value = false;
  }
}

// Also consider making this a postTerrainChange attribute instead of a post-summon attribute
/**
 * This applies a terrain-based type change to the Pokemon.
 * Used by Mimicry.
 * @sealed
 */
export class TerrainEventTypeChangeAbAttr extends PostSummonAbAttr {
  constructor() {
    super(true);
  }

  override canApply({ pokemon }: AbAttrBaseParams): boolean {
    return !pokemon.isTerastallized;
  }

  override apply({ pokemon }: AbAttrBaseParams): void {
    const currentTerrain = globalScene.arena.getTerrainType();
    const typeChange: PokemonType[] = this.determineTypeChange(pokemon, currentTerrain);
    if (typeChange.length > 0) {
      if (pokemon.summonData.addedType && typeChange.includes(pokemon.summonData.addedType)) {
        pokemon.summonData.addedType = null;
      }
      pokemon.summonData.types = typeChange;
      pokemon.updateInfo();
    }
  }

  /**
   * Retrieves the type(s) the Pokemon should change to in response to a terrain
   * @param pokemon
   * @param currentTerrain {@linkcode TerrainType}
   * @returns a list of type(s)
   */
  private determineTypeChange(pokemon: Pokemon, currentTerrain: TerrainType): PokemonType[] {
    const typeChange: PokemonType[] = [];
    switch (currentTerrain) {
      case TerrainType.ELECTRIC:
        typeChange.push(PokemonType.ELECTRIC);
        break;
      case TerrainType.MISTY:
        typeChange.push(PokemonType.FAIRY);
        break;
      case TerrainType.GRASSY:
        typeChange.push(PokemonType.GRASS);
        break;
      case TerrainType.PSYCHIC:
        typeChange.push(PokemonType.PSYCHIC);
        break;
      default:
        pokemon.getTypes(false, false, true).forEach(t => {
          typeChange.push(t);
        });
        break;
    }
    return typeChange;
  }

  override getTriggerMessage({ pokemon }: AbAttrBaseParams, _abilityName: string) {
    const currentTerrain = globalScene.arena.getTerrainType();
    const pokemonNameWithAffix = getPokemonNameWithAffix(pokemon);
    if (currentTerrain === TerrainType.NONE) {
      return i18next.t("abilityTriggers:pokemonTypeChangeRevert", { pokemonNameWithAffix });
    }
    const moveType = i18next.t(
      `pokemonInfo:type.${toCamelCase(PokemonType[this.determineTypeChange(pokemon, currentTerrain)[0]])}`,
    );
    return i18next.t("abilityTriggers:pokemonTypeChange", { pokemonNameWithAffix, moveType });
  }
}

class ForceSwitchOutHelper {
  constructor(private switchType: SwitchType) {}

  /**
   * Handles the logic for switching out a Pokémon based on battle conditions, HP, and the switch type.
   *
   * @param pokemon The {@linkcode Pokemon} attempting to switch out.
   * @returns `true` if the switch is successful
   */
  // TODO: Make this cancel pending move phases on the switched out target
  public switchOutLogic(pokemon: Pokemon): boolean {
    const switchOutTarget = pokemon;
    /**
     * If the switch-out target is a player-controlled Pokémon, the function checks:
     * - Whether there are available party members to switch in.
     * - If the Pokémon is still alive (hp > 0), and if so, it leaves the field and a new SwitchPhase is initiated.
     */
    if (switchOutTarget.isPlayer()) {
      if (globalScene.getPlayerParty().filter(p => p.isAllowedInBattle() && !p.isOnField()).length === 0) {
        return false;
      }

      if (switchOutTarget.hp > 0) {
        switchOutTarget.leaveField(this.switchType === SwitchType.SWITCH);
        globalScene.phaseManager.unshiftNew(
          "SwitchPhase",
          this.switchType,
          switchOutTarget.getFieldIndex(),
          true,
          true,
        );
        return true;
      }
      /**
       * For non-wild battles, it checks if the opposing party has any available Pokémon to switch in.
       * If yes, the Pokémon leaves the field and a new SwitchSummonPhase is initiated.
       */
    } else if (globalScene.currentBattle.battleType !== BattleType.WILD) {
      if (globalScene.getEnemyParty().filter(p => p.isAllowedInBattle() && !p.isOnField()).length === 0) {
        return false;
      }
      if (switchOutTarget.hp > 0) {
        switchOutTarget.leaveField(this.switchType === SwitchType.SWITCH);
        const summonIndex = globalScene.currentBattle.trainer
          ? globalScene.currentBattle.trainer.getNextSummonIndex((switchOutTarget as EnemyPokemon).trainerSlot)
          : 0;
        globalScene.phaseManager.unshiftNew(
          "SwitchSummonPhase",
          this.switchType,
          switchOutTarget.getFieldIndex(),
          summonIndex,
          false,
          false,
        );
        return true;
      }
      /**
       * For wild Pokémon battles, the Pokémon will flee if the conditions are met (waveIndex and double battles).
       * It will not flee if it is a Mystery Encounter with fleeing disabled (checked in `getSwitchOutCondition()`) or if it is a wave 10x wild boss
       */
    } else {
      const allyPokemon = switchOutTarget.getAlly();

      if (!globalScene.currentBattle.waveIndex || globalScene.currentBattle.waveIndex % 10 === 0) {
        return false;
      }

      if (switchOutTarget.hp > 0) {
        switchOutTarget.leaveField(false);
        globalScene.phaseManager.queueMessage(
          i18next.t("moveTriggers:fled", { pokemonName: getPokemonNameWithAffix(switchOutTarget) }),
          null,
          true,
          500,
        );
        if (globalScene.currentBattle.double && allyPokemon != null) {
          globalScene.redirectPokemonMoves(switchOutTarget, allyPokemon);
        }
      }

      if (!allyPokemon?.isActive(true)) {
        globalScene.clearEnemyHeldItemModifiers();

        if (switchOutTarget.hp) {
          globalScene.phaseManager.pushNew("BattleEndPhase", false);

          if (globalScene.gameMode.hasRandomBiomes || globalScene.isNewBiome()) {
            globalScene.phaseManager.pushNew("SelectBiomePhase");
          }

          globalScene.phaseManager.pushNew("NewBattlePhase");
        }
      }
    }
    return false;
  }

  /**
   * Determines if a Pokémon can switch out based on its status, the opponent's status, and battle conditions.
   *
   * @param pokemon The Pokémon attempting to switch out.
   * @param opponent The opponent Pokémon.
   * @returns `true` if the switch-out condition is met
   */
  public getSwitchOutCondition(pokemon: Pokemon, opponent: Pokemon): boolean {
    const switchOutTarget = pokemon;
    const player = switchOutTarget.isPlayer();

    if (player) {
      const blockedByAbility = new BooleanHolder(false);
      applyAbAttrs("ForceSwitchOutImmunityAbAttr", { pokemon: opponent, cancelled: blockedByAbility });
      return !blockedByAbility.value;
    }

    if (
      !player
      && globalScene.currentBattle.battleType === BattleType.WILD
      && !globalScene.currentBattle.waveIndex
      && globalScene.currentBattle.waveIndex % 10 === 0
    ) {
      return false;
    }

    if (
      !player
      && globalScene.currentBattle.isBattleMysteryEncounter()
      && !globalScene.currentBattle.mysteryEncounter?.fleeAllowed
    ) {
      return false;
    }

    const party = player ? globalScene.getPlayerParty() : globalScene.getEnemyParty();
    return (
      (!player && globalScene.currentBattle.battleType === BattleType.WILD)
      || party.filter(
        p =>
          p.isAllowedInBattle()
          && !p.isOnField()
          && (player || (p as EnemyPokemon).trainerSlot === (switchOutTarget as EnemyPokemon).trainerSlot),
      ).length > 0
    );
  }

  /**
   * Returns a message if the switch-out attempt fails due to ability effects.
   *
   * @param target The target Pokémon.
   * @returns The failure message, or `null` if no failure.
   */
  public getFailedText(target: Pokemon): string | null {
    const blockedByAbility = new BooleanHolder(false);
    applyAbAttrs("ForceSwitchOutImmunityAbAttr", { pokemon: target, cancelled: blockedByAbility });
    return blockedByAbility.value
      ? i18next.t("moveTriggers:cannotBeSwitchedOut", { pokemonName: getPokemonNameWithAffix(target) })
      : null;
  }
}

/**
 * Calculates the amount of recovery from the Shell Bell item.
 *
 * If the Pokémon is holding a Shell Bell, this function computes the amount of health
 * recovered based on the damage dealt in the current turn. The recovery is multiplied by the
 * Shell Bell's modifier (if any).
 *
 * @param pokemon - The Pokémon whose Shell Bell recovery is being calculated.
 * @returns The amount of health recovered by Shell Bell.
 */
function calculateShellBellRecovery(pokemon: Pokemon): number {
  const shellBellModifier = pokemon.getActiveHeldItems().find(m => m instanceof HitHealModifier);
  if (shellBellModifier) {
    return toDmgValue(pokemon.turnData.totalDamageDealt / 8) * shellBellModifier.stackCount;
  }
  return 0;
}

export interface PostDamageAbAttrParams extends AbAttrBaseParams {
  /** The pokemon that caused the damage; omitted if the damage was not from a pokemon */
  source?: Pokemon;
  /** The amount of damage that was dealt */
  readonly damage: number;
}
/**
 * Triggers after the Pokemon takes any damage
 */
export class PostDamageAbAttr extends AbAttr {
  override canApply(_params: PostDamageAbAttrParams): boolean {
    return true;
  }

  override apply(_params: PostDamageAbAttrParams): void {}
}

/**
 * Ability attribute for forcing a Pokémon to switch out after its health drops below half.
 * This attribute checks various conditions related to the damage received, the moves used by the Pokémon
 * and its opponents, and determines whether a forced switch-out should occur.
 *
 * Used by Wimp Out and Emergency Exit
 *
 * @see {@linkcode applyPostDamage}
 * @sealed
 */
export class PostDamageForceSwitchAbAttr extends PostDamageAbAttr {
  private helper: ForceSwitchOutHelper = new ForceSwitchOutHelper(SwitchType.SWITCH);
  private hpRatio: number;

  constructor(hpRatio = 0.5) {
    super();
    this.hpRatio = hpRatio;
  }

  // TODO: Refactor to use more early returns
  public override canApply({ pokemon, source, damage }: PostDamageAbAttrParams): boolean {
    const moveHistory = pokemon.getMoveHistory();
    // Will not activate when the Pokémon's HP is lowered by cutting its own HP
    const forbiddenAttackingMoves = [MoveId.BELLY_DRUM, MoveId.SUBSTITUTE, MoveId.CURSE, MoveId.PAIN_SPLIT];
    if (moveHistory.length > 0) {
      const lastMoveUsed = moveHistory[moveHistory.length - 1];
      if (forbiddenAttackingMoves.includes(lastMoveUsed.move)) {
        return false;
      }
    }

    // Dragon Tail and Circle Throw switch out Pokémon before the Ability activates.
    const forbiddenDefendingMoves = [MoveId.DRAGON_TAIL, MoveId.CIRCLE_THROW];
    if (source) {
      const enemyMoveHistory = source.getMoveHistory();
      if (enemyMoveHistory.length > 0) {
        const enemyLastMoveUsed = enemyMoveHistory[enemyMoveHistory.length - 1];
        // Will not activate if the Pokémon's HP falls below half while it is in the air during Sky Drop.
        if (
          forbiddenDefendingMoves.includes(enemyLastMoveUsed.move)
          || (enemyLastMoveUsed.move === MoveId.SKY_DROP && enemyLastMoveUsed.result === MoveResult.OTHER)
        ) {
          return false;
          // Will not activate if the Pokémon's HP falls below half by a move affected by Sheer Force.
          // TODO: Make this use the sheer force disable condition
        }
        if (allMoves[enemyLastMoveUsed.move].chance >= 0 && source.hasAbility(AbilityId.SHEER_FORCE)) {
          return false;
        }
        // Activate only after the last hit of multistrike moves
        if (source.turnData.hitsLeft > 1) {
          return false;
        }
        if (source.turnData.hitCount > 1) {
          damage = pokemon.turnData.damageTaken;
        }
      }
    }

    if (pokemon.hp + damage >= pokemon.getMaxHp() * this.hpRatio) {
      const shellBellHeal = calculateShellBellRecovery(pokemon);
      if (pokemon.hp - shellBellHeal < pokemon.getMaxHp() * this.hpRatio) {
        for (const opponent of pokemon.getOpponents()) {
          if (!this.helper.getSwitchOutCondition(pokemon, opponent)) {
            return false;
          }
        }
        return true;
      }
    }

    return false;
  }

  /**
   * Applies the switch-out logic after the Pokémon takes damage.
   * Checks various conditions based on the moves used by the Pokémon, the opponents' moves, and
   * the Pokémon's health after damage to determine whether the switch-out should occur.
   */
  public override apply({ pokemon }: PostDamageAbAttrParams): void {
    // TODO: Consider respecting the `simulated` flag here
    this.helper.switchOutLogic(pokemon);
  }
}

/**
 * Map of all ability attribute constructors, for use with the `.is` method.
 */
/** Hidden Epic law abilities: marker attrs consumed by field-wide engine hooks. */
export class AbsoluteTimeAbAttr extends AbAttr {
  constructor() {
    super(false);
  }
}

export class AbsoluteZoneAbAttr extends AbAttr {
  constructor() {
    super(false);
  }
}

export class DistortedWorldAbAttr extends AbAttr {
  constructor() {
    super(false);
  }
}

const AbilityAttrs = Object.freeze({
  AbsoluteTimeAbAttr,
  AbsoluteZoneAbAttr,
  DistortedWorldAbAttr,
  BlockRecoilDamageAttr,
  DoubleBattleChanceAbAttr,
  ShinyChanceAbAttr,
  MarkChanceAbAttr,
  PostBattleInitAbAttr,
  PostBattleInitFormChangeAbAttr,
  PostTeraFormChangeStatChangeAbAttr,
  ClearWeatherAbAttr,
  ClearTerrainAbAttr,
  PreDefendAbAttr,
  PreDefendFullHpEndureAbAttr,
  BlockItemTheftAbAttr,
  StabBoostAbAttr,
  ReceivedMoveDamageMultiplierAbAttr,
  AlliedFieldDamageReductionAbAttr,
  ReceivedTypeDamageMultiplierAbAttr,
  DefenseTypeAffinityAbAttr,
  TypeImmunityAbAttr,
  AttackTypeImmunityAbAttr,
  LevitateImmunityAbAttr,
  TypeImmunityHealAbAttr,
  NonSuperEffectiveImmunityAbAttr,
  FullHpResistTypeAbAttr,
  PostDefendAbAttr,
  PostDefendContactAbAttr,
  FieldPriorityMoveImmunityAbAttr,
  PostStatStageChangeAbAttr,
  MoveImmunityAbAttr,
  WonderSkinAbAttr,
  MoveImmunityStatStageChangeAbAttr,
  ReverseDrainAbAttr,
  PostDefendStatStageChangeAbAttr,
  PostDefendHpGatedStatStageChangeAbAttr,
  PostDefendApplyArenaTrapTagAbAttr,
  PostDefendApplyBattlerTagAbAttr,
  PostDefendTypeChangeAbAttr,
  PostDefendTerrainChangeAbAttr,
  PostDefendContactApplyStatusEffectAbAttr,
  SpicySprayAbAttr,
  EffectSporeAbAttr,
  PostDefendContactApplyTagChanceAbAttr,
  PostReceiveCritStatStageChangeAbAttr,
  RetaliationAbAttr,
  DodgeCounterAbAttr,
  PostDefendContactDamageAbAttr,
  PostDefendPerishSongAbAttr,
  PostDefendWeatherChangeAbAttr,
  PostDefendAbilitySwapAbAttr,
  PostDefendAbilityGiveAbAttr,
  PostDefendMoveDisableAbAttr,
  PostStatStageChangeStatStageChangeAbAttr,
  PreAttackAbAttr,
  MoveEffectChanceMultiplierAbAttr,
  IgnoreMoveEffectsAbAttr,
  VariableMovePowerAbAttr,
  FieldPreventExplosiveMovesAbAttr,
  FieldMultiplyStatAbAttr,
  MoveTypeChangeAbAttr,
  PokemonTypeChangeAbAttr,
  AddSecondStrikeAbAttr,
  DamageBoostAbAttr,
  WeaknessBreakAbAttr,
  TrapPunisherAbAttr,
  BattleForceAbAttr,
  BattleBunkerAbAttr,
  EmergencyHealAbAttr,
  MovePowerBoostAbAttr,
  MoveTypePowerBoostAbAttr,
  LowHpMoveTypePowerBoostAbAttr,
  VariableMovePowerBoostAbAttr,
  FieldMovePowerBoostAbAttr,
  PreAttackFieldMoveTypePowerBoostAbAttr,
  FieldMoveTypePowerBoostAbAttr,
  FieldAllMovePowerBoostAbAttr,
  ConditionalFieldAllMovePowerBoostAbAttr,
  ConditionalDynamicFieldAllMovePowerBoostAbAttr,
  UserFieldMoveTypePowerBoostAbAttr,
  AllyMoveCategoryPowerBoostAbAttr,
  StatMultiplierAbAttr,
  PostAttackAbAttr,
  AllyStatMultiplierAbAttr,
  ExecutedMoveAbAttr,
  GorillaTacticsAbAttr,
  InhaleAbAttr,
  PostAttackStealHeldItemAbAttr,
  PostAttackApplyStatusEffectAbAttr,
  PostAttackContactApplyStatusEffectAbAttr,
  PostAttackApplyBattlerTagAbAttr,
  ShootingDownAbAttr,
  PostDefendStealHeldItemAbAttr,
  PostSetStatusAbAttr,
  SynchronizeStatusAbAttr,
  PostVictoryAbAttr,
  CriticalChargeAbAttr,
  PostVictoryFormChangeAbAttr,
  PostKnockOutAbAttr,
  PostKnockOutStatStageChangeAbAttr,
  CopyFaintedAllyAbilityAbAttr,
  IgnoreOpponentStatStagesAbAttr,
  IntimidateImmunityAbAttr,
  PostIntimidateStatStageChangeAbAttr,
  PostSummonAbAttr,
  PostSummonRemoveEffectAbAttr,
  PostSummonRemoveArenaTagAbAttr,
  PostSummonAddArenaTagAbAttr,
  ScreenMakerAbAttr,
  PostSummonMessageAbAttr,
  PostSummonUnnamedMessageAbAttr,
  PostSummonAddBattlerTagAbAttr,
  PostSummonRemoveBattlerTagAbAttr,
  PostSummonStatStageChangeAbAttr,
  PostSummonAllyHealAbAttr,
  PostSummonClearAllyStatStagesAbAttr,
  DownloadAbAttr,
  PostSummonWeatherChangeAbAttr,
  TerraformZeroOnSummonAbAttr,
  PostSummonTerrainChangeAbAttr,
  PostSummonHealStatusAbAttr,
  PostSummonFormChangeAbAttr,
  PostSummonCopyAbilityAbAttr,
  PostSummonUserFieldRemoveStatusEffectAbAttr,
  PostSummonCopyAllyStatsAbAttr,
  PostSummonTransformAbAttr,
  PostSummonWeatherSuppressedFormChangeAbAttr,
  PostSummonFormChangeByWeatherAbAttr,
  CommanderAbAttr,
  PreSwitchOutAbAttr,
  PreSwitchOutResetStatusAbAttr,
  PreSwitchOutClearWeatherAbAttr,
  PreSwitchOutHealAbAttr,
  DefeatistHealBonusAbAttr,
  PreSwitchOutFormChangeAbAttr,
  PreLeaveFieldAbAttr,
  PreLeaveFieldClearWeatherAbAttr,
  PreLeaveFieldRemoveSuppressAbilitiesSourceAbAttr,
  PreStatStageChangeAbAttr,
  ReflectStatStageChangeAbAttr,
  ProtectStatAbAttr,
  ConfusionOnStatusEffectAbAttr,
  PreSetStatusAbAttr,
  PreSetStatusEffectImmunityAbAttr,
  StatusEffectImmunityAbAttr,
  UserFieldStatusEffectImmunityAbAttr,
  ConditionalUserFieldStatusEffectImmunityAbAttr,
  ConditionalUserFieldProtectStatAbAttr,
  PreApplyBattlerTagAbAttr,
  PreApplyBattlerTagImmunityAbAttr,
  BattlerTagImmunityAbAttr,
  UserFieldBattlerTagImmunityAbAttr,
  ConditionalUserFieldBattlerTagImmunityAbAttr,
  BlockCritAbAttr,
  BonusCritAbAttr,
  MultCritAbAttr,
  ConditionalCritAbAttr,
  BlockNonDirectDamageAbAttr,
  BlockStatusDamageAbAttr,
  BlockOneHitKOAbAttr,
  ChangeMovePriorityAbAttr,
  IgnoreContactAbAttr,
  PreWeatherEffectAbAttr,
  PreWeatherDamageAbAttr,
  SuppressWeatherEffectAbAttr,
  ForewarnAbAttr,
  FriskAbAttr,
  PostWeatherChangeAbAttr,
  PostWeatherChangeFormChangeAbAttr,
  PostWeatherLapseAbAttr,
  PostWeatherLapseHealAbAttr,
  PostWeatherLapseDamageAbAttr,
  PostTerrainChangeAbAttr,
  PostTurnAbAttr,
  SomnambulismAbAttr,
  PostTurnStatusHealAbAttr,
  PostTurnResetStatusAbAttr,
  PostTurnRestoreBerryAbAttr,
  CudChewConsumeBerryAbAttr,
  CudChewRecordBerryAbAttr,
  MoodyAbAttr,
  SpeedBoostAbAttr,
  PostTurnHealAbAttr,
  PostTurnFormChangeAbAttr,
  PostTurnHurtIfSleepingAbAttr,
  FetchBallAbAttr,
  PostBiomeChangeAbAttr,
  PostBiomeChangeWeatherChangeAbAttr,
  PostBiomeChangeTerrainChangeAbAttr,
  PostMoveUsedAbAttr,
  PostDancingMoveAbAttr,
  PostItemLostAbAttr,
  PostItemLostApplyBattlerTagAbAttr,
  StatStageChangeMultiplierAbAttr,
  StatStageChangeCopyAbAttr,
  BypassBurnDamageReductionAbAttr,
  ReduceBurnDamageAbAttr,
  DoubleBerryEffectAbAttr,
  PreventBerryUseAbAttr,
  HealFromBerryUseAbAttr,
  RunSuccessAbAttr,
  TrapDetectionAbAttr,
  CheckTrappedAbAttr,
  ArenaTrapAbAttr,
  MaxMultiHitAbAttr,
  PostBattleAbAttr,
  PostBattleLootAbAttr,
  PostFaintAbAttr,
  PostFaintUnsuppressedWeatherFormChangeAbAttr,
  PostFaintContactDamageAbAttr,
  PostFaintHPDamageAbAttr,
  RedirectMoveAbAttr,
  RedirectTypeMoveAbAttr,
  BlockRedirectAbAttr,
  ReduceStatusEffectDurationAbAttr,
  FlinchEffectAbAttr,
  FlinchStatStageChangeAbAttr,
  IncreasePpAbAttr,
  ForceSwitchOutImmunityAbAttr,
  ReduceBerryUseThresholdAbAttr,
  WeightMultiplierAbAttr,
  SyncEncounterNatureAbAttr,
  MoveAbilityBypassAbAttr,
  AlwaysHitAbAttr,
  IgnoreProtectOnContactAbAttr,
  IgnoreProtectOnDrillAbAttr,
  ImpregnableAbAttr,
  SiegeAssaultAbAttr,
  InfiltratorAbAttr,
  ReflectStatusMoveAbAttr,
  NoTransformAbilityAbAttr,
  NoFusionAbilityAbAttr,
  IgnoreTypeImmunityAbAttr,
  IgnoreTypeStatusEffectImmunityAbAttr,
  MoneyAbAttr,
  PostSummonStatStageChangeOnArenaAbAttr,
  FormBlockDamageAbAttr,
  PreSummonAbAttr,
  IllusionPreSummonAbAttr,
  IllusionBreakAbAttr,
  PostDefendIllusionBreakAbAttr,
  IllusionPostBattleAbAttr,
  BypassSpeedChanceAbAttr,
  PreventBypassSpeedChanceAbAttr,
  TerrainEventTypeChangeAbAttr,
  PostDamageAbAttr,
  PostDamageForceSwitchAbAttr,
  BypassFreezeDamageReductionAbAttr,
  PassiveRegenAbAttr,
  PostSummonReduceOpponentStatsAbAttr,
  BoostEnergyTagAttr,
  AbilityGuardPreDefendAbAttr,
  HeldItemBypassAbAttr,
  AllyHeldItemShareAbAttr,
  MegaSolAbAttr,
});

/**
 * A map of of all {@linkcode AbAttr} constructors
 */
export type AbAttrConstructorMap = typeof AbilityAttrs;

/**
 * Sets the ability of a Pokémon as revealed.
 * @param pokemon - The Pokémon whose ability is being revealed.
 */
function setAbilityRevealed(pokemon: Pokemon): void {
  pokemon.waveData.abilityRevealed = true;
}

/**
 * Returns all Pokemon on field with weather-based forms
 */
function getPokemonWithWeatherBasedForms() {
  return globalScene
    .getField(true)
    .filter(
      p =>
        (p.hasAbility(AbilityId.FORECAST) && p.species.speciesId === SpeciesId.CASTFORM)
        || (p.hasAbility(AbilityId.FLOWER_GIFT) && p.species.speciesId === SpeciesId.CHERRIM),
    );
}

/**
 * Hidden Epic: field-wide law abilities.
 * These predicates are consumed by battle/action/arena code. They deliberately
 * do not cache state, so switching, fainting and suppression take effect at once.
 *
 * IMPORTANT: A special-ability suppression rule (DISTORTED_WORLD) should be
 * enforced by the central ability dispatcher, not through these functions.
 */
export type LawAbAttrName = "AbsoluteTimeAbAttr" | "AbsoluteZoneAbAttr" | "DistortedWorldAbAttr";

/** Check both active and passive ability attributes without recursively invoking the dispatcher. */
export function getActiveLawAbilityHolder(attrName: LawAbAttrName): Pokemon | undefined {
  return globalScene
    .getField(true)
    .find(
      p =>
        p.isActive(true)
        && !p.isFainted()
        && ((p.getAbility().hasAttr(attrName) && p.canApplyAbility(false))
          || (p.getPassiveAbility()?.hasAttr(attrName) && p.canApplyAbility(true))),
    );
}

export function isLawAbilityAlly(pokemon: Pokemon, holder: Pokemon): boolean {
  return pokemon.isPlayer() === holder.isPlayer();
}

/** Allied charging/recharging constraints are bypassed while Absolute Time is active. */
export function bypassChargeOrRechargeByAbsoluteTime(pokemon: Pokemon): boolean {
  const holder = getActiveLawAbilityHolder("AbsoluteTimeAbAttr");
  return holder !== undefined && isLawAbilityAlly(pokemon, holder);
}

/** Opponent side must not bypass charging using other effects. */
export function blocksInstantChargeByAbsoluteTime(pokemon: Pokemon): boolean {
  const holder = getActiveLawAbilityHolder("AbsoluteTimeAbAttr");
  return holder !== undefined && !isLawAbilityAlly(pokemon, holder);
}

/** Enemies are affected by Absolute Time's Truant-like action gate. */
export function affectedByAbsoluteTimeLoafing(pokemon: Pokemon): boolean {
  return blocksInstantChargeByAbsoluteTime(pokemon);
}

/** Allied weather/terrain/screens/hazards cannot expire or be removed. */
export function isAbsoluteZoneProtectedSide(isPlayerSide: boolean): boolean {
  const holder = getActiveLawAbilityHolder("AbsoluteZoneAbAttr");
  return holder !== undefined && holder.isPlayer() === isPlayerSide;
}

/** Enemy weather/terrain/screens/hazards cannot be placed. */
export function blocksFieldCreationByAbsoluteZone(pokemon: Pokemon): boolean {
  const holder = getActiveLawAbilityHolder("AbsoluteZoneAbAttr");
  return holder !== undefined && !isLawAbilityAlly(pokemon, holder);
}

/** Returns true if attacker must not act earlier than the Absolute Zone holder. */
export function blocksActingBeforeAbsoluteZoneHolder(pokemon: Pokemon): boolean {
  const holder = getActiveLawAbilityHolder("AbsoluteZoneAbAttr");
  return holder !== undefined && !isLawAbilityAlly(pokemon, holder);
}

/** Other-side abilities may not trigger, including passive abilities. */
export function blocksAbilityByDistortedWorld(pokemon: Pokemon): boolean {
  const holder = getActiveLawAbilityHolder("DistortedWorldAbAttr");
  return holder !== undefined && !isLawAbilityAlly(pokemon, holder);
}

// Ability Guard may itself be checked while evaluating an opponent's ability.
// Break only recursive queries; ordinary checks always use current field state.
const coerciveChecks = new WeakSet<Pokemon>();

/** Whether an active opposing Coercive holder suppresses this battler's non-berry items. */
export function blocksHeldItemsByCoercive(pokemon: Pokemon | null | undefined): boolean {
  if (
    !pokemon
    || !globalScene?.currentBattle
    || !globalScene.field
    || !pokemon.isOnField?.()
    || pokemon.isFainted?.()
    || coerciveChecks.has(pokemon)
  ) {
    return false;
  }

  coerciveChecks.add(pokemon);
  try {
    return globalScene
      .getField(true)
      .some(
        foe =>
          foe !== pokemon
          && foe.isPlayer() !== pokemon.isPlayer()
          && foe.isActive(true)
          && !foe.isFainted()
          && !foe.switchOutStatus
          && foe.hasAbility(AbilityId.COERCIVE, false)
          && foe.hasAbility(AbilityId.COERCIVE),
      );
  } finally {
    coerciveChecks.delete(pokemon);
  }
}

// biome-ignore format: prevent biome from removing the newlines (e.g. prevent `new Ability(...).attr(...)`)
export function initAbilities() {
  allAbilities.push(
    new Ability(AbilityId.NONE, 3),
    new Ability(AbilityId.STENCH, 3)
      .attr(PostAttackApplyBattlerTagAbAttr, false, (user, target, move) => !move.hasAttr("FlinchAttr") && !move.hitsSubstitute(user, target) ? 10 : 0, BattlerTagType.FLINCHED),
    new Ability(AbilityId.DRIZZLE, 3)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.RAIN)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.RAIN),
    new Ability(AbilityId.SPEED_BOOST, 3)
      .attr(SpeedBoostAbAttr),
    new Ability(AbilityId.BATTLE_ARMOR, 3)
      .attr(BlockCritAbAttr)
      .ignorable(),
    new Ability(AbilityId.STURDY, 3)
      .attr(PreDefendFullHpEndureAbAttr)
      .attr(BlockOneHitKOAbAttr)
      .ignorable(),
    new Ability(AbilityId.DAMP, 3)
      .attr(FieldPreventExplosiveMovesAbAttr)
      .ignorable(),
    new Ability(AbilityId.LIMBER, 3)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.PARALYSIS)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.PARALYSIS)
      .ignorable(),
    new Ability(AbilityId.SAND_VEIL, 3)
      .attr(StatMultiplierAbAttr, Stat.EVA, 1.2)
      .attr(BlockWeatherDamageAttr, WeatherType.SANDSTORM)
      .condition(getWeatherCondition(WeatherType.SANDSTORM))
      .ignorable(),
    new Ability(AbilityId.STATIC, 3)
      .attr(PostDefendContactApplyStatusEffectAbAttr, 30, StatusEffect.PARALYSIS)
      .bypassFaint(),
    new Ability(AbilityId.VOLT_ABSORB, 3)
      .attr(TypeImmunityHealAbAttr, PokemonType.ELECTRIC)
      .ignorable(),
    new Ability(AbilityId.WATER_ABSORB, 3)
      .attr(TypeImmunityHealAbAttr, PokemonType.WATER)
      .ignorable(),
    new Ability(AbilityId.OBLIVIOUS, 3)
      .attr(BattlerTagImmunityAbAttr, [ BattlerTagType.INFATUATED, BattlerTagType.TAUNT ])
      .attr(PostSummonRemoveBattlerTagAbAttr, BattlerTagType.INFATUATED, BattlerTagType.TAUNT)
      .attr(IntimidateImmunityAbAttr)
      .ignorable(),
    new Ability(AbilityId.CLOUD_NINE, 3)
      .attr(SuppressWeatherEffectAbAttr, true)
      .attr(PostSummonUnnamedMessageAbAttr, i18next.t("abilityTriggers:weatherEffectDisappeared"))
      .attr(PostSummonWeatherSuppressedFormChangeAbAttr)
      .attr(PostFaintUnsuppressedWeatherFormChangeAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.COMPOUND_EYES, 3)
      .attr(TrapDetectionAbAttr)
      .attr(StatMultiplierAbAttr, Stat.ACC, 1.3),
    new Ability(AbilityId.INSOMNIA, 3)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.SLEEP)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.SLEEP)
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.DROWSY)
      .ignorable(),
    new Ability(AbilityId.COLOR_CHANGE, 3)
      .attr(PostDefendTypeChangeAbAttr)
      .condition(getSheerForceHitDisableAbCondition()),
    new Ability(AbilityId.IMMUNITY, 3)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.POISON, StatusEffect.TOXIC, StatusEffect.SLEEP, StatusEffect.BURN, StatusEffect.FREEZE, StatusEffect.FROSTBITE, StatusEffect.PARALYSIS)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.POISON, StatusEffect.TOXIC, StatusEffect.SLEEP, StatusEffect.BURN, StatusEffect.FREEZE, StatusEffect.FROSTBITE, StatusEffect.PARALYSIS)
      .ignorable(),
    new Ability(AbilityId.FLASH_FIRE, 3)
      .attr(TypeImmunityAddBattlerTagAbAttr, PokemonType.FIRE, BattlerTagType.FIRE_BOOST, 1)
      .ignorable(),
    new Ability(AbilityId.SHIELD_DUST, 3)
      .attr(IgnoreMoveEffectsAbAttr)
      .ignorable(),
    new Ability(AbilityId.OWN_TEMPO, 3)
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.CONFUSED)
      .attr(PostSummonRemoveBattlerTagAbAttr, BattlerTagType.CONFUSED)
      .attr(IntimidateImmunityAbAttr)
      .ignorable(),
    new Ability(AbilityId.SUCTION_CUPS, 3)
      .attr(ForceSwitchOutImmunityAbAttr)
      .attr(DoubleBattleChanceAbAttr)
      .ignorable(),
    new Ability(AbilityId.INTIMIDATE, 3)
      .attr(MarkChanceAbAttr)
      .attr(PostSummonStatStageChangeAbAttr, [ Stat.ATK ], -1, false, true),
    new Ability(AbilityId.SHADOW_TAG, 3)
      .attr(ArenaTrapAbAttr, (_user, target) => !target.hasAbility(AbilityId.SHADOW_TAG)),
    new Ability(AbilityId.ROUGH_SKIN, 3)
      .attr(PostDefendContactDamageAbAttr, 8)
      .bypassFaint(),
    new Ability(AbilityId.WONDER_GUARD, 3)
      .attr(NonSuperEffectiveImmunityAbAttr)
      .uncopiable()
      .ignorable(),
    new Ability(AbilityId.LEVITATE, 3)
      .attr(LevitateImmunityAbAttr, PokemonType.GROUND, (pokemon: Pokemon) => !pokemon.getTag(GroundedTag) && !globalScene.arena.getTag(ArenaTagType.GRAVITY))
      .ignorable(),
    new Ability(AbilityId.EFFECT_SPORE, 3)
      .attr(EffectSporeAbAttr),
    new Ability(AbilityId.SYNCHRONIZE, 3)
      .attr(TrapDetectionAbAttr)
      .attr(SyncEncounterNatureAbAttr)
      .attr(SynchronizeStatusAbAttr),
    new Ability(AbilityId.CLEAR_BODY, 3)
      .attr(ProtectStatAbAttr)
      .ignorable(),
    new Ability(AbilityId.NATURAL_CURE, 3)
      .attr(PreSwitchOutResetStatusAbAttr),
    new Ability(AbilityId.LIGHTNING_ROD, 3)
      .attr(RedirectTypeMoveAbAttr, PokemonType.ELECTRIC)
      .attr(TypeImmunityStatStageChangeAbAttr, PokemonType.ELECTRIC, Stat.SPATK, 1)
      .ignorable(),
    new Ability(AbilityId.SERENE_GRACE, 3)
      .attr(ShinyChanceAbAttr)
      .attr(MoveEffectChanceMultiplierAbAttr, 2),
    new Ability(AbilityId.SWIFT_SWIM, 3)
      .attr(StatMultiplierAbAttr, Stat.SPD, 2)
      .condition(getWeatherCondition(WeatherType.RAIN, WeatherType.HEAVY_RAIN)),
    new Ability(AbilityId.CHLOROPHYLL, 3)
      .attr(StatMultiplierAbAttr, Stat.SPD, 2)
      .condition(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN)),
    new Ability(AbilityId.ILLUMINATE, 3)
      .attr(TrapDetectionAbAttr)
      .attr(MarkChanceAbAttr)
      .attr(ProtectStatAbAttr, Stat.ACC)
      .attr(DoubleBattleChanceAbAttr)
      .attr(IgnoreOpponentStatStagesAbAttr, [ Stat.EVA ])
      .ignorable(),
    new Ability(AbilityId.TRACE, 3)
      .attr(PostSummonCopyAbilityAbAttr)
      .uncopiable(),
    new Ability(AbilityId.HUGE_POWER, 3)
      .attr(StatMultiplierAbAttr, Stat.ATK, 2),
    new Ability(AbilityId.POISON_POINT, 3)
      .attr(PostDefendContactApplyStatusEffectAbAttr, 30, StatusEffect.POISON)
      .bypassFaint(),
    new Ability(AbilityId.INNER_FOCUS, 3)
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.FLINCHED)
      .attr(IntimidateImmunityAbAttr)
      .ignorable(),
    new Ability(AbilityId.MAGMA_ARMOR, 3)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.FREEZE)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.FROSTBITE)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.WATER, 0.5)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.ICE, 0.5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FIRE, 2)
      .ignorable(),
    new Ability(AbilityId.WATER_VEIL, 3)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.BURN)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.FIRE, 0.75)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.WATER, 1.3)
      .ignorable(),
    new Ability(AbilityId.MAGNET_PULL, 3)
      .attr(ArenaTrapAbAttr, (_user, target) => {
        return target.getTypes(true).includes(PokemonType.STEEL) || (target.getTypes(true).includes(PokemonType.STELLAR) && target.getTypes().includes(PokemonType.STEEL));
      }),
    new Ability(AbilityId.SOUNDPROOF, 3)
      .attr(MoveImmunityAbAttr, (pokemon, attacker, move) => pokemon !== attacker && move.hasFlag(MoveFlags.SOUND_BASED))
      .ignorable(),
    new Ability(AbilityId.RAIN_DISH, 3)
      .attr(PostWeatherLapseHealAbAttr, 1, WeatherType.RAIN, WeatherType.HEAVY_RAIN),
    new Ability(AbilityId.SAND_STREAM, 3)
      .attr(BlockWeatherDamageAttr, WeatherType.SANDSTORM)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.SANDSTORM)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.SANDSTORM),
    new Ability(AbilityId.PRESSURE, 3)
      .attr(IncreasePpAbAttr)
      .attr(PostSummonReduceOpponentStatsAbAttr, [ Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD ], 0.9)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonPressure", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) })),
    new Ability(AbilityId.THICK_FAT, 3)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.FIRE, 0.5)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.ICE, 0.5)
      .ignorable(),
    new Ability(AbilityId.EARLY_BIRD, 3)
      .attr(ReduceStatusEffectDurationAbAttr, StatusEffect.SLEEP),
    new Ability(AbilityId.FLAME_BODY, 3)
      .attr(PostDefendContactApplyStatusEffectAbAttr, 30, StatusEffect.BURN)
      .bypassFaint(),
    new Ability(AbilityId.RUN_AWAY, 3)
      .attr(RunSuccessAbAttr),
    new Ability(AbilityId.KEEN_EYE, 3)
      .attr(TrapDetectionAbAttr)
      .attr(ProtectStatAbAttr, Stat.ACC)
      .ignorable(),
    new Ability(AbilityId.HYPER_CUTTER, 3)
      .attr(ProtectStatAbAttr, Stat.ATK)
      .attr(MovePowerBoostAbAttr, (user, target, move) => move.hasFlag(MoveFlags.MAKES_CONTACT), 1.2)
      .ignorable(),
    new Ability(AbilityId.PICKUP, 3)
      .attr(PostBattleLootAbAttr)
      .attr(MarkChanceAbAttr)
      .unsuppressable(),
    new Ability(AbilityId.TRUANT, 3)
      .attr(PostSummonAddBattlerTagAbAttr, BattlerTagType.TRUANT, 1, false),
    new Ability(AbilityId.HUSTLE, 3)
      .attr(StatMultiplierAbAttr, Stat.ATK, 1.5)
      .attr(StatMultiplierAbAttr, Stat.SPATK, 1.5)
      .attr(StatMultiplierAbAttr, Stat.ACC, 0.8, (_user, _target, move) => move.category === MoveCategory.PHYSICAL)
      .attr(StatMultiplierAbAttr, Stat.ACC, 0.8, (_user, _target, move) => move.category === MoveCategory.SPECIAL),
    new Ability(AbilityId.CUTE_CHARM, 3)
      .attr(ShinyChanceAbAttr)
      .attr(MarkChanceAbAttr)
      .attr(PostDefendContactApplyTagChanceAbAttr, 30, BattlerTagType.INFATUATED),
    new Ability(AbilityId.PLUS, 3)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ELECTRIC, 1.3)
      .conditionalAttr(p => globalScene.currentBattle.double && [ AbilityId.PLUS, AbilityId.MINUS ].some(a => (p.getAlly()?.hasAbility(a) ?? false)), StatMultiplierAbAttr, Stat.SPATK, 1.5),
    new Ability(AbilityId.MINUS, 3)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ELECTRIC, 1.3)
      .conditionalAttr(p => globalScene.currentBattle.double && [ AbilityId.PLUS, AbilityId.MINUS ].some(a => (p.getAlly()?.hasAbility(a) ?? false)), StatMultiplierAbAttr, Stat.SPATK, 1.5),
    new Ability(AbilityId.FORECAST, 3, -2)
      .uncopiable()
      .unreplaceable()
      .attr(PostSummonFormChangeByWeatherAbAttr, AbilityId.FORECAST)
      .attr(PostWeatherChangeFormChangeAbAttr, AbilityId.FORECAST, [ WeatherType.NONE, WeatherType.SANDSTORM, WeatherType.STRONG_WINDS, WeatherType.FOG ]),
    new Ability(AbilityId.STICKY_HOLD, 3)
      .attr(BlockItemTheftAbAttr)
      .bypassFaint()
      .ignorable(),
    new Ability(AbilityId.SHED_SKIN, 3)
      .conditionalAttr(_pokemon => !randSeedInt(3), PostTurnResetStatusAbAttr),
    new Ability(AbilityId.GUTS, 3)
      .attr(BypassBurnDamageReductionAbAttr)
      .conditionalAttr(pokemon => !!pokemon.status || pokemon.hasAbility(AbilityId.COMATOSE), StatMultiplierAbAttr, Stat.ATK, 1.5),
    new Ability(AbilityId.MARVEL_SCALE, 3)
      .conditionalAttr(pokemon => !!pokemon.status || pokemon.hasAbility(AbilityId.COMATOSE), StatMultiplierAbAttr, Stat.DEF, 1.5)
      .ignorable(),
    new Ability(AbilityId.LIQUID_OOZE, 3)
      .attr(ReverseDrainAbAttr),
    new Ability(AbilityId.OVERGROW, 3)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.GRASS),
    new Ability(AbilityId.BLAZE, 3)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.FIRE),
    new Ability(AbilityId.TORRENT, 3)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.WATER),
    new Ability(AbilityId.SWARM, 3)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.BUG),
    new Ability(AbilityId.ROCK_HEAD, 3)
      .attr(BlockRecoilDamageAttr),
    new Ability(AbilityId.DROUGHT, 3)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.SUNNY)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.SUNNY),
    new Ability(AbilityId.ARENA_TRAP, 3)
      .attr(ArenaTrapAbAttr, (_user, target) => target.isGrounded())
      .attr(DoubleBattleChanceAbAttr),
    new Ability(AbilityId.VITAL_SPIRIT, 3)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.SLEEP)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.SLEEP)
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.DROWSY)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.NORMAL, 2)
      .ignorable(),
    new Ability(AbilityId.WHITE_SMOKE, 3)
      .attr(ProtectStatAbAttr)
      .ignorable(),
    new Ability(AbilityId.PURE_POWER, 3)
      .attr(MovePowerBoostAbAttr, (user, _target, move) => move.category === MoveCategory.PHYSICAL, 2),
    new Ability(AbilityId.SHELL_ARMOR, 3)
      .attr(BlockCritAbAttr)
      .attr(PostStatStageChangeStatStageChangeAbAttr, (target, statsChanged, stages) => stages < 0, [ Stat.SPDEF ], 1)
      .ignorable(),
    new Ability(AbilityId.AIR_LOCK, 3)
      .attr(SuppressWeatherEffectAbAttr, true)
      .attr(PostSummonUnnamedMessageAbAttr, i18next.t("abilityTriggers:weatherEffectDisappeared"))
      .attr(PostSummonWeatherSuppressedFormChangeAbAttr)
      .attr(PostFaintUnsuppressedWeatherFormChangeAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.TANGLED_FEET, 4)
      .conditionalAttr(pokemon => !!pokemon.getTag(BattlerTagType.CONFUSED), StatMultiplierAbAttr, Stat.EVA, 2)
      .ignorable(),
    new Ability(AbilityId.MOTOR_DRIVE, 4)
      .attr(TypeImmunityStatStageChangeAbAttr, PokemonType.ELECTRIC, [ Stat.ATK, Stat.SPATK, Stat.SPD ], 1)
      .ignorable(),
    new Ability(AbilityId.RIVALRY, 4)
      .attr(MovePowerBoostAbAttr, (user, target, _move) => user?.gender !== Gender.GENDERLESS && target?.gender !== Gender.GENDERLESS && user?.gender === target?.gender, 1.25, true)
      .attr(MovePowerBoostAbAttr, (user, target, _move) => user?.gender !== Gender.GENDERLESS && target?.gender !== Gender.GENDERLESS && user?.gender !== target?.gender, 0.75),
    new Ability(AbilityId.STEADFAST, 4)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FIGHTING, 2)
      .attr(FlinchStatStageChangeAbAttr, [ Stat.SPD ], 2),
    new Ability(AbilityId.SNOW_CLOAK, 4)
      .attr(StatMultiplierAbAttr, Stat.EVA, 1.2)
      .attr(BlockWeatherDamageAttr, WeatherType.HAIL)
      .condition(getWeatherCondition(WeatherType.HAIL, WeatherType.SNOW))
      .ignorable(),
    new Ability(AbilityId.GLUTTONY, 4)
      .attr(ReduceBerryUseThresholdAbAttr),
    new Ability(AbilityId.ANGER_POINT, 4)
      .attr(PostReceiveCritStatStageChangeAbAttr, Stat.ATK, 12),
    new Ability(AbilityId.UNBURDEN, 4)
      .attr(PostItemLostApplyBattlerTagAbAttr, BattlerTagType.UNBURDEN)
      .bypassFaint() // Allows reviver seed to activate Unburden
      .edgeCase(), // Should not restore Unburden boost if Pokemon loses then regains Unburden ability
    new Ability(AbilityId.HEATPROOF, 4)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.FIRE, 0.5)
      .attr(ReduceBurnDamageAbAttr, 0.5)
      .ignorable(),
    new Ability(AbilityId.SIMPLE, 4)
      .attr(StatStageChangeMultiplierAbAttr, 2)
      .ignorable(),
    new Ability(AbilityId.DRY_SKIN, 4)
      .attr(PostWeatherLapseDamageAbAttr, 2, WeatherType.SUNNY, WeatherType.HARSH_SUN)
      .attr(PostWeatherLapseHealAbAttr, 2, WeatherType.RAIN, WeatherType.HEAVY_RAIN)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.FIRE, 1.25)
      .attr(TypeImmunityHealAbAttr, PokemonType.WATER)
      .ignorable(),
    new Ability(AbilityId.DOWNLOAD, 4)
      .attr(DownloadAbAttr),
    new Ability(AbilityId.IRON_FIST, 4)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.PUNCHING_MOVE), 1.5),
    new Ability(AbilityId.POISON_HEAL, 4)
      .attr(PostTurnStatusHealAbAttr, StatusEffect.TOXIC, StatusEffect.POISON)
      .attr(BlockStatusDamageAbAttr, StatusEffect.TOXIC, StatusEffect.POISON),
    new Ability(AbilityId.ADAPTABILITY, 4)
      .attr(StabBoostAbAttr),
    new Ability(AbilityId.SKILL_LINK, 4)
      .attr(MaxMultiHitAbAttr),
    new Ability(AbilityId.HYDRATION, 4)
      .attr(PostTurnResetStatusAbAttr)
      .condition(getWeatherCondition(WeatherType.RAIN, WeatherType.HEAVY_RAIN)),
    new Ability(AbilityId.SOLAR_POWER, 4)
      .attr(PostWeatherLapseDamageAbAttr, 2, WeatherType.SUNNY, WeatherType.HARSH_SUN)
      .attr(StatMultiplierAbAttr, Stat.SPATK, 1.5)
      .condition(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN)),
    new Ability(AbilityId.QUICK_FEET, 4)
      .conditionalAttr(pokemon => pokemon.status ? pokemon.status.effect === StatusEffect.PARALYSIS : false, StatMultiplierAbAttr, Stat.SPD, 2)
      .conditionalAttr(pokemon => !!pokemon.status || pokemon.hasAbility(AbilityId.COMATOSE), StatMultiplierAbAttr, Stat.SPD, 1.5),
    new Ability(AbilityId.NORMALIZE, 4)
      .attr(MoveTypeChangeAbAttr, PokemonType.NORMAL, 2),
    new Ability(AbilityId.SNIPER, 4)
      .attr(MultCritAbAttr, 1.5),
    new Ability(AbilityId.MAGIC_GUARD, 4)
      .attr(BlockNonDirectDamageAbAttr),
    new Ability(AbilityId.NO_GUARD, 4)
      .attr(AlwaysHitAbAttr)
      .attr(DoubleBattleChanceAbAttr),
    new Ability(AbilityId.STALL, 4)
      .attr(ChangeMovePriorityAbAttr, (_pokemon, _move: Move) => true, -0.2),
    new Ability(AbilityId.TECHNICIAN, 4)
      .attr(MovePowerBoostAbAttr, (user, target, move) => {
        const power = new NumberHolder(move.power);
        applyMoveAttrs("VariablePowerAttr", user, target, move, power);
        return power.value <= 60;
      }, 1.5),
    new Ability(AbilityId.LEAF_GUARD, 4)
      .attr(StatusEffectImmunityAbAttr)
      .condition(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN))
      .ignorable(),
    new Ability(AbilityId.KLUTZ, 4, 1)
      .attr(HeldItemBypassAbAttr, (pokemon: Pokemon, modifier?: Modifier) => {
    return modifier?.type?.id !== ModifierType.MOLD_BREAKER_BELT;
  })
      .ignorable(),
    new Ability(AbilityId.MOLD_BREAKER, 4)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonMoldBreaker", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(MoveAbilityBypassAbAttr),
    new Ability(AbilityId.SUPER_LUCK, 4)
      .attr(ShinyChanceAbAttr)
      .attr(BonusCritAbAttr),
    new Ability(AbilityId.AFTERMATH, 4)
      .attr(PostFaintContactDamageAbAttr, 4)
      .bypassFaint(),
    new Ability(AbilityId.ANTICIPATION, 4)
      .attr(TrapDetectionAbAttr)
      .conditionalAttr(getAnticipationCondition(), PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonAnticipation", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) })),
    new Ability(AbilityId.FOREWARN, 4)
      .attr(ForewarnAbAttr),
    new Ability(AbilityId.UNAWARE, 4)
      .attr(IgnoreOpponentStatStagesAbAttr, [ Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.ACC, Stat.EVA ])
      .ignorable(),
    new Ability(AbilityId.TINTED_LENS, 4)
      .attr(TrapDetectionAbAttr)
      .attr(DamageBoostAbAttr, 2, (user, target, move) => (target?.getMoveEffectiveness(user!, move) ?? 1) <= 0.5),
    new Ability(AbilityId.FILTER, 4)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => target.getMoveEffectiveness(user, move) >= 2, 0.75)
      .ignorable(),
    new Ability(AbilityId.SLOW_START, 4)
      .attr(PostSummonAddBattlerTagAbAttr, BattlerTagType.SLOW_START, 3),
    new Ability(AbilityId.SCRAPPY, 4)
      .attr(IgnoreTypeImmunityAbAttr, PokemonType.GHOST, [ PokemonType.NORMAL, PokemonType.FIGHTING ])
      .attr(IntimidateImmunityAbAttr),
    new Ability(AbilityId.STORM_DRAIN, 4)
      .attr(RedirectTypeMoveAbAttr, PokemonType.WATER)
      .attr(TypeImmunityStatStageChangeAbAttr, PokemonType.WATER, Stat.SPATK, 1)
      .ignorable(),
    new Ability(AbilityId.ICE_BODY, 4)
      .attr(BlockWeatherDamageAttr, WeatherType.HAIL)
      .attr(PostWeatherLapseHealAbAttr, 1, WeatherType.HAIL, WeatherType.SNOW),
    new Ability(AbilityId.SOLID_ROCK, 4)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => target.getMoveEffectiveness(user, move) >= 2, 0.75)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ROCK, 2)
      .ignorable(),
    new Ability(AbilityId.SNOW_WARNING, 4)
      .attr(BlockWeatherDamageAttr, WeatherType.HAIL)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.SNOW)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.SNOW),
    new Ability(AbilityId.HONEY_GATHER, 4)
      .attr(MoneyAbAttr)
      .attr(MarkChanceAbAttr)
      .unsuppressable(),
    new Ability(AbilityId.FRISK, 4)
      .attr(TrapDetectionAbAttr)
      .attr(FriskAbAttr),
    new Ability(AbilityId.RECKLESS, 4)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.RECKLESS_MOVE), 1.3),
    new Ability(AbilityId.MULTITYPE, 4)
      .attr(NoFusionAbilityAbAttr)
      .attr(PokemonTypeChangeAbAttr)
      .attr(StabBoostAbAttr)
      .uncopiable()
      .unsuppressable()
      .unreplaceable(),
    new Ability(AbilityId.FLOWER_GIFT, 4, -2)
      .conditionalAttr(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN), StatMultiplierAbAttr, [ Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD ], 1.5)
      .conditionalAttr(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN), AllyStatMultiplierAbAttr, [ Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD ], 1.5)
      .attr(PostSummonFormChangeByWeatherAbAttr, AbilityId.FLOWER_GIFT)
      .attr(PostWeatherChangeFormChangeAbAttr, AbilityId.FLOWER_GIFT, [ WeatherType.NONE, WeatherType.SANDSTORM, WeatherType.STRONG_WINDS, WeatherType.FOG, WeatherType.HAIL, WeatherType.HEAVY_RAIN, WeatherType.SNOW, WeatherType.RAIN ])
      .uncopiable()
      .unreplaceable()
      .ignorable(),
    new Ability(AbilityId.BAD_DREAMS, 4)
      .attr(PostTurnHurtIfSleepingAbAttr),
    new Ability(AbilityId.PICKPOCKET, 5)
      .attr(PostDefendStealHeldItemAbAttr, (target, user, move) => move.doesFlagEffectApply({flag: MoveFlags.MAKES_CONTACT, user, target}))
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DARK, 2)
      .condition(getSheerForceHitDisableAbCondition()),
    new Ability(AbilityId.SHEER_FORCE, 5)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.chance >= 1, 1.3)
      .attr(MoveEffectChanceMultiplierAbAttr, 0), // This attribute does not seem to function - Should disable life orb, eject button, red card, kee/maranga berry if they get implemented
    new Ability(AbilityId.CONTRARY, 5)
      .attr(StatStageChangeMultiplierAbAttr, -1)
      .ignorable(),
    new Ability(AbilityId.UNNERVE, 5, 1)
      .attr(PreventBerryUseAbAttr),
    new Ability(AbilityId.DEFIANT, 5)
      .attr(PostStatStageChangeStatStageChangeAbAttr, (_target, _statsChanged, stages) => stages < 0, [ Stat.ATK ], 2),
    new Ability(AbilityId.DEFEATIST, 5)
      .attr(StatMultiplierAbAttr, Stat.ATK, 0.5)
      .attr(StatMultiplierAbAttr, Stat.SPATK, 0.5)
      .attr(DefeatistHealBonusAbAttr)
      .condition((pokemon) => pokemon.getHpRatio() <= 0.5),
    new Ability(AbilityId.CURSED_BODY, 5)
      .attr(PostDefendMoveDisableAbAttr, 30)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GHOST, 2)
      .bypassFaint(),
    new Ability(AbilityId.HEALER, 5)
      .attr(PassiveRegenAbAttr, 1)
      .conditionalAttr(pokemon => pokemon.getAlly() != null && randSeedInt(10) < 3, PostTurnResetStatusAbAttr, true),
    new Ability(AbilityId.FRIEND_GUARD, 5)
      .attr(AlliedFieldDamageReductionAbAttr, 0.75)
      .ignorable(),
    new Ability(AbilityId.WEAK_ARMOR, 5)
      .attr(PostDefendStatStageChangeAbAttr, (_target, _user, move) => move.category === MoveCategory.PHYSICAL, Stat.DEF, -1)
      .attr(PostDefendStatStageChangeAbAttr, (_target, _user, move) => move.category === MoveCategory.PHYSICAL, Stat.SPD, 2),
    new Ability(AbilityId.HEAVY_METAL, 5)
      .attr(WeightMultiplierAbAttr, 2)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.STEEL, 2)
      .ignorable(),
    new Ability(AbilityId.LIGHT_METAL, 5)
      .attr(WeightMultiplierAbAttr, 0.5)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.STEEL, 1)
      .ignorable(),
    new Ability(AbilityId.MULTISCALE, 5)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, _user, _move) => target.isFullHp(), 0.5)
      .ignorable(),
    new Ability(AbilityId.TOXIC_BOOST, 5)
      .attr(MovePowerBoostAbAttr, (user, _target, move) => move.category === MoveCategory.PHYSICAL && (user?.status?.effect === StatusEffect.POISON || user?.status?.effect === StatusEffect.TOXIC), 2),
    new Ability(AbilityId.FLARE_BOOST, 5)
      .attr(MovePowerBoostAbAttr, (user, _target, move) => move.category === MoveCategory.SPECIAL && user?.status?.effect === StatusEffect.BURN, 2),
    new Ability(AbilityId.HARVEST, 5)
      .attr(
        PostTurnRestoreBerryAbAttr,
        /** Rate is doubled when under sun {@link https://dex.pokemonshowdown.com/abilities/harvest} */
        (pokemon) => 0.5 * (getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN)(pokemon) ? 2 : 1)
      )
      .edgeCase(), // Cannot recover berries used up by fling or natural gift (unimplemented)
    new Ability(AbilityId.TELEPATHY, 5)
      .attr(TrapDetectionAbAttr)
      .attr(MoveImmunityAbAttr, (pokemon, attacker, move) => pokemon.getAlly() === attacker && move.is("AttackMove"))
      .attr(MoveTypePowerBoostAbAttr, PokemonType.PSYCHIC, 1.3)
      .ignorable(),
    new Ability(AbilityId.MOODY, 5)
      .attr(MoodyAbAttr),
    new Ability(AbilityId.OVERCOAT, 5)
      .attr(BlockWeatherDamageAttr)
      .attr(MoveImmunityAbAttr, (pokemon, attacker, move) => pokemon !== attacker && move.hasFlag(MoveFlags.POWDER_MOVE))
      .ignorable(),
    new Ability(AbilityId.POISON_TOUCH, 5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.POISON, 1.3)
      .attr(PostAttackContactApplyStatusEffectAbAttr, 30, StatusEffect.POISON),
    new Ability(AbilityId.REGENERATOR, 5)
      .attr(PreSwitchOutHealAbAttr),
    new Ability(AbilityId.BIG_PECKS, 5)
      .attr(ProtectStatAbAttr, Stat.DEF)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => move.hasFlag(MoveFlags.MAKES_CONTACT), 0.75)
      .ignorable(),
    new Ability(AbilityId.SAND_RUSH, 5)
      .attr(StatMultiplierAbAttr, Stat.SPD, 2)
      .attr(BlockWeatherDamageAttr, WeatherType.SANDSTORM)
      .condition(getWeatherCondition(WeatherType.SANDSTORM)),
    new Ability(AbilityId.WONDER_SKIN, 5)
      .attr(WonderSkinAbAttr)
      .attr(MarkChanceAbAttr)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.PSYCHIC, 2)
      .ignorable(),
    new Ability(AbilityId.ANALYTIC, 5)
      .attr(MovePowerBoostAbAttr, (user) =>
        // Boost power if all other Pokemon have already moved (no other moves are slated to execute)
        !globalScene.phaseManager.hasPhaseOfType("MovePhase", phase => phase.pokemon.id !== user.id),
        1.3),
    new Ability(AbilityId.ILLUSION, 5)
      // The Pokemon generate an illusion if it's available
      .attr(IllusionPreSummonAbAttr, false)
      .attr(IllusionBreakAbAttr)
      // The Pokemon loses its illusion when damaged by a move
      .attr(PostDefendIllusionBreakAbAttr, true)
      // Disable Illusion in fusions
      .attr(NoFusionAbilityAbAttr)
      // Illusion is available again after a battle
      .conditionalAttr((pokemon) => pokemon.isAllowedInBattle(), IllusionPostBattleAbAttr, false)
      .uncopiable()
      .bypassFaint(),
    new Ability(AbilityId.IMPOSTER, 5)
      .attr(PostSummonTransformAbAttr)
      .uncopiable()
      .edgeCase(), // Should copy rage fist hit count, etc (see Transform edge case for full list)
    new Ability(AbilityId.INFILTRATOR, 5)
      .attr(TrapDetectionAbAttr)
      .attr(InfiltratorAbAttr),
    new Ability(AbilityId.MUMMY, 5)
      .attr(PostDefendAbilityGiveAbAttr, AbilityId.MUMMY)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GHOST, 1.3)
      .bypassFaint(),
    new Ability(AbilityId.MOXIE, 5)
      .attr(PostVictoryStatStageChangeAbAttr, Stat.ATK, 1),
    new Ability(AbilityId.JUSTIFIED, 5)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.FIGHTING, 1)
      .attr(PostDefendStatStageChangeAbAttr, (_target, user, move) => user.getMoveType(move) === PokemonType.DARK && move.category !== MoveCategory.STATUS, [ Stat.ATK, Stat.SPATK, Stat.SPD ], 1),
    new Ability(AbilityId.RATTLED, 5)
      .attr(PostDefendStatStageChangeAbAttr, (_target, user, move) => {
        const moveType = user.getMoveType(move);
        return move.category !== MoveCategory.STATUS
          && (moveType === PokemonType.DARK || moveType === PokemonType.BUG || moveType === PokemonType.GHOST);
      }, Stat.SPD, 2)
      .attr(PostIntimidateStatStageChangeAbAttr, [ Stat.SPD ], 1),
    new Ability(AbilityId.MAGIC_BOUNCE, 5)
      .attr(ReflectStatusMoveAbAttr)
      .ignorable()
      // Interactions with stomping tantrum, instruct, encore, and probably other moves that
      // rely on move history
      .edgeCase(),
    new Ability(AbilityId.SAP_SIPPER, 5)
      .attr(TypeImmunityStatStageChangeAbAttr, PokemonType.GRASS, Stat.ATK, 1)
      .ignorable(),
    new Ability(AbilityId.PRANKSTER, 5)
      .attr(ChangeMovePriorityAbAttr, (_pokemon, move: Move) => move.category === MoveCategory.STATUS, 1),
    new Ability(AbilityId.SAND_FORCE, 5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ROCK, 1.3)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GROUND, 1.3)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.STEEL, 1.3)
      .attr(BlockWeatherDamageAttr, WeatherType.SANDSTORM)
      .condition(getWeatherCondition(WeatherType.SANDSTORM)),
    new Ability(AbilityId.IRON_BARBS, 5)
      .attr(PostDefendContactDamageAbAttr, 8)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.STEEL, 1.2)
      .bypassFaint(),
    new Ability(AbilityId.ZEN_MODE, 5)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.ZEN_MODE), PostBattleInitFormChangeAbAttr, () => 0)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.ZEN_MODE), PostSummonFormChangeAbAttr, p => p.getHpRatio() <= 0.5 ? 1 : 0)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.ZEN_MODE), PostTurnFormChangeAbAttr, p => p.getHpRatio() <= 0.5 ? 1 : 0)
      .attr(MovePowerBoostAbAttr, (_u, _t, m) => m.category !== MoveCategory.STATUS, 2)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .bypassFaint(),
    new Ability(AbilityId.VICTORY_STAR, 5)
      .attr(StatMultiplierAbAttr, [ Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD, Stat.EVA, Stat.ACC ], 1.2)
      .attr(AllyStatMultiplierAbAttr, [ Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD, Stat.EVA, Stat.ACC ], 1.2, false),
    new Ability(AbilityId.TURBOBLAZE, 5)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonTurboblaze", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(MoveAbilityBypassAbAttr)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FIRE, 1.5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DRAGON, 1.5),
    new Ability(AbilityId.TERAVOLT, 5)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonTeravolt", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DRAGON, 1.5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ELECTRIC, 1.5)
      .attr(MoveAbilityBypassAbAttr),
    new Ability(AbilityId.AROMA_VEIL, 6)
      .attr(UserFieldBattlerTagImmunityAbAttr, [ BattlerTagType.INFATUATED, BattlerTagType.TAUNT, BattlerTagType.DISABLED, BattlerTagType.TORMENT, BattlerTagType.HEAL_BLOCK ])
      .attr(ShinyChanceAbAttr)
      .ignorable(),
    new Ability(AbilityId.FLOWER_VEIL, 6)
      .attr(ShinyChanceAbAttr)
      .attr(ConditionalUserFieldStatusEffectImmunityAbAttr, (target: Pokemon, source: Pokemon | null) => {
        return source ? target.getTypes().includes(PokemonType.GRASS) && target.id !== source.id : false;
      })
      .attr(ConditionalUserFieldBattlerTagImmunityAbAttr,
        (target: Pokemon) => {
          return target.getTypes().includes(PokemonType.GRASS);
        },
        [ BattlerTagType.DROWSY ],
      )
      .attr(ConditionalUserFieldProtectStatAbAttr, (target: Pokemon) => {
        return target.getTypes().includes(PokemonType.GRASS);
      })
      .ignorable(),
    new Ability(AbilityId.CHEEK_POUCH, 6)
      .attr(HealFromBerryUseAbAttr, 1 / 3),
    new Ability(AbilityId.PROTEAN, 6)
      .attr(PokemonTypeChangeAbAttr)
      // .condition((p) => !p.summonData.abilitiesApplied.includes(AbilityId.PROTEAN)) //Gen 9 Implementation
      // TODO: needs testing on interaction with weather blockage
      .edgeCase(),
    new Ability(AbilityId.FUR_COAT, 6)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (_target, _user, move) => move.category === MoveCategory.PHYSICAL, 0.5)
      .ignorable(),
    new Ability(AbilityId.MAGICIAN, 6)
      .attr(PostAttackStealHeldItemAbAttr),
    new Ability(AbilityId.BULLETPROOF, 6)
      .attr(MoveImmunityAbAttr, (pokemon, attacker, move) => pokemon !== attacker && move.hasFlag(MoveFlags.BALLBOMB_MOVE))
      .ignorable(),
    new Ability(AbilityId.COMPETITIVE, 6)
      .attr(PostStatStageChangeStatStageChangeAbAttr, (_target, _statsChanged, stages) => stages < 0, [ Stat.SPATK ], 2),
    new Ability(AbilityId.STRONG_JAW, 6)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.BITING_MOVE), 1.5),
    new Ability(AbilityId.REFRIGERATE, 6)
      .attr(MoveTypeChangeAbAttr, PokemonType.ICE, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
    new Ability(AbilityId.SWEET_VEIL, 6)
      .attr(UserFieldStatusEffectImmunityAbAttr, StatusEffect.SLEEP)
      .attr(PostSummonUserFieldRemoveStatusEffectAbAttr, StatusEffect.SLEEP)
      .attr(UserFieldBattlerTagImmunityAbAttr, BattlerTagType.DROWSY)
      .attr(ShinyChanceAbAttr)
      .ignorable()
      .partial(), // Mold Breaker ally should not be affected by Sweet Veil
    new Ability(AbilityId.STANCE_CHANGE, 6)
      .attr(MovePowerBoostAbAttr, (u, _t, m) => formEffectState(u).stanceOffensive && m.category !== MoveCategory.STATUS, 1.25)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (p, _u, m) => !formEffectState(p).stanceOffensive && m.category !== MoveCategory.STATUS, 0.75)
      .uncopiable()
      .unreplaceable()
      .unsuppressable(),
    new Ability(AbilityId.GALE_WINGS, 6)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FLYING, 1.2)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.FLYING, 1),
    new Ability(AbilityId.MEGA_LAUNCHER, 6)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.PULSE_MOVE), 1.5),
    new Ability(AbilityId.GRASS_PELT, 6)
      .conditionalAttr(getTerrainCondition(TerrainType.GRASSY), StatMultiplierAbAttr, Stat.DEF, 1.5)
      .ignorable(),
    new Ability(AbilityId.SYMBIOSIS, 6)
      .attr(AllyHeldItemShareAbAttr)
      .ignorable(),
    new Ability(AbilityId.TOUGH_CLAWS, 6)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.MAKES_CONTACT), 1.3),
    new Ability(AbilityId.PIXILATE, 6)
      .attr(MoveTypeChangeAbAttr, PokemonType.FAIRY, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
    new Ability(AbilityId.GOOEY, 6)
      .attr(PostDefendStatStageChangeAbAttr, (_target, _user, move) => move.hasFlag(MoveFlags.MAKES_CONTACT), Stat.SPD, -1, false),
    new Ability(AbilityId.AERILATE, 6)
      .attr(MoveTypeChangeAbAttr, PokemonType.FLYING, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
    new Ability(AbilityId.PARENTAL_BOND, 6)
      .attr(AddSecondStrikeAbAttr, 0.5),
    new Ability(AbilityId.DARK_AURA, 6)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonDarkAura", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(FieldMoveTypePowerBoostAbAttr, PokemonType.DARK, 4 / 3),
    new Ability(AbilityId.FAIRY_AURA, 6)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonFairyAura", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(FieldMoveTypePowerBoostAbAttr, PokemonType.FAIRY, 4 / 3),
    new Ability(AbilityId.AURA_BREAK, 6)
      .ignorable()
      .conditionalAttr(_pokemon => globalScene.getField(true).some(p => p.hasAbility(AbilityId.DARK_AURA)), FieldMoveTypePowerBoostAbAttr, PokemonType.DARK, 9 / 16)
      .conditionalAttr(_pokemon => globalScene.getField(true).some(p => p.hasAbility(AbilityId.FAIRY_AURA)), FieldMoveTypePowerBoostAbAttr, PokemonType.FAIRY, 9 / 16)
      .conditionalAttr(_pokemon => globalScene.getField(true).some(p => p.hasAbility(AbilityId.ANGE_AURA)), FieldAllMovePowerBoostAbAttr, 9 / 16)
      .conditionalAttr(_pokemon => globalScene.getField(true).some(p => p.hasAbility(AbilityId.DARK_AURA) || p.hasAbility(AbilityId.FAIRY_AURA) || p.hasAbility(AbilityId.ANGE_AURA)),
        PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonAuraBreak", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) })),
    new Ability(AbilityId.PRIMORDIAL_SEA, 6)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.HEAVY_RAIN)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.HEAVY_RAIN)
      .attr(PreLeaveFieldClearWeatherAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.DESOLATE_LAND, 6)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.HARSH_SUN)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.HARSH_SUN)
      .attr(PreLeaveFieldClearWeatherAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.DELTA_STREAM, 6)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.STRONG_WINDS)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.STRONG_WINDS)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FLYING, 1.3)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DRAGON, 1.3)
      .attr(PreLeaveFieldClearWeatherAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.STAMINA, 7)
      .attr(PostDefendStatStageChangeAbAttr, (_target, _user, move) => move.category !== MoveCategory.STATUS, Stat.DEF, 1),
    new Ability(AbilityId.WIMP_OUT, 7)
      .attr(PostDamageForceSwitchAbAttr)
      .edgeCase(), // Should not trigger when hurting itself in confusion, causes Fake Out to fail turn 1 and succeed turn 2 if pokemon is switched out before battle start via playing in Switch Mode
    new Ability(AbilityId.EMERGENCY_EXIT, 7)
      .attr(PostDamageForceSwitchAbAttr)
      .edgeCase(), // Should not trigger when hurting itself in confusion, causes Fake Out to fail turn 1 and succeed turn 2 if pokemon is switched out before battle start via playing in Switch Mode
    new Ability(AbilityId.WATER_COMPACTION, 7)
      .attr(PostDefendStatStageChangeAbAttr, (_target, user, move) => user.getMoveType(move) === PokemonType.WATER && move.category !== MoveCategory.STATUS, Stat.DEF, 2),
    new Ability(AbilityId.MERCILESS, 7)
      .attr(MarkChanceAbAttr)
      .attr(ConditionalCritAbAttr, (_user, target, _move) => target?.status?.effect === StatusEffect.TOXIC || target?.status?.effect === StatusEffect.POISON),
    new Ability(AbilityId.SHIELDS_DOWN, 7, -1)
      // Change into Meteor Form on switch-in or turn end if HP >= 50%,
      // or Core Form if HP <= 50%.
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SHIELDS_DOWN), PostBattleInitFormChangeAbAttr, p => p.formIndex % 7)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SHIELDS_DOWN), PostSummonFormChangeAbAttr, p => p.formIndex % 7 + (p.getHpRatio() <= 0.5 ? 7 : 0))
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SHIELDS_DOWN), PostTurnFormChangeAbAttr, p => p.formIndex % 7 + (p.getHpRatio() <= 0.5 ? 7 : 0))
      // All variants of Meteor Form are immune to status effects & Yawn
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SHIELDS_DOWN) ? p.formIndex < 7 : p.getHpRatio() > 0.5, StatusEffectImmunityAbAttr)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SHIELDS_DOWN) ? p.formIndex < 7 : p.getHpRatio() > 0.5, BattlerTagImmunityAbAttr, BattlerTagType.DROWSY)
      .attr(NoTransformAbilityAbAttr)
      .conditionalAttr(p => p.getHpRatio() <= 0.5, StatMultiplierAbAttr, [Stat.ATK, Stat.SPATK], 1.5)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .bypassFaint(),
    new Ability(AbilityId.STAKEOUT, 7)
      .attr(MovePowerBoostAbAttr, (_user, target, _move) => !!target?.turnData.switchedInThisTurn, 2),
    new Ability(AbilityId.WATER_BUBBLE, 7)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.FIRE, 0.5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.WATER, 2)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.BURN)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.BURN)
      .ignorable(),
    new Ability(AbilityId.STEELWORKER, 7)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.STEEL)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.STEEL)
      .ignorable(),
    new Ability(AbilityId.BERSERK, 7)
      .attr(PostDefendHpGatedStatStageChangeAbAttr, (_target, _user, move) => move.category !== MoveCategory.STATUS, 0.5, [ Stat.SPATK ], 3)
      .condition(getSheerForceHitDisableAbCondition()),
    new Ability(AbilityId.SLUSH_RUSH, 7)
      .attr(StatMultiplierAbAttr, Stat.SPD, 2)
      .condition(getWeatherCondition(WeatherType.HAIL, WeatherType.SNOW)),
    new Ability(AbilityId.LONG_REACH, 7)
      .attr(IgnoreContactAbAttr),
    new Ability(AbilityId.LIQUID_VOICE, 7)
      .attr(MoveTypeChangeAbAttr, PokemonType.WATER, 1, (_user, _target, move) => move.hasFlag(MoveFlags.SOUND_BASED)),
    new Ability(AbilityId.TRIAGE, 7)
      .attr(ChangeMovePriorityAbAttr, (_pokemon, move) => move.hasFlag(MoveFlags.TRIAGE_MOVE), 3),
    new Ability(AbilityId.GALVANIZE, 7)
      .attr(MoveTypeChangeAbAttr, PokemonType.ELECTRIC, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
    new Ability(AbilityId.SURGE_SURFER, 7)
      .conditionalAttr(getTerrainCondition(TerrainType.ELECTRIC), StatMultiplierAbAttr, Stat.SPD, 2),
    new Ability(AbilityId.SCHOOLING, 7, -1)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SCHOOLING), PostBattleInitFormChangeAbAttr, () => 0)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SCHOOLING), PostSummonFormChangeAbAttr, p => p.level < 20 || p.getHpRatio() <= 0.25 ? 0 : 1)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.SCHOOLING), PostTurnFormChangeAbAttr, p => p.level < 20 || p.getHpRatio() <= 0.25 ? 0 : 1)
      .attr(AddSecondStrikeAbAttr, [0.5, 0.25])
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .bypassFaint(),
    new Ability(AbilityId.DISGUISE, 7)
      .attr(NoTransformAbilityAbAttr)
            // Add BattlerTagType.DISGUISE if the pokemon is in its disguised form
      .conditionalAttr(pokemon => nativeFormHolder(pokemon, AbilityId.DISGUISE) ? pokemon.formIndex === 0 : !formEffectState(pokemon).disguiseSpent, PostSummonAddBattlerTagAbAttr, BattlerTagType.DISGUISE, 0, false)
      .attr(FormBlockDamageAbAttr,
        (target, user, move) => !!target.getTag(BattlerTagType.DISGUISE)
          && !canStalwartBypass(user, target, move)
          && target.getMoveEffectiveness(user, move) > 0, 0, BattlerTagType.DISGUISE,
        (pokemon, abilityName) => i18next.t("abilityTriggers:disguiseAvoidedDamage", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon), abilityName }),
        (pokemon) => toDmgValue(pokemon.getMaxHp() / 8))
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.DISGUISE), PostBattleInitFormChangeAbAttr, () => 0)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.DISGUISE), PostFaintFormChangeAbAttr, () => 0)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .bypassFaint()
      .ignorable(),
    new Ability(AbilityId.BATTLE_BOND, 7)
  .conditionalAttr(
    p => p.species.speciesId === SpeciesId.BATTLE_BOND_GRENINJA && !p.isFusion(),
    PostVictoryFormChangeAbAttr,
    () => 1,
  )
  .conditionalAttr(
    p => p.species.speciesId === SpeciesId.BATTLE_BOND_GRENINJA && !p.isFusion(),
    PostBattleInitFormChangeAbAttr,
    () => 0,
  )
  .conditionalAttr(
    p => p.species.speciesId === SpeciesId.BATTLE_BOND_GRENINJA && !p.isFusion(),
    PostFaintFormChangeAbAttr,
    () => 0,
  )
  .attr(
  PostVictoryStatStageChangeAbAttr,
  groupStatChange([Stat.ATK, Stat.SPATK, Stat.SPD], 1),
)
  .uncopiable()
  .unreplaceable()
  .unsuppressable()
  .bypassFaint(),
    new Ability(AbilityId.POWER_CONSTRUCT, 7)
      // Change to 10% complete or 50% complete on switchout/turn end if at <50% HP;
      // revert to 10% PC or 50% PC before a new battle starts
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.POWER_CONSTRUCT) && (p.formIndex === 4 || p.formIndex === 5), PostBattleInitFormChangeAbAttr, p => p.formIndex - 2)
      .attr(PowerConstructSummonAbAttr)
      .attr(PowerConstructTurnAbAttr)
      .attr(AddSecondStrikeAbAttr, [0.75, 0.5, 0.25])
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.POWER_CONSTRUCT) && (p.formIndex === 4 || p.formIndex === 5), PostFaintFormChangeAbAttr, p => p.formIndex - 2)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .bypassFaint(),
    new Ability(AbilityId.CORROSION, 7)
      .attr(IgnoreTypeStatusEffectImmunityAbAttr, [ StatusEffect.POISON, StatusEffect.TOXIC ], [ PokemonType.STEEL, PokemonType.POISON ]),
    new Ability(AbilityId.COMATOSE, 7)
      .attr(StatusEffectImmunityAbAttr, ...getNonVolatileStatusEffects())
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.DROWSY)
      .uncopiable()
      .unreplaceable()
      .unsuppressable(),
    new Ability(AbilityId.QUEENLY_MAJESTY, 7)
      .attr(ShinyChanceAbAttr)
      .attr(FieldPriorityMoveImmunityAbAttr)
      .attr(PostAttackApplyBattlerTagAbAttr, false, (user, target, move) => !move.hasAttr(FlinchAttr) && !move.hitsSubstitute(user, target) ? 10 : 0, BattlerTagType.FLINCHED)
      .ignorable(),
    new Ability(AbilityId.INNARDS_OUT, 7)
      .attr(PostFaintHPDamageAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.DANCER, 7)
      .attr(PostDancingMoveAbAttr)
      /* Incorrect interations with:
      * Petal Dance (should not lock in or count down timer; currently does both)
      * Flinches (due to tag being removed earlier)
      * Failed/protected moves (should not trigger if original move is protected against)
      */
      .edgeCase(),
    new Ability(AbilityId.BATTERY, 7)
      .attr(AllyMoveCategoryPowerBoostAbAttr, [ MoveCategory.SPECIAL ], 1.3),
    new Ability(AbilityId.FLUFFY, 7)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => move.doesFlagEffectApply({flag: MoveFlags.MAKES_CONTACT, user, target}), 0.5)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (_target, user, move) => user.getMoveType(move) === PokemonType.FIRE, 2)
      .ignorable(),
    new Ability(AbilityId.DAZZLING, 7)
      .attr(FieldPriorityMoveImmunityAbAttr)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.PSYCHIC, 1)
      .ignorable(),
    new Ability(AbilityId.SOUL_HEART, 7)
      .attr(PostKnockOutStatStageChangeAbAttr, Stat.SPATK, 1),
    new Ability(AbilityId.TANGLING_HAIR, 7)
      .attr(PostDefendStatStageChangeAbAttr, (target, user, move) => move.doesFlagEffectApply({flag: MoveFlags.MAKES_CONTACT, user, target}), Stat.SPD, -1, false),
    new Ability(AbilityId.RECEIVER, 7)
      .attr(CopyFaintedAllyAbilityAbAttr)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FIGHTING, 1.3)
      .uncopiable(),
    new Ability(AbilityId.POWER_OF_ALCHEMY, 7)
      .attr(CopyFaintedAllyAbilityAbAttr)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.POISON, 1.3)
      .uncopiable(),
    new Ability(AbilityId.BEAST_BOOST, 7)
      .attr(PostVictoryStatStageChangeAbAttr, p => {
        let highestStat: EffectiveStat;
        let highestValue = 0;
        for (const s of EFFECTIVE_STATS) {
          const value = p.getStat(s, false);
          if (value > highestValue) {
            highestStat = s;
            highestValue = value;
          }
        }
        return highestStat!;
      }, 1),
    new Ability(AbilityId.RKS_SYSTEM, 7)
      .attr(NoFusionAbilityAbAttr)
      .attr(PokemonTypeChangeAbAttr)
      .attr(StabBoostAbAttr)
      .uncopiable()
      .unreplaceable()
      .unsuppressable(),
    new Ability(AbilityId.ELECTRIC_SURGE, 7)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.ELECTRIC)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.ELECTRIC),
    new Ability(AbilityId.PSYCHIC_SURGE, 7)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.PSYCHIC)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.PSYCHIC),
    new Ability(AbilityId.MISTY_SURGE, 7)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.MISTY)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.MISTY),
    new Ability(AbilityId.GRASSY_SURGE, 7)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.GRASSY)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.GRASSY),
    new Ability(AbilityId.FULL_METAL_BODY, 7)
      .attr(ProtectStatAbAttr),
    new Ability(AbilityId.SHADOW_SHIELD, 7)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, _user, _move) => target.isFullHp(), 0.5),
    new Ability(AbilityId.PRISM_ARMOR, 7)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => target.getMoveEffectiveness(user, move) >= 2, 0.75),
    new Ability(AbilityId.NEUROFORCE, 7)
      .attr(MovePowerBoostAbAttr, (user, target, move) => (target?.getMoveEffectiveness(user!, move) ?? 1) >= 2, 1.5),
    new Ability(AbilityId.INTREPID_SWORD, 8)
      .attr(PostSummonStatStageChangeAbAttr, [ Stat.ATK ], 1, true),
    new Ability(AbilityId.DAUNTLESS_SHIELD, 8)
      .attr(PostSummonStatStageChangeAbAttr, [ Stat.DEF ], 1, true),
    new Ability(AbilityId.LIBERO, 8)
      .attr(PokemonTypeChangeAbAttr)
    //.condition((p) => !p.summonData.abilitiesApplied.includes(AbilityId.LIBERO)), //Gen 9 Implementation
      // TODO: needs testing on interaction with weather blockage
      .edgeCase(),
    new Ability(AbilityId.BALL_FETCH, 8)
      .attr(FetchBallAbAttr)
      .condition(getOncePerBattleCondition(AbilityId.BALL_FETCH)),
    new Ability(AbilityId.COTTON_DOWN, 8)
      .attr(PostDefendStatStageChangeAbAttr, (_target, _user, move) => move.category !== MoveCategory.STATUS, Stat.SPD, -1, false, true)
      .bypassFaint(),
    new Ability(AbilityId.PROPELLER_TAIL, 8)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.WATER, 1.2)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.WATER, 1),
    new Ability(AbilityId.MIRROR_ARMOR, 8)
      .attr(ReflectStatStageChangeAbAttr)
      .ignorable(),
    /**
     * Right now, the logic is attached to Surf and Dive moves. Ideally, the post-defend/hit should be an
     * ability attribute but the current implementation of move effects for BattlerTag does not support this- in the case
     * where Cramorant is fainted.
     * @see {@linkcode GulpMissileTagAttr} and {@linkcode GulpMissileTag} for Gulp Missile implementation
     */
    new Ability(AbilityId.GULP_MISSILE, 8)
      .attr(NoTransformAbilityAbAttr)
      .unsuppressable()
      .uncopiable()
      .unreplaceable()
      .bypassFaint(),
    new Ability(AbilityId.STALWART, 8)
      .attr(BlockRedirectAbAttr), // Substitute and Disguise bypass: canStalwartBypass.
    new Ability(AbilityId.STEAM_ENGINE, 8)
      .attr(PostDefendStatStageChangeAbAttr, (_target, user, move) => {
        const moveType = user.getMoveType(move);
        return move.category !== MoveCategory.STATUS
          && (moveType === PokemonType.FIRE || moveType === PokemonType.WATER);
      }, [ Stat.ATK, Stat.SPATK, Stat.SPD ], 3),
    new Ability(AbilityId.PUNK_ROCK, 8)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.SOUND_BASED), 1.3)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (_target, _user, move) => move.hasFlag(MoveFlags.SOUND_BASED), 0.5)
      .ignorable(),
    new Ability(AbilityId.SAND_SPIT, 8)
      .attr(PostDefendWeatherChangeAbAttr, WeatherType.SANDSTORM, (_target, _user, move) => move.category !== MoveCategory.STATUS)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GROUND, 2)
      .bypassFaint(),
    new Ability(AbilityId.ICE_SCALES, 8)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (_target, _user, move) => move.category === MoveCategory.SPECIAL, 0.5)
      .ignorable(),
    new Ability(AbilityId.RIPEN, 8)
      .attr(DoubleBerryEffectAbAttr),
    new Ability(AbilityId.ICE_FACE, 8, -2)
      .attr(NoTransformAbilityAbAttr)
            // Add BattlerTagType.ICE_FACE if the pokemon is in ice face form
      .conditionalAttr(pokemon => nativeFormHolder(pokemon, AbilityId.ICE_FACE) ? pokemon.formIndex === 0 : !formEffectState(pokemon).iceSpent, PostSummonAddBattlerTagAbAttr, BattlerTagType.ICE_FACE, 0, false)
      // When summoned with active HAIL or SNOW, add BattlerTagType.ICE_FACE
      .conditionalAttr(getWeatherCondition(WeatherType.HAIL, WeatherType.SNOW), PostSummonAddBattlerTagAbAttr, BattlerTagType.ICE_FACE, 0)
      // When weather changes to HAIL or SNOW while pokemon is fielded, add BattlerTagType.ICE_FACE
      .attr(PostWeatherChangeAddBattlerTagAttr, BattlerTagType.ICE_FACE, 0, WeatherType.HAIL, WeatherType.SNOW)
      .attr(FormBlockDamageAbAttr,
        (target, _user, move) => move.category === MoveCategory.PHYSICAL && !!target.getTag(BattlerTagType.ICE_FACE), 0, BattlerTagType.ICE_FACE,
        (pokemon, abilityName) => i18next.t("abilityTriggers:iceFaceAvoidedDamage", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon), abilityName }))
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.ICE_FACE), PostBattleInitFormChangeAbAttr, () => 0)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .bypassFaint()
      .ignorable(),
    new Ability(AbilityId.POWER_SPOT, 8)
      .attr(AllyMoveCategoryPowerBoostAbAttr, [ MoveCategory.SPECIAL, MoveCategory.PHYSICAL ], 1.3),
    new Ability(AbilityId.MIMICRY, 8, -1)
      .attr(TerrainEventTypeChangeAbAttr),
    new Ability(AbilityId.SCREEN_CLEANER, 8)
      .attr(PostSummonRemoveArenaTagAbAttr, [ ArenaTagType.AURORA_VEIL, ArenaTagType.LIGHT_SCREEN, ArenaTagType.REFLECT ]),
    new Ability(AbilityId.STEELY_SPIRIT, 8)
      .attr(UserFieldMoveTypePowerBoostAbAttr, PokemonType.STEEL),
    new Ability(AbilityId.PERISH_BODY, 8)
      .attr(PostDefendPerishSongAbAttr, 4)
      .bypassFaint(),
    new Ability(AbilityId.WANDERING_SPIRIT, 8)
      .attr(PostDefendAbilitySwapAbAttr)
      .attr(MarkChanceAbAttr)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GHOST, 1.3)
      .bypassFaint()
      .edgeCase(), // interacts incorrectly with rock head. It's meant to switch abilities before recoil would apply so that a pokemon with rock head would lose rock head first and still take the recoil
    new Ability(AbilityId.GORILLA_TACTICS, 8)
      .attr(MarkChanceAbAttr)
      .attr(PostSummonAddBattlerTagAbAttr, BattlerTagType.GORILLA_TACTICS, 0)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => {
    return move.category !== MoveCategory.STATUS;
  }, 1.5),
    new Ability(AbilityId.NEUTRALIZING_GAS, 8, 2)
      .attr(PostSummonAddArenaTagAbAttr, true, ArenaTagType.NEUTRALIZING_GAS, 0)
      .attr(PreLeaveFieldRemoveSuppressAbilitiesSourceAbAttr)
      .uncopiable()
      .attr(NoTransformAbilityAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.PASTEL_VEIL, 8)
      .attr(PostSummonUserFieldRemoveStatusEffectAbAttr, StatusEffect.POISON, StatusEffect.TOXIC)
      .attr(UserFieldStatusEffectImmunityAbAttr, StatusEffect.POISON, StatusEffect.TOXIC)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FAIRY, 2)
      .attr(ShinyChanceAbAttr)
      .ignorable(),
    new Ability(AbilityId.HUNGER_SWITCH, 8)
      .attr(HungerTurnAbAttr)
      .attr(HungerAttackAbAttr)
      .attr(NoTransformAbilityAbAttr)
      .uncopiable()
      .unreplaceable(),
    new Ability(AbilityId.QUICK_DRAW, 8)
      .attr(BypassSpeedChanceAbAttr, 30),
    new Ability(AbilityId.UNSEEN_FIST, 8)
      .attr(IgnoreProtectOnContactAbAttr),
    new Ability(AbilityId.CURIOUS_MEDICINE, 8)
      .attr(ShinyChanceAbAttr)
      .attr(MarkChanceAbAttr)
      .attr(PostSummonClearAllyStatStagesAbAttr),
    new Ability(AbilityId.TRANSISTOR, 8)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ELECTRIC)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.ELECTRIC)
      .ignorable(),
    new Ability(AbilityId.DRAGONS_MAW, 8)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DRAGON)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.DRAGON)
      .ignorable(),
    new Ability(AbilityId.CHILLING_NEIGH, 8)
      .attr(PostVictoryStatStageChangeAbAttr, Stat.ATK, 1),
    new Ability(AbilityId.GRIM_NEIGH, 8)
      .attr(PostVictoryStatStageChangeAbAttr, Stat.SPATK, 1),
    new Ability(AbilityId.AS_ONE_GLASTRIER, 8, 1)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonAsOneGlastrier", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(PreventBerryUseAbAttr)
      .attr(PostVictoryStatStageChangeAbAttr, Stat.ATK, 1)
      .uncopiable()
      .unreplaceable()
      .unsuppressable(),
    new Ability(AbilityId.AS_ONE_SPECTRIER, 8, 1)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonAsOneSpectrier", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(PreventBerryUseAbAttr)
      .attr(PostVictoryStatStageChangeAbAttr, Stat.SPATK, 1)
      .uncopiable()
      .unreplaceable()
      .unsuppressable(),
    new Ability(AbilityId.LINGERING_AROMA, 9)
      .attr(PostDefendAbilityGiveAbAttr, AbilityId.LINGERING_AROMA)
      .attr(ShinyChanceAbAttr)
      .attr(PostSummonStatStageChangeAbAttr, [ Stat.EVA ], -1, false, true)
      .bypassFaint(),
    new Ability(AbilityId.SEED_SOWER, 9)
      .attr(PostDefendTerrainChangeAbAttr, TerrainType.GRASSY)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GRASS, 2)
      .bypassFaint(),
    new Ability(AbilityId.THERMAL_EXCHANGE, 9)
      .attr(PostDefendStatStageChangeAbAttr, (_target, user, move) => user.getMoveType(move) === PokemonType.FIRE && move.category !== MoveCategory.STATUS, Stat.ATK, 1)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.BURN)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.BURN)
      .ignorable(),
    new Ability(AbilityId.ANGER_SHELL, 9)
      .attr(PostDefendHpGatedStatStageChangeAbAttr, (_target, _user, move) => move.category !== MoveCategory.STATUS, 0.5, [ Stat.ATK, Stat.SPATK, Stat.SPD ], 1)
      .attr(PostDefendHpGatedStatStageChangeAbAttr, (_target, _user, move) => move.category !== MoveCategory.STATUS, 0.5, [ Stat.DEF, Stat.SPDEF ], -1)
      .condition(getSheerForceHitDisableAbCondition()),
    new Ability(AbilityId.PURIFYING_SALT, 9)
      .attr(StatusEffectImmunityAbAttr)
      .attr(ReceivedTypeDamageMultiplierAbAttr, PokemonType.GHOST, 0.5)
      .ignorable(),
    new Ability(AbilityId.WELL_BAKED_BODY, 9)
      .attr(TypeImmunityStatStageChangeAbAttr, PokemonType.FIRE, Stat.DEF, 2)
      .ignorable(),
    new Ability(AbilityId.WIND_RIDER, 9)
      .attr(MoveImmunityStatStageChangeAbAttr, (pokemon, attacker, move) => pokemon !== attacker && move.hasFlag(MoveFlags.WIND_MOVE) && move.category !== MoveCategory.STATUS, Stat.ATK, 1)
      .attr(PostSummonStatStageChangeOnArenaAbAttr, ArenaTagType.TAILWIND)
      .ignorable(),
    new Ability(AbilityId.GUARD_DOG, 9)
      .attr(TrapDetectionAbAttr)
      .attr(PostIntimidateStatStageChangeAbAttr, [ Stat.ATK ], 1, true)
      .attr(ForceSwitchOutImmunityAbAttr)
      .ignorable(),
    new Ability(AbilityId.ROCKY_PAYLOAD, 9)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ROCK)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.ROCK)
      .ignorable(),
    new Ability(AbilityId.WIND_POWER, 9)
      .attr(PostDefendApplyBattlerTagAbAttr, (_target, _user, move) => move.hasFlag(MoveFlags.WIND_MOVE), BattlerTagType.CHARGED),
    new Ability(AbilityId.ZERO_TO_HERO, 9)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .attr(NoTransformAbilityAbAttr)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.ZERO_TO_HERO), PostBattleInitFormChangeAbAttr, () => 0)
      .attr(HeroSwitchOutAbAttr)
      .attr(HeroReturnAbAttr)
      .bypassFaint(),
    new Ability(AbilityId.COMMANDER, 9)
      .attr(CommanderAbAttr)
      .attr(DoubleBattleChanceAbAttr)
      .uncopiable()
      .unreplaceable()
      .edgeCase(), // Encore, Frenzy, and other non-`TURN_END` tags don't lapse correctly on the commanding Pokemon.
    new Ability(AbilityId.ELECTROMORPHOSIS, 9)
      .attr(PostDefendApplyBattlerTagAbAttr, (_target, _user, move) => move.category !== MoveCategory.STATUS, BattlerTagType.CHARGED),
    new Ability(AbilityId.PROTOSYNTHESIS, 9, -2)
      .conditionalAttr(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN), PostSummonAddBattlerTagAbAttr, BattlerTagType.PROTOSYNTHESIS, 0, true)
      .attr(PostWeatherChangeAddBattlerTagAttr, BattlerTagType.PROTOSYNTHESIS, 0, WeatherType.SUNNY, WeatherType.HARSH_SUN)
      .attr(BoostEnergyTagAttr, BattlerTagType.PROTOSYNTHESIS, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
    new Ability(AbilityId.QUARK_DRIVE, 9, -2)
      .conditionalAttr(getTerrainCondition(TerrainType.ELECTRIC), PostSummonAddBattlerTagAbAttr, BattlerTagType.QUARK_DRIVE, 0, true)
      .attr(PostTerrainChangeAddBattlerTagAttr, BattlerTagType.QUARK_DRIVE, 0, TerrainType.ELECTRIC)
      .attr(BoostEnergyTagAttr, BattlerTagType.QUARK_DRIVE, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
    new Ability(AbilityId.GOOD_AS_GOLD, 9)
      .attr(MoneyAbAttr)
      .attr(MoveImmunityAbAttr, (pokemon, attacker, move) =>
        pokemon !== attacker
        && move.category === MoveCategory.STATUS
        && ![ MoveTarget.ENEMY_SIDE, MoveTarget.BOTH_SIDES, MoveTarget.USER_SIDE ].includes(move.moveTarget)
      )
      .edgeCase() // Heal Bell should not cure the status of a Pokemon with Good As Gold
      .ignorable(),
    new Ability(AbilityId.VESSEL_OF_RUIN, 9)
      .attr(FieldMultiplyStatAbAttr, Stat.SPATK, 0.75)
      .attr(PostSummonMessageAbAttr, (user) => i18next.t("abilityTriggers:postSummonVesselOfRuin", { pokemonNameWithAffix: getPokemonNameWithAffix(user), statName: i18next.t(getStatKey(Stat.SPATK)) }))
      .ignorable(),
    new Ability(AbilityId.SWORD_OF_RUIN, 9)
      .attr(FieldMultiplyStatAbAttr, Stat.DEF, 0.75)
      .attr(PostSummonMessageAbAttr, (user) => i18next.t("abilityTriggers:postSummonSwordOfRuin", { pokemonNameWithAffix: getPokemonNameWithAffix(user), statName: i18next.t(getStatKey(Stat.DEF)) })),
    new Ability(AbilityId.TABLETS_OF_RUIN, 9)
      .attr(FieldMultiplyStatAbAttr, Stat.ATK, 0.75)
      .attr(PostSummonMessageAbAttr, (user) => i18next.t("abilityTriggers:postSummonTabletsOfRuin", { pokemonNameWithAffix: getPokemonNameWithAffix(user), statName: i18next.t(getStatKey(Stat.ATK)) }))
      .ignorable(),
    new Ability(AbilityId.BEADS_OF_RUIN, 9)
      .attr(FieldMultiplyStatAbAttr, Stat.SPDEF, 0.75)
      .attr(PostSummonMessageAbAttr, (user) => i18next.t("abilityTriggers:postSummonBeadsOfRuin", { pokemonNameWithAffix: getPokemonNameWithAffix(user), statName: i18next.t(getStatKey(Stat.SPDEF)) })),
    new Ability(AbilityId.ORICHALCUM_PULSE, 9)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.SUNNY)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.SUNNY)
      .conditionalAttr(getWeatherCondition(WeatherType.SUNNY, WeatherType.HARSH_SUN), StatMultiplierAbAttr, Stat.ATK, 4 / 3),
    new Ability(AbilityId.HADRON_ENGINE, 9)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.ELECTRIC)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.ELECTRIC)
      .conditionalAttr(getTerrainCondition(TerrainType.ELECTRIC), StatMultiplierAbAttr, Stat.SPATK, 4 / 3),
    new Ability(AbilityId.OPPORTUNIST, 9)
      .attr(StatStageChangeCopyAbAttr),
    new Ability(AbilityId.CUD_CHEW, 9)
      .attr(CudChewConsumeBerryAbAttr)
      .attr(CudChewRecordBerryAbAttr),
    new Ability(AbilityId.SHARPNESS, 9)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.SLICING_MOVE), 1.5),
    new Ability(AbilityId.SUPREME_OVERLORD, 9)
      .attr(VariableMovePowerBoostAbAttr, (user, _target, _move) => 1 + 0.1 * Math.min(user.isPlayer() ? globalScene.arena.playerFaints : globalScene.currentBattle.enemyFaints, 5))
      .partial(), // Should only boost once, on summon
    new Ability(AbilityId.COSTAR, 9, -2)
      .attr(PostSummonCopyAllyStatsAbAttr),
    new Ability(AbilityId.TOXIC_DEBRIS, 9)
      .attr(PostDefendApplyArenaTrapTagAbAttr, (_target, _user, move) => move.category === MoveCategory.PHYSICAL, ArenaTagType.TOXIC_SPIKES)
      .bypassFaint(),
    new Ability(AbilityId.ARMOR_TAIL, 9)
      .attr(FieldPriorityMoveImmunityAbAttr)
      .ignorable(),
    new Ability(AbilityId.EARTH_EATER, 9)
      .attr(TypeImmunityHealAbAttr, PokemonType.GROUND)
      .ignorable(),
    new Ability(AbilityId.MYCELIUM_MIGHT, 9)
      .attr(ChangeMovePriorityAbAttr, (_pokemon, move) => move.category === MoveCategory.STATUS, -0.2)
      .attr(PreventBypassSpeedChanceAbAttr, (_pokemon, move) => move.category === MoveCategory.STATUS)
      .attr(MoveAbilityBypassAbAttr, (_pokemon, move: Move) => move.category === MoveCategory.STATUS),
    new Ability(AbilityId.MINDS_EYE, 9)
      .attr(TrapDetectionAbAttr)
      .attr(IgnoreTypeImmunityAbAttr, PokemonType.GHOST, [ PokemonType.NORMAL, PokemonType.FIGHTING ])
      .attr(ProtectStatAbAttr, Stat.ACC)
      .attr(IgnoreOpponentStatStagesAbAttr, [ Stat.EVA ])
      .ignorable(),
    new Ability(AbilityId.SUPERSWEET_SYRUP, 9)
      .attr(ShinyChanceAbAttr)
      .attr(PostSummonStatStageChangeAbAttr, [ Stat.EVA ], -1),
    new Ability(AbilityId.HOSPITALITY, 9, -2)
      .attr(PostSummonAllyHealAbAttr, 4, true),
    new Ability(AbilityId.TOXIC_CHAIN, 9)
      .attr(PostAttackApplyStatusEffectAbAttr, false, 100, StatusEffect.TOXIC),
    new Ability(AbilityId.EMBODY_ASPECT_TEAL, 9)
      .attr(PostTeraFormChangeStatChangeAbAttr, [ Stat.SPD ], 1) // Activates immediately upon Terastallizing, as well as upon switching in while Terastallized
      .conditionalAttr(pokemon => pokemon.isTerastallized, PostSummonStatStageChangeAbAttr, [ Stat.SPD ], 1, true)
      .uncopiable()
      .unreplaceable() // TODO is this true?
      .attr(NoTransformAbilityAbAttr),
    new Ability(AbilityId.EMBODY_ASPECT_WELLSPRING, 9)
      .attr(PostTeraFormChangeStatChangeAbAttr, [ Stat.SPDEF ], 1)
      .conditionalAttr(pokemon => pokemon.isTerastallized, PostSummonStatStageChangeAbAttr, [ Stat.SPDEF ], 1, true)
      .uncopiable()
      .unreplaceable()
      .attr(NoTransformAbilityAbAttr),
    new Ability(AbilityId.EMBODY_ASPECT_HEARTHFLAME, 9)
      .attr(PostTeraFormChangeStatChangeAbAttr, [ Stat.ATK ], 1)
      .conditionalAttr(pokemon => pokemon.isTerastallized, PostSummonStatStageChangeAbAttr, [ Stat.ATK ], 1, true)
      .uncopiable()
      .unreplaceable()
      .attr(NoTransformAbilityAbAttr),
    new Ability(AbilityId.EMBODY_ASPECT_CORNERSTONE, 9)
      .attr(PostTeraFormChangeStatChangeAbAttr, [ Stat.DEF ], 1)
      .conditionalAttr(pokemon => pokemon.isTerastallized, PostSummonStatStageChangeAbAttr, [ Stat.DEF ], 1, true)
      .uncopiable()
      .unreplaceable()
      .attr(NoTransformAbilityAbAttr),
    new Ability(AbilityId.TERA_SHIFT, 9, 2)
      .conditionalAttr(p => nativeFormHolder(p, AbilityId.TERA_SHIFT), PostSummonFormChangeAbAttr, p => p.getFormKey() === "" ? 1 : p.formIndex)
      .attr(PostSummonStatStageChangeAbAttr, [Stat.DEF, Stat.SPDEF], 1, true)
      .uncopiable()
      .unreplaceable()
      .unsuppressable()
      .attr(NoTransformAbilityAbAttr)
      .attr(NoFusionAbilityAbAttr),
    new Ability(AbilityId.TERA_SHELL, 9)
      .attr(FullHpResistTypeAbAttr)
      .uncopiable()
      .unreplaceable()
      .ignorable(),
    new Ability(AbilityId.TERAFORM_ZERO, 9)
      .attr(TerraformZeroOnSummonAbAttr)
      .attr(ClearWeatherAbAttr, [ WeatherType.SUNNY, WeatherType.RAIN, WeatherType.SANDSTORM, WeatherType.HAIL, WeatherType.SNOW, WeatherType.FOG, WeatherType.HEAVY_RAIN, WeatherType.HARSH_SUN, WeatherType.STRONG_WINDS ])
      .attr(ClearTerrainAbAttr, [ TerrainType.MISTY, TerrainType.ELECTRIC, TerrainType.GRASSY, TerrainType.PSYCHIC ])
      .uncopiable()
      .unreplaceable()
      .condition(getOncePerBattleCondition(AbilityId.TERAFORM_ZERO)),
    new Ability(AbilityId.POISON_PUPPETEER, 9)
      .uncopiable()
      .unreplaceable() // TODO is this true?
      .attr(ConfusionOnStatusEffectAbAttr, StatusEffect.POISON, StatusEffect.TOXIC),
 new Ability(AbilityId.BRUTALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.FIGHTING, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.INFERNALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.FIRE, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.NATURALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.GRASS, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.HYDRALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.WATER, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.STEELIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.STEEL, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.PSYCHLIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.PSYCHIC, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.DRACONIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.DRAGON, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.SPECTRALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.GHOST, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.SINISTERIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.DARK, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.CARAPALATE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.BUG, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.TOXILATE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.POISON, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.TERRALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.GROUND, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.MINERALIZE, 224)
      .attr(MoveTypeChangeAbAttr, PokemonType.ROCK, 1.3, (_user, _target, move) => move.type === PokemonType.NORMAL),
   new Ability(AbilityId.PRIDE, 224)
      .attr(BypassFreezeDamageReductionAbAttr)
      .conditionalAttr(pokemon => !!pokemon.status || pokemon.hasAbility(AbilityId.COMATOSE), StatMultiplierAbAttr, Stat.SPATK, 1.5),
   new Ability(AbilityId.AQUA_HEART, 224)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.RAIN)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.RAIN)
      .conditionalAttr(getWeatherCondition(WeatherType.RAIN, WeatherType.HEAVY_RAIN), StatMultiplierAbAttr, Stat.SPD, 3 / 2),
   new Ability(AbilityId.BIO_PULSE, 224)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.PSYCHIC)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.PSYCHIC)
      .conditionalAttr(getTerrainCondition(TerrainType.PSYCHIC), StatMultiplierAbAttr, Stat.SPD, 3 / 2),
   new Ability(AbilityId.TUNDRA_SPIRIT, 224)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.SNOW)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.SNOW)
      .conditionalAttr(getWeatherCondition(WeatherType.SNOW, WeatherType.HAIL), StatMultiplierAbAttr, Stat.SPATK, 4 / 3),
   new Ability(AbilityId.NATURAL_SOUL, 224)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.GRASSY)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.GRASSY)
      .conditionalAttr(getTerrainCondition(TerrainType.GRASSY), StatMultiplierAbAttr, Stat.ATK, 4 / 3),
  new Ability(AbilityId.DESERT_MIRACLE, 224)
      .attr(PostSummonWeatherChangeAbAttr, WeatherType.SANDSTORM)
      .attr(PostBiomeChangeWeatherChangeAbAttr, WeatherType.SANDSTORM)
      .conditionalAttr(getWeatherCondition(WeatherType.SANDSTORM), StatMultiplierAbAttr, Stat.DEF, 4 / 3)
      .conditionalAttr(getWeatherCondition(WeatherType.SANDSTORM), StatMultiplierAbAttr, Stat.SPDEF, 4 / 3),
  new Ability(AbilityId.MIRACLE_FOG, 224)
      .attr(PostSummonTerrainChangeAbAttr, TerrainType.MISTY,)
      .attr(PostBiomeChangeTerrainChangeAbAttr, TerrainType.MISTY,)
      .conditionalAttr(getTerrainCondition(TerrainType.MISTY,), StatMultiplierAbAttr, Stat.DEF, 4 / 3)
      .conditionalAttr(getTerrainCondition(TerrainType.MISTY,), StatMultiplierAbAttr, Stat.SPDEF, 4 / 3),
 new Ability(AbilityId.PLUVIAFLUX, 224)
      .conditionalAttr(getWeatherCondition(WeatherType.RAIN, WeatherType.HEAVY_RAIN), PostSummonAddBattlerTagAbAttr, BattlerTagType.PLUVIAFLUX, 0, true)
      .attr(PostWeatherChangeAddBattlerTagAttr, BattlerTagType.PLUVIAFLUX, 0, WeatherType.RAIN, WeatherType.HEAVY_RAIN)
      .attr(BoostEnergyTagAttr, BattlerTagType.PLUVIAFLUX, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
 new Ability(AbilityId.NEURO_CHARGE, 224)
      .conditionalAttr(getTerrainCondition(TerrainType.PSYCHIC), PostSummonAddBattlerTagAbAttr, BattlerTagType.NEURO_CHARGE, 0, true)
      .attr(PostTerrainChangeAddBattlerTagAttr, BattlerTagType.NEURO_CHARGE, 0, TerrainType.PSYCHIC)
      .attr(BoostEnergyTagAttr, BattlerTagType.NEURO_CHARGE, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
  new Ability(AbilityId.CRYOSYNTHESIS, 224)
      .conditionalAttr(getWeatherCondition(WeatherType.SNOW, WeatherType.HAIL), PostSummonAddBattlerTagAbAttr, BattlerTagType.CRYOSYNTHESIS, 0, true)
      .attr(PostWeatherChangeAddBattlerTagAttr, BattlerTagType.CRYOSYNTHESIS, 0, WeatherType.SNOW, WeatherType.HAIL)
      .attr(BoostEnergyTagAttr, BattlerTagType.CRYOSYNTHESIS, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
 new Ability(AbilityId.PHYTONCIDE, 224)
      .conditionalAttr(getTerrainCondition(TerrainType.GRASS), PostSummonAddBattlerTagAbAttr, BattlerTagType.PHYTONCIDE, 0, true)
      .attr(PostTerrainChangeAddBattlerTagAttr, BattlerTagType.PHYTONCIDE, 0, TerrainType.GRASS)
      .attr(BoostEnergyTagAttr, BattlerTagType.PHYTONCIDE, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
  new Ability(AbilityId.PSAMMOSYNTHESIS, 224)
      .conditionalAttr(getWeatherCondition(WeatherType.SANDSTORM), PostSummonAddBattlerTagAbAttr, BattlerTagType.PSAMMOSYNTHESIS, 0, true)
      .attr(PostWeatherChangeAddBattlerTagAttr, BattlerTagType.PSAMMOSYNTHESIS, 0, WeatherType.SANDSTORM)
      .attr(BoostEnergyTagAttr, BattlerTagType.PSAMMOSYNTHESIS, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr),
 new Ability(AbilityId.UNSEEN_FORCE, 224)
      .conditionalAttr(getTerrainCondition(TerrainType.MIST), PostSummonAddBattlerTagAbAttr, BattlerTagType.UNSEEN_FORCE, 0, true)
      .attr(PostTerrainChangeAddBattlerTagAttr, BattlerTagType.UNSEEN_FORCE, 0, TerrainType.MIST)
      .attr(BoostEnergyTagAttr, BattlerTagType.UNSEEN_FORCE, (params) => params.pokemon.getActiveHeldItems().some(item => item instanceof BoostEnergyModifier))
      .uncopiable()
      .attr(NoTransformAbilityAbAttr), 
  new Ability(AbilityId.NULLIFY, 224)
      .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) => i18next.t("abilityTriggers:postSummonNullify", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }))
      .attr(IgnoreTypeImmunityAbAttr, null, null),
  new Ability(AbilityId.ANGE_AURA, 224)
  .attr(PostSummonMessageAbAttr, (pokemon: Pokemon) =>
    i18next.t("abilityTriggers:postSummonAngeAura", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
    }),
  )
  .attr(
  ConditionalDynamicFieldAllMovePowerBoostAbAttr,
  () => true,
  (owner: Pokemon) => AngeOrbeModifier.getAngelAuraMultiplier(owner),
),
  new Ability(AbilityId.EELEVATE, 10)
  .attr(
    PostVictoryStatStageChangeAbAttr,
    p => {
      let highestStat: EffectiveStat;
      let highestValue = 0;

      for (const s of EFFECTIVE_STATS) {
        const value = p.getStat(s, false);
        if (value > highestValue) {
          highestStat = s;
          highestValue = value;
        }
      }

      return highestStat!;
    },
    1,
  )
  .attr(
    AttackTypeImmunityAbAttr,
    PokemonType.GROUND,
    (pokemon: Pokemon) =>
      !pokemon.getTag(GroundedTag) &&
      !globalScene.arena.getTag(ArenaTagType.GRAVITY),
  )
  .ignorable(),
 new Ability(AbilityId.MEGA_SOL, 10)
  .attr(MegaSolAbAttr),
 new Ability(AbilityId.FIRE_MANE, 10)
  .attr(MoveTypePowerBoostAbAttr, PokemonType.FIRE)
  .attr(DefenseTypeAffinityAbAttr, PokemonType.FIRE)
  .ignorable(),
 new Ability(AbilityId.PIERCING_DRILL, 10)
  .attr(IgnoreProtectOnDrillAbAttr)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.DRILL_MOVE), 1.3),   
 new Ability(AbilityId.VENOM_ARMOR, 224)
  .attr(BlockCritAbAttr)
  .attr(MoveTypePowerBoostAbAttr, PokemonType.POISON, 2)
  .attr(PostDefendContactApplyStatusEffectAbAttr, 30, StatusEffect.TOXIC)
  .ignorable(),
 new Ability(AbilityId.MEGA_DRILL, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.DRILL_MOVE), 1.5),
 new Ability(AbilityId.HEAD_MASTER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.HEAD_MOVE), 1.5),
 new Ability(AbilityId.HYPER_LAYSER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.BEAM_MOVE), 1.5),
 new Ability(AbilityId.BOW_MASTER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.ARROW_MOVE), 1.5),
 new Ability(AbilityId.THOUGH_HORN, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.HORN_MOVE), 1.5),
 new Ability(AbilityId.KICK_MASTERY, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.KICK_MOVE), 1.5),
 new Ability(AbilityId.BOOMERANG_MASTER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.BOOMERANG_MOVE), 1.5),
 new Ability(AbilityId.SHARP_SPEAR, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.SPEAR_MOVE), 1.5),
 new Ability(AbilityId.MEGA_WING, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.WING_MOVE), 1.5),
 new Ability(AbilityId.POWERFUL_HAMMER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.HAMMER_MOVE), 1.5),
 new Ability(AbilityId.SHARP_CLAW, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.CLAW_MOVE), 1.5),
 new Ability(AbilityId.MEGA_PINCH, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.PINCH_MOVE), 1.5),
 new Ability(AbilityId.TOUGH_BEAK, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.BEAK_MOVE), 1.5),
 new Ability(AbilityId.DASH_MASTER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.DASH_MOVE), 1.5),
 new Ability(AbilityId.SONIC_SPIN, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.SPIN_MOVE), 1.5),
 new Ability(AbilityId.IRON_WHIP, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.WHIP_MOVE), 1.5),
 new Ability(AbilityId.MEGA_WHEEL, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.WHEEL_MOVE), 1.5),
 new Ability(AbilityId.THROW_MASTER, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.THROW_MOVE), 1.5),
 new Ability(AbilityId.MEGA_SHINE, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.LIGHT_MOVE), 1.5),
 new Ability(AbilityId.POWERFUL_TAIL, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags2.TAIL_MOVE), 1.5),
 new Ability(AbilityId.MEGA_SOUND, 224)
  .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.SOUND_BASED), 1.5),
 // These three abilities are enforced by central battle-engine hooks.
 // Register them here so they are visible in the ability registry.
 new Ability(AbilityId.ABSOLUTE_TIME, 224)
  .attr(AbsoluteTimeAbAttr)
  .unsuppressable()
  .uncopiable()
  .unreplaceable(),
 new Ability(AbilityId.ABSOLUTE_ZONE, 224)
  .attr(AbsoluteZoneAbAttr)
  .unsuppressable()
  .uncopiable()
  .unreplaceable(),
 new Ability(AbilityId.DISTORTED_WORLD, 224)
  .attr(DistortedWorldAbAttr)
  .unsuppressable()
  .uncopiable()
  .unreplaceable(),
 new Ability(AbilityId.AURA_GUARD, 9) //
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => move.doesFlagEffectApply({ flag: MoveFlags.MAKES_CONTACT, user, target }), 0.5)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.PULSE_MOVE), 1.3)
      .ignorable(),
 new Ability(AbilityId.MEGA_CANNON, 224)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.BALLBOMB_MOVE), 1.5),
 new Ability(AbilityId.WIND_MASTER, 224)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasFlag(MoveFlags.WIND_MOVE), 1.5),
 new Ability(AbilityId.SPICY_SPRAY, 9)
      .attr(SpicySprayAbAttr)
      .bypassFaint(),
 new Ability(AbilityId.TRICK_SURGE, 224)
      .conditionalAttr(
        (pokemon: Pokemon) =>
          !blocksFieldCreationByAbsoluteZone(pokemon)
          && !globalScene.arena.getTag(ArenaTagType.TRICK_ROOM),
        PostSummonAddArenaTagAbAttr, true, ArenaTagType.TRICK_ROOM, 5,
      ),
 new Ability(AbilityId.WONDER_SURGE, 224)
      .conditionalAttr(
        (pokemon: Pokemon) =>
          !blocksFieldCreationByAbsoluteZone(pokemon)
          && !globalScene.arena.getTag(ArenaTagType.WONDER_ROOM),
        PostSummonAddArenaTagAbAttr, true, ArenaTagType.WONDER_ROOM, 5,
      ),
 new Ability(AbilityId.MAGIC_SURGE, 224)
      .conditionalAttr(
        (pokemon: Pokemon) =>
          !blocksFieldCreationByAbsoluteZone(pokemon)
          && !globalScene.arena.getTag(ArenaTagType.MAGIC_ROOM),
        PostSummonAddArenaTagAbAttr, true, ArenaTagType.MAGIC_ROOM, 5,
      ),
 new Ability(AbilityId.POWER_GRAVITY, 224)
      .conditionalAttr(
        (pokemon: Pokemon) =>
          !blocksFieldCreationByAbsoluteZone(pokemon)
          && !globalScene.arena.getTag(ArenaTagType.GRAVITY),
        PostSummonAddArenaTagAbAttr, true, ArenaTagType.GRAVITY, 5,
      ),
    new Ability(AbilityId.DUAL_RINK, 224),
    new Ability(AbilityId.THUNDER_ARMOR, 224)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.SLEEP)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.SLEEP)
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.DROWSY)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ELECTRIC, 2)
      .attr(PostDefendContactApplyStatusEffectAbAttr, 30, StatusEffect.PARALYSIS)
      .ignorable(),
    // Charge-phase bypass is handled directly in MovePhase.
    new Ability(AbilityId.NERVOUS_MIND, 224),
    new Ability(AbilityId.WEAKNESS_BREAK, 224)
      .attr(WeaknessBreakAbAttr),
    new Ability(AbilityId.FREEZE_ARMOR, 224)
      .attr(StatusEffectImmunityAbAttr, StatusEffect.POISON, StatusEffect.TOXIC)
      .attr(PostSummonHealStatusAbAttr, StatusEffect.POISON, StatusEffect.TOXIC)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ICE, 2)
      .attr(PostDefendContactApplyStatusEffectAbAttr, 30, StatusEffect.FROSTBITE)
      .ignorable(),
    new Ability(AbilityId.BATTLE_FORCE, 224)
      .attr(BattleForceAbAttr),
    new Ability(AbilityId.SHOOTING_DOWN, 224)
      .attr(MovePowerBoostAbAttr, canShootingDown, 0.5)
      .attr(ShootingDownAbAttr),
    new Ability(AbilityId.SOMNAMBULISM, 224)
      .attr(SomnambulismAbAttr),
    new Ability(AbilityId.PARASITIC, 224)
      .ignorable(), // Opposing held-item effects resolved by Pokemon.getParasiticHeldItems.
    new Ability(AbilityId.BATTLE_BUNKER, 224)
      .attr(BattleBunkerAbAttr),
    new Ability(AbilityId.EMERGENCY_HEAL, 224)
      .attr(EmergencyHealAbAttr),
    new Ability(AbilityId.BURN_HEAL, 224)
      .attr(PostTurnStatusHealAbAttr, StatusEffect.BURN)
      .attr(BlockStatusDamageAbAttr, StatusEffect.BURN),
    new Ability(AbilityId.FROSTBITE_HEAL, 224)
      .attr(PostTurnStatusHealAbAttr, StatusEffect.FREEZE, StatusEffect.FROSTBITE)
      .attr(BlockStatusDamageAbAttr, StatusEffect.FREEZE, StatusEffect.FROSTBITE),
    new Ability(AbilityId.SLEEP_HEAL, 224)
      .attr(PostTurnStatusHealAbAttr, StatusEffect.SLEEP)
      .attr(BlockStatusDamageAbAttr, StatusEffect.SLEEP),
    new Ability(AbilityId.CRITICAL_CHARGE, 224)
      .attr(CriticalChargeAbAttr),
    new Ability(AbilityId.COERCIVE, 224), // Field-wide enemy held-item suppression; berries are exempt.
    new Ability(AbilityId.SCREEN_MAKER, 224)
      .attr(ScreenMakerAbAttr),
    new Ability(AbilityId.ECHO_SOUND, 224)
      .attr(PostDancingMoveAbAttr, MoveFlags.SOUND_BASED),
    new Ability(AbilityId.LUCID_DREAM, 224)
      .attr(MovePowerBoostAbAttr, (user, _target, move) =>
        (user.status?.effect === StatusEffect.SLEEP || user.hasAbility(AbilityId.COMATOSE))
        && move.category !== MoveCategory.STATUS, 2)
      .attr(SomnambulismAbAttr),
    new Ability(AbilityId.INHALE, 224)
      .attr(InhaleAbAttr),
    new Ability(AbilityId.BATTLE_ADDICT, 224)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.category !== MoveCategory.STATUS, 1.5),
    new Ability(AbilityId.IMPREGNABLE, 224)
     .attr(ImpregnableAbAttr)
     .ignorable(),
    new Ability(AbilityId.POTENTIAL_ENERGY, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.NORMAL),
    new Ability(AbilityId.BLITZ, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.ELECTRIC),
    new Ability(AbilityId.FROST, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.ICE),
    new Ability(AbilityId.FIGHTERS_WILL, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.FIGHTING),
    new Ability(AbilityId.TOXIC_SPITE, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.POISON),
    new Ability(AbilityId.POWER_QUAKE, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.GROUND),
    new Ability(AbilityId.GALE, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.FLYING),
    new Ability(AbilityId.FACULTY, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.PSYCHIC),
    new Ability(AbilityId.LANDSLIP, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.ROCK),
    new Ability(AbilityId.VINDICTIVE, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.GHOST),
    new Ability(AbilityId.DRAGONS_WILL, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.DRAGON),
    new Ability(AbilityId.MALECE_WILL, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.DARK),
    new Ability(AbilityId.STEEL_WILL, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.STEEL),
    new Ability(AbilityId.FAIRYS_WILL, 224)
      .attr(LowHpMoveTypePowerBoostAbAttr, PokemonType.FAIRY),
    new Ability(AbilityId.SIEGE_ASSAULT, 224)
      .attr(SiegeAssaultAbAttr)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.category !== MoveCategory.STATUS, 0.5),
    new Ability(AbilityId.PREMIUM_GRADE, 9)
      .attr(PostSummonStatStageChangeAbAttr, [ Stat.SPATK ], 1, true),
    new Ability(AbilityId.POWER_STAMINA, 224)
      .attr(BattlerTagImmunityAbAttr, BattlerTagType.RECHARGING)
      .attr(PostSummonRemoveBattlerTagAbAttr, BattlerTagType.RECHARGING),
    new Ability(AbilityId.FINISHING_BLOW, 224)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasAttr("RechargeAttr"), 1.5),
    new Ability(AbilityId.RAMPAGE, 224)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.hasAttr("FrenzyAttr"), 1.5),
    new Ability(AbilityId.TRAP_PUNISHER, 224)
      .attr(TrapPunisherAbAttr),
    new Ability(AbilityId.PROSAISM, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.NORMAL)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.NORMAL)
      .ignorable(),
    new Ability(AbilityId.OVERFLOW, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.WATER)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.WATER)
      .ignorable(),
    new Ability(AbilityId.EARTH_PAYLOAD, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GROUND)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.GROUND)
      .ignorable(),
    new Ability(AbilityId.SNOW_PAYLOAD, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.ICE)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.ICE)
      .ignorable(),
    new Ability(AbilityId.LOG_PAYLOAD, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GRASS)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.GRASS)
      .ignorable(),
    new Ability(AbilityId.SUPERNATURAL_POWER, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.PSYCHIC)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.PSYCHIC)
      .ignorable(),
    new Ability(AbilityId.CURSED_FORCE, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.GHOST)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.GHOST)
      .ignorable(),
    new Ability(AbilityId.MALICE_MIND, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DARK)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.DARK)
      .ignorable(),
    new Ability(AbilityId.MARTIAL_ARTS, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FIGHTING)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.FIGHTING)
      .ignorable(),
    new Ability(AbilityId.BEETLE_WRATH, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.BUG)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.BUG)
      .ignorable(),
    new Ability(AbilityId.MIRACLE_SOUL, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FAIRY)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.FAIRY)
      .ignorable(),
    new Ability(AbilityId.POLLUTANT, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.POISON)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.POISON)
      .ignorable(),
    new Ability(AbilityId.WING_OF_SKY, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FLYING)
      .attr(DefenseTypeAffinityAbAttr, PokemonType.FLYING)
      .ignorable(),
    new Ability(AbilityId.RETALIATION, 224)
      .attr(RetaliationAbAttr)
      .bypassFaint()
      .ignorable(),
    new Ability(AbilityId.DODGE_COUNTER, 224)
      .attr(DodgeCounterAbAttr)
      .ignorable(),
    new Ability(AbilityId.DRAGON_ARMOR, 224)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => target.getMoveEffectiveness(user, move) >= 2, 0.5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.DRAGON, 2)
      .ignorable(),
    new Ability(AbilityId.WIND_GUARD, 224)
      .attr(ReceivedMoveDamageMultiplierAbAttr, (target, user, move) => move.doesFlagEffectApply({ flag: MoveFlags.WIND_MOVE, user, target }), 0.5)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.FLYING, 2)
      .ignorable(),
    new Ability(AbilityId.BEETLE_HUNTER, 224)
      .attr(MoveTypePowerBoostAbAttr, PokemonType.BUG, 2)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.BUG, 1),
    new Ability(AbilityId.SONIC_FIRE, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.FIRE, 1),
    new Ability(AbilityId.FLASH_THUNDER, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.ELECTRIC, 1),
    new Ability(AbilityId.FROST_ENGINE, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.ICE, 1),
    new Ability(AbilityId.SHADOW_PACE, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.GHOST, 1),
    new Ability(AbilityId.MALICE_LEAD, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.DARK, 1),
    new Ability(AbilityId.CHEMICAL_BOOST, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.POISON, 1),
    new Ability(AbilityId.GALE_LEAVES, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.GRASS, 1),
    new Ability(AbilityId.GALE_DRILL, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.GROUND, 1),
    new Ability(AbilityId.SHOOTING_STAR, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.FAIRY, 1),
    new Ability(AbilityId.OVER_SPEED, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.NORMAL, 1),
    new Ability(AbilityId.ROLLING_ROCK, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.ROCK, 1),
    new Ability(AbilityId.RISING_DRAGON, 224)
      .attr(ChangeMovePriorityAbAttr, (pokemon, move) => pokemon.getMoveType(move) === PokemonType.DRAGON, 1),
    new Ability(AbilityId.SCHOLAR, 224)
      .attr(StatMultiplierAbAttr, Stat.SPATK, 2),
    new Ability(AbilityId.CLEAR_MIND, 224)
      .attr(MovePowerBoostAbAttr, (_user, _target, move) => move.category === MoveCategory.SPECIAL, 2),
  );
}
