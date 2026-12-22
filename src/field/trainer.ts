import { canUseTrainerGimmick } from "#app/ai/trainer-gimmick-limit";
import { isAdaptiveLegendAllowed } from "#app/ai/adaptive-threat";
import { buildTrainerCounterPlan, scoreCounterSpecies, withTrainerCounterPlan, type CounterPlan } from "#app/ai/adaptive-trainer";
import { globalScene } from "#app/global-scene";
import { pokemonPrevolutions } from "#balance/pokemon-evolutions";
import { signatureSpecies } from "#balance/signature-species";
import { EntryHazardTag } from "#data/arena-tag";
import type { PokemonSpecies } from "#data/pokemon-species";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { GameDifficulty } from "#enums/game-difficulty";
import { BattleSpec } from "#enums/battle-spec";
import { BattleType } from "#enums/battle-type";
import { GameModes } from "#enums/game-modes";
import { PartyMemberStrength } from "#enums/party-member-strength";
import { SpeciesId } from "#enums/species-id";
import { TeraAIMode } from "#enums/tera-ai-mode";
import { TrainerPoolTier } from "#enums/trainer-pool-tier";
import { TrainerSlot } from "#enums/trainer-slot";
import { TrainerType } from "#enums/trainer-type";
import { TrainerVariant } from "#enums/trainer-variant";
import type { EnemyPokemon } from "#field/pokemon";
import type { PersistentModifier } from "#modifiers/modifier";
import type { TrainerConfig } from "#trainers/trainer-config";
import { trainerConfigs } from "#trainers/trainer-config";
import { TrainerPartyCompoundTemplate, type TrainerPartyTemplate } from "#trainers/trainer-party-template";
import { randSeedInt, randSeedItem } from "#utils/common";
import { getRandomLocaleEntry } from "#utils/i18n";
import { getPokemonSpecies } from "#utils/pokemon-utils";
import { toCamelCase } from "#utils/strings";
import i18next from "i18next";

/**
 * PC 익스트림 80% 하한: max(파티 평균, 최고 레벨 * 0.8).
 * 노멀/하드 및 그 외 모드는 평균만 사용한다.
 */
export function levelFloor80(values: readonly number[]): number {
  const levels = values.filter(level => Number.isFinite(level) && level > 0);
  if (levels.length === 0) {
    return 0;
  }
  const average = levels.reduce((sum, level) => sum + level, 0) / levels.length;
  return globalScene.gameMode?.modeId === GameModes.CLASSIC
    && globalScene.gameMode.difficulty === GameDifficulty.EXTREME
    ? Math.max(average, Math.max(...levels) * 0.8)
    : average;
}

/**
 * 익스트림 특수 트레이너(관장/조직 간부/미스터리 도전자 등)를 위한
 * 원본 번들의 setExtremeGymLevels() 동등 동작. 생성 시 한 번만 호출할 것.
 * 배율이 포함된 레벨이므로 Battle 쪽의 난이도 배율 중복 적용을 방지한다.
 */
export function setExtremeGymLevels(trainer: Trainer, multiplier = 2): Trainer {
  if (
    globalScene.gameMode?.modeId !== GameModes.CLASSIC
    || globalScene.gameMode.difficulty !== GameDifficulty.EXTREME
  ) {
    return trainer;
  }
  if (trainer.extremeGymLevelScaled) {
    return trainer;
  }
  const getBaseLevels = trainer.getPartyLevels.bind(trainer);
  trainer.extremeGymLevelScaled = true;
  trainer.getPartyLevels = (wave: number): number[] => {
    const levels = getBaseLevels(wave);
    const partyLevels = globalScene
      .getPlayerParty()
      .map(pokemon => pokemon.level)
      .filter(level => Number.isFinite(level) && level > 0);
    if (partyLevels.length === 0) {
      return levels.map(level => Math.max(1, Math.floor(level * globalScene.gameMode.getEnemyLevelMultiplier())));
    }
    const level = Math.max(1, Math.round(multiplier * levelFloor80(partyLevels)));
    return levels.map(() => level);
  };
  return trainer;
}

export class Trainer extends Phaser.GameObjects.Container {
  public config: TrainerConfig;
  /** EXTREME 특수 트레이너가 이미 아군 레벨에 비례하여 계산했는지 여부 */
  public extremeGymLevelScaled = false;
  public variant: TrainerVariant;
  public partyTemplateIndex: number;
  public partnerName: string;
  public nameKey: string;
  public partnerNameKey: string | undefined;
  public originalIndexes: { [key: number]: number } = {};
  private adaptiveCounterWave = -1;
  private adaptiveCounterSlots = new Set<number>();
  /** Keep the original slot strengths before any legacy EXTREME flattening.
   * This is a weight snapshot, not an actual second difficulty adjustment. */
  private adaptiveLevelTemplate?: { wave: number; weights: number[] };

  public getAdaptiveLevelWeights(waveIndex: number, count: number): readonly number[] | undefined {
    const snapshot = this.adaptiveLevelTemplate;
    return snapshot?.wave === waveIndex && snapshot.weights.length === count ? snapshot.weights : undefined;
  }

  /**
   * Create a new Trainer.
   * @param trainerType - The {@linkcode TrainerType} for this trainer, used to determine
   * name, sprite, party contents and other details.
   * @param variant - The {@linkcode TrainerVariant} for this trainer (if any are available)
   * @param partyTemplateIndex - If provided, will override the trainer's party template with the given
   * version.
   * @param nameKey - If provided, will override the name key of the trainer
   * @param partnerNameKey - If provided, will override the
   * @param trainerConfigOverride - If provided, will override the trainer config for the given trainer type
   * @todo Review how many of these parameters we actually need
   */
  constructor(
    trainerType: TrainerType,
    variant: TrainerVariant,
    partyTemplateIndex?: number,
    nameKey?: string,
    partnerNameKey?: string,
    trainerConfigOverride?: TrainerConfig,
  ) {
    super(globalScene, -72, 80);
    this.config =
      trainerConfigOverride
      ?? (trainerConfigs.hasOwnProperty(trainerType)
        ? trainerConfigs[trainerType]
        : trainerConfigs[TrainerType.ACE_TRAINER]);

    this.variant = variant;
    this.partyTemplateIndex = Math.min(
      partyTemplateIndex !== undefined ? partyTemplateIndex : randSeedItem(this.config.partyTemplates.map((_, i) => i)),
      this.config.partyTemplates.length - 1,
    );
    // TODO: Rework this and add actual error handling for missing names
    const classKey = `trainersCommon:${toCamelCase(TrainerType[trainerType])}`;
    if (i18next.exists(classKey, { returnObjects: true })) {
      if (nameKey) {
        this.nameKey = nameKey;
        this.name = i18next.t(nameKey);
      } else {
        const genderKey = i18next.exists(`${classKey}.male`)
          ? variant === TrainerVariant.FEMALE
            ? ".female"
            : ".male"
          : "";
        [this.nameKey, this.name] = getRandomLocaleEntry(`${classKey}${genderKey}`);
      }

      if (variant === TrainerVariant.DOUBLE) {
        if (this.config.doubleOnly) {
          if (partnerNameKey) {
            this.partnerNameKey = partnerNameKey;
            this.partnerName = i18next.t(this.partnerNameKey);
          } else {
            [this.name, this.partnerName] = this.name.split(" & ");
          }
        } else {
          const partnerGenderKey = i18next.exists(`${classKey}.female`) ? ".female" : "";
          [this.partnerNameKey, this.partnerName] = getRandomLocaleEntry(`${classKey}${partnerGenderKey}`);
        }
      }
    }

    switch (this.variant) {
      case TrainerVariant.FEMALE:
        if (!this.config.hasGenders) {
          variant = TrainerVariant.DEFAULT;
        }
        break;
      case TrainerVariant.DOUBLE:
        if (!this.config.hasDouble) {
          variant = TrainerVariant.DEFAULT;
        }
        break;
    }

    const getSprite = (hasShadow?: boolean, forceFemale?: boolean) => {
      const ret = globalScene.addFieldSprite(
        0,
        0,
        this.config.getSpriteKey(variant === TrainerVariant.FEMALE || forceFemale, this.isDouble()),
      );
      ret.setOrigin(0.5, 1);
      ret.setPipeline(globalScene.spritePipeline, {
        tone: [0.0, 0.0, 0.0, 0.0],
        hasShadow: !!hasShadow,
      });
      return ret;
    };

    const sprite = getSprite(true);
    const tintSprite = getSprite();

    tintSprite.setVisible(false);

    this.add(sprite);
    this.add(tintSprite);

    if (variant === TrainerVariant.DOUBLE && !this.config.doubleOnly) {
      const partnerSprite = getSprite(true, true);
      const partnerTintSprite = getSprite(false, true);

      partnerTintSprite.setVisible(false);

      sprite.x = -4;
      tintSprite.x = -4;
      partnerSprite.x = 28;
      partnerTintSprite.x = 28;

      this.add(partnerSprite);
      this.add(partnerTintSprite);
    }
  }

  getKey(forceFemale?: boolean): string {
    return this.config.getSpriteKey(this.variant === TrainerVariant.FEMALE || forceFemale, this.isDouble());
  }

  /**
   * Returns the name of the trainer based on the provided trainer slot and the option to include a title.
   * @param trainerSlot - The slot to determine which name to use; default `TrainerSlot.NONE`
   * @param includeTitle - Whether to include the title in the returned name; default `false`
   * @returns - The formatted name of the trainer
   */
  getName(trainerSlot: TrainerSlot = TrainerSlot.NONE, includeTitle = false): string {
    // Named trainers use their configured role; generic trainers use their class.
    let name = this.config.getTitle(trainerSlot, this.variant);
    let title = includeTitle && this.config.title ? this.config.title : null;
    const classKey = `trainerClasses:${toCamelCase(name)}`;
    const localizedClass = i18next.exists(classKey) ? i18next.t(classKey) : null;

    // Unnamed classes (including evil-team grunts) still need a localized label.
    if (!this.name && !this.config.title && !this.config.titleDouble && localizedClass) {
      return localizedClass;
    }

    if (this.name) {
      // Do not overwrite a configured Captain/Kahuna/Elite Four/etc. title.
      if (includeTitle && !title) {
        title = localizedClass ?? name;
      }

      if (!trainerSlot) {
        name = this.name;
        if (this.partnerName) {
          name = `${name} & ${this.partnerName}`;
        }
      } else {
        name = trainerSlot === TrainerSlot.TRAINER ? this.name : this.partnerName || this.name;
      }
    }

    if (this.config.titleDouble && this.variant === TrainerVariant.DOUBLE && !this.config.doubleOnly) {
      title = this.config.titleDouble;
      name = i18next.t(`trainerNames:${toCamelCase(this.config.nameDouble)}`);
    }

    console.log(title ? `${title} ${name}` : name);

    // Return the formatted name, including the title if it is set.
    return title ? `${title} ${name}` : name;
  }

  isDouble(): boolean {
    return this.config.doubleOnly || this.variant === TrainerVariant.DOUBLE;
  }

  /**
   * Return whether the trainer is a duo, like Tate & Liza
   */
  isPartner(): boolean {
    return this.variant === TrainerVariant.DOUBLE;
  }

  getMixedBattleBgm(): string {
    return this.config.mixedBattleBgm;
  }

  getBattleBgm(): string {
    return this.config.battleBgm;
  }

  getEncounterBgm(): string {
    return !this.variant
      ? this.config.encounterBgm
      : (this.variant === TrainerVariant.DOUBLE ? this.config.doubleEncounterBgm : this.config.femaleEncounterBgm)
          || this.config.encounterBgm;
  }

  getEncounterMessages(): string[] {
    return !this.variant
      ? this.config.encounterMessages
      : (this.variant === TrainerVariant.DOUBLE
          ? this.config.doubleEncounterMessages
          : this.config.femaleEncounterMessages) || this.config.encounterMessages;
  }

  getVictoryMessages(): string[] {
    return !this.variant
      ? this.config.victoryMessages
      : (this.variant === TrainerVariant.DOUBLE ? this.config.doubleVictoryMessages : this.config.femaleVictoryMessages)
          || this.config.victoryMessages;
  }

  getDefeatMessages(): string[] {
    return !this.variant
      ? this.config.defeatMessages
      : (this.variant === TrainerVariant.DOUBLE ? this.config.doubleDefeatMessages : this.config.femaleDefeatMessages)
          || this.config.defeatMessages;
  }

  getPartyTemplate(): TrainerPartyTemplate {
    if (this.config.partyTemplateFunc) {
      return this.config.partyTemplateFunc();
    }
    return this.config.partyTemplates[this.partyTemplateIndex];
  }

  getPartyLevels(waveIndex: number): number[] {
    const ret: number[] = [];
    const partyTemplate = this.getPartyTemplate();

    const difficultyWaveIndex = globalScene.gameMode.getWaveForDifficulty(waveIndex);

    let modeLevelOffset = 0;

    switch (globalScene.gameMode.modeId) {
      case GameModes.WEEKLY:
      case GameModes.MONTHLY:
        modeLevelOffset = globalScene.gameMode.getStartingLevel() - 1;
        break;
    }

    const baseLevel = modeLevelOffset + 1 + difficultyWaveIndex / 2 + Math.pow(difficultyWaveIndex / 25, 2);

    const basePartySize = Math.max(partyTemplate.size, this.isDouble() ? 2 : 1);

    const partySize = Math.min(
      6,
      Math.max(this.isDouble() ? 2 : 1, globalScene.gameMode.getTrainerPartySize(basePartySize)),
    );

    for (let i = 0; i < partySize; i++) {
      let multiplier = 1;

      const strength = partyTemplate.getStrength(i);

      switch (strength) {
        case PartyMemberStrength.WEAKER:
          multiplier = 0.95;
          break;
        case PartyMemberStrength.WEAK:
          multiplier = 1.0;
          break;
        case PartyMemberStrength.AVERAGE:
          multiplier = 1.1;
          break;
        case PartyMemberStrength.STRONG:
          multiplier = 1.2;
          break;
        case PartyMemberStrength.STRONGER:
          multiplier = 1.25;
          break;
      }

      let levelOffset = 0;

      if (strength < PartyMemberStrength.STRONG) {
        multiplier = Math.min(multiplier + 0.025 * Math.floor(difficultyWaveIndex / 25), 1.2);

        levelOffset = -Math.floor((difficultyWaveIndex / 50) * (PartyMemberStrength.STRONG - strength));
      }

      const level = Math.ceil(baseLevel * multiplier) + levelOffset;

      ret.push(level);
    }

    this.adaptiveLevelTemplate = { wave: waveIndex, weights: [...ret] };

    // 기존 JS 패치의 extremeOrdinaryTrainerLevels 이식.
    // 고정/보스/특수 트레이너는 각 전용 생성 로직이 레벨을 책임진다.
    // 일반 트레이너는 1.5배 기준 레벨을 반환하고, Battle에서 기존
    // 난이도 배율(EXTREME 1.5배)을 한 번 더 적용하는 원본 동작을 유지한다.
    const config = this.config as typeof this.config & {
      extremeKind?: string;
      hard300Ordered?: boolean;
    };
    if (
      globalScene.gameMode.modeId === GameModes.CLASSIC
      && globalScene.gameMode.difficulty === GameDifficulty.EXTREME
      && !config.isBoss
      && !config.hasStaticParty
      && !config.extremeKind
      && !config.hard300Ordered
      && !this.extremeGymLevelScaled
      && !(this as Trainer & { isMysteryAbyssTrainer?: boolean }).isMysteryAbyssTrainer
    ) {
      const partyLevels = globalScene
        .getPlayerParty()
        .map(pokemon => pokemon.level)
        .filter(level => Number.isFinite(level) && level > 0);
      if (partyLevels.length > 0) {
        const level = Math.max(1, Math.round(levelFloor80(partyLevels) * 1.5));
        return ret.map(() => level);
      }
    }
    return ret;
  }

  genPartyMember(index: number): EnemyPokemon {
    const battle = globalScene.currentBattle;
    const level = battle.enemyLevels?.[index]!; // TODO: is this bang correct?

    let ret: EnemyPokemon;

    globalScene.executeWithSeedOffset(
      () => {
        const template = this.getPartyTemplate();
        const strength: PartyMemberStrength =
          index >= template.size ? PartyMemberStrength.AVERAGE : template.getStrength(index);

        // If the battle is not one of the named trainer doubles
        if (!(this.config.trainerTypeDouble && this.isDouble() && !this.config.doubleOnly)) {
          if (this.config.partyMemberFuncs.hasOwnProperty(index)) {
            ret = this.config.partyMemberFuncs[index](level, strength);
            return;
          }
          if (this.config.partyMemberFuncs.hasOwnProperty(index - template.size)) {
            ret = this.config.partyMemberFuncs[index - template.size](level, template.getStrength(index));
            return;
          }
        }
        let offset = 0;

        if (template instanceof TrainerPartyCompoundTemplate) {
          for (const innerTemplate of template.templates) {
            if (offset + innerTemplate.size > index) {
              break;
            }
            offset += innerTemplate.size;
          }
        }

        // Create an empty species pool (which will be set to one of the species pools based on the index)
        let newSpeciesPool: SpeciesId[] = [];
        let useNewSpeciesPool = false;

        // If we are in a double battle of named trainers, we need to use alternate species pools (generate half the party from each trainer)
        if (this.config.trainerTypeDouble && this.isDouble() && !this.config.doubleOnly) {
          // Use the new species pool for this party generation
          useNewSpeciesPool = true;

          // Get the species pool for the partner trainer and the current trainer
          const speciesPoolPartner = signatureSpecies[TrainerType[this.config.trainerTypeDouble]];
          const speciesPool = signatureSpecies[TrainerType[this.config.trainerType]];

          // Get the species that are already in the enemy party so we dont generate the same species twice
          const AlreadyUsedSpecies = battle.enemyParty.map(p => p.species.speciesId);

          // Filter out the species that are already in the enemy party from the main trainer species pool
          const speciesPoolFiltered = speciesPool
            .filter(species => {
              // Since some species pools have arrays in them (use either of those species), we need to check if one of the species is already in the party and filter the whole array if it is
              if (Array.isArray(species)) {
                return !species.some(s => AlreadyUsedSpecies.includes(s));
              }
              return !AlreadyUsedSpecies.includes(species);
            })
            .flat();

          // Filter out the species that are already in the enemy party from the partner trainer species pool
          const speciesPoolPartnerFiltered = speciesPoolPartner
            .filter(species => {
              // Since some species pools have arrays in them (use either of those species), we need to check if one of the species is already in the party and filter the whole array if it is
              if (Array.isArray(species)) {
                return !species.some(s => AlreadyUsedSpecies.includes(s));
              }
              return !AlreadyUsedSpecies.includes(species);
            })
            .flat();

          // If the index is even, use the species pool for the main trainer (that way he only uses his own pokemon in battle)
          if (!(index % 2)) {
            // Since the only currently allowed double battle with named trainers is Tate & Liza, we need to make sure that Solrock is the first pokemon in the party for Tate and Lunatone for Liza
            if (index === 0 && TrainerType[this.config.trainerType] === TrainerType[TrainerType.TATE]) {
              newSpeciesPool = [SpeciesId.SOLROCK];
            } else if (index === 0 && TrainerType[this.config.trainerType] === TrainerType[TrainerType.LIZA]) {
              newSpeciesPool = [SpeciesId.LUNATONE];
            } else {
              newSpeciesPool = speciesPoolFiltered;
            }
            // If the index is odd, use the species pool for the partner trainer (that way he only uses his own pokemon in battle)
            // Since the only currently allowed double battle with named trainers is Tate & Liza, we need to make sure that Solrock is the first pokemon in the party for Tate and Lunatone for Liza
          } else if (index === 1 && TrainerType[this.config.trainerTypeDouble] === TrainerType[TrainerType.TATE]) {
            newSpeciesPool = [SpeciesId.SOLROCK];
          } else if (index === 1 && TrainerType[this.config.trainerTypeDouble] === TrainerType[TrainerType.LIZA]) {
            newSpeciesPool = [SpeciesId.LUNATONE];
          } else {
            newSpeciesPool = speciesPoolPartnerFiltered;
          }
          // Fallback for when the species pool is empty
          if (newSpeciesPool.length === 0) {
            // If all pokemon from this pool are already in the party, generate a random species
            useNewSpeciesPool = false;
          }
        }

        // If useNewSpeciesPool is true, we need to generate a new species from the new species pool, otherwise we generate a random species
        let species = useNewSpeciesPool
          ? // TODO: should this use `randSeedItem`?
            getPokemonSpecies(newSpeciesPool[Math.floor(randSeedInt(newSpeciesPool.length))])
          : template.isSameSpecies(index) && index > offset
            ? getPokemonSpecies(
                battle.enemyParty[offset].species.getTrainerSpeciesForLevel(
                  level,
                  false,
                  template.getStrength(offset),
                  template.evoLevelThresholdKind,
                ),
              )
            : this.genNewPartyMemberSpecies(level, strength);

        // If the species is from newSpeciesPool, we need to adjust it based on the level and strength
        if (newSpeciesPool) {
          species = getPokemonSpecies(
            species.getSpeciesForLevel(level, true, true, strength, template.evoLevelThresholdKind),
          );
        }

        // Existing scripted member functions returned above. Preserve paired
        // named trainers and same-species template slots; only free slots adapt.
        const plan = !useNewSpeciesPool && !template.isSameSpecies(index)
          ? this.getCounterPlan(index)
          : null;
        if (plan) {
          const original = species;
          const cap = Math.max(original.baseTotal, Math.min(720, plan.maxBst + 30));
          let best = scoreCounterSpecies(species, plan);
          const difficultyWave = globalScene.gameMode.getWaveForDifficulty(battle.waveIndex);
          for (let roll = 0; roll < plan.rolls; roll++) {
            const drawn = this.genNewPartyMemberSpecies(level, strength, undefined, false);
            const candidate = getPokemonSpecies(
              drawn.getSpeciesForLevel(level, true, true, strength, template.evoLevelThresholdKind),
            );
            if (!candidate || candidate.isTrainerForbidden()
              || candidate.baseTotal > cap || candidate.baseTotal < original.baseTotal - 70
              || !isAdaptiveLegendAllowed(candidate, difficultyWave)
              || (this.config.hasSpecialtyType() && !candidate.isOfType(this.config.specialtyType))
              || this.checkDuplicateSpecies(candidate.getRootSpeciesId())) {
              continue;
            }
            if (template.isBalanced(index)) {
              const types = battle.enemyParty.flatMap(p => p.getTypes(true));
              if (types.includes(candidate.type1) || (candidate.type2 != null && types.includes(candidate.type2))) {
                continue;
              }
            }
            const score = scoreCounterSpecies(candidate, plan);
            if (score > best + 0.001) {
              best = score;
              species = candidate;
            }
          }
          console.info("[ADAPTIVE_TRAINER_COUNTER]", {
            wave: battle.waveIndex, slot: index, maxBst: plan.maxBst,
            focusBst: plan.focus.bst, from: original.speciesId, to: species.speciesId,
            fromBst: original.baseTotal, toBst: species.baseTotal,
          });
        }
        ret = withTrainerCounterPlan(plan, () => globalScene.addEnemyPokemon(
          species,
          level,
          !this.isDouble() || !(index % 2) ? TrainerSlot.TRAINER : TrainerSlot.TRAINER_PARTNER,
        ));
      },
      this.config.hasStaticParty
        ? this.config.getDerivedType() + ((index + 1) << 8)
        : globalScene.currentBattle.waveIndex
            + (this.config.getDerivedType() << 10)
            + (((!this.config.useSameSeedForAllMembers ? index : 0) + 1) << 8),
    );

    return ret!; // TODO: is this bang correct?
  }

  /** Count only eligible ordinary free slots, never a probabilistic trigger. */
  private getCounterPlan(index: number): CounterPlan | null {
    const battle = globalScene.currentBattle;
    const mode = globalScene.gameMode;
    const config = this.config as TrainerConfig & { extremeKind?: string; hard300Ordered?: boolean };
    if (battle.battleType !== BattleType.TRAINER || battle.battleSpec !== BattleSpec.DEFAULT
      || battle.mysteryEncounterType != null
      || mode.isPeriodicMode() || mode.modeId === GameModes.PRACTICE || mode.modeId === GameModes.TUTORIAL
      || mode.isChallenge || mode.isWaveFinal(battle.waveIndex) || mode.isEndlessBoss(battle.waveIndex)
      || mode.isFixedBattle(battle.waveIndex) || config.hasStaticParty || config.useSameSeedForAllMembers
      || config.trainerTypeDouble || config.extremeKind || config.hard300Ordered
      || this.extremeGymLevelScaled || (this as Trainer & { isMysteryAbyssTrainer?: boolean }).isMysteryAbyssTrainer) {
      return null;
    }
    if (this.adaptiveCounterWave !== battle.waveIndex) {
      this.adaptiveCounterWave = battle.waveIndex;
      this.adaptiveCounterSlots.clear();
    }
    const plan = buildTrainerCounterPlan(
      globalScene.getPlayerParty(), mode.difficulty, battle.enemyLevels?.length ?? this.getPartyTemplate().size,
      battle.enemyParty.map(p => p.species),
    );
    if (!plan || (!this.adaptiveCounterSlots.has(index) && this.adaptiveCounterSlots.size >= plan.slots)) return null;
    this.adaptiveCounterSlots.add(index);
    return plan;
  }

  genNewPartyMemberSpecies(level: number, strength: PartyMemberStrength, attempt?: number, _allowAdaptive = true): PokemonSpecies {
    const battle = globalScene.currentBattle;
    const template = this.getPartyTemplate();
    let baseSpecies: PokemonSpecies;
    if (this.config.speciesPools) {
      const tierValue = randSeedInt(512);
      let tier: TrainerPoolTier;
      if (tierValue >= 156) {
        tier = TrainerPoolTier.COMMON;
      } else if (tierValue >= 32) {
        tier = TrainerPoolTier.UNCOMMON;
      } else if (tierValue >= 6) {
        tier = TrainerPoolTier.RARE;
      } else if (tierValue >= 1) {
        tier = TrainerPoolTier.SUPER_RARE;
      } else {
        tier = TrainerPoolTier.ULTRA_RARE;
      }
      console.log(TrainerPoolTier[tier]);
      while (!this.config.speciesPools.hasOwnProperty(tier) || this.config.speciesPools[tier].length === 0) {
        console.log(
          `Downgraded trainer Pokemon rarity tier from ${TrainerPoolTier[tier]} to ${TrainerPoolTier[tier - 1]}`,
        );
        tier--;
      }
      const tierPool = this.config.speciesPools[tier];
      const numeric = tierPool.filter((entry): entry is SpeciesId => typeof entry === "number");
      if (numeric.length) {
        let rolledSpecies = randSeedItem(tierPool);
        for (let retry = 0; typeof rolledSpecies !== "number" && retry < 16; retry++) {
          rolledSpecies = randSeedItem(tierPool);
        }
        baseSpecies = getPokemonSpecies(typeof rolledSpecies === "number" ? rolledSpecies : randSeedItem(numeric));
      } else {
        // Avoid an infinite reroll if a custom pool contains only nested groups.
        const flattened = tierPool.flat().filter((entry): entry is SpeciesId => typeof entry === "number");
        baseSpecies = flattened.length
          ? getPokemonSpecies(randSeedItem(flattened))
          : globalScene.randomSpecies(battle.waveIndex, level, false, this.config.speciesFilter);
      }
    } else {
      baseSpecies = globalScene.randomSpecies(battle.waveIndex, level, false, this.config.speciesFilter);
    }

    let ret = getPokemonSpecies(
      baseSpecies.getTrainerSpeciesForLevel(level, true, strength, template.evoLevelThresholdKind),
    );
    let retry = false;

    console.log(ret.getName());

    if (pokemonPrevolutions.hasOwnProperty(baseSpecies.speciesId) && ret.speciesId !== baseSpecies.speciesId) {
      retry = true;
    } else if (template.isBalanced(battle.enemyParty.length)) {
      const partyMemberTypes = battle.enemyParty.flatMap(p => p.getTypes(true));
      if (
        partyMemberTypes.indexOf(ret.type1) > -1
        || (ret.type2 !== null && partyMemberTypes.indexOf(ret.type2) > -1)
      ) {
        retry = true;
      }
    }

    // Prompts reroll of party member species if doesn't fit specialty type.
    // Can be removed by adding a type parameter to getTrainerSpeciesForLevel and filtering the list of evolutions for that type.
    if (!retry && this.config.hasSpecialtyType() && !ret.isOfType(this.config.specialtyType)) {
      retry = true;
      console.log("Attempting reroll of species evolution to fit specialty type...");
      let evoAttempt = 0;
      while (retry && evoAttempt++ < 10) {
        ret = getPokemonSpecies(
          baseSpecies.getTrainerSpeciesForLevel(level, true, strength, template.evoLevelThresholdKind),
        );
        console.log(ret.name);
        if (ret.isOfType(this.config.specialtyType)) {
          retry = false;
        }
      }
    }

    // Prompts reroll of party member species if species already present in the enemy party
    if (this.checkDuplicateSpecies(baseSpecies.speciesId)) {
      console.log("Duplicate species detected, prompting reroll...");
      retry = true;
    }

    if (retry && (attempt ?? 0) < 10) {
      console.log("Rerolling party member...");
      ret = this.genNewPartyMemberSpecies(level, strength, (attempt ?? 0) + 1, false);
    }

    return ret;
  }

  /**
   * Checks if the enemy trainer already has the Pokemon species in their party
   * @param baseSpecies - The base {@linkcode SpeciesId} of the current Pokemon
   * @returns `true` if the species is already present in the party
   */
  checkDuplicateSpecies(baseSpecies: SpeciesId): boolean {
    const staticSpecies = (signatureSpecies[TrainerType[this.config.trainerType]] ?? []).flat(1).map(s => {
      let root = s;
      while (pokemonPrevolutions.hasOwnProperty(root)) {
        root = pokemonPrevolutions[root];
      }
      return root;
    });

    const currentSpecies = globalScene.getEnemyParty().map(p => {
      return p.species.getRootSpeciesId();
    });

    return currentSpecies.includes(baseSpecies) || staticSpecies.includes(baseSpecies);
  }

  getPartyMemberMatchupScores(trainerSlot: TrainerSlot = TrainerSlot.NONE, forSwitch = false): [number, number][] {
    if (trainerSlot && !this.isDouble()) {
      trainerSlot = TrainerSlot.NONE;
    }

    const party = globalScene.getEnemyParty();
    const nonFaintedLegalPartyMembers = party
      .slice(globalScene.currentBattle.getBattlerCount())
      .filter(p => p.isAllowedInBattle())
      .filter(p => !trainerSlot || p.trainerSlot === trainerSlot);
    const partyMemberScores = nonFaintedLegalPartyMembers.map(p => {
      const playerField = globalScene.getPlayerField().filter(p => p.isAllowedInBattle());
      let score = 0;

      if (playerField.length > 0) {
        for (const playerPokemon of playerField) {
          score += p.getMatchupScore(playerPokemon);
          if (playerPokemon.species.legendary) {
            score /= 2;
          }
        }
        score /= playerField.length;
        if (forSwitch && !p.isOnField()) {
          globalScene.arena
            .findTagsOnSide(t => t instanceof EntryHazardTag, ArenaTagSide.ENEMY)
            .map(t => (score *= (t as EntryHazardTag).getMatchupScoreMultiplier(p)));
        }
      }

      return [party.indexOf(p), score];
    }) as [number, number][];

    return partyMemberScores;
  }

  getSortedPartyMemberMatchupScores(partyMemberScores: [number, number][] = this.getPartyMemberMatchupScores()) {
    const sortedPartyMemberScores = partyMemberScores.slice(0);
    sortedPartyMemberScores.sort((a, b) => {
      const scoreA = a[1];
      const scoreB = b[1];
      return scoreA < scoreB ? 1 : scoreA > scoreB ? -1 : 0;
    });

    return sortedPartyMemberScores;
  }

  getNextSummonIndex(
    trainerSlot: TrainerSlot = TrainerSlot.NONE,
    partyMemberScores: [number, number][] = this.getPartyMemberMatchupScores(trainerSlot),
  ): number {
    if (trainerSlot && !this.isDouble()) {
      trainerSlot = TrainerSlot.NONE;
    }

    const sortedPartyMemberScores = this.getSortedPartyMemberMatchupScores(partyMemberScores);

    const maxScorePartyMemberIndexes = partyMemberScores
      .filter(pms => pms[1] === sortedPartyMemberScores[0][1])
      .map(pms => pms[0]);

    if (maxScorePartyMemberIndexes.length > 1) {
      let rand: number;
      // TODO: should this use `randSeedItem`?

      globalScene.executeWithSeedOffset(
        () => (rand = randSeedInt(maxScorePartyMemberIndexes.length)),
        globalScene.currentBattle.turn << 2,
      );
      return maxScorePartyMemberIndexes[rand!];
    }

    return maxScorePartyMemberIndexes[0];
  }

  getPartyMemberModifierChanceMultiplier(index: number): number {
    switch (this.getPartyTemplate().getStrength(index)) {
      case PartyMemberStrength.WEAKER:
        return 0.75;
      case PartyMemberStrength.WEAK:
        return 0.675;
      case PartyMemberStrength.AVERAGE:
        return 0.5625;
      case PartyMemberStrength.STRONG:
        return 0.45;
      case PartyMemberStrength.STRONGER:
        return 0.375;
      default:
        console.warn("getPartyMemberModifierChanceMultiplier not defined. Using default 0");
        return 0;
    }
  }

  genModifiers(party: readonly EnemyPokemon[]): PersistentModifier[] {
    if (this.config.genModifiersFunc) {
      return this.config.genModifiersFunc(party);
    }
    return [];
  }

  genAI(party: readonly EnemyPokemon[]) {
    if (this.config.genAIFuncs) {
      this.config.genAIFuncs.forEach(f => f(party));
    }
    console.log("Generated AI funcs");
  }

  loadAssets(): Promise<void> {
    return this.config.loadAssets(this.variant);
  }

  initSprite(): void {
    this.getSprites().map((sprite, i) => sprite.setTexture(this.getKey(!!i)).setFrame(0));
    this.getTintSprites().map((tintSprite, i) => tintSprite.setTexture(this.getKey(!!i)).setFrame(0));
  }

  /**
   * Attempts to animate a given set of {@linkcode Phaser.GameObjects.Sprite}
   * @see {@linkcode Phaser.GameObjects.Sprite.play}
   * @param sprite {@linkcode Phaser.GameObjects.Sprite} to animate
   * @param tintSprite {@linkcode Phaser.GameObjects.Sprite} placed on top of the sprite to add a color tint
   * @param animConfig {@linkcode Phaser.Types.Animations.PlayAnimationConfig} to pass to {@linkcode Phaser.GameObjects.Sprite.play}
   * @returns true if the sprite was able to be animated
   */
  tryPlaySprite(
    sprite: Phaser.GameObjects.Sprite,
    tintSprite: Phaser.GameObjects.Sprite,
    animConfig: Phaser.Types.Animations.PlayAnimationConfig,
  ): boolean {
    // Show an error in the console if there isn't a texture loaded
    if (sprite.texture.key === "__MISSING") {
      console.error(`No texture found for '${animConfig.key}'!`);

      return false;
    }
    // Don't try to play an animation when there isn't one
    if (sprite.texture.frameTotal <= 1) {
      console.warn(`No animation found for '${animConfig.key}'. Is this intentional?`);

      return false;
    }

    sprite.play(animConfig);
    tintSprite.play(animConfig);

    return true;
  }

  playAnim(): void {
    const trainerAnimConfig = {
      key: this.getKey(),
      repeat: 0,
      startFrame: 0,
    };
    const sprites = this.getSprites();
    const tintSprites = this.getTintSprites();

    this.tryPlaySprite(sprites[0], tintSprites[0], trainerAnimConfig);

    // Queue an animation for the second trainer if this is a double battle against two separate trainers
    if (this.variant === TrainerVariant.DOUBLE && !this.config.doubleOnly) {
      const partnerTrainerAnimConfig = {
        key: this.getKey(true),
        repeat: 0,
        startFrame: 0,
      };

      this.tryPlaySprite(sprites[1], tintSprites[1], partnerTrainerAnimConfig);
    }
  }

  getSprites(): Phaser.GameObjects.Sprite[] {
    const ret: Phaser.GameObjects.Sprite[] = [this.getAt(0)];
    if (this.variant === TrainerVariant.DOUBLE && !this.config.doubleOnly) {
      ret.push(this.getAt(2));
    }
    return ret;
  }

  getTintSprites(): Phaser.GameObjects.Sprite[] {
    const ret: Phaser.GameObjects.Sprite[] = [this.getAt(1)];
    if (this.variant === TrainerVariant.DOUBLE && !this.config.doubleOnly) {
      ret.push(this.getAt(3));
    }
    return ret;
  }

  tint(color: number, alpha?: number, duration?: number, ease?: string): void {
    const tintSprites = this.getTintSprites();
    tintSprites.map(tintSprite => {
      tintSprite.setTintFill(color);
      tintSprite.setVisible(true);

      if (duration) {
        tintSprite.setAlpha(0);

        globalScene.tweens.add({
          targets: tintSprite,
          alpha: alpha || 1,
          duration,
          ease: ease || "Linear",
        });
      } else {
        tintSprite.setAlpha(alpha);
      }
    });
  }

  untint(duration: number, ease?: string): void {
    const tintSprites = this.getTintSprites();
    tintSprites.map(tintSprite => {
      if (duration) {
        globalScene.tweens.add({
          targets: tintSprite,
          alpha: 0,
          duration,
          ease: ease || "Linear",
          onComplete: () => {
            tintSprite.setVisible(false);
            tintSprite.setAlpha(1);
          },
        });
      } else {
        tintSprite.setVisible(false);
        tintSprite.setAlpha(1);
      }
    });
  }

  /**
   * Determines whether a Trainer should Terastallize their Pokemon
   * @param pokemon {@linkcode EnemyPokemon} Trainer Pokemon in question
   * @returns boolean Whether the EnemyPokemon should Terastalize this turn
   */
  shouldTera(pokemon: EnemyPokemon): boolean {
    if (
      canUseTrainerGimmick(pokemon, "tera")
      && this.config.trainerAI.teraMode === TeraAIMode.INSTANT_TERA
      && !pokemon.isTerastallized
      && this.config.trainerAI.instantTeras.includes(pokemon.initialTeamIndex)
      && !globalScene.currentBattle.enemyFaintsHistory.some(f => f.pokemon.id === pokemon.id)
    ) {
      return true;
    }
    return false;
  }
}
