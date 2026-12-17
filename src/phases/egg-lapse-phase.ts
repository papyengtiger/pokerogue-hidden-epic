import { globalScene } from "#app/global-scene";
import { EggHatchSpeedUpModifier } from "#app/modifier/modifier";
import Overrides from "#app/overrides";
import { Phase } from "#app/phase";
import {
  BASE_SAME_SPECIES_SHINY_INCREASE_COUNT,
  MAX_SAME_SPECIES_SHINY_INCREASE_COUNT,
  MISSING_VARIANT_PITY_GUARANTEE,
  SHINY_EPIC_CHANCE,
  SHINY_VARIANT_CHANCE,
} from "#balance/rates";
import type { Egg } from "#data/egg";
import { EGG_SEED } from "#data/egg";
import { EggHatchData } from "#data/egg-hatch-data";
import { DexAttr } from "#enums/dex-attr";
import { EggSourceType } from "#enums/egg-source-types";
import { EggTier } from "#enums/egg-type";
import { UiMode } from "#enums/ui-mode";
import { VariantTier } from "#enums/variant-tier";
import type { PlayerPokemon } from "#field/pokemon";
import { achvs } from "#system/achv";
import { randSeedInt } from "#utils/common";
import i18next from "i18next";

/**
 * Phase that handles updating eggs, and hatching any ready eggs
 * Also handles prompts for skipping animation, and calling the egg summary phase
 */
export class EggLapsePhase extends Phase {
  public readonly phaseName = "EggLapsePhase";
  private eggHatchData: EggHatchData[] = [];
  private readonly minEggsToSkip: number = 2;

  start() {
    super.start();

    const currentWave = globalScene.currentBattle?.waveIndex ?? 0;
    const speedUpMods = globalScene.findModifiers(
      m => m instanceof EggHatchSpeedUpModifier,
    ) as EggHatchSpeedUpModifier[];

    // 스택 -> 0,1,2,3만 인정
    const stacks = Math.min(speedUpMods?.[0]?.stackCount ?? 0, 3);
    const reductionFactor = 1 - 0.3 * stacks; // 0스택=1.0, 1스택=0.7, 2스택=0.4, 3스택=0.1

    if (stacks > 0) {
      console.log(`[EggLapsePhase] 속도업: stacks=${stacks}, factor=${reductionFactor}`);
    }

    // 1) 기본치 세팅 + "한 번만" 속도업 초기화
    globalScene.gameData.eggs.forEach(egg => {
      // 기본치 없으면 티어 기준으로 세팅
      // 마나피알은 고유 알 외형/종족 판정을 유지하되 부화 시간은 에픽 기준으로 계산합니다.
      const hatchTier = egg.isManaphyEgg() ? EggTier.EPIC : egg.tier;
      if (egg.originalHatchWaves === undefined) {
        switch (hatchTier) {
          case EggTier.COMMON:
            egg.originalHatchWaves = 10;
            break;
          case EggTier.RARE:
            egg.originalHatchWaves = 25;
            break;
          case EggTier.EPIC:
            egg.originalHatchWaves = 50;
            break;
          case EggTier.LEGENDARY:
            egg.originalHatchWaves = 100;
            break;
          default:
            egg.originalHatchWaves = 20;
        }
      }

      // ✅ "초기화 여부"를 기본치 비교로 판단
      //   - 새로 생성된 알은 보통 hatchWaves 가 기본치와 같음(10/25/50/100)
      //   - 이미 진행 중이거나 세이브에서 불러온 알은 보통 더 작음
      if (egg.hatchWaves === undefined || egg.hatchWaves === egg.originalHatchWaves) {
        const target = Math.max(Math.floor(egg.originalHatchWaves * reductionFactor), 1);
        egg.hatchWaves = target;
        console.log(
          `[EggLapsePhase] ${egg.tier} 초기화: ${egg.originalHatchWaves} → ${egg.hatchWaves}`
            + (stacks ? ` (x${reductionFactor.toFixed(2)})` : ""),
        );
      } else {
        console.log(`[EggLapsePhase] ${egg.tier} 진행 유지: 남은 ${egg.hatchWaves}`);
      }
    });

    // 2) 매 웨이브마다 1 감소 & 부화 체크
    const eggsToHatch: Egg[] = [];
    globalScene.gameData.eggs.forEach(egg => {
      egg.hatchWaves = Math.max(egg.hatchWaves - 1, 0);

      if (egg.hatchWaves <= 0 || Overrides.EGG_IMMEDIATE_HATCH_OVERRIDE) {
        eggsToHatch.push(egg);
        console.log(`[EggLapsePhase] ${egg.tier} 부화!`);
      } else {
        const expectedWave = currentWave + egg.hatchWaves;
        console.log(
          `[EggLapsePhase] ${egg.tier} 남은 웨이브: ${egg.hatchWaves} (현재 ${currentWave} / 목표 ${expectedWave})`,
        );
      }
    });

    // 3) 이후 로직은 그대로
    const eggsToHatchCount = eggsToHatch.length;
    this.eggHatchData = [];

    if (eggsToHatchCount > 0) {
      if (eggsToHatchCount >= this.minEggsToSkip && globalScene.eggSkipPreference === 1) {
        globalScene.ui.showText(
          i18next.t("battle:eggHatching"),
          0,
          () => {
            globalScene.ui.showText(i18next.t("battle:eggSkipPrompt", { eggsToHatch: eggsToHatchCount }), 0);
            globalScene.ui.setModeWithoutClear(
              UiMode.CONFIRM,
              () => {
                this.hatchEggsSkipped(eggsToHatch);
                this.showSummary();
              },
              () => {
                this.hatchEggsRegular(eggsToHatch);
                this.end();
              },
              null,
              null,
              null,
              1000,
              true,
            );
          },
          100,
          true,
        );
      } else if (eggsToHatchCount >= this.minEggsToSkip && globalScene.eggSkipPreference === 2) {
        globalScene.phaseManager.queueMessage(i18next.t("battle:eggHatching"));
        this.hatchEggsSkipped(eggsToHatch);
        this.showSummary();
      } else {
        globalScene.phaseManager.queueMessage(i18next.t("battle:eggHatching"));
        this.hatchEggsRegular(eggsToHatch);
        this.end();
      }
    } else {
      this.end();
    }
  }

  hatchEggsRegular(eggsToHatch: Egg[]) {
    let eggsToHatchCount = eggsToHatch.length;
    for (const egg of eggsToHatch) {
      globalScene.phaseManager.unshiftNew("EggHatchPhase", this, egg, eggsToHatchCount);
      eggsToHatchCount--;
    }
  }

  hatchEggsSkipped(eggsToHatch: Egg[]) {
    for (const egg of eggsToHatch) {
      this.hatchEggSilently(egg);
    }
  }

  showSummary() {
    globalScene.phaseManager.unshiftNew("EggSummaryPhase", this.eggHatchData);
    this.end();
  }

  hatchEggSilently(egg: Egg) {
    const eggIndex = globalScene.gameData.eggs.findIndex(e => e.id === egg.id);
    if (eggIndex === -1) {
      return;
    }
    globalScene.gameData.eggs.splice(eggIndex, 1);

    const data = this.generatePokemon(egg);
    const pokemon = data.pokemon;
    if (pokemon.fusionSpecies) {
      pokemon.clearFusionSpecies();
    }

    if (pokemon.species.subLegendary) {
      globalScene.validateAchv(achvs.HATCH_SUB_LEGENDARY);
    }
    if (pokemon.species.legendary) {
      globalScene.validateAchv(achvs.HATCH_LEGENDARY);
    }
    if (pokemon.species.mythical) {
      globalScene.validateAchv(achvs.HATCH_MYTHICAL);
    }
    if (pokemon.isShiny()) {
      globalScene.validateAchv(achvs.HATCH_SHINY);
    }
  }

  /**
   * Apply and advance pity once per removed egg, before assets/summary are generated.
   * Normal and skipped hatches both use generatePokemon().
   */
  private applySameSpeciesEggPity(egg: Egg, pokemon: PlayerPokemon): void {
    if (egg.sourceType !== EggSourceType.SAME_SPECIES_EGG) {
      return;
    }

    const gameData = globalScene.gameData;
    // Use the actual hatched species (including the Phione -> Manaphy special roll).
    const species = pokemon.species;
    const speciesId = species.speciesId;
    const pity = (gameData.sameSpeciesEggPity[speciesId] ??= {
      shinyMisses: 0,
      variantMisses: 0,
    });

    // Preserve the original 1/x egg shiny roll. Only promote non-shiny results
    // during soft pity, with linearly increasing conditional probability.
    const attempt = pity.shinyMisses + 1;
    const span = Math.max(1, MAX_SAME_SPECIES_SHINY_INCREASE_COUNT - BASE_SAME_SPECIES_SHINY_INCREASE_COUNT);
    const progress = Math.max(0, attempt - BASE_SAME_SPECIES_SHINY_INCREASE_COUNT);
    if (
      !pokemon.shiny
      && (attempt >= MAX_SAME_SPECIES_SHINY_INCREASE_COUNT || (progress > 0 && randSeedInt(span) < progress))
    ) {
      pokemon.shiny = true;
      const roll = randSeedInt(10);
      pokemon.variant =
        !species.hasVariants() || roll >= SHINY_VARIANT_CHANCE
          ? VariantTier.STANDARD
          : roll >= SHINY_EPIC_CHANCE
            ? VariantTier.RARE
            : VariantTier.EPIC;
    }

    // A skipped batch has not registered its previous hatches in the dex yet.
    // Include those results so the next egg cannot waste a guaranteed variant.
    let caught = gameData.dexData[speciesId]?.caughtAttr ?? 0n;
    for (const previous of this.eggHatchData) {
      if (previous.pokemon.species.speciesId === speciesId) {
        caught |= previous.pokemon.getDexAttr() & species.getFullUnlocksData();
      }
    }
    const candidates = species.hasVariants()
      ? [VariantTier.STANDARD, VariantTier.RARE, VariantTier.EPIC]
      : [VariantTier.STANDARD];
    const flags = [DexAttr.DEFAULT_VARIANT, DexAttr.VARIANT_2, DexAttr.VARIANT_3];
    const missing = candidates.filter(variant => !(caught & DexAttr.SHINY) || !(caught & flags[variant]));

    if (pokemon.shiny) {
      pity.shinyMisses = 0;
      if (!species.hasVariants()) {
        pokemon.variant = VariantTier.STANDARD;
      }
      if (missing.length === 0 || missing.includes(pokemon.variant)) {
        pity.variantMisses = 0;
      } else if (pity.variantMisses + 1 >= MISSING_VARIANT_PITY_GUARANTEE) {
        pokemon.variant = missing[randSeedInt(missing.length)];
        pity.variantMisses = 0;
      } else {
        pity.variantMisses++;
      }
    } else {
      pity.shinyMisses = Math.min(attempt, MAX_SAME_SPECIES_SHINY_INCREASE_COUNT - 1);
      if (missing.length === 0) {
        pity.variantMisses = 0;
      }
    }

    // Shiny/variant are assigned after the Pokemon constructor during egg generation.
    pokemon.luck = pokemon.shiny ? pokemon.variant + 1 : 0;
  }

  generatePokemon(egg: Egg): EggHatchData {
    let ret: PlayerPokemon;
    let newHatchData: EggHatchData;
    globalScene.executeWithSeedOffset(
      () => {
        ret = egg.generatePlayerPokemon();
        // Separate deterministic stream so pity does not alter egg IV/mark rolls.
        globalScene.executeWithSeedOffset(
          () => this.applySameSpeciesEggPity(egg, ret),
          egg.id,
          "same-species-egg-pity",
        );
        newHatchData = new EggHatchData(ret, egg.eggMoveIndex);
        newHatchData.setDex();
        this.eggHatchData.push(newHatchData);
      },
      egg.id,
      EGG_SEED.toString(),
    );
    return newHatchData!;
  }
}
