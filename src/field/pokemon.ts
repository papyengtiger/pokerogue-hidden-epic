import { canSelectTrainerMove, isTrainerGimmick, trainerGimmickForForm, tryUseTrainerGimmick, type TrainerGimmick } from "#app/ai/trainer-gimmick-limit";
import { getActiveTrainerCounterPlan, scoreCounterMove } from "#app/ai/adaptive-trainer";
import { getStrategicMoveWeight, isPureSleepInfliction, isPureStatusInfliction } from "#app/ai/adaptive-moveset";
import {
  type AbAttrBaseParams,
  type Ability,
  blocksAbilityByDistortedWorld,
  blocksHeldItemsByCoercive,
  blocksOffensiveAbility,
  canShootingDown,
  getActiveLawAbilityHolder,
  type PreAttackModifyDamageAbAttrParams,
} from "#abilities/ability";
import { applyAbAttrs, applyOnGainAbAttrs, applyOnLoseAbAttrs } from "#abilities/apply-ab-attrs";
import {
  adjustForecastWeatherMultiplier,
  extraStrikeMultiplier,
  finishPowerHeal,
  formEffectState,
  originalFormMove,
  withFormMoveCategory,
  zenCategory,
} from "#abilities/form-ability-effects";
import type { AnySound, BattleScene } from "#app/battle-scene";
import { EVOLVE_MOVE, PLAYER_PARTY_MAX_SIZE, RARE_CANDY_FRIENDSHIP_CAP, RELEARN_MOVE } from "#app/constants";
import { dexStarterAbilityId, dexStarterPassiveId, resolveDexStarterMoves } from "#app/dex-candy-editor";
import { maxmovesSpecies } from "#app/data/balance/trs";
import { BypassFreezeDamageReductionAttr } from "#app/data/moves/move";
import { timedEventManager } from "#app/global-event-manager";
import { globalScene } from "#app/global-scene";
import { getExtremeCardFactor } from "#data/extreme/extreme-debuffs";
import { getTrapChange } from "#data/trap/trap-change-state";
import {
  isTrapAbilitySealed,
  isTrapItemBanned,
  isTrapItemSealed,
  isTrapPokemonSealed,
} from "#data/trap/trap-seal-state";

/** Constructor accepted by the class-based battler-tag lookup overload. */
type Constructor<T> = new (...args: any[]) => T;

import { beginItemOverload, finishItemOverload, recordItemOverload } from "#app/item-overload";
import { getPokemonNameWithAffix } from "#app/messages";
import { exclusiveZMoveToSpeciesMap, typeToZMoveMap } from "#app/modifier/modifier-type";
import Overrides from "#app/overrides";
import {
  getEggMoveOwner,
  getEggMovePool,
  getSpeciesEggMoveSlots,
  getUnlockedSpeciesEggMoves,
  speciesEggMoves,
} from "#balance/egg-moves";
import type { SpeciesFormEvolution } from "#balance/pokemon-evolutions";
import {
  FusionSpeciesFormEvolution,
  pokemonEvolutions,
  pokemonPrevolutions,
  validateShedinjaEvo,
} from "#balance/pokemon-evolutions";
import { CommonAnim } from "#enums/move-anims-common";
import { BerryUsedEvent } from "#events/battle-scene";

type LevelMoves = [number, MoveId][];

import { BASE_HIDDEN_ABILITY_CHANCE, BASE_SHINY_CHANCE, SHINY_EPIC_CHANCE, SHINY_VARIANT_CHANCE } from "#balance/rates";
import { getStarterValueFriendshipCap, speciesStarterCosts } from "#balance/starters";
import { tmSpecies } from "#balance/tm-species-map";
import { reverseCompatibleTms, tmPoolTiers } from "#balance/tms";
import { anotherStory } from "#data/another/another-story";
import type { SuppressAbilitiesTag } from "#data/arena-tag";
import { NoCritTag, WeakenMoveScreenTag } from "#data/arena-tag";
import { getMysteryMonster } from "#data/balance/mystery-monster-species-list";
import {
  AutotomizedTag,
  BattlerTag,
  BeastStackTag,
  BideTag,
  CritBoostTag,
  type CritStackingTag,
  EncoreTag,
  ExposedTag,
  GroundedTag,
  type GrudgeTag,
  getBattlerTag,
  HighestStatBoostTag,
  MoveRestrictionBattlerTag,
  PowerTrickTag,
  SemiInvulnerableTag,
  SubstituteTag,
  TarShotTag,
  TrappedTag,
  TypeImmuneTag,
} from "#data/battler-tags";
import { berryResistTypeMap, getBerryName } from "#data/berry";
import { getDailyEventSeedBoss, isDailyForcedWaveHiddenAbility } from "#data/daily-seed/daily-run";
import { isDailyEventSeed, isDailyFinalBoss } from "#data/daily-seed/daily-seed-utils";
import { allAbilities, allMoves } from "#data/data-lists";
import { getLevelTotalExp } from "#data/exp";
import {
  SpeciesFormChangeActiveTrigger,
  SpeciesFormChangeLapseTeraTrigger,
  SpeciesFormChangeMoveLearnedTrigger,
  SpeciesFormChangePostMoveTrigger,
} from "#data/form-change-triggers";
import { Gender } from "#data/gender";
import { getMarkLuckPoints, getMarkTitle, normalizeMarkLuck, rollRandomMark, upgradeWildMark } from "#data/mark";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { getMysteryMonsterNextForm } from "#data/mystery-monster-forms";
import type { MysteryMonsterSpecies } from "#data/mystery-monster-species";
import { getNatureStatMultiplier } from "#data/nature";
import {
  CustomPokemonData,
  PokemonBattleData,
  PokemonSummonData,
  PokemonTempSummonData,
  PokemonTurnData,
  PokemonWaveData,
} from "#data/pokemon-data";
import type { SpeciesFormChange } from "#data/pokemon-forms";
import type { PokemonSpeciesForm } from "#data/pokemon-species";
import { PokemonSpecies } from "#data/pokemon-species";
import { getRandomStatus, getStatusEffectHealText, getStatusEffectOverlapText, Status } from "#data/status-effect";
import { getTerrainBlockMessage, TerrainType } from "#data/terrain";
import type { TypeDamageMultiplier } from "#data/type";
import { getTypeDamageMultiplier, getTypeRgb } from "#data/type";
import { AbilityId } from "#enums/ability-id";
import { AiType } from "#enums/ai-type";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattleSpec } from "#enums/battle-spec";
import { BattlerIndex } from "#enums/battler-index";
import { BattlerTagLapseType } from "#enums/battler-tag-lapse-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import { BerryType } from "#enums/berry-type";
import { BiomeId } from "#enums/biome-id";
import { ChallengeType } from "#enums/challenge-type";
import { Challenges } from "#enums/challenges";
import { DexAttr } from "#enums/dex-attr";
import { FieldPosition } from "#enums/field-position";
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { HitResult } from "#enums/hit-result";
import { LearnMoveSituation } from "#enums/learn-move-situation";
import { MarkId } from "#enums/mark-id";
import { ModifierTier } from "#enums/modifier-tier";
import { MoveCategory } from "#enums/move-category";
import { MoveFlags } from "#enums/move-flags";
import { MoveFlags2 } from "#enums/move-flags-2";
import { MoveId } from "#enums/move-id";
import { MoveTarget } from "#enums/move-target";
import { isIgnorePP, isVirtual, MoveUseMode } from "#enums/move-use-mode";
import { MysteryMonsterId } from "#enums/mystery-monster-id";
import { Nature } from "#enums/nature";
import { PokeballType } from "#enums/pokeball";
import { PokemonAnimType } from "#enums/pokemon-anim-type";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesFormKey } from "#enums/species-form-key";
import { SpeciesId } from "#enums/species-id";
import {
  BATTLE_STATS,
  type BattleStat,
  EFFECTIVE_STATS,
  type EffectiveStat,
  PERMANENT_STATS,
  type PermanentStat,
  Stat,
} from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { SwitchType } from "#enums/switch-type";
import { TrainerCardId } from "#enums/trainer-card-id";
import type { TrainerSlot } from "#enums/trainer-slot";
import { UiMode } from "#enums/ui-mode";
import { WeatherType } from "#enums/weather-type";
import { doShinySparkleAnim } from "#field/anims";
import {
  AbilityGuardItemModifier,
  AdaptabilityItemModifier,
  AromaIncenseItemModifier,
  ArrowMoveModifier,
  AtkStatModifier,
  BallBombMoveModifier,
  BeakMoveModifier,
  BeamMoveModifier,
  BerryModifier,
  BitingMoveModifier,
  BlockCritItemModifier,
  BoomerangMoveModifier,
  CategoryPowerBoostModifier,
  ClawMoveModifier,
  CritBoosterModifier,
  CritDamageBoostModifier,
  DanceMoveModifier,
  DashMoveModifier,
  DrainMoveModifier,
  DrillMoveModifier,
  EnemyDamageBoosterModifier,
  EnemyDamageReducerModifier,
  EnemyFusionChanceModifier,
  EvoTrackerModifier,
  ExclusiveZMoveAccessModifier,
  GenericZMoveAccessModifier,
  GoldenBodyItemModifier,
  GuaranteedSurviveDamageModifier,
  HammerMoveModifier,
  HeadMoveModifier,
  HiddenAbilityRateBoosterModifier,
  HornMoveModifier,
  IgnoreContactItemModifier,
  IgnoreTypeImmunityModifier,
  KickMoveModifier,
  LegendPlateModifier,
  LightMoveModifier,
  MarkRateBoosterModifier,
  MovePowerBoostItemModifier,
  NotEffectiveBoostModifier,
  PinchMoveModifier,
  PokemonBaseStatFlatModifier,
  PokemonBaseStatTotalModifier,
  PokemonDefensiveStatModifier,
  PokemonExpBoosterModifier,
  PokemonFriendshipBoosterModifier,
  PokemonHeldItemModifier,
  PokemonIncrementingStatModifier,
  PokemonMultiHitModifier,
  PokemonNatureWeightModifier,
  PowerUpDiskModifier,
  PreserveItemModifier,
  PreventPriorityMoveItemModifier,
  PulseMoveModifier,
  PunchingGloveModifier,
  SheerForceItemModifier,
  ShinyRateBoosterModifier,
  SlicingMoveModifier,
  SoundMoveModifier,
  SpAtkStatModifier,
  SpearMoveModifier,
  SpeciesStatBoosterModifier,
  SpeedStatModifier,
  SpinMoveModifier,
  StackingPowerBoosterModifier,
  StackingRiskyPowerBoosterModifier,
  StatBoosterModifier,
  StatusBoostItemModifier,
  SturdyMealModifier,
  SturdystoneItemModifier,
  SuperEffectiveBoosterModifier,
  SurviveDamageModifier,
  TailMoveModifier,
  TempCritBoosterModifier,
  TempStatStageBoosterModifier,
  ThrowMoveModifier,
  TypeImmunityModifier,
  UltraBeadModifier,
  UnawareItemModifier,
  UrshifuGloveAbilityBypassModifier,
  WeaknessTypeModifier,
  WheelMoveModifier,
  WhipMoveModifier,
  WindMoveModifier,
  WingMoveModifier,
  WishingStarModifier,
} from "#modifiers/modifier";
import { applyMoveAttrs } from "#moves/apply-attrs";
import type { Move } from "#moves/move";
import { getMoveTargets, isDualRinkConverted, isSpreadMove } from "#moves/move-utils";
import { PokemonMove } from "#moves/pokemon-move";
import { recordRecycleSnapshot } from "#moves/recycle-snapshot";
import { loadMoveAnimations } from "#sprites/pokemon-asset-loader";
import type { Variant } from "#sprites/variant";
import { populateVariantColors, variantColorCache } from "#sprites/variant";
import { achvs } from "#system/achv";
import { companionManager } from "#system/companion-manager";
import type { PokemonData } from "#system/pokemon-data";
import { RibbonData } from "#system/ribbons/ribbon-data";
import { awardRibbonsToSpeciesLine } from "#system/ribbons/ribbon-methods";
import { trainerCardManager } from "#system/trainer-card-manager";
import { applyKnowhowAttrs } from "#trainers/trainer-knowhow/apply-knowhow-attrs";
import { KnowhowStatMultiplierAttr } from "#trainers/trainer-knowhow/knowhow-attrs";
import type { AbAttrMap, AbAttrString, TypeMultiplierAbAttrParams } from "#types/ability-types";
import type { DamageCalculationResult, DamageResult } from "#types/damage-result";
import type { IllusionData } from "#types/illusion-data";
import type { StarterMoveset } from "#types/save-data";
import type { TurnMove } from "#types/turn-move";
import { BattleInfo } from "#ui/battle-info";
import { EnemyBattleInfo } from "#ui/enemy-battle-info";
import type { PartyOption } from "#ui/party-ui-handler";
import { PartyUiHandler, PartyUiMode } from "#ui/party-ui-handler";
import { PlayerBattleInfo } from "#ui/player-battle-info";
import { coerceArray } from "#utils/array";
import { applyChallenges } from "#utils/challenge-utils";
import {
  BooleanHolder,
  deltaRgb,
  fixedInt,
  getIvsFromId,
  isBetween,
  NumberHolder,
  randSeedFloat,
  randSeedInt,
  randSeedIntRange,
  randSeedItem,
  rgbaToInt,
  rgbHexToRgba,
  rgbToHsv,
  toDmgValue,
} from "#utils/common";
import { getEnumValues, isMaxPokemon } from "#utils/enums";
import { areAllies, getFusedSpeciesName, getPokemonSpecies, getPokemonSpeciesForm } from "#utils/pokemon-utils";
import { toCamelCase } from "#utils/strings";
import { argbFromRgba, QuantizerCelebi, rgbaFromArgb } from "@material/material-color-utilities";
import i18next from "i18next";
import Phaser from "phaser";
import SoundFade from "phaser3-rex-plugins/plugins/soundfade";

/** Base typeclass for damage parameter methods, used for DRY */
type damageParams = {
  /** The attacking {@linkcode Pokemon} */
  source: Pokemon;
  /** The move used in the attack */
  move: Move;
  /** The move's {@linkcode MoveCategory} after variable-category effects are applied */
  moveCategory: MoveCategory;
  /** If `true`, ignores this Pokemon's defensive ability effects */
  ignoreAbility?: boolean;
  /** If `true`, ignores the attacking Pokemon's ability effects */
  ignoreSourceAbility?: boolean;
  /** If `true`, ignores the ally Pokemon's ability effects */
  ignoreAllyAbility?: boolean;
  /** If `true`, ignores the ability effects of the attacking pokemon's ally */
  ignoreSourceAllyAbility?: boolean;
  /** If `true`, calculates damage for a critical hit */
  isCritical?: boolean;
  /** If `true`, suppresses changes to game state during the calculation */
  simulated?: boolean;
  /** If defined, used in place of calculated effectiveness values */
  effectiveness?: number;
};

/** Type for the parameters of {@linkcode Pokemon#getBaseDamage | getBaseDamage} */
type getBaseDamageParams = Omit<damageParams, "effectiveness">;

/** Type for the parameters of {@linkcode Pokemon#getAttackDamage | getAttackDamage} */
type getAttackDamageParams = Omit<damageParams, "moveCategory">;

function clampNumber(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function wonderRoomInvertPower(rawPower: number): number {
  const MIN = 20;
  const MAX = 150;

  const p = Math.max(MIN, Math.min(MAX, Math.round(rawPower)));
  return MIN + (MAX - p);
}

/** Scoped to the runner and enemy attacks; turnData is reset each turn. */
function isFailedRunTargetOf(target: Pokemon, source: Pokemon): boolean {
  return target.turnData?.failedRunAway === true && target.isPlayer() && source.isEnemy();
}

export abstract class Pokemon extends Phaser.GameObjects.Container {
  /**
   * This pokemon's {@link https://bulbapedia.bulbagarden.net/wiki/Personality_value | Personality value/PID},
   * used to determine various parameters of this Pokemon.
   * Represented as a random 32-bit unsigned integer.
   * TODO: Stop treating this like a unique ID and stop treating 0 as no pokemon
   */
  public id: number;
  public captureFailures = 0;
  /**
   * The Pokemon's current nickname, or `undefined` if it currently lacks one.
   * If omitted, references to this should refer to the default name for this Pokemon's species.
   */
  public nickname?: string;
  public species: PokemonSpecies;
  public formIndex: number;
  public abilityIndex: number;
  public passive: boolean;
  public passiveIndex = 0;
  public shiny: boolean;
  public variant: Variant;
  public mark: MarkId;
  /** Independent primary-component mark luck. Undefined for old saves / new wild rolls. */
  public markLuck?: number;
  public pokeball: PokeballType;
  protected battleInfo: BattleInfo;
  public level: number;
  public exp: number;
  public levelExp: number;
  public gender: Gender;
  public hp: number;
  public hpVersion = 0;
  public stats: number[];
  public ivs: number[];
  public evs: number[];
  /** 특수 개체 전용 종족값. 없으면 원래 종족값을 사용 */
  public customBaseStats?: number[];

  public nature: Nature;
  public moveset: PokemonMove[];
  /**
   * This Pokemon's current {@link https://m.bulbapedia.bulbagarden.net/wiki/Status_condition#Non-volatile_status | non-volatile status condition},
   * or `null` if none exist.
   * @todo Make private
   */
  public status: Status | null;
  public friendship: number;
  public metLevel: number;
  public metBiome: BiomeId | -1;
  public metSpecies: SpeciesId;
  public metWave: number;
  public luck: number;
  public pauseEvolutions: boolean;
  public pauseLearningMoves = false;
  public pokerus: boolean;
  public switchOutStatus = false;
  public evoCounter: number;
  public teraType: PokemonType;
  public isTerastallized: boolean;
  public stellarTypesBoosted: PokemonType[];
  public rolloutUsedCount?: number;

  /** Auto Magic stays active for this Pokemon until it actually faints. */
  public autoMagicianActive = false;

  public fusionSpecies: PokemonSpecies | null;
  public fusionFormIndex: number;
  public fusionAbilityIndex: number;
  public fusionShiny: boolean;
  public fusionVariant: Variant;
  public fusionGender: Gender;
  public fusionLuck: number;
  /** Mark of the second fusion component; kept separately from the primary mark. */
  public fusionMark: MarkId = MarkId.NONE;
  /** Independent secondary-component score, never the sum of both components. */
  public fusionMarkLuck?: number;
  public fusionCustomPokemonData: CustomPokemonData | null;
  public fusionTeraType: PokemonType;

  public customPokemonData: CustomPokemonData = new CustomPokemonData();

  /* Pokemon data types, in vaguely decreasing order of precedence */

  /**
   * Data that resets only on *battle* end (hit count, harvest berries, etc.)
   * Kept between waves.
   */
  public battleData: PokemonBattleData = new PokemonBattleData();
  /** Data that resets on switch or battle end (stat stages, battler tags, etc.) */
  public summonData: PokemonSummonData = new PokemonSummonData();
  /** Similar to {@linkcode PokemonSummonData}, but is reset on reload (not saved to file). */
  public tempSummonData: PokemonTempSummonData = new PokemonTempSummonData();
  /** Wave data correponding to moves/ability information revealed */
  public waveData: PokemonWaveData = new PokemonWaveData();
  /** Per-turn data like hit count & flinch tracking */
  public turnData: PokemonTurnData = new PokemonTurnData();

  /** Used by Mystery Encounters to execute pokemon-specific logic (such as stat boosts) at start of battle */
  public mysteryEncounterBattleEffects?: (pokemon: Pokemon) => void;

  public fieldPosition: FieldPosition;

  public maskEnabled: boolean;
  public maskSprite: Phaser.GameObjects.Sprite | null;

  public usedTMs: MoveId[];
  public usedTRs: MoveId[];
  public usedZMoves: MoveId[];

  private shinySparkle: Phaser.GameObjects.Sprite;

  // TODO: Rework this eventually
  constructor(
    x: number,
    y: number,
    species: PokemonSpecies,
    level: number,
    abilityIndex?: number,
    formIndex?: number,
    gender?: Gender,
    shiny?: boolean,
    variant?: Variant,
    ivs?: number[],
    nature?: Nature,
    dataSource?: Pokemon | PokemonData,
    skipEnemyFusion = false,
    rollWildMark = false,
  ) {
    super(globalScene, x, y);

    if (!species.isObtainable() && this.isPlayer()) {
      throw `Cannot create a player Pokemon for species "${species.getName(formIndex)}"`;
    }

    this.species = species;
    this.pokeball = dataSource?.pokeball || PokeballType.POKEBALL;
    this.level = level;

    this.abilityIndex = abilityIndex ?? this.generateAbilityIndex();

    if (formIndex !== undefined) {
      this.formIndex = formIndex;
    }
    if (gender !== undefined) {
      this.gender = gender;
    }
    if (shiny !== undefined) {
      this.shiny = shiny;
    }
    if (variant !== undefined) {
      this.variant = variant;
    }
    this.exp = dataSource?.exp || getLevelTotalExp(this.level, species.growthRate);
    this.levelExp = dataSource?.levelExp || 0;

    if (dataSource) {
      this.id = dataSource.id;
      // Actual save restoration can reveal older duplicate IDs. Do not remap
      // them here because modifier ownership is serialized by ID.
      if (!(dataSource instanceof Pokemon)) {
        const existingParty = this.isPlayer()
          ? [...(globalScene.getPlayerParty() ?? []), ...(globalScene.getCompanionParty() ?? [])]
          : (globalScene.getEnemyParty() ?? []);
        if (existingParty.some(pokemon => pokemon?.id === this.id)) {
          console.error("[POKEMON_ID_COLLISION_SAVED]", { id: this.id, species: this.species.speciesId });
        }
      }
      this.captureFailures = Math.max(0, Math.min(3, Number(dataSource.captureFailures) || 0));
      this.hp = dataSource.hp;
      this.stats = dataSource.stats;
      this.ivs = dataSource.ivs;
      this.evs = Array.isArray(dataSource.evs)
        ? Array.from({ length: 6 }, (_, s) => Math.max(0, Math.min(255, Math.floor(dataSource.evs[s] ?? 0))))
        : [0, 0, 0, 0, 0, 0];
      this.passive = !!dataSource.passive;
      this.passiveIndex = dataSource.passiveIndex ?? 0;
      if (this.variant === undefined) {
        this.variant = this.shiny ? this.generateShinyVariant() : 0;
      }
      this.mark = dataSource.mark ?? MarkId.NONE;
      this.markLuck =
        dataSource instanceof Pokemon ? dataSource.getPrimaryMarkLuck() : normalizeMarkLuck(dataSource.markLuck);
      this.nature = dataSource.nature || (0 as Nature);
      this.nickname = dataSource.nickname;
      this.moveset = dataSource.moveset;
      this.status = dataSource.status!; // TODO: is this bang correct?
      const sameSide = (dataSource instanceof Pokemon ? dataSource.isPlayer() : dataSource.player) === this.isPlayer();
      this.autoMagicianActive =
        sameSide && dataSource.autoMagicianActive === true && this.hp > 0 && this.status?.effect !== StatusEffect.FAINT;
      this.friendship = dataSource.friendship ?? this.species.baseFriendship;
      this.metLevel = dataSource.metLevel || 5;
      this.luck = dataSource.luck;
      this.metBiome = dataSource.metBiome;
      this.metSpecies =
        dataSource.metSpecies ?? (this.metBiome !== -1 ? this.species.speciesId : this.species.getRootSpeciesId(true));
      this.metWave = dataSource.metWave ?? (this.metBiome === -1 ? -1 : 0);
      this.pauseEvolutions = dataSource.pauseEvolutions;
      this.pauseLearningMoves = "pauseLearningMoves" in dataSource ? !!dataSource.pauseLearningMoves : false;
      this.pokerus = !!dataSource.pokerus;
      this.fusionSpecies =
        dataSource.fusionSpecies instanceof PokemonSpecies
          ? dataSource.fusionSpecies
          : dataSource.fusionSpecies
            ? getPokemonSpecies(dataSource.fusionSpecies)
            : null;
      this.fusionFormIndex = dataSource.fusionFormIndex;
      this.fusionAbilityIndex = dataSource.fusionAbilityIndex;
      this.fusionShiny = dataSource.fusionShiny;
      this.fusionVariant = dataSource.fusionVariant || 0;
      this.fusionGender = dataSource.fusionGender;
      this.fusionLuck = dataSource.fusionLuck;
      this.fusionMark = this.fusionSpecies ? (dataSource.fusionMark ?? MarkId.NONE) : MarkId.NONE;
      this.fusionMarkLuck = this.fusionSpecies
        ? dataSource instanceof Pokemon
          ? dataSource.getFusionMarkLuck()
          : normalizeMarkLuck(dataSource.fusionMarkLuck)
        : 0;
      this.fusionCustomPokemonData = dataSource.fusionCustomPokemonData;
      this.fusionTeraType = dataSource.fusionTeraType;
      this.usedTMs = dataSource.usedTMs ?? [];
      this.usedTRs = dataSource.usedTRs ?? [];
      this.usedZMoves = dataSource.usedZMoves ?? [];
      this.customPokemonData = new CustomPokemonData(dataSource.customPokemonData);
      this.teraType = dataSource.teraType;
      this.isTerastallized = dataSource.isTerastallized;
      this.stellarTypesBoosted = dataSource.stellarTypesBoosted ?? [];
    } else {
      const generatedId = randSeedInt(4294967296);
      // Held modifiers use an instance ID, never a party slot or species ID.
      // Resolve collisions with already-created battlers without drawing extra
      // seeded random numbers. Existing saves and evolution/capture copies keep
      // their original IDs.
      const occupiedIds = new Set([
        ...(globalScene.getPlayerParty() ?? []),
        ...(globalScene.getCompanionParty() ?? []),
        ...(globalScene.getEnemyParty() ?? []),
      ].filter(pokemon => !!pokemon).map(pokemon => pokemon.id));
      this.id = generatedId;
      while (occupiedIds.has(this.id)) {
        this.id = (this.id + 1) >>> 0;
      }
      if (generatedId !== this.id) {
        console.warn("[POKEMON_ID_COLLISION_PREVENTED]", { generatedId, assignedId: this.id });
      }
      this.ivs = ivs || getIvsFromId(this.id);
      this.evs = [0, 0, 0, 0, 0, 0];

      if (this.gender === undefined) {
        this.gender = this.species.generateGender();
      }

      if (this.formIndex === undefined) {
        this.formIndex = globalScene.getSpeciesFormIndex(species, this.gender, this.nature, this.isPlayer());
      }

      if (this.shiny === undefined) {
        this.trySetShiny();
      }

      if (this.variant === undefined) {
        this.variant = this.shiny ? this.generateShinyVariant() : 0;
      }

      // EnemyPokemon.trainerSlot is assigned only after super() returns.
      if (rollWildMark) {
        this.mark = this.generateMark();
      } else {
        this.mark = MarkId.NONE;
      }

      if (nature !== undefined) {
        this.setNature(nature);
      } else {
        this.generateNature();
      }

      this.friendship = species.baseFriendship;
      this.metLevel = level;
      this.metBiome = globalScene.currentBattle ? globalScene.arena.biomeType : -1;
      this.metSpecies = species.speciesId;
      this.metWave = globalScene.currentBattle ? globalScene.currentBattle.waveIndex : -1;
      this.pokerus = false;

      if (level > 1 && !skipEnemyFusion) {
        const fused = new BooleanHolder(globalScene.gameMode.isSplicedOnly);

        if (!fused.value && this.isEnemy() && !this.hasTrainer()) {
          globalScene.applyModifier(EnemyFusionChanceModifier, false, fused);
        }

        if (fused.value) {
          this.calculateStats();
          this.generateFusionSpecies();
        }
      }
      this.luck = (this.shiny ? this.variant + 1 : 0) + (this.fusionShiny ? this.fusionVariant + 1 : 0);
      this.fusionLuck = this.luck;

      this.teraType = randSeedItem(this.getTypes(false, false, true));
      this.isTerastallized = false;
      this.stellarTypesBoosted = [];
    }

    this.summonData = new PokemonSummonData(dataSource?.summonData);
    this.battleData = new PokemonBattleData(dataSource?.battleData);

    this.generateName();

    if (!species.isObtainable()) {
      this.shiny = false;
    }

    if (!dataSource) {
      this.calculateStats();
    }
  }
  setAbility(ability: Ability) {
    this.customPokemonData.ability = ability.id;

    // 기존 summonData.ability 제거
    if (this.summonData?.ability) {
      delete this.summonData.ability;
    }
  }
  private _isDynamaxed = false;

  get isDynamaxed(): boolean {
    return this._isDynamaxed;
  }

  set isDynamaxed(value: boolean) {
    if (this._isDynamaxed === value) {
      return;
    }
    if (value && !tryUseTrainerGimmick(this, "max")) return;

    const prev = this._isDynamaxed;
    this._isDynamaxed = value;

    console.trace(`[isDynamaxed] ${this.name} changed from ${prev} to ${value}`);
    this.updateDynamaxVisuals(value);
  }

  isOnPlayerSide() {
    return this.isPlayer();
  }

  isOnEnemySide() {
    return !this.isPlayer();
  }

  hasModifier<T extends PokemonHeldItemModifier>(modifierClass: Constructor<T>): boolean {
    return this.getHeldItems().some(item => item instanceof modifierClass);
  }

  isGigantamaxForm(pokemon: PlayerPokemon): boolean {
    const formKey = pokemon.getFormKey();
    const result =
      formKey === SpeciesFormKey.GIGANTAMAX
      || formKey === SpeciesFormKey.GIGANTAMAX_SINGLE
      || formKey === SpeciesFormKey.GIGANTAMAX_RAPID
      || formKey === SpeciesFormKey.ETERNAMAX;
    console.log(`[isGigantamaxForm] ${pokemon.name} formKey=${formKey}, result=${result}`);

    return result;
  }

  private grantBattleRoguePoints(
    source: Pokemon | undefined,
    result: DamageResult | HitResult,
    isCritical: boolean,
    appliedDamage: number,
    isIndirectDamage: boolean,
  ): void {
    if (!source || source === this || isIndirectDamage || appliedDamage <= 0) {
      return;
    }

    let gainedRp = 0;

    if (result === HitResult.SUPER_EFFECTIVE) {
      gainedRp += 2;
    }

    if (result === HitResult.EXTREMELY_EFFECTIVE) {
      gainedRp += 5;
    }

    if (result === HitResult.NOT_VERY_EFFECTIVE) {
      gainedRp += 1;
    }

    if (result === HitResult.NO_EFFECT) {
      gainedRp += 1;
    }

    if (isCritical) {
      gainedRp += 3;
    }

    if (gainedRp > 0) {
      globalScene.gameData.addRoguePoints(gainedRp, "BATTLE");
      globalScene.updateroguePointText();
    }
  }

  private updateDynamaxVisuals(isDynamaxed: boolean): void {
    const isGmax = isMaxPokemon(this);

    const targetScale = isDynamaxed
      ? isGmax
        ? 1.5
        : 1.5 // 거다이맥스는 1.5, 일반 다이맥스는 1.75
      : 1.0;

    if (isDynamaxed && !isGmax) {
      // 다이맥스 연출 (거다이맥스는 자체 연출이 있으므로 생략)
      this.setVisible(false);

      globalScene.time.delayedCall(200, () => {
        globalScene.playSound("se/beam");
        this.setScale(0.5);
        this.setVisible(true);

        globalScene.tweens.add({
          targets: this,
          scale: targetScale,
          duration: 700,
          ease: "Sine.easeOut",
          onComplete: () => {
            globalScene.playSound("se/sparkle");
          },
        });
      });
    } else {
      // 축소 시 연출은 GMax 여부와 무관
      globalScene.tweens.add({
        targets: this,
        scale: targetScale,
        duration: 500,
        ease: "Sine.easeInOut",
      });
    }
  }

  private debugHp(tag: string) {
    const max = this.getMaxHp?.() ?? this.getStat(Stat.HP);
    if (this.hp > 0 && this.hp < max) {
      console.log(`[HP_NOT_FULL][${tag}]`, this.getName?.(), `hp=${this.hp}`, `max=${max}`);
      console.trace(`[HP_NOT_FULL_TRACE][${tag}]`);
    }
  }

  /**
   * Return the name that will be displayed when this Pokemon is sent out into battle.
   * @param useIllusion - Whether to consider this Pokemon's illusion if present; default `true`
   * @returns The name to render for this {@linkcode Pokemon}.
   */
  getNameToRender(useIllusion = true) {
    const illusion = this.summonData.illusion;
    const name = useIllusion ? (illusion?.name ?? this.name) : this.name;
    const nickname: string | undefined = useIllusion ? (illusion?.nickname ?? this.nickname) : this.nickname;

    try {
      const displayName = nickname ? decodeURIComponent(escape(atob(nickname))) : name;

      if (this.mark !== MarkId.NONE) {
        const title = getMarkTitle(this.mark);

        if (title) {
          return `${title} ${displayName}`;
        }
      }

      return displayName;
    } catch (err) {
      console.error(`Failed to decode nickname for ${name}`, err);
      return name;
    }
  }

  /**
   * Return this Pokemon's {@linkcode PokeballType}.
   * @param useIllusion - Whether to consider this Pokemon's illusion if present; default `false`
   * @returns The {@linkcode PokeballType} that will be shown when this Pokemon is sent out into battle.
   */
  getPokeball(useIllusion = false): PokeballType {
    return useIllusion ? (this.summonData.illusion?.pokeball ?? this.pokeball) : this.pokeball;
  }

  init(): void {
    this.fieldPosition = FieldPosition.CENTER;
    this.initBattleInfo();

    globalScene.fieldUI.addAt(this.battleInfo, 0);

    const getSprite = (hasShadow?: boolean) => {
      const ret = globalScene.addPokemonSprite(
        this,
        0,
        0,
        `pkmn__${this.isPlayer() ? "back__" : ""}sub`,
        undefined,
        true,
      );
      ret.setOrigin(0.5, 1);
      ret.setPipeline(globalScene.spritePipeline, {
        tone: [0.0, 0.0, 0.0, 0.0],
        hasShadow: !!hasShadow,
        teraColor: getTypeRgb(this.getTeraType()),
        isTerastallized: this.isTerastallized,
      });
      return ret;
    };

    this.setScale(this.getSpriteScale());

    const sprite = getSprite(true);
    const tintSprite = getSprite();

    tintSprite.setVisible(false);

    this.addAt(sprite, 0);
    this.addAt(tintSprite, 1);

    if (this.isShiny(true) && !this.shinySparkle) {
      this.initShinySparkle();
    }
  }

  abstract initBattleInfo(): void;

  isOnField(): boolean {
    if (!globalScene) {
      return false;
    }
    if (this.switchOutStatus) {
      return false;
    }
    return globalScene.field.getIndex(this) > -1;
  }

  /**
   * Checks if a pokemon is fainted (ie: its `hp <= 0`).
   * Usually should not be called directly in favor of calling {@linkcode isAllowedInBattle()}.
   * @param checkStatus - Whether to also check that the pokemon's status is {@linkcode StatusEffect.FAINT}; default `false`
   * @returns Whether this Pokemon is fainted, as described above.
   */
  public isFainted(): boolean {
    return this.hp <= 0 || this.status?.effect === StatusEffect.FAINT;
  }

  /**
   * Check if this pokemon is both not fainted and allowed to be used based on currently active challenges.
   * @returns Whether this Pokemon is allowed to partake in battle.
   */
  public isAllowedInBattle(): boolean {
    return !this.isFainted() && !isTrapPokemonSealed(this) && this.isAllowedInChallenge();
  }

  public mysteryMonster = false;

  public isMysteryMonster(): boolean {
    return this.mysteryMonster;
  }

  public getCustomSpriteKey(): string | null {
    return null;
  }

  /**
   * Check if this pokemon is allowed based on any active challenges.
   * Usually should not be called directly in favor of consulting {@linkcode isAllowedInBattle()}.
   * @returns Whether this Pokemon is allowed under the current challenge conditions.
   */
  public isAllowedInChallenge(): boolean {
    const challengeAllowed = new BooleanHolder(true);
    applyChallenges(ChallengeType.POKEMON_IN_BATTLE, this, challengeAllowed);
    return challengeAllowed.value;
  }

  /**
   * Checks if this {@linkcode Pokemon} is allowed in battle (ie: not fainted, and allowed under any active challenges).
   * @param onField - Whether to also check if the pokemon is currently on the field; default `false`
   * @returns Whether this pokemon is considered "active", as described above.
   * Returns `false` if there is no active {@linkcode BattleScene} or the pokemon is disallowed.
   */
  public isActive(onField = false): boolean {
    if (!globalScene) {
      return false;
    }
    return this.isAllowedInBattle() && (!onField || this.isOnField());
  }

  getDexAttr(): bigint {
    let ret = 0n;
    if (this.gender !== Gender.GENDERLESS) {
      ret |= this.gender !== Gender.FEMALE ? DexAttr.MALE : DexAttr.FEMALE;
    }
    ret |= !this.shiny ? DexAttr.NON_SHINY : DexAttr.SHINY;
    ret |= this.variant >= 2 ? DexAttr.VARIANT_3 : this.variant === 1 ? DexAttr.VARIANT_2 : DexAttr.DEFAULT_VARIANT;
    ret |= globalScene.gameData.getFormAttr(this.formIndex);
    return ret;
  }

  /**
   * Sets the Pokemon's name. Only called when loading a Pokemon so this function needs to be called when
   * initializing hardcoded Pokemon or else it will not display the form index name properly.
   * @returns n/a
   */
  generateName(): void {
    if (!this.fusionSpecies) {
      this.name = this.species.getName(this.formIndex);
      return;
    }
    this.name = getFusedSpeciesName(
      this.species.getName(this.formIndex),
      this.fusionSpecies.getName(this.fusionFormIndex),
    );
    if (this.battleInfo) {
      this.updateInfo(true);
    }
  }

  /** Generate `abilityIndex` based on species and hidden ability if not pre-defined. */
  private generateAbilityIndex(): number {
    // Roll for hidden ability chance, applying any ability charms for enemy mons
    const hiddenAbilityChance = new NumberHolder(BASE_HIDDEN_ABILITY_CHANCE);
    if (!this.hasTrainer()) {
      globalScene.applyModifiers(HiddenAbilityRateBoosterModifier, true, hiddenAbilityChance);
    }

    // If the roll succeeded and we have one, use HA; otherwise pick a random ability
    const hasHiddenAbility = !randSeedInt(hiddenAbilityChance.value);
    if (this.species.abilityHidden && hasHiddenAbility) {
      return 2;
    }

    // only use random ability if species has a second ability
    return this.species.ability2 !== this.species.ability1 ? randSeedInt(2) : 0;
  }

  // Pokemon.ts
  private __hpTraceInstalled = false;

  enableHpTraceOnce() {
    const self: any = this;

    if (self.__hpTraceInstalled) {
      return;
    }
    self.__hpTraceInstalled = true;

    let _hp = self.hp;

    Object.defineProperty(self, "hp", {
      get() {
        return _hp;
      },
      set(v: number) {
        const max = self.getMaxHp?.() ?? self.getStat?.(Stat.HP);

        // ✅ "부활처럼 보이는 순간" (0 -> 양수)
        if (_hp === 0 && v > 0) {
          console.trace("[HP_REVIVE_LIKE]", self.getName?.(), {
            from: _hp,
            to: v,
            max,
            status: self.status?.effect,
            phase: globalScene?.phaseManager?.getCurrentPhase?.()?.phaseName,
          });
        }

        // ✅ "풀피로 튀는 순간"
        if (max != null && max > 0 && v === max && _hp !== v) {
          console.trace("[HP_SET_TO_MAX]", self.getName?.(), {
            from: _hp,
            to: v,
            max,
            status: self.status?.effect,
            phase: globalScene?.phaseManager?.getCurrentPhase?.()?.phaseName,
          });
        }

        _hp = v;
      },
      configurable: true,
    });
  }

  private generateMark(): MarkId {
    const markRateMultiplier = new NumberHolder(1);

    globalScene.applyModifiers(MarkRateBoosterModifier, true, markRateMultiplier);

    return rollRandomMark(Math.max(1, markRateMultiplier.value));
  }

  /**
   * Set this pokemon's illusion to the data of the given pokemon.
   *
   * @remarks
   * When setting the illusion of a wild pokemon, a {@linkcode PokemonSpecies} is generally passed.
   * When setting the illusion of a pokemon in this way, the fields required by illusion data
   * but missing from `PokemonSpecies` are set as follows
   * - `pokeball` and `nickname` are both inherited from this pokemon
   * - `shiny` will always be set if this pokemon OR its fusion is shiny
   * - `variant` will always be 0
   * - Fields related to fusion will be set to `undefined` or `0` as appropriate
   * - The gender is set to be the same as this pokemon, if it is compatible with the provided pokemon.
   *   - If the provided pokemon can only ever exist as one gender, it is always that gender
   *   - If this pokemon is genderless but the provided pokemon isn't, then a gender roll is done based on this
   *     pokemon's ID
   */
  setIllusion(pokemon: Pokemon | PokemonSpecies): boolean {
    // 미스터리몬스터는 일루전을 사용할 수 없음
    if (this.isMysteryMonster()) {
      return false;
    }

    // 미스터리몬스터를 일루전 대상으로 사용할 수도 없음
    if (pokemon instanceof Pokemon && pokemon.isMysteryMonster()) {
      return false;
    }

    this.breakIllusion();

    if (pokemon instanceof Pokemon) {
      const speciesId = pokemon.species.speciesId;

      this.summonData.illusion = {
        name: pokemon.name,
        nickname: pokemon.nickname,
        shiny: pokemon.shiny,
        variant: pokemon.variant,
        fusionShiny: pokemon.fusionShiny,
        fusionVariant: pokemon.fusionVariant,
        species: speciesId,
        formIndex: pokemon.formIndex,
        gender: pokemon.gender,
        pokeball: pokemon.pokeball,
        fusionFormIndex: pokemon.fusionFormIndex,
        fusionSpecies: pokemon.fusionSpecies || undefined,
        fusionGender: pokemon.fusionGender,
      };

      if (pokemon.shiny || pokemon.fusionShiny) {
        this.initShinySparkle();
      }
    } else {
      // Correct the gender in case the illusioned species has a gender incompatible with this pokemon
      let gender = this.gender;
      switch (pokemon.malePercent) {
        case null:
          gender = Gender.GENDERLESS;
          break;
        case 0:
          gender = Gender.FEMALE;
          break;
        case 100:
          gender = Gender.MALE;
          break;
        default:
          gender = (this.id % 256) * 0.390625 < pokemon.malePercent ? Gender.MALE : Gender.FEMALE;
      }
      /*
      TODO: Allow setting `variant` to something other than 0, which would require first loading the
      assets for the provided species, as its entry would otherwise not
      be guaranteed to exist in the `variantData` map. But this would prevent `summonData` from being populated
      until the assets are loaded, which would cause issues as this method cannot be easily promisified.
      */
      this.summonData.illusion = {
        fusionShiny: false,
        fusionVariant: 0,
        shiny: this.shiny || this.fusionShiny,
        variant: 0,
        nickname: this.nickname,
        name: pokemon.name,
        species: pokemon.speciesId,
        formIndex: pokemon.formIndex,
        gender,
        pokeball: this.pokeball,
      };

      if (this.shiny || this.fusionShiny) {
        this.initShinySparkle();
      }
    }
    this.loadAssets(false, true).then(() => this.playAnim());
    this.updateInfo();
    return true;
  }

  /**
   * Break the illusion of this pokemon, if it has an active illusion.
   * @returns Whether an illusion was broken.
   */
  breakIllusion(): boolean {
    if (!this.summonData.illusion) {
      return false;
    }
    this.summonData.illusion = null;
    if (this.isOnField()) {
      globalScene.playSound("PRSFX- Transform");
    }
    if (this.shiny) {
      this.initShinySparkle();
    }
    this.loadAssets(false).then(() => this.playAnim());
    this.updateInfo(true);
    return true;
  }

  abstract isPlayer(): this is PlayerPokemon;

  abstract isEnemy(): this is EnemyPokemon;

  abstract hasTrainer(): boolean;

  abstract getFieldIndex(): number;

  abstract getBattlerIndex(): BattlerIndex;

  /**
   * Phase에서 이 포켓몬을 식별할 때 사용할 키.
   * 필드 위라면 기존 BattlerIndex,
   * 필드 밖이라면 고유 Pokemon ID를 사용한다.
   */
  public getPhaseKey(): BattlerIndex | number {
    return this.isOnField() ? this.getBattlerIndex() : this.id;
  }

  /**
   * Load all assets needed for this Pokemon's use in battle
   * @param ignoreOverride - Whether to ignore overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `true`
   * @param useIllusion - Whether to consider this pokemon's active illusion; default `false`
   * @returns A promise that resolves once all the corresponding assets have been loaded.
   */
  async loadAssets(ignoreOverride = true, useIllusion = false): Promise<void> {
    /** Promises that are loading assets and can be run concurrently. */
    const loadPromises: Promise<void>[] = [];
    // Assets for moves
    loadPromises.push(loadMoveAnimations(this.getMoveset().map(m => m.getMove().id)));

    /** alias for `this.summonData.illusion`; bangs on this are safe when guarded with `useIllusion` being true   */
    const illusion = this.summonData.illusion;
    useIllusion = useIllusion && !!illusion;

    // Load the assets for the species form
    const formIndex = useIllusion ? illusion!.formIndex : this.formIndex;
    loadPromises.push(
      this.getSpeciesForm(false, useIllusion).loadAssets(
        this.getGender(useIllusion) === Gender.FEMALE,
        formIndex,
        this.isShiny(useIllusion),
        this.getVariant(useIllusion),
      ),
    );

    if (this.isPlayer() || this.getFusionSpeciesForm(false, useIllusion)) {
      globalScene.loadPokemonAtlas(
        this.getBattleSpriteKey(true, ignoreOverride),
        this.getBattleSpriteAtlasPath(true, ignoreOverride),
      );
    }
    if (this.getFusionSpeciesForm()) {
      const { fusionFormIndex, fusionShiny, fusionVariant } = useIllusion ? illusion! : this;
      loadPromises.push(
        this.getFusionSpeciesForm(false, useIllusion).loadAssets(
          this.getFusionGender(false, useIllusion) === Gender.FEMALE,
          fusionFormIndex,
          fusionShiny,
          fusionVariant,
        ),
      );
      globalScene.loadPokemonAtlas(
        this.getFusionBattleSpriteKey(true, ignoreOverride),
        this.getFusionBattleSpriteAtlasPath(true, ignoreOverride),
      );
    }

    if (this.isShiny(true)) {
      loadPromises.push(populateVariantColors(this, false, ignoreOverride));
      if (this.isPlayer()) {
        loadPromises.push(populateVariantColors(this, true, ignoreOverride));
      }
    }

    await Promise.allSettled(loadPromises);

    // This must be initiated before we queue loading, otherwise the load could have finished before
    // we reach the line of code that adds the listener, causing a deadlock.
    const waitOnLoadPromise = new Promise<void>(resolve =>
      globalScene.load.once(Phaser.Loader.Events.COMPLETE, resolve),
    );

    if (!globalScene.load.isLoading()) {
      globalScene.load.start();
    }

    // Wait for the assets we queued to load to finish loading, then...
    // See https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises#creating_a_promise_around_an_old_callback_api
    await waitOnLoadPromise;

    // With the sprites loaded, generate the animation frame information
    if (this.isPlayer()) {
      const originalWarn = console.warn;
      // Ignore warnings for missing frames, because there will be a lot
      console.warn = () => {};
      const battleSpriteKey = this.getBattleSpriteKey(this.isPlayer(), ignoreOverride);
      const battleFrameNames = globalScene.anims.generateFrameNames(battleSpriteKey, {
        zeroPad: 4,
        suffix: ".png",
        start: 1,
        end: 400,
      });
      console.warn = originalWarn;
      if (!globalScene.anims.exists(battleSpriteKey)) {
        globalScene.anims.create({
          key: battleSpriteKey,
          frames: battleFrameNames,
          frameRate: 10,
          repeat: -1,
        });
      }
    }
    // With everything loaded, now begin playing the animation.
    this.playAnim();

    // update the fusion palette
    this.updateFusionPalette();
    if (this.summonData.speciesForm) {
      this.updateFusionPalette(true);
    }
  }

  /**
   * Gracefully handle errors loading a variant sprite. Log if it fails and attempt to fall back on
   * non-experimental sprites before giving up.
   *
   * @param cacheKey the cache key for the variant color sprite
   * @param attemptedSpritePath the sprite path that failed to load
   * @param useExpSprite was the attempted sprite experimental
   * @param battleSpritePath the filename of the sprite
   * @param optionalParams any additional params to log
   */
  async fallbackVariantColor(
    cacheKey: string,
    attemptedSpritePath: string,
    useExpSprite: boolean,
    battleSpritePath: string,
    ...optionalParams: any[]
  ) {
    console.warn(`Could not load ${attemptedSpritePath}!`, ...optionalParams);
    if (useExpSprite) {
      await this.populateVariantColorCache(cacheKey, false, battleSpritePath);
    }
  }

  /**
   * Attempt to process variant sprite color caches.
   * @param cacheKey - the cache key for the variant color sprite
   * @param useExpSprite - Whether experimental sprites should be used if present
   * @param battleSpritePath - the filename of the sprite
   */
  async populateVariantColorCache(cacheKey: string, useExpSprite: boolean, battleSpritePath: string) {
    const spritePath = `./images/pokemon/variant/${useExpSprite ? "exp/" : ""}${battleSpritePath}.json`;
    return globalScene
      .cachedFetch(spritePath)
      .then(res => {
        // Prevent the JSON from processing if it failed to load
        if (!res.ok) {
          return this.fallbackVariantColor(
            cacheKey,
            res.url,
            useExpSprite,
            battleSpritePath,
            res.status,
            res.statusText,
          );
        }
        return res.json();
      })
      .catch(error => {
        return this.fallbackVariantColor(cacheKey, spritePath, useExpSprite, battleSpritePath, error);
      })
      .then(c => {
        if (c != null) {
          variantColorCache[cacheKey] = c;
        }
      });
  }

  getFormKey(): string {
    if (this.species.forms.length === 0 || this.species.forms.length <= this.formIndex) {
      return "";
    }
    return this.species.forms[this.formIndex].formKey;
  }

  getFusionFormKey(): string | null {
    if (!this.fusionSpecies) {
      return null;
    }
    if (this.fusionSpecies.forms.length === 0 || this.fusionSpecies.forms.length <= this.fusionFormIndex) {
      return "";
    }
    return this.fusionSpecies.forms[this.fusionFormIndex].formKey;
  }

  // TODO: Add more documentation for all these attributes.
  // They may be all similar, but what each one actually _does_ is quite unclear at first glance

  getSpriteAtlasPath(ignoreOverride = false): string {
    const spriteId = this.getSpriteId(ignoreOverride).replace(/_{2}/g, "/");

    return `${/_[1-3]$/.test(spriteId) ? "variant/" : ""}${spriteId}`;
  }

  getBattleSpriteAtlasPath(back?: boolean, ignoreOverride?: boolean): string {
    const spriteId = this.getBattleSpriteId(back, ignoreOverride).replace(/_{2}/g, "/");
    return `${/_[1-3]$/.test(spriteId) ? "variant/" : ""}${spriteId}`;
  }

  getSpriteId(ignoreOverride?: boolean): string {
    const formIndex = this.summonData.illusion?.formIndex ?? this.formIndex;
    return this.getSpeciesForm(ignoreOverride, true).getSpriteId(
      this.getGender(ignoreOverride, true) === Gender.FEMALE,
      formIndex,
      this.shiny,
      this.variant,
    );
  }

  getBattleSpriteId(back?: boolean, ignoreOverride?: boolean): string {
    if (back === undefined) {
      back = this.isPlayer();
    }

    const formIndex = this.summonData.illusion?.formIndex ?? this.formIndex;

    return this.getSpeciesForm(ignoreOverride, true).getSpriteId(
      this.getGender(ignoreOverride, true) === Gender.FEMALE,
      formIndex,
      this.shiny,
      this.variant,
      back,
    );
  }

  getSpriteKey(ignoreOverride?: boolean): string {
    return this.getSpeciesForm(ignoreOverride, false).getSpriteKey(
      this.getGender(ignoreOverride) === Gender.FEMALE,
      this.formIndex,
      this.isShiny(false),
      this.getVariant(false),
    );
  }

  getBattleSpriteKey(back?: boolean, ignoreOverride?: boolean): string {
    if ((this as any).isPracticeDummy) {
      return "pkmn__sub";
    }

    return `pkmn__${this.getBattleSpriteId(back, ignoreOverride)}`;
  }

  getFusionSpriteId(ignoreOverride?: boolean): string {
    const fusionFormIndex = this.summonData.illusion?.fusionFormIndex ?? this.fusionFormIndex;
    return this.getFusionSpeciesForm(ignoreOverride, true).getSpriteId(
      this.getFusionGender(ignoreOverride, true) === Gender.FEMALE,
      fusionFormIndex,
      this.fusionShiny,
      this.fusionVariant,
    );
  }

  getFusionBattleSpriteId(back?: boolean, ignoreOverride?: boolean): string {
    if (back === undefined) {
      back = this.isPlayer();
    }

    const fusionFormIndex = this.summonData.illusion?.fusionFormIndex ?? this.fusionFormIndex;

    return this.getFusionSpeciesForm(ignoreOverride, true).getSpriteId(
      this.getFusionGender(ignoreOverride, true) === Gender.FEMALE,
      fusionFormIndex,
      this.fusionShiny,
      this.fusionVariant,
      back,
    );
  }

  getFusionBattleSpriteKey(back?: boolean, ignoreOverride?: boolean): string {
    return `pkmn__${this.getFusionBattleSpriteId(back, ignoreOverride)}`;
  }

  getFusionBattleSpriteAtlasPath(back?: boolean, ignoreOverride?: boolean): string {
    const spriteId = this.getFusionBattleSpriteId(back, ignoreOverride).replace(/_{2}/g, "/");
    return `${/_[1-3]$/.test(spriteId) ? "variant/" : ""}${spriteId}`;
  }

  getIconAtlasKey(ignoreOverride = false, useIllusion = true): string {
    const illusion = this.summonData.illusion;
    const { formIndex, variant } = useIllusion && illusion ? illusion : this;
    return this.getSpeciesForm(ignoreOverride, useIllusion).getIconAtlasKey(
      formIndex,
      this.isBaseShiny(useIllusion),
      variant,
    );
  }

  getFusionIconAtlasKey(ignoreOverride = false, useIllusion = true): string {
    const illusion = this.summonData.illusion;
    const { fusionFormIndex, fusionVariant } = useIllusion && illusion ? illusion : this;
    return this.getFusionSpeciesForm(ignoreOverride, useIllusion).getIconAtlasKey(
      fusionFormIndex,
      this.isFusionShiny(),
      fusionVariant,
    );
  }

  getIconId(ignoreOverride?: boolean, useIllusion = false): string {
    const illusion = this.summonData.illusion;
    const { formIndex, variant } = useIllusion && illusion ? illusion : this;
    return this.getSpeciesForm(ignoreOverride, useIllusion).getIconId(
      this.getGender(ignoreOverride, useIllusion) === Gender.FEMALE,
      formIndex,
      this.isBaseShiny(),
      variant,
    );
  }

  getFusionIconId(ignoreOverride?: boolean, useIllusion = true): string {
    const illusion = this.summonData.illusion;
    const { fusionFormIndex, fusionVariant } = useIllusion && illusion ? illusion : this;
    return this.getFusionSpeciesForm(ignoreOverride, useIllusion).getIconId(
      this.getFusionGender(ignoreOverride, useIllusion) === Gender.FEMALE,
      fusionFormIndex,
      this.isFusionShiny(),
      fusionVariant,
    );
  }

  /**
   * Return this Pokemon's {@linkcode PokemonSpeciesForm | SpeciesForm}.
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * and overrides `useIllusion`.
   * @param useIllusion - Whether to consider this Pokemon's illusion if present; default `false`.
   * @returns This Pokemon's {@linkcode PokemonSpeciesForm}.
   */
  getSpeciesForm(ignoreOverride = false, useIllusion = false): PokemonSpeciesForm {
    if (!ignoreOverride && this.summonData.speciesForm) {
      return this.summonData.speciesForm;
    }

    const species: PokemonSpecies =
      useIllusion && this.summonData.illusion ? getPokemonSpecies(this.summonData.illusion.species) : this.species;
    const formIndex = useIllusion && this.summonData.illusion ? this.summonData.illusion.formIndex : this.formIndex;

    if (species.forms && species.forms.length > 0) {
      return species.forms[formIndex];
    }

    return species;
  }

  /**
   * Getter function that returns whether this {@linkcode Pokemon} is currently transformed into another one
   * (such as by the effects of {@linkcode MoveId.TRANSFORM} or {@linkcode AbilityId.IMPOSTER}.
   * @returns Whether this Pokemon is currently transformed.
   */
  isTransformed(): boolean {
    return this.summonData.speciesForm !== null;
  }

  /**
   * Return whether this Pokemon can transform into an opposing Pokemon.
   * @param target - The {@linkcode Pokemon} being transformed into
   * @returns Whether this Pokemon can transform into `target`.
   */
  canTransformInto(target: Pokemon): boolean {
    return !(
      // Neither pokemon can be already transformed
      this.isMysteryMonster()
      || target.isMysteryMonster()
      || this.isTransformed()
      || target.isTransformed() // Neither pokemon can be behind an illusion
      || target.summonData.illusion
      || this.summonData.illusion // The target cannot be behind a substitute
      || target.getTag(BattlerTagType.SUBSTITUTE) // Transforming to/from fusion pokemon causes various problems (crashes, etc.) // TODO: Consider lifting restriction once bug is fixed
      || this.isFusion()
      || target.isFusion()
    );
  }

  /**
   * Return the {@linkcode PokemonSpeciesForm | SpeciesForm} of this Pokemon's fusion counterpart.
   * @param ignoreOverride - Whether to ignore species overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @param useIllusion - Whether to consider the species of this Pokemon's illusion; default `false`
   * @returns The {@linkcode PokemonSpeciesForm} of this Pokemon's fusion counterpart.
   */
  getFusionSpeciesForm(ignoreOverride = false, useIllusion = false): PokemonSpeciesForm {
    const fusionSpecies: PokemonSpecies =
      useIllusion && this.summonData.illusion ? this.summonData.illusion.fusionSpecies! : this.fusionSpecies!;
    const fusionFormIndex =
      useIllusion && this.summonData.illusion ? this.summonData.illusion.fusionFormIndex! : this.fusionFormIndex;

    if (!ignoreOverride && this.summonData.fusionSpeciesForm) {
      return this.summonData.fusionSpeciesForm;
    }
    if (fusionSpecies?.forms?.length === 0 || fusionFormIndex >= fusionSpecies?.forms.length) {
      return fusionSpecies;
    }
    return fusionSpecies?.forms[fusionFormIndex];
  }

  getSprite(): Phaser.GameObjects.Sprite {
    return this.getAt(0) as Phaser.GameObjects.Sprite;
  }

  getTintSprite(): Phaser.GameObjects.Sprite | null {
    return !this.maskEnabled ? (this.getAt(1) as Phaser.GameObjects.Sprite) : this.maskSprite;
  }

  getSpriteScale(): number {
    const formKey = this.getFormKey();
    if (
      this.isMax() === true
      || formKey === "segin-starmobile"
      || formKey === "schedar-starmobile"
      || formKey === "navi-starmobile"
      || formKey === "ruchbah-starmobile"
      || formKey === "caph-starmobile"
    ) {
      // G-Max and starmobiles have flat 1.5x scale
      return 1.5;
    }

    // TODO: Rather than using -1 as a default... why don't we just change it to 1????????
    if (this.customPokemonData.spriteScale <= 0) {
      return 1;
    }
    return this.customPokemonData.spriteScale;
  }

  /** Resets the pokemon's field sprite properties, including position, alpha, and scale */
  resetSprite(): void {
    // Resetting properties should not be shown on the field
    this.setVisible(false);

    // Remove the offset from having a Substitute active
    if (this.isOffsetBySubstitute()) {
      this.x -= this.getSubstituteOffset()[0];
      this.y -= this.getSubstituteOffset()[1];
    }

    // Reset sprite display properties
    this.setAlpha(1);
    this.setScale(this.getSpriteScale());
  }

  getHeldItems(): PokemonHeldItemModifier[] {
    if (!globalScene) {
      return [];
    }

    const isPracticeDummy = (this as any).isPracticeDummy === true;

    if (isPracticeDummy) {
      return ((globalScene as any).practiceRentalModifiers ?? []).filter(
        (m: any) => m instanceof PokemonHeldItemModifier && !m.isParasiticEffectCopy && m.pokemonId === this.id,
      ) as PokemonHeldItemModifier[];
    }

    return globalScene.findModifiers(
      m => m instanceof PokemonHeldItemModifier && !m.isParasiticEffectCopy && m.pokemonId === this.id,
      this.isPlayer(),
    ) as PokemonHeldItemModifier[];
  }

  private parasiticBattle?: typeof globalScene.currentBattle;
  private parasiticSummon?: PokemonSummonData;
  private parasiticDonor?: Pokemon;
  private parasiticDonorSummon?: PokemonSummonData;
  private parasiticHadChoice = false;
  private parasiticCopies = new WeakMap<
    PokemonHeldItemModifier,
    {
      copy: PokemonHeldItemModifier;
      donorCount: number;
      spent: number;
    }
  >();
  private checkingParasitic = false;

  /** One opponent per field stay; deterministic selection without advancing battle RNG. */
  getParasiticHeldItems(): PokemonHeldItemModifier[] {
    if (
      this.checkingParasitic
      || !globalScene?.currentBattle
      || !globalScene.field
      || !this.isActive(true)
      || this.switchOutStatus
      || !this.hasAbility(AbilityId.PARASITIC, false)
    ) {
      return [];
    }
    this.checkingParasitic = true;
    try {
      if (!this.hasAbility(AbilityId.PARASITIC)) {
        return [];
      }
      if (this.parasiticBattle !== globalScene.currentBattle) {
        this.parasiticBattle = globalScene.currentBattle;
        this.parasiticCopies = new WeakMap();
        this.parasiticDonor = undefined;
        this.parasiticHadChoice = false;
      }
      if (this.parasiticSummon !== this.summonData) {
        this.parasiticSummon = this.summonData;
        this.parasiticDonor = undefined;
        this.parasiticHadChoice = false;
      }
      const opponents = this.getOpponents().filter(p => !p.switchOutStatus);
      if (opponents.length === 0) {
        this.parasiticDonor = undefined;
        this.parasiticHadChoice = false;
        return [];
      }
      if (
        !this.parasiticDonor
        || !opponents.includes(this.parasiticDonor)
        || this.parasiticDonorSummon !== this.parasiticDonor.summonData
        || (!this.parasiticHadChoice && opponents.length > 1)
      ) {
        // The seed depends only on battle/field state, not on how often a stat
        // preview or AI simulation asks for the held items.
        const offset = (this.id ^ opponents.reduce((n, p) => n ^ p.id, 0)) >>> 0;
        let index = 0;
        if (opponents.length > 1) {
          globalScene.executeWithSeedOffset(
            () => {
              index = randSeedInt(opponents.length);
            },
            offset % 65536,
            globalScene.waveSeed,
          );
        }
        this.parasiticHadChoice = opponents.length > 1;
        this.parasiticDonor = opponents[index];
        this.parasiticDonorSummon = this.parasiticDonor.summonData;
      }
      const results: PokemonHeldItemModifier[] = [];
      for (const item of this.parasiticDonor.getHeldItems()) {
        if (!item.canShareThroughParasitic()) {
          continue;
        }
        let entry = this.parasiticCopies.get(item);
        if (!entry) {
          try {
            entry = { copy: item.createParasiticEffectCopy(this), donorCount: item.stackCount, spent: 0 };
          } catch (error) {
            // Some custom modifiers do not implement clone; do not break battle.
            console.warn("[PARASITIC] cannot copy held-item effect", item.type.id, error);
            continue;
          }
          this.parasiticCopies.set(item, entry);
        }
        const previousAvailable = Math.max(0, entry.donorCount - entry.spent);
        entry.spent += Math.max(0, previousAvailable - entry.copy.stackCount);
        entry.donorCount = item.stackCount;
        entry.copy.stackCount = Math.max(0, entry.donorCount - entry.spent);
        if (entry.copy.isParasiticEffectAvailable()) {
          results.push(entry.copy);
        }
      }
      return results;
    } finally {
      this.checkingParasitic = false;
    }
  }

  /** Effect-only held items; don't use for inventory, theft or transfer. */
  getActiveHeldItems(): PokemonHeldItemModifier[] {
    return [...this.getHeldItems().filter(item => !item.isSuppressedByCoercive(this)), ...this.getParasiticHeldItems()];
  }

  hasActiveHeldItemOfType(type: PokemonHeldItemModifier["type"]): boolean {
    return this.getActiveHeldItems().some(item => item.type === type);
  }

  updateScale(): void {
    this.setScale(this.getSpriteScale());
  }

  updateSpritePipelineData(): void {
    [this.getSprite(), this.getTintSprite()]
      .filter(s => !!s)
      .map(s => {
        s.pipelineData["teraColor"] = getTypeRgb(this.getTeraType());
        s.pipelineData["isTerastallized"] = this.isTerastallized;
      });
    this.updateInfo(true);
  }

  initShinySparkle(): void {
    const shinySparkle = globalScene.addFieldSprite(0, 0, "shiny");
    shinySparkle.setVisible(false);
    shinySparkle.setOrigin(0.5, 1);
    this.add(shinySparkle);

    this.shinySparkle = shinySparkle;
  }

  /**
   * Attempts to animate a given {@linkcode Phaser.GameObjects.Sprite}
   * @see {@linkcode Phaser.GameObjects.Sprite.play}
   * @param sprite {@linkcode Phaser.GameObjects.Sprite} to animate
   * @param tintSprite {@linkcode Phaser.GameObjects.Sprite} placed on top of the sprite to add a color tint
   * @param animConfig {@linkcode String} to pass to {@linkcode Phaser.GameObjects.Sprite.play}
   * @returns true if the sprite was able to be animated
   */
  tryPlaySprite(sprite: Phaser.GameObjects.Sprite, tintSprite: Phaser.GameObjects.Sprite, key: string): boolean {
    // Catch errors when trying to play an animation that doesn't exist
    try {
      sprite.play(key);
      tintSprite.play(key);
    } catch (error: unknown) {
      console.error(`Couldn't play animation for '${key}'!\nIs the image for this Pokemon missing?\n`, error);

      return false;
    }

    return true;
  }

  playAnim(): void {
    this.tryPlaySprite(this.getSprite(), this.getTintSprite()!, this.getBattleSpriteKey()); // TODO: is the bang correct?
  }

  getFieldPositionOffset(): [number, number] {
    switch (this.fieldPosition) {
      case FieldPosition.CENTER:
        return [0, 0];
      case FieldPosition.LEFT:
        return [-32, -8];
      case FieldPosition.RIGHT:
        return [32, 0];
    }
  }

  /**
   * Returns the Pokemon's offset from its current field position in the event that
   * it has a Substitute doll in effect. The offset is returned in `[ x, y ]` format.
   * @see {@linkcode SubstituteTag}
   * @see {@linkcode getFieldPositionOffset}
   */
  getSubstituteOffset(): [number, number] {
    return this.isPlayer() ? [-30, 10] : [30, -10];
  }

  /**
   * Returns whether or not the Pokemon's position on the field is offset because
   * the Pokemon has a Substitute active.
   * @see {@linkcode SubstituteTag}
   */
  isOffsetBySubstitute(): boolean {
    const substitute = this.getTag(SubstituteTag);
    if (!substitute || substitute.sprite === undefined) {
      return false;
    }
    // During the Pokemon's MoveEffect phase, the offset is removed to put the Pokemon "in focus"
    const currentPhase = globalScene.phaseManager.getCurrentPhase();
    return !(currentPhase?.is("MoveEffectPhase") && currentPhase.getPokemon() === this);
  }

  /** If this Pokemon has a Substitute on the field, removes its sprite from the field. */
  destroySubstitute(): void {
    const substitute = this.getTag(SubstituteTag);
    if (substitute?.sprite) {
      substitute.sprite.destroy();
    }
  }

  setFieldPosition(fieldPosition: FieldPosition, duration?: number): Promise<void> {
    return new Promise(resolve => {
      if (fieldPosition === this.fieldPosition) {
        resolve();
        return;
      }

      const initialOffset = this.getFieldPositionOffset();

      this.fieldPosition = fieldPosition;

      this.battleInfo.setMini(fieldPosition !== FieldPosition.CENTER);
      this.battleInfo.setOffset(fieldPosition === FieldPosition.RIGHT);

      const newOffset = this.getFieldPositionOffset();

      const relX = newOffset[0] - initialOffset[0];
      const relY = newOffset[1] - initialOffset[1];

      const subTag = this.getTag(SubstituteTag);

      if (duration) {
        // TODO: can this use stricter typing?
        const targets: any[] = [this];
        if (subTag?.sprite) {
          targets.push(subTag.sprite);
        }
        globalScene.tweens.add({
          targets,
          x: (_target, _key, value: number) => value + relX,
          y: (_target, _key, value: number) => value + relY,
          duration,
          ease: "Sine.easeOut",
          onComplete: () => resolve(),
        });
      } else {
        this.x += relX;
        this.y += relY;
        if (subTag?.sprite) {
          subTag.sprite.x += relX;
          subTag.sprite.y += relY;
        }
      }
    });
  }

  /**
   * Retrieves the entire set of stats of this {@linkcode Pokemon}.
   * @param bypassSummonData - Whether to prefer actual stats (`true`) or in-battle overridden stats (`false`); default `true`
   * @returns The numeric values of this {@linkcode Pokemon}'s stats as an array.
   */
  getStats(bypassSummonData = true): number[] {
    if (!bypassSummonData) {
      // Only grab summon data stats if nonzero
      return this.summonData.stats.map((s, i) => s || this.stats[i]);
    }
    return this.stats;
  }

  /**
   * Retrieves the corresponding {@linkcode PermanentStat} of the {@linkcode Pokemon}.
   * @param stat - The {@linkcode PermanentStat} to retrieve
   * @param bypassSummonData - Whether to prefer actual stats (`true`) or in-battle overridden stats (`false`); default `true`
   * @returns The numeric value of the desired {@linkcode Stat}.
   */
  getStat(stat: PermanentStat, bypassSummonData = true): number {
    if (!bypassSummonData) {
      // 0 = no override
      return this.summonData.stats[stat] || this.stats[stat];
    }
    return this.stats[stat];
  }

  /**
   * Change one of this {@linkcode Pokemon}'s {@linkcode PermanentStat}s to the specified value.
   * @param stat - The {@linkcode PermanentStat} to be overwritten
   * @param value - The stat value to set. Ignored if `<=0`
   * @param bypassSummonData - Whether to write to actual stats (`true`) or in-battle overridden stats (`false`); default `true`
   */
  setStat(stat: PermanentStat, value: number, bypassSummonData = true): void {
    if (value <= 0) {
      return;
    }

    if (!bypassSummonData) {
      this.summonData.stats[stat] = value;
    } else {
      this.stats[stat] = value;
    }
  }

  /**
   * Retrieves the entire set of in-battle stat stages of the {@linkcode Pokemon}.
   * @returns the numeric values of the {@linkcode Pokemon}'s in-battle stat stages if available, a fresh stat stage array otherwise
   */
  getStatStages(): number[] {
    return this.summonData.statStages;
  }

  /**
   * Retrieve the value of the given stat stage for this {@linkcode Pokemon}.
   * @param stat - The {@linkcode BattleStat} to retrieve the stat stage for
   * @returns The value of the desired stat stage as a number within the range `[-6, +6]`.
   */
  getStatStage(stat: BattleStat): number {
    return this.summonData.statStages[stat - 1];
  }

  /**
   * Sets this {@linkcode Pokemon}'s in-battle stat stage to the corresponding value.
   * @param stat - The {@linkcode BattleStat} whose stage is to be overwritten
   * @param value - The value of the stat stage to set, forcibly clamped within the range `[-6, +6]`.
   */
  private static monsterHouseStatSharing = false;

  setStatStage(stat: BattleStat, value: number): void {
    const oldStage = this.getStatStage(stat);

    // 본인의 랭크 변경
    this.summonData.statStages[stat - 1] = Phaser.Math.Clamp(value, -6, 6);

    const newStage = this.getStatStage(stat);
    const delta = newStage - oldStage;

    // 몬스터소굴 적의 실제 랭크 변화 공유
    if (delta !== 0 && monsterHouseManager.isActive() && this.isEnemy() && !Pokemon.monsterHouseStatSharing) {
      Pokemon.monsterHouseStatSharing = true;

      try {
        for (const member of globalScene.getEnemyParty()) {
          if (member === this || member.isFainted()) {
            continue;
          }

          member.setStatStage(stat, member.getStatStage(stat) + delta);

          console.log("[MONSTER_HOUSE_SHARE_STAT_STAGE]", {
            source: this.getName(),
            target: member.getName(),
            stat,
            delta,
            result: member.getStatStage(stat),
          });
        }
      } finally {
        Pokemon.monsterHouseStatSharing = false;
      }
    }
  }

  /**
   * Calculate the critical-hit stage of a move used **against** this pokemon by
   * the given source.
   *
   * @param source - The {@linkcode Pokemon} using the move
   * @param move - The {@linkcode Move} being used
   * @returns The final critical-hit stage value
   */
  getCritStage(source: Pokemon, move: Move): number {
    const critStage = new NumberHolder(0);

    // 1. 기본: 하이 크리티컬 기술 여부
    applyMoveAttrs("HighCritAttr", source, this, move, critStage);

    // 2. 일반/임시 크리티컬 보너스 모디파이어
    globalScene.applyModifiers(CritBoosterModifier, source.isPlayer(), source, critStage);
    globalScene.applyModifiers(TempCritBoosterModifier, source.isPlayer(), critStage);

    // 3. 특성에 의한 추가 보정
    if (!blocksOffensiveAbility(this, source, move)) {
      applyAbAttrs("BonusCritAbAttr", { pokemon: source, critStage });
    }

    // 4. Z기 상태일 때 급소 증가 (예: Z응원)
    const genericMods = globalScene.getActiveModifiers(GenericZMoveAccessModifier);
    const exclusiveMods = globalScene.getActiveModifiers(ExclusiveZMoveAccessModifier);
    const hasZAccess = genericMods.length > 0 || exclusiveMods.length > 0;

    if (hasZAccess) {
      const splashZCritBoostTag = source.getTag(BattlerTagType.SPLASH_Z_CRIT_BOOST);
      if (splashZCritBoostTag) {
        critStage.value += 2;
      }
    }

    const critBoostTag = source.getTag(CritBoostTag);
    if (critBoostTag) {
      // Dragon cheer only gives +1 crit stage to non-dragon types
      critStage.value += critBoostTag.critStages;
    }

    // 6. CritStackingTag 기반 스택 증가
    const critStackTag = source.getTag(BattlerTagType.CRIT_STACKING_BOOST) as CritStackingTag;
    const stackingStage = critStackTag?.getCritStage?.() ?? 0;
    critStage.value += stackingStage;
    // 트레이너 카드: 승부사의 직감 (급소 랭크 +1)
    const critStageBeforeCard = critStage.value;
    const bettorsInstinctEquipped = source.isPlayer() && trainerCardManager.isEquipped(TrainerCardId.BETTORS_INSTINCT);
    if (bettorsInstinctEquipped) {
      critStage.value += 1;
    }
    if (source.isPlayer()) {
      const finalCritStage = Phaser.Math.Clamp(critStage.value, 0, 3);
      const critDenominator = [24, 8, 2, 1][finalCritStage];
      console.log("[TRAINER_CARD_CRIT_STAGE_CHECK]", {
        attacker: source.getName(),
        defender: this.getName(),
        move: move.name,
        cardEquipped: bettorsInstinctEquipped,
        critStageBeforeCard,
        critStageAfterCard: critStage.value,
        finalCritStage,
        critChance: `${100 / critDenominator}%`,
      });
    }

    if ((globalScene.currentBattle as any)?.isPracticeBattle) {
      const result = (globalScene as any).practiceTurnResult;

      if (result) {
        const critFactors = source.isPlayer?.() ? (result.playerCritFactors ??= []) : (result.enemyCritFactors ??= []);

        if (critStage.value > 0) {
          critFactors.push(`급소 랭크 +${critStage.value}`);
        }

        if (hasZAccess && source.getTag(BattlerTagType.SPLASH_Z_CRIT_BOOST)) {
          critFactors.push("Z응원 급소 보정");
        }

        if (critBoostTag) {
          critFactors.push("급소 상승 태그");
        }

        if (stackingStage > 0) {
          critFactors.push(`급소 누적 +${stackingStage}`);
        }
      }
    }

    return critStage.value;
  }

  getCritStackStage(): number {
    const tag = this.getTag(BattlerTagType.CRIT_STACKING_BOOST) as CritStackingTag;
    if (!tag) {
      return 0;
    }

    const count = tag.getStackCount();
    return Math.min(count, 3); // 최대 3단계까지만
  }

  /**
   * Calculates the category of a move when used by this pokemon after
   * category-changing move effects are applied.
   * @param target - The {@linkcode Pokemon} using the move
   * @param move - The {@linkcode Move} being used
   * @returns The given move's final category
   */
  getMoveCategory(target: Pokemon, move: Move, ignoreSourceAbility = false): MoveCategory {
    const original = originalFormMove(move);
    const moveCategory = new NumberHolder(original.category);
    applyMoveAttrs("VariableMoveCategoryAttr", this, target, original, moveCategory);
    const category = moveCategory.value as MoveCategory;
    if (category === MoveCategory.STATUS || ignoreSourceAbility || !this.hasAbility(AbilityId.ZEN_MODE)) {
      return category;
    }
    return zenCategory(this, category, !!target && blocksOffensiveAbility(target, this, original));
  }

  /**
   * Calculates and retrieves the final value of a stat considering any held
   * items, move effects, opponent abilities, and whether there was a critical
   * hit.
   * @param stat - The desired {@linkcode EffectiveStat | Stat} to check.
   * @param opponent - The {@linkcode Pokemon} being targeted, if applicable.
   * @param move - The {@linkcode Move} being used, if any. Used to check ability ignoring effects and similar.
   * @param ignoreAbility - Whether to ignore ability effects of the user; default `false`.
   * @param ignoreOppAbility - Whether to ignore ability effects of the target; default `false`.
   * @param ignoreAllyAbility - Whether to ignore ability effects of the user's allies; default `false`.
   * @param isCritical - Whether a critical hit has occurred or not; default `false`.
   * If `true`, will nullify offensive stat drops or defensive stat boosts.
   * @param simulated - Whether to nullify any effects that produce changes to game state during calculations; default `true`
   * @param ignoreHeldItems - Whether to ignore the user's held items during stat calculation; default `false`.
   * @returns The final in-battle value for the given stat.
   */
  // TODO: Replace the optional parameters with an object to make calling this method less cumbersome
  getEffectiveStat(
    stat: EffectiveStat,
    opponent?: Pokemon,
    move?: Move,
    ignoreAbility = false,
    ignoreOppAbility = false,
    ignoreAllyAbility = false,
    isCritical = false,
    simulated = true,
    ignoreHeldItems = false,
  ): number {
    const statVal = new NumberHolder(this.getStat(stat, false));
    console.debug(`[STAT CHECK] ${this.name} - ${Stat[stat]} before modifiers: ${statVal.value}`);
    console.debug(`[EFFECTIVE STAT] ${this.name} ${Stat[stat]} 계산 시작`);

    const watchStatValue = (label: string, callback: () => void) => {
      const before = statVal.value;
      callback();
      const after = statVal.value;

      if (!simulated && (globalScene.currentBattle as any)?.isPracticeBattle && before !== after) {
        const result = (globalScene as any).practiceTurnResult;
        if (!result) {
          return;
        }

        const arr = this.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        const practiceLabel = (statVal as any).__practiceLabel ?? label;

        arr.push(`${practiceLabel} ${Math.floor(before)}→${Math.floor(after)}`);

        (statVal as any).__practiceLabel = undefined;
      }
    };

    if (!ignoreHeldItems) {
      const itemStatBefore = statVal.value;
      console.log("[STAT_BOOST_BEFORE]", {
        pokemon: this.name,
        stat: Stat[stat],
        value: statVal.value,
        isPlayer: this.isPlayer(),
        held: this.getActiveHeldItems().map((m: any) => ({
          ctor: m.constructor.name,
          type: m.type?.id,
          pokemonId: m.pokemonId,
          stack: m.stackCount,
        })),
      });

      globalScene.applyModifiers(StatBoosterModifier, this.isPlayer(), this, stat, statVal);

      if (stat === Stat.SPATK) {
        const spAtkMod = this.getActiveHeldItems().find(
          item => item instanceof SpAtkStatModifier && item.stackCount > 0,
        );

        if (spAtkMod) {
          watchStatValue("구애안경", () => {
            globalScene.applyModifier(SpAtkStatModifier, this.isPlayer(), this, stat, statVal);
          });
        }
      }

      if (stat === Stat.ATK) {
        const mod = this.getActiveHeldItems().find(item => item instanceof AtkStatModifier && item.stackCount > 0);

        if (mod) {
          watchStatValue("구애머리띠", () => {
            globalScene.applyModifier(AtkStatModifier, this.isPlayer(), this, stat, statVal);
          });
        }
      }

      if (stat === Stat.SPD) {
        const mod = this.getActiveHeldItems().find(item => item instanceof SpeedStatModifier && item.stackCount > 0);

        if (mod) {
          watchStatValue("구애스카프", () => {
            globalScene.applyModifier(SpeedStatModifier, this.isPlayer(), this, stat, statVal);
          });
        }
      }

      if (stat === Stat.DEF || stat === Stat.SPDEF) {
        const mod = this.getActiveHeldItems().find(
          item => item instanceof PokemonDefensiveStatModifier && item.stackCount > 0,
        );

        if (mod) {
          watchStatValue("돌격조끼", () => {
            globalScene.applyModifier(PokemonDefensiveStatModifier, this.isPlayer(), this, stat, statVal);
          });
        }
      }

      if (stat === Stat.ATK || stat === Stat.SPATK) {
        recordItemOverload(this, itemStatBefore, statVal.value, `공격 능력치 도구(${Stat[stat]})`);
      }
      console.log("[STAT_BOOST_AFTER]", {
        pokemon: this.name,
        stat: Stat[stat],
        value: statVal.value,
      });
    }

    // ✅ 필드 전체에 영향을 주는 특성 (Ruins 4종 등)
    const fieldApplied = new BooleanHolder(false);
    for (const pokemon of globalScene.getField(true)) {
      if (ignoreAbility && (stat === Stat.ATK || stat === Stat.SPATK) && pokemon.isPlayer() === this.isPlayer()) {
        continue;
      }
      applyAbAttrs("FieldMultiplyStatAbAttr", {
        pokemon,
        stat,
        statVal,
        target: this,
        hasApplied: fieldApplied,
        simulated,
      });
      if (fieldApplied.value) {
        break;
      }
    }

    // ✅ 개별 포켓몬 능력 (근성, 허슬 등)
    if (!ignoreAbility) {
      watchStatValue("특성 스탯 보정", () => {
        applyAbAttrs("StatMultiplierAbAttr", {
          pokemon: this,
          stat,
          statVal,
          simulated,
          move: move ?? allMoves[MoveId.NONE],
        });
      });
    }
    watchStatValue("파워업디스크", () => {
      const itemBefore = statVal.value;
      globalScene.applyModifiers(PowerUpDiskModifier, this.isPlayer(), this, stat, statVal);
      if (stat === Stat.ATK || stat === Stat.SPATK) {
        recordItemOverload(this, itemBefore, statVal.value, "파워업디스크");
      }
    });
    // ✅ 아군 보조 특성 (플라워기프트 등)
    const ally = this.getAlly();
    if (ally && !ignoreAllyAbility) {
      applyAbAttrs("AllyStatMultiplierAbAttr", {
        pokemon: ally,
        stat,
        statVal,
        simulated,
        move: move ?? allMoves[MoveId.NONE],
        ignoreAbility: move?.hasFlag(MoveFlags.IGNORE_ABILITIES) || ignoreAllyAbility,
      });
    }

    // ✅ 상태이상일 때만 발동하는 아이템 (신비한비늘)
    if (this.status && this.status.effect !== StatusEffect.NONE) {
      globalScene.applyModifiers(StatusBoostItemModifier, this.isPlayer(), this, stat, statVal);
    }

    let ret =
      statVal.value
      * this.getStatStageMultiplier(stat, opponent, move, ignoreOppAbility, isCritical, simulated, ignoreHeldItems);

    const logRetFactor = (label: string, before: number, after: number) => {
      if (!simulated && (globalScene.currentBattle as any)?.isPracticeBattle && before !== after) {
        const result = (globalScene as any).practiceTurnResult;
        if (!result) {
          return;
        }

        const arr = this.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(`${label} ${Math.floor(before)}→${Math.floor(after)}`);
      }
    };

    const applyRetFactor = (label: string, callback: () => void) => {
      const before = ret;
      callback();
      logRetFactor(label, before, ret);
    };

    switch (stat) {
      case Stat.ATK:
        if (this.getTag(BattlerTagType.SLOW_START)) {
          applyRetFactor("슬로스타트(공격)", () => {
            ret >>= 1;
          });
        }
        break;

      case Stat.DEF:
        if (this.isOfType(PokemonType.ICE) && globalScene.arena.weather?.weatherType === WeatherType.SNOW) {
          applyRetFactor("눈(방어)", () => {
            ret *= 1.5;
          });
        }
        break;

      case Stat.SPATK:
        break;

      case Stat.SPDEF:
        if (this.isOfType(PokemonType.ROCK) && globalScene.arena.weather?.weatherType === WeatherType.SANDSTORM) {
          applyRetFactor("모래바람(특방)", () => {
            ret *= 1.5;
          });
        }
        break;

      case Stat.SPD: {
        const side = this.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;

        if (globalScene.arena.getTagOnSide(ArenaTagType.TAILWIND, side)) {
          applyRetFactor("순풍(스피드)", () => {
            ret *= 2;
          });
        }

        if (globalScene.arena.getTagOnSide(ArenaTagType.GRASS_WATER_PLEDGE, side)) {
          applyRetFactor("습지초원맹세(스피드)", () => {
            ret >>= 2;
          });
        }

        if (this.getTag(BattlerTagType.SLOW_START)) {
          applyRetFactor("슬로스타트(스피드)", () => {
            ret >>= 1;
          });
        }

        if (this.status && this.status.effect === StatusEffect.PARALYSIS) {
          applyRetFactor("마비(스피드)", () => {
            ret >>= 1;
          });
        }

        if (this.getTag(BattlerTagType.UNBURDEN) && this.hasAbility(AbilityId.UNBURDEN)) {
          applyRetFactor("곡예(스피드)", () => {
            ret *= 2;
          });
        }

        break;
      }
    }

    const highestStatBoost = this.findTag(
      t => t instanceof HighestStatBoostTag && (t as HighestStatBoostTag).stat === stat,
    ) as HighestStatBoostTag;

    if (highestStatBoost) {
      const label = (highestStatBoost as any).label ?? (highestStatBoost as any).name ?? "고대활성/쿼크차지";

      applyRetFactor(`${label}(${Stat[stat]})`, () => {
        ret *= highestStatBoost.multiplier;
      });
    }

    return Math.floor(ret);
  }

  calculateStats(): void {
    if (!this.stats) {
      this.stats = [0, 0, 0, 0, 0, 0];
    }

    // Get and manipulate base stats
    const baseStats = this.calculateBaseStats();
    // Using base stats, calculate and store stats one by one
    for (const s of PERMANENT_STATS) {
      const evBonus = Math.floor(this.evs[s] / 5);

      const statHolder = new NumberHolder(Math.floor(((2 * baseStats[s] + this.ivs[s] + evBonus) * this.level) / 100));
      if (s === Stat.HP) {
        const hadHp = this.hp != null;
        const oldHp = this.hp ?? 0;

        // "갱신 전" 최대HP (기존 stats 기반)
        const oldMax = this.getMaxHp?.() ?? this.stats?.[Stat.HP] ?? 0;
        const wasFullBefore = hadHp && oldHp > 0 && oldMax > 0 && oldHp >= oldMax;

        // 새 HP stat 계산
        statHolder.value = Math.floor(((2 * baseStats[s] + this.ivs[s] + evBonus) * this.level) / 100);
        statHolder.value += this.level + 10;

        globalScene.applyModifier(PokemonIncrementingStatModifier, this.isPlayer(), this, s, statHolder);

        // ✅ 동료 노하우
        if (this.isPlayer()) {
          const isCompanionPokemon = !!(this as any).isCompanionPokemon;

          const knowhow = isCompanionPokemon
            ? companionManager.getActiveKnowhow()
            : companionManager.getPlayerKnowhow(globalScene.gameData.gender);

          if (knowhow) {
            const before = statHolder.value;

            applyKnowhowAttrs(knowhow, KnowhowStatMultiplierAttr, {
              pokemon: this,
              stat: s,
              statVal: statHolder,
            });

            if (before !== statHolder.value) {
              console.log("[TRAINER_KNOWHOW_STAT]", {
                pokemon: this.name,
                owner: isCompanionPokemon ? "COMPANION" : "PLAYER",
                knowhowId: knowhow.id,
                knowhowName: knowhow.name,
                stat: Stat[s],
                before,
                after: statHolder.value,
              });
            }
          }
        }

        // 미스터리타임 보스 HP 배율
        const bossId = (this as any).mysterySpecies?.id;
        if (bossId === MysteryMonsterId.DEMONSTERY) {
          statHolder.value *= 2;
        } else if (bossId === MysteryMonsterId.ENIGMARIS) {
          statHolder.value *= 3;
        } else if (bossId === MysteryMonsterId.ABYSTERY) {
          statHolder.value *= 5;
        }

        statHolder.value = Phaser.Math.Clamp(statHolder.value, 1, Number.MAX_SAFE_INTEGER);

        // stats[HP] 갱신
        this.setStat(Stat.HP, statHolder.value);

        const newMax = this.getMaxHp?.() ?? statHolder.value;

        // ✅ HP 갱신 정책 (부활/기절 판정 보호)
        if (!hadHp) {
          // 스폰/로드 직후만 풀피
          this.hp = newMax;
        } else if (oldHp <= 0) {
          // ✅ 기절 상태는 절대 손대지 않음 (부활의씨앗/부활아이템이 처리)
          // this.hp = oldHp;  // (그대로 두기)
        } else if (wasFullBefore) {
          // ✅ "풀피였던 경우"만 레벨업 후에도 풀피 유지
          this.hp = newMax;
        } else {
          // 그 외에는 현재 HP 유지, 최대치만 초과하면 컷
          this.hp = Phaser.Math.Clamp(oldHp, 1, newMax);
        }

        continue;
      }
      statHolder.value += 5;
      const natureStatMultiplier = new NumberHolder(getNatureStatMultiplier(this.getNature(), s));
      globalScene.applyModifier(PokemonNatureWeightModifier, this.isPlayer(), this, natureStatMultiplier);
      if (natureStatMultiplier.value !== 1) {
        statHolder.value = Math.max(
          Math[natureStatMultiplier.value > 1 ? "ceil" : "floor"](statHolder.value * natureStatMultiplier.value),
          1,
        );
      }
      globalScene.applyModifier(PokemonIncrementingStatModifier, this.isPlayer(), this, s, statHolder);

      // ✅ 동료 노하우
      // ✅ 트레이너 노하우
      if (this.isPlayer()) {
        const isCompanionPokemon = !!(this as any).isCompanionPokemon;

        const knowhow = isCompanionPokemon
          ? companionManager.getActiveKnowhow()
          : companionManager.getPlayerKnowhow(globalScene.gameData.gender);

        applyKnowhowAttrs(knowhow, KnowhowStatMultiplierAttr, {
          pokemon: this,
          stat: s,
          statVal: statHolder,
        });
      }

      statHolder.value = Phaser.Math.Clamp(statHolder.value, 1, Number.MAX_SAFE_INTEGER);

      this.setStat(s, statHolder.value);
    }
  }

  calculateBaseStats(): number[] {
    const baseStats = this.customBaseStats
      ? this.customBaseStats.slice(0)
      : this.getSpeciesForm(true).baseStats.slice(0);
    applyChallenges(ChallengeType.FLIP_STAT, this, baseStats);
    // Shuckle Juice
    globalScene.applyModifiers(PokemonBaseStatTotalModifier, this.isPlayer(), this, baseStats);
    // Old Gateau
    globalScene.applyModifiers(PokemonBaseStatFlatModifier, this.isPlayer(), this, baseStats);
    if (this.isFusion()) {
      const fusionBaseStats = this.getFusionSpeciesForm(true).baseStats;
      applyChallenges(ChallengeType.FLIP_STAT, this, fusionBaseStats);

      for (const s of PERMANENT_STATS) {
        baseStats[s] = Math.ceil(((baseStats[s] + fusionBaseStats[s]) / 2) * 1.5);
      }
    } else if (globalScene.gameMode.isSplicedOnly) {
      for (const s of PERMANENT_STATS) {
        baseStats[s] = Math.ceil(baseStats[s] / 2);
      }
    }

    return baseStats;
  }

  getNature(): Nature {
    return this.customPokemonData.nature !== -1 ? this.customPokemonData.nature : this.nature;
  }

  setNature(nature: Nature): void {
    this.nature = nature;
    this.calculateStats();
  }

  setCustomNature(nature: Nature): void {
    this.customPokemonData.nature = nature;
    this.calculateStats();
  }

  generateNature(naturePool?: Nature[]): void {
    if (naturePool === undefined) {
      naturePool = getEnumValues(Nature);
    }
    const nature = naturePool[randSeedInt(naturePool.length)];
    this.setNature(nature);
  }

  setCustomIVs(ivs: number[]): void {
    // IV는 포켓몬 본체의 ivs 배열에 저장합니다.
    // CustomPokemonData에는 ivs 필드가 없습니다.
    this.ivs = ivs.slice(); // ← 이 한 줄 추가
    this.calculateStats();
  }

  /**
   * 모든 능력치에 동일한 노력치를 지급한다.
   * 능력치별 최대 255, 총합 제한 없음.
   *
   * EV가 255에 도달하면 해당 IV가 1 상승한다.
   * EV는 초기화하지 않는다.
   */
  addEvs(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }

    // 트레이너 카드 '근면성실': 플레이어의 일반 노력치 획득량 1.25배.
    // 1 EV처럼 작은 보상도 25% 추가 획득 확률로 보정해
    // 소수점 내림으로 카드 효과가 사라지는 현상을 방지한다.
    const cardMultiplier = this.isPlayer() ? trainerCardManager.getMultiplier("EV_GAIN") : 1;
    const adjustedAmount = amount * cardMultiplier;
    const wholeAmount = Math.floor(adjustedAmount);
    const fractionalAmount = adjustedAmount - wholeAmount;
    const gainedAmount = wholeAmount + (randSeedFloat() < fractionalAmount ? 1 : 0);

    if (gainedAmount <= 0) {
      return;
    }

    if (this.isPlayer() && cardMultiplier !== 1) {
      console.log("[TRAINER_CARD_DILIGENT_EV]", {
        pokemon: this.name,
        baseAmount: amount,
        multiplier: cardMultiplier,
        gainedAmount,
      });
    }

    for (const stat of PERMANENT_STATS) {
      this.addEvToStat(stat, gainedAmount, false);
    }

    this.calculateStats();
  }

  /**
   * 특정 능력치의 노력치를 증가시킨다.
   * 향후 영양제 및 육성 아이템에도 사용한다.
   */
  addEvToStat(stat: PermanentStat, amount: number, recalculate = true): void {
    if (!PERMANENT_STATS.includes(stat) || !Number.isFinite(amount) || amount <= 0) {
      return;
    }

    const oldEv = this.evs[stat] ?? 0;
    const gainedEv = Math.floor(amount);

    if (gainedEv <= 0) {
      return;
    }

    const newEv = Math.min(255, oldEv + gainedEv);

    if (newEv === oldEv) {
      return;
    }

    this.evs[stat] = newEv;

    // EV가 255에 처음 도달했을 때만 IV +1
    if (oldEv < 255 && newEv === 255 && this.ivs[stat] < 31) {
      const oldIv = this.ivs[stat];

      this.ivs[stat] = Math.min(31, oldIv + 1);

      console.log("[EV_IV_GROWTH]", {
        pokemon: this.name,
        stat: Stat[stat],
        oldEv,
        newEv,
        oldIv,
        newIv: this.ivs[stat],
      });
    }

    if (recalculate) {
      this.calculateStats();
    }
  }

  hasHeldItemOfType(type: PokemonHeldItemModifier["type"]): boolean {
    return this.getHeldItems().some(item => item.type === type);
  }

  getBaseHp(): number {
    const form = this.getSpeciesForm(true);
    if (!form) {
      return 1;
    }
    const baseStats = this.calculateBaseStats(); // 또는 별도로 캐싱
    return (
      Math.floor(((2 * baseStats[Stat.HP] + this.ivs[Stat.HP] + Math.floor(this.evs[Stat.HP] / 5)) * this.level) / 100)
      + this.level
      + 10
    );
  }

  getDynamaxMaxHp(forceDynamaxState?: boolean): number {
    const baseHp = this.getBaseHp();
    const isDynamaxed = forceDynamaxState ?? this.isDynamaxed;
    const result = isDynamaxed ? baseHp * 2 : baseHp;
    return result;
  }

  setDynamax(state: boolean) {
    if (this.isDynamaxed === state) {
      return;
    }

    const oldMaxHp = this.getMaxHp(); // 현재 최대 HP
    const oldHp = this.hp;

    this.isDynamaxed = state;

    const newMaxHp = this.getMaxHp(); // 다이맥스 상태 갱신 후 최대 HP
    this.hp = Math.floor((oldHp / oldMaxHp) * newMaxHp);
  }

  isFullHp(): boolean {
    return this.hp >= this.getMaxHp();
  }

  getMaxHp(): number {
    return this.getStat(Stat.HP);
  }

  /** Returns the amount of hp currently missing from this {@linkcode Pokemon} (max - current) */
  getInverseHp(): number {
    return this.getMaxHp() - this.hp;
  }

  getHpRatio(precise = false): number {
    return precise ? this.hp / this.getMaxHp() : Math.round((this.hp / this.getMaxHp()) * 100) / 100;
  }

  generateGender(): void {
    if (this.species.malePercent === null) {
      this.gender = Gender.GENDERLESS;
    } else {
      const genderChance = (this.id % 256) * 0.390625;
      if (genderChance < this.species.malePercent) {
        this.gender = Gender.MALE;
      } else {
        this.gender = Gender.FEMALE;
      }
    }
  }

  /**
   * Return this Pokemon's {@linkcode Gender}.
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns the {@linkcode Gender} of this {@linkcode Pokemon}.
   */
  getGender(ignoreOverride = false, useIllusion = false): Gender {
    if (useIllusion && this.summonData.illusion) {
      return this.summonData.illusion.gender;
    }
    if (!ignoreOverride && this.summonData.gender != null) {
      return this.summonData.gender;
    }
    return this.gender;
  }

  /**
   * Return this Pokemon's fusion's {@linkcode Gender}.
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns The {@linkcode Gender} of this {@linkcode Pokemon}'s fusion.
   */
  getFusionGender(ignoreOverride = false, useIllusion = false): Gender {
    if (useIllusion && this.summonData.illusion?.fusionGender) {
      return this.summonData.illusion.fusionGender;
    }
    if (!ignoreOverride && this.summonData.fusionGender != null) {
      return this.summonData.fusionGender;
    }
    return this.fusionGender;
  }

  /**
   * Check whether this Pokemon is shiny.
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns Whether this Pokemon is shiny
   */
  isShiny(useIllusion = false): boolean {
    return this.isBaseShiny(useIllusion) || this.isFusionShiny(useIllusion);
  }

  isBaseShiny(useIllusion = false) {
    return useIllusion ? (this.summonData.illusion?.shiny ?? this.shiny) : this.shiny;
  }

  isFusionShiny(useIllusion = false) {
    if (!this.isFusion(useIllusion)) {
      return false;
    }
    return useIllusion ? (this.summonData.illusion?.fusionShiny ?? this.fusionShiny) : this.fusionShiny;
  }

  /**
   * Check whether this Pokemon is doubly shiny (both normal and fusion are shiny).
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns Whether this pokemon's base and fusion counterparts are both shiny.
   */
  isDoubleShiny(useIllusion = false): boolean {
    return this.isFusion(useIllusion) && this.isBaseShiny(useIllusion) && this.isFusionShiny(useIllusion);
  }

  /**
   * Return this Pokemon's {@linkcode Variant | shiny variant}.
   * If a fusion, returns the maximum of the two variants.
   * Only meaningful if this pokemon is actually shiny.
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns The shiny variant of this Pokemon.
   */
  getVariant(useIllusion = false): Variant {
    const illusion = this.summonData.illusion;
    const baseVariant = useIllusion ? (illusion?.variant ?? this.variant) : this.variant;
    if (!this.isFusion(useIllusion)) {
      return baseVariant;
    }
    const fusionVariant = useIllusion ? (illusion?.fusionVariant ?? this.fusionVariant) : this.fusionVariant;
    return Math.max(baseVariant, fusionVariant) as Variant;
  }

  /**
   * Return the base pokemon's variant. Equivalent to {@linkcode getVariant} if this pokemon is not a fusion.
   * @returns The shiny variant of this Pokemon's base species.
   */
  getBaseVariant(useIllusion = false): Variant {
    const illusion = this.summonData.illusion;
    return useIllusion && illusion ? (illusion.variant ?? this.variant) : this.variant;
  }

  /**
   * Return the fused pokemon's variant.
   *
   * @remarks
   * Always returns `0` if the pokemon is not a fusion.
   * @returns The shiny variant of this pokemon's fusion species.
   */
  getFusionVariant(useIllusion = false): Variant {
    if (!this.isFusion(useIllusion)) {
      return 0;
    }
    const illusion = this.summonData.illusion;
    return illusion ? (illusion.fusionVariant ?? this.fusionVariant) : this.fusionVariant;
  }

  /**
   * Return this pokemon's overall luck value, based on its shininess (1 pt per variant lvl).
   * @returns The luck value of this Pokemon.
   */
  getLuck(): number {
    return this.luck + (this.isFusion() ? this.fusionLuck : 0);
  }

  /** Primary score only. Legacy manually selected starters can recover from their original species' unlocks. */
  getPrimaryMarkLuck(): number {
    const actual = getMarkLuckPoints(this.mark);
    const saved = normalizeMarkLuck(this.markLuck);
    if (saved !== undefined) {
      return Math.max(actual, saved);
    }
    const mode = globalScene?.gameMode?.modeId;
    if (
      this.isPlayer()
      && this.metBiome === -1
      && mode !== undefined
      && mode !== GameModes.DAILY
      && mode !== GameModes.WEEKLY
      && mode !== GameModes.MONTHLY
      && globalScene.gameData?.starterData?.[this.metSpecies]
    ) {
      return Math.max(actual, globalScene.gameData.getStarterMarkLuck(this.metSpecies));
    }
    return actual;
  }

  /** Secondary score only; old fusion saves can recover only the mark that is actually stored. */
  getFusionMarkLuck(): number {
    if (!this.isFusion()) {
      return 0;
    }
    return Math.max(getMarkLuckPoints(this.fusionMark), normalizeMarkLuck(this.fusionMarkLuck) ?? 0);
  }

  getMarkLuck(): number {
    return this.getPrimaryMarkLuck() + this.getFusionMarkLuck();
  }

  /**
   * Return whether this {@linkcode Pokemon} is currently fused with anything.
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns Whether this Pokemon is currently fused with another species.
   */
  isFusion(useIllusion = false): boolean {
    return !!(useIllusion ? (this.summonData.illusion?.fusionSpecies ?? this.fusionSpecies) : this.fusionSpecies);
  }

  /**
   * Return this {@linkcode Pokemon}'s name.
   * @param useIllusion - Whether to consider this pokemon's illusion if present; default `false`
   * @returns This Pokemon's name.
   * @see {@linkcode getNameToRender} - gets this Pokemon's display name.
   */
  getName(useIllusion = false): string {
    return useIllusion ? (this.summonData.illusion?.name ?? this.name) : this.name;
  }

  /**
   * Check whether this {@linkcode Pokemon} has a fusion with the specified {@linkcode SpeciesId}.
   * @param species - The {@linkcode SpeciesId} to check against.
   * @returns Whether this Pokemon is currently fused with the specified {@linkcode SpeciesId}.
   */
  hasFusionSpecies(species: SpeciesId): boolean {
    return this.fusionSpecies?.speciesId === species;
  }

  /**
   * Check whether this {@linkcode Pokemon} either is or is fused with the given {@linkcode SpeciesId}.
   * @param species - The {@linkcode SpeciesId} to check against.
   * @param formKey - If provided, will require the species to be in the given form.
   * @returns Whether this Pokemon has this species as either its base or fusion counterpart.
   */
  hasSpecies(species: SpeciesId, formKey?: string): boolean {
    if (formKey == null) {
      return this.species.speciesId === species || this.fusionSpecies?.speciesId === species;
    }

    return (
      (this.species.speciesId === species && this.getFormKey() === formKey)
      || (this.fusionSpecies?.speciesId === species && this.getFusionFormKey() === formKey)
    );
  }

  abstract isBoss(): boolean;

  /**
   * Return all the {@linkcode PokemonMove}s that make up this Pokemon's moveset.
   * Takes into account player/enemy moveset overrides (which will also override PP count).
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @returns An array of {@linkcode PokemonMove}, as described above.
   */
  getMoveset(ignoreOverride = false): PokemonMove[] {
    const trapMoves = !ignoreOverride ? getTrapChange(this)?.moves : undefined;
    if (trapMoves) {
      return trapMoves;
    }
    // Overrides moveset based on arrays specified in overrides.ts
    let overrideArray: MoveId | MoveId[] = this.isPlayer()
      ? Overrides.MOVESET_OVERRIDE
      : Overrides.ENEMY_MOVESET_OVERRIDE;
    overrideArray = coerceArray(overrideArray);
    if (overrideArray.length > 0) {
      if (!this.isPlayer()) {
        this.moveset = [];
      }
      overrideArray.forEach((move: MoveId, index: number) => {
        const ppUsed = this.moveset[index]?.ppUsed ?? 0;
        this.moveset[index] = new PokemonMove(move, Math.min(ppUsed, allMoves[move].pp));
      });
    }

    return !ignoreOverride && this.summonData.moveset ? this.summonData.moveset : this.moveset;
  }

  /**
   * Read the family's persistent unlock record, then filter the stable slots
   * for this Pokemon's current species and form.
   */
  getUnlockedEggMoves(): MoveId[] {
    const currentSpecies = this.species.speciesId;
    // Keep the root fallback for custom species not present in the family map.
    const species =
      getEggMovePool(currentSpecies).length > 0 ? currentSpecies : this.getSpeciesForm(true).getRootSpeciesId(true);
    const owner = getEggMoveOwner(species);
    const entry = globalScene.gameData.starterData[owner];

    return getUnlockedSpeciesEggMoves(species, this.formIndex, entry);
  }

  /**
   * Get all possible learnable level moves for the {@linkcode Pokemon},
   * excluding any moves already known.
   *
   * Available egg moves are only included if the {@linkcode Pokemon} was
   * in the starting party of the run and if Fresh Start is not active.
   * @returns An array of {@linkcode MoveId}s, as described above.
   */
  public getLearnableLevelMoves(): MoveId[] {
    // 학습 스킵 플래그가 켜져 있으면 빈 배열 반환
    if (this.pauseLearningMoves) {
      return [];
    }

    let levelMoves = this.getLevelMoves(1, true, false, true).map(lm => lm[1]);
    if (this.metBiome === -1 && !globalScene.gameMode.isFreshStartChallenge() && !globalScene.gameMode.isDaily) {
      levelMoves = this.getUnlockedEggMoves().concat(levelMoves);
    }

    // TM 학습 기술 추가
    if (Array.isArray(this.usedTMs) && this.usedTMs.length > 0) {
      levelMoves = this.usedTMs.filter(m => !levelMoves.includes(m)).concat(levelMoves);
    }

    // ✅ TR 학습 기술 추가
    if (Array.isArray(this.usedTRs) && this.usedTRs.length > 0) {
      levelMoves = this.usedTRs.filter(m => !levelMoves.includes(m)).concat(levelMoves);
    }

    // ✅ Z기술 학습 기술 추가
    if (Array.isArray(this.usedZMoves) && this.usedZMoves.length > 0) {
      levelMoves = this.usedZMoves.filter(m => !levelMoves.includes(m)).concat(levelMoves);
    }

    levelMoves = levelMoves.filter(lm => !this.moveset.some(m => m.moveId === lm));
    return levelMoves;
  }

  /**
   * Evaluate and return this Pokemon's typing.
   * @param includeTeraType - Whether to use this Pokemon's tera type if Terastallized; default `false`
   * @param forDefend - Whether this Pokemon is currently receiving an attack; default `false`
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @param useIllusion - Whether to consider this Pokemon's illusion if present; default `false`
   * @returns An array of {@linkcode PokemonType}s corresponding to this Pokemon's typing (real or percieved).
   */
  public getTypes(
    includeTeraType = false,
    forDefend = false,
    ignoreOverride = false,
    useIllusion = false,
  ): PokemonType[] {
    const types: PokemonType[] = [];

    if (includeTeraType && this.isTerastallized) {
      const teraType = this.getTeraType();
      if (this.isTerastallized && !(forDefend && teraType === PokemonType.STELLAR)) {
        // Stellar tera uses its original types defensively
        types.push(teraType);
        if (forDefend) {
          return types;
        }
      }
    }
    if (types.length === 0 || !includeTeraType) {
      const trapTypes =
        !ignoreOverride && (!this.summonData.illusion || !useIllusion) ? getTrapChange(this)?.types : undefined;
      if (trapTypes?.length) {
        types.push(...trapTypes);
      } else if (
        !ignoreOverride
        && this.summonData.types
        && this.summonData.types.length > 0
        && (!this.summonData.illusion || !useIllusion)
      ) {
        this.summonData.types.forEach(t => types.push(t));
      } else {
        const speciesForm = this.getSpeciesForm(ignoreOverride, useIllusion);
        const fusionSpeciesForm = this.getFusionSpeciesForm(ignoreOverride, useIllusion);
        const customTypes = this.customPokemonData.types?.length > 0;

        // First type, checking for "permanently changed" types from ME
        const firstType =
          customTypes && this.customPokemonData.types[0] !== PokemonType.UNKNOWN
            ? this.customPokemonData.types[0]
            : speciesForm.type1;
        types.push(firstType);

        // Second type
        let secondType: PokemonType = PokemonType.UNKNOWN;

        if (fusionSpeciesForm) {
          // Check if the fusion Pokemon also has permanent changes from ME when determining the fusion types
          const fusionType1 =
            this.fusionCustomPokemonData?.types
            && this.fusionCustomPokemonData.types.length > 0
            && this.fusionCustomPokemonData.types[0] !== PokemonType.UNKNOWN
              ? this.fusionCustomPokemonData.types[0]
              : fusionSpeciesForm.type1;
          const fusionType2 =
            this.fusionCustomPokemonData?.types
            && this.fusionCustomPokemonData.types.length > 1
            && this.fusionCustomPokemonData.types[1] !== PokemonType.UNKNOWN
              ? this.fusionCustomPokemonData.types[1]
              : fusionSpeciesForm.type2;

          // Assign second type if the fusion can provide one
          if (fusionType2 !== null && fusionType2 !== types[0]) {
            secondType = fusionType2;
          } else if (fusionType1 !== types[0]) {
            secondType = fusionType1;
          }

          if (secondType === PokemonType.UNKNOWN && fusionType2 == null) {
            // If second pokemon was monotype and shared its primary type
            secondType =
              customTypes
              && this.customPokemonData.types.length > 1
              && this.customPokemonData.types[1] !== PokemonType.UNKNOWN
                ? this.customPokemonData.types[1]
                : (speciesForm.type2 ?? PokemonType.UNKNOWN);
          }
        } else {
          // If not a fusion, just get the second type from the species, checking for permanent changes from ME
          secondType =
            customTypes
            && this.customPokemonData.types.length > 1
            && this.customPokemonData.types[1] !== PokemonType.UNKNOWN
              ? this.customPokemonData.types[1]
              : (speciesForm.type2 ?? PokemonType.UNKNOWN);
        }

        if (secondType !== PokemonType.UNKNOWN) {
          types.push(secondType);
        }
      }
    }

    // become UNKNOWN if no types are present
    if (types.length === 0) {
      types.push(PokemonType.UNKNOWN);
    }

    // remove UNKNOWN if other types are present
    if (types.length > 1) {
      const index = types.indexOf(PokemonType.UNKNOWN);
      if (index !== -1) {
        types.splice(index, 1);
      }
    }

    // check type added to Pokemon from moves like Forest's Curse or Trick Or Treat
    if (!ignoreOverride && this.summonData.addedType && !types.includes(this.summonData.addedType)) {
      types.push(this.summonData.addedType);
    }

    // If both types are the same (can happen in weird custom typing scenarios), reduce to single type
    if (types.length > 1 && types[0] === types[1]) {
      types.splice(0, 1);
    }

    return types;
  }

  /**
   * Check if this Pokemon's typing includes the specified type.
   * @param type - The {@linkcode PokemonType} to check
   * @param includeTeraType - Whether to use this Pokemon's tera type if Terastallized; default `true`
   * @param forDefend - Whether this Pokemon is currently receiving an attack; default `false`
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @returns Whether this Pokemon is of the specified type.
   */
  public isOfType(type: PokemonType, includeTeraType = true, forDefend = false, ignoreOverride = false): boolean {
    return this.getTypes(includeTeraType, forDefend, ignoreOverride).includes(type);
  }

  /**
   * Get this Pokemon's non-passive {@linkcode Ability}, factoring in fusions, overrides and ability-changing effects.

   * Should rarely be called directly in favor of {@linkcode hasAbility} or {@linkcode hasAbilityWithAttr},
   * both of which check both ability slots and account for suppression.
   * @see {@linkcode hasAbility} and {@linkcode hasAbilityWithAttr} are the intended ways to check abilities in most cases
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @returns The non-passive {@linkcode Ability} of this Pokemon.
   */
  public getAbility(ignoreOverride = false): Ability {
    const trapAbility = !ignoreOverride ? getTrapChange(this)?.ability : undefined;
    if (trapAbility !== undefined) {
      return allAbilities[trapAbility];
    }
    if (!ignoreOverride && this.summonData.ability) {
      return allAbilities[this.summonData.ability];
    }

    if (!ignoreOverride && (this as any).practiceAbilityId !== undefined) {
      console.log("[GET_ABILITY_CHECK]", {
        name: this.name,
        isDummy: (this as any).isPracticeDummy,
        practiceAbilityId: (this as any).practiceAbilityId,
        normalAbilityIndex: this.abilityIndex,
        result: allAbilities[(this as any).practiceAbilityId]?.name,
      });
      return allAbilities[(this as any).practiceAbilityId];
    }

    if (Overrides.ABILITY_OVERRIDE && this.isPlayer()) {
      return allAbilities[Overrides.ABILITY_OVERRIDE];
    }

    if (Overrides.ENEMY_ABILITY_OVERRIDE && this.isEnemy()) {
      return allAbilities[Overrides.ENEMY_ABILITY_OVERRIDE];
    }

    if (this.isFusion()) {
      if (this.fusionCustomPokemonData?.ability != null && this.fusionCustomPokemonData.ability !== -1) {
        return allAbilities[this.fusionCustomPokemonData.ability];
      }
      return allAbilities[this.getFusionSpeciesForm(ignoreOverride).getAbility(this.fusionAbilityIndex)];
    }

    if (this.customPokemonData.ability != null && this.customPokemonData.ability !== -1) {
      return allAbilities[this.customPokemonData.ability];
    }

    const speciesForm = this.getSpeciesForm(ignoreOverride);
    let abilityId = speciesForm.getAbility(this.abilityIndex);
    if (abilityId === AbilityId.NONE) {
      abilityId = this.species.ability1;
    }

    // Only the player's original starter family uses account edits. Wild,
    // trainer, and newly caught Pokemon retain their own species abilities.
    // A temporary Transform form must not inherit the original starter's edit.
    if (this.isPlayer() && this.metBiome === -1 && (ignoreOverride || !this.summonData.speciesForm)) {
      abilityId = dexStarterAbilityId(
        globalScene, this.species.speciesId, this.formIndex, this.abilityIndex, abilityId,
      );
    }
    return allAbilities[abilityId];
  }

  /**
   * Gets the passive ability of the pokemon. This should rarely be called, most of the time
   * {@linkcode hasAbility} or {@linkcode hasAbilityWithAttr} are better used as those check both the passive and
   * non-passive abilities and account for ability suppression.
   * @see {@linkcode hasAbility} {@linkcode hasAbilityWithAttr} Intended ways to check abilities in most cases
   * @returns The passive {@linkcode Ability} of the pokemon
   */
  public getPassiveAbility(): Ability {
    const trapPassive = getTrapChange(this)?.passive;
    if (trapPassive !== undefined) {
      return allAbilities[trapPassive];
    }
    if ((this as any).practicePassiveAbilityId !== undefined) {
      return allAbilities[(this as any).practicePassiveAbilityId];
    }

    if (Overrides.PASSIVE_ABILITY_OVERRIDE && this.isPlayer()) {
      return allAbilities[Overrides.PASSIVE_ABILITY_OVERRIDE];
    }

    if (Overrides.ENEMY_PASSIVE_ABILITY_OVERRIDE && this.isEnemy()) {
      return allAbilities[Overrides.ENEMY_PASSIVE_ABILITY_OVERRIDE];
    }
    if (this.customPokemonData.passive != null && this.customPokemonData.passive !== -1) {
      return allAbilities[this.customPokemonData.passive];
    }

    const basePassiveId = this.species.getPassiveAbility(this.formIndex, this.passiveIndex);
    const passiveId = this.isPlayer() && this.metBiome === -1
      ? dexStarterPassiveId(globalScene, this.species.speciesId, this.formIndex, this.passiveIndex, basePassiveId)
      : basePassiveId;

    const passiveAbility = allAbilities[passiveId];

    if (!passiveAbility) {
      console.warn("[INVALID_PASSIVE_ABILITY]", {
        pokemon: this.name,
        speciesId: this.species.speciesId,
        formIndex: this.formIndex,
        passiveIndex: this.passiveIndex,
        passiveId,
      });

      return allAbilities[AbilityId.NONE];
    }

    return passiveAbility;
  }

  /**
   * Gets a list of all instances of a given ability attribute among abilities this pokemon has.
   * Accounts for all the various effects which can affect whether an ability will be present or
   * in effect, and both passive and non-passive.
   * @param attrType - {@linkcode AbAttr} The ability attribute to check for.
   * @param canApply - Whether to check if the ability is currently active; Default `true`
   * @param ignoreOverride - Whether to ignore ability changing effects; Default `false`
   * @returns An array of all the ability attributes on this ability.
   */
  public getAbilityAttrs<T extends AbAttrString>(attrType: T, canApply = true, ignoreOverride = false): AbAttrMap[T][] {
    const abilityAttrs: AbAttrMap[T][] = [];

    if (!canApply || this.canApplyAbility()) {
      abilityAttrs.push(...this.getAbility(ignoreOverride).getAttrs(attrType));
    }

    if (!canApply || this.canApplyAbility(true)) {
      abilityAttrs.push(...this.getPassiveAbility().getAttrs(attrType));
    }

    return abilityAttrs;
  }

  /**
   * Sets the {@linkcode Pokemon}'s ability and activates it if it normally activates on summon
   *
   * Also clears primal weather if it is from the ability being changed
   * @param ability New Ability
   */
  public setTempAbility(ability: Ability, passive = false): void {
    applyOnLoseAbAttrs({ pokemon: this, passive });
    if (passive) {
      this.summonData.passiveAbility = ability.id;
    } else {
      this.summonData.ability = ability.id;
    }
    applyOnGainAbAttrs({ pokemon: this, passive });
  }

  /**
   * Suppresses an ability and calls its onlose attributes
   */
  public suppressAbility() {
    [true, false].forEach(passive => applyOnLoseAbAttrs({ pokemon: this, passive }));
    this.summonData.abilitySuppressed = true;
  }

  /**
   * Checks if a pokemon has a passive either from:
   *  - bought with starter candy
   *  - set by override
   *  - is a boss pokemon
   * @returns `true` if the Pokemon has a passive
   */
  public hasPassive(): boolean {
    // returns override if valid for current case
    if (
      (Overrides.HAS_PASSIVE_ABILITY_OVERRIDE === false && this.isPlayer())
      || (Overrides.ENEMY_HAS_PASSIVE_ABILITY_OVERRIDE === false && this.isEnemy())
    ) {
      return false;
    }
    if (
      ((Overrides.PASSIVE_ABILITY_OVERRIDE !== AbilityId.NONE || Overrides.HAS_PASSIVE_ABILITY_OVERRIDE)
        && this.isPlayer())
      || ((Overrides.ENEMY_PASSIVE_ABILITY_OVERRIDE !== AbilityId.NONE || Overrides.ENEMY_HAS_PASSIVE_ABILITY_OVERRIDE)
        && this.isEnemy())
    ) {
      return true;
    }

    // Classic Final boss and Endless Minor/Major bosses do not have passive
    const { currentBattle, gameMode } = globalScene;
    const waveIndex = currentBattle?.waveIndex;
    if (
      this.isEnemy()
      && (currentBattle?.battleSpec === BattleSpec.FINAL_BOSS
        || gameMode.isEndlessMinorBoss(waveIndex)
        || gameMode.isEndlessMajorBoss(waveIndex))
    ) {
      return false;
    }

    return this.passive || this.isBoss();
  }

  /**
   * Checks whether an ability of a pokemon can be currently applied. This should rarely be
   * directly called, as {@linkcode hasAbility} and {@linkcode hasAbilityWithAttr} already call this.
   * @see {@linkcode hasAbility} {@linkcode hasAbilityWithAttr} Intended ways to check abilities in most cases
   * @param passive If true, check if passive can be applied instead of non-passive
   * @returns `true` if the ability can be applied
   */
  public canApplyAbility(passive = false, skipMoveAbilityIgnore = false): boolean {
    if (isTrapAbilitySealed(this, passive)) {
      return false;
    }
    if (passive && !this.hasPassive()) {
      return false;
    }

    const ability = !passive ? this.getAbility() : this.getPassiveAbility();

    if (this.isFusion() && ability.hasAttr("NoFusionAbilityAbAttr")) {
      return false;
    }

    const arena = globalScene?.arena;
    const baseOk = (this.hp > 0 || ability.isBypassFaint) && !ability.conditions.find(c => !c(this));

    if (!arena) {
      return baseOk;
    }

    // 1) ignoreAbilities 처리
    if (
      !skipMoveAbilityIgnore
      && arena.ignoreAbilities
      && arena.ignoringEffectSource !== this.getBattlerIndex()
      && ability.isIgnorable
    ) {
      const source = globalScene.getField(true).find(p => p.getBattlerIndex() === arena.ignoringEffectSource);
      const move = arena.ignoringEffectMove;
      // Only an active Impregnable holder can resist ability-based bypass. Items
      // and intrinsic move flags retain their original bypass priority.
      const resists =
        !!source
        && !!move
        && source !== this
        && this.hasActiveImpregnable()
        && !move.doesFlagEffectApply({
          flag: MoveFlags.IGNORE_ABILITIES,
          user: source,
          target: this,
          isFollowUp: arena.ignoringEffectFollowUp,
          skipAbilityBypass: true,
        });
      if (!resists) {
        return false;
      }
    }

    // 2) summonData 기반 억제
    if (this.summonData.abilitySuppressed && ability.isSuppressable) {
      return false;
    }

    // 3) Neutralizing Gas + AbilityGuard 예외
    const suppressAbilitiesTag = arena.getTag(ArenaTagType.NEUTRALIZING_GAS) as SuppressAbilitiesTag;
    const suppressOffField = ability.hasAttr("PreSummonAbAttr");

    if ((this.isOnField() || suppressOffField) && suppressAbilitiesTag && !suppressAbilitiesTag.beingRemoved) {
      // ✅ shouldApply를 직접 호출하면 (applyAbAttrs → canApplyAbility) 재귀 위험이 있으니,
      // ✅ shouldApply가 의존하는 "공통 정책"만 여기서 '가볍게' 재현해서 판정한다.
      const isAbilityGuardActiveForThisPokemon = (): boolean => {
        // 0) 해당 포켓몬이 AbilityGuard를 실제로 들고 있어야 함
        const hasGuardItem =
          !isTrapItemBanned(this.isPlayer())
          && (this.getHeldItems?.().some(it => it instanceof AbilityGuardItemModifier && !isTrapItemSealed(it))
            ?? false);
        if (!hasGuardItem || blocksHeldItemsByCoercive(this)) {
          return false;
        }

        // 1) 매직룸이면 아이템 전반 무효 → 가드도 무효
        if (arena.hasTag(ArenaTagType.MAGIC_ROOM)) {
          return false;
        }

        // 2) 금제(Embargo)면 해당 배틀러 아이템 무효 → 가드도 무효
        if (this.getTag?.(BattlerTagType.EMBARGO)) {
          return false;
        }

        // 3) 서투름(klutz)면 본인 아이템 무효 → 가드도 무효
        //    (너 엔진에서 hasAbility(AbilityId.KLUTZ, true) 형태면 이렇게)
        if (this.hasAbility?.(AbilityId.KLUTZ, true)) {
          return false;
        }

        // ✅ commensal/공유 같은 특수 규칙이 shouldApply에 더 있다면,
        // ✅ 그중 "다른 시스템 호출 없이 판정 가능한 것"만 여기에도 추가하면 됨.

        return true;
      };

      const hasActiveAbilityGuard = isAbilityGuardActiveForThisPokemon();

      console.log("[canApplyAbility] NeutralizingGas check", {
        pokemon: this.name,
        hasActiveAbilityGuard,
      });

      // ✅ "유효한" AbilityGuard일 때만 → 가스 무시
      if (hasActiveAbilityGuard) {
        return baseOk;
      }

      // (이 아래는 기존 로직 그대로)
      const thisAbilitySuppressing = ability.hasAttr("PreLeaveFieldRemoveSuppressAbilitiesSourceAbAttr");
      const hasSuppressingAbility = this.hasAbilityWithAttr("PreLeaveFieldRemoveSuppressAbilitiesSourceAbAttr", false);

      const unsuppressable =
        !ability.isSuppressable
        || thisAbilitySuppressing
        || (hasSuppressingAbility && !suppressAbilitiesTag.shouldApplyToSelf());

      if (!unsuppressable) {
        return false;
      }
    }

    // 4) 최종 조건
    return baseOk;
  }

  public applyAbilityAttrsByKey<P extends AbAttrBaseParams>(
    attrKey: AbAttrString,
    params: P,
    canApply = true,
    ignoreOverride = false,
  ): void {
    // 메인 특성
    const ability = this.getAbility(ignoreOverride);
    if (!canApply || this.canApplyAbility(false)) {
      for (const attr of ability.getAttrs(attrKey)) {
        if ((attr as any).canApply?.(params)) {
          (attr as any).apply?.(params);
        }
      }
    }

    // 패시브 특성
    if (this.hasPassive()) {
      const passiveAbility = this.getPassiveAbility();
      if (!canApply || this.canApplyAbility(true)) {
        for (const attr of passiveAbility.getAttrs(attrKey)) {
          if ((attr as any).canApply?.(params)) {
            (attr as any).apply?.(params);
          }
        }
      }
    }
  }

  /**
   * Check whether a pokemon has the specified ability in effect, either as a normal or passive ability.
   * Accounts for all the various effects which can disable or modify abilities.
   * @param ability - The {@linkcode Abilities | Ability} to check for
   * @param canApply - Whether to check if the ability is currently active; default `true`
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @returns Whether this {@linkcode Pokemon} has the given ability
   */
  public hasAbility(ability: AbilityId, canApply = true, ignoreOverride = false): boolean {
    if (canApply && blocksAbilityByDistortedWorld(this)) {
      return false;
    }
    if (this.getAbility(ignoreOverride).id === ability && (!canApply || this.canApplyAbility())) {
      return true;
    }
    return this.getPassiveAbility().id === ability && this.hasPassive() && (!canApply || this.canApplyAbility(true));
  }

  /**
   * Check whether this pokemon has an ability with the specified attribute in effect, either as a normal or passive ability.
   * Accounts for all the various effects which can disable or modify abilities.
   * @param attrType - The {@linkcode AbAttr | attribute} to check for
   * @param canApply - Whether to check if the ability is currently active; default `true`
   * @param ignoreOverride - Whether to ignore any overrides caused by {@linkcode MoveId.TRANSFORM | Transform}; default `false`
   * @returns Whether this Pokemon has an ability with the given {@linkcode AbAttr}.
   */
  public hasActiveImpregnable(): boolean {
    if (blocksAbilityByDistortedWorld(this)) {
      return false;
    }
    return (
      (this.getAbility().hasAttr("ImpregnableAbAttr") && this.canApplyAbility(false, true))
      || (this.hasPassive()
        && this.getPassiveAbility().hasAttr("ImpregnableAbAttr")
        && this.canApplyAbility(true, true))
    );
  }

  public hasAbilityWithAttr(attrType: AbAttrString, canApply = true, ignoreOverride = false): boolean {
    if (canApply && blocksAbilityByDistortedWorld(this)) {
      return false;
    }
    if ((!canApply || this.canApplyAbility()) && this.getAbility(ignoreOverride).hasAttr(attrType)) {
      return true;
    }
    return this.hasPassive() && (!canApply || this.canApplyAbility(true)) && this.getPassiveAbility().hasAttr(attrType);
  }

  /**
   * Return the ability priorities of the pokemon's ability and, if enabled, its passive ability
   * @returns A tuple containing the ability priorities of the pokemon
   */
  public getAbilityPriorities(): [number] | [activePriority: number, passivePriority: number] {
    const abilityPriority = this.getAbility().postSummonPriority;
    if (this.hasPassive()) {
      return [abilityPriority, this.getPassiveAbility().postSummonPriority];
    }
    return [abilityPriority];
  }

  /**
   * Gets the weight of the Pokemon with subtractive modifiers (Autotomize) happening first
   * and then multiplicative modifiers happening after (Heavy Metal and Light Metal)
   * @returns the kg of the Pokemon (minimum of 0.1)
   */
  public getWeight(): number {
    const autotomizedTag = this.getTag(AutotomizedTag);
    let weightRemoved = 0;
    if (autotomizedTag != null) {
      weightRemoved = 100 * autotomizedTag.autotomizeCount;
    }

    const beastStackTag = this.getTag(BeastStackTag);
    let weightAdded = 0;
    if (beastStackTag != null) {
      weightAdded = beastStackTag.weightAdded;
    }

    const minWeight = 0.1;
    const weight = new NumberHolder(this.species.weight - weightRemoved + weightAdded);

    applyAbAttrs("WeightMultiplierAbAttr", { pokemon: this, weight });
    return Math.max(minWeight, weight.value);
  }

  /**
   * @returns the pokemon's current tera {@linkcode PokemonType}
   */
  getTeraType(): PokemonType {
    if (this.hasSpecies(SpeciesId.TERAPAGOS)) {
      return PokemonType.STELLAR;
    }
    if (this.hasSpecies(SpeciesId.OGERPON)) {
      const ogerponForm = this.species.speciesId === SpeciesId.OGERPON ? this.formIndex : this.fusionFormIndex;
      switch (ogerponForm) {
        case 0:
        case 4:
          return PokemonType.GRASS;
        case 1:
        case 5:
          return PokemonType.WATER;
        case 2:
        case 6:
          return PokemonType.FIRE;
        case 3:
        case 7:
          return PokemonType.ROCK;
      }
    }
    return this.teraType;
  }

  public isGrounded(): boolean {
    return (
      !!this.getTag(GroundedTag)
      || (!this.isOfType(PokemonType.FLYING, true, true)
        && !this.hasAbility(AbilityId.LEVITATE)
        && !this.getTag(BattlerTagType.FLOATING)
        && !this.getTag(SemiInvulnerableTag))
    );
  }

  public increaseMovePower(mult: number, label = "기술 위력 보정"): void {
    const move = (this as any).currentMove;
    if (!move) {
      return;
    }

    (this as any).turnData ??= {};
    const td = (this as any).turnData;

    const before = td.movePowerMultiplier ?? 1;
    const after = before * mult;

    td.movePowerMultiplier = after;
    td.lastPowerBoostName = label;
  }

  public getHeldBerryTypes(): BerryType[] {
    const mods = globalScene
      .getModifiers(BerryModifier, this.isPlayer())
      .filter((m: any) => m instanceof BerryModifier && m.pokemonId === this.id) as BerryModifier[];

    return mods.filter(m => !m.consumed).map(m => m.berryType);
  }

  public getHeldBerryType(): BerryType | undefined {
    const mods = globalScene
      .getModifiers(BerryModifier, this.isPlayer())
      .filter((m: any) => m instanceof BerryModifier && m.pokemonId === this.id) as BerryModifier[];

    // consumed 아닌 것만
    const active = mods.filter(m => !m.consumed);

    // (선택) 지금 당장 발동 가능한 베리(shouldApply) 우선
    const usable = active.find(m => {
      const baseOk = PokemonHeldItemModifier.prototype.shouldApply.call(m, this);
      return baseOk && m.shouldApply(this);
    });

    const picked = usable ?? active[0];

    console.log(
      "[getHeldBerryType]",
      this.name,
      "mods=",
      active.map(m => BerryType[m.berryType]),
      "picked=",
      picked ? BerryType[picked.berryType] : "none",
    );
    return picked?.berryType;
  }

  private consumePriorityBerry(user: Pokemon, berryType: BerryType) {
    const berry = globalScene
      .getActiveModifiers(BerryModifier, user.isPlayer())
      .find(
        (m: any) => m instanceof BerryModifier && m.pokemonId === user.id && m.berryType === berryType && !m.consumed,
      ) as BerryModifier | undefined;

    if (!berry) {
      return false;
    }

    const baseOk = PokemonHeldItemModifier.prototype.shouldApply.call(berry, user);
    const ok = baseOk && berry.shouldApply(user);
    if (!ok) {
      return false;
    }

    // BerryPhase와 동일하게
    globalScene.phaseManager.unshiftNew(
      "CommonAnimPhase",
      user.getBattlerIndex(),
      user.getBattlerIndex(),
      CommonAnim.USE_ITEM,
    );

    berry.apply(user);

    if (berry.consumed) {
      berry.consumed = false;
      user.loseHeldItem(berry);
    }

    globalScene.eventTarget.dispatchEvent(new BerryUsedEvent(berry));
    globalScene.updateModifiers(user.isPlayer());
    applyAbAttrs("HealFromBerryUseAbAttr", { pokemon: user });

    return true;
  }

  /**
   * Determines whether this Pokemon is prevented from running or switching due
   * to effects from moves and/or abilities.
   * @param trappedAbMessages - If defined, ability trigger messages
   * (e.g. from Shadow Tag) are forwarded through this array.
   * @param simulated - If `true`, applies abilities via simulated calls.
   * @returns `true` if the pokemon is trapped
   */
  public isTrapped(trappedAbMessages: string[] = [], simulated = true, forSwitch = false): boolean {
    const commandedTag = this.getTag(BattlerTagType.COMMANDED);
    if (commandedTag?.getSourcePokemon()?.isActive(true)) {
      return true;
    }

    if ((forSwitch && this.hasAbility(AbilityId.ZERO_TO_HERO)) || this.isOfType(PokemonType.GHOST)) {
      return false;
    }

    /** Holds whether the pokemon is trapped due to an ability */
    const trapped = new BooleanHolder(false);
    /**
     * Contains opposing Pokemon (Enemy/Player Pokemon) depending on perspective
     * Afterwards, it filters out Pokemon that have been switched out of the field so trapped abilities/moves do not trigger
     */
    const opposingFieldUnfiltered = this.isPlayer() ? globalScene.getEnemyField() : globalScene.getPlayerField();
    const opposingField = opposingFieldUnfiltered.filter(enemyPkm => enemyPkm.switchOutStatus === false);

    for (const opponent of opposingField) {
      applyAbAttrs("CheckTrappedAbAttr", { pokemon: opponent, trapped, opponent: this, simulated }, trappedAbMessages);
    }

    const side = this.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    return (
      trapped.value || !!this.getTag(TrappedTag) || !!globalScene.arena.getTagOnSide(ArenaTagType.FAIRY_LOCK, side)
    );
  }

  /**
   * Calculates the type of a move when used by this Pokemon after
   * type-changing move and ability attributes have applied.
   * @param move - {@linkcode Move} The move being used.
   * @param simulated - If `true`, prevents showing abilities applied in this calculation.
   * @returns The {@linkcode PokemonType} of the move after attributes are applied
   */
  public getMoveType(move: Move, simulated = true): PokemonType {
    const moveTypeHolder = new NumberHolder(move.type);

    applyMoveAttrs("VariableMoveTypeAttr", this, null, move, moveTypeHolder);

    const power = new NumberHolder(move.power);

    applyAbAttrs("MoveTypeChangeAbAttr", {
      pokemon: this,
      move,
      simulated,
      moveType: moveTypeHolder,
      power,
      opponent: this,
    });

    // If the user is terastallized and the move is tera blast, or tera starstorm that is stellar type,
    // then bypass the check for ion deluge and electrify
    if (
      this.isTerastallized
      && (move.id === MoveId.TERA_BLAST
        || (move.id === MoveId.TERA_STARSTORM && moveTypeHolder.value === PokemonType.STELLAR))
    ) {
      return moveTypeHolder.value as PokemonType;
    }

    globalScene.arena.applyTags(ArenaTagType.ION_DELUGE, simulated, moveTypeHolder);
    if (this.getTag(BattlerTagType.ELECTRIFIED)) {
      moveTypeHolder.value = PokemonType.ELECTRIC;
    }

    return moveTypeHolder.value as PokemonType;
  }

  public getMoveTypeAgainst(move: Move, opponent: Pokemon, simulated = true): PokemonType {
    const moveTypeHolder = new NumberHolder(move.type);

    applyMoveAttrs("VariableMoveTypeAttr", this, null, move, moveTypeHolder);

    const power = new NumberHolder(move.power);
    if (!blocksOffensiveAbility(opponent, this, move)) {
      applyAbAttrs("MoveTypeChangeAbAttr", {
        pokemon: this,
        move,
        simulated,
        moveType: moveTypeHolder,
        power,
        opponent,
      });
    }

    // ✅ 테라 특례 (원본 보존)
    if (
      this.isTerastallized
      && (move.id === MoveId.TERA_BLAST
        || (move.id === MoveId.TERA_STARSTORM && moveTypeHolder.value === PokemonType.STELLAR))
    ) {
      return moveTypeHolder.value as PokemonType;
    }

    // ✅ Legend Plate (type + 함수 존재로 안전하게)
    const held = this.getActiveHeldItems?.() ?? [];

    const plate = held.find(
      (m: any) =>
        m instanceof LegendPlateModifier
        || m?.constructor?.name === "LegendPlateModifier"
        || m?.typeId === "LEGEND_PLATE"
        || m?.localeKey === "modifierType:ModifierType.LEGEND_PLATE",
    ) as LegendPlateModifier | undefined;

    console.log("[LP][Against] plate=", {
      found: !!plate,
      ctor: plate?.constructor?.name,
      typeId: (plate as any)?.typeId,
      localeKey: (plate as any)?.localeKey,
    });

    if (plate?.tryApplyLegendPlate) {
      plate.tryApplyLegendPlate({
        user: this,
        target: opponent,
        move,
        moveTypeHolder,
        simulated,
      });
    }

    // 이후 ion deluge / electrify 등 기존 로직 유지
    globalScene.arena.applyTags(ArenaTagType.ION_DELUGE, simulated, moveTypeHolder);
    if (this.getTag(BattlerTagType.ELECTRIFIED)) {
      moveTypeHolder.value = PokemonType.ELECTRIC;
    }

    return moveTypeHolder.value as PokemonType;
  }

  /**
   * Calculates the effectiveness of a move against the Pokémon.
   * This includes modifiers from move and ability attributes.
   * @param source {@linkcode Pokemon} The attacking Pokémon.
   * @param move {@linkcode Move} The move being used by the attacking Pokémon.
   * @param ignoreAbility Whether to ignore abilities that might affect type effectiveness or immunity (defaults to `false`).
   * @param simulated Whether to apply abilities via simulated calls (defaults to `true`)
   * @param cancelled {@linkcode BooleanHolder} Stores whether the move was cancelled by a non-type-based immunity.
   * @param useIllusion - Whether we want the attack move effectiveness on the illusion or not
   * @returns The type damage multiplier, indicating the effectiveness of the move
   */
  getMoveEffectiveness(
    source: Pokemon,
    move: Move,
    ignoreAbility = false,
    simulated = true,
    cancelled?: BooleanHolder,
    useIllusion = false,
  ): TypeDamageMultiplier {
    // 틀깨기벨트/틀깨기 특성/기술의 특성 무시 플래그를 모두 반영한다.
    ignoreAbility ||= move.doesFlagEffectApply({ flag: MoveFlags.IGNORE_ABILITIES, user: source, target: this });
    if (this.turnData?.moveEffectiveness != null) {
      return this.turnData?.moveEffectiveness;
    }

    if (move.hasAttr("TypelessAttr")) {
      return 1;
    }
    const moveType = source.getMoveTypeAgainst(move, this, simulated);

    const typeMultiplier = new NumberHolder(
      move.category !== MoveCategory.STATUS || move.hasAttr("RespectAttackTypeImmunityAttr")
        ? this.getAttackTypeEffectiveness(moveType, source, false, simulated, move, useIllusion)
        : 1,
    );

    applyMoveAttrs("VariableMoveTypeMultiplierAttr", source, this, move, typeMultiplier);
    if (this.getTypes(true, true).find(t => move.isTypeImmune(source, this, t))) {
      typeMultiplier.value = 0;
    }

    if (this.getTag(TarShotTag) && moveType === PokemonType.FIRE) {
      typeMultiplier.value *= 2;
    }

    const cancelledHolder = cancelled ?? new BooleanHolder(false);

    const holderIsPlayer = this.isPlayer();
    const shootingDownGround = moveType === PokemonType.GROUND && canShootingDown(source, this, move);

    if (!shootingDownGround) {
      globalScene.applyModifiers(
        TypeImmunityModifier,
        this.isPlayer(), // 두 번째 인자: 어느 진영인지
        this, // 피격자
        source, // 공격자
        move,
        cancelledHolder,
        simulated,
        typeMultiplier,
      );
    }

    // ✅ 연습 대타 렌탈 풍선도 타입 면역에 직접 적용
    if (!shootingDownGround && (this as any).isPracticeDummy) {
      const practiceTypeImmunityMods = ((globalScene as any).practiceRentalModifiers ?? []).filter(
        (m: any) => m instanceof TypeImmunityModifier && m.pokemonId === this.id,
      );

      for (const mod of practiceTypeImmunityMods) {
        mod.apply?.(this, source, move, cancelledHolder, simulated, typeMultiplier);
      }
    }

    if (moveType === PokemonType.GROUND) {
      const hasAirBalloon = globalScene
        .getActiveModifiers(TypeImmunityModifier, holderIsPlayer)
        .some(mod => mod instanceof TypeImmunityModifier && mod.pokemonId === this.id);

      if (hasAirBalloon) {
        const isAllyMove = source.isPlayer() === this.isPlayer() && source !== this;
      }
    }

    // TypeMultiplierAbAttrParams is shared amongst the type of AbAttrs we will be invoking
    const commonAbAttrParams: TypeMultiplierAbAttrParams = {
      pokemon: this,
      opponent: source,
      move,
      cancelled: cancelledHolder,
      simulated,
      typeMultiplier,
    };
    if (!ignoreAbility) {
      // Extra ability-derived typing is applied after the real type chart/ordinary piercing.
      applyAbAttrs("DefenseTypeAffinityAbAttr", { ...commonAbAttrParams, moveType });
      applyAbAttrs("TypeImmunityAbAttr", commonAbAttrParams);

      globalScene.applyModifiers(
        GoldenBodyItemModifier,
        this.isPlayer(), // ✅ 두 번째 인자는 진영 여부
        this, // ✅ 피격자 (아이템 보유자)
        source, // 공격자
        move,
        cancelledHolder,
        simulated,
        typeMultiplier,
      );

      if (move.category === MoveCategory.STATUS) {
        const hasGoldenBody = globalScene
          .getActiveModifiers(GoldenBodyItemModifier, holderIsPlayer)
          .some(mod => mod instanceof GoldenBodyItemModifier && mod.pokemonId === this.id);

        if (hasGoldenBody) {
          const isAllyMove = source.isPlayer() === this.isPlayer() && source !== this;

          if (!isAllyMove) {
            cancelledHolder.value = true;
          }
        }
      }

      if (cancelledHolder.value) {
        return 0;
      }

      if (!cancelledHolder.value) {
        applyAbAttrs("MoveImmunityAbAttr", commonAbAttrParams);
      }

      console.debug(
        "[DEBUG] 방어자 heldItems:",
        this.getActiveHeldItems().map(h => h.constructor.name),
      );

      // ✅ --- Held Item PreDefend pass (텔레파시 포함) ---
      {
        const heldMods = this.getActiveHeldItems();

        // 1) applyAbAttrs 지원 HeldItem은 표준 PreDefend 호출
        for (const m of heldMods) {
          const attrItem = m as typeof m & { applyAbAttrs?: (...args: any[]) => void };
          if (typeof attrItem.applyAbAttrs === "function") {
            attrItem.applyAbAttrs("PreDefendAbAttr", {
              pokemon: this,
              opponent: source,
              move,
              cancelled: cancelledHolder,
              simulated,
              typeMultiplier,
            });
          }
        }

        // 2) applyAbAttrs가 없는 구버전/간이 아이템용 텔레파시 폴백
        if (!cancelledHolder.value) {
          // ✅ this + 같은 진영 아군 전체의 heldItems 수집
          const alliedPokemons = this.isPlayer() ? globalScene.getPlayerField() : globalScene.getEnemyField();

          const allHeldItems = alliedPokemons.flatMap(p => p?.getActiveHeldItems?.() ?? []);

          for (const m of allHeldItems) {
            const isTelepathy = m.constructor?.name === "TelepathyItemModifier" || m.type?.id === "lax_incense"; // 등록 id에 맞춰 조정
            if (!isTelepathy) {
              continue;
            }

            // 공격자가 아군이면 무시 (자기 진영끼리만 발동)
            if (!source || !("isPlayer" in source) || typeof move?.is !== "function") {
              continue;
            }

            const isAlly = source !== this && source.isPlayer() === this.isPlayer();

            // ✅ 아군 기술이 공격기이고 텔레파시 효과가 있으면 공격 무효화
            if (isAlly && move.is("AttackMove")) {
              cancelledHolder.value = true;
              console.debug(`[TelepathyItemModifier] ${this.name} 아군 보호 - ${move.name} 무효`);
              break;
            }
          }
        }

        // 텔레파시 등으로 이미 취소됐으면 즉시 종료
        if (cancelledHolder.value) {
          if (cancelled) {
            cancelled.value = true;
          }
          return 0;
        }
      }

      // 4. 실제로 맞는 경우에만 FieldPriorityMoveImmunityAbAttr 적용
      const defendingSidePlayField = this.isPlayer() ? globalScene.getPlayerField() : globalScene.getEnemyField();

      defendingSidePlayField.forEach(p =>
        applyAbAttrs("FieldPriorityMoveImmunityAbAttr", {
          pokemon: p,
          opponent: source,
          move,
          cancelled: cancelledHolder,
        }),
      );
    }

    // 선공기 차단 아이템 발동 조건: 상대가 사용하는 경우에만 적용
    if (source !== this) {
      // 1. Modifier 적용
      globalScene.applyModifiers(PreventPriorityMoveItemModifier, holderIsPlayer, cancelledHolder, source, move);

      // 2. HeldItemModifiers 중 확장 applyAbAttrs가 있는 도구만 처리.
      // 기존 globalScene.applyModifiers 호출은 그대로 보존합니다.
      const heldModifiers = this.getActiveHeldItems();
      for (const mod of heldModifiers) {
        const attrItem = mod as typeof mod & { applyAbAttrs?: (...args: any[]) => void };
        attrItem.applyAbAttrs?.(PreventPriorityMoveItemModifier, this, cancelledHolder, source, move);
      }

      // 3. 차단 여부 확인
      if (cancelledHolder.value) {
        return 0; // 선공기술을 차단했으므로 대미지 계산을 0으로 설정
      }
    }

    const immuneTags = this.findTags(tag => tag instanceof TypeImmuneTag && tag.immuneType === moveType);
    for (const tag of immuneTags) {
      if (shootingDownGround && tag.tagType === BattlerTagType.FLOATING) {
        continue;
      }
      if (move && !move.getAttrs("HitsTagAttr").some(attr => attr.tagType === tag.tagType)) {
        typeMultiplier.value = 0;
        break;
      }
    }

    if (!ignoreAbility && move.category !== MoveCategory.STATUS) {
      applyAbAttrs("FullHpResistTypeAbAttr", commonAbAttrParams);
    }

    if (move.category === MoveCategory.STATUS && move.hitsSubstitute(source, this)) {
      console.log("Move hits substitute, setting multiplier to 0");
      typeMultiplier.value = 0;
    }

    if (cancelledHolder.value) {
      return 0;
    }

    // 뒤틀린세계: 보유자가 받는 공격은 원래 무효(0배)이면 그대로 무효,
    // 무효가 아닌 공격만 0.5배로 통일한다. 보유자의 공격은 0배를 1배로 관통한다.
    // 방어/상태기와 다른 별도 취소(방어, 아이템 차단 등)는 건드리지 않는다.
    const distortedWorldHolder = getActiveLawAbilityHolder("DistortedWorldAbAttr");
    if (distortedWorldHolder && move.category !== MoveCategory.STATUS) {
      if (this === distortedWorldHolder && source !== this) {
        return (typeMultiplier.value === 0 ? 0 : 0.5) as TypeDamageMultiplier;
      }
      if (source === distortedWorldHolder && typeMultiplier.value === 0) {
        return 1 as TypeDamageMultiplier;
      }
    }

    return typeMultiplier.value as TypeDamageMultiplier;
  }

  /**
   * Calculates the move's type effectiveness multiplier based on the target's type/s.
   * @param moveType {@linkcode PokemonType} the type of the move being used
   * @param source {@linkcode Pokemon} the Pokemon using the move
   * @param ignoreStrongWinds whether or not this ignores strong winds (anticipation, forewarn, stealth rocks)
   * @param simulated tag to only apply the strong winds effect message when the move is used
   * @param move (optional) the move whose type effectiveness is to be checked. Used for applying {@linkcode VariableMoveTypeChartAttr}
   * @param useIllusion - Whether we want the attack type effectiveness on the illusion or not
   * @returns a multiplier for the type effectiveness
   */
  getAttackTypeEffectiveness(
    moveType: PokemonType,
    source?: Pokemon,
    ignoreStrongWinds = false,
    simulated = true,
    move?: Move,
    useIllusion = false,
  ): TypeDamageMultiplier {
    const distortedWorldHolder = getActiveLawAbilityHolder("DistortedWorldAbAttr");
    if (moveType === PokemonType.STELLAR) {
      return this.isTerastallized ? 2 : 1;
    }

    const types = this.getTypes(true, true, undefined, useIllusion);
    const arena = globalScene.arena;

    // Handle flying v ground type immunity without removing flying type so effective types are still effective
    if (
      moveType === PokemonType.GROUND
      && (this.isGrounded()
        || arena.hasTag(ArenaTagType.GRAVITY)
        || (source && move && canShootingDown(source, this, move)))
    ) {
      const flyingIndex = types.indexOf(PokemonType.FLYING);
      if (flyingIndex > -1) {
        types.splice(flyingIndex, 1);
      }
    }

    // 면역 무시 여부 초기화
    const ignoreImmunity = new BooleanHolder(false);

    // Calculate the base multiplier for all types
    let multiplier = types
      .map(defType => {
        const typeMultiplier = new NumberHolder(getTypeDamageMultiplier(moveType, defType));
        applyChallenges(ChallengeType.TYPE_EFFECTIVENESS, typeMultiplier);

        if (move) {
          applyMoveAttrs("VariableMoveTypeChartAttr", null, this, move, typeMultiplier, defType);
        }

        // ✅ defType마다 새로 (공유 금지!)
        const ignoreImmunity = new BooleanHolder(false);

        // 1) 능력 기반 면역 무시(너가 계속 쓰고 싶다면)
        if (
          source?.isActive(true)
          && (!move || !blocksOffensiveAbility(this, source, move))
          && source.hasAbilityWithAttr("IgnoreTypeImmunityAbAttr")
        ) {
          applyAbAttrs("IgnoreTypeImmunityAbAttr", {
            pokemon: source,
            cancelled: ignoreImmunity,
            simulated,
            moveType,
            defenderType: defType,
            // (가능하면) typeMultiplier도 넘기는 게 더 깔끔함:
            // multiplier: typeMultiplier,
          });
        }

        const heldItems = (source?.getActiveHeldItems?.() ?? []) as any[];

        for (const mod of heldItems) {
          // 2) 기존 IgnoreTypeImmunityModifier
          if (mod instanceof IgnoreTypeImmunityModifier) {
            mod.applyAbAttrs(undefined, source!, ignoreImmunity, moveType, defType, typeMultiplier);
            continue;
          }

          // 3) SBOO(감청빛크리스탈) (너가 쓰던 것)
          const sb: any = mod;
          if (sb?.__SBOO === true) {
            if (typeof sb.hasMatchingSpecies === "function" && !sb.hasMatchingSpecies(source)) {
              continue;
            }

            if (typeof sb.applyIgnoreTypeImmunity === "function") {
              const applied = sb.applyIgnoreTypeImmunity(source, moveType, defType, typeMultiplier, simulated);
              if (applied) {
                ignoreImmunity.value = true;
                break;
              }
            }
            continue;
          }

          // ✅ 4) UltraBeadModifier (울트라일 때만 0→1)
          if (mod instanceof UltraBeadModifier) {
            // mod.isActive가 private면, 여기서는 조건을 직접 검사해야 함
            const isUltra =
              source?.getSpeciesForm(true).speciesId === SpeciesId.NECROZMA && source?.getFormKey() === "ultra";

            if (!isUltra) {
              continue;
            }

            if (typeMultiplier.value === 0) {
              typeMultiplier.value = 1;
              ignoreImmunity.value = true;
              break;
            }
          }
        }

        // ✅ 최종 적용 (이 줄은 유지해도 되고, Ultra에서 이미 1로 바꿔줬으면 사실상 redundant)
        if (ignoreImmunity.value && typeMultiplier.value === 0) {
          typeMultiplier.value = 1;
        }

        // ExposedTag 같은 기존 로직은 그대로
        const exposedTags = this.findTags(tag => tag instanceof ExposedTag) as ExposedTag[];
        if (exposedTags.some(t => t.ignoreImmunity(defType, moveType)) && typeMultiplier.value === 0) {
          typeMultiplier.value = 1;
        }

        return typeMultiplier.value;
      })
      .reduce((acc, cur) => acc * cur, 1) as TypeDamageMultiplier;

    const typeMultiplierAgainstFlying = new NumberHolder(getTypeDamageMultiplier(moveType, PokemonType.FLYING));
    applyChallenges(ChallengeType.TYPE_EFFECTIVENESS, typeMultiplierAgainstFlying);
    // Handle strong winds lowering effectiveness of types super effective against pure flying
    if (
      !ignoreStrongWinds
      && arena.weather?.weatherType === WeatherType.STRONG_WINDS
      && !arena.weather.isEffectSuppressed()
      && this.isOfType(PokemonType.FLYING)
      && typeMultiplierAgainstFlying.value === 2
    ) {
      multiplier /= 2;
      if (!simulated) {
        globalScene.phaseManager.queueMessage(i18next.t("weather:strongWindsEffectMessage"));
      }
    }
    if (distortedWorldHolder && source && this === distortedWorldHolder && source !== this) {
      return (multiplier === 0 ? 0 : 0.5) as TypeDamageMultiplier;
    }
    if (distortedWorldHolder && source === distortedWorldHolder && multiplier === 0) {
      return 1 as TypeDamageMultiplier;
    }
    return multiplier as TypeDamageMultiplier;
  }

  /**
   * Computes the given Pokemon's matchup score against this Pokemon.
   * In most cases, this score ranges from near-zero to 16, but the maximum possible matchup score is 64.
   * @param opponent {@linkcode Pokemon} The Pokemon to compare this Pokemon against
   * @returns A score value based on how favorable this Pokemon is when fighting the given Pokemon
   */
  getMatchupScore(opponent: Pokemon): number {
    const enemyTypes = opponent.getTypes(true, false, false, true);
    /** Is this Pokemon faster than the opponent? */
    const outspeed =
      (this.isActive(true) ? this.getEffectiveStat(Stat.SPD, opponent) : this.getStat(Stat.SPD, false))
      >= opponent.getEffectiveStat(Stat.SPD, this);

    /**
     * Favor safe answers to the opponent's most threatening visible type.
     * The defensive score is capped at 4.
     */
    const defensiveThreats = enemyTypes.map(type => this.getAttackTypeEffectiveness(type, opponent, false, true));
    const worstThreat = Math.max(...defensiveThreats, 0.25);
    const averageThreat = defensiveThreats.length
      ? defensiveThreats.reduce((sum, threat) => sum + threat, 0) / defensiveThreats.length
      : 1;
    const defScore = 1 / Math.max(0.25, worstThreat * 0.75 + averageThreat * 0.25);

    const moveset = this.moveset;
    let moveAtkScoreLength = 0;
    let atkScore = 0;
    let bestAtkScore = 0;
    for (const move of moveset) {
      const resolvedMove = move.getMove();
      // NOTE: Counter and Mirror Coat are considered as attack moves here
      if (resolvedMove.category === MoveCategory.STATUS || move.getPpRatio() <= 0) {
        continue;
      }
      const moveType = resolvedMove.type;
      let thisScore = opponent.getAttackTypeEffectiveness(moveType, this, false, true, undefined, true);

      // Add STAB multiplier for attack type effectiveness.
      // For now, simply don't apply STAB to moves that may change type
      if (this.getTypes(true).includes(moveType) && !move.getMove().hasAttr("VariableMoveTypeAttr")) {
        thisScore *= 1.5;
      }

      // The most promising known move matters more than three redundant/resisted moves.
      const power = resolvedMove.calculateEffectivePower(this);
      if (Number.isFinite(power) && power > 0) {
        thisScore *= Math.max(0.4, Math.min(1.5, power / 80));
      }
      if (!resolvedMove.hasAttr("VariableAtkAttr")) {
        const offensiveStat = resolvedMove.category === MoveCategory.PHYSICAL ? Stat.ATK : Stat.SPATK;
        const highest = Math.max(this.getStat(Stat.ATK), this.getStat(Stat.SPATK), 1);
        thisScore *= Math.max(0.25, this.getStat(offensiveStat) / highest);
      }
      atkScore += thisScore;
      bestAtkScore = Math.max(bestAtkScore, thisScore);
      moveAtkScoreLength++;
    }
    // Favor the best move while retaining a small contribution from coverage.
    atkScore = 0.75 * bestAtkScore + 0.25 * (atkScore / (moveAtkScoreLength || 1));
    /**
     * Based on this Pokemon's HP ratio compared to that of the opponent.
     * This ratio is multiplied by 1.5 if this Pokemon outspeeds the opponent;
     * however, the final ratio cannot be higher than 1.
     */
    const hpRatio = this.getHpRatio();
    const oppHpRatio = opponent.getHpRatio();
    // TODO: use better logic for predicting whether the pokemon "is dying"
    // E.g., perhaps check if it would faint if the opponent were to use the same move it just used
    // (twice if the user is slower)
    const isDying = hpRatio <= 0.2;
    let hpDiffRatio = hpRatio + (1 - oppHpRatio);
    if (isDying && this.isActive(true)) {
      //It might be a sacrifice candidate if hp under 20%
      const badMatchup = atkScore < 1.5 && defScore < 1.5;
      if (!outspeed && badMatchup) {
        //It might not be a worthy sacrifice if it doesn't outspeed or doesn't do enough damage
        hpDiffRatio *= 0.85;
      } else {
        hpDiffRatio = 1 - hpRatio + (outspeed ? 0.2 : 0.1);
      }
    } else if (outspeed) {
      hpDiffRatio *= 1.25;
    } else if (hpRatio > 0.2 && hpRatio <= 0.4) {
      // Might be considered to be switched because it's not in low enough health
      hpDiffRatio *= 0.5;
    }
    return (atkScore + defScore) * Math.min(hpDiffRatio, 1);
  }

  getEvolution(): SpeciesFormEvolution | null {
    const companionTargetSpeciesId =
      (this as any).companionTargetEvolutionSpeciesId ?? (this as any).companionTargetSpeciesId;

    const companionTargetFormKey = (this as any).companionTargetEvolutionFormKey;

    if (pokemonEvolutions.hasOwnProperty(this.species.speciesId)) {
      const evolutions = pokemonEvolutions[this.species.speciesId];

      for (const e of evolutions) {
        // ========================================
        // 동료 포켓몬이면 지정된 최종 진화계통만 허용
        // ========================================
        if (companionTargetSpeciesId != null) {
          let cursor = companionTargetSpeciesId as SpeciesId;
          let belongsToTargetLine = false;

          while (true) {
            if (e.speciesId === cursor) {
              belongsToTargetLine = true;
              break;
            }

            if (!pokemonPrevolutions.hasOwnProperty(cursor)) {
              break;
            }

            cursor = pokemonPrevolutions[cursor] as SpeciesId;
          }

          if (!belongsToTargetLine) {
            continue;
          }

          // 같은 종에서 폼이 갈리는 경우
          // 예: 루가루암, 스트린더
          if (
            companionTargetFormKey != null
            && e.speciesId === companionTargetSpeciesId
            && e.evoFormKey !== companionTargetFormKey
          ) {
            continue;
          }
        }

        if (e.validate(this)) {
          return e;
        }
      }
    }

    if (this.isFusion() && this.fusionSpecies && pokemonEvolutions.hasOwnProperty(this.fusionSpecies.speciesId)) {
      const fusionEvolutions = pokemonEvolutions[this.fusionSpecies.speciesId].map(
        e => new FusionSpeciesFormEvolution(this.species.speciesId, e),
      );

      for (const fe of fusionEvolutions) {
        if (fe.validate(this)) {
          return fe;
        }
      }
    }

    return null;
  }

  /**
   * Gets all level up moves in a given range for a particular pokemon.
   * @param {number} startingLevel Don't include moves below this level
   * @param {boolean} includeEvolutionMoves Whether to include evolution moves
   * @param {boolean} simulateEvolutionChain Whether to include moves from prior evolutions
   * @param {boolean} includeRelearnerMoves Whether to include moves that would require a relearner. Note the move relearner inherently allows evolution moves
   * @returns {LevelMoves} A list of moves and the levels they can be learned at
   */
  getLevelMoves(
    startingLevel?: number,
    includeEvolutionMoves = false,
    simulateEvolutionChain = false,
    includeRelearnerMoves = false,
    learnSituation: LearnMoveSituation = LearnMoveSituation.MISC,
  ): LevelMoves {
    const ret: LevelMoves = [];
    let levelMoves: LevelMoves = [];
    if (!startingLevel) {
      startingLevel = this.level;
    }
    if (learnSituation === LearnMoveSituation.EVOLUTION_FUSED && this.fusionSpecies) {
      // For fusion evolutions, get ONLY the moves of the component mon that evolved
      levelMoves = this.getFusionSpeciesForm(true)
        .getLevelMoves()
        .filter(
          lm =>
            (includeEvolutionMoves && lm[0] === EVOLVE_MOVE)
            || (includeRelearnerMoves && lm[0] === RELEARN_MOVE)
            || lm[0] > 0,
        );
    } else {
      if (simulateEvolutionChain) {
        const evolutionChain = this.species.getSimulatedEvolutionChain(
          this.level,
          this.hasTrainer(),
          this.isBoss(),
          this.isPlayer(),
        );
        for (let e = 0; e < evolutionChain.length; e++) {
          // TODO: Might need to pass specific form index in simulated evolution chain
          const speciesLevelMoves = getPokemonSpeciesForm(evolutionChain[e][0], this.formIndex).getLevelMoves();
          if (includeRelearnerMoves) {
            levelMoves.push(...speciesLevelMoves);
          } else {
            levelMoves.push(
              ...speciesLevelMoves.filter(
                lm =>
                  (includeEvolutionMoves && lm[0] === EVOLVE_MOVE)
                  || ((!e || lm[0] > 1) && (e === evolutionChain.length - 1 || lm[0] <= evolutionChain[e + 1][1])),
              ),
            );
          }
        }
      } else {
        levelMoves = this.getSpeciesForm(true)
          .getLevelMoves()
          .filter(
            lm =>
              (includeEvolutionMoves && lm[0] === EVOLVE_MOVE)
              || (includeRelearnerMoves && lm[0] === RELEARN_MOVE)
              || lm[0] > 0,
          );
      }
      if (this.fusionSpecies && learnSituation !== LearnMoveSituation.EVOLUTION_FUSED_BASE) {
        // For fusion evolutions, get ONLY the moves of the component mon that evolved
        if (simulateEvolutionChain) {
          const fusionEvolutionChain = this.fusionSpecies.getSimulatedEvolutionChain(
            this.level,
            this.hasTrainer(),
            this.isBoss(),
            this.isPlayer(),
          );
          for (let e = 0; e < fusionEvolutionChain.length; e++) {
            // TODO: Might need to pass specific form index in simulated evolution chain
            const speciesLevelMoves = getPokemonSpeciesForm(
              fusionEvolutionChain[e][0],
              this.fusionFormIndex,
            ).getLevelMoves();
            if (includeRelearnerMoves) {
              levelMoves.push(
                ...speciesLevelMoves.filter(
                  lm => (includeEvolutionMoves && lm[0] === EVOLVE_MOVE) || lm[0] !== EVOLVE_MOVE,
                ),
              );
            } else {
              levelMoves.push(
                ...speciesLevelMoves.filter(
                  lm =>
                    (includeEvolutionMoves && lm[0] === EVOLVE_MOVE)
                    || ((!e || lm[0] > 1)
                      && (e === fusionEvolutionChain.length - 1 || lm[0] <= fusionEvolutionChain[e + 1][1])),
                ),
              );
            }
          }
        } else {
          levelMoves.push(
            ...this.getFusionSpeciesForm(true)
              .getLevelMoves()
              .filter(
                lm =>
                  (includeEvolutionMoves && lm[0] === EVOLVE_MOVE)
                  || (includeRelearnerMoves && lm[0] === RELEARN_MOVE)
                  || lm[0] > 0,
              ),
          );
        }
      }
    }
    levelMoves.sort((lma: [number, number], lmb: [number, number]) => (lma[0] > lmb[0] ? 1 : lma[0] < lmb[0] ? -1 : 0));

    /**
     * Filter out moves not within the correct level range(s)
     * Includes moves below startingLevel, or of specifically level 0 if
     * includeRelearnerMoves or includeEvolutionMoves are true respectively
     */
    levelMoves = levelMoves.filter(lm => {
      const level = lm[0];
      const isRelearner = level < startingLevel;
      const allowedEvolutionMove = level === 0 && includeEvolutionMoves;

      return !(level > this.level) && (includeRelearnerMoves || !isRelearner || allowedEvolutionMove);
    });

    /**
     * This must be done AFTER filtering by level, else if the same move shows up
     * in levelMoves multiple times all but the lowest level one will be skipped.
     * This causes problems when there are intentional duplicates (i.e. Smeargle with Sketch)
     */
    if (levelMoves) {
      this.getUniqueMoves(levelMoves, ret);
    }

    return ret;
  }

  /**
   * Helper function for getLevelMoves.
   * Finds all non-duplicate items from the input, and pushes them into the output.
   * Two items count as duplicate if they have the same Move, regardless of level.
   *
   * @param levelMoves the input array to search for non-duplicates from
   * @param ret the output array to be pushed into.
   */
  private getUniqueMoves(levelMoves: LevelMoves, ret: LevelMoves): void {
    const uniqueMoves: MoveId[] = [];
    for (const lm of levelMoves) {
      if (!uniqueMoves.find(m => m === lm[1])) {
        uniqueMoves.push(lm[1]);
        ret.push(lm);
      }
    }
  }

  /**
   * Get a list of all egg moves
   *
   * @returns list of egg moves
   */
  getEggMoves(): MoveId[] | undefined {
    const currentSpecies = this.species.speciesId;
    const species =
      getEggMovePool(currentSpecies).length > 0 ? currentSpecies : this.getSpeciesForm(true).getRootSpeciesId(true);
    const entry = this.isPlayer() ? globalScene.gameData.starterData[getEggMoveOwner(species)] : undefined;
    const slots = getSpeciesEggMoveSlots(species, this.formIndex, entry);
    return slots.length > 0 ? slots.map(({ move }) => move) : undefined;
  }

  setMove(moveIndex: number, moveId: MoveId): void {
    if (moveId === MoveId.NONE) {
      return;
    }
    const move = new PokemonMove(moveId);
    this.moveset[moveIndex] = move;
    if (this.summonData.moveset) {
      this.summonData.moveset[moveIndex] = move;
    }
  }

  /**
   * 트레이너 설정 호환: 기존 기술을 지정 기술로 교체합니다.
   * 교체 대상 기술이 없다면 기술배치를 변경하지 않습니다.
   */
  replaceInMoveset(oldMoveId: MoveId, newMoveId: MoveId): void {
    if (newMoveId === MoveId.NONE || oldMoveId === newMoveId) {
      return;
    }

    const index = this.getMoveset().findIndex(move => move.moveId === oldMoveId);
    if (index < 0) {
      return;
    }
    this.setMove(index, newMoveId);
  }

  /**
   * 트레이너 설정 호환: 해당 기술(또는 조건에 맞는 기술)이 없는 경우 지정 칸에 추가합니다.
   * 조건 함수는 allMoves의 기술 데이터(Move)를 받습니다.
   */
  addIfNotInMoveset(moveId: MoveId, moveIndex: number, condition?: (move: Move) => boolean): void {
    if (moveId === MoveId.NONE || !Number.isInteger(moveIndex) || moveIndex < 0 || moveIndex >= 4) {
      return;
    }

    const moveset = this.getMoveset();
    if (moveset.some(move => move.moveId === moveId)) {
      return;
    }
    if (condition && moveset.some(move => condition(allMoves[move.moveId]))) {
      return;
    }

    // 보유 기술이 4개 미만일 때는 기존 기술을 덮어쓰지 않고 빈 칸을 활용합니다.
    const index = moveset.length < 4 ? moveset.length : moveIndex;
    this.setMove(index, moveId);
  }

  /**
   * Function that tries to set a Pokemon shiny based on the trainer's trainer ID and secret ID.
   * Endless Pokemon in the end biome are unable to be set to shiny
   *
   * The exact mechanic is that it calculates E as the XOR of the player's trainer ID and secret ID.
   * F is calculated as the XOR of the first 16 bits of the Pokemon's ID with the last 16 bits.
   * The XOR of E and F are then compared to the {@linkcode shinyThreshold} (or {@linkcode thresholdOverride} if set) to see whether or not to generate a shiny.
   * The base shiny odds are {@linkcode BASE_SHINY_CHANCE} / 65536
   * @param thresholdOverride number that is divided by 2^16 (65536) to get the shiny chance, overrides {@linkcode shinyThreshold} if set (bypassing shiny rate modifiers such as Shiny Charm)
   * @returns true if the Pokemon has been set as a shiny, false otherwise
   */
  trySetShiny(thresholdOverride?: number): boolean {
    // Shiny Pokemon should not spawn in the end biome in endless
    if (globalScene.gameMode.isEndless && globalScene.arena.biomeType === BiomeId.END) {
      return false;
    }

    const rand1 = (this.id & 0xffff0000) >>> 16;
    const rand2 = this.id & 0x0000ffff;

    const E = globalScene.gameData.trainerId ^ globalScene.gameData.secretId;
    const F = rand1 ^ rand2;

    const shinyThreshold = new NumberHolder(BASE_SHINY_CHANCE);

    if (thresholdOverride === undefined) {
      // ✅ 이벤트 처리 (기존)
      if (timedEventManager.isEventActive()) {
        const tchance = timedEventManager.getClassicTrainerShinyChance();
        if (this.isEnemy() && this.hasTrainer() && tchance > 0) {
          shinyThreshold.value = Math.max(tchance, shinyThreshold.value);
        } else {
          shinyThreshold.value *= timedEventManager.getShinyEncounterMultiplier();
        }
      }

      // ✅ 플레이어/야생만 샤이니 관련 보정 적용 (기존 의도 유지)
      if (this.isPlayer() || !this.hasTrainer()) {
        // ✅ (A) 플레이어 파티 특성 → shinyThreshold 보정 (엔트리 상시)
        const playerParty = (globalScene.getPlayerParty?.() as PlayerPokemon[]) ?? [];

        for (const p of playerParty) {
          if (!p) {
            continue;
          }

          // (선택) 기절/알/제외조건이 있다면 여기서 걸러도 됨
          // if (p.hp <= 0) continue;

          const before = shinyThreshold.value;

          applyAbAttrs("ShinyChanceAbAttr", {
            pokemon: p,
            threshold: shinyThreshold,
            isWild: !this.hasTrainer(),
            isPlayer: true,
            hasTrainer: this.hasTrainer(),
          });

          // ✅ 패시브까지 적용 (네 applyAbAttrs가 passive 플래그를 받는 구조라면)
          applyAbAttrs("ShinyChanceAbAttr", {
            pokemon: p,
            threshold: shinyThreshold,
            isWild: !this.hasTrainer(),
            isPlayer: true,
            hasTrainer: this.hasTrainer(),
            passive: true,
          } as any);

          if (shinyThreshold.value !== before) {
            console.log("[SHINY AB SOURCE]", {
              source: p.getName?.() ?? "unknown",
              ability: p.getAbility?.()?.name ?? p.getAbility?.()?.id ?? "unknown",
              before,
              after: shinyThreshold.value,
            });
          }
        }

        // ✅ (B) 기존 아이템/모디파이어 (샤이니참 등)
        globalScene.applyModifiers(ShinyRateBoosterModifier, true, shinyThreshold);
      }
    } else {
      // ✅ override면 그대로 (기존 동작 유지)
      shinyThreshold.value = thresholdOverride;
    }

    // ✅ 모든 보정 적용 후
    console.log("[SHINY CHECK]", {
      pokemon: this.getName?.() ?? this.id,
      base: BASE_SHINY_CHANCE,
      finalThreshold: shinyThreshold.value,
      rate: `${((shinyThreshold.value / 65536) * 100).toFixed(4)}%`,
      isPlayer: this.isPlayer(),
      hasTrainer: this.hasTrainer(),
    });

    this.shiny = (E ^ F) < shinyThreshold.value;

    if (this.shiny) {
      this.initShinySparkle();
    }

    return this.shiny;
  }

  /**
   * Function that tries to set a Pokemon shiny based on seed.
   * For manual use only, usually to roll a Pokemon's shiny chance a second time.
   * If it rolls shiny, or if it's already shiny, also sets a random variant and give the Pokemon the associated luck.
   *
   * The base shiny odds are {@linkcode BASE_SHINY_CHANCE} / `65536`
   * @param thresholdOverride number that is divided by `2^16` (`65536`) to get the shiny chance, overrides {@linkcode shinyThreshold} if set (bypassing shiny rate modifiers such as Shiny Charm)
   * @param applyModifiersToOverride If {@linkcode thresholdOverride} is set and this is true, will apply Shiny Charm and event modifiers to {@linkcode thresholdOverride}
   * @param useMarkLuck Apply wild mark luck to the shiny variant, not to the shiny encounter rate.
   * @returns `true` if the Pokemon has been set as a shiny, `false` otherwise
   */
  public trySetShinySeed(thresholdOverride?: number, applyModifiersToOverride?: boolean, useMarkLuck = false): boolean {
    if (!this.shiny) {
      const shinyThreshold = new NumberHolder(thresholdOverride ?? BASE_SHINY_CHANCE);

      if (applyModifiersToOverride) {
        if (timedEventManager.isEventActive()) {
          shinyThreshold.value *= timedEventManager.getShinyEncounterMultiplier();
        }

        const playerField = (globalScene.getPlayerField?.() as PlayerPokemon[]) ?? [];
        for (const p of playerField) {
          applyAbAttrs("ShinyChanceAbAttr", { pokemon: p, threshold: shinyThreshold });
        }

        globalScene.applyModifiers(ShinyRateBoosterModifier, true, shinyThreshold);
      }

      this.shiny = randSeedInt(65536) < shinyThreshold.value;
    }

    if (this.shiny) {
      this.variant = this.variant ?? 0;
      this.variant = Math.max(this.generateShinyVariant(useMarkLuck), this.variant) as Variant;
      this.luck = this.variant + 1 + (this.fusionShiny ? this.fusionVariant + 1 : 0);
      this.initShinySparkle();
    }

    return this.shiny;
  }

  /**
   * Generates a shiny variant.
   * @param useMarkLuck Apply raw party mark luck for newly generated wild Pokemon.
   * @returns `0-2`, with the following base probabilities (without mark luck):
   * - Has a 10% chance of returning `2` (epic variant)
   * - Has a 30% chance of returning `1` (rare variant)
   * - Has a 60% chance of returning `0` (basic shiny)
   */
  protected generateShinyVariant(useMarkLuck = false): Variant {
    // Shiny rarity is independent of the installed sprite/palette assets.
    if (!this.shiny) {
      return 0;
    }
    const quality = useMarkLuck ? globalScene.getMarkQualityBonus() : 0;

    // Preserve the original 10-way seeded roll when no quality bonus applies.
    const rollMax = quality > 0 ? 10000 : 10;
    const rareCutoff = Math.round((SHINY_VARIANT_CHANCE / 10 + 0.35 * quality) * rollMax);
    const epicCutoff = Math.round((SHINY_EPIC_CHANCE / 10 + 0.2 * quality) * rollMax);

    const rand = new NumberHolder(0);
    globalScene.executeWithSeedOffset(
      () => {
        rand.value = randSeedInt(rollMax);
      },
      this.id,
      globalScene.waveSeed,
    );

    if (rand.value < epicCutoff) {
      return 2;
    }
    if (rand.value < rareCutoff) {
      return 1;
    }
    return 0;
  }

  /**
   * Function that tries to set a Pokemon to have its hidden ability based on seed, if it exists.
   * For manual use only, usually to roll a Pokemon's hidden ability chance a second time.
   *
   * The base hidden ability odds are {@linkcode BASE_HIDDEN_ABILITY_CHANCE} / `65536`
   * @param thresholdOverride number that is divided by `2^16` (`65536`) to get the HA chance, overrides {@linkcode haThreshold} if set (bypassing HA rate modifiers such as Ability Charm)
   * @param applyModifiersToOverride If {@linkcode thresholdOverride} is set and this is true, will apply Ability Charm to {@linkcode thresholdOverride}
   * @returns `true` if the Pokemon has been set to have its hidden ability, `false` otherwise
   */
  public tryRerollHiddenAbilitySeed(thresholdOverride?: number, applyModifiersToOverride?: boolean): boolean {
    if (!this.species.abilityHidden) {
      return false;
    }
    const haThreshold = new NumberHolder(thresholdOverride ?? BASE_HIDDEN_ABILITY_CHANCE);
    if (applyModifiersToOverride && !this.hasTrainer()) {
      globalScene.applyModifiers(HiddenAbilityRateBoosterModifier, true, haThreshold);
    }

    if (randSeedInt(65536) < haThreshold.value) {
      this.abilityIndex = 2;
    }

    return this.abilityIndex === 2;
  }

  public generateFusionSpecies(forStarter?: boolean): void {
    const hiddenAbilityChance = new NumberHolder(BASE_HIDDEN_ABILITY_CHANCE);
    if (!this.hasTrainer()) {
      globalScene.applyModifiers(HiddenAbilityRateBoosterModifier, true, hiddenAbilityChance);
    }

    const hasHiddenAbility = !randSeedInt(hiddenAbilityChance.value);
    const randAbilityIndex = randSeedInt(2);

    const filter = !forStarter
      ? this.species.getCompatibleFusionSpeciesFilter()
      : (species: PokemonSpecies) => {
          return (
            pokemonEvolutions.hasOwnProperty(species.speciesId)
            && !pokemonPrevolutions.hasOwnProperty(species.speciesId)
            && !species.subLegendary
            && !species.legendary
            && !species.mythical
            && !species.isTrainerForbidden()
            && species.speciesId !== this.species.speciesId
            && species.speciesId !== SpeciesId.DITTO
          );
        };

    let fusionOverride: PokemonSpecies | undefined;

    if (forStarter && this.isPlayer() && Overrides.STARTER_FUSION_SPECIES_OVERRIDE) {
      fusionOverride = getPokemonSpecies(Overrides.STARTER_FUSION_SPECIES_OVERRIDE);
    } else if (this.isEnemy() && Overrides.ENEMY_FUSION_SPECIES_OVERRIDE) {
      fusionOverride = getPokemonSpecies(Overrides.ENEMY_FUSION_SPECIES_OVERRIDE);
    }

    this.fusionSpecies =
      fusionOverride
      ?? globalScene.randomSpecies(globalScene.currentBattle?.waveIndex || 0, this.level, false, filter, true);
    // A procedurally generated partner has no independently acquired mark.
    this.fusionMark = MarkId.NONE;
    this.fusionMarkLuck = 0;
    this.fusionAbilityIndex =
      this.fusionSpecies.abilityHidden && hasHiddenAbility
        ? 2
        : this.fusionSpecies.ability2 !== this.fusionSpecies.ability1
          ? randAbilityIndex
          : 0;
    this.fusionShiny = this.shiny;
    this.fusionVariant = this.variant;

    if (this.fusionSpecies.malePercent === null) {
      this.fusionGender = Gender.GENDERLESS;
    } else {
      const genderChance = (this.id % 256) * 0.390625;
      if (genderChance < this.fusionSpecies.malePercent) {
        this.fusionGender = Gender.MALE;
      } else {
        this.fusionGender = Gender.FEMALE;
      }
    }

    this.fusionFormIndex = globalScene.getSpeciesFormIndex(
      this.fusionSpecies,
      this.fusionGender,
      this.getNature(),
      true,
    );
    this.fusionLuck = this.luck;

    this.generateName();
  }

  public clearFusionSpecies(): void {
    this.fusionSpecies = null;
    this.fusionFormIndex = 0;
    this.fusionAbilityIndex = 0;
    this.fusionShiny = false;
    this.fusionVariant = 0;
    this.fusionGender = 0;
    this.fusionLuck = 0;
    this.fusionMark = MarkId.NONE;
    this.fusionMarkLuck = 0;
    this.fusionCustomPokemonData = null;

    this.generateName();
    this.calculateStats();
  }

  /**
   * Prefer moves that match the actually assigned abilities, including an
   * enabled passive. Only static properties are inspected during generation.
   */
  private getEnemyMovesetSynergy(move: Move): number {
    if (move.category === MoveCategory.STATUS) {
      if (this.hasAbility(AbilityId.BATTLE_ADDICT, false)) {
        return 0;
      }
      return this.hasAbility(AbilityId.PRANKSTER, false) ? 1.35 : 1;
    }
    let weight = 1;
    if (this.hasAbility(AbilityId.TECHNICIAN, false) && move.power > 0 && move.power <= 60
      && !move.hasAttr("VariablePowerAttr")) {
      weight *= 1.5;
    }
    const flagBonuses: [AbilityId, MoveFlags, number][] = [
      [AbilityId.IRON_FIST, MoveFlags.PUNCHING_MOVE, 1.5],
      [AbilityId.STRONG_JAW, MoveFlags.BITING_MOVE, 1.5],
      [AbilityId.MEGA_LAUNCHER, MoveFlags.PULSE_MOVE, 1.5],
      [AbilityId.SHARPNESS, MoveFlags.SLICING_MOVE, 1.5],
      [AbilityId.PUNK_ROCK, MoveFlags.SOUND_BASED, 1.3],
      [AbilityId.TOUGH_CLAWS, MoveFlags.MAKES_CONTACT, 1.3],
    ];
    for (const [ability, flag, bonus] of flagBonuses) {
      if (this.hasAbility(ability, false) && move.hasFlag(flag)) {
        weight *= bonus;
      }
    }
    if (this.hasAbility(AbilityId.SKILL_LINK, false) && move.hasAttr("MultiHitAttr")) {
      weight *= 1.35;
    }
    if (this.hasAbility(AbilityId.ADAPTABILITY, false) && this.isOfType(move.type)) {
      weight *= 1.25;
    }
    return Math.min(weight, 2.5);
  }

  /** Generates a semi-random moveset for a Pokemon */
  public generateAndPopulateMoveset(): void {
    this.moveset = [];
    let movePool: [MoveId, number][] = [];
    const allLevelMoves = this.getLevelMoves(1, true, true);
    if (!allLevelMoves) {
      console.warn("Error encountered trying to generate moveset for:", this.species.name);
      return;
    }

    for (let m = 0; m < allLevelMoves.length; m++) {
      const levelMove = allLevelMoves[m];
      if (this.level < levelMove[0]) {
        break;
      }
      let weight = levelMove[0];
      // Evolution Moves
      if (weight === EVOLVE_MOVE) {
        weight = 50;
      }
      // Assume level 1 moves with 80+ BP are "move reminder" moves and bump their weight. Trainers use actual relearn moves.
      if ((weight === 1 && allMoves[levelMove[1]].power >= 80) || (weight === RELEARN_MOVE && this.hasTrainer())) {
        weight = 40;
      }
      if (!movePool.some(m => m[0] === levelMove[1]) && !allMoves[levelMove[1]].name.endsWith(" (N)")) {
        movePool.push([levelMove[1], weight]);
      }
    }

    if (this.hasTrainer()) {
      const tms = Object.keys(tmSpecies);
      for (const tm of tms) {
        const moveId = Number.parseInt(tm) as MoveId;
        let compatible = false;
        for (const p of tmSpecies[tm]) {
          if (Array.isArray(p)) {
            if (
              p[0] === this.species.speciesId
              || (this.fusionSpecies
                && p[0] === this.fusionSpecies.speciesId
                && p.slice(1).indexOf(this.species.forms[this.formIndex]) > -1)
            ) {
              compatible = true;
              break;
            }
          } else if (p === this.species.speciesId || (this.fusionSpecies && p === this.fusionSpecies.speciesId)) {
            compatible = true;
            break;
          }
        }
        if (compatible && !movePool.some(m => m[0] === moveId) && !allMoves[moveId].name.endsWith(" (N)")) {
          if (tmPoolTiers[moveId] === ModifierTier.COMMON && this.level >= 15) {
            movePool.push([moveId, 4]);
          } else if (tmPoolTiers[moveId] === ModifierTier.GREAT && this.level >= 30) {
            movePool.push([moveId, 8]);
          } else if (tmPoolTiers[moveId] === ModifierTier.ULTRA && this.level >= 50) {
            movePool.push([moveId, 14]);
          }
        }
      }

      // No egg moves below level 60
      if (this.level >= 60) {
        for (let i = 0; i < 3; i++) {
          const moveId = speciesEggMoves[this.species.getRootSpeciesId()]?.[i];
          if (
            moveId !== undefined
            && allMoves[moveId]
            && !movePool.some(m => m[0] === moveId)
            && !allMoves[moveId].name.endsWith(" (N)")
          ) {
            movePool.push([moveId, 40]);
          }
        }
        const moveId = speciesEggMoves[this.species.getRootSpeciesId()]?.[3];
        // No rare egg moves before e4
        if (
          this.level >= 170
          && moveId !== undefined
          && allMoves[moveId]
          && !movePool.some(m => m[0] === moveId)
          && !allMoves[moveId].name.endsWith(" (N)")
          && !this.isBoss()
        ) {
          movePool.push([moveId, 30]);
        }
        if (this.fusionSpecies) {
          for (let i = 0; i < 3; i++) {
            const moveId = speciesEggMoves[this.fusionSpecies.getRootSpeciesId()]?.[i];
            if (
              moveId !== undefined
              && allMoves[moveId]
              && !movePool.some(m => m[0] === moveId)
              && !allMoves[moveId].name.endsWith(" (N)")
            ) {
              movePool.push([moveId, 40]);
            }
          }
          const moveId = speciesEggMoves[this.fusionSpecies.getRootSpeciesId()]?.[3];
          // No rare egg moves before e4
          if (
            this.level >= 170
            && moveId !== undefined
            && allMoves[moveId]
            && !movePool.some(m => m[0] === moveId)
            && !allMoves[moveId].name.endsWith(" (N)")
            && !this.isBoss()
          ) {
            movePool.push([moveId, 30]);
          }
        }
      }
    }

    // Bosses never get self ko moves or Pain Split
    if (this.isBoss()) {
      movePool = movePool.filter(
        m => !allMoves[m[0]].hasAttr("SacrificialAttr") && !allMoves[m[0]].hasAttr("HpSplitAttr"),
      );
    }
    // No one gets Memento or Final Gambit
    movePool = movePool.filter(m => !allMoves[m[0]].hasAttr("SacrificialAttrOnHit"));
    if (this.hasTrainer()) {
      // Trainers never get OHKO moves
      movePool = movePool.filter(m => !allMoves[m[0]].hasAttr("OneHitKOAttr"));
      // Half the weight of self KO moves
      movePool = movePool.map(m => [m[0], m[1] * (allMoves[m[0]].hasAttr("SacrificialAttr") ? 0.5 : 1)]);
      // Trainers get a weight bump to stat buffing moves
      movePool = movePool.map(m => [
        m[0],
        m[1] * (allMoves[m[0]].getAttrs("StatStageChangeAttr").some(a => a.stages > 1 && a.selfTarget) ? 1.25 : 1),
      ]);
      // Trainers get a weight decrease to multiturn moves
      movePool = movePool.map(m => [
        m[0],
        m[1] * (allMoves[m[0]].isChargingMove() || allMoves[m[0]].hasAttr("RechargeAttr") ? 0.7 : 1),
      ]);
    }

    // Weight towards higher power moves, by reducing the power of moves below the highest power.
    // Caps max power at 90 to avoid something like hyper beam ruining the stats.
    // This is a pretty soft weighting factor, although it is scaled with the weight multiplier.
    const maxPower = Math.min(
      movePool.reduce((v, m) => Math.max(allMoves[m[0]].calculateEffectivePower(this), v), 40),
      90,
    );
    movePool = movePool.map(m => [
      m[0],
      m[1]
        * (allMoves[m[0]].category === MoveCategory.STATUS
          ? 1
          : Math.max(Math.min(allMoves[m[0]].calculateEffectivePower(this) / maxPower, 1), 0.5)),
    ]);

    // Weight damaging moves against the lower stat. This uses a non-linear relationship.
    // If the higher stat is 1 - 1.09x higher, no change. At higher stat ~1.38x lower stat, off-stat moves have half weight.
    // One third weight at ~1.58x higher, one quarter weight at ~1.73x higher, one fifth at ~1.87x, and one tenth at ~2.35x higher.
    const atk = this.getStat(Stat.ATK);
    const spAtk = this.getStat(Stat.SPATK);
    const worseCategory: MoveCategory = atk > spAtk ? MoveCategory.SPECIAL : MoveCategory.PHYSICAL;
    const statRatio = worseCategory === MoveCategory.PHYSICAL ? atk / spAtk : spAtk / atk;
    movePool = movePool.map(m => [
      m[0],
      m[1] * (allMoves[m[0]].category === worseCategory ? Math.min(Math.pow(statRatio, 3) * 1.3, 1) : 1),
    ]);

    // Ordinary enemies avoid self-conflicting strategies, including when
    // the field-setting ability came from the actual selected passive.
    if (this.isEnemy() && !this.isMysteryMonster()) {
      const enhanced = this.hasTrainer() || this.isBoss() || globalScene.gameMode.getAdaptiveThreatTier() > 0;
      const adjusted: [MoveId, number][] = movePool.map(([id, weight]) => {
        const move = allMoves[id];
        return [id, weight * getStrategicMoveWeight(this, move)
          * (enhanced ? this.getEnemyMovesetSynergy(move) : 1)];
      });
      // Some species have no attacking moves. Preserve at least their available pool.
      if (adjusted.some(([, weight]) => weight > 0)) {
        movePool = adjusted;
      }
    }
    movePool = movePool.filter(([, weight]) => Number.isFinite(weight) && weight > 0);

    /** The higher this is the more the game weights towards higher level moves. At `0` all moves are equal weight. */
    let weightMultiplier = 1.6;
    if (this.isBoss()) {
      weightMultiplier += 0.4;
    }
    const baseWeights: [MoveId, number][] = movePool.map(m => [
      m[0],
      Math.ceil(Math.pow(m[1], weightMultiplier) * 100),
    ]);

    // The pool is already restricted to legal, implemented moves.
    const chooseWeighted = (pool: [MoveId, number][]): MoveId | undefined => {
      if (!pool.length) {
        return undefined;
      }
      const total = pool.reduce((sum, [, weight]) => sum + weight, 0);
      if (!Number.isFinite(total) || total <= 0) {
        return undefined;
      }
      let roll = randSeedInt(total);
      for (const [id, weight] of pool) {
        if (roll < weight) {
          return id;
        }
        roll -= weight;
      }
      return pool[pool.length - 1][0];
    };
    const attacks = baseWeights.filter(([id]) => allMoves[id].category !== MoveCategory.STATUS);
    const stabPool = attacks.filter(([id]) => this.isOfType(allMoves[id].type));
    const first = chooseWeighted(stabPool.length ? stabPool : this.isEnemy() && this.hasTrainer() ? attacks : []);
    if (first !== undefined) {
      this.moveset.push(new PokemonMove(first));
    }
    // A counter slot gets one deliberately selected legal move, not a weighted
    // chance to counter. Keep the first STAB and all previous ability filters.
    const counterPlan = this.isEnemy() && this.hasTrainer() && !this.isMysteryMonster()
      ? getActiveTrainerCounterPlan() : null;
    if (counterPlan) {
      const ranked = baseWeights
        .filter(([id]) => !this.moveset.some(m => m.moveId === id)
          && getStrategicMoveWeight(this, allMoves[id]) > 0)
        .map(([id, weight]) => ({ id, weight, score: scoreCounterMove(this, allMoves[id], counterPlan) }))
        .filter(entry => entry.score >= 1.2)
        .sort((a, b) => b.score - a.score || b.weight - a.weight || a.id - b.id);
      const existing = Math.max(0, ...this.moveset.map(m => scoreCounterMove(this, m.getMove(), counterPlan)));
      if (ranked.length && ranked[0].score > existing + 0.05) {
        this.moveset.push(new PokemonMove(ranked[0].id));
        console.info("[ADAPTIVE_TRAINER_COUNTER_MOVE]", { species: this.species.speciesId, move: ranked[0].id });
      }
    }
    // Preserve mixed sets: a second STAB is preferred only on experienced trainers.
    if (first !== undefined && this.isEnemy() && this.hasTrainer() && this.level >= 40) {
      const second = chooseWeighted(stabPool.filter(([id]) =>
        allMoves[id].type !== allMoves[first].type
        && (!counterPlan || !this.moveset.some(m => m.moveId === id || (m.getMove().category !== MoveCategory.STATUS && m.getMove().type === allMoves[id].type)))
        && !(allMoves[id].hasAttr("SacrificialAttr") && allMoves[first].hasAttr("SacrificialAttr")),
      ));
      if (second !== undefined) {
        this.moveset.push(new PokemonMove(second));
      }
    }

    while (baseWeights.length > this.moveset.length && this.moveset.length < 4) {
      if (this.hasTrainer()) {
        // Sqrt the weight of any damaging moves with overlapping types. This is about a 0.05 - 0.1 multiplier.
        // Other damaging moves 2x weight if 0-1 damaging moves, 0.5x if 2, 0.125x if 3. These weights get 20x if STAB.
        // Status moves remain unchanged on weight, this encourages 1-2
        movePool = baseWeights
          .filter(
            m =>
              !this.moveset.some(
                mo =>
                  m[0] === mo.moveId
                  || (allMoves[m[0]].hasAttr("SacrificialAttr") && mo.getMove().hasAttr("SacrificialAttr")), // Only one self-KO move allowed
              ),
          )
          .map(m => {
            let ret: number;
            if (
              allMoves[m[0]].category !== MoveCategory.STATUS
              && this.moveset.some(
                mo => mo.getMove().category !== MoveCategory.STATUS && mo.getMove().type === allMoves[m[0]].type,
              )
            ) {
              ret = Math.ceil(Math.sqrt(m[1]));
            } else if (allMoves[m[0]].category !== MoveCategory.STATUS) {
              ret = Math.ceil(
                (m[1] / Math.max(Math.pow(4, this.moveset.filter(mo => (mo.getMove().power ?? 0) > 1).length) / 8, 0.5))
                  * (this.isOfType(allMoves[m[0]].type) ? 20 : 1),
              );
            } else {
              ret = m[1];
            }
            return [m[0], ret];
          });
      } else {
        // Non-trainer pokemon just use normal weights
        movePool = baseWeights.filter(
          m =>
            !this.moveset.some(
              mo =>
                m[0] === mo.moveId
                || (allMoves[m[0]].hasAttr("SacrificialAttr") && mo.getMove().hasAttr("SacrificialAttr")), // Only one self-KO move allowed
            ),
        );
      }
      const selected = chooseWeighted(movePool);
      if (selected === undefined) {
        break;
      }
      this.moveset.push(new PokemonMove(selected));
    }

    // Trigger FormChange, except for enemy Pokemon during Mystery Encounters, to avoid crashes
    if (
      this.isPlayer()
      || !globalScene.currentBattle?.isBattleMysteryEncounter()
      || !globalScene.currentBattle?.mysteryEncounter
    ) {
      globalScene.triggerPokemonFormChange(this, SpeciesFormChangeMoveLearnedTrigger);
    }
  }

  public trySelectMove(moveIndex: number, ignorePp = false, forSelection = false): boolean {
    const move = this.getMoveset()[moveIndex];
    if (!move || !allMoves[move.moveId] || allMoves[move.moveId].isBlockedByBattleAddict(this)) {
      return false;
    }
    return move.isUsable(this, ignorePp, forSelection)[0];
  }

  showInfo(): void {
    if (!this.battleInfo.visible) {
      const otherBattleInfo = globalScene.fieldUI
        .getAll()
        .slice(0, 4)
        .filter(ui => ui instanceof BattleInfo && (ui as BattleInfo) instanceof PlayerBattleInfo === this.isPlayer())
        .find(() => true);
      if (!otherBattleInfo || !this.getFieldIndex()) {
        globalScene.fieldUI.sendToBack(this.battleInfo);
        globalScene.sendTextToBack(); // Push the top right text objects behind everything else
      } else {
        globalScene.fieldUI.moveAbove(this.battleInfo, otherBattleInfo);
      }
      this.battleInfo.setX(this.battleInfo.x + (this.isPlayer() ? 150 : !this.isBoss() ? -150 : -198));
      this.battleInfo.setVisible(true);
      if (this.isPlayer()) {
        // TODO: How do you get this to not require a private property access?
        this["battleInfo"].expMaskRect.x += 150;
      }
      globalScene.tweens.add({
        targets: [this.battleInfo, this.battleInfo.expMaskRect],
        x: this.isPlayer() ? "-=150" : `+=${!this.isBoss() ? 150 : 246}`,
        duration: 1000,
        ease: "Cubic.easeOut",
      });
    }
  }

  hideInfo(): Promise<void> {
    return new Promise(resolve => {
      if (this.battleInfo?.visible) {
        globalScene.tweens.add({
          targets: [this.battleInfo, this.battleInfo.expMaskRect],
          x: this.isPlayer() ? "+=150" : `-=${!this.isBoss() ? 150 : 246}`,
          duration: 500,
          ease: "Cubic.easeIn",
          onComplete: () => {
            if (this.isPlayer()) {
              // TODO: How do you get this to not require a private property access?
              this["battleInfo"].expMaskRect.x -= 150;
            }
            this.battleInfo.setVisible(false);
            this.battleInfo.setX(this.battleInfo.x - (this.isPlayer() ? 150 : !this.isBoss() ? -150 : -198));
            resolve();
          },
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * sets if the pokemon is switching out (if it's a enemy wild implies it's going to flee)
   * @param status - boolean
   */
  setSwitchOutStatus(status: boolean): void {
    this.switchOutStatus = status;
  }

  updateInfo(instant?: boolean): Promise<void> {
    return this.battleInfo.updateInfo(this, instant).then(() => {});
  }

  toggleStats(visible: boolean): void {
    this.battleInfo.toggleStats(visible);
  }

  /**
   * Adds experience to this PlayerPokemon, subject to wave based level caps.
   * @param exp The amount of experience to add
   * @param ignoreLevelCap Whether to ignore level caps when adding experience (defaults to false)
   */
  addExp(exp: number, ignoreLevelCap = false) {
    const maxExpLevel = globalScene.getMaxExpLevel(ignoreLevelCap);
    const initialExp = this.exp;
    this.exp += exp;
    while (this.level < maxExpLevel && this.exp >= getLevelTotalExp(this.level + 1, this.species.growthRate)) {
      this.level++;
    }
    if (this.level >= maxExpLevel) {
      console.log(initialExp, this.exp, getLevelTotalExp(this.level, this.species.growthRate));
      this.exp = Math.max(getLevelTotalExp(this.level, this.species.growthRate), initialExp);
    }
    this.levelExp = this.exp - getLevelTotalExp(this.level, this.species.growthRate);
  }

  /**
   * Compares if `this` and {@linkcode target} are on the same team.
   * @param target the {@linkcode Pokemon} to compare against.
   * @returns `true` if the two pokemon are allies, `false` otherwise
   */
  public isOpponent(target: Pokemon): boolean {
    return this.isPlayer() !== target.isPlayer();
  }

  getOpponent(targetIndex: number): Pokemon | null {
    const ret = this.getOpponents()[targetIndex];
    // TODO: why does this check for summonData and can we remove it?
    if (ret.summonData) {
      return ret;
    }
    return null;
  }

  /**
   * Returns the pokemon that oppose this one and are active
   *
   * @param onField - whether to also check if the pokemon is currently on the field (defaults to true)
   */
  getOpponents(onField = true): Pokemon[] {
    return (this.isPlayer() ? globalScene.getEnemyField() : globalScene.getPlayerField()).filter(p =>
      p.isActive(onField),
    );
  }

  getOpponentDescriptor(): string {
    return this.isPlayer() ? i18next.t("arenaTag:opposingTeam") : i18next.t("arenaTag:yourTeam");
  }

  getAlly(): Pokemon | undefined {
    return (this.isPlayer() ? globalScene.getPlayerField() : globalScene.getEnemyField())[this.getFieldIndex() ? 0 : 1];
  }

  /**
   * Gets the Pokémon on the allied field.
   *
   * @returns An array of Pokémon on the allied field.
   */
  getAlliedField(): Pokemon[] {
    return this.isPlayer() ? globalScene.getPlayerField() : globalScene.getEnemyField();
  }

  /**
   * Calculates the stat stage multiplier of the user against an opponent.
   *
   * Note that this does not apply to evasion or accuracy
   * @see {@linkcode getAccuracyMultiplier}
   * @param stat - The {@linkcode EffectiveStat} to calculate
   * @param opponent - The {@linkcode Pokemon} being targeted
   * @param move - The {@linkcode Move} being used
   * @param ignoreOppAbility  determines whether the effects of the opponent's abilities (i.e. Unaware) should be ignored (`false` by default)
   * @param isCritical determines whether a critical hit has occurred or not (`false` by default)
   * @param simulated determines whether effects are applied without altering game state (`true` by default)
   * @param ignoreHeldItems determines whether this Pokemon's held items should be ignored during the stat calculation, default `false`
   * @return the stat stage multiplier to be used for effective stat calculation
   */
  getStatStageMultiplier(
    stat: EffectiveStat,
    opponent?: Pokemon,
    move?: Move,
    ignoreOppAbility = false,
    isCritical = false,
    simulated = true,
    ignoreHeldItems = false,
  ): number {
    const statStage = new NumberHolder(this.getStatStage(stat));
    const ignoreStatStage = new BooleanHolder(false);

    if (opponent) {
      // Failed escape exposes the runner to opposing attacks for this turn.
      // Ignore only positive defensive ranks, without adjusting the real ranks.
      if ((stat === Stat.DEF || stat === Stat.SPDEF) && isFailedRunTargetOf(this, opponent)) {
        statStage.value = Math.min(statStage.value, 0);
      }
      if (isCritical) {
        switch (stat) {
          case Stat.ATK:
          case Stat.SPATK:
            statStage.value = Math.max(statStage.value, 0);
            break;
          case Stat.DEF:
          case Stat.SPDEF:
            statStage.value = Math.min(statStage.value, 0);
            break;
        }
      }
      if (!ignoreOppAbility) {
        applyAbAttrs("IgnoreOpponentStatStagesAbAttr", {
          pokemon: opponent,
          ignored: ignoreStatStage,
          stat,
          simulated,
        });
      }
      if (move) {
        applyMoveAttrs("IgnoreOpponentStatStagesAttr", this, opponent, move, ignoreStatStage);
      }

      // ✅ 천진밴드: 상대 랭크 무시
      if (!ignoreHeldItems && opponent) {
        const opponentHasUnawareItem = opponent
          .getActiveHeldItems?.()
          .some(item => item instanceof UnawareItemModifier);

        if (opponentHasUnawareItem) {
          switch (stat) {
            case Stat.ATK:
            case Stat.SPATK:
            case Stat.DEF:
            case Stat.SPDEF:
              ignoreStatStage.value = true;
              break;
          }
        }
      }
    }

    if (!ignoreStatStage.value) {
      const statStageMultiplier = new NumberHolder(Math.max(2, 2 + statStage.value) / Math.max(2, 2 - statStage.value));

      if (!ignoreHeldItems) {
        // TempStatStageBoosterModifier 적용
        globalScene.applyModifiers(TempStatStageBoosterModifier, this.isPlayer(), stat, statStageMultiplier);

        // WishingStarModifier 적용
        const modifiers = globalScene.getActiveModifiers(WishingStarModifier, this.isPlayer());
        modifiers.forEach(modifier => {
          if (modifier instanceof WishingStarModifier && modifier.pokemonId === this.id) {
            modifier.applyToStat(this, stat, statStageMultiplier);
          }
        });
      }

      return Math.min(statStageMultiplier.value, 4);
    }
    return 1;
  }

  public getCategoryCompareStat(stat: Stat): number {
    return this.getEffectiveStat(stat as EffectiveStat);
  }

  /**
   * Calculates the accuracy multiplier of the user against a target.
   *
   * This method considers various factors such as the user's accuracy level, the target's evasion level,
   * abilities, and modifiers to compute the final accuracy multiplier.
   *
   * @param target {@linkcode Pokemon} - The target Pokémon against which the move is used.
   * @param sourceMove {@linkcode Move}  - The move being used by the user.
   * @returns The calculated accuracy multiplier.
   */
  getAccuracyMultiplier(target: Pokemon, sourceMove: Move): number {
    const isOhko = sourceMove.hasAttr("OneHitKOAccuracyAttr");
    if (isOhko) {
      return 1;
    }

    const userAccStage = new NumberHolder(this.getStatStage(Stat.ACC));
    const targetEvaStage = new NumberHolder(target.getStatStage(Stat.EVA));

    const ignoreAccStatStage = new BooleanHolder(false);
    const ignoreEvaStatStage = new BooleanHolder(false);

    // TODO: consider refactoring this method to accept `simulated` and then pass simulated to these applyAbAttrs
    applyAbAttrs("IgnoreOpponentStatStagesAbAttr", { pokemon: target, stat: Stat.ACC, ignored: ignoreAccStatStage });
    applyAbAttrs("IgnoreOpponentStatStagesAbAttr", { pokemon: this, stat: Stat.EVA, ignored: ignoreEvaStatStage });
    applyMoveAttrs("IgnoreOpponentStatStagesAttr", this, target, sourceMove, ignoreEvaStatStage);

    // ✅ 천진밴드: 명중/회피 랭크 무시
    if (!isOhko) {
      const defenderUnaware = target.getActiveHeldItems?.().some(item => item instanceof UnawareItemModifier);

      // ✅ 천진밴드: 명중/회피 랭크 무시
      const defenderHasUnawareItem = target.getActiveHeldItems?.().some(item => item instanceof UnawareItemModifier);

      // 방어자가 천진밴드를 들고 있으면 공격자의 명중 랭크 무시
      if (defenderHasUnawareItem) {
        ignoreAccStatStage.value = true;
      }

      const attackerHasUnawareItem = this.getActiveHeldItems?.().some(item => item instanceof UnawareItemModifier);

      // 공격자가 천진밴드를 들고 있으면 방어자의 회피 랭크 무시
      if (attackerHasUnawareItem) {
        ignoreEvaStatStage.value = true;
      }
    }

    globalScene.applyModifiers(TempStatStageBoosterModifier, this.isPlayer(), Stat.ACC, userAccStage);

    userAccStage.value = ignoreAccStatStage.value ? 0 : Math.min(userAccStage.value, 6);
    targetEvaStage.value = ignoreEvaStatStage.value ? 0 : targetEvaStage.value;

    if (isFailedRunTargetOf(target, this) || target.findTag(t => t instanceof ExposedTag)) {
      targetEvaStage.value = Math.min(0, targetEvaStage.value);
    }

    const accuracyMultiplier = new NumberHolder(1);
    if (userAccStage.value !== targetEvaStage.value) {
      accuracyMultiplier.value =
        userAccStage.value > targetEvaStage.value
          ? (3 + Math.min(userAccStage.value - targetEvaStage.value, 6)) / 3
          : 3 / (3 + Math.min(targetEvaStage.value - userAccStage.value, 6));
    }

    applyAbAttrs("StatMultiplierAbAttr", {
      pokemon: this,
      stat: Stat.ACC,
      statVal: accuracyMultiplier,
      move: sourceMove,
    });

    const evasionMultiplier = new NumberHolder(1);
    applyAbAttrs("StatMultiplierAbAttr", {
      pokemon: target,
      stat: Stat.EVA,
      statVal: evasionMultiplier,
      move: sourceMove,
    });

    const ally = this.getAlly();
    if (ally != null) {
      const ignore = sourceMove.doesFlagEffectApply({ flag: MoveFlags.IGNORE_ABILITIES, user: this, target });
      applyAbAttrs("AllyStatMultiplierAbAttr", {
        pokemon: ally,
        stat: Stat.ACC,
        statVal: accuracyMultiplier,
        ignoreAbility: ignore,
        move: sourceMove,
      });

      applyAbAttrs("AllyStatMultiplierAbAttr", {
        pokemon: ally,
        stat: Stat.EVA,
        statVal: evasionMultiplier,
        ignoreAbility: ignore,
        move: sourceMove,
      });
    }

    return accuracyMultiplier.value / evasionMultiplier.value;
  }

  /**
   * Calculates the base damage of the given move against this Pokemon when attacked by the given source.
   * Used during damage calculation and for Shell Side Arm's forecasting effect.
   * @param source - The attacking {@linkcode Pokemon}.
   * @param move - The {@linkcode Move} used in the attack.
   * @param moveCategory - The move's {@linkcode MoveCategory} after variable-category effects are applied.
   * @param ignoreAbility - If `true`, ignores this Pokemon's defensive ability effects (defaults to `false`).
   * @param ignoreSourceAbility - If `true`, ignore's the attacking Pokemon's ability effects (defaults to `false`).
   * @param ignoreAllyAbility - If `true`, ignores the ally Pokemon's ability effects (defaults to `false`).
   * @param ignoreSourceAllyAbility - If `true`, ignores the attacking Pokemon's ally's ability effects (defaults to `false`).
   * @param isCritical - if `true`, calculates effective stats as if the hit were critical (defaults to `false`).
   * @param simulated - if `true`, suppresses changes to game state during calculation (defaults to `true`).
   * @returns The move's base damage against this Pokemon when used by the source Pokemon.
   */
  getBaseDamage({
    source,
    move,
    moveCategory,
    ignoreAbility = false,
    ignoreSourceAbility = false,
    ignoreAllyAbility = false,
    ignoreSourceAllyAbility = false,
    isCritical = false,
    simulated = true,
  }: getBaseDamageParams): number {
    // 직접 위력을 계산하는 경로에서도 방어 측 특성 무시를 유지한다.
    ignoreAbility ||= move.doesFlagEffectApply({ flag: MoveFlags.IGNORE_ABILITIES, user: source, target: this });
    const impregnable = blocksOffensiveAbility(this, source, move);
    if (impregnable) {
      ignoreAbility = false;
    }
    ignoreSourceAbility ||= impregnable;
    ignoreSourceAllyAbility ||= impregnable;
    const isPhysical = moveCategory === MoveCategory.PHYSICAL;
    const isSpecial = moveCategory === MoveCategory.SPECIAL;

    /** A base damage multiplier based on the source's level */
    const levelMultiplier = (2 * source.level) / 5 + 2;

    const applyPracticeBasePowerFactor = (label: string, before: number, after: number) => {
      if (!simulated && (globalScene.currentBattle as any)?.isPracticeBattle && before !== after) {
        const result = ((globalScene as any).practiceTurnResult ??= {});

        const arr = source.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(`${label} ${Math.floor(before)}→${Math.floor(after)}`);

        console.log("[PRACTICE_POWER_FACTOR_ADD]", {
          label,
          before,
          after,
          list: arr,
        });
      }
    };
    /** The power of the move after power boosts from abilities, etc. have applied */
    let power = move.calculateBattlePower(source, this, simulated, ignoreSourceAbility);

    if (!simulated) {
      console.log("[POWER][after calculateBattlePower]", move.name, "=", power);
    }

    // ✅ FLING: 선택한 아이템 기반 위력 주입
    if (move.id === MoveId.FLING) {
      const td: any = (source as any).turnData;
      const p = td?.flingPower ?? 0;
      power = Math.max(0, p);

      if (!simulated) {
        console.log("[FLING][power override]", "flingPower=", p, "finalPower=", power);
      }
    }

    // ✅ WONDER ROOM (custom): 위력 역치환 + 65~75 버프
    if (globalScene.arena.hasTag(ArenaTagType.WONDER_ROOM) && move.is?.("AttackMove") && power > 0) {
      const before = power;

      // 1) 역치환
      power = wonderRoomInvertPower(power);

      if ((globalScene.currentBattle as any)?.isPracticeBattle && before !== power) {
        applyPracticeBasePowerFactor("원더룸 위력 역전", before, power);
      }

      // 2) 역치환 결과가 65~75면 1.5배 버프
      if (power >= 65 && power <= 75) {
        const beforeBuff = power;
        power = Math.floor(power * 1.5);

        if ((globalScene.currentBattle as any)?.isPracticeBattle && beforeBuff !== power) {
          applyPracticeBasePowerFactor("원더룸 중위력 보정", beforeBuff, power);
        }

        if (!simulated) {
          console.log("[WONDER_ROOM][mid buff x1.5]", move.name, beforeBuff, "=>", power);
        }
      }

      if (!simulated) {
        console.log("[WONDER_ROOM][invert power]", move.name, before, "=>", power);
      }
    }

    /**
     * The attacker's offensive stat for the given move's category.
     * Critical hits cause negative stat stages to be ignored.
     */
    const sourceAtk = new NumberHolder(
      source.getEffectiveStat(
        isPhysical ? Stat.ATK : Stat.SPATK,
        this,
        undefined,
        ignoreSourceAbility,
        ignoreAbility,
        ignoreSourceAllyAbility,
        isCritical,
        simulated,
      ),
    );
    applyMoveAttrs("VariableAtkAttr", source, this, move, sourceAtk);

    /**
     * This Pokemon's defensive stat for the given move's category.
     * Critical hits cause positive stat stages to be ignored.
     */
    const targetDef = new NumberHolder(
      this.getEffectiveStat(
        isPhysical ? Stat.DEF : Stat.SPDEF,
        source,
        move,
        ignoreAbility,
        ignoreSourceAbility,
        ignoreSourceAllyAbility,
        isCritical,
        simulated,
      ),
    );
    applyMoveAttrs("VariableDefAttr", source, this, move, targetDef);

    /**
     * The attack's base damage, as determined by the source's level, move power
     * and Attack stat as well as this Pokemon's Defense stat
     */
    const baseDamage = (levelMultiplier * power * sourceAtk.value) / targetDef.value / 50 + 2;

    /** Debug message for non-simulated calls (i.e. when damage is actually dealt) */
    if (!simulated) {
      console.log("base damage", baseDamage, move.name, power, sourceAtk.value, targetDef.value);
    }
    console.log("move power =", move.power);
    console.log("after modifier =", power);
    return baseDamage;
  }

  /** Determine the STAB multiplier for a move used against this pokemon.
   *
   * @param source - The attacking {@linkcode Pokemon}
   * @param move - The {@linkcode Move} used in the attack
   * @param ignoreSourceAbility - If `true`, ignores the attacking Pokemon's ability effects
   * @param simulated - If `true`, suppresses changes to game state during the calculation
   *
   * @returns The STAB multiplier for the move used against this Pokemon
   */
  calculateStabMultiplier(source: Pokemon, move: Move, ignoreSourceAbility: boolean, simulated: boolean): number {
    // If the move has the Typeless attribute, it doesn't get STAB (e.g. struggle)
    if (move.hasAttr("TypelessAttr")) {
      return 1;
    }

    const sourceTypes = source.getTypes();
    const sourceTeraType = source.getTeraType();
    const moveType = source.getMoveTypeAgainst(move, this, simulated);
    const matchesSourceType = sourceTypes.includes(moveType);

    const stabMultiplier = new NumberHolder(1);

    // 기본 STAB (1.5)
    if (matchesSourceType && moveType !== PokemonType.STELLAR) {
      stabMultiplier.value += 0.5;
    }

    applyMoveAttrs("CombinedPledgeStabBoostAttr", source, this, move, stabMultiplier);

    if (!ignoreSourceAbility) {
      applyAbAttrs("StabBoostAbAttr", { pokemon: source, simulated, multiplier: stabMultiplier });
    }

    globalScene.applyModifiers(AdaptabilityItemModifier, source.isPlayer(), source, stabMultiplier);

    // 테라 STAB
    if (source.isTerastallized && sourceTeraType === moveType && moveType !== PokemonType.STELLAR) {
      stabMultiplier.value += 0.5;
    }

    // 스텔라 테라 규칙
    if (
      source.isTerastallized
      && source.getTeraType() === PokemonType.STELLAR
      && (!source.stellarTypesBoosted.includes(moveType) || source.hasSpecies(SpeciesId.TERAPAGOS))
    ) {
      stabMultiplier.value += matchesSourceType ? 0.5 : 0.2;
    }

    // ─────────────────────────────────────────────
    // ✅ (1) UltraBeadModifier: STAB 2.0 (적응력)
    // ─────────────────────────────────────────────
    if (matchesSourceType && moveType !== PokemonType.STELLAR) {
      const held = (source.getActiveHeldItems?.() ?? []) as any[];

      for (const mod of held) {
        if (mod instanceof UltraBeadModifier) {
          const before = stabMultiplier.value;

          const applied = mod.applyStabMultiplier(source, stabMultiplier);

          if (!simulated && applied) {
            console.log("[ULTRA_BEAD][STAB]", {
              user: source.name,
              move: move.id,
              moveType,
              before,
              after: stabMultiplier.value,
            });
          }

          break;
        }
      }
    }

    // ─────────────────────────────────────────────
    // ✅ (2) SBOO(예: CRYSTAL_CLUSTER): STAB 가산(+0.5 등)
    //     - "STAB이 존재할 때만" 적용하려면 stabMultiplier.value > 1 조건 유지
    // ─────────────────────────────────────────────
    {
      const sbMods = globalScene
        .getActiveModifiers(SpeciesStatBoosterModifier, source.isPlayer())
        .filter((m: any) => m?.pokemonId === source.id) as any[];

      for (const sb of sbMods) {
        if (sb?.__SBOO !== true) {
          continue;
        }
        if (typeof sb.hasMatchingSpecies === "function" && !sb.hasMatchingSpecies(source)) {
          continue;
        }

        const add = sb.getStabBoostAdd?.(); // 예: 0.5
        if (typeof add === "number" && add !== 0) {
          // ✅ STAB이 있는 경우에만 강화하고 싶으면 이 조건을 유지
          if (stabMultiplier.value > 1) {
            stabMultiplier.value += add;
            if (!simulated) {
              console.log("[SBOO][STAB_BOOST] applied", {
                user: source.name,
                key: sb.getKey?.(),
                add,
                stabAfter: stabMultiplier.value,
                move: move.id,
                moveType,
              });
            }
          }
        }
      }
    }

    return Math.min(stabMultiplier.value, 8);
  }

  /**
   * Calculates the damage of an attack made by another Pokemon against this Pokemon
   * @param source {@linkcode Pokemon} the attacking Pokemon
   * @param move The {@linkcode Move} used in the attack
   * @param ignoreAbility If `true`, ignores this Pokemon's defensive ability effects
   * @param ignoreSourceAbility If `true`, ignores the attacking Pokemon's ability effects
   * @param ignoreAllyAbility If `true`, ignores the ally Pokemon's ability effects
   * @param ignoreSourceAllyAbility If `true`, ignores the ability effects of the attacking pokemon's ally
   * @param isCritical If `true`, calculates damage for a critical hit.
   * @param simulated If `true`, suppresses changes to game state during the calculation.
   * @param effectiveness If defined, used in place of calculated effectiveness values
   * @returns The {@linkcode DamageCalculationResult}
   */
  getAttackDamage({
    source,
    move,
    ignoreAbility = false,
    ignoreSourceAbility = false,
    ignoreAllyAbility = false,
    ignoreSourceAllyAbility = false,
    isCritical = false,
    simulated = true,
    effectiveness,
  }: getAttackDamageParams): DamageCalculationResult {
    // 기존 코드의 ignoreAbility 인자가 false여도 장착 아이템/특성 효과를 반영한다.
    ignoreAbility ||= move.doesFlagEffectApply({ flag: MoveFlags.IGNORE_ABILITIES, user: source, target: this });
    const impregnable = blocksOffensiveAbility(this, source, move);
    if (impregnable) {
      ignoreAbility = false;
    }
    ignoreSourceAbility ||= impregnable;
    ignoreSourceAllyAbility ||= impregnable;
    const damage = new NumberHolder(0);
    const defendingSide = this.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;

    const screenSide = this.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;

    const practiceDamageFactors: string[] = [];

    const applyPracticeFactor = (label: string, before: number, after: number) => {
      if (!simulated && (globalScene.currentBattle as any)?.isPracticeBattle && before !== after) {
        const result = ((globalScene as any).practiceTurnResult ??= {});

        const arr = source.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(`${label} ${Math.floor(before)}→${Math.floor(after)}`);

        console.log("[PRACTICE_FACTOR_ADD]", {
          label,
          before,
          after,
          list: arr,
        });
      }
    };

    const watchDamageValue = (label: string, callback: () => void, offensiveItem = false) => {
      const before = damage.value;
      callback();
      const after = damage.value;
      if (offensiveItem) {
        recordItemOverload(source, before, after, label);
      }
      applyPracticeFactor(label, before, after);
    };

    const watchTotalChange = (label: string, callback: () => void, offensiveItem = false) => {
      const before = total;
      callback();
      const after = total;
      if (offensiveItem) {
        recordItemOverload(source, before, after, label);
      }
      applyPracticeFactor(label, before, after);
    };

    move = originalFormMove(move);
    const moveCategory = source.getMoveCategory(this, move, ignoreSourceAbility);
    const failedRunDamageMultiplier = moveCategory !== MoveCategory.STATUS && isFailedRunTargetOf(this, source) ? 2 : 1;
    if (!ignoreSourceAbility && source.hasAbility(AbilityId.ZEN_MODE)) {
      move = withFormMoveCategory(move, moveCategory);
    }

    /** The move's type after type-changing effects are applied */
    const moveType = source.getMoveTypeAgainst(move, this, simulated);

    if (move.id === MoveId.BIDE) {
      const tag = this.getTag(BideTag) as (BideTag & { releasing?: boolean; releaseDone?: boolean }) | undefined;

      if (!tag || !tag.releasing) {
        return { cancelled: false, result: HitResult.NO_EFFECT, damage: 0 };
      }

      const stored = tag.damage ?? 0;
      const final = toDmgValue(stored * 2 * failedRunDamageMultiplier);

      if (!simulated) {
        tag.releaseDone = true;
        tag.releasing = false;
      }

      return { cancelled: false, result: HitResult.EFFECTIVE, damage: final };
    }

    const cancelled = new BooleanHolder(false);

    const typeMultiplier =
      effectiveness ?? this.getMoveEffectiveness(source, move, ignoreAbility, simulated, cancelled);

    const isPhysical = moveCategory === MoveCategory.PHYSICAL;
    const isSpecial = moveCategory === MoveCategory.SPECIAL;

    /** Combined damage multiplier from field effects such as weather, terrain, etc. */
    const arena = globalScene.arena;
    const weatherMultiplier = new NumberHolder(
      arena.weather && !arena.weather.isEffectSuppressed() ? arena.weather.getAttackTypeMultiplier(moveType) : 1,
    );
    applyMoveAttrs("IgnoreWeatherTypeDebuffAttr", source, this, move, weatherMultiplier);
    if (!ignoreSourceAbility && source.hasAbility(AbilityId.FORECAST)) {
      weatherMultiplier.value = adjustForecastWeatherMultiplier(weatherMultiplier.value);
    }
    const terrainMultiplier =
      arena.terrain && source.isGrounded() ? arena.terrain.getAttackTypeMultiplier(moveType) : 1;
    const arenaAttackTypeMultiplier = new NumberHolder(weatherMultiplier.value * terrainMultiplier);

    const getArenaAttackTypeFactorLabel = (): string => {
      const weatherType = globalScene.arena.weather?.weatherType;
      const terrainType = globalScene.arena.terrain?.terrainType;

      if (weatherType != null) {
        switch (weatherType) {
          case WeatherType.SUNNY:
          case WeatherType.HARSH_SUN:
            if (moveType === PokemonType.FIRE) {
              return "날씨: 쾌청 불꽃 강화";
            }
            if (moveType === PokemonType.WATER) {
              return "날씨: 쾌청 물 약화";
            }
            break;

          case WeatherType.RAIN:
          case WeatherType.HEAVY_RAIN:
            if (moveType === PokemonType.WATER) {
              return "날씨: 비 물 강화";
            }
            if (moveType === PokemonType.FIRE) {
              return "날씨: 비 불꽃 약화";
            }
            break;

          case WeatherType.SANDSTORM:
            if (moveType === PokemonType.ROCK) {
              return "날씨: 모래바람 바위 강화";
            }
            break;

          case WeatherType.SNOW:
          case WeatherType.HAIL:
            if (moveType === PokemonType.ICE) {
              return "날씨: 눈 얼음 강화";
            }
            break;
        }
      }

      if (terrainType != null) {
        switch (terrainType) {
          case TerrainType.ELECTRIC:
            if (moveType === PokemonType.ELECTRIC) {
              return "필드: 일렉트릭필드 전기 강화";
            }
            break;

          case TerrainType.GRASSY:
            if (moveType === PokemonType.GRASS) {
              return "필드: 그래스필드 풀 강화";
            }
            break;

          case TerrainType.PSYCHIC:
            if (moveType === PokemonType.PSYCHIC) {
              return "필드: 사이코필드 에스퍼 강화";
            }
            break;

          case TerrainType.MISTY:
            if (moveType === PokemonType.DRAGON && this.isGrounded()) {
              return "필드: 미스트필드 드래곤 약화";
            }
            break;
        }
      }

      return "날씨/필드 보정";
    };

    const isTypeImmune = typeMultiplier * arenaAttackTypeMultiplier.value === 0;

    const resistBerryMultiplier = new NumberHolder(1);

    if (cancelled.value || isTypeImmune) {
      return {
        cancelled: cancelled.value,
        result: move.id === MoveId.SHEER_COLD ? HitResult.IMMUNE : HitResult.NO_EFFECT,
        damage: 0,
      };
    }

    // 🔧 반감 열매 계산 (실전 + 방어자일 때만)
    if (!simulated && this !== source) {
      const berryMods = globalScene
        .getActiveModifiers(BerryModifier, this.isPlayer())
        .filter(m => m instanceof BerryModifier && m.pokemonId === this.id && !m.consumed && m.stackCount > 0);

      // ✅ 이미 계산된 상성 배율(typeMultiplier) 직접 사용
      const typeMultiplierNow = typeMultiplier;
      const moveTypeForBerry = source.getMoveTypeAgainst(move, this, simulated);

      let matchFound = false;

      for (const mod of berryMods) {
        const berryType = mod instanceof BerryModifier ? mod.berryType : undefined;
        if (berryType == null) {
          continue;
        }

        const resistType = berryResistTypeMap[berryType];
        const isChilan = berryType === BerryType.CHILAN;

        const typeMatch = isChilan
          ? moveTypeForBerry === PokemonType.NORMAL
          : resistType === moveTypeForBerry && typeMultiplierNow > 1;

        if (!typeMatch) {
          continue;
        }

        // ✅ 반감 적용
        resistBerryMultiplier.value = 0.5;
        matchFound = true;

        const preserve = new BooleanHolder(false);
        globalScene.applyModifiers(PreserveItemModifier, this.isPlayer(), this, preserve, "berry");

        // 타입 이름 안전하게 추출
        const moveTypeName = toCamelCase(PokemonType[moveTypeForBerry] ?? "unknown");

        globalScene.phaseManager.queueMessage(
          i18next.t("battle:resistBerryActivate", {
            pokemonNameWithAffix: getPokemonNameWithAffix(this),
            berryName: getBerryName(berryType),
            // ✅ 포켓로그 본가와 동일한 i18n 접근 방식
            type: i18next.t(`pokemonInfo:type.${moveTypeName}`),
          }),
        );

        applyAbAttrs("DoubleBerryEffectAbAttr", {
          pokemon: this,
          effectValue: resistBerryMultiplier,
        });

        if (mod.isParasiticEffectCopy && !preserve.value) {
          this.loseHeldItem(mod);
        }
        break; // ✅ 한 번만 발동
      }
    }

    // If the attack deals fixed damage, return a result with that much damage
    const fixedDamage = new NumberHolder(0);
    applyMoveAttrs("FixedDamageAttr", source, this, move, fixedDamage);
    if (fixedDamage.value) {
      const multiLensMultiplier = new NumberHolder(1);
      globalScene.applyModifiers(
        PokemonMultiHitModifier,
        source.isPlayer(),
        source,
        move.id,
        null,
        multiLensMultiplier,
      );
      const extraRatio = !ignoreSourceAbility ? extraStrikeMultiplier(source, move) : undefined;
      fixedDamage.value = toDmgValue(fixedDamage.value * (extraRatio ?? multiLensMultiplier.value));

      return {
        cancelled: false,
        result: HitResult.EFFECTIVE,
        damage: toDmgValue(fixedDamage.value * failedRunDamageMultiplier),
      };
    }

    // If the attack is a one-hit KO move, return a result with damage equal to this Pokemon's HP
    const isOneHitKo = new BooleanHolder(false);
    applyMoveAttrs("OneHitKOAttr", source, this, move, isOneHitKo);
    if (isOneHitKo.value) {
      return {
        cancelled: false,
        result: HitResult.ONE_HIT_KO,
        damage: this.hp,
      };
    }

    /**
     * The attack's base damage, as determined by the source's level, move power
     * and Attack stat as well as this Pokemon's Defense stat
     */
    // 공격형 아이템 누적 배율 추적은 일반 피해 계산에만 적용합니다.
    // 고정 피해 / 일격기 / 참기 등 특수 피해는 기존 규칙을 유지합니다.
    if (source.isPlayer()) {
      beginItemOverload(source);
    }
    const baseDamage = this.getBaseDamage({
      source,
      move,
      moveCategory,
      ignoreAbility,
      ignoreSourceAbility,
      ignoreAllyAbility,
      ignoreSourceAllyAbility,
      isCritical,
      simulated,
    });

    /** 25% damage debuff on moves hitting more than one non-fainted target (regardless of immunities) */
    const { targets, multiple } = getMoveTargets(source, move.id);
    const numTargets = multiple ? targets.length : 1;
    const dualRink = !ignoreSourceAbility && source.hasAbility(AbilityId.DUAL_RINK);
    const dualConverted = dualRink && isDualRinkConverted(source, move);
    const targetMultiplier =
      dualConverted && monsterHouseManager.isActive() && source.isPlayer()
        ? 0.9
        : numTargets > 1
          ? dualRink && (dualConverted || isSpreadMove(move))
            ? 0.9
            : 0.75
          : 1;

    /** Multiplier for moves enhanced by Multi-Lens and/or Parental Bond */
    const multiStrikeEnhancementMultiplier = new NumberHolder(1);
    globalScene.applyModifiers(
      PokemonMultiHitModifier,
      source.isPlayer(),
      source,
      move.id,
      null,
      multiStrikeEnhancementMultiplier,
    );

    if (!ignoreSourceAbility) {
      const extraRatio = extraStrikeMultiplier(source, move);
      if (extraRatio !== undefined) {
        multiStrikeEnhancementMultiplier.value = extraRatio;
      }
    }

    /** Doubles damage if this Pokemon's last move was Glaive Rush */
    const glaiveRushMultiplier = new NumberHolder(1);
    if (this.getTag(BattlerTagType.RECEIVE_DOUBLE_DAMAGE)) {
      glaiveRushMultiplier.value = 2;
    }

    /** The damage multiplier when the given move critically hits */
    const criticalMultiplier = new NumberHolder(isCritical ? 2 : 1);

    console.log("[CRIT][BASE]", {
      isCritical,
      baseCritMult: criticalMultiplier.value,
      attacker: source?.name,
      defender: this?.name,
    });

    if (!ignoreSourceAbility) {
      applyAbAttrs("MultCritAbAttr", {
        pokemon: source,
        simulated,
        critMult: criticalMultiplier,
      });
    }

    // 🍓 라즈열매: 발동 후 급소 위력 1.25배
    // 기본 급소 2배 → 2.5배
    if (isCritical && source.battleData.razzCritBoost) {
      criticalMultiplier.value *= 1.5;
    }

    console.log("[CRIT][AFTER_ABILITY]", {
      critMult: criticalMultiplier.value,
    });

    // ✅ 여기에 추가
    const critDamageMod = source.getActiveHeldItems().find(m => m instanceof CritDamageBoostModifier);

    if (critDamageMod && criticalMultiplier.value > 1) {
      const modName =
        (critDamageMod as any).getPracticeLogName?.()
        ?? (critDamageMod as any).type?.name
        ?? (critDamageMod as any).type?.id
        ?? critDamageMod.constructor.name;

      const before = criticalMultiplier.value;

      globalScene.applyModifier(CritDamageBoostModifier, source.isPlayer(), source, criticalMultiplier);

      const after = criticalMultiplier.value;
      if (source.isPlayer()) {
        recordItemOverload(source, before, after, "급소 강화 도구");
      }

      console.log("[CRIT_DAMAGE_ITEM]", {
        item: modName,
        before,
        after,
      });

      if (!simulated && (globalScene.currentBattle as any)?.isPracticeBattle && before !== after) {
        const result = (globalScene as any).practiceTurnResult;
        if (result) {
          const arr = source.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

          arr.push(`${modName} 급소배율 ${before}→${after}`);
        }
      }
    }

    const glove = source
      .getActiveHeldItems()
      .find((i): i is UrshifuGloveAbilityBypassModifier => i instanceof UrshifuGloveAbilityBypassModifier);

    if (glove) {
      console.log("[CRIT][GLOVE_FOUND]", {
        item: glove.constructor?.name,
      });

      glove.applyCritDamageBoost(source, criticalMultiplier);

      console.log("[CRIT][AFTER_GLOVE]", {
        critMult: criticalMultiplier.value,
      });
    } else {
      console.log("[CRIT][GLOVE_NONE]");
    }

    // ✅ 여기 추가 (독/맹독 대상 급소 대미지 2배)
    const sbooMods = source
      .getActiveHeldItems()
      .filter((i): i is SpeciesStatBoosterModifier => (i as any).__SBOO === true);

    console.log("[CRIT][SBOO_SCAN]", {
      count: sbooMods.length,
      items: sbooMods.map(m => (m as any)?.type?.id ?? (m as any)?.key ?? m.constructor?.name),
    });

    for (const m of sbooMods) {
      const poisoned = (m as any).isTargetPoisoned?.(this) ?? false;

      console.log("[CRIT][SBOO_CHECK]", {
        itemType: (m as any)?.type?.id ?? (m as any)?.key,
        defender: this?.name,
        isPoisoned: poisoned,
        critBefore: criticalMultiplier.value,
      });

      m.applyPoisonedTargetCritDamageBoost(source, this, criticalMultiplier, simulated);

      console.log("[CRIT][SBOO_AFTER]", {
        itemType: (m as any)?.type?.id ?? (m as any)?.key,
        critAfter: criticalMultiplier.value,
      });
    }

    console.log("[CRIT][FINAL]", {
      finalCritMult: criticalMultiplier.value,
    });
    /**
     * A multiplier for random damage spread in the range [0.85, 1]
     * This is always 1 for simulated calls.
     */
    const randomMultiplier = simulated ? 1 : this.randBattleSeedIntRange(85, 100) / 100;

    /** A damage multiplier for when the attack is of the attacker's type and/or Tera type. */
    const stabMultiplier = this.calculateStabMultiplier(source, move, ignoreSourceAbility, simulated);

    /** Halves damage if the attacker is using a physical attack while burned */
    let burnMultiplier = 1;
    if (
      isPhysical
      && source.status
      && source.status.effect === StatusEffect.BURN
      && !move.hasAttr("BypassBurnDamageReductionAttr")
    ) {
      const burnDamageReductionCancelled = new BooleanHolder(false);
      if (!ignoreSourceAbility) {
        applyAbAttrs("BypassBurnDamageReductionAbAttr", {
          pokemon: source,
          cancelled: burnDamageReductionCancelled,
          simulated,
        });
      }
      const hasStatusBoostItem = source.getActiveHeldItems().some(item => item instanceof StatusBoostItemModifier);

      if (!burnDamageReductionCancelled.value && !hasStatusBoostItem) {
        burnMultiplier = 0.5;
      }
    }

    let freezeMultiplier = 1;
    if (
      isSpecial // 특수 기술인지 확인
      && source.status
      && source.status.effect === StatusEffect.FROSTBITE
      && !move.hasAttr(BypassFreezeDamageReductionAttr) // 기술이 동상 반감 무시 속성이 있는지 확인
    ) {
      const freezeDamageReductionCancelled = new BooleanHolder(false);
      if (!ignoreSourceAbility) {
        applyAbAttrs("BypassFreezeDamageReductionAbAttr", {
          pokemon: source, // 특성 보유 포켓몬
          cancelled: freezeDamageReductionCancelled,
          simulated,
        } as Parameters<typeof applyAbAttrs>[1]);
      }

      const hasStatusBoostItem = source.getActiveHeldItems().some(item => item instanceof StatusBoostItemModifier);

      if (!freezeDamageReductionCancelled.value && !hasStatusBoostItem) {
        freezeMultiplier = 0.5;
      }
    }

    /** Reduces damage if this Pokemon has a relevant screen (e.g. Light Screen for special attacks) */
    const screenMultiplier = new NumberHolder(1);

    if (!isCritical) {
      // Arena.applyTagsForSide exposes the enum-only overload to callers.
      // Filter by class directly while preserving the original exact-side rule.
      for (const tag of globalScene.arena.tags) {
        if (tag instanceof WeakenMoveScreenTag && tag.side === screenSide) {
          tag.apply(source, moveCategory, screenMultiplier);
        }
      }
    }

    console.log("[SCREEN_SIDE_TEST]", {
      defender: this.name,
      defenderIsPlayer: this.isPlayer(),
      screenSide,
      screenSideName: ArenaTagSide[screenSide],
      screenMultiplier: screenMultiplier.value,
    });

    console.log(
      "[SCREEN_CHECK]",
      JSON.stringify(
        {
          simulated,
          isPractice: (globalScene.currentBattle as any)?.isPracticeBattle,
          isCritical,
          defendingSide,
          moveCategory,
          screenMultiplier: screenMultiplier.value,
          tags: globalScene.arena.tags.map(t => ({
            tagType: ArenaTagType[t.tagType],
            side: ArenaTagSide[t.side],
            ctor: t.constructor.name,
          })),
        },
        null,
        2,
      ),
    );
    /**
     * For each {@linkcode HitsTagAttr} the move has, doubles the damage of the move if:
     * The target has a {@linkcode BattlerTagType} that this move interacts with
     * AND
     * The move doubles damage when used against that tag
     */
    const hitsTagMultiplier = new NumberHolder(1);
    move
      .getAttrs("HitsTagAttr")
      .filter(hta => hta.doubleDamage)
      .forEach(hta => {
        if (this.getTag(hta.tagType)) {
          hitsTagMultiplier.value *= 2;
        }
      });

    /** Halves damage if this Pokemon is grounded in Misty Terrain against a Dragon-type attack */
    const mistyTerrainMultiplier =
      globalScene.arena.terrain?.terrainType === TerrainType.MISTY
      && this.isGrounded()
      && moveType === PokemonType.DRAGON
        ? 0.5
        : 1;

    // ===============================
    // Damage calculation (refactored)
    // ===============================

    // 1) Base damage * multipliers (including resist berry)
    let total =
      baseDamage
      * targetMultiplier
      * multiStrikeEnhancementMultiplier.value
      * arenaAttackTypeMultiplier.value
      * glaiveRushMultiplier.value
      * criticalMultiplier.value
      * randomMultiplier
      * stabMultiplier
      * typeMultiplier
      * burnMultiplier
      * screenMultiplier.value
      * hitsTagMultiplier.value
      * mistyTerrainMultiplier
      * resistBerryMultiplier.value; // ✅ resist berry here

    if ((globalScene.currentBattle as any)?.isPracticeBattle && arenaAttackTypeMultiplier.value !== 1) {
      const withoutArena = total / arenaAttackTypeMultiplier.value;
      applyPracticeFactor(getArenaAttackTypeFactorLabel(), withoutArena, total);
    }

    if ((globalScene.currentBattle as any)?.isPracticeBattle && screenMultiplier.value !== 1) {
      applyPracticeFactor(
        moveCategory === MoveCategory.PHYSICAL ? "리플렉터/오로라베일" : "빛의장막/오로라베일",
        total / screenMultiplier.value,
        total,
      );
    }

    // 2) Apply ONLY the attacker's actually-equipped held item modifiers
    const attackerHeldMods = source.getActiveHeldItems();

    // Helper: if attacker has a modifier AND move matches flag => *1.3 and remove contact
    const applyFlagBoost = (ModCtor: any, flag: any, mult = 1.3) => {
      const matchedMod = attackerHeldMods.find(m => m instanceof ModCtor);

      if (matchedMod && move.hasFlag(flag)) {
        const modName = (matchedMod as any).getPracticeLogName?.() ?? matchedMod.constructor.name;

        watchTotalChange(
          modName,
          () => {
            total = Math.floor(total * mult);
          },
          true,
        );

        // Contact is determined per use in Move.doesFlagEffectApply.
      }
    };

    applyFlagBoost(PunchingGloveModifier, MoveFlags.PUNCHING_MOVE);
    applyFlagBoost(SlicingMoveModifier, MoveFlags.SLICING_MOVE);
    applyFlagBoost(BitingMoveModifier, MoveFlags.BITING_MOVE);
    applyFlagBoost(HeadMoveModifier, MoveFlags.HEAD_MOVE);
    applyFlagBoost(HornMoveModifier, MoveFlags.HORN_MOVE);
    applyFlagBoost(KickMoveModifier, MoveFlags.KICK_MOVE);
    applyFlagBoost(SpearMoveModifier, MoveFlags.SPEAR_MOVE);
    applyFlagBoost(WingMoveModifier, MoveFlags.WING_MOVE);
    applyFlagBoost(HammerMoveModifier, MoveFlags.HAMMER_MOVE);
    applyFlagBoost(ClawMoveModifier, MoveFlags.CLAW_MOVE);
    applyFlagBoost(PinchMoveModifier, MoveFlags2.PINCH_MOVE);
    applyFlagBoost(BeakMoveModifier, MoveFlags2.BEAK_MOVE);
    applyFlagBoost(DashMoveModifier, MoveFlags2.DASH_MOVE);
    applyFlagBoost(SpinMoveModifier, MoveFlags2.SPIN_MOVE);
    applyFlagBoost(DrillMoveModifier, MoveFlags2.DRILL_MOVE);
    applyFlagBoost(WhipMoveModifier, MoveFlags2.WHIP_MOVE);
    applyFlagBoost(WheelMoveModifier, MoveFlags2.WHEEL_MOVE);
    applyFlagBoost(TailMoveModifier, MoveFlags2.TAIL_MOVE);
    applyFlagBoost(ArrowMoveModifier, MoveFlags.ARROW_MOVE);
    applyFlagBoost(BallBombMoveModifier, MoveFlags.BALLBOMB_MOVE);
    applyFlagBoost(BoomerangMoveModifier, MoveFlags.BOOMERANG_MOVE);
    applyFlagBoost(ThrowMoveModifier, MoveFlags2.THROW_MOVE);
    applyFlagBoost(PulseMoveModifier, MoveFlags.PULSE_MOVE);
    applyFlagBoost(BeamMoveModifier, MoveFlags.BEAM_MOVE);
    applyFlagBoost(LightMoveModifier, MoveFlags2.LIGHT_MOVE);
    applyFlagBoost(SoundMoveModifier, MoveFlags.SOUND_BASED);
    applyFlagBoost(WindMoveModifier, MoveFlags.WIND_MOVE);
    applyFlagBoost(DanceMoveModifier, MoveFlags.DANCE_MOVE);

    // Drain-type boost (1.5) by having DrainMoveModifier + move has HitHealAttr
    const drainMod = attackerHeldMods.find(m => m instanceof DrainMoveModifier);

    if (drainMod && move.hasAttr("HitHealAttr")) {
      const modName =
        (drainMod as any).getPracticeLogName?.()
        ?? (drainMod as any).type?.name
        ?? (drainMod as any).type?.id
        ?? drainMod.constructor.name;

      watchTotalChange(
        modName,
        () => {
          total = Math.floor(total * 1.5);
        },
        true,
      );
    }

    // ✅ SpeciesStatBoosterModifier : WIND_MOVE면 windMoveMult 적용
    if (move.hasFlag(MoveFlags.WIND_MOVE)) {
      for (const m of attackerHeldMods) {
        if (!(m instanceof SpeciesStatBoosterModifier)) {
          continue;
        }

        const w = m.getWindMoveMult?.();
        if (!w) {
          continue;
        }
        if (!m.hasMatchingSpecies(source)) {
          continue;
        }

        const modName =
          (m as any).getPracticeLogName?.() ?? (m as any).type?.name ?? (m as any).type?.id ?? m.constructor.name;

        watchTotalChange(
          modName,
          () => {
            total = Math.floor(total * w);
          },
          true,
        );

        console.log(`[SPECIES_BOOSTER][WIND] x${w} applied`);
        break;
      }
    }

    // ✅ POISON/TOXIC 대상일 때 추가 배율
    {
      const eff = (this as any)?.status?.effect ?? (this as any)?.statusEffect;
      const isPoisoned = eff === StatusEffect.POISON || eff === StatusEffect.TOXIC;

      if (isPoisoned) {
        for (const m of attackerHeldMods) {
          if (!(m instanceof SpeciesStatBoosterModifier)) {
            continue;
          }

          const mult = m.getPoisonedTargetMoveMult?.();
          if (!mult) {
            continue;
          }
          if (!m.hasMatchingSpecies(source)) {
            continue;
          }

          const modName =
            (m as any).getPracticeLogName?.() ?? (m as any).type?.name ?? (m as any).type?.id ?? m.constructor.name;

          watchTotalChange(
            modName,
            () => {
              total = Math.floor(total * mult);
            },
            true,
          );

          break;
        }
      }
    }

    // ✅ SLEEP 대상일 때 추가 배율
    {
      const eff = (this as any)?.status?.effect ?? (this as any)?.statusEffect;
      const isSleeping = eff === StatusEffect.SLEEP;

      if (isSleeping) {
        for (const m of attackerHeldMods) {
          if (!(m instanceof SpeciesStatBoosterModifier)) {
            continue;
          }

          const mult = m.getSleepingTargetMoveMult?.();
          if (!mult) {
            continue;
          }
          if (!m.hasMatchingSpecies(source)) {
            continue;
          }

          const modName =
            (m as any).getPracticeLogName?.() ?? (m as any).type?.name ?? (m as any).type?.id ?? m.constructor.name;

          watchTotalChange(
            modName,
            () => {
              total = Math.floor(total * mult);
            },
            true,
          );

          break;
        }
      }
    }

    // ✅ CategoryPowerBoostModifier (물리/특수 위력 증가)
    for (const m of attackerHeldMods) {
      if (m instanceof CategoryPowerBoostModifier && move.category === m.category) {
        const stacks = (m as any).getStackCount?.() ?? (m as any).stackCount ?? 1;
        const mult = Math.pow(m.multiplier, stacks);

        const modName =
          (m as any).getPracticeLogName?.() ?? (m as any).type?.name ?? (m as any).type?.id ?? m.constructor.name;

        watchTotalChange(
          modName,
          () => {
            total = Math.floor(total * mult);
          },
          true,
        );
      }
    }

    // 3) Finalize base damage value
    damage.value = toDmgValue(total);

    // 4) Item modifiers that apply AFTER base finalization (your custom order)
    const stackingPowerMod = attackerHeldMods.find(m => m instanceof StackingPowerBoosterModifier) as
      | StackingPowerBoosterModifier
      | undefined;

    if (stackingPowerMod && typeof damage.value === "number" && !isNaN(damage.value)) {
      const modName =
        (stackingPowerMod as any).getPracticeLogName?.()
        ?? (stackingPowerMod as any).type?.name
        ?? (stackingPowerMod as any).type?.id
        ?? stackingPowerMod.constructor.name;

      watchDamageValue(
        modName,
        () => {
          damage.value = stackingPowerMod.applyMovePowerBoost(
            move,
            source,
            this,
            damage.value,
            globalScene.currentBattle,
          );
        },
        true,
      );
    }

    if (typeof IgnoreContactItemModifier !== "undefined") {
      watchDamageValue(
        "접촉 무시 보정",
        () => {
          globalScene.applyModifiers(IgnoreContactItemModifier, source.isPlayer(), damage);
        },
        true,
      );
    }

    // SheerForceItemModifier
    const sheerForceMod = attackerHeldMods.find(m => m instanceof SheerForceItemModifier);

    if (
      sheerForceMod
      && damage?.value != null
      && move.category !== MoveCategory.STATUS
      && move.chance > 0
      && !SheerForceItemModifier.isExceptMove(move)
    ) {
      const modName =
        (sheerForceMod as any).getPracticeLogName?.()
        ?? (sheerForceMod as any).type?.name
        ?? (sheerForceMod as any).type?.id
        ?? sheerForceMod.constructor.name;

      watchDamageValue(
        modName,
        () => {
          damage.value = Math.floor(damage.value * 1.3);
        },
        true,
      );

      console.log(`[SheerForceItemModifier] ${move.name} → x1.3`);
    }

    const movePowerMod = attackerHeldMods.find(m => m instanceof MovePowerBoostItemModifier) as
      | MovePowerBoostItemModifier
      | undefined;

    if (movePowerMod && damage.value <= 60) {
      const modName =
        (movePowerMod as any).getPracticeLogName?.()
        ?? (movePowerMod as any).type?.name
        ?? (movePowerMod as any).type?.id
        ?? movePowerMod.constructor.name;

      watchDamageValue(
        modName,
        () => {
          globalScene.applyModifier(MovePowerBoostItemModifier, source.isPlayer(), source, move, damage);
        },
        true,
      );
    }

    // The obsolete MoveDamageBoostAbAttr key does not exist in AbilityAttrs.
    // Keep the existing supported attacker/defender ability hooks below.

    // Weakness Break: attacker-side damage bonus, evaluated per target.
    if (!ignoreSourceAbility && damage.value > 0) {
      watchDamageValue("빈틈포착", () => {
        applyAbAttrs("WeaknessBreakAbAttr", {
          pokemon: source,
          opponent: this,
          move,
          simulated,
          damage,
        });
      });
      watchDamageValue("막자마자", () => {
        applyAbAttrs("TrapPunisherAbAttr", {
          pokemon: source,
          opponent: this,
          move,
          simulated,
          damage,
        });
      });
    }

    // 6) Enemy tokens
    if (!source.isPlayer()) {
      watchDamageValue("적 대미지 강화", () => {
        globalScene.applyModifiers(EnemyDamageBoosterModifier, false, damage);
      });
    }

    if (!this.isPlayer()) {
      watchDamageValue("적 대미지 감소", () => {
        globalScene.applyModifiers(EnemyDamageReducerModifier, false, damage);
      });
    }

    // 7) Defender-side full HP item
    const defenderHeldMods = this.getActiveHeldItems();

    console.log(
      "[DEFENDER_HELD_MODS]",
      defenderHeldMods.map((m: any) => ({
        ctor: m.constructor.name,
        type: m.type?.id ?? m.type?.name,
        stack: m.stackCount,
        pokemonId: m.pokemonId,
      })),
    );

    if (Math.floor(this.hp) >= Math.floor(this.getMaxHp()) && typeMultiplier > 1) {
      console.log("[FULL_HP_DEFENSE_CHECK]", {
        defender: this.name,
        hp: this.hp,
        maxHp: this.getMaxHp(),
        typeMultiplier,
      });

      const sturdyStone = defenderHeldMods.find(m => m instanceof SturdystoneItemModifier);

      console.log("[STURDYSTONE_FOUND]", {
        found: !!sturdyStone,
        mod: sturdyStone,
      });

      if (sturdyStone) {
        const modName =
          (sturdyStone as any).getPracticeLogName?.()
          ?? (sturdyStone as any).type?.name
          ?? (sturdyStone as any).type?.id
          ?? sturdyStone.constructor.name;

        watchDamageValue(modName, () => {
          const before = damage.value;

          damage.value = Math.floor(damage.value * 0.75);

          console.log("[STURDYSTONE_APPLIED]", {
            before,
            after: damage.value,
            modName,
          });
        });
      }

      const sturdyMeal = defenderHeldMods.find(m => m instanceof SturdyMealModifier);

      console.log("[STURDYMEAL_FOUND]", {
        found: !!sturdyMeal,
        mod: sturdyMeal,
      });

      if (sturdyMeal) {
        const modName =
          (sturdyMeal as any).getPracticeLogName?.()
          ?? (sturdyMeal as any).type?.name
          ?? (sturdyMeal as any).type?.id
          ?? sturdyMeal.constructor.name;

        watchDamageValue(modName, () => {
          const before = damage.value;

          damage.value = Math.floor(damage.value * 0.75);

          console.log("[STURDYMEAL_APPLIED]", {
            before,
            after: damage.value,
            modName,
          });
        });
      }
    }

    // 8) Defensive AbAttrs + allied ability reductions
    const abAttrParams: PreAttackModifyDamageAbAttrParams = {
      pokemon: this,
      opponent: source,
      move,
      simulated,
      damage,
    };

    if (!ignoreAbility) {
      watchDamageValue("받는 대미지 보정", () => {
        applyAbAttrs("ReceivedMoveDamageMultiplierAbAttr", abAttrParams);
      });

      const defenderHeldMods = this.getActiveHeldItems();

      const soundDefMod = defenderHeldMods.find(m => m instanceof SoundMoveModifier);

      if (soundDefMod && move.hasFlag(MoveFlags.SOUND_BASED)) {
        const modName =
          (soundDefMod as any).getPracticeLogName?.()
          ?? (soundDefMod as any).type?.name
          ?? (soundDefMod as any).type?.id
          ?? soundDefMod.constructor.name;

        watchDamageValue(modName, () => {
          damage.value = Math.floor(damage.value * 0.5);
        });

        console.log(`[SoundMoveModifier] ${move.name} → 사운드 기술 피해 0.5배 감소`);
      }

      const windDefMod = defenderHeldMods.find(m => m instanceof WindMoveModifier);

      if (windDefMod && move.hasFlag(MoveFlags.WIND_MOVE)) {
        const modName =
          (windDefMod as any).getPracticeLogName?.()
          ?? (windDefMod as any).type?.name
          ?? (windDefMod as any).type?.id
          ?? windDefMod.constructor.name;

        watchDamageValue(modName, () => {
          damage.value = Math.floor(damage.value * 0.5);
        });

        console.log(`[WindMoveModifier] ${move.name} → 바람 기술 피해 0.5배 감소`);
      }

      const ally = this.getAlly();
      if (globalScene.currentBattle.double && ally != null && ally.isActive(true)) {
        watchDamageValue("아군 필드 방어 보정", () => {
          applyAbAttrs("AlliedFieldDamageReductionAbAttr", {
            ...abAttrParams,
            pokemon: ally,
          });
        });
      }
    }

    // 트레이너 카드: 최고의의리 - 플레이어 포켓몬이 받는 직접 기술 피해 감소.
    // 프렌드가드와 독립적으로 적용되며, AI의 모의 피해 계산에도 동일하게 반영한다.
    if (this.isPlayer() && source.isEnemy() && damage.value > 0) {
      const loyaltyMultiplier = trainerCardManager.getMultiplier("INCOMING_DAMAGE");

      if (loyaltyMultiplier !== 1) {
        const beforeDamage = damage.value;
        watchDamageValue("트레이닝 카드: 최고의의리", () => {
          damage.value = toDmgValue(damage.value * loyaltyMultiplier);
        });

        if (!simulated) {
          console.log("[TRAINER_CARD_BEST_LOYALTY]", {
            pokemon: this.name,
            attacker: source.name,
            beforeDamage,
            loyaltyMultiplier,
            afterDamage: damage.value,
          });
        }
      }
    }

    // 트레이너 카드: 굳건한 유대 - 상태이상인 아군이 직접 기술 피해를 받을 때.
    if (
      this.isPlayer()
      && source.isEnemy()
      && damage.value > 0
      && this.status != null
      && this.status.effect !== StatusEffect.NONE
      && this.status.effect !== StatusEffect.FAINT
    ) {
      const steadfastMultiplier = trainerCardManager.getMultiplier("STATUS_DAMAGE_REDUCTION");
      if (steadfastMultiplier !== 1) {
        const beforeDamage = damage.value;
        watchDamageValue("트레이너 카드: 굳건한 유대", () => {
          damage.value = toDmgValue(damage.value * steadfastMultiplier);
        });
        if (!simulated) {
          console.log("[TRAINER_CARD_STEADFAST_BOND]", {
            pokemon: this.getName(),
            status: this.status.effect,
            beforeDamage,
            steadfastMultiplier,
            afterDamage: damage.value,
          });
        }
      }
    }

    // 트레이너 카드: 불굴의 투지
    if (
      source.isPlayer()
      && damage.value > 0
      && moveCategory !== MoveCategory.STATUS
      && source.hp > 0
      && source.hp * 2 <= source.getMaxHp()
    ) {
      const spiritMultiplier = trainerCardManager.getMultiplier("LOW_HP_ATTACK_DAMAGE");
      if (spiritMultiplier !== 1) {
        const before = damage.value;
        watchDamageValue("트레이너 카드: 불굴의 투지", () => {
          damage.value = toDmgValue(damage.value * spiritMultiplier);
        });
        if (!simulated) {
          console.log("[TRAINER_CARD_UNYIELDING_SPIRIT]", {
            pokemon: source.name,
            hp: source.hp,
            maxHp: source.getMaxHp(),
            beforeDamage: before,
            spiritMultiplier,
            afterDamage: damage.value,
          });
        }
      }
    }

    watchDamageValue("기술 특수 대미지 보정", () => {
      applyMoveAttrs("ModifiedDamageAttr", source, this, move, damage);
    });

    // 10) StackingRiskyPowerBoosterModifier (attacker-based, after move attrs in your script)
    const attacker = source;

    const riskyMods = globalScene.getActiveModifiers(StackingRiskyPowerBoosterModifier, attacker.isPlayer());
    const matchedMod = riskyMods?.find(
      mod => mod instanceof StackingRiskyPowerBoosterModifier && mod.pokemonId === attacker.id,
    ) as StackingRiskyPowerBoosterModifier | undefined;

    if (matchedMod && typeof damage.value === "number" && !isNaN(damage.value)) {
      const modName =
        (matchedMod as any).getPracticeLogName?.()
        ?? (matchedMod as any).type?.name
        ?? (matchedMod as any).type?.id
        ?? matchedMod.constructor.name;

      watchDamageValue(
        modName,
        () => {
          damage.value = matchedMod.applyMovePowerBoost(move, attacker, this, damage.value, globalScene.currentBattle);
        },
        true,
      );
    }
    // 11) SuperEffective / NotEffective boosters

    // ✅ UltraBeadModifier: "효과가 별로인(<=0.5)"이면 x2 (색안경)
    if (typeMultiplier > 0 && typeMultiplier <= 0.5) {
      const ultra = attackerHeldMods.find(m => m instanceof UltraBeadModifier) as UltraBeadModifier | undefined;

      if (
        ultra
        && attacker.getSpeciesForm(true).speciesId === SpeciesId.NECROZMA
        && attacker.getFormKey() === "ultra"
      ) {
        const mult = 2;

        const modName =
          (ultra as any).getPracticeLogName?.()
          ?? (ultra as any).type?.name
          ?? (ultra as any).type?.id
          ?? ultra.constructor.name;

        watchDamageValue(
          modName,
          () => {
            damage.value = Math.floor(damage.value * mult);
          },
          true,
        );

        if (!simulated) {
          console.log(`[ULTRA_BEAD][NOT_EFFECTIVE] x${mult} applied`);
        }
      }
    }

    if (typeMultiplier > 1) {
      const expertBelt = attackerHeldMods.find(m => m instanceof SuperEffectiveBoosterModifier) as
        | SuperEffectiveBoosterModifier
        | undefined;

      if (expertBelt && expertBelt.shouldApply?.(source, move, typeMultiplier)) {
        const modName =
          (expertBelt as any).getPracticeLogName?.()
          ?? (expertBelt as any).type?.name
          ?? (expertBelt as any).type?.id
          ?? expertBelt.constructor.name;

        watchDamageValue(
          modName,
          () => {
            damage.value = expertBelt.applyMovePowerBoost(move, source, this, damage.value, globalScene.currentBattle);
          },
          true,
        );
      }

      // 트레이닝 카드: 엄청난효과
      if (source.isPlayer()) {
        const cardMultiplier = trainerCardManager.getMultiplier("SUPER_EFFECTIVE_DAMAGE");

        console.log(
          "[TRAINER_CARD_STATE]",
          JSON.stringify({
            owned: trainerCardManager.exportSaveData().owned,
            equipped: trainerCardManager.getEquipped(),
            cardMultiplier: trainerCardManager.getMultiplier("SUPER_EFFECTIVE_DAMAGE"),
          }),
        );

        if (cardMultiplier > 1) {
          watchDamageValue("트레이닝 카드: 엄청난효과", () => {
            damage.value = Math.floor(damage.value * cardMultiplier);
          });

          if (!simulated) {
            console.log("[TRAINER_CARD_SUPER_EFFECTIVE]", {
              attacker: source.name,
              defender: this.name,
              move: move.name,
              typeMultiplier,
              cardMultiplier,
              damage: damage.value,
            });
          }
        }
      }
    }

    // 트레이너 카드: 그럭저럭파워 — 1/2배 기술은 2배, 1/4배 기술은 4배.
    // 색안경 계열의 피해량 보정과 같은 지점에서 처리하되, 타입 상성 자체는 바꾸지 않는다.
    // 0배(타입 무효)에는 적용하지 않으며 적 포켓몬의 카드 사용도 허용하지 않는다.
    if (source.isPlayer() && (typeMultiplier === 0.5 || typeMultiplier === 0.25)) {
      const cardKind = typeMultiplier === 0.25 ? "QUARTER_EFFECTIVE_DAMAGE" : "NOT_VERY_EFFECTIVE_DAMAGE";
      const cardMultiplier = trainerCardManager.getMultiplier(cardKind);

      if (cardMultiplier !== 1) {
        const beforeDamage = damage.value;
        watchDamageValue("트레이닝 카드: 그럭저럭파워", () => {
          damage.value = Math.floor(damage.value * cardMultiplier);
        });

        if (!simulated) {
          console.log("[TRAINER_CARD_NOT_VERY_EFFECTIVE_POWER]", {
            attacker: source.name,
            defender: this.name,
            move: move.name,
            typeMultiplier,
            cardMultiplier,
            beforeDamage,
            afterDamage: damage.value,
          });
        }
      }
    }

    if (typeMultiplier < 1) {
      const notEffectiveMod = attackerHeldMods.find(m => m instanceof NotEffectiveBoostModifier) as
        | NotEffectiveBoostModifier
        | undefined;

      if (notEffectiveMod && notEffectiveMod.shouldApply?.(source, move, typeMultiplier)) {
        const modName =
          (notEffectiveMod as any).getPracticeLogName?.()
          ?? (notEffectiveMod as any).type?.name
          ?? (notEffectiveMod as any).type?.id
          ?? notEffectiveMod.constructor.name;

        const mult = (notEffectiveMod as any).multiplier ?? 2;

        watchDamageValue(
          modName,
          () => {
            damage.value = Math.floor(damage.value * mult);
          },
          true,
        );
      }
    }

    // Escape punishment is independent of critical hits, type and item
    // bonuses. Apply exactly once per damaging hit, before survival checks.
    if (failedRunDamageMultiplier !== 1 && damage.value > 0) {
      watchDamageValue("도주 실패 피해 2배", () => {
        damage.value = toDmgValue(damage.value * failedRunDamageMultiplier);
      });
    }

    if (this.isFullHp() && !ignoreAbility) {
      watchDamageValue("풀피 버티기 보정", () => {
        applyAbAttrs("PreDefendFullHpEndureAbAttr", abAttrParams);
      });
    }

    // 공격형 아이템 총배율에만 난이도별 20/15/10배 상한을 적용합니다.
    // 다른 배율은 기존대로 유지되며, 보스 실드/실제 HP 감소 처리보다 앞입니다.
    if (source.isPlayer()) {
      damage.value = finishItemOverload(
        source,
        damage.value,
        globalScene.gameMode.getItemDamageMultiplierCap(),
        !simulated,
      );
    }

    // 13) Debug output (when not simulated)
    if (!simulated) {
      console.log("damage", damage.value, move.name);
    }

    // 14) HitResult by type effectiveness
    let hitResult: HitResult;

    if (typeMultiplier === 0) {
      hitResult = HitResult.NO_EFFECT;
    } else if (typeMultiplier > 2) {
      hitResult = HitResult.EXTREMELY_EFFECTIVE;
    } else if (typeMultiplier > 1) {
      hitResult = HitResult.SUPER_EFFECTIVE;
    } else if (typeMultiplier < 0.5) {
      hitResult = HitResult.MOSTLY_INEFFECTIVE;
    } else if (typeMultiplier < 1) {
      hitResult = HitResult.NOT_VERY_EFFECTIVE;
    } else {
      hitResult = HitResult.EFFECTIVE;
    }

    let gainedRp = 0;

    if (!simulated && this !== source) {
      // 기본 1배
      if (hitResult === HitResult.EFFECTIVE) {
        gainedRp += 1;
      }

      // 2배
      if (hitResult === HitResult.SUPER_EFFECTIVE) {
        gainedRp += 2;
      }

      // 4배
      if (hitResult === HitResult.EXTREMELY_EFFECTIVE) {
        gainedRp += 5;
      }

      // 반감
      if (hitResult === HitResult.NOT_VERY_EFFECTIVE) {
        gainedRp += 1;
      }

      // 무효
      if (hitResult === HitResult.NO_EFFECT) {
        gainedRp += 1;
      }

      // 급소
      if (isCritical) {
        gainedRp += 3;
      }
    }

    console.log("[RP][RETURN]", hitResult, gainedRp); // ← 여기

    if (!simulated && (globalScene.currentBattle as any)?.isPracticeBattle) {
      const result = (globalScene as any).practiceTurnResult;

      if (result && practiceDamageFactors.length > 0) {
        const arr = source.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(...practiceDamageFactors);
      }

      (source as any)._lastPracticeDamageDetail = {
        moveName: move.name,
        movePower: move.power,
        moveType,
        typeMultiplier,
        arenaAttackTypeMultiplier: arenaAttackTypeMultiplier.value,
        criticalMultiplier: criticalMultiplier.value,
        randomMultiplier,
        stabMultiplier,
        burnMultiplier,
        screenMultiplier: screenMultiplier.value,
        hitsTagMultiplier: hitsTagMultiplier.value,
        mistyTerrainMultiplier,
        resistBerryMultiplier: resistBerryMultiplier.value,
        finalDamage: damage.value,
        hitResult,
      };
    }

    // EXTREME 시련 카드: 일반 기술의 최종 피해에 한 번만 적용합니다.
    // 고정 피해·일격기 등 위쪽 조기 반환 경로와 다른 난이도에는 적용되지 않습니다.
    if (damage.value > 0 && source !== this && source.isPlayer() !== this.isPlayer()) {
      let extremeFactor = 1;
      if (this.isPlayer() && source.isEnemy()) {
        extremeFactor = getExtremeCardFactor("INCOMING_DAMAGE");
      } else if (source.isPlayer() && this.isEnemy()) {
        if (typeMultiplier > 1) {
          extremeFactor = getExtremeCardFactor("SUPER_EFFECTIVE_DAMAGE");
        } else if (typeMultiplier > 0 && typeMultiplier <= 0.25) {
          extremeFactor = getExtremeCardFactor("QUARTER_EFFECTIVE_DAMAGE");
        } else if (typeMultiplier > 0 && typeMultiplier < 1) {
          extremeFactor = getExtremeCardFactor("NOT_VERY_EFFECTIVE_DAMAGE");
        }
      }
      if (extremeFactor !== 1) {
        damage.value = Math.max(1, toDmgValue(damage.value * extremeFactor));
      }
    }

    return {
      cancelled: cancelled.value,
      result: hitResult,
      damage: damage.value,
      roguePointGain: gainedRp,
    };
  }

  /**
   * Determine whether the given move will score a critical hit **against** this Pokemon.
   * @param source - The {@linkcode Pokemon} using the move
   * @param move - The {@linkcode Move} being used
   * @returns Whether the move will critically hit the defender.
   */
  getCriticalHitResult(source: Pokemon, move: Move): boolean {
    if (move.hasAttr("FixedDamageAttr")) {
      return false;
    }

    const alwaysCrit = new BooleanHolder(false);
    applyMoveAttrs("CritOnlyAttr", source, this, move, alwaysCrit);
    if (!blocksOffensiveAbility(this, source, move)) {
      applyAbAttrs("ConditionalCritAbAttr", { pokemon: source, isCritical: alwaysCrit, target: this, move });
    }

    // ✅ 환상복슝: 상대가 독/맹독이면 확정 급소 (빠른 버전)
    try {
      const targetEff = (this as any)?.status?.effect ?? (this as any)?.statusEffect;
      const isPoisoned = targetEff === StatusEffect.POISON || targetEff === StatusEffect.TOXIC;

      if (!alwaysCrit.value && isPoisoned) {
        const held = source?.getActiveHeldItems?.() ?? [];
        const hasMythicalPecha = held.some(m => {
          if (!(m instanceof SpeciesStatBoosterModifier)) {
            return false;
          }

          // ✅ 키 복구(구세이브/복원 대응)
          const typeObj: any = (m as any).type;
          const k =
            (m as any).getKey?.() ?? (m as any).key ?? typeObj?.key ?? typeObj?.getPregenArgs?.()?.[0] ?? typeObj?.id;

          return k === "MYTHICAL_PECHA_BERRY";
        });

        if (hasMythicalPecha) {
          alwaysCrit.value = true;
        }
      }
    } catch {}

    const alwaysCritTag = !!source.getTag(BattlerTagType.ALWAYS_CRIT);
    const critChance = [24, 8, 2, 1][Phaser.Math.Clamp(this.getCritStage(source, move), 0, 3)];

    let isCritical = alwaysCrit.value || alwaysCritTag || critChance === 1;
    isCritical ||= Overrides.CRITICAL_HIT_OVERRIDE ?? globalScene.randBattleSeedInt(critChance) === 0;

    // ✅ 급소 차단(방탄갑옷/럭키찬트/차단아이템 등) 이후에 무효화
    const blockCrit = new BooleanHolder(false);

    globalScene.applyModifiers(BlockCritItemModifier, this.isPlayer(), this, false, blockCrit);

    applyAbAttrs("BlockCritAbAttr", {
      pokemon: this,
      blockCrit,
    });

    // 🍇 블리열매: 먹은 뒤 해당 전투 동안 급소 무효
    if (this.battleData.blukNoCrit) {
      blockCrit.value = true;
    }

    const blockCritTag = globalScene.arena.getTagOnSide(
      NoCritTag,
      this.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY,
    );

    isCritical &&= !blockCritTag && !blockCrit.value;
    return isCritical;
  }

  /**
   * Called by damageAndUpdate()
   * @param damage integer
   * @param ignoreSegments boolean, not currently used
   * @param preventEndure used to update damage if endure or sturdy
   * @param ignoreFaintPhase  flag on whether to add FaintPhase if pokemon after applying damage faints
   * @returns integer representing damage dealt
   */
  damage(damage: number, _ignoreSegments = false, preventEndure = false, ignoreFaintPhase = false): number {
    if (monsterHouseManager.isLockedBoss(this) || this.isFainted()) {
      return 0;
    }

    // damage() 시작 부분
    if (this.hp <= 1 || damage >= this.hp) {
      console.log(
        `[DMG_CALL] ${this.getName()} hp=${this.hp} dmgIn=${damage} preventEndure=${preventEndure} ignoreFaintPhase=${ignoreFaintPhase}`,
      );
    }

    // ✅ 다이맥스 상태면 피해 반감
    if (this.isDynamaxed) {
      const before = damage;
      damage = Math.floor(damage / 2);
      console.log(`[Dynamax] ${this.getName()} damage halved: ${before} -> ${damage}`);
    }

    const surviveDamage = new BooleanHolder(false);

    // ✅ 죽을 피해일 때만 생존 판정
    if (!preventEndure && this.hp - damage <= 0) {
      if (this.hp >= 1 && this.getTag(BattlerTagType.ENDURING)) {
        surviveDamage.value = this.lapseTag(BattlerTagType.ENDURING);
      } else if (this.hp > 1 && this.getTag(BattlerTagType.STURDY)) {
        surviveDamage.value = this.lapseTag(BattlerTagType.STURDY);
      } else if (this.hp >= 1 && this.getTag(BattlerTagType.ENDURE_TOKEN)) {
        surviveDamage.value = this.lapseTag(BattlerTagType.ENDURE_TOKEN);
      }

      // ✅ (1) 일반 생존류 Modifier
      if (!surviveDamage.value) {
        globalScene.applyModifiers(SurviveDamageModifier, this.isPlayer(), this, surviveDamage);
      }

      // ✅ (2) Guaranteed 생존류 Modifier
      if (!surviveDamage.value) {
        globalScene.applyModifiers(GuaranteedSurviveDamageModifier, this.isPlayer(), this, surviveDamage, damage);
      }

      // ✅ 생존 발동 시: 여기서 로그 찍기 + damage 조정
      if (surviveDamage.value) {
        console.log(
          `[SURVIVE] ${this.getName()} survived. hpBefore=${this.hp} dmgIn=${damage} -> dmgAdjusted=${this.hp - 1}`,
        );
        damage = this.hp - 1;
      }
    }

    // ✅ 실제로 깎을 피해는 현재 HP를 넘지 못함
    damage = Math.min(damage, this.hp);
    this.hp -= damage;

    console.log(`[DMG_APPLIED] ${this.getName()} applied=${damage} hpAfter=${this.hp}`);

    const battle = globalScene.currentBattle as any;

    const isPracticeDummy =
      battle?.isPracticeBattle && ((this as any).isPracticeDummy || this === battle.practiceDummy);

    const isPracticeAlly = battle?.isPracticeBattle && this.isPlayer();

    const allowDummyFaint = globalScene.gameData.practiceDummyConfig?.rewardFlags?.allowDummyFaint ?? false;

    const allowAllyFaint = globalScene.gameData.practiceDummyConfig?.rewardFlags?.allowAllyFaint ?? false;

    // ✅ 연습장 아군은 HP만 반영하고 FaintPhase는 태우지 않음
    if (this.hp <= 0 && isPracticeAlly) {
      console.log("[PRACTICE_ALLY_DAMAGE_RESULT]", {
        pokemon: this.getName(),
        allowAllyFaint,
        hpAfter: this.hp,
      });

      if (!allowAllyFaint) {
        this.hp = 1;
        this.doSetStatus(StatusEffect.NONE);
      } else {
        this.hp = 0;
        this.doSetStatus(StatusEffect.FAINT);
      }

      this.updateInfo();
      return damage;
    }

    // Direct and indirect KOs of reserve members share the same ID-based path.
    // Queue immediately after HP reaches zero, even when caller handles normal faint.
    if (this.hp <= 0 && monsterHouseManager.isMember(this) && !this.isOnField()) {
      this.autoMagicianActive = false;
      globalScene.phaseManager.queueMonsterHouseVirtualFaint(this.id);
      this.destroySubstitute();
      this.lapseTag(BattlerTagType.COMMANDED);
      return damage;
    }

    if (this.hp <= 0 && (!ignoreFaintPhase || (isPracticeDummy && allowDummyFaint))) {
      console.log("[FAINT_QUEUE_PUSH]", this.getName());

      globalScene.phaseManager.queueFaintPhase(
        this.getBattlerIndex(),
        preventEndure,
        undefined,
        monsterHouseManager.isMember(this) ? this.id : undefined,
      );

      this.destroySubstitute();
      this.lapseTag(BattlerTagType.COMMANDED);
    }

    return damage;
  }

  /**
   * Given the damage, adds a new DamagePhase and update HP values, etc.
   *
   * Checks for 'Indirect' HitResults to account for Endure/Reviver Seed applying correctly
   * @param damage integer - passed to damage()
   * @param result an enum if it's super effective, not very, etc.
   * @param isCritical boolean if move is a critical hit
   * @param ignoreSegments boolean, passed to damage() and not used currently
   * @param preventEndure boolean, ignore endure properties of pokemon, passed to damage()
   * @param ignoreFaintPhase boolean to ignore adding a FaintPhase, passsed to damage()
   * @returns integer of damage done
   */
  damageAndUpdate(
    damage: number,
    {
      result = HitResult.EFFECTIVE,
      isCritical = false,
      ignoreSegments = false,
      ignoreFaintPhase = false,
      source,
      move,
      moveId,
      moveType,
      movePower = 0,
      indirect,
      recordAttacksReceived = true,
      accumulateBide = true,
      postDamageOncePerMove = true,
      roguePointGain = 0, // 추가
    }: {
      result?: DamageResult | HitResult;
      isCritical?: boolean;
      ignoreSegments?: boolean;
      ignoreFaintPhase?: boolean;
      source?: Pokemon;
      move?: Move;
      moveId?: MoveId;
      moveType?: PokemonType;
      movePower?: number;
      indirect?: boolean;
      recordAttacksReceived?: boolean;
      accumulateBide?: boolean;
      postDamageOncePerMove?: boolean;
      roguePointGain?: number; // 추가
    } = {},
  ): number {
    if (monsterHouseManager.isLockedBoss(this)) {
      return 0;
    }
    // 0) moveId 정규화
    const resolvedMoveId: MoveId | undefined = (move?.id ?? moveId) as any;

    // 1) 간접피해 판정 (호출부가 명시하면 그게 우선)
    const isIndirectDamage = indirect ?? [HitResult.INDIRECT, HitResult.INDIRECT_KO].includes(result as any);

    // 2) turnData 안전장치
    //    (턴 시작 시 초기화가 누락된 루트가 있더라도 크래시 방지)
    this.turnData.attacksReceived ??= [];

    // 3) 디버그 로그 (moveId까지 정확히 표시)
    const moveLabel = resolvedMoveId != null ? ((MoveId as any)[resolvedMoveId] ?? String(resolvedMoveId)) : "none";
    const stack = (new Error().stack ?? "")
      .split("\n")
      .slice(1, 9) // ✅ 0번째("Error") 제거
      .join("\n");

    console.trace("[DAU_TRACE]", {
      target: this.getName(),
      dmg: damage,
      result,
      source: source?.getName?.() ?? "none",
      move: moveLabel,
      indirect: isIndirectDamage,
    });

    const rawDamage = damage;

    // 4) DamageAnimPhase 먼저 생성 (원본 damage로 생성)
    // A reserve has no battler slot, so never animate its damage on another Pokemon.
    const damagePhase =
      monsterHouseManager.isMember(this) && !this.isOnField()
        ? undefined
        : globalScene.phaseManager.create(
            "DamageAnimPhase",
            this.getBattlerIndex(),
            damage,
            result as DamageResult,
            isCritical,
          );
    if (damagePhase) {
      globalScene.phaseManager.unshiftPhase(damagePhase);
    }

    // 5) 스위치아웃 상태면 데미지 무효
    if (this.switchOutStatus && source) {
      damage = 0;
    }

    // ===== 연습장 보상 이론 계산 =====
    if ((globalScene.currentBattle as any)?.isPracticeBattle && source && this.hp > 0 && damage >= this.hp) {
      const practiceResult = (globalScene as any).practiceTurnResult;

      if (practiceResult) {
        const rewardBase = globalScene.gameData.practiceDummyConfig?.rewardBase;

        const rewardFlags = globalScene.gameData.practiceDummyConfig?.rewardFlags;

        const safeNumber = (value: any, fallback = 0): number => {
          const n = Number(value);
          return Number.isFinite(n) ? n : fallback;
        };

        // 경험치
        const baseExp = safeNumber(rewardBase?.exp, 1000);

        practiceResult.expGained = Number(practiceResult.expGained ?? 0);

        practiceResult.expFactors ??= [];

        practiceResult.expFactors.push(`기본 경험치 +${baseExp}`);

        let currentExp = baseExp;

        const expItems = source
          .getActiveHeldItems()
          .filter(i => i instanceof PokemonExpBoosterModifier) as unknown as PokemonExpBoosterModifier[];

        for (const item of expItems) {
          const before = currentExp;
          const holder = new NumberHolder(before);

          item.apply(source, holder);

          currentExp = Math.floor(holder.value);

          const gained = currentExp - before;

          if (gained > 0) {
            const itemName = item.type?.name ?? item.constructor.name;

            practiceResult.expFactors.push(`${itemName} +${gained}`);
          }
        }

        if (source.pokerus) {
          const before = currentExp;

          currentExp = Math.floor(currentExp * 1.5);

          practiceResult.expFactors.push(`포켓러스 +${currentExp - before}`);
        }

        practiceResult.expGained += currentExp;

        practiceResult.expFactors.push(`최종 경험치 +${currentExp}`);

        // 골드
        if (rewardFlags?.money) {
          const baseMoney = safeNumber(rewardBase?.money, 5000);

          practiceResult.moneyGained = safeNumber(practiceResult.moneyGained, 0);

          practiceResult.moneyFactors ??= [];

          practiceResult.moneyGained += baseMoney;

          practiceResult.moneyFactors.push(`기본 골드 +${baseMoney}`);
        }

        // RP
        if (rewardFlags?.roguePoints) {
          const baseRp = safeNumber(rewardBase?.roguePoints, 50);

          practiceResult.roguePointsGained = safeNumber(practiceResult.roguePointsGained, 0);

          practiceResult.roguePointFactors ??= [];

          practiceResult.roguePointsGained += baseRp;

          practiceResult.roguePointFactors.push(`기본 RP +${baseRp}`);

          const rpDetails: string[] = [];
          let detailRp = 0;

          if (result === HitResult.SUPER_EFFECTIVE) {
            detailRp += 2;
            rpDetails.push("효과 굉장 +2");
          }

          if (result === HitResult.EXTREMELY_EFFECTIVE) {
            detailRp += 5;
            rpDetails.push("4배 약점 +5");
          }

          if (result === HitResult.NOT_VERY_EFFECTIVE) {
            detailRp += 1;
            rpDetails.push("효과 별로 +1");
          }

          if (result === HitResult.NO_EFFECT) {
            detailRp += 1;
            rpDetails.push("효과 없음 +1");
          }

          if (isCritical) {
            detailRp += 3;
            rpDetails.push("급소 +3");
          }

          // getAttackDamage에서 넘어온 roguePointGain과 상세 계산값이 다를 경우 보정
          const extraRp = Math.max(0, roguePointGain - detailRp);

          if (extraRp > 0) {
            detailRp += extraRp;
            rpDetails.push(`기타 공격 보너스 +${extraRp}`);
          }

          if (detailRp > 0) {
            practiceResult.roguePointsGained += detailRp;
            practiceResult.roguePointFactors.push(...rpDetails);
          }
        }
        console.log("[PRACTICE_REWARD_BREAKDOWN]", {
          exp: practiceResult.expGained,
          money: practiceResult.moneyGained,
          rp: practiceResult.roguePointsGained,
        });
      }
    }
    // =======================

    // ✅ 약점보험 판정
    const weaknessModifier = globalScene.applyModifier(
      WeaknessTypeModifier,
      this.isPlayer(), // 맞은 포켓몬 기준
      this, // 맞은 포켓몬
      moveType,
      movePower,
      result,
      source!,
    ) as WeaknessTypeModifier | null;

    if (weaknessModifier) {
      globalScene.updateModifiers(this.isPlayer());
      this.updateInfo();
    }

    const battle = globalScene.currentBattle as any;

    const isPracticeDummy =
      battle?.isPracticeBattle && ((this as any).isPracticeDummy || this === battle.practiceDummy);

    const allowDummyFaint = globalScene.gameData.practiceDummyConfig?.rewardFlags?.allowDummyFaint ?? false;

    console.log("[PRACTICE_DUMMY_FAINT_FLAG]", {
      isPracticeDummy,
      allowDummyFaint,
      rewardFlags: globalScene.gameData.practiceDummyConfig?.rewardFlags,
    });

    if (isPracticeDummy && !allowDummyFaint) {
      const shownDamage = Math.max(0, damage);

      damagePhase?.updateAmount(shownDamage);
      damage = shownDamage;
    } else {
      if (isPracticeDummy && allowDummyFaint) {
        ignoreFaintPhase = false;
      }

      damage = this.damage(damage, ignoreSegments, isIndirectDamage, ignoreFaintPhase);

      if (isPracticeDummy && allowDummyFaint && this.hp <= 0) {
        const practiceResult = (globalScene as any).practiceTurnResult;

        practiceResult?.enemyDamageFactors?.push("대타 기절 허용");

        console.log("[PRACTICE_DUMMY_FAINT_QUEUE]");

        (globalScene as any).practiceDummyNeedsRefresh = true;

        return damage;
      }

      const allowAllyFaint = globalScene.gameData.practiceDummyConfig?.rewardFlags?.allowAllyFaint ?? false;

      if (battle?.isPracticeBattle && this.isPlayer() && this.hp <= 0) {
        if (allowAllyFaint) {
          ignoreFaintPhase = false;
        } else {
          this.hp = 1;
          this.doSetStatus?.(StatusEffect.NONE);
          this.updateInfo?.();
          ignoreFaintPhase = true;
        }
      }

      damagePhase?.updateAmount(damage);
    }

    const appliedDamage = damage;
    const displayDamage = Math.max(appliedDamage, rawDamage);

    const practiceResult = (globalScene as any).practiceTurnResult;

    if (
      practiceResult
      && (globalScene.currentBattle as any)?.isPracticeBattle
      && appliedDamage > 0
      && source
      && source !== this
    ) {
      console.log("[PRACTICE_RESULT_ADD_DAMAGE]", {
        appliedDamage,
        source: source?.getName?.(),
        target: this.getName?.(),
        sourceIsPlayer: source?.isPlayer?.(),
        isPracticeBattle: (globalScene.currentBattle as any)?.isPracticeBattle,
      });
      if (
        (globalScene.currentBattle as any)?.isPracticeBattle
        && source?.isPlayer?.()
        && !(source as any).turnData.practiceStackGrown
      ) {
        (source as any).turnData.practiceStackGrown = true;
        globalScene.applyPracticeStackGrowth(source);
      }
      const damageFactors: string[] = [];

      const detail = (source as any)._lastPracticeDamageDetail;

      if (detail) {
        damageFactors.push(`상성 x${detail.typeMultiplier}`);

        if (detail.stabMultiplier !== 1) {
          damageFactors.push(`자속 x${detail.stabMultiplier}`);
        }

        if (detail.criticalMultiplier !== 1) {
          damageFactors.push(`급소 x${detail.criticalMultiplier}`);
        }

        if (detail.arenaAttackTypeMultiplier !== 1) {
          damageFactors.push(`날씨/필드 x${detail.arenaAttackTypeMultiplier}`);
        }

        if (detail.burnMultiplier !== 1) {
          damageFactors.push(`화상 x${detail.burnMultiplier}`);
        }

        if (detail.screenMultiplier !== 1) {
          damageFactors.push(`벽 x${detail.screenMultiplier}`);
        }

        if (detail.hitsTagMultiplier !== 1) {
          damageFactors.push(`특수보정 x${detail.hitsTagMultiplier}`);
        }

        if (detail.resistBerryMultiplier !== 1) {
          damageFactors.push(`반감열매 x${detail.resistBerryMultiplier}`);
        }

        damageFactors.push(`최종 ${detail.finalDamage}`);
      }

      if (isCritical) {
        damageFactors.push("급소");
      }

      if (result === HitResult.SUPER_EFFECTIVE) {
        damageFactors.push("효과 굉장");
      } else if (result === HitResult.EXTREMELY_EFFECTIVE) {
        damageFactors.push("효과 매우 굉장");
      } else if (result === HitResult.NOT_VERY_EFFECTIVE) {
        damageFactors.push("효과 별로");
      } else if (result === HitResult.NO_EFFECT) {
        damageFactors.push("효과 없음");
      }

      if (source.isPlayer?.()) {
        practiceResult.damageDealt += appliedDamage;
        practiceResult.playerHitCount++;

        if (isCritical) {
          practiceResult.playerCriticalCount++;
        }

        practiceResult.playerDamageFactors ??= [];
        practiceResult.playerDamageFactors.push(...damageFactors);
      } else {
        practiceResult.damageTaken += appliedDamage;
        practiceResult.enemyHitCount++;

        if (isCritical) {
          practiceResult.enemyCriticalCount++;
        }

        practiceResult.enemyDamageFactors ??= [];
        practiceResult.enemyDamageFactors.push(...damageFactors);
      }

      practiceResult.effectivenessText = HitResult[result as any] ?? String(result);
    }

    console.log("[RP][AWARD]", roguePointGain, appliedDamage); // ← 여기

    if (!isIndirectDamage && appliedDamage > 0 && source && source !== this && roguePointGain > 0) {
      globalScene.gameData.addRoguePoints(roguePointGain, "BATTLE");
      globalScene.updateroguePointText();
    }

    // ✅ 로그포인트 지급
    this.grantBattleRoguePoints(source, result, isCritical, appliedDamage, isIndirectDamage);

    // ----------------------------
    // 9) Bide 누적 (선택)
    // ----------------------------
    if (accumulateBide) {
      const bd = this.battleData as any;
      if (
        bd?.bideActive
        && (bd.bideTurnsLeft ?? 0) > 0
        && source
        && resolvedMoveId != null
        && !isIndirectDamage
        && appliedDamage > 0
      ) {
        const srcIdx = source.getBattlerIndex();
        const myIdx = this.getBattlerIndex();

        if (srcIdx !== myIdx && !areAllies(myIdx, srcIdx)) {
          const category = allMoves[resolvedMoveId]?.category;
          if (category !== MoveCategory.STATUS) {
            bd.bideDamage = (bd.bideDamage ?? 0) + appliedDamage;
            bd.bideLastAttackerIndex = srcIdx;
          }
        }
      }
    }

    // ----------------------------
    // 10) attacksReceived 기록 (카운터/미러코트/메탈버스트용)
    // ----------------------------
    if (recordAttacksReceived) {
      if (source && resolvedMoveId != null && !isIndirectDamage && appliedDamage > 0) {
        this.turnData.attacksReceived.push({
          move: resolvedMoveId,
          result: result as unknown as DamageResult,
          damage: appliedDamage,
          critical: isCritical,
          sourceId: source.id,
          sourceBattlerIndex: source.getBattlerIndex(),
        });

        console.log("[AR_PUSHED]", "raw=", rawDamage, "applied=", appliedDamage, "move=", moveLabel);
      } else {
        // 디버그용: 왜 기록이 안 됐는지 추적하고 싶으면 주석 해제
        console.log("[AR_SKIPPED]", { hasSource: !!source, resolvedMoveId, isIndirectDamage, appliedDamage });
      }
    }

    // ----------------------------
    // 11) PostDamageAbAttr (기본: 멀티히트에서는 1회만)
    // ----------------------------
    const shouldRunPostDamage = !source || !postDamageOncePerMove || (source.turnData?.hitCount ?? 0) <= 1;

    if (shouldRunPostDamage) {
      applyAbAttrs("PostDamageAbAttr", { pokemon: this, damage: appliedDamage, source });
    }

    return appliedDamage;
  }

  heal(amount: number): number {
    const healBlock = this.getTag(BattlerTagType.HEAL_BLOCK);
    // 자연 회복봉인은 회복 기술뿐 아니라 heal()을 통과하는 흡수/도구/특성 회복도 차단.
    // 기존 기술 회복봉인의 별도 처리 및 HP 재계산/부활 로직은 변경하지 않습니다.
    if (amount > 0 && healBlock && !healBlock.sourceMove && healBlock.sourceId == null) {
      return 0;
    }
    const healAmount = Math.min(amount, this.getMaxHp() - this.hp);
    this.hp += healAmount;
    return healAmount;
  }

  isBossImmune(): boolean {
    return this.isBoss();
  }

  isMax(): boolean {
    const maxForms = [
      SpeciesFormKey.GIGANTAMAX,
      SpeciesFormKey.GIGANTAMAX_RAPID,
      SpeciesFormKey.GIGANTAMAX_SINGLE,
      SpeciesFormKey.ETERNAMAX,
    ];

    const formKey = this.getFormKey();
    const fusionFormKey = this.getFusionFormKey();

    return (
      this.isDynamaxed
      || maxForms.some(form => form === formKey)
      || (!!fusionFormKey && maxForms.some(form => form === fusionFormKey))
    );
  }

  isMega(): boolean {
    const megaForms = [
      SpeciesFormKey.MEGA,
      SpeciesFormKey.MEGA_X,
      SpeciesFormKey.MEGA_Y,
      SpeciesFormKey.MEGA_Z,
      SpeciesFormKey.MEGA_ORIGINAL,
      SpeciesFormKey.MEGA_CURLY,
      SpeciesFormKey.MEGA_DROOPY,
      SpeciesFormKey.MEGA_STRETCHY,
      SpeciesFormKey.PRIMAL,
    ] as string[];
    return (
      megaForms.includes(this.getFormKey())
      || (!!this.getFusionFormKey() && megaForms.includes(this.getFusionFormKey()!))
    );
  }

  canAddTag(tagType: BattlerTagType): boolean {
    if (this.getTag(tagType)) {
      return false;
    }

    const stubTag = new BattlerTag(tagType, 0, 0);
    const cancelled = new BooleanHolder(false);

    // 1️⃣ 특성 기반 면역
    applyAbAttrs("BattlerTagImmunityAbAttr", { pokemon: this, tag: stubTag, cancelled, simulated: true });

    // 2️⃣ 아이템 기반 면역 (아로마향로)
    const aromaIncense = this.getActiveHeldItems?.().find(
      item => item instanceof AromaIncenseItemModifier && item.pokemonId === this.id,
    ) as AromaIncenseItemModifier | undefined;

    if (aromaIncense) {
      const blocked = aromaIncense.apply(this, cancelled, stubTag);

      // 이미 막혔으면 더 진행 안함
      if (blocked || cancelled.value) {
        return false;
      }
    }

    // 3️⃣ 아군 필드 면역
    const userField = this.getAlliedField();
    userField.forEach(pokemon =>
      applyAbAttrs("UserFieldBattlerTagImmunityAbAttr", {
        pokemon,
        tag: stubTag,
        cancelled,
        simulated: true,
        target: this,
      }),
    );

    return !cancelled.value;
  }

  addTag(tagType: BattlerTagType, turnCount = 0, sourceMove?: MoveId, sourceId?: number): boolean {
    const existingTag = this.getTag(tagType);
    if (existingTag) {
      existingTag.onOverlap(this);
      return false;
    }

    console.log("[addTag] tagType=", tagType, BattlerTagType[tagType]);

    const newTag = getBattlerTag(tagType, turnCount, sourceMove!, sourceId!);
    console.log("[addTag] newTag=", newTag?.constructor?.name, "tagType=", newTag?.tagType);
    if (!newTag) {
      console.error("[addTag] Unknown battler tag:", tagType, BattlerTagType[tagType]);
      return false;
    }

    const cancelled = new BooleanHolder(false);

    applyAbAttrs("BattlerTagImmunityAbAttr", { pokemon: this, tag: newTag, cancelled });
    console.log("[addTag] after AbImmunity cancelled=", cancelled.value);

    globalScene.applyModifiers(AromaIncenseItemModifier, this.isPlayer(), this, cancelled, newTag);
    console.log("[addTag] after ItemImmunity cancelled=", cancelled.value);

    if (cancelled.value) {
      return false;
    }

    for (const pokemon of this.getAlliedField()) {
      applyAbAttrs("UserFieldBattlerTagImmunityAbAttr", { pokemon, tag: newTag, cancelled, target: this });
      console.log("[addTag] after AllyFieldImmunity by=", pokemon.name, "cancelled=", cancelled.value);
      if (cancelled.value) {
        return false;
      }
    }

    const canAdd = newTag.canAdd ? newTag.canAdd(this) : true;

    if (canAdd) {
      this.summonData.tags.push(newTag);
      newTag.onAdd(this);
      return true;
    }
    return false;
  }

  // TODO: Utilize a type map for these so we can avoid overloads
  public getTag(tagType: BattlerTagType.GRUDGE): GrudgeTag | undefined;
  public getTag(tagType: BattlerTagType.SUBSTITUTE): SubstituteTag | undefined;
  public getTag(tagType: BattlerTagType): BattlerTag | undefined;
  public getTag<T extends BattlerTag>(tagType: Constructor<T>): T | undefined;
  public getTag(tagType: BattlerTagType | Constructor<BattlerTag>): BattlerTag | undefined {
    return typeof tagType === "function"
      ? this.summonData.tags.find(t => t instanceof tagType)
      : this.summonData.tags.find(t => t.tagType === tagType);
  }

  /**
   * Find the first `BattlerTag` matching the specified predicate
   * @remarks
   * Equivalent to `this.summonData.tags.find(tagFilter)`.
   * @param tagFilter - The predicate to match against
   * @returns The first matching tag, or `undefined` if none match
   */
  public findTag(tagFilter: (tag: BattlerTag) => boolean) {
    return this.summonData.tags.find(tagFilter);
  }

  /**
   * Return the list of `BattlerTag`s that satisfy the given predicate
   * @remarks
   * Equivalent to `this.summonData.tags.filter(tagFilter)`.
   * @param tagFilter - The predicate to match against
   * @returns The filtered list of tags
   */
  public findTags(tagFilter: (tag: BattlerTag) => boolean): BattlerTag[] {
    return this.summonData.tags.filter(tagFilter);
  }

  /**
   * Lapse the first {@linkcode BattlerTag} matching `tagType`
   *
   * @remarks
   * Also responsible for removing the tag when the lapse method returns `false`.
   *
   *
   * ⚠️ Lapse types other than `CUSTOM` are generally lapsed automatically. However, some tags
   * support manually lapsing
   *
   * @param tagType - The {@linkcode BattlerTagType} to search for
   * @param lapseType - The lapse type to use for the lapse method; defaults to {@linkcode BattlerTagLapseType.CUSTOM}
   * @returns Whether a tag matching the given type was found
   * @see {@linkcode BattlerTag.lapse}
   */
  public lapseTag(tagType: BattlerTagType, lapseType = BattlerTagLapseType.CUSTOM): boolean {
    const tags = this.summonData.tags;
    const tag = tags.find(t => t.tagType === tagType);
    if (!tag) {
      return false;
    }

    if (!tag.lapse(this, lapseType)) {
      tag.onRemove(this);
      tags.splice(tags.indexOf(tag), 1);
    }
    return true;
  }

  /**
   * Tick down all {@linkcode BattlerTags} that lapse on the provided
   * `lapseType`, removing any whose durations fall below 0.
   * @param lapseType - The type of lapse to process
   */
  public lapseTags(lapseType: Exclude<BattlerTagLapseType, BattlerTagLapseType.CUSTOM>): void {
    const tags = this.summonData.tags;
    tags
      .filter(
        t =>
          lapseType === BattlerTagLapseType.FAINT
          || (t.lapseTypes.some(lType => lType === lapseType) && !t.lapse(this, lapseType)),
      )
      .forEach(t => {
        t.onRemove(this);
        tags.splice(tags.indexOf(t), 1);
      });
  }

  /**
   * Remove the first tag matching `tagType` and invoke its
   * {@linkcode BattlerTag#onRemove | onRemove} method.
   * @remarks
   * Only removes the first matching tag, if multiple are present; to remove all
   * matching tags, use {@linkcode findAndRemoveTags} instead.
   * @param tagType - The tag type to search for and remove
   */
  public removeTag(tagType: BattlerTagType): void {
    const tags = this.summonData.tags;
    const tag = tags.find(t => t.tagType === tagType);
    if (tag) {
      tag.onRemove(this);
      tags.splice(tags.indexOf(tag), 1);
    }
  }

  /**
   * Find and remove all {@linkcode BattlerTag}s matching the given function and
   * invoke their {@linkcode BattlerTag#onRemove | onRemove} methods.
   * @remarks
   * Removes all matching tags; to remove only the first matching tag, use
   * {@linkcode removeTag} instead.
   * @param tagFilter - A function dictating which tags to remove
   */
  public findAndRemoveTags(tagFilter: (tag: BattlerTag) => boolean): void {
    const tags = this.summonData.tags;
    const tagsToRemove = tags.filter(t => tagFilter(t));
    for (const tag of tagsToRemove) {
      tag.turnCount = 0;
      tag.onRemove(this);
      tags.splice(tags.indexOf(tag), 1);
    }
  }

  /**
   * Remove all tags that were applied by a Pokémon with the given `sourceId`,
   * invoking their {@linkcode BattlerTag#onRemove | onRemove} methods.
   * @param sourceId - Tags with this {@linkcode Pokemon#id | id} as their {@linkcode BattlerTag#sourceId | sourceId} will be removed
   * @see {@linkcode findAndRemoveTags}
   */
  public removeTagsBySourceId(sourceId: number): void {
    this.findAndRemoveTags(t => t.isSourceLinked() && t.sourceId === sourceId);
  }

  /**
   * Change the `sourceId` of all tags on this Pokémon with the given `sourceId` to `newSourceId`.
   * @param sourceId - The {@linkcode Pokemon#id | id} of the pokemon whose tags are to be transferred
   * @param newSourceId - The {@linkcode Pokemon#id | id} of the pokemon to which the tags are being transferred
   */
  public transferTagsBySourceId(sourceId: number, newSourceId: number): void {
    this.summonData.tags.forEach(t => {
      if (t.sourceId === sourceId) {
        t.sourceId = newSourceId;
      }
    });
  }

  /**
   * Transfer stat changes and Tags from another Pokémon
   *
   * @remarks
   * Used to implement Baton Pass and switching via the Baton item.
   *
   * @param source - The pokemon whose stats/Tags are to be passed on from, ie: the Pokemon using Baton Pass
   */
  public transferSummon(source: Pokemon): void {
    for (const s of BATTLE_STATS) {
      const sourceStage = source.getStatStage(s);
      if (this.isPlayer() && sourceStage === 6) {
        globalScene.validateAchv(achvs.TRANSFER_MAX_STAT_STAGE);
      }
      this.setStatStage(s, sourceStage);
    }

    for (const tag of source.summonData.tags) {
      if (
        !tag.isBatonPassable
        || (tag.tagType === BattlerTagType.TELEKINESIS
          && this.species.speciesId === SpeciesId.GENGAR
          && this.getFormKey() === "mega")
      ) {
        continue;
      }

      if (tag instanceof PowerTrickTag) {
        tag.swapStat(this);
      }

      this.summonData.tags.push(tag);
    }

    this.updateInfo();
  }

  /**
   * Gets whether the given move is currently disabled for this Pokemon.
   *
   * @param moveId - The {@linkcode MoveId} ID of the move to check
   * @returns `true` if the move is disabled for this Pokemon, otherwise `false`
   *
   * @see {@linkcode MoveRestrictionBattlerTag}
   */
  public isMoveRestricted(moveId: MoveId, pokemon?: Pokemon): boolean {
    return (
      !!allMoves[moveId]?.isBlockedByBattleAddict(pokemon ?? this) || this.getRestrictingTag(moveId, pokemon) !== null
    );
  }

  /**
   * Get whether the given move is currently disabled for this Pokémon by a move restriction tag.
   *
   * @remarks
   * ⚠️ Only checks for restrictions due to a battler tag, not due to the move's own attributes.
   * @param moveId - The ID of the move to check
   * @returns `true` if the move is disabled for this Pokemon, otherwise `false`
   * @see {@linkcode MoveRestrictionBattlerTag}
   */
  // TODO: Move this behavior into a matcher and expunge it from the codebase - we only use it for tests
  public hasRestrictingTag(moveId: MoveId): boolean {
    return this.getRestrictingTag(moveId, this) !== null;
  }

  /**
   * Determine whether the given move is selectable by this Pokemon and the message to display if it is not.
   *
   * @remarks
   * Checks both the move's own restrictions and any restrictions imposed by battler tags like disable or throat chop.
   *
   * @param moveId - The move ID to check
   * @returns A tuple of the form [response, msg], where msg contains the text to display if `response` is false.
   *
   * @see {@linkcode isMoveRestricted}
   */
  public isMoveSelectable(moveId: MoveId): [boolean, string] {
    const restrictedTag = this.getRestrictingTag(moveId, this);
    if (restrictedTag) {
      return [false, restrictedTag.selectionDeniedText(this, moveId)];
    }
    return allMoves[moveId].checkRestrictions(this);
  }

  /**
   * Gets whether the given move is currently disabled for the user based on the player's target selection
   *
   * @param moveId - The {@linkcode MoveId} ID of the move to check
   * @param user - The move user
   * @param target - The target of the move
   *
   * @returns {boolean} `true` if the move is disabled for this Pokemon due to the player's target selection
   *
   * @see {@linkcode MoveRestrictionBattlerTag}
   */
  isMoveTargetRestricted(moveId: MoveId, user: Pokemon, target: Pokemon): boolean {
    for (const tag of this.findTags(t => t instanceof MoveRestrictionBattlerTag)) {
      if ((tag as MoveRestrictionBattlerTag).isMoveTargetRestricted(moveId, user, target)) {
        return (tag as MoveRestrictionBattlerTag) !== null;
      }
    }
    return false;
  }

  /**
   * Gets the {@link MoveRestrictionBattlerTag} that is restricting a move, if it exists.
   *
   * @param moveId - {@linkcode MoveId} ID of the move to check
   * @param user - {@linkcode Pokemon} the move user, optional and used when the target is a factor in the move's restricted status
   * @param target - {@linkcode Pokemon} the target of the move, optional and used when the target is a factor in the move's restricted status
   * @returns The first tag on this Pokemon that restricts the move, or `null` if the move is not restricted.
   */
  getRestrictingTag(moveId: MoveId, user?: Pokemon, target?: Pokemon): MoveRestrictionBattlerTag | null {
    console.log(
      "[RESTRICT_TAGS]",
      this.findTags(t => t instanceof MoveRestrictionBattlerTag).map(t => t.constructor.name),
    );

    for (const tag of this.findTags(t => t instanceof MoveRestrictionBattlerTag)) {
      console.log("[CHECK_TAG]", tag.constructor.name, moveId);

      if ((tag as MoveRestrictionBattlerTag).isMoveRestricted(moveId, user)) {
        return tag as MoveRestrictionBattlerTag;
      }

      if (user && target && (tag as MoveRestrictionBattlerTag).isMoveTargetRestricted(moveId, user, target)) {
        return tag as MoveRestrictionBattlerTag;
      }
    }

    return null;
  }

  /**
   * Return this Pokemon's move history.
   * Entries are sorted in order of OLDEST to NEWEST
   * @returns An array of {@linkcode TurnMove}, as described above.
   * @see {@linkcode getLastXMoves}
   */
  public getMoveHistory(): TurnMove[] {
    return this.summonData.moveHistory;
  }

  public pushMoveHistory(turnMove: TurnMove): void {
    if (!this.isOnField()) {
      return;
    }
    turnMove.turn = globalScene.currentBattle?.turn;
    this.getMoveHistory().push(turnMove);
  }

  /**
   * Return a list of the most recent move entries in this {@linkcode Pokemon}'s move history.
   * The retrieved move entries are sorted in order from **NEWEST** to **OLDEST**.
   * @param moveCount - The maximum number of move entries to retrieve.
   * If negative, retrieves the Pokemon's entire move history (equivalent to reversing the output of {@linkcode getMoveHistory()}).
   * Default is `1`.
   * @returns An array of {@linkcode TurnMove}, as specified above.
   */
  // TODO: Update documentation in dancer PR to mention "getLastNonVirtualMove"
  getLastXMoves(moveCount = 1): TurnMove[] {
    const moveHistory = this.getMoveHistory();
    if (moveCount > 0) {
      return moveHistory.slice(Math.max(moveHistory.length - moveCount, 0)).reverse();
    }
    return moveHistory.slice().reverse();
  }

  /**
   * Return the most recently executed {@linkcode TurnMove} this {@linkcode Pokemon} has used that is:
   * - Not {@linkcode MoveId.NONE}
   * - Non-virtual ({@linkcode MoveUseMode | useMode} < {@linkcode MoveUseMode.INDIRECT})
   * @param ignoreStruggle - Whether to additionally ignore {@linkcode MoveId.STRUGGLE}; default `false`
   * @param ignoreFollowUp - Whether to ignore moves with a use type of {@linkcode MoveUseMode.FOLLOW_UP}
   * (e.g. ones called by Copycat/Mirror Move); default `true`.
   * @returns The last move this Pokemon has used satisfying the aforementioned conditions,
   * or `undefined` if no applicable moves have been used since switching in.
   */
  getLastNonVirtualMove(ignoreStruggle = false, ignoreFollowUp = true): TurnMove | undefined {
    return this.getLastXMoves(-1).find(
      m =>
        m.move !== MoveId.NONE
        && (!ignoreStruggle || m.move !== MoveId.STRUGGLE)
        && (!isVirtual(m.useMode) || (!ignoreFollowUp && m.useMode === MoveUseMode.FOLLOW_UP)),
    );
  }

  /**
   * Return this Pokemon's move queue, consisting of all the moves it is slated to perform.
   * @returns An array of {@linkcode TurnMove}, as described above
   */
  getMoveQueue(): TurnMove[] {
    return this.summonData.moveQueue;
  }

  /**
   * Add a new entry to the end of this Pokemon's move queue.
   * @param queuedMove - A {@linkcode TurnMove} to push to this Pokemon's queue.
   */
  pushMoveQueue(queuedMove: TurnMove): void {
    this.summonData.moveQueue.push(queuedMove);
  }

  // pokemon.ts (Pokemon class 내부)

  public purgeMoveQueueByMoveIds(moveIds: MoveId[]): number {
    const q = this.summonData.moveQueue;
    let removed = 0;

    for (let i = q.length - 1; i >= 0; i--) {
      const m = q[i]?.move;
      if (moveIds.includes(m)) {
        q.splice(i, 1);
        removed++;
      }
    }

    return removed;
  }

  public purgeBideArtifacts(): void {
    // 과거 구현 찌꺼기 정리: NONE / BIDE 큐가 남아있으면 전부 제거
    this.summonData.moveQueue = (this.summonData.moveQueue ?? []).filter(
      q => q.move !== MoveId.NONE && q.move !== MoveId.BIDE,
    );
  }

  public purgeBideQueue(): number {
    // ✅ 네 구현이 NONE, NONE, BIDE 를 예약하므로 NONE도 같이 정리하는 게 안전
    return this.purgeMoveQueueByMoveIds([MoveId.BIDE, MoveId.NONE]);
  }

  changeForm(formChange: SpeciesFormChange): Promise<void> {
    const gimmick = trainerGimmickForForm(formChange.formKey);
    if (gimmick && !tryUseTrainerGimmick(this, gimmick)) return Promise.resolve();
    return new Promise(resolve => {
      this.formIndex = Math.max(
        this.species.forms.findIndex(f => f.formKey === formChange.formKey),
        0,
      );
      this.generateName();
      const abilityCount = this.getSpeciesForm().getAbilityCount();
      if (this.abilityIndex >= abilityCount) {
        // Shouldn't happen
        this.abilityIndex = abilityCount - 1;
      }
      globalScene.gameData.setPokemonSeen(this, false);
      this.setScale(this.getSpriteScale());
      this.loadAssets().then(() => {
        this.calculateStats();
        finishPowerHeal(this);
        globalScene.updateModifiers(this.isPlayer(), true);
        Promise.all([this.updateInfo(), globalScene.updateFieldScale()]).then(() => resolve());
      });
    });
  }

  cry(soundConfig?: Phaser.Types.Sound.SoundConfig, sceneOverride?: BattleScene): AnySound {
    const scene = sceneOverride ?? globalScene;
    const cry = this.getSpeciesForm(undefined, true).cry(soundConfig);
    // Some species/assets cannot create a cry sound. Keep the non-null return
    // contract without attempting to fade a missing sound instance.
    if (!cry) {
      return scene.sound.add(this.species.getCryKey(this.formIndex));
    }

    let duration = cry.totalDuration * 1000;
    if (this.fusionSpecies && this.getSpeciesForm(undefined, true) !== this.getFusionSpeciesForm(undefined, true)) {
      const firstFusionCry = this.getFusionSpeciesForm(undefined, true).cry(soundConfig, true);
      if (firstFusionCry) {
        // Preserve the length BEFORE destroying this temporary sound.
        const fusionDuration = firstFusionCry.totalDuration;
        duration = Math.min(duration, fusionDuration * 1000);
        firstFusionCry.destroy();
        scene.time.delayedCall(fixedInt(Math.ceil(duration * 0.4)), () => {
          try {
            SoundFade.fadeOut(scene, cry as Phaser.Sound.BaseSound, fixedInt(Math.ceil(duration * 0.2)));
            const fusionCry = this.getFusionSpeciesForm(undefined, true).cry({
              seek: Math.max(fusionDuration * 0.4, 0),
              ...soundConfig,
            });
            if (fusionCry) {
              SoundFade.fadeIn(
                scene,
                fusionCry as Phaser.Sound.BaseSound,
                fixedInt(Math.ceil(duration * 0.2)),
                scene.masterVolume * scene.fieldVolume,
                0,
              );
            }
          } catch (err) {
            console.error(err);
          }
        });
      }
    }

    return cry;
  }

  // biome-ignore lint: there are a ton of issues..
  faintCry(callback: Function): void {
    if (this.fusionSpecies && this.getSpeciesForm() !== this.getFusionSpeciesForm()) {
      this.fusionFaintCry(callback);
      return;
    }

    const key = this.species.getCryKey(this.formIndex);
    const crySoundConfig = { rate: 0.85, detune: 0 };
    if (this.isPlayer()) {
      // If fainting is permanent, emphasize impact
      const preventRevive = new BooleanHolder(false);
      applyChallenges(ChallengeType.PREVENT_REVIVE, preventRevive);
      if (preventRevive.value) {
        crySoundConfig.detune = -100;
        crySoundConfig.rate = 0.7;
      }
    }
    const cry = globalScene.playSound(key, crySoundConfig) as AnySound;
    if (!cry || globalScene.fieldVolume === 0) {
      callback();
      return;
    }
    const sprite = this.getSprite();
    const tintSprite = this.getTintSprite();
    const delay = Math.max(globalScene.sound.get(key).totalDuration * 50, 25);

    let frameProgress = 0;
    let frameThreshold: number;

    sprite.anims.pause();
    tintSprite?.anims.pause();

    let faintCryTimer: Phaser.Time.TimerEvent | null = globalScene.time.addEvent({
      delay: fixedInt(delay),
      repeat: -1,
      callback: () => {
        frameThreshold = sprite.anims.msPerFrame / crySoundConfig.rate;
        frameProgress += delay;
        while (frameProgress > frameThreshold) {
          if (sprite.anims.duration) {
            sprite.anims.nextFrame();
            tintSprite?.anims.nextFrame();
          }
          frameProgress -= frameThreshold;
        }
        if (cry && !cry.pendingRemove) {
          cry.setRate(crySoundConfig.rate * 0.99);
        } else {
          faintCryTimer?.destroy();
          faintCryTimer = null;
          if (callback) {
            callback();
          }
        }
      },
    });

    // Failsafe
    globalScene.time.delayedCall(fixedInt(3000), () => {
      if (!faintCryTimer || !globalScene) {
        return;
      }
      if (cry?.isPlaying) {
        cry.stop();
      }
      faintCryTimer.destroy();
      if (callback) {
        callback();
      }
    });
  }

  // biome-ignore lint/complexity/noBannedTypes: Consider refactoring to change type of Function
  private fusionFaintCry(callback: Function): void {
    const key = this.species.getCryKey(this.formIndex);
    let i = 0;
    let rate = 0.85;
    const cry = globalScene.playSound(key, { rate }) as AnySound;
    const sprite = this.getSprite();
    const tintSprite = this.getTintSprite();
    let duration = cry.totalDuration * 1000;

    const fusionCryKey = this.fusionSpecies!.getCryKey(this.fusionFormIndex);
    let fusionCry = globalScene.playSound(fusionCryKey, {
      rate,
    }) as AnySound;
    if (!cry || !fusionCry || globalScene.fieldVolume === 0) {
      callback();
      return;
    }
    fusionCry.stop();
    duration = Math.min(duration, fusionCry.totalDuration * 1000);
    fusionCry.destroy();
    const delay = Math.max(duration * 0.05, 25);

    let transitionIndex = 0;
    let durationProgress = 0;

    const transitionThreshold = Math.ceil(duration * 0.4);
    while (durationProgress < transitionThreshold) {
      ++i;
      durationProgress += delay * rate;
      rate *= 0.99;
    }

    transitionIndex = i;

    i = 0;
    rate = 0.85;

    let frameProgress = 0;
    let frameThreshold: number;

    sprite.anims.pause();
    tintSprite?.anims.pause();

    let faintCryTimer: Phaser.Time.TimerEvent | null = globalScene.time.addEvent({
      delay: fixedInt(delay),
      repeat: -1,
      callback: () => {
        ++i;
        frameThreshold = sprite.anims.msPerFrame / rate;
        frameProgress += delay;
        while (frameProgress > frameThreshold) {
          if (sprite.anims.duration) {
            sprite.anims.nextFrame();
            tintSprite?.anims.nextFrame();
          }
          frameProgress -= frameThreshold;
        }
        if (i === transitionIndex && fusionCryKey) {
          SoundFade.fadeOut(globalScene, cry, fixedInt(Math.ceil((duration / rate) * 0.2)));
          fusionCry = globalScene.playSound(fusionCryKey, {
            seek: Math.max(fusionCry.totalDuration * 0.4, 0),
            rate,
          });
          SoundFade.fadeIn(
            globalScene,
            fusionCry,
            fixedInt(Math.ceil((duration / rate) * 0.2)),
            globalScene.masterVolume * globalScene.fieldVolume,
            0,
          );
        }
        rate *= 0.99;
        if (cry && !cry.pendingRemove) {
          cry.setRate(rate);
        }
        if (fusionCry && !fusionCry.pendingRemove) {
          fusionCry.setRate(rate);
        }
        if ((!cry || cry.pendingRemove) && (!fusionCry || fusionCry.pendingRemove)) {
          faintCryTimer?.destroy();
          faintCryTimer = null;
          if (callback) {
            callback();
          }
        }
      },
    });

    // Failsafe
    globalScene.time.delayedCall(fixedInt(3000), () => {
      if (!faintCryTimer || !globalScene) {
        return;
      }
      if (cry?.isPlaying) {
        cry.stop();
      }
      if (fusionCry?.isPlaying) {
        fusionCry.stop();
      }
      faintCryTimer.destroy();
      if (callback) {
        callback();
      }
    });
  }

  isOppositeGender(pokemon: Pokemon): boolean {
    return (
      this.gender !== Gender.GENDERLESS
      && pokemon.gender === (this.gender === Gender.MALE ? Gender.FEMALE : Gender.MALE)
    );
  }

  /**
   * Display an immunity message for a failed status application.
   * @param quiet - Whether to suppress message and return early
   * @param reason - The reason for the status application failure -
   * can be "overlap" (already has same status), "other" (generic fail message)
   * or a {@linkcode TerrainType} for terrain-based blockages.
   * Default `"other"`
   */
  queueStatusImmuneMessage(
    quiet: boolean,
    reason: "overlap" | "other" | Exclude<TerrainType, TerrainType.NONE> = "other",
  ): void {
    if (quiet) {
      return;
    }

    let message: string;
    if (reason === "overlap") {
      // "XYZ is already XXX!"
      message = getStatusEffectOverlapText(this.status?.effect ?? StatusEffect.NONE, getPokemonNameWithAffix(this));
    } else if (typeof reason === "number") {
      // "XYZ was protected by the XXX terrain!" /
      // "XYZ surrounds itself with a protective mist!"
      message = getTerrainBlockMessage(this, reason);
    } else {
      // "It doesn't affect XXX!"
      message = i18next.t("abilityTriggers:moveImmunity", {
        pokemonNameWithAffix: getPokemonNameWithAffix(this),
      });
    }

    globalScene.phaseManager.queueMessage(message);
  }

  /**
   * Check if a status effect can be applied to this {@linkcode Pokemon}.
   *
   * @param effect - The {@linkcode StatusEffect} whose applicability is being checked
   * @param quiet - Whether to suppress in-battle messages for status checks; default `false`
   * @param overrideStatus - Whether to allow overriding the Pokemon's current status with a different one; default `false`
   * @param sourcePokemon - The {@linkcode Pokemon} applying the status effect to the target,
   * or `null` if the status is applied from a non-Pokemon source (hazards, etc.); default `null`
   * @param ignoreField - Whether to ignore field effects (weather, terrain, etc.) preventing status application;
   * default `false`
   * @returns Whether {@linkcode effect} can be applied to this Pokemon.
   */
  // TODO: Review and verify the message order precedence in mainline if multiple status-blocking effects are present at once
  // TODO: Make argument order consistent with `trySetStatus`
  public canSetStatus(
    effect: StatusEffect,
    quiet = false,
    overrideStatus = false,
    sourcePokemon: Pokemon | null = null,
    ignoreField = false,
  ): boolean {
    if (effect !== StatusEffect.FAINT) {
      // Status-overriding moves (i.e. Rest) fail if their respective status already exists;
      // all other moves fail if the target already has _any_ status
      if (overrideStatus ? this.status?.effect === effect : this.status || this.turnData.pendingStatus) {
        console.log("[CANSET][BLOCK] already status/pending", {
          target: this.name,
          want: effect,
          cur: this.status?.effect,
          pending: this.turnData.pendingStatus,
          overrideStatus,
        });
        this.queueStatusImmuneMessage(quiet, overrideStatus ? "overlap" : "other");
        return false;
      }
      if (this.isGrounded() && !ignoreField && globalScene.arena.terrain?.terrainType === TerrainType.MISTY) {
        this.queueStatusImmuneMessage(quiet, TerrainType.MISTY);
        return false;
      }
    }

    const types = this.getTypes(true, true);

    /* Whether the target is immune to the specific status being applied. */
    let isImmune = false;
    /** The reason for a potential blockage; default "other" for type-based. */
    let reason: "other" | Exclude<TerrainType, TerrainType.NONE> = "other";

    switch (effect) {
      case StatusEffect.POISON:
      case StatusEffect.TOXIC:
        // Check for type based immunities and/or Corrosion from the applier.
        isImmune = types.some(defType => {
          // only 1 immunity needed to block
          if (defType !== PokemonType.POISON && defType !== PokemonType.STEEL) {
            return false;
          }

          // No source (such as from Toxic Spikes) = blocked by default
          if (!sourcePokemon) {
            return true;
          }

          const cancelImmunity = new BooleanHolder(false);
          // TODO: Determine if we need to pass `quiet` as the value for simulated in this call
          applyAbAttrs("IgnoreTypeStatusEffectImmunityAbAttr", {
            pokemon: sourcePokemon,
            cancelled: cancelImmunity,
            statusEffect: effect,
            defenderType: defType,
          });
          return !cancelImmunity.value;
        });
        break;
      case StatusEffect.PARALYSIS:
        isImmune = this.isOfType(PokemonType.ELECTRIC);
        break;
      case StatusEffect.SLEEP:
        // 기존 전기 지면 면역 처리
        isImmune = this.isGrounded() && globalScene.arena.getTerrainType() === TerrainType.ELECTRIC;
        reason = TerrainType.ELECTRIC;

        // **추가: Uproar 상태 면역 처리**
        if (!isImmune) {
          const allFieldPokemons = globalScene.arena.getAllFieldPokemons();
          if (allFieldPokemons.some(p => p.getTag(BattlerTagType.UPROAR))) {
            isImmune = true;
            reason = "other"; // 소란피기 수면 면역은 범용 면역 메시지로 처리
          }
        }
        break;
      case StatusEffect.FREEZE:
      case StatusEffect.FROSTBITE:
        if (
          this.isOfType(PokemonType.ICE)
          || (!ignoreField
            && globalScene?.arena?.weather?.weatherType
            && [WeatherType.SUNNY, WeatherType.HARSH_SUN].includes(globalScene.arena.weather.weatherType))
        ) {
          this.queueStatusImmuneMessage(quiet, "other");
          return false;
        }
        break;
      case StatusEffect.BURN:
        isImmune = this.isOfType(PokemonType.FIRE);
        break;
    }

    if (isImmune) {
      this.queueStatusImmuneMessage(quiet, reason);
      return false;
    }

    // Check for cancellations from self/ally abilities
    const cancelled = new BooleanHolder(false);
    applyAbAttrs("StatusEffectImmunityAbAttr", { pokemon: this, effect, cancelled, simulated: quiet });
    if (cancelled.value) {
      return false;
    }

    for (const pokemon of this.getAlliedField()) {
      applyAbAttrs("UserFieldStatusEffectImmunityAbAttr", {
        pokemon,
        effect,
        cancelled,
        simulated: quiet,
        target: this,
        source: sourcePokemon,
      });
      if (cancelled.value) {
        return false;
      }
    }

    // Perform safeguard checks
    if (sourcePokemon && sourcePokemon !== this && this.isSafeguarded(sourcePokemon)) {
      if (!quiet) {
        globalScene.phaseManager.queueMessage(
          i18next.t("moveTriggers:safeguard", { targetName: getPokemonNameWithAffix(this) }),
        );
      }
      return false;
    }

    return true;
  }

  /**
   * Attempt to set this Pokemon's status to the specified condition.
   * Enqueues a new `ObtainStatusEffectPhase` to trigger animations, etc.
   * @param effect - The {@linkcode StatusEffect} to set
   * @param sourcePokemon - The {@linkcode Pokemon} applying the status effect to the target,
   * or `null` if the status is applied from a non-Pokemon source (hazards, etc.); default `null`
   * @param sleepTurnsRemaining - The number of turns to set {@linkcode StatusEffect.SLEEP} for;
   * defaults to a random number between 2 and 4 and is unused for non-Sleep statuses
   * @param sourceText - The text to show for the source of the status effect, if any; default `null`
   * @param overrideStatus - Whether to allow overriding the Pokemon's current status with a different one; default `false`
   * @param quiet - Whether to suppress in-battle messages for status checks; default `true`
   * @param overrideMessage - String containing text to be displayed upon status setting; defaults to normal key for status
   * and is used exclusively for Rest
   * @returns Whether the status effect phase was successfully created.
   * @see {@linkcode doSetStatus} - alternate function that sets status immediately (albeit without condition checks).
   */
  public trySetStatus(
    effect: StatusEffect,
    sourcePokemon: Pokemon | null = null,
    sleepTurnsRemaining?: number,
    sourceText: string | null = null,
    overrideStatus?: boolean,
    quiet = true,
    overrideMessage?: string,
  ): boolean {
    // TODO: This needs to propagate failure status for status moves
    if (!effect) {
      return false;
    }

    if (!this.canSetStatus(effect, quiet, overrideStatus, sourcePokemon)) {
      console.log("[STATUS][BLOCKED]", {
        target: this.name,
        effect,
        hasStatus: !!this.status,
        pending: this.turnData?.pendingStatus,
        types: this.getTypes(true, true),
        terrain: globalScene.arena.getTerrainType?.(),
        safeguarded: sourcePokemon ? this.isSafeguarded(sourcePokemon) : false,
      });
      return false;
    }
    if (this.isFainted() && effect !== StatusEffect.FAINT) {
      return false;
    }

    /**
     * If this Pokemon falls asleep or freezes in the middle of a multi-hit attack,
     * cancel the attack's subsequent hits.
     */
    if (
      (effect === StatusEffect.SLEEP
        && !(this.hasAbility(AbilityId.SOMNAMBULISM) || this.hasAbility(AbilityId.LUCID_DREAM)))
      || effect === StatusEffect.FREEZE
    ) {
      const currentPhase = globalScene.phaseManager.getCurrentPhase();
      if (currentPhase?.is("MoveEffectPhase") && currentPhase.getUserPokemon() === this) {
        this.turnData.hitCount = 1;
        this.turnData.hitsLeft = 1;
      }
    }

    if (overrideStatus) {
      this.resetStatus(false);
    } else {
      this.turnData.pendingStatus = effect;
    }

    // ✅ 악몽의심볼: 수면 턴 5로 강제
    if (effect === StatusEffect.SLEEP && sourcePokemon) {
      // 데미지 계산부에서 쓰던 방식과 동일하게 "실제 장착 모디파이어"를 globalScene에서 조회
      const attackerHeldMods = sourcePokemon.getActiveHeldItems();

      const hasNightmareSymbol = attackerHeldMods.some(m => {
        if (!(m instanceof SpeciesStatBoosterModifier)) {
          return false;
        }
        if (!m.hasMatchingSpecies?.(sourcePokemon)) {
          return false;
        }

        const k =
          m.getKey?.()
          ?? (m as any).key
          ?? (m as any).type?.key
          ?? (m as any).type?.getPregenArgs?.()?.[0]
          ?? (m as any).type?.id;

        // getKey가 이미 marker 제거를 해주지만, 혹시 prefix가 남는 케이스까지 커버
        const key = typeof k === "string" ? (k.includes(".") ? k.split(".").pop()! : k) : k;

        return key === "NIGHTMARE_SYMBOLE";
      });

      if (hasNightmareSymbol) {
        sleepTurnsRemaining = 5;
        if (!quiet) {
          console.log("[NIGHTMARE_SYMBOLE][FORCE_SLEEP_TURNS]", {
            source: sourcePokemon.name,
            target: this.name,
            sleepTurnsRemaining,
          });
        }
      }
    }

    globalScene.phaseManager.unshiftNew(
      "ObtainStatusEffectPhase",
      this.getBattlerIndex(),
      effect,
      sourcePokemon,
      sleepTurnsRemaining,
      sourceText,
      overrideMessage,
    );

    return true;
  }

  /**
   * Set this Pokemon's {@linkcode status | non-volatile status condition} to the specified effect.
   * @param effect - The {@linkcode StatusEffect} to set
   * @remarks
   * Clears this pokemon's `pendingStatus` in its {@linkcode Pokemon.turnData | turnData}.
   *
   * ⚠️ This method does **not** check for feasibility; that is the responsibility of the caller.
   */
  doSetStatus(effect: Exclude<StatusEffect, StatusEffect.SLEEP>): void;
  /**
   * Set this Pokemon's {@linkcode status | non-volatile status condition} to the specified effect.
   * @param effect - {@linkcode StatusEffect.SLEEP}
   * @param sleepTurnsRemaining - The number of turns to inflict sleep for; defaults to a random number between 2 and 4
   * @remarks
   * Clears this pokemon's `pendingStatus` in its {@linkcode Pokemon#turnData}.
   *
   * ⚠️ This method does **not** check for feasibility; that is the responsibility of the caller.
   */
  doSetStatus(effect: StatusEffect.SLEEP, sleepTurnsRemaining?: number): void;
  /**
   * Set this Pokemon's {@linkcode status | non-volatile status condition} to the specified effect.
   * @param effect - The {@linkcode StatusEffect} to set
   * @param sleepTurnsRemaining - The number of turns to inflict sleep for; defaults to a random number between 2 and 4
   * and is unused for all non-sleep Statuses
   * @remarks
   * Clears this pokemon's `pendingStatus` in its {@linkcode Pokemon#turnData}.
   *
   * ⚠️ This method does **not** check for feasibility; that is the responsibility of the caller.
   */
  doSetStatus(effect: StatusEffect, sleepTurnsRemaining?: number): void;
  /**
   * Set this Pokemon's {@linkcode status | non-volatile status condition} to the specified effect.
   * @param effect - The {@linkcode StatusEffect} to set
   * @param sleepTurnsRemaining - The number of turns to inflict sleep for; defaults to a random number between 2 and 4
   * and is unused for all non-sleep Statuses
   * @remarks
   * Clears this pokemon's `pendingStatus` in its {@linkcode Pokemon#turnData}.
   *
   * ⚠️ This method does **not** check for feasibility; that is the responsibility of the caller.
   * @todo Make this and all related fields private and change tests to use a field-based helper or similar
   */
  doSetStatus(
    effect: StatusEffect,
    sleepTurnsRemaining = effect !== StatusEffect.SLEEP ? 0 : this.randBattleSeedIntRange(2, 4),
  ): void {
    // Reset any pending status
    this.turnData.pendingStatus = StatusEffect.NONE;
    switch (effect) {
      case StatusEffect.POISON:
      case StatusEffect.TOXIC:
        this.setFrameRate(8);
        break;
      case StatusEffect.PARALYSIS:
        this.setFrameRate(5);
        break;
      case StatusEffect.SLEEP: {
        this.setFrameRate(3);

        // If the user is semi-invulnerable when put asleep (such as due to Yawm),
        // remove their invulnerability and cancel the upcoming move from the queue
        const invulnTagTypes = [
          BattlerTagType.FLYING,
          BattlerTagType.UNDERGROUND,
          BattlerTagType.UNDERWATER,
          BattlerTagType.HIDDEN,
        ];

        if (
          !(this.hasAbility(AbilityId.SOMNAMBULISM) || this.hasAbility(AbilityId.LUCID_DREAM))
          && this.findTag(t => invulnTagTypes.includes(t.tagType))
        ) {
          this.findAndRemoveTags(t => invulnTagTypes.includes(t.tagType));
          this.getMoveQueue().shift();
        }
        break;
      }
      case StatusEffect.FREEZE:
        this.setFrameRate(0);
        break;
      case StatusEffect.BURN:
        this.setFrameRate(14);
        break;
      case StatusEffect.FROSTBITE:
        this.setFrameRate(14);
        break;
      case StatusEffect.FAINT:
        this.autoMagicianActive = false;
        break;
      default:
        effect satisfies StatusEffect.NONE;
        break;
    }

    this.status = new Status(effect, 0, sleepTurnsRemaining);
  }

  public cureStatus(effect: StatusEffect, msg = getStatusEffectHealText(effect, getPokemonNameWithAffix(this))): void {
    if (effect !== this.status?.effect) {
      return;
    }

    globalScene.phaseManager.queueMessage(msg);
    // cannot use `asPhase=true` as it will cause status to be reset _after_ the move phase ends
    this.resetStatus(undefined, undefined, undefined, false);
    this.updateInfo();
  }

  /**
   * Resets the status of a pokemon.
   * @param revive Whether revive should be cured; defaults to true.
   * @param confusion Whether resetStatus should include confusion or not; defaults to false.
   * @param reloadAssets Whether to reload the assets or not; defaults to false.
   * @param asPhase Whether to reset the status in a phase or immediately
   */
  resetStatus(revive = true, confusion = false, reloadAssets = false, asPhase = true): void {
    const lastStatus = this.status?.effect;
    if (!revive && lastStatus === StatusEffect.FAINT) {
      return;
    }

    if (asPhase) {
      globalScene.phaseManager.unshiftNew("ResetStatusPhase", this, confusion, reloadAssets);
    } else {
      this.clearStatus(confusion, reloadAssets);
    }
  }

  /**
   * Performs the action of clearing a Pokemon's status
   *
   * This is a helper to {@linkcode resetStatus}, which should be called directly instead of this method
   */
  public clearStatus(confusion: boolean, reloadAssets: boolean) {
    const lastStatus = this.status?.effect;
    this.status = null;
    this.setFrameRate(10);
    if (lastStatus === StatusEffect.SLEEP && this.getTag(BattlerTagType.NIGHTMARE)) {
      this.lapseTag(BattlerTagType.NIGHTMARE);
    }
    if (confusion && this.getTag(BattlerTagType.CONFUSED)) {
      this.lapseTag(BattlerTagType.CONFUSED);
    }
    if (reloadAssets) {
      this.loadAssets(false).then(() => this.playAnim());
    }
    this.updateInfo(true);
  }

  /**
   * Checks if this Pokemon is protected by Safeguard
   * @param attacker the {@linkcode Pokemon} inflicting status on this Pokemon
   * @returns `true` if this Pokemon is protected by Safeguard; `false` otherwise.
   */
  isSafeguarded(attacker: Pokemon): boolean {
    const defendingSide = this.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    if (globalScene.arena.getTagOnSide(ArenaTagType.SAFEGUARD, defendingSide)) {
      const bypassed = new BooleanHolder(false);
      if (attacker) {
        applyAbAttrs("InfiltratorAbAttr", { pokemon: attacker, bypassed });
      }
      return !bypassed.value;
    }
    return false;
  }

  /**
   * Performs miscellaneous setup for when the Pokemon is summoned, like generating the substitute sprite
   * @param resetSummonData - Whether to additionally reset the Pokemon's summon data (default: `false`)
   */
  public fieldSetup(resetSummonData?: boolean): void {
    this.setSwitchOutStatus(false);
    if (globalScene) {
      globalScene.triggerPokemonFormChange(this, SpeciesFormChangePostMoveTrigger, true);
    }
    // If this Pokemon has a Substitute when loading in, play an animation to add its sprite
    if (this.getTag(SubstituteTag)) {
      globalScene.triggerPokemonBattleAnim(this, PokemonAnimType.SUBSTITUTE_ADD);
      this.getTag(SubstituteTag)!.sourceInFocus = false;
    }

    // If this Pokemon has Commander and Dondozo as an active ally, hide this Pokemon's sprite.
    if (
      this.hasAbilityWithAttr("CommanderAbAttr")
      && globalScene.currentBattle.double
      && this.getAlly()?.species.speciesId === SpeciesId.DONDOZO
    ) {
      this.setVisible(false);
    }

    if (resetSummonData) {
      this.resetSummonData();
    }
  }

  /**
   * Reset this Pokemon's {@linkcode PokemonSummonData | SummonData} and {@linkcode PokemonTempSummonData | TempSummonData}
   * in preparation for switching pokemon, as well as removing any relevant on-switch tags.
   */
  resetSummonData(): void {
    formEffectState(this).stanceOffensive = false;
    const illusion: IllusionData | null = this.summonData.illusion;
    if (this.summonData.speciesForm) {
      this.summonData.speciesForm = null;
      this.updateFusionPalette();
    }
    this.summonData = new PokemonSummonData();
    this.tempSummonData = new PokemonTempSummonData();
    this.summonData.illusion = illusion;
    this.updateInfo();
  }

  /**
   * Reset a {@linkcode Pokemon}'s per-battle {@linkcode PokemonBattleData | battleData},
   * as well as any transient {@linkcode PokemonWaveData | waveData} for the current wave.
   * Should be called once per arena transition (new biome/trainer battle/Mystery Encounter).
   */
  resetBattleAndWaveData(): void {
    this.battleData = new PokemonBattleData();
    this.resetWaveData();
  }

  /**
   * Reset a {@linkcode Pokemon}'s {@linkcode PokemonWaveData | waveData}.
   * Should be called upon starting a new wave in addition to whenever an arena transition occurs.
   * @see {@linkcode resetBattleAndWaveData()}
   */
  resetWaveData(): void {
    this.waveData = new PokemonWaveData();
    this.tempSummonData.waveTurnCount = 1;
  }

  resetTera(): void {
    const wasTerastallized = this.isTerastallized;
    this.isTerastallized = false;
    this.stellarTypesBoosted = [];
    if (wasTerastallized) {
      this.updateSpritePipelineData();
      globalScene.triggerPokemonFormChange(this, SpeciesFormChangeLapseTeraTrigger);
    }
  }

  resetTurnData(): void {
    this.turnData = new PokemonTurnData();
  }

  getExpValue(): number {
    // Logic to factor in victor level has been removed for balancing purposes, so the player doesn't have to focus on EXP maxxing
    return (this.getSpeciesForm().getBaseExp() * this.level) / 5 + 1;
  }

  setFrameRate(frameRate: number) {
    const spriteKey = this.getBattleSpriteKey();
    const animation = globalScene.anims.get(spriteKey);
    // Newly captured Pokemon may not have their back-sprite animation loaded yet.
    // Status changes must still complete; loadAssets() creates the animation later.
    if (!animation) {
      return;
    }

    animation.frameRate = frameRate;
    try {
      this.getSprite()?.play(spriteKey);
    } catch (err: unknown) {
      console.error(`Failed to play animation for ${spriteKey}`, err);
    }
    try {
      this.getTintSprite()?.play(spriteKey);
    } catch (err: unknown) {
      console.error(`Failed to play animation for ${spriteKey}`, err);
    }
  }

  tint(color: number, alpha?: number, duration?: number, ease?: string) {
    const tintSprite = this.getTintSprite();
    tintSprite?.setTintFill(color);
    tintSprite?.setVisible(true);

    if (duration) {
      tintSprite?.setAlpha(0);

      globalScene.tweens.add({
        targets: tintSprite,
        alpha: alpha || 1,
        duration,
        ease: ease || "Linear",
      });
    } else {
      tintSprite?.setAlpha(alpha);
    }
  }

  untint(duration: number, ease?: string) {
    const tintSprite = this.getTintSprite();

    if (duration) {
      globalScene.tweens.add({
        targets: tintSprite,
        alpha: 0,
        duration,
        ease: ease || "Linear",
        onComplete: () => {
          tintSprite?.setVisible(false);
          tintSprite?.setAlpha(1);
        },
      });
    } else {
      tintSprite?.setVisible(false);
      tintSprite?.setAlpha(1);
    }
  }

  enableMask() {
    if (!this.maskEnabled) {
      this.maskSprite = this.getTintSprite();
      this.maskSprite?.setVisible(true);
      this.maskSprite?.setPosition(
        this.x * this.parentContainer.scale + this.parentContainer.x,
        this.y * this.parentContainer.scale + this.parentContainer.y,
      );
      this.maskSprite?.setScale(this.getSpriteScale() * this.parentContainer.scale);
      this.maskEnabled = true;
    }
  }

  disableMask() {
    if (this.maskEnabled) {
      this.maskSprite?.setVisible(false);
      this.maskSprite?.setPosition(0, 0);
      this.maskSprite?.setScale(this.getSpriteScale());
      this.maskSprite = null;
      this.maskEnabled = false;
    }
  }

  sparkle(): void {
    if (this.shinySparkle) {
      doShinySparkleAnim(this.shinySparkle, this.variant);
    }
  }

  updateFusionPalette(ignoreOverride?: boolean): void {
    if (!this.getFusionSpeciesForm(ignoreOverride)) {
      [this.getSprite(), this.getTintSprite()]
        .filter(s => !!s)
        .map(s => {
          s.pipelineData[`spriteColors${ignoreOverride && this.summonData.speciesForm ? "Base" : ""}`] = [];
          s.pipelineData[`fusionSpriteColors${ignoreOverride && this.summonData.speciesForm ? "Base" : ""}`] = [];
        });
      return;
    }

    const speciesForm = this.getSpeciesForm(ignoreOverride);
    const fusionSpeciesForm = this.getFusionSpeciesForm(ignoreOverride);

    const spriteKey = speciesForm.getSpriteKey(
      this.getGender(ignoreOverride) === Gender.FEMALE,
      speciesForm.formIndex,
      this.shiny,
      this.variant,
    );
    const backSpriteKey = speciesForm.getSpriteKey(
      this.getGender(ignoreOverride) === Gender.FEMALE,
      speciesForm.formIndex,
      this.shiny,
      this.variant,
      true,
    );
    const fusionSpriteKey = fusionSpeciesForm.getSpriteKey(
      this.getFusionGender(ignoreOverride) === Gender.FEMALE,
      fusionSpeciesForm.formIndex,
      this.fusionShiny,
      this.fusionVariant,
    );
    const fusionBackSpriteKey = fusionSpeciesForm.getSpriteKey(
      this.getFusionGender(ignoreOverride) === Gender.FEMALE,
      fusionSpeciesForm.formIndex,
      this.fusionShiny,
      this.fusionVariant,
      true,
    );

    const sourceTexture = globalScene.textures.get(spriteKey);
    const sourceBackTexture = globalScene.textures.get(backSpriteKey);
    const fusionTexture = globalScene.textures.get(fusionSpriteKey);
    const fusionBackTexture = globalScene.textures.get(fusionBackSpriteKey);

    const [sourceFrame, sourceBackFrame, fusionFrame, fusionBackFrame] = [
      sourceTexture,
      sourceBackTexture,
      fusionTexture,
      fusionBackTexture,
    ].map(texture => texture.frames[texture.firstFrame]);
    const [sourceImage, sourceBackImage, fusionImage, fusionBackImage] = [
      sourceTexture,
      sourceBackTexture,
      fusionTexture,
      fusionBackTexture,
    ].map(i => i.getSourceImage() as HTMLImageElement);

    const canvas = document.createElement("canvas");
    const backCanvas = document.createElement("canvas");
    const fusionCanvas = document.createElement("canvas");
    const fusionBackCanvas = document.createElement("canvas");

    const spriteColors: number[][] = [];
    const pixelData: Uint8ClampedArray[] = [];

    [canvas, backCanvas, fusionCanvas, fusionBackCanvas].forEach((canv: HTMLCanvasElement, c: number) => {
      const context = canv.getContext("2d");
      const frame = [sourceFrame, sourceBackFrame, fusionFrame, fusionBackFrame][c];
      canv.width = frame.width;
      canv.height = frame.height;

      if (context) {
        context.drawImage(
          [sourceImage, sourceBackImage, fusionImage, fusionBackImage][c],
          frame.cutX,
          frame.cutY,
          frame.width,
          frame.height,
          0,
          0,
          frame.width,
          frame.height,
        );
        const imageData = context.getImageData(frame.cutX, frame.cutY, frame.width, frame.height);
        pixelData.push(imageData.data);
      }
    });

    for (let f = 0; f < 2; f++) {
      const variantColors = variantColorCache[!f ? spriteKey : backSpriteKey];
      const variantColorSet = new Map<number, number[]>();
      if (this.shiny && variantColors && variantColors[this.variant]) {
        Object.keys(variantColors[this.variant]).forEach(k => {
          variantColorSet.set(
            rgbaToInt(Array.from(Object.values(rgbHexToRgba(k)))),
            Array.from(Object.values(rgbHexToRgba(variantColors[this.variant][k]))),
          );
        });
      }

      for (let i = 0; i < pixelData[f].length; i += 4) {
        if (pixelData[f][i + 3]) {
          const pixel = pixelData[f].slice(i, i + 4);
          let [r, g, b, a] = pixel;
          if (variantColors) {
            const color = rgbaToInt([r, g, b, a]);
            if (variantColorSet.has(color)) {
              const mappedPixel = variantColorSet.get(color);
              if (mappedPixel) {
                [r, g, b, a] = mappedPixel;
              }
            }
          }
          if (!spriteColors.find(c => c[0] === r && c[1] === g && c[2] === b)) {
            spriteColors.push([r, g, b, a]);
          }
        }
      }
    }

    const fusionSpriteColors = JSON.parse(JSON.stringify(spriteColors));

    const pixelColors: number[] = [];
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < pixelData[f].length; i += 4) {
        const total = pixelData[f].slice(i, i + 3).reduce((total: number, value: number) => total + value, 0);
        if (!total) {
          continue;
        }
        pixelColors.push(
          argbFromRgba({
            r: pixelData[f][i],
            g: pixelData[f][i + 1],
            b: pixelData[f][i + 2],
            a: pixelData[f][i + 3],
          }),
        );
      }
    }

    const fusionPixelColors: number[] = [];
    for (let f = 0; f < 2; f++) {
      const variantColors = variantColorCache[!f ? fusionSpriteKey : fusionBackSpriteKey];
      const variantColorSet = new Map<number, number[]>();
      if (this.fusionShiny && variantColors && variantColors[this.fusionVariant]) {
        for (const k of Object.keys(variantColors[this.fusionVariant])) {
          variantColorSet.set(
            rgbaToInt(Array.from(Object.values(rgbHexToRgba(k)))),
            Array.from(Object.values(rgbHexToRgba(variantColors[this.fusionVariant][k]))),
          );
        }
      }
      for (let i = 0; i < pixelData[2 + f].length; i += 4) {
        const total = pixelData[2 + f].slice(i, i + 3).reduce((total: number, value: number) => total + value, 0);
        if (!total) {
          continue;
        }
        let [r, g, b, a] = [
          pixelData[2 + f][i],
          pixelData[2 + f][i + 1],
          pixelData[2 + f][i + 2],
          pixelData[2 + f][i + 3],
        ];
        if (variantColors) {
          const color = rgbaToInt([r, g, b, a]);
          if (variantColorSet.has(color)) {
            const mappedPixel = variantColorSet.get(color);
            if (mappedPixel) {
              [r, g, b, a] = mappedPixel;
            }
          }
        }
        fusionPixelColors.push(argbFromRgba({ r, g, b, a }));
      }
    }

    if (fusionPixelColors.length === 0) {
      // ERROR HANDLING IS NOT OPTIONAL BUDDY
      console.log("Failed to create fusion palette");
      return;
    }

    let paletteColors: Map<number, number>;
    let fusionPaletteColors: Map<number, number>;

    const originalRandom = Math.random;
    Math.random = () => randSeedFloat();

    globalScene.executeWithSeedOffset(
      () => {
        paletteColors = QuantizerCelebi.quantize(pixelColors, 4);
        fusionPaletteColors = QuantizerCelebi.quantize(fusionPixelColors, 4);
      },
      0,
      "This result should not vary",
    );

    Math.random = originalRandom;

    paletteColors = paletteColors!; // erroneously tell TS compiler that paletteColors is defined!
    fusionPaletteColors = fusionPaletteColors!; // mischievously misinform TS compiler that fusionPaletteColors is defined!
    const [palette, fusionPalette] = [paletteColors, fusionPaletteColors].map(paletteColors => {
      let keys = Array.from(paletteColors.keys()).sort((a: number, b: number) =>
        paletteColors.get(a)! < paletteColors.get(b)! ? 1 : -1,
      );
      let rgbaColors: Map<number, number[]>;
      let hsvColors: Map<number, number[]>;

      const mappedColors = new Map<number, number[]>();

      do {
        mappedColors.clear();

        rgbaColors = keys.reduce((map: Map<number, number[]>, k: number) => {
          map.set(k, Object.values(rgbaFromArgb(k)));
          return map;
        }, new Map<number, number[]>());
        hsvColors = Array.from(rgbaColors.keys()).reduce((map: Map<number, number[]>, k: number) => {
          const rgb = rgbaColors.get(k)!.slice(0, 3);
          map.set(k, rgbToHsv(rgb[0], rgb[1], rgb[2]));
          return map;
        }, new Map<number, number[]>());

        for (let c = keys.length - 1; c >= 0; c--) {
          const hsv = hsvColors.get(keys[c])!;
          for (let c2 = 0; c2 < c; c2++) {
            const hsv2 = hsvColors.get(keys[c2])!;
            const diff = Math.abs(hsv[0] - hsv2[0]);
            if (diff < 30 || diff >= 330) {
              if (mappedColors.has(keys[c])) {
                mappedColors.get(keys[c])!.push(keys[c2]);
              } else {
                mappedColors.set(keys[c], [keys[c2]]);
              }
              break;
            }
          }
        }

        mappedColors.forEach((values: number[], key: number) => {
          const keyColor = rgbaColors.get(key)!;
          const valueColors = values.map(v => rgbaColors.get(v)!);
          const color = keyColor.slice(0);
          let count = paletteColors.get(key)!;
          for (const value of values) {
            const valueCount = paletteColors.get(value);
            if (!valueCount) {
              continue;
            }
            count += valueCount;
          }

          for (let c = 0; c < 3; c++) {
            color[c] *= paletteColors.get(key)! / count;
            values.forEach((value: number, i: number) => {
              if (paletteColors.has(value)) {
                const valueCount = paletteColors.get(value)!;
                color[c] += valueColors[i][c] * (valueCount / count);
              }
            });
            color[c] = Math.round(color[c]);
          }

          paletteColors.delete(key);
          for (const value of values) {
            paletteColors.delete(value);
            if (mappedColors.has(value)) {
              mappedColors.delete(value);
            }
          }

          paletteColors.set(
            argbFromRgba({
              r: color[0],
              g: color[1],
              b: color[2],
              a: color[3],
            }),
            count,
          );
        });

        keys = Array.from(paletteColors.keys()).sort((a: number, b: number) =>
          paletteColors.get(a)! < paletteColors.get(b)! ? 1 : -1,
        );
      } while (mappedColors.size > 0);

      return keys.map(c => Object.values(rgbaFromArgb(c)));
    });

    const paletteDeltas: number[][] = [];

    spriteColors.forEach((sc: number[], i: number) => {
      paletteDeltas.push([]);
      for (let p = 0; p < palette.length; p++) {
        paletteDeltas[i].push(deltaRgb(sc, palette[p]));
      }
    });

    const easeFunc = Phaser.Tweens.Builders.GetEaseFunction("Cubic.easeIn");

    for (let sc = 0; sc < spriteColors.length; sc++) {
      const delta = Math.min(...paletteDeltas[sc]);
      const paletteIndex = Math.min(paletteDeltas[sc].indexOf(delta), fusionPalette.length - 1);
      if (delta < 255) {
        const ratio = easeFunc(delta / 255);
        const color = [0, 0, 0, fusionSpriteColors[sc][3]];
        for (let c = 0; c < 3; c++) {
          color[c] = Math.round(fusionSpriteColors[sc][c] * ratio + fusionPalette[paletteIndex][c] * (1 - ratio));
        }
        fusionSpriteColors[sc] = color;
      }
    }

    [this.getSprite(), this.getTintSprite()]
      .filter(s => !!s)
      .map(s => {
        s.pipelineData[`spriteColors${ignoreOverride && this.summonData.speciesForm ? "Base" : ""}`] = spriteColors;
        s.pipelineData[`fusionSpriteColors${ignoreOverride && this.summonData.speciesForm ? "Base" : ""}`] =
          fusionSpriteColors;
      });

    canvas.remove();
    fusionCanvas.remove();
  }

  /**
   * Generates a random number using the current battle's seed, or the global seed if `globalScene.currentBattle` is falsy
   * <!-- @import "../battle".Battle -->
   * This calls either {@linkcode BattleScene.randBattleSeedInt}({@linkcode range}, {@linkcode min}) in `src/battle-scene.ts`
   * which calls {@linkcode Battle.randSeedInt}({@linkcode range}, {@linkcode min}) in `src/battle.ts`
   * which calls {@linkcode randSeedInt randSeedInt}({@linkcode range}, {@linkcode min}) in `src/utils.ts`,
   * or it directly calls {@linkcode randSeedInt randSeedInt}({@linkcode range}, {@linkcode min}) in `src/utils.ts` if there is no current battle
   *
   * @param range How large of a range of random numbers to choose from. If {@linkcode range} <= 1, returns {@linkcode min}
   * @param min The minimum integer to pick, default `0`
   * @returns A random integer between {@linkcode min} and ({@linkcode min} + {@linkcode range} - 1)
   */
  randBattleSeedInt(range: number, min = 0): number {
    return globalScene.currentBattle ? globalScene.randBattleSeedInt(range, min) : randSeedInt(range, min);
  }

  /**
   * Generates a random number using the current battle's seed, or the global seed if `globalScene.currentBattle` is falsy
   * @param min The minimum integer to generate
   * @param max The maximum integer to generate
   * @returns a random integer between {@linkcode min} and {@linkcode max} inclusive
   */
  randBattleSeedIntRange(min: number, max: number): number {
    return globalScene.currentBattle ? globalScene.randBattleSeedInt(max - min + 1, min) : randSeedIntRange(min, max);
  }

  /**
   * Causes a Pokemon to leave the field (such as in preparation for a switch out/escape).
   * @param clearEffects Indicates if effects should be cleared (true) or passed
   * to the next pokemon, such as during a baton pass (false)
   * @param hideInfo Indicates if this should also play the animation to hide the Pokemon's
   * info container.
   */
  leaveField(clearEffects = true, hideInfo = true, destroy = false) {
    // Switch-out abilities must run before temporary abilities, suppression,
    // Heal Block and other summon data are reset. All actual switch paths
    // (including ReturnPhase and move/ability-driven switches) use leaveField.
    // Off-field/fainted/destroyed battlers must not trigger a second activation.
    if (!destroy && this.isOnField() && !this.isFainted()) {
      applyAbAttrs("PreSwitchOutAbAttr", { pokemon: this });
    }

    // The departing Absolute Zone holder releases the lock on opposing weather abilities.
    // Save its identity before removing it from the field, since the live lookup will then return nothing.
    formEffectState(this).stanceOffensive = false;
    const wasAbsoluteZoneHolder =
      this.getAbility().hasAttr("AbsoluteZoneAbAttr")
      || this.getPassiveAbility()?.hasAttr("AbsoluteZoneAbAttr") === true;
    this.resetSprite();
    this.resetTurnData();
    globalScene
      .getField(true)
      .filter(p => p !== this)
      .forEach(p => p.removeTagsBySourceId(this.id));

    if (clearEffects) {
      this.destroySubstitute();
      this.resetSummonData();
    }
    if (hideInfo) {
      this.hideInfo();
    }
    // Trigger abilities that activate upon leaving the field
    applyAbAttrs("PreLeaveFieldAbAttr", { pokemon: this });
    this.setSwitchOutStatus(true);
    globalScene.triggerPokemonFormChange(this, SpeciesFormChangeActiveTrigger, true);
    globalScene.field.remove(this, destroy);

    // PostSummonWeatherChangeAbAttr normally runs only on entry. If it was blocked
    // by Absolute Zone while its owner was already on the field, simply removing
    // Palkia cannot restart it. Retry weather effects once the blocker is gone.
    // Do NOT run all PostSummon attributes: those can cause unrelated entrance effects.
    if (wasAbsoluteZoneHolder && !getActiveLawAbilityHolder("AbsoluteZoneAbAttr")) {
      for (const other of globalScene.getField(true)) {
        if (other.isActive(true) && other.isPlayer() !== this.isPlayer()) {
          applyAbAttrs("PostSummonWeatherChangeAbAttr", { pokemon: other });
        }
      }
    }
  }

  destroy(): void {
    this.battleInfo?.destroy();
    this.destroySubstitute();
    super.destroy();
  }

  getBattleInfo(): BattleInfo {
    return this.battleInfo;
  }

  /**
   * Checks whether or not the Pokemon's root form has the same ability
   * @param abilityIndex the given ability index we are checking
   * @returns true if the abilities are the same
   */
  hasSameAbilityInRootForm(abilityIndex: number): boolean {
    const currentAbilityIndex = this.abilityIndex;
    const rootForm = getPokemonSpecies(this.species.getRootSpeciesId());
    return rootForm.getAbility(abilityIndex) === rootForm.getAbility(currentAbilityIndex);
  }

  /**
   * Helper function to check if the player already owns the starter data of the Pokemon's
   * current ability
   * @param ownedAbilityAttrs the owned abilityAttr of this Pokemon's root form
   * @returns true if the player already has it, false otherwise
   */
  checkIfPlayerHasAbilityOfStarter(ownedAbilityAttrs: number): boolean {
    if ((ownedAbilityAttrs & 1) > 0 && this.hasSameAbilityInRootForm(0)) {
      return true;
    }
    if ((ownedAbilityAttrs & 2) > 0 && this.hasSameAbilityInRootForm(1)) {
      return true;
    }
    return (ownedAbilityAttrs & 4) > 0 && this.hasSameAbilityInRootForm(2);
  }

  /**
   * Reduces one of this Pokemon's held item stacks by 1, removing it if applicable.
   * Does nothing if this Pokemon is somehow not the owner of the held item.
   * @param heldItem - The item stack to be reduced.
   * @param forBattle - Whether to trigger in-battle effects (such as Unburden) after losing the item. Default: `true`
   * Should be `false` for all item loss occurring outside of battle (MEs, etc.).
   * @returns Whether the item was removed successfully.
   */
  public loseHeldItem(heldItem: PokemonHeldItemModifier, forBattle = true): boolean {
    if (heldItem.isParasiticEffectCopy) {
      if (heldItem.pokemonId !== this.id) {
        return false;
      }
      // Consuming a borrowed item never creates a Recycle snapshot or removes
      // the donor's actual item.
      heldItem.stackCount = Math.max(0, heldItem.stackCount - 1);
      return true;
    }
    if (heldItem.pokemonId !== -1 && heldItem.pokemonId !== this.id) {
      return false;
    }

    const prev = heldItem.stackCount;
    heldItem.stackCount--;

    // ✅ 1개라도 소모됐으면 기록 (스택형 대응)
    if (prev > heldItem.stackCount) {
      const isBerry = heldItem.type?.group === "berry";
      if (!isBerry) {
        // WHITE_HERB factory가 args[0]=Pokemon을 원함
        recordRecycleSnapshot(this, heldItem, { args: [this] });
      }
    }

    if (heldItem.stackCount <= 0) {
      globalScene.removeModifier(heldItem, this.isEnemy());
    }

    if (forBattle) {
      applyAbAttrs("PostItemLostAbAttr", { pokemon: this });
    }

    return true;
  }

  /**
   * Record a berry being eaten for ability and move triggers.
   * Only tracks things that proc _every_ time a berry is eaten.
   * @param berryType The type of berry being eaten.
   * @param updateHarvest Whether to track the berry for harvest; default `true`.
   */
  public recordEatenBerry(berryType: BerryType, updateHarvest = true) {
    this.battleData.hasEatenBerry = true;
    if (updateHarvest) {
      // Only track for harvest if we actually consumed the berry
      this.battleData.berriesEaten.push(berryType);
    }
    this.turnData.berriesEaten.push(berryType);
  }

  getPersistentTreasureCount(): number {
    return (
      this.getHeldItems().filter(m => m.is("DamageMoneyRewardModifier")).length
      + globalScene.findModifiers(m => m.is("MoneyMultiplierModifier") || m.is("ExtraModifierModifier")).length
    );
  }
}

export class PlayerPokemon extends Pokemon {
  declare protected battleInfo: PlayerBattleInfo;
  public compatibleTms: MoveId[];
  public compatibleZMoves: MoveId[];
  public compatibleTrs: MoveId[];

  constructor(
    species: PokemonSpecies,
    level: number,
    abilityIndex?: number,
    formIndex?: number,
    gender?: Gender,
    shiny?: boolean,
    variant?: Variant,
    ivs?: number[],
    nature?: Nature,
    dataSource?: Pokemon | PokemonData,
  ) {
    super(106, 148, species, level, abilityIndex, formIndex, gender, shiny, variant, ivs, nature, dataSource);

    // 상태 오버라이드
    if (Overrides.STATUS_OVERRIDE) {
      this.status = new Status(Overrides.STATUS_OVERRIDE, 0, 4);
    }

    // 광택 오버라이드
    if (Overrides.SHINY_OVERRIDE) {
      this.shiny = true;
      this.initShinySparkle();
    } else if (Overrides.SHINY_OVERRIDE === false) {
      this.shiny = false;
    }

    // 변형 오버라이드
    if (Overrides.VARIANT_OVERRIDE !== null && this.shiny) {
      this.variant = Overrides.VARIANT_OVERRIDE;
    }

    // 기술 배치
    if (!dataSource) {
      const isGeneratedRun =
        globalScene.gameMode.modeId === GameModes.DAILY
        || globalScene.gameMode.modeId === GameModes.WEEKLY
        || globalScene.gameMode.modeId === GameModes.MONTHLY;

      if (
        isGeneratedRun
        || (Overrides.STARTER_SPECIES_OVERRIDE && Overrides.STARTER_SPECIES_OVERRIDE !== SpeciesId.KELDEO)
      ) {
        this.generateAndPopulateMoveset();
      } else {
        this.moveset = [];
      }
    }

    // ✅ 호환 목록 생성
    this.generateCompatibleTms();
    this.generateCompatibleZMoves();
    this.generateCompatibleTrs();
  }

  initBattleInfo(): void {
    this.battleInfo = new PlayerBattleInfo();
    this.battleInfo.initInfo(this);
  }

  override isPlayer(): this is PlayerPokemon {
    return true;
  }

  override isEnemy(): this is EnemyPokemon {
    return false;
  }

  override hasTrainer(): boolean {
    return true;
  }

  override isBoss(): boolean {
    return false;
  }

  getFieldIndex(): number {
    return globalScene.getPlayerField().indexOf(this);
  }

  getBattlerIndex(): BattlerIndex {
    return this.getFieldIndex();
  }

  generateCompatibleTms(): void {
    this.compatibleTms = [];

    const tms = Object.keys(tmSpecies);
    for (const tm of tms) {
      const moveId = Number.parseInt(tm) as MoveId;
      let compatible = false;
      for (const p of tmSpecies[tm]) {
        if (Array.isArray(p)) {
          const [pkm, form] = p;
          if (
            (pkm === this.species.speciesId || (this.fusionSpecies && pkm === this.fusionSpecies.speciesId))
            && form === this.getFormKey()
          ) {
            compatible = true;
            break;
          }
        } else if (p === this.species.speciesId || (this.fusionSpecies && p === this.fusionSpecies.speciesId)) {
          compatible = true;
          break;
        }
      }
      if (reverseCompatibleTms.indexOf(moveId) > -1) {
        compatible = !compatible;
      }
      if (compatible) {
        this.compatibleTms.push(moveId);
      }
    }
  }

  generateCompatibleTrs(): void {
    this.compatibleTrs = [];

    const trs = Object.keys(maxmovesSpecies);
    for (const tr of trs) {
      const moveId = Number.parseInt(tr) as MoveId; // ✅ 수정: MoveId로 캐스팅
      let compatible = false;

      for (const p of maxmovesSpecies[tr]) {
        if (Array.isArray(p)) {
          const [pkm, form] = p;
          if (
            (pkm === this.species.speciesId || (this.fusionSpecies && pkm === this.fusionSpecies.speciesId))
            && form === this.getFormKey()
          ) {
            compatible = true;
            break;
          }
        } else if (p === this.species.speciesId || (this.fusionSpecies && p === this.fusionSpecies.speciesId)) {
          compatible = true;
          break;
        }
      }

      if (compatible) {
        this.compatibleTrs.push(moveId);
      }
    }
  }

  generateCompatibleZMoves(): void {
    this.compatibleZMoves = [];

    // 범용 Z기술
    for (const type in typeToZMoveMap) {
      const moveId = typeToZMoveMap[type as unknown as PokemonType];
      if (moveId !== undefined) {
        this.compatibleZMoves.push(moveId);
      }
    }

    // 전용 Z기술
    for (const [move, speciesList] of Object.entries(exclusiveZMoveToSpeciesMap)) {
      if (speciesList.includes(this.species.speciesId)) {
        this.compatibleZMoves.push(Number(move) as MoveId);
      }
    }
  }

  tryPopulateMoveset(moveset: StarterMoveset): boolean {
    const mode = globalScene.gameMode;
    const species = this.species.speciesId;
    const entry = globalScene.gameData.starterData[getEggMoveOwner(species)];
    const form = this.getSpeciesForm(true);
    // Preserve generated daily/weekly/monthly/tutorial move validation.
    if (mode.isDaily || [GameModes.DAILY, GameModes.WEEKLY, GameModes.MONTHLY, GameModes.TUTORIAL].includes(mode.modeId)) {
      if (!form.validateStarterMoveset(moveset, entry?.eggMoves ?? 0)) {
        return false;
      }
      this.moveset = moveset.map(m => new PokemonMove(m));
      return true;
    }

    // Use the same positive level 1-5 + unlocked edited egg slot allowlist
    // as starter selection. The legacy numeric mask validator only knows
    // static moves, and silently rejects paid moves or slots on later pages.
    const levelMoves = form.getLevelMoves().filter(([level]) => level > 0 && level <= 5).map(([, move]) => move);
    const resolved = resolveDexStarterMoves(species, this.formIndex, entry, levelMoves, moveset, !mode.isFreshStartChallenge());
    // An old preset can contain a removed option; retain its valid choices
    // and fill missing positions from ordinary level moves, never arbitrary moves.
    const desiredCount = Math.min(4, Math.max(1, moveset.length));
    for (const move of levelMoves) {
      if (resolved.length >= desiredCount) {
        break;
      }
      if (move !== MoveId.NONE && allMoves[move] && !resolved.includes(move)) {
        resolved.push(move);
      }
    }
    if (!resolved.length) {
      return false;
    }
    if (resolved.length !== moveset.length || resolved.some((id, i) => id !== moveset[i])) {
      console.info("[DEX_STARTER_MOVESET_RECONCILED]", { species, requested: moveset, resolved });
    }
    this.moveset = resolved.map(move => new PokemonMove(move));
    return true;
  }

  /**
   * Causes this mon to leave the field (via {@linkcode leaveField}) and then
   * opens the party switcher UI to switch a new mon in
   * @param switchType the {@linkcode SwitchType} for this switch-out. If this is
   * `BATON_PASS` or `SHED_TAIL`, this Pokemon's effects are not cleared upon leaving
   * the field.
   */
  switchOut(switchType: SwitchType = SwitchType.SWITCH): Promise<void> {
    return new Promise(resolve => {
      this.leaveField(switchType === SwitchType.SWITCH);

      globalScene.ui.setMode(
        UiMode.PARTY,
        PartyUiMode.FAINT_SWITCH,
        this.getFieldIndex(),
        (slotIndex: number, _option: PartyOption) => {
          if (slotIndex >= globalScene.currentBattle.getBattlerCount() && slotIndex < 6) {
            globalScene.phaseManager.queueDeferred(
              "SwitchSummonPhase",
              switchType,
              this.getFieldIndex(),
              slotIndex,
              false,
            );
          }
          globalScene.ui.setMode(UiMode.MESSAGE).then(resolve);
        },
        PartyUiHandler.FilterNonFainted,
      );
    });
  }
  /**
   * Add friendship to this Pokemon
   *
   * @remarks
   * This adds friendship to the pokemon's friendship stat (used for evolution, return, etc.) and candy progress.
   * For fusions, candy progress for each species in the fusion is halved.
   *
   * @param friendship - The amount of friendship to add. Negative values will reduce friendship, though not below 0.
   * @param capped - If true, don't allow the friendship gain to exceed 200. Used to cap friendship gains from rare candies.
   * @param battleShareRate - Optional fractional share for non-participating Pokemon (battle growth only).
   */
  addFriendship(friendship: number, capped = false, battleShareRate = 1): void {
    // Short-circuit friendship loss, which doesn't impact candy friendship
    if (friendship <= 0) {
      this.friendship = Math.max(this.friendship + friendship, 0);
      return;
    }

    const starterSpeciesId = this.species.getRootSpeciesId();
    const fusionStarterSpeciesId = this.isFusion() && this.fusionSpecies ? this.fusionSpecies.getRootSpeciesId() : 0;
    const starterGameData = globalScene.gameData.starterData;
    const starterData: [(typeof starterGameData)[SpeciesId], SpeciesId][] = [
      [starterGameData[starterSpeciesId], starterSpeciesId],
    ];
    if (fusionStarterSpeciesId) {
      starterData.push([starterGameData[fusionStarterSpeciesId], fusionStarterSpeciesId]);
    }
    const amount = new NumberHolder(friendship);

    globalScene.applyModifier(PokemonFriendshipBoosterModifier, true, this, amount);

    // 난이도별 친밀도 획득량 보정
    const difficultyMultiplier = globalScene.gameMode.getFriendshipMultiplier();

    const beforeFriendship = amount.value;

    friendship = Math.floor(beforeFriendship * difficultyMultiplier);

    // Share the final battle friendship after ordinary difficulty and held-item
    // bonuses. Seeded rounding prevents small fractional gains from always
    // disappearing. Calls from items or participants retain the original path.
    if (battleShareRate < 1) {
      const sharedFriendship = friendship * Math.max(0, battleShareRate);
      friendship = Math.floor(sharedFriendship);
      const fractional = sharedFriendship - friendship;
      if (fractional > 0 && randSeedFloat() < fractional) {
        friendship++;
      }
      if (friendship <= 0) {
        return;
      }
    }

    console.log("[DIFFICULTY_FRIENDSHIP]", {
      difficulty: globalScene.gameMode.difficulty,
      pokemon: this.name,
      beforeFriendship,
      multiplier: difficultyMultiplier,
      afterFriendship: friendship,
    });

    const newFriendship = this.friendship + friendship;
    // If capped is true, only adjust friendship if the new friendship is less than or equal to 200.
    if (!capped || newFriendship <= RARE_CANDY_FRIENDSHIP_CAP) {
      this.friendship = Math.min(newFriendship, 255);
      if (newFriendship >= 255) {
        globalScene.validateAchv(achvs.MAX_FRIENDSHIP);
        awardRibbonsToSpeciesLine(this.species.speciesId, RibbonData.FRIENDSHIP);
      }
    }

    let candyFriendshipMultiplier = globalScene.gameMode.isClassic
      ? timedEventManager.getClassicFriendshipMultiplier()
      : 1;
    if (fusionStarterSpeciesId) {
      candyFriendshipMultiplier /= timedEventManager.areFusionsBoosted() ? 1.5 : 2;
    }
    // 트레이닝 카드: 달콤한보상
    // 트레이닝 카드: 달콤한보상
    const candyCardMultiplier = trainerCardManager.getMultiplier("CANDY_REWARD");

    const candyFriendshipAmount = Math.floor(friendship * candyFriendshipMultiplier * candyCardMultiplier);

    console.log("[TRAINER_CARD_SWEET_REWARD]", {
      pokemon: this.name,
      friendship,
      candyCardMultiplier,
      candyFriendshipAmount,
    });

    if (candyCardMultiplier > 1) {
      console.log("[TRAINER_CARD_SWEET_REWARD]", {
        pokemon: this.name,
        friendship,
        candyCardMultiplier,
        candyFriendshipAmount,
      });
    }
    // Add to candy progress for this mon's starter species and its fused species (if it has one)
    // 사탕 획득 진행도 누적 및 초과분 이월
    starterData.forEach(([sd, id]) => {
      const candyCap = getStarterValueFriendshipCap(speciesStarterCosts[id]);

      if (candyCap <= 0) {
        return;
      }

      sd.friendship = (sd.friendship || 0) + candyFriendshipAmount;

      // 획득 기준에 도달할 때마다 사탕 지급
      while (sd.friendship >= candyCap) {
        globalScene.gameData.addStarterCandy(getPokemonSpecies(id), 1);

        // 초과 진행도를 다음 사탕 획득에 이월
        sd.friendship -= candyCap;

        console.log("[TRAINER_CARD_CANDY_GAIN]", {
          pokemon: this.name,
          speciesId: id,
          remainingProgress: sd.friendship,
          candyCap,
        });
      }
    });
  }

  getPossibleEvolution(evolution: SpeciesFormEvolution | null): Promise<Pokemon> {
    if (!evolution) {
      return new Promise(resolve => resolve(this));
    }
    return new Promise(resolve => {
      const evolutionSpecies = getPokemonSpecies(evolution.speciesId);
      const isFusion = evolution instanceof FusionSpeciesFormEvolution;
      let ret: PlayerPokemon;
      if (isFusion) {
        const originalFusionSpecies = this.fusionSpecies;
        const originalFusionFormIndex = this.fusionFormIndex;
        this.fusionSpecies = evolutionSpecies;
        this.fusionFormIndex =
          evolution.evoFormKey !== null
            ? Math.max(
                evolutionSpecies.forms.findIndex(f => f.formKey === evolution.evoFormKey),
                0,
              )
            : this.fusionFormIndex;
        ret = globalScene.addPlayerPokemon(
          this.species,
          this.level,
          this.abilityIndex,
          this.formIndex,
          this.gender,
          this.shiny,
          this.variant,
          this.ivs,
          this.nature,
          this,
        );
        this.fusionSpecies = originalFusionSpecies;
        this.fusionFormIndex = originalFusionFormIndex;
      } else {
        const formIndex =
          evolution.evoFormKey !== null && !isFusion
            ? Math.max(
                evolutionSpecies.forms.findIndex(f => f.formKey === evolution.evoFormKey),
                0,
              )
            : this.formIndex;
        ret = globalScene.addPlayerPokemon(
          !isFusion ? evolutionSpecies : this.species,
          this.level,
          this.abilityIndex,
          formIndex,
          this.gender,
          this.shiny,
          this.variant,
          this.ivs,
          this.nature,
          this,
        );
      }
      ret.loadAssets().then(() => resolve(ret));
    });
  }

  evolve(evolution: SpeciesFormEvolution | null, preEvolution: PokemonSpeciesForm): Promise<void> {
    if (!evolution) {
      return new Promise(resolve => resolve());
    }
    return new Promise(resolve => {
      this.pauseEvolutions = false;
      // Handles Nincada evolving into Ninjask + Shedinja
      this.handleSpecialEvolutions(evolution);
      const isFusion = evolution instanceof FusionSpeciesFormEvolution;
      if (!isFusion) {
        // 캡슐로 선택한 특성은 진화 시 이전 종의 ID가 아닌 특성 슬롯을 계승한다.
        // 다른 이벤트/개체 고유 특성 오버라이드는 건드리지 않는다.
        const oldSlotAbility = this.getSpeciesForm().getAbility(this.abilityIndex);
        if (this.customPokemonData.ability === oldSlotAbility) {
          Reflect.deleteProperty(this.customPokemonData, "ability");
        }
        this.species = getPokemonSpecies(evolution.speciesId);
      } else {
        this.fusionSpecies = getPokemonSpecies(evolution.speciesId);
      }
      if (evolution.preFormKey !== null) {
        const formIndex = Math.max(
          (!isFusion || !this.fusionSpecies ? this.species : this.fusionSpecies).forms.findIndex(
            f => f.formKey === evolution.evoFormKey,
          ),
          0,
        );
        if (!isFusion) {
          this.formIndex = formIndex;
        } else {
          this.fusionFormIndex = formIndex;
        }
      }
      this.generateName();
      if (!isFusion) {
        const abilityCount = this.getSpeciesForm().getAbilityCount();
        const preEvoAbilityCount = preEvolution.getAbilityCount();
        if ([0, 1, 2].includes(this.abilityIndex)) {
          // Handles cases where a Pokemon with 3 abilities evolves into a Pokemon with 2 abilities (ie: Eevee -> any Eeveelution)
          if (this.abilityIndex === 2 && preEvoAbilityCount === 3 && abilityCount === 2) {
            this.abilityIndex = 1;
          }
        } else {
          // Prevent pokemon with an illegal ability value from breaking things
          console.warn("this.abilityIndex is somehow an illegal value, please report this");
          console.warn(this.abilityIndex);
          this.abilityIndex = 0;
        }
      } else {
        // Do the same as above, but for fusions
        const abilityCount = this.getFusionSpeciesForm().getAbilityCount();
        const preEvoAbilityCount = preEvolution.getAbilityCount();
        if ([0, 1, 2].includes(this.fusionAbilityIndex)) {
          if (this.fusionAbilityIndex === 2 && preEvoAbilityCount === 3 && abilityCount === 2) {
            this.fusionAbilityIndex = 1;
          }
        } else {
          console.warn("this.fusionAbilityIndex is somehow an illegal value, please report this");
          console.warn(this.fusionAbilityIndex);
          this.fusionAbilityIndex = 0;
        }
      }
      this.compatibleTms.splice(0, this.compatibleTms.length);
      this.generateCompatibleTms();
      const updateAndResolve = () => {
        this.loadAssets().then(() => {
          this.calculateStats();
          this.updateInfo(true).then(() => resolve());
        });
      };
      if (preEvolution.speciesId === SpeciesId.GIMMIGHOUL) {
        const evotracker = this.getHeldItems().filter(m => m instanceof EvoTrackerModifier)[0] ?? null;
        if (evotracker) {
          globalScene.removeModifier(evotracker);
        }
      }
      if (!globalScene.gameMode.isDaily || this.metBiome > -1) {
        globalScene.gameData.updateSpeciesDexIvs(this.species.speciesId, this.ivs);
        globalScene.gameData.setPokemonSeen(this, false);
        globalScene.gameData.setPokemonCaught(this, false).then(() => updateAndResolve());
      } else {
        updateAndResolve();
      }
    });
  }

  private handleSpecialEvolutions(evolution: SpeciesFormEvolution) {
    const isFusion = evolution instanceof FusionSpeciesFormEvolution;

    const evoSpecies = !isFusion ? this.species : this.fusionSpecies;
    if (evoSpecies?.speciesId === SpeciesId.NINCADA && evolution.speciesId === SpeciesId.NINJASK) {
      const newEvolution = pokemonEvolutions[evoSpecies.speciesId][1];

      if (validateShedinjaEvo()) {
        const newPokemon = globalScene.addPlayerPokemon(
          this.species,
          this.level,
          this.abilityIndex,
          this.formIndex,
          undefined,
          this.shiny,
          this.variant,
          this.ivs,
          this.nature,
        );
        newPokemon.passive = this.passive;
        newPokemon.moveset = this.moveset.slice();
        newPokemon.moveset = this.copyMoveset();
        newPokemon.luck = this.luck;
        newPokemon.mark = this.mark;
        newPokemon.markLuck = this.getPrimaryMarkLuck();
        newPokemon.gender = Gender.GENDERLESS;
        newPokemon.metLevel = this.metLevel;
        newPokemon.metBiome = this.metBiome;
        newPokemon.metSpecies = this.metSpecies;
        newPokemon.metWave = this.metWave;
        newPokemon.fusionSpecies = this.fusionSpecies;
        newPokemon.fusionFormIndex = this.fusionFormIndex;
        newPokemon.fusionAbilityIndex = this.fusionAbilityIndex;
        newPokemon.fusionShiny = this.fusionShiny;
        newPokemon.fusionVariant = this.fusionVariant;
        newPokemon.fusionGender = this.fusionGender;
        newPokemon.fusionLuck = this.fusionLuck;
        newPokemon.fusionMark = this.fusionMark;
        newPokemon.fusionMarkLuck = this.getFusionMarkLuck();
        newPokemon.fusionTeraType = this.fusionTeraType;
        newPokemon.usedTMs = this.usedTMs;
        newPokemon.usedTRs = this.usedTRs;
        newPokemon.usedZMoves = this.usedZMoves;

        globalScene.getPlayerParty().push(newPokemon);
        newPokemon.evolve(!isFusion ? newEvolution : new FusionSpeciesFormEvolution(this.id, newEvolution), evoSpecies);
        const modifiers = globalScene.findModifiers(
          m => m instanceof PokemonHeldItemModifier && m.pokemonId === this.id,
          true,
        ) as PokemonHeldItemModifier[];
        modifiers.forEach(m => {
          const clonedModifier = m.clone() as PokemonHeldItemModifier;
          clonedModifier.pokemonId = newPokemon.id;
          globalScene.addModifier(clonedModifier, true);
        });
        globalScene.updateModifiers(true);
      }
    }
  }

  getPossibleForm(formChange: SpeciesFormChange): Promise<Pokemon> {
    return new Promise(resolve => {
      const formIndex = Math.max(
        this.species.forms.findIndex(f => f.formKey === formChange.formKey),
        0,
      );
      const ret = globalScene.addPlayerPokemon(
        this.species,
        this.level,
        this.abilityIndex,
        formIndex,
        this.gender,
        this.shiny,
        this.variant,
        this.ivs,
        this.nature,
        this,
      );
      ret.loadAssets().then(() => resolve(ret));
    });
  }

  changeForm(formChange: SpeciesFormChange): Promise<void> {
    return new Promise(resolve => {
      this.formIndex = Math.max(
        this.species.forms.findIndex(f => f.formKey === formChange.formKey),
        0,
      );
      this.generateName();
      const abilityCount = this.getSpeciesForm().getAbilityCount();
      if (this.abilityIndex >= abilityCount) {
        // Shouldn't happen
        this.abilityIndex = abilityCount - 1;
      }

      this.compatibleTms.splice(0, this.compatibleTms.length);
      this.generateCompatibleTms();
      const updateAndResolve = () => {
        this.loadAssets().then(() => {
          this.calculateStats();
          finishPowerHeal(this);
          globalScene.updateModifiers(true, true);
          this.updateInfo(true).then(() => resolve());
        });
      };
      if (!globalScene.gameMode.isDaily || this.metBiome > -1) {
        globalScene.gameData.setPokemonSeen(this, false);
        globalScene.gameData.setPokemonCaught(this, false).then(() => updateAndResolve());
      } else {
        updateAndResolve();
      }
    });
  }

  clearFusionSpecies(): void {
    super.clearFusionSpecies();
    this.generateCompatibleTms();
  }

  /**
   * Returns a Promise to fuse two PlayerPokemon together
   * @param pokemon The PlayerPokemon to fuse to this one
   */
  fuse(pokemon: PlayerPokemon): void {
    this.fusionSpecies = pokemon.species;
    this.fusionFormIndex = pokemon.formIndex;
    this.fusionAbilityIndex = pokemon.abilityIndex;
    this.fusionShiny = pokemon.shiny;
    this.fusionVariant = pokemon.variant;
    this.fusionGender = pokemon.gender;
    this.fusionLuck = pokemon.luck;
    this.fusionMark = pokemon.mark ?? MarkId.NONE;
    this.fusionMarkLuck = pokemon.getPrimaryMarkLuck();
    this.fusionCustomPokemonData = pokemon.customPokemonData;
    if (pokemon.pauseEvolutions || this.pauseEvolutions) {
      this.pauseEvolutions = true;
    }

    globalScene.validateAchv(achvs.SPLICE);
    globalScene.gameData.gameStats.pokemonFused++;

    // Store the average HP% that each Pokemon has
    const maxHp = this.getMaxHp();
    const newHpPercent = (pokemon.hp / pokemon.getMaxHp() + this.hp / maxHp) / 2;

    this.generateName();
    this.calculateStats();

    // Set this Pokemon's HP to the average % of both fusion components
    this.hp = Math.round(maxHp * newHpPercent);
    if (!this.isFainted()) {
      // If this Pokemon hasn't fainted, make sure the HP wasn't set over the new maximum
      this.hp = Math.min(this.hp, maxHp);
      this.status = getRandomStatus(this.status, pokemon.status); // Get a random valid status between the two
    } else if (!pokemon.isFainted()) {
      // If this Pokemon fainted but the other hasn't, make sure the HP wasn't set to zero
      this.hp = Math.max(this.hp, 1);
      this.status = pokemon.status; // Inherit the other Pokemon's status
    }

    this.generateCompatibleTms();
    this.updateInfo(true);
    const fusedPartyMemberIndex = globalScene.getPlayerParty().indexOf(pokemon);
    let partyMemberIndex = globalScene.getPlayerParty().indexOf(this);
    if (partyMemberIndex > fusedPartyMemberIndex) {
      partyMemberIndex--;
    }

    // combine the two mons' held items
    const fusedPartyMemberHeldModifiers = globalScene.findModifiers(
      m => m instanceof PokemonHeldItemModifier && m.pokemonId === pokemon.id,
      true,
    ) as PokemonHeldItemModifier[];
    for (const modifier of fusedPartyMemberHeldModifiers) {
      globalScene.tryTransferHeldItemModifier(modifier, this, false, modifier.getStackCount(), true, true, false);
    }
    globalScene.updateModifiers(true, true);
    globalScene.removePartyMemberModifiers(fusedPartyMemberIndex);
    globalScene.getPlayerParty().splice(fusedPartyMemberIndex, 1)[0];
    const newPartyMemberIndex = globalScene.getPlayerParty().indexOf(this);
    pokemon
      .getMoveset(true)
      .map((m: PokemonMove) =>
        globalScene.phaseManager.unshiftNew("LearnMovePhase", newPartyMemberIndex, m.getMove().id),
      );
    pokemon.destroy();
    this.updateFusionPalette();
  }

  unfuse(): Promise<void> {
    return new Promise(resolve => {
      this.clearFusionSpecies();

      this.updateInfo(true).then(() => resolve());
      this.updateFusionPalette();
    });
  }

  /** Returns a deep copy of this Pokemon's moveset array */
  copyMoveset(): PokemonMove[] {
    const newMoveset: PokemonMove[] = [];
    this.moveset.forEach(move => {
      newMoveset.push(new PokemonMove(move.moveId, 0, move.ppUp, move.maxPpOverride));
    });

    return newMoveset;
  }
}

/** 모드 최종 보스에게 한 번의 피해 판정으로 줄 수 있는 최대 HP 비율. */
const FINAL_BOSS_DAMAGE_CAP_PERCENT = 34;

export class EnemyPokemon extends Pokemon {
  declare protected battleInfo: EnemyBattleInfo;
  public trainerSlot: TrainerSlot;
  public aiType: AiType;
  public bossSegments: number;
  public bossSegmentIndex: number;
  public initialTeamIndex: number;
  /** Per-battle Hard trainer gimmick ownership; retained in session data. */
  public trainerGimmickUsed?: TrainerGimmick;
  /** To indicate if the instance was populated with a dataSource -> e.g. loaded & populated from session data */
  public readonly isPopulatedFromDataSource: boolean;

  constructor(
    species: PokemonSpecies,
    level: number,
    trainerSlot: TrainerSlot,
    boss: boolean,
    shinyLock = false,
    dataSource?: PokemonData,
    skipAutoMoveset = false,
    skipEnemyFusion = false,
  ) {
    super(
      236,
      84,
      species,
      level,
      dataSource?.abilityIndex,
      dataSource?.formIndex,
      dataSource?.gender,
      !shinyLock && dataSource ? dataSource.shiny : false,
      !shinyLock && dataSource ? dataSource.variant : undefined,
      undefined,
      dataSource ? dataSource.nature : undefined,
      dataSource,
      skipEnemyFusion,
      !trainerSlot,
    );

    this.trainerSlot = trainerSlot;
    const savedGimmick = dataSource?.trainerGimmickUsed;
    this.trainerGimmickUsed = isTrainerGimmick(savedGimmick) ? savedGimmick : undefined;
    this.initialTeamIndex = globalScene.currentBattle?.enemyParty.length ?? 0;
    this.isPopulatedFromDataSource = !!dataSource; // if a dataSource is provided, then it was populated from dataSource
    if (boss) {
      this.setBoss(boss, dataSource?.bossSegments);
    }

    if (Overrides.ENEMY_STATUS_OVERRIDE) {
      this.status = new Status(Overrides.ENEMY_STATUS_OVERRIDE, 0, 4);
    }

    if (Overrides.ENEMY_GENDER_OVERRIDE !== null) {
      this.gender = Overrides.ENEMY_GENDER_OVERRIDE;
    }

    const speciesId = this.species.speciesId;

    if (
      speciesId in Overrides.ENEMY_FORM_OVERRIDES
      && Overrides.ENEMY_FORM_OVERRIDES[speciesId] != null
      && this.species.forms[Overrides.ENEMY_FORM_OVERRIDES[speciesId]]
    ) {
      this.formIndex = Overrides.ENEMY_FORM_OVERRIDES[speciesId];
    } else if (globalScene.gameMode.isDaily && globalScene.gameMode.isWaveFinal(globalScene.currentBattle.waveIndex)) {
      const eventBoss = getDailyEventSeedBoss();
      if (eventBoss != null) {
        this.formIndex = eventBoss.formIndex;
      }
    }

    if (!dataSource) {
      const isWildPokemon = !this.hasTrainer() && !(this instanceof MysteryMonster);

      // Only newly generated wild Pokemon roll a passive. The chosen slot is
      // stored on the Pokemon, so loading, switching and catching do not reroll it.
      if (isWildPokemon) {
        this.passiveIndex = this.rollWildPassiveIndex();
      }

      if (isWildPokemon && this.mark !== MarkId.NONE) {
        const quality = globalScene.getMarkQualityBonus();
        if (quality > 0) {
          // Independent seeded stream: do not consume the encounter RNG.
          globalScene.executeWithSeedOffset(
            () => {
              this.mark = upgradeWildMark(this.mark, quality);
            },
            (this.id ^ 0x4d41524b) >>> 0,
            globalScene.waveSeed,
          );
        }
      }

      if (!skipAutoMoveset) {
        this.generateAndPopulateMoveset();
      }

      if (shinyLock || Overrides.ENEMY_SHINY_OVERRIDE === false) {
        this.shiny = false;
      } else {
        this.trySetShiny();
      }

      if (!this.shiny && Overrides.ENEMY_SHINY_OVERRIDE) {
        this.shiny = true;
        this.initShinySparkle();
      }

      if (this.shiny) {
        this.variant = this.generateShinyVariant(isWildPokemon);
        if (Overrides.ENEMY_VARIANT_OVERRIDE !== null) {
          this.variant = Overrides.ENEMY_VARIANT_OVERRIDE;
        }
      }

      this.luck = (this.shiny ? this.variant + 1 : 0) + (this.fusionShiny ? this.fusionVariant + 1 : 0);

      if (this.hasTrainer() && globalScene.currentBattle) {
        const { waveIndex } = globalScene.currentBattle;
        const ivs: number[] = [];
        while (ivs.length < 6) {
          ivs.push(randSeedIntRange(Math.floor(waveIndex / 10), 31));
        }
        this.ivs = ivs;
      }
    }

    // 디 아더 300층 최종보스 레쿠쟈 한정: 에픽 이로치 / 6V 확정.
    // 적 개체에만 적용하며 일반 레쿠쟈, 플레이어의 레쿠쟈, 다른 모드는 변경하지 않습니다.
    if (
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && globalScene.currentBattle?.waveIndex === 300
      && this.species.speciesId === SpeciesId.RAYQUAZA
    ) {
      this.shiny = true;
      this.variant = 2; // Epic shiny
      this.ivs = [31, 31, 31, 31, 31, 31];
      this.luck = 3 + (this.fusionShiny ? this.fusionVariant + 1 : 0);
      this.calculateStats();
      console.log("[THEOTHER_300F_RAYQUAZA_6V_EPIC]", {
        shiny: this.shiny,
        variant: this.variant,
        ivs: this.ivs,
      });
    }

    this.aiType = boss || this.hasTrainer() ? AiType.SMART : AiType.SMART_RANDOM;
  }

  /**
   * Choose one of the species/form's four passive slots, without weighting the
   * first slot multiple times when getPassiveAbility falls back to it.
   */
  private rollWildPassiveIndex(): number {
    const indices: number[] = [];
    const seen = new Set<AbilityId>();

    for (let index = 0; index < 4; index++) {
      const abilityId = this.species.getPassiveAbility(this.formIndex, index);
      if (abilityId === AbilityId.NONE || !allAbilities[abilityId] || seen.has(abilityId)) {
        continue;
      }
      seen.add(abilityId);
      indices.push(index);
    }

    if (indices.length <= 1) {
      return indices[0] ?? 0;
    }

    // Independent deterministic stream: preserve the encounter/shiny/mark RNG.
    let selectedIndex = indices[0];
    globalScene.executeWithSeedOffset(
      () => {
        selectedIndex = indices[randSeedInt(indices.length)];
      },
      (this.id ^ 0x50415353) >>> 0,
      globalScene.waveSeed,
    );
    return selectedIndex;
  }

  initBattleInfo(): void {
    if (!this.battleInfo) {
      this.battleInfo = new EnemyBattleInfo();
      this.battleInfo.initInfo(this);
      this.battleInfo.updateBossSegments(this);
    } else {
      this.battleInfo.updateBossSegments(this);
    }
  }

  /**
   * Set this {@linkcode EnemyPokemon}'s boss status.
   *
   * @param boss - Whether this pokemon should be a boss; default `true`
   * @param bossSegments - Optional amount amount of health bar segments to give;
   * will be generated by {@linkcode BattleScene.getEncounterBossSegments} if omitted
   */
  setBoss(boss = true, bossSegments?: number): void {
    if (!boss) {
      this.bossSegments = 0;
      this.bossSegmentIndex = 0;
      return;
    }

    this.bossSegments =
      bossSegments
      ?? globalScene.getEncounterBossSegments(globalScene.currentBattle.waveIndex, this.level, this.species, true);
    this.bossSegmentIndex = this.bossSegments - 1;
  }

  /**
   * Helper method to apply the custom daily config to this pokemon.
   */
  private applyCustomDailyConfig(): void {
    if (!isDailyEventSeed()) {
      return;
    }

    if (isDailyForcedWaveHiddenAbility() && this.species.abilityHidden) {
      this.abilityIndex = 2;
    }
  }

  /**
   * Helper method to apply the custom daily boss config to this pokemon.
   */
  private applyCustomDailyBossConfig(): void {
    if (!isDailyFinalBoss()) {
      return;
    }

    const bossConfig = getDailyEventSeedBoss();
    if (!bossConfig) {
      return;
    }

    if (bossConfig.formIndex != null) {
      this.formIndex = bossConfig.formIndex;
    }

    if (bossConfig.variant != null) {
      this.shiny = true;
      this.variant = bossConfig.variant;
    }

    if (bossConfig.nature != null) {
      this.setNature(bossConfig.nature);
    }

    if (bossConfig.moveset != null) {
      this.moveset = bossConfig.moveset.map(moveId => new PokemonMove(moveId));
    }
  }

  /**
   * 디 아더 300층 레쿠쟈 최종전의 페이즈별 기술을 확정합니다.
   * 2페이즈 전환을 실제로 수행하는 전투 로직에서 setTheOtherRayquazaPhase(2)를 호출해야 합니다.
   * 일반 레쿠쟈의 레벨업/기술배치는 변경하지 않습니다.
   */
  public theOtherRayquazaPhase: 1 | 2 = 1;

  public setTheOtherRayquazaPhase(phase: 1 | 2): void {
    if (
      globalScene.gameMode.modeId !== GameModes.THEOTHER
      || globalScene.currentBattle?.waveIndex !== 300
      || this.species.speciesId !== SpeciesId.RAYQUAZA
    ) {
      return;
    }
    this.theOtherRayquazaPhase = phase;
    this.generateAndPopulateMoveset();
    console.log("[THEOTHER_RAYQUAZA_PHASE_MOVES]", { phase, moves: this.moveset.map(move => MoveId[move.moveId]) });
  }

  /**
   * 디아더 300층 레쿠쟈 1→2페이즈 전환.
   * 기절시키거나 새 적을 생성하지 않고, 기존 개체의 체력과 배리어를 전부 복구합니다.
   */
  public enterTheOtherRayquazaPhaseTwo(): boolean {
    if (
      globalScene.gameMode.modeId !== GameModes.THEOTHER
      || globalScene.currentBattle?.waveIndex !== 300
      || globalScene.theOther300Stage !== 1
      || this.species.speciesId !== SpeciesId.RAYQUAZA
    ) {
      return false;
    }

    // 먼저 단계를 올려 재진입과 1페이즈 피해 제한을 해제합니다.
    globalScene.theOther300Stage = 2;
    this.setTheOtherRayquazaPhase(2);

    const megaIndex = this.species.forms.findIndex(form => form.formKey === "mega");
    if (megaIndex >= 0) {
      this.formIndex = megaIndex;
      this.generateName();
      this.calculateStats();
    } else {
      console.warn(
        "[THEOTHER_300_MEGA_FORM_NOT_FOUND]",
        this.species.forms.map(form => form.formKey),
      );
    }

    this.hp = this.getMaxHp();
    this.doSetStatus(StatusEffect.NONE);

    // 보스 배리어 전체 복원: 첫 페이즈에서 깨진 체력칸도 다시 표시합니다.
    if (this.bossSegments > 1) {
      this.bossSegmentIndex = this.bossSegments - 1;
    }
    this.battleInfo?.updateBossSegments(this);

    console.log("[THEOTHER_300_PHASE_TWO]", {
      stage: globalScene.theOther300Stage,
      hp: this.hp,
      maxHp: this.getMaxHp(),
      bossSegments: this.bossSegments,
      bossSegmentIndex: this.bossSegmentIndex,
      formIndex: this.formIndex,
    });
    globalScene.phaseManager.queueMessage("레쿠쟈가 진정한 힘을 해방했다!", null, true);

    void this.loadAssets(false)
      .then(() => {
        this.playAnim();
        return this.updateInfo(true);
      })
      .catch(error => console.error("[THEOTHER_300_PHASE_TWO_ASSET_ERROR]", error));
    return true;
  }

  /** 어나더 400층 전용 네크로즈마: 동일 개체의 폼을 갱신하며 파티를 회복하지 않습니다. */
  public setAnotherNecrozmaPhase(stage: 0 | 1 | 2): boolean {
    if (
      globalScene.gameMode.modeId !== GameModes.ANOTHER
      || globalScene.currentBattle?.waveIndex !== 400
      || this.species.speciesId !== SpeciesId.NECROZMA
    ) {
      return false;
    }

    // 2페이즈는 한 번만 추첨하고 같은 개체에서 유지합니다.
    const formKey =
      stage === 0
        ? ""
        : stage === 2
          ? "ultra"
          : this.getFormKey() === "dusk-mane" || this.getFormKey() === "dawn-wings"
            ? this.getFormKey()
            : globalScene.randBattleSeedInt(2) === 0
              ? "dusk-mane"
              : "dawn-wings";
    const formIndex = this.species.forms.findIndex(form => form.formKey === formKey);
    if (formIndex < 0) {
      console.error("[ANOTHER_400_FORM_MISSING]", formKey);
      return false;
    }

    globalScene.another400Stage = stage;
    this.formIndex = formIndex;
    this.shiny = true;
    this.variant = 2 as Variant;
    this.ivs = [31, 31, 31, 31, 31, 31];
    this.generateAndPopulateMoveset();
    this.generateName();
    this.calculateStats();
    this.hp = this.getMaxHp();
    this.doSetStatus(StatusEffect.NONE);
    this.bossSegmentIndex = Math.max(0, this.bossSegments - 1);
    this.battleInfo?.updateBossSegments(this);

    console.log("[ANOTHER_400_STAGE]", { stage, formKey, moves: this.moveset.map(m => MoveId[m.moveId]) });
    if (stage > 0) {
      // 전투가 끝나거나 새 조우로 이동하지 않고, 현재 전투의 메시지 큐를 이용합니다.
      const lines = stage === 1 ? anotherStory.necrozmaPhaseTwo : anotherStory.necrozmaPhaseThree;
      for (const [speaker, message] of lines) {
        globalScene.phaseManager.queueMessage(speaker === "시스템" ? message : `${speaker}: ${message}`, null, true);
      }

      // 기존 Battle.getBgmOverride()는 폼 키를 보고 일식/월식/울트라 BGM을 선택합니다.
      // 따라서 별도의 새 음악 키를 만들지 않고 재선택하기만 하면 됩니다.
      globalScene.playBgm(undefined, true);

      // 일반 플레이어용 FormChangePhase를 호출하지 않습니다.
      // 해당 Phase는 PlayerPokemon 전용이며 전투 도중의 보스 전환에 적합하지 않습니다.
      // 짧은 빛 효과와 알파 펄스만 적용하고 실제 폼 스프라이트는 loadAssets에서 갱신합니다.
      const camera = globalScene.cameras?.main;
      if (camera) {
        if (stage === 2) {
          camera.flash(550, 255, 250, 210);
        } else {
          camera.flash(380, 210, 225, 255);
        }
      }
      globalScene.tweens.add({
        targets: this,
        alpha: { from: 0.35, to: 1 },
        duration: 180,
        repeat: 2,
        yoyo: true,
        onComplete: () => this.setAlpha(1),
      });
      console.log("[ANOTHER_400_TRANSITION_VISUAL]", { stage, formKey });
    }
    void this.loadAssets(false)
      .then(() => {
        this.playAnim();
        return this.updateInfo(true);
      })
      .catch(error => console.error("[ANOTHER_400_ASSET_ERROR]", error));
    return true;
  }

  generateAndPopulateMoveset(formIndex?: number): void {
    switch (true) {
      case this.species.speciesId === SpeciesId.NECROZMA
        && globalScene.gameMode.modeId === GameModes.ANOTHER
        && globalScene.currentBattle?.waveIndex === 400: {
        const stage = globalScene.another400Stage;
        const moves =
          stage === 0
            ? [MoveId.PHOTON_GEYSER, MoveId.PRISMATIC_LASER, MoveId.POWER_GEM, MoveId.SHADOW_BALL]
            : stage === 2
              ? [
                  MoveId.LIGHT_THAT_BURNS_THE_SKY,
                  MoveId.CLANGOROUS_SOULBLAZE,
                  MoveId.MENACING_MOONRAZE_MAELSTROM,
                  MoveId.ALL_OUT_PUMMELING,
                ]
              : this.getFormKey() === "dusk-mane"
                ? [MoveId.PHOTON_GEYSER, MoveId.SEARING_SUNRAZE_SMASH, MoveId.TECTONIC_RAGE, MoveId.ALL_OUT_PUMMELING]
                : [
                    MoveId.PHOTON_GEYSER,
                    MoveId.MENACING_MOONRAZE_MAELSTROM,
                    MoveId.ALL_OUT_PUMMELING,
                    MoveId.TWINKLE_TACKLE,
                  ];
        this.moveset = moves.map(moveId => new PokemonMove(moveId));
        break;
      }
      case this.species.speciesId === SpeciesId.RAYQUAZA
        && globalScene.gameMode.modeId === GameModes.THEOTHER
        && globalScene.currentBattle?.waveIndex === 300:
        this.moveset = (
          this.theOtherRayquazaPhase === 2
            ? [MoveId.DRAGON_ASCENT, MoveId.DRAGON_IMPACT, MoveId.FREEZE_TORNADO, MoveId.GROUND_STREAM]
            : [MoveId.MAX_AIRSTREAM, MoveId.DRAGON_STREAM, MoveId.ORIGIN_PULSE, MoveId.PRECIPICE_BLADES]
        ).map(moveId => new PokemonMove(moveId));
        break;
      case this.species.speciesId === SpeciesId.SMEARGLE:
        this.moveset = [
          new PokemonMove(MoveId.SKETCH),
          new PokemonMove(MoveId.SKETCH),
          new PokemonMove(MoveId.SKETCH),
          new PokemonMove(MoveId.SKETCH),
        ];
        break;
      // Only Classic's scripted End boss has a fixed moveset (including the extended Classic final wave).
      case this.species.speciesId === SpeciesId.ETERNATUS
        && globalScene.gameMode.modeId === GameModes.CLASSIC
        && globalScene.arena.biomeType === BiomeId.END
        && (globalScene.currentBattle?.battleSpec === BattleSpec.FINAL_BOSS
          || (globalScene.currentBattle != null
            && globalScene.gameMode.isWaveFinal(globalScene.currentBattle.waveIndex))):
        this.moveset = (formIndex !== undefined ? formIndex : this.formIndex)
          ? [
              new PokemonMove(MoveId.DYNAMAX_CANNON),
              new PokemonMove(MoveId.CROSS_POISON),
              new PokemonMove(MoveId.FLAMETHROWER),
              new PokemonMove(MoveId.RECOVER, 0, -4),
            ]
          : [
              new PokemonMove(MoveId.ETERNABEAM),
              new PokemonMove(MoveId.SLUDGE_BOMB),
              new PokemonMove(MoveId.FLAMETHROWER),
              new PokemonMove(MoveId.COSMIC_POWER),
            ];
        if (globalScene.gameMode.hasChallenge(Challenges.INVERSE_BATTLE)) {
          this.moveset[2] = new PokemonMove(MoveId.THUNDERBOLT);
        }
        break;
      default:
        super.generateAndPopulateMoveset();
        break;
    }
  }

  /**
   * Determines the move this Pokemon will use on the next turn, as well as
   * the Pokemon the move will target.
   * @returns this Pokemon's next move in the format {move, moveTargets}
   */
  // TODO: split this up and move it elsewhere
  getNextMove(): TurnMove {
    // If this Pokemon has a usable move already queued, return it,
    // removing all unusable moves before it in the queue.
    const moveQueue = this.getMoveQueue();
    for (const [i, queuedMove] of moveQueue.entries()) {
      const movesetMove = this.getMoveset().find(m => m.moveId === queuedMove.move);
      // If the queued move was called indirectly, ignore all PP and usability checks.
      // Otherwise, ensure that the move being used is actually usable & in our moveset.
      // TODO: What should happen if a pokemon forgets a charging move mid-use?
      if (
        !allMoves[queuedMove.move]?.isBlockedByBattleAddict(this)
        && canSelectTrainerMove(this, queuedMove.move)
        && (isVirtual(queuedMove.useMode) || movesetMove?.isUsable(this, isIgnorePP(queuedMove.useMode))?.[0])
      ) {
        moveQueue.splice(0, i); // TODO: This should not be done here
        return queuedMove;
      }
    }

    // We went through the entire queue without a match; clear the entire thing.
    this.summonData.moveQueue = [];

    // Filter out any moves this Pokemon cannot use
    const movePool = this.getMoveset().filter(
      m => !!allMoves[m.moveId] && !allMoves[m.moveId].isBlockedByBattleAddict(this)
        && canSelectTrainerMove(this, m.moveId) && m.isUsable(this, false, true)[0],
    );
    // If no moves are left, use Struggle. Otherwise, continue with move selection
    if (movePool.length > 0) {
      // If there's only 1 move in the move pool, use it.
      if (movePool.length === 1 && this.aiType === AiType.RANDOM) {
        return {
          move: movePool[0].moveId,
          targets: this.getNextTargets(movePool[0].moveId),
          useMode: MoveUseMode.NORMAL,
        };
      }
      // If a move is forced because of Encore, use it.
      // Said moves are executed normally
      const encoreTag = this.getTag(EncoreTag) as EncoreTag;
      if (encoreTag) {
        const encoreMove = movePool.find(m => m.moveId === encoreTag.moveId);
        if (encoreMove) {
          return {
            move: encoreMove.moveId,
            targets: this.getNextTargets(encoreMove.moveId),
            useMode: MoveUseMode.NORMAL,
          };
        }
      }
      switch (this.aiType) {
        // No enemy should spawn with this AI type in-game
        case AiType.RANDOM: {
          const moveId = movePool[globalScene.randBattleSeedInt(movePool.length)].moveId;
          return { move: moveId, targets: this.getNextTargets(moveId), useMode: MoveUseMode.NORMAL };
        }
        case AiType.SMART_RANDOM:
        case AiType.SMART:
          return this.selectSmartAiMove(movePool);
      }
    }

    // No moves left means struggle
    return {
      move: MoveId.STRUGGLE,
      targets: this.getNextTargets(MoveId.STRUGGLE),
      // Struggle is a normal turn action; its PP exemption lives in MovePhase.
      useMode: MoveUseMode.NORMAL,
    };
  }

  /**
   * Score a move and its actual target(s) together. Never use the player's
   * selected command to decide whether a conditional attack will succeed.
   */
  private selectSmartAiMove(movePool: PokemonMove[]): TurnMove {
    const candidates: { move: MoveId; targets: BattlerIndex[]; score: number }[] = [];
    const field = globalScene.getField(true);
    const difficulty = globalScene.gameMode.difficulty;
    const strict = this.aiType === AiType.SMART
      && (difficulty === GameDifficulty.HARD || difficulty === GameDifficulty.EXTREME);

    for (const pokemonMove of movePool) {
      const move = pokemonMove.getMove();
      const targetSet = getMoveTargets(this, move.id);
      const targets = targetSet.targets;
      if (targets.includes(BattlerIndex.ATTACKER)) {
        // Counter-like moves choose their actual attacker during execution.
        candidates.push({ move: move.id, targets: [BattlerIndex.ATTACKER], score: 3 });
        continue;
      }
      const ratings: { index: BattlerIndex; effect: number; user: number }[] = [];
      // These moves inspect the player's submitted command in their condition/power callback.
      const prediction = [MoveId.SUCKER_PUNCH, MoveId.UPPER_HAND, MoveId.THUNDERCLAP, MoveId.ME_FIRST, MoveId.PAYBACK]
        .includes(move.id);
      const accuracy = move.accuracy === -1 ? 1 : Math.max(0, Math.min(1, move.accuracy / 100));
      const delayed = move.isChargingMove() || move.hasAttr("RechargeAttr") || move.hasAttr("DelayedAttackAttr");

      for (const index of targets) {
        const target = field.find(p => p?.getBattlerIndex() === index);
        if (!target) {
          continue;
        }
        const ally = target.isPlayer() === this.isPlayer();
        const terrain = globalScene.arena.terrain?.terrainType;
        if (!this.isMysteryMonster()
          && ((terrain === TerrainType.MISTY && (isPureStatusInfliction(move) || move.id === MoveId.REST))
            || (terrain === TerrainType.ELECTRIC && (isPureSleepInfliction(move) || move.id === MoveId.REST)))
          && target.isGrounded?.()) {
          ratings.push({ index, effect: targetSet.multiple ? 0 : -100, user: 0 });
          continue;
        }
        if (!prediction && !move.applyConditions(this, target, move)) {
          // Failure against one member doesn't invalidate a spread attack against the others.
          ratings.push({ index, effect: targetSet.multiple ? 0 : -100, user: 0 });
          continue;
        }

        // Do not call command-dependent benefit/power callbacks during move selection.
        let userScore = prediction ? 0 : move.getUserBenefitScore(this, target, move);
        let effect = prediction
          ? (ally ? -1 : 1) * (move.id === MoveId.ME_FIRST ? 8 : Math.max(0, move.power) / 5) * 0.6
          : move.getTargetBenefitScore(this, target, move) * (ally ? 1 : -1);

        if (move.category !== MoveCategory.STATUS) {
          const effectiveness = target.getMoveEffectiveness(
            this, move, !ally && !target.waveData.abilityRevealed, true, undefined, true,
          );
          if (effectiveness === 0) {
            ratings.push({ index, effect: ally || targetSet.multiple ? 0 : -50, user: 0 });
            continue;
          }

          // Ally damage is a cost, not a reward. An immunity costs nothing.
          effect *= effectiveness;
          if (this.isOfType(move.type)) {
            effect *= 1.5;
          }
          if (ally) {
            effect = Math.max(-100, Math.min(30, effect));
          } else if (!prediction && !delayed && move.id !== MoveId.BIDE
            && !move.hasAttr("FixedDamageAttr") && !move.hasAttr("OneHitKOAttr")
            && !move.hasAttr("VariablePowerAttr") && move.moveTarget !== MoveTarget.RANDOM_NEAR_ENEMY) {
            const isCritical = move.hasAttr("CritOnlyAttr") || !!this.getTag(BattlerTagType.ALWAYS_CRIT);
            const result = target.getAttackDamage({
              source: this,
              move,
              simulated: true,
              effectiveness,
              ignoreAbility: !target.waveData.abilityRevealed,
              ignoreAllyAbility: !target.getAlly()?.waveData.abilityRevealed,
              isCritical,
            });
            const damage = Number.isFinite(result.damage) ? Math.max(0, result.damage) : 0;
            const hp = Math.max(1, target.hp);
            // Simulated damage uses the maximum random damage roll. Use a conservative estimate for a KO.
            const ratio = Math.min(1.5, damage * 0.925 / hp);
            const reliableKo = damage * 0.85 >= hp;
            effect = Math.max(-30, Math.min(30, effect)) * 0.5
              + ratio * 28 * accuracy
              + (reliableKo ? 30 * accuracy : 0);
            if (reliableKo && move.priority > 0) {
              effect += 8 * accuracy;
            }
            if (result.cancelled || damage <= 0) {
              effect = -30;
            }
          } else if (!ally && delayed) {
            effect *= 0.65;
          }
        } else {
          // Preserve move-specific status scores; avoid wasting pure status moves at full HP/max stages.
          if (move.hasAttr("HealAttr") && move.getAttrs("HealAttr").every(attr =>
            (attr.selfTarget ? this : target).isFullHp(),
          )) {
            effect -= 12;
          }
          if (move.hasAttr("ProtectAttr") && this.getLastXMoves(1)[0]?.move === move.id) {
            userScore -= 8;
          }
          if (effect > 0) {
            effect *= accuracy;
          }
        }
        ratings.push({
          index,
          effect: Number.isFinite(effect) ? effect : -100,
          user: Number.isFinite(userScore) ? userScore : 0,
        });
      }

      if (ratings.length === 0) {
        // No valid target e.g. ally-only move when alone.
        continue;
      }
      if (targetSet.multiple) {
        const userScore = ratings.reduce((sum, rating) => sum + rating.user, 0) / ratings.length;
        const effect = ratings.reduce((sum, rating) => sum + rating.effect, 0);
        // Status field effects should not be rewarded repeatedly just because the field is crowded.
        candidates.push({
          move: move.id,
          targets: ratings.map(rating => rating.index),
          score: userScore + (move.category === MoveCategory.STATUS ? effect / ratings.length : effect),
        });
      } else {
        const best = ratings.reduce((a, b) => a.effect + a.user >= b.effect + b.user ? a : b);
        candidates.push({ move: move.id, targets: [best.index], score: best.effect + best.user });
      }
    }

    if (!candidates.length) {
      // Retain the original legal-move fallback; don't use Struggle just because every move may fail.
      const move = movePool[0].moveId;
      return { move, targets: this.getNextTargets(move), useMode: MoveUseMode.NORMAL };
    }
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    let chosen = best;
    if (best.score > 0) {
      // Wild Pokemon retain meaningful variation. Smart trainers rarely select a much weaker move.
      const minimum = this.aiType === AiType.SMART_RANDOM ? 0.25 : strict ? 0.9 : 0.7;
      const alternatives = candidates.filter(candidate => candidate.score > 0 && candidate.score >= best.score * minimum);
      let rank = 0;
      const advanceChance = this.aiType === AiType.SMART_RANDOM ? 38 : strict ? 12 : 25;
      while (rank < alternatives.length - 1 && globalScene.randBattleSeedInt(100) < advanceChance) {
        rank++;
      }
      chosen = alternatives[rank];
    }
    return { move: chosen.move, targets: chosen.targets, useMode: MoveUseMode.NORMAL };
  }

  /**
   * Determines the Pokemon the given move would target if used by this Pokemon
   * @param moveId {@linkcode MoveId} The move to be used
   * @returns The indexes of the Pokemon the given move would target
   */
  getNextTargets(moveId: MoveId): BattlerIndex[] {
    const moveTargets = getMoveTargets(this, moveId);
    const targets = globalScene.getField(true).filter(p => moveTargets.targets.indexOf(p.getBattlerIndex()) > -1);
    // If the move is multi-target, return all targets' indexes
    if (moveTargets.multiple) {
      return targets.map(p => p.getBattlerIndex());
    }

    const move = allMoves[moveId];

    /**
     * Get the move's target benefit score against each potential target.
     * For allies, this score is multiplied by -1.
     */
    const benefitScores = targets.map(p => [
      p.getBattlerIndex(),
      move.getTargetBenefitScore(this, p, move) * (p.isPlayer() === this.isPlayer() ? 1 : -1),
    ]);

    const sortedBenefitScores = benefitScores.slice(0);
    sortedBenefitScores.sort((a, b) => {
      const scoreA = a[1];
      const scoreB = b[1];
      return scoreA < scoreB ? 1 : scoreA > scoreB ? -1 : 0;
    });

    if (sortedBenefitScores.length === 0) {
      // Set target to BattlerIndex.ATTACKER when using a counter move
      // This is the same as when the player does so
      if (move.hasAttr("CounterDamageAttr")) {
        return [BattlerIndex.ATTACKER];
      }

      return [];
    }

    let targetWeights = sortedBenefitScores.map(s => s[1]);
    const lowestWeight = targetWeights[targetWeights.length - 1];

    // If the lowest target weight (i.e. benefit score) is negative, add abs(lowestWeight) to all target weights
    if (lowestWeight < 1) {
      for (let w = 0; w < targetWeights.length; w++) {
        targetWeights[w] += Math.abs(lowestWeight - 1);
      }
    }

    // Remove any targets whose weights are less than half the max of the target weights from consideration
    const benefitCutoffIndex = targetWeights.findIndex(s => s < targetWeights[0] / 2);
    if (benefitCutoffIndex > -1) {
      targetWeights = targetWeights.slice(0, benefitCutoffIndex);
    }

    const thresholds: number[] = [];
    let totalWeight = 0;
    targetWeights.reduce((total: number, w: number) => {
      total += w;
      thresholds.push(total);
      totalWeight = total;
      return total;
    }, 0);

    /**
     * Generate a random number from 0 to (totalWeight-1),
     * then select the first target whose cumulative weight (with all previous targets' weights)
     * is greater than that random number.
     */
    const randValue = globalScene.randBattleSeedInt(totalWeight);
    let targetIndex = 0;

    thresholds.every((t, i) => {
      if (randValue >= t) {
        return true;
      }

      targetIndex = i;
      return false;
    });

    return [sortedBenefitScores[targetIndex][0]];
  }

  override isPlayer(): this is PlayerPokemon {
    return false;
  }

  override isEnemy(): this is EnemyPokemon {
    return true;
  }

  override hasTrainer(): boolean {
    return !!this.trainerSlot;
  }

  override isBoss(): boolean {
    return !!this.bossSegments;
  }

  getBossSegmentIndex(): number {
    const segments = (this as EnemyPokemon).bossSegments;
    const segmentSize = this.getMaxHp() / segments;
    for (let s = segments - 1; s > 0; s--) {
      const hpThreshold = Math.round(segmentSize * s);
      if (this.hp > hpThreshold) {
        return s;
      }
    }

    return 0;
  }

  damage(damage: number, ignoreSegments = false, preventEndure = false, ignoreFaintPhase = false): number {
    if (monsterHouseManager.isLockedBoss(this) || this.isFainted()) {
      return 0;
    }

    // 각 유한 모드의 최종 야생 보스: 미스터리타임과 동일한 1회 피해 상한 방식.
    // 모드의 최종 층 판정을 사용하므로 클래식의 변경된 최종 층과
    // 제네시스의 미스터리몬스터 보스도 포함된다. 일반 보스와 엔들리스는 제외한다.
    const { currentBattle, gameMode } = globalScene;
    if (
      this.isBoss()
      && !this.hasTrainer()
      && currentBattle
      && !gameMode.isEndless
      && gameMode.isWaveFinal(currentBattle.waveIndex)
      && !(currentBattle as typeof currentBattle & { isPracticeBattle?: boolean }).isPracticeBattle
      && !currentBattle.isBattleMysteryEncounter()
      && !monsterHouseManager.isActive()
    ) {
      // 배리어 계산 및 페이즈 전환보다 먼저 적용하여 ignoreSegments 공격도 상한을 지킨다.
      damage = Math.min(damage, Math.ceil(this.getMaxHp() * FINAL_BOSS_DAMAGE_CAP_PERCENT / 100));
    }

    let clearedBossSegmentIndex = this.isBoss() ? this.bossSegmentIndex + 1 : 0;

    if (this.isBoss() && !ignoreSegments) {
      const segmentSize = this.getMaxHp() / this.bossSegments;
      for (let s = this.bossSegmentIndex; s > 0; s--) {
        const hpThreshold = segmentSize * s;
        const roundedHpThreshold = Math.round(hpThreshold);
        if (this.hp >= roundedHpThreshold) {
          if (this.hp - damage <= roundedHpThreshold) {
            const hpRemainder = this.hp - roundedHpThreshold;
            let segmentsBypassed = 0;
            while (
              segmentsBypassed < this.bossSegmentIndex
              && this.canBypassBossSegments(segmentsBypassed + 1)
              && damage - hpRemainder >= Math.round(segmentSize * Math.pow(2, segmentsBypassed + 1))
            ) {
              segmentsBypassed++;
              //console.log('damage', damage, 'segment', segmentsBypassed + 1, 'segment size', segmentSize, 'damage needed', Math.round(segmentSize * Math.pow(2, segmentsBypassed + 1)));
            }

            damage = toDmgValue(this.hp - hpThreshold + segmentSize * segmentsBypassed);
            clearedBossSegmentIndex = s - segmentsBypassed;
          }
          break;
        }
      }
    }

    switch (globalScene.currentBattle.battleSpec) {
      case BattleSpec.FINAL_BOSS:
        if (!this.formIndex && this.bossSegmentIndex < 1) {
          damage = Math.min(damage, this.hp - 1);
        }
    }

    // 디아더 300층 레쿠쟈 1페이즈: 마지막 체력칸 1개가 남는
    // 경계에서 피해를 멈추고, 일반 기절 처리 대신 2페이즈로 전환합니다.
    const theOtherRayquazaFirstPhase =
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && globalScene.currentBattle?.waveIndex === 300
      && globalScene.theOther300Stage === 1
      && this.species.speciesId === SpeciesId.RAYQUAZA
      && this.isBoss()
      && this.bossSegments > 1;
    const finalSegmentHp = theOtherRayquazaFirstPhase
      ? Math.max(1, Math.round(this.getMaxHp() / this.bossSegments))
      : 0;
    if (theOtherRayquazaFirstPhase) {
      damage = Math.min(damage, Math.max(0, this.hp - finalSegmentHp));
    }

    // 어나더 400층: 보스가 기절하기 직전 단계 전환. 이 구간에서는 BattleEndPhase가 발동하지 않습니다.
    const anotherNecrozmaTransition =
      globalScene.gameMode.modeId === GameModes.ANOTHER
      && globalScene.currentBattle?.waveIndex === 400
      && globalScene.another400Stage < 2
      && this.species.speciesId === SpeciesId.NECROZMA
      && this.isBoss();
    const anotherThreshold = anotherNecrozmaTransition
      ? Math.max(1, Math.round(this.getMaxHp() / Math.max(1, this.bossSegments)))
      : 0;
    if (anotherNecrozmaTransition) {
      damage = Math.min(damage, Math.max(0, this.hp - anotherThreshold));
    }

    const ret = super.damage(damage, ignoreSegments, preventEndure, ignoreFaintPhase);

    if (anotherNecrozmaTransition && this.hp <= anotherThreshold) {
      this.setAnotherNecrozmaPhase((globalScene.another400Stage + 1) as 1 | 2);
      return ret;
    }

    // 배리어를 전부 회복하는 동안 일반 데미지 처리/기절 분기를 거치지 않습니다.
    if (theOtherRayquazaFirstPhase && this.hp <= finalSegmentHp) {
      this.enterTheOtherRayquazaPhaseTwo();
      return ret;
    }

    if (this.isBoss()) {
      if (ignoreSegments) {
        const segmentSize = this.getMaxHp() / this.bossSegments;
        clearedBossSegmentIndex = Math.ceil(this.hp / segmentSize);
      }
      if (clearedBossSegmentIndex <= this.bossSegmentIndex) {
        this.handleBossSegmentCleared(clearedBossSegmentIndex);
      }
      this.battleInfo.updateBossSegments(this);
    }

    return ret;
  }

  canBypassBossSegments(segmentCount = 1): boolean {
    if (
      globalScene.currentBattle.battleSpec === BattleSpec.FINAL_BOSS
      && !this.formIndex
      && this.bossSegmentIndex - segmentCount < 1
    ) {
      return false;
    }

    return true;
  }

  /**
   * Go through a boss' health segments and give stats boosts for each newly cleared segment
   * The base boost is 1 to a random stat that's not already maxed out per broken shield
   * For Pokemon with 3 health segments or more, breaking the last shield gives +2 instead
   * For Pokemon with 5 health segments or more, breaking the last two shields give +2 each
   * @param segmentIndex index of the segment to get down to (0 = no shield left, 1 = 1 shield left, etc.)
   */
  handleBossSegmentCleared(segmentIndex: number): void {
    while (this.bossSegmentIndex > 0 && segmentIndex - 1 < this.bossSegmentIndex) {
      // Filter out already maxed out stat stages and weigh the rest based on existing stats
      const leftoverStats = EFFECTIVE_STATS.filter((s: EffectiveStat) => this.getStatStage(s) < 6);
      const statWeights = leftoverStats.map((s: EffectiveStat) => this.getStat(s, false));

      let boostedStat: EffectiveStat;
      const statThresholds: number[] = [];
      let totalWeight = 0;

      for (const i in statWeights) {
        totalWeight += statWeights[i];
        statThresholds.push(totalWeight);
      }

      // Pick a random stat from the leftover stats to increase its stages
      const randInt = randSeedInt(totalWeight);
      for (const i in statThresholds) {
        if (randInt < statThresholds[i]) {
          boostedStat = leftoverStats[i];
          break;
        }
      }

      let stages = 1;

      // increase the boost if the boss has at least 3 segments and we passed last shield
      if (this.bossSegments >= 3 && this.bossSegmentIndex === 1) {
        stages++;
      }
      // increase the boost if the boss has at least 5 segments and we passed the second to last shield
      if (this.bossSegments >= 5 && this.bossSegmentIndex === 2) {
        stages++;
      }

      globalScene.phaseManager.unshiftNew(
        "StatStageChangePhase",
        this.getBattlerIndex(),
        true,
        [boostedStat!],
        stages,
        true,
        true,
      );
      this.bossSegmentIndex--;
    }
  }

  getFieldIndex(): number {
    return globalScene.getEnemyField().indexOf(this);
  }

  getBattlerIndex(): BattlerIndex {
    return BattlerIndex.ENEMY + this.getFieldIndex();
  }

  /**
   * Add a new pokemon to the player's party (at `slotIndex` if set).
   * The new pokemon's visibility will be set to `false`.
   * @param pokeballType the type of pokeball the pokemon was caught with
   * @param slotIndex an optional index to place the pokemon in the party
   * @returns the pokemon that was added or null if the pokemon could not be added
   */
  addToParty(pokeballType: PokeballType, slotIndex = -1) {
    const party = globalScene.getPlayerParty();
    let ret: PlayerPokemon | null = null;

    if (party.length < PLAYER_PARTY_MAX_SIZE) {
      this.pokeball = pokeballType;
      this.metLevel = this.level;
      this.metBiome = globalScene.arena.biomeType;
      this.metWave = globalScene.currentBattle.waveIndex;
      this.metSpecies = this.species.speciesId;
      const newPokemon = globalScene.addPlayerPokemon(
        this.species,
        this.level,
        this.abilityIndex,
        this.formIndex,
        this.gender,
        this.shiny,
        this.variant,
        this.ivs,
        this.nature,
        this,
      );

      if (isBetween(slotIndex, 0, PLAYER_PARTY_MAX_SIZE - 1)) {
        party.splice(slotIndex, 0, newPokemon);
      } else {
        party.push(newPokemon);
      }

      // Hide the Pokemon since it is not on the field
      newPokemon.setVisible(false);

      ret = newPokemon;
      globalScene.triggerPokemonFormChange(newPokemon, SpeciesFormChangeActiveTrigger, true);
    }

    return ret;
  }

  /**
   * Show or hide the type effectiveness multiplier window
   * Passing undefined will hide the window
   */
  updateEffectiveness(effectiveness?: string) {
    this.battleInfo.updateEffectiveness(effectiveness);
  }

  toggleFlyout(visible: boolean): void {
    this.battleInfo.toggleFlyout(visible);
  }
}

export class MysteryMonster extends EnemyPokemon {
  public mysterySpecies: MysteryMonsterSpecies;

  constructor(
    mysterySpecies: MysteryMonsterSpecies,
    level: number,
    trainerSlot: TrainerSlot,
    boss = false,
    dataSource?: PokemonData,
  ) {
    /*
     * 현재 Pokemon / EnemyPokemon 구조가 PokemonSpecies를 필수로 요구하므로
     * 임시 전투용 껍데기로 메타몽을 사용한다.
     *
     * 실제 이름, 타입, 종족값, 특성, 기술은
     * 아래에서 MysteryMonsterSpecies 데이터로 덮어쓴다.
     */
    // 미스터리타임 보스 레벨 보정: 기존 조우 레벨 기준.
    // 세션 복원 시에는 이미 보정된 저장 레벨을 사용하므로 중복 적용하지 않는다.
    const levelMultiplier = boss && !dataSource
      ? mysterySpecies.id === MysteryMonsterId.ABYSTERY ? 2
        : mysterySpecies.id === MysteryMonsterId.ENIGMARIS ? 1.5
          : 1
      : 1;
    const boostedLevel = levelMultiplier === 1 ? level : Math.floor(level * levelMultiplier);
    // Tier bonus remains meaningful below the cap, but cannot exceed it.
    // Never change an already saved monster's level on restoration.
    const maximumLevel = !dataSource ? globalScene.currentBattle?.getAdaptiveEnemyLevelCeiling() : undefined;
    const encounterLevel = maximumLevel === undefined ? boostedLevel : Math.min(boostedLevel, maximumLevel);

    super(getPokemonSpecies(SpeciesId.DITTO), encounterLevel, trainerSlot, boss, true, dataSource, true, true);

    this.mysterySpecies = mysterySpecies;
    this.mysteryMonster = true;

    // 미스터리몬스터는 성별 없음
    this.gender = Gender.GENDERLESS;

    // 이로치 시스템 미사용
    this.shiny = false;
    this.variant = 0;

    // 융합 개체가 아님
    this.fusionSpecies = null;
    this.fusionMark = MarkId.NONE;
    this.fusionMarkLuck = 0;

    // 미스터리몬스터 고유 종족값
    this.customBaseStats = [...mysterySpecies.baseStats];

    // 모든 미스터리몬스터는 단일 미스터리 타입
    this.customPokemonData.types = [PokemonType.MYSTERY];

    // 고유 특성
    this.abilityIndex = 0;
    this.customPokemonData.ability = mysterySpecies.ability1;

    // 미스터리몬스터 전용 기술표 적용
    if (!dataSource) {
      this.generateMysteryMoveset();
    }

    this.calculateStats();

    if (!dataSource) {
      this.hp = this.getMaxHp();
    } else {
      this.hp = Math.min(dataSource.hp, this.getMaxHp());
    }

    // 임시 PokémonSpecies 이름 대신 진짜 이름 사용
    this.name = mysterySpecies.name;
  }

  /** 미스터리몬스터 공통 HP 기반 폼체인지. 현재 종족 ID가 전환 단계를 결정한다. */
  public override damage(
    damage: number,
    ignoreSegments = false,
    preventEndure = false,
    ignoreFaintPhase = false,
  ): number {
    if (monsterHouseManager.isLockedBoss(this) || this.isFainted()) {
      return 0;
    }

    const nextForm = getMysteryMonsterNextForm(this.mysterySpecies.id);
    const thresholdHp = nextForm ? Math.max(1, Math.floor(this.getMaxHp() * nextForm.threshold)) : 0;

    // 폼체인지 자체로 피해를 제한하지 않는다. 기존 배리어/버티기 판정은 상위 damage에서 처리한다.
    // 미스터리타임 보스: 단계별 1회 피해 상한
    const capRates: Partial<Record<MysteryMonsterId, number>> = {
      [MysteryMonsterId.DEMONSTERY]: 0.34,
      [MysteryMonsterId.ENIGMARIS]: 0.25,
      [MysteryMonsterId.ABYSTERY]: 0.17,
    };
    const capRate = capRates[this.mysterySpecies.id];
    if (capRate) {
      damage = Math.min(damage, Math.ceil(this.getMaxHp() * capRate));
    }

    const applied = super.damage(damage, ignoreSegments, preventEndure, ignoreFaintPhase);

    if (nextForm && !this.isFainted() && this.hp <= thresholdHp) {
      const isTheOther = globalScene.gameMode.modeId === GameModes.THEOTHER;
      // 8층 로보키드 폭주형 전환: 피해 애니메이션 종료 후 전용 대사를 1회 출력.
      if (
        isTheOther
        && globalScene.currentBattle?.waveIndex === 8
        && this.mysterySpecies.id === MysteryMonsterId.ROBOKID
      ) {
        (this as any).theOtherRobokidBerserkDialoguePending = true;
      }
      // 195층 25% 폭주 컷신 역시 피해 애니메이션 종료 후 1회 출력.
      if (
        isTheOther
        && globalScene.currentBattle?.waveIndex === 195
        && this.mysterySpecies.id === MysteryMonsterId.MNO248
      ) {
        (this as any).theOtherMno248BerserkDialoguePending = true;
      }
      // 145층 50% 변신 컷신은 피해 애니메이션이 끝난 뒤 1회 출력.
      if (
        isTheOther
        && globalScene.currentBattle?.waveIndex === 145
        && this.mysterySpecies.id === MysteryMonsterId.MFO
      ) {
        (this as any).theOtherMno248TransformDialoguePending = true;
      }
      const oldMaxHp = this.getMaxHp();
      const remainingRate = this.hp / Math.max(1, oldMaxHp);
      const previousName = this.name;
      const nextSpecies = getMysteryMonster(nextForm.id);
      this.mysterySpecies = nextSpecies;
      this.customBaseStats = [...nextSpecies.baseStats];
      this.customPokemonData.ability = nextSpecies.ability1;
      this.customPokemonData.types = [PokemonType.MYSTERY];
      this.name = nextSpecies.name;
      this.calculateStats();
      this.hp = Math.max(1, Math.min(this.getMaxHp(), Math.round(this.getMaxHp() * remainingRate)));
      this.generateMysteryMoveset();
      this.updateInfo(true);
      void this.loadAssets().catch(error => console.warn("[MYSTERY_FORM_ASSET]", error));
      console.log("[MYSTERY_FORM_CHANGE]", {
        wave: globalScene.currentBattle?.waveIndex,
        from: previousName,
        to: nextSpecies.name,
        hp: this.hp,
        maxHp: this.getMaxHp(),
      });
    }
    return applied;
  }

  public override isMysteryMonster(): boolean {
    return true;
  }

  public override init(): void {
    super.init();

    if (this.mysterySpecies.spriteKey === "demonstery") {
      const sprite = this.getSprite();
      const tintSprite = this.getTintSprite();

      sprite.setOrigin(0.5, 0.84);
      tintSprite?.setOrigin(0.5, 0.84);
    }
  }

  public override getCustomSpriteKey(): string | null {
    return `mystery__${this.mysterySpecies.spriteKey}`;
  }

  public override async loadAssets(ignoreOverride = true, _useIllusion = false): Promise<void> {
    await loadMoveAnimations(this.getMoveset().map(m => m.getMove().id));

    const battleSpriteKey = this.getBattleSpriteKey(false, ignoreOverride);

    const spriteKey = this.mysterySpecies.spriteKey;

    globalScene.load.atlas(
      battleSpriteKey,
      `images/mystery-monster/${spriteKey}.png`,
      `images/mystery-monster/${spriteKey}.json`,
    );

    const waitOnLoadPromise = new Promise<void>(resolve =>
      globalScene.load.once(Phaser.Loader.Events.COMPLETE, resolve),
    );

    if (!globalScene.load.isLoading()) {
      globalScene.load.start();
    }

    await waitOnLoadPromise;
    // M4A/MP3 share one stable cry key; failed audio does not block the battle.
    await this.mysterySpecies.loadCry();

    const isRankedMysteryTimeMonster =
      this.mysterySpecies.id === MysteryMonsterId.ENIGMIAN
      || this.mysterySpecies.id === MysteryMonsterId.ENIGMARIS
      || this.mysterySpecies.id === MysteryMonsterId.OBLIVION
      || this.mysterySpecies.id === MysteryMonsterId.ABYSTERY;

    // The four new atlases have their own frame counts. Read the actual names,
    // leaving existing story/Rank 1 monster animation behavior unchanged.
    const actualFrameNames = isRankedMysteryTimeMonster && globalScene.textures.exists(battleSpriteKey)
      ? globalScene.textures.get(battleSpriteKey).getFrameNames()
        .filter(name => name !== "__BASE")
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      : [];

    const battleFrameNames = actualFrameNames.length
      ? actualFrameNames.map(frame => ({ key: battleSpriteKey, frame }))
      : globalScene.anims.generateFrameNames(battleSpriteKey, {
        zeroPad: 4,
        suffix: ".png",
        start: 1,
        end: this.mysterySpecies.frameCount,
      });

    if (!globalScene.anims.exists(battleSpriteKey)) {
      globalScene.anims.create({
        key: battleSpriteKey,
        frames: battleFrameNames,
        frameRate: 10,
        repeat: -1,
      });
    }

    this.playAnim();
  }

  public getBaseStatTotal(): number {
    return this.mysterySpecies.getBaseStatTotal();
  }

  public override getSpriteId(_ignoreOverride?: boolean): string {
    return `mystery__${this.mysterySpecies.spriteKey}`;
  }

  public override cry(soundConfig?: Phaser.Types.Sound.SoundConfig, sceneOverride?: BattleScene): AnySound {
    const scene = sceneOverride ?? globalScene;

    const cryKey = this.mysterySpecies.getCryKey();

    let cry = scene.sound.get(cryKey) as AnySound | null;

    if (cry?.pendingRemove) {
      cry = null;
    }

    return scene.playSound(cry ?? cryKey, soundConfig) as AnySound;
  }

  public override faintCry(callback: Function): void {
    const key = this.mysterySpecies.getCryKey();

    const crySoundConfig = {
      rate: 0.85,
      detune: 0,
    };

    const cry = globalScene.playSound(key, crySoundConfig) as AnySound;

    if (!cry || globalScene.fieldVolume === 0) {
      callback();
      return;
    }

    const sprite = this.getSprite();
    const tintSprite = this.getTintSprite();

    const loadedCry = globalScene.sound.get(key) as AnySound | null;

    if (!loadedCry) {
      callback();
      return;
    }

    const delay = Math.max(loadedCry.totalDuration * 50, 25);

    let frameProgress = 0;
    let frameThreshold: number;

    sprite.anims.pause();
    tintSprite?.anims.pause();

    let faintCryTimer: Phaser.Time.TimerEvent | null = globalScene.time.addEvent({
      delay: fixedInt(delay),
      repeat: -1,

      callback: () => {
        frameThreshold = sprite.anims.msPerFrame / crySoundConfig.rate;

        frameProgress += delay;

        while (frameProgress > frameThreshold) {
          if (sprite.anims.duration) {
            sprite.anims.nextFrame();
            tintSprite?.anims.nextFrame();
          }

          frameProgress -= frameThreshold;
        }

        if (cry && !cry.pendingRemove) {
          cry.setRate(crySoundConfig.rate * 0.99);
        } else {
          faintCryTimer?.destroy();
          faintCryTimer = null;

          callback?.();
        }
      },
    });

    // 안전장치
    globalScene.time.delayedCall(fixedInt(3000), () => {
      if (!faintCryTimer || !globalScene) {
        return;
      }

      faintCryTimer.destroy();
      faintCryTimer = null;

      callback?.();
    });
  }

  public override getBattleSpriteId(_back?: boolean, _ignoreOverride?: boolean): string {
    return `mystery__${this.mysterySpecies.spriteKey}`;
  }

  private generateMysteryMoveset(): void {
    const levelMoves = this.mysterySpecies.getLevelMoves().filter(([moveLevel]) => moveLevel <= this.level);

    // 현재 레벨에서 배울 수 있는 기술 중 최근 4개
    const selectedMoves = levelMoves.slice(-4);

    this.moveset = selectedMoves.map(([, moveId]) => new PokemonMove(moveId));
  }
}

export class PracticeDummyEnemy extends Phaser.GameObjects.Container {
  public name = "대타출동 인형";

  public hp = 100;
  public maxHp = 100;
  public stats = [100, 100, 100, 100, 100, 100];
  public types = [PokemonType.NORMAL];

  public isPracticeDummy = true;

  // 내부 엔진 호환용 더미 species
  public species = getPokemonSpecies(SpeciesId.WOBBUFFET);
  public speciesId = SpeciesId.WOBBUFFET;
  public formIndex = 0;
  public level = 1;
  public bossSegments = 0;

  public fieldPosition = FieldPosition.CENTER;

  public waveData: any = {
    abilityRevealed: true,
    abilitiesApplied: new Set(),
  };

  public summonData: any = {
    ability: undefined,
    passiveAbility: undefined,
    types: this.types,
    statStages: [0, 0, 0, 0, 0, 0, 0],
    tags: [],
  };

  public battleData: any = {};
  public tempSummonData: any = {};
  public turnData: any = {};

  private sprite: Phaser.GameObjects.Sprite;

  constructor(x = 0, y = 0) {
    super(globalScene, x, y);

    this.sprite = globalScene.addFieldSprite(0, 0, "pkmn__sub");
    this.sprite.setOrigin(0.5, 1);
    this.add(this.sprite);
  }

  // Practice dummy is a lightweight battler rather than a Pokemon subclass.
  getHeldItems(): PokemonHeldItemModifier[] {
    const id = (this as any).id;
    if (typeof id !== "number") {
      return [];
    }
    return ((globalScene as any).practiceRentalModifiers ?? []).filter(
      (m: any) => m instanceof PokemonHeldItemModifier && !m.isParasiticEffectCopy && m.pokemonId === id,
    );
  }

  getActiveHeldItems(): PokemonHeldItemModifier[] {
    return this.getHeldItems().filter(item => !item.isSuppressedByCoercive(this as unknown as Pokemon));
  }

  hasActiveHeldItemOfType(type: PokemonHeldItemModifier["type"]): boolean {
    return this.getActiveHeldItems().some(item => item.type === type);
  }

  getSprite(): Phaser.GameObjects.Sprite {
    return this.sprite;
  }

  resetTurnData(): void {
    this.turnData = {
      acted: false,
      flinched: false,
      protected: false,
      damageDealt: 0,
      damageTaken: 0,
    };
  }

  resetWaveData(): void {}
  resetBattleData(): void {}
  resetBattleAndWaveData(): void {}
  resetTera(): void {}

  resetSummonData(): void {
    this.summonData.tags = [];
    this.summonData.statStages = [0, 0, 0, 0, 0, 0, 0];
  }

  getMaxHp(): number {
    return this.maxHp;
  }

  getSpriteScale(): number {
    return 1;
  }

  getFieldPositionOffset(): [number, number] {
    return [0, 0];
  }

  setFieldPosition(fieldPosition: FieldPosition, _duration?: number): Promise<void> {
    this.fieldPosition = fieldPosition;
    return Promise.resolve();
  }

  fieldSetup(_enemy?: boolean): void {
    this.setVisible(true);
    this.setAlpha(1);
    this.sprite.setVisible(true);
    this.sprite.setAlpha(1);
  }

  playAnim(): void {
    // 정적 대타출동 인형이면 비워둬도 됨
  }

  isFainted(): boolean {
    return this.hp <= 0;
  }

  isActive(): boolean {
    return !this.isFainted();
  }

  isAllowedInBattle(): boolean {
    return !this.isFainted();
  }

  isOnField(): boolean {
    return true;
  }

  isEnemy(): boolean {
    return true;
  }

  isPlayer(): boolean {
    return false;
  }

  isShiny(_includeTemp?: boolean): boolean {
    return false;
  }

  isBoss(): boolean {
    return false;
  }

  hasSpecies(speciesId: SpeciesId): boolean {
    return this.species.speciesId === speciesId;
  }

  getSpeciesForm() {
    return this.species;
  }

  cry(): void {
    // 울음소리 없음
  }

  getTypes(): PokemonType[] {
    return this.types;
  }

  isOfType(type: PokemonType): boolean {
    return this.types.includes(type);
  }

  hasAbility(_ability: AbilityId): boolean {
    return false;
  }

  canApplyAbility(): boolean {
    return false;
  }

  getAbilityPriorities(): number[] {
    return [];
  }

  getAbility() {
    return { id: AbilityId.NONE, name: "None" };
  }

  getPassiveAbility() {
    return { id: AbilityId.NONE, name: "None" };
  }

  getBattlerIndex(): BattlerIndex {
    return BattlerIndex.ENEMY;
  }

  getFieldIndex(): number {
    return 0;
  }

  getStat(stat: number): number {
    return this.stats[stat] ?? 100;
  }

  getEffectiveStat(stat: number): number {
    const statVal = new NumberHolder(this.getStat(stat));

    const watchStatValue = (label: string, callback: () => void) => {
      const before = statVal.value;
      callback();
      const after = statVal.value;

      if ((globalScene.currentBattle as any)?.isPracticeBattle && before !== after) {
        const result = (globalScene as any).practiceTurnResult;
        if (!result) {
          return;
        }

        const arr = this.isPlayer() ? (result.playerDamageFactors ??= []) : (result.enemyDamageFactors ??= []);

        arr.push(`${label} ${Math.floor(before)}→${Math.floor(after)}`);
      }
    };

    if (stat === Stat.ATK) {
      watchStatValue("구애머리띠", () => {
        globalScene.applyModifier(AtkStatModifier, this.isPlayer(), this, stat, statVal);
      });
    }

    if (stat === Stat.SPATK) {
      watchStatValue("구애안경", () => {
        globalScene.applyModifier(SpAtkStatModifier, this.isPlayer(), this, stat, statVal);
      });
    }

    if (stat === Stat.SPD) {
      watchStatValue("구애스카프", () => {
        globalScene.applyModifier(SpeedStatModifier, this.isPlayer(), this, stat, statVal);
      });
    }

    if (stat === Stat.DEF || stat === Stat.SPDEF) {
      watchStatValue("돌격조끼", () => {
        globalScene.applyModifier(PokemonDefensiveStatModifier, this.isPlayer(), this, stat, statVal);
      });
    }

    return statVal.value;
  }

  getMoveEffectiveness(_user: Pokemon, move: Move): number {
    return this.types.reduce((multiplier, type) => multiplier * getTypeDamageMultiplier(move.type, type), 1);
  }

  lapseTags(..._args: any[]): void {}
  lapseTag(..._args: any[]): void {}

  getTag(..._args: any[]): null {
    return null;
  }

  findTag(..._args: any[]): null {
    return null;
  }

  addTag(..._args: any[]): boolean {
    return false;
  }

  removeTag(..._args: any[]): boolean {
    return false;
  }

  findAndRemoveTags(..._args: any[]): void {}

  toggleStats(_visible?: boolean): void {}
  showInfo(): void {}
  hideInfo(): void {}
  updateInfo(): void {}
  updateHpBar(): void {}
  updateEffectiveness(_effectiveness?: string): void {}
}
