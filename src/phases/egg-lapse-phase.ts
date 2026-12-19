import { globalScene } from "#app/global-scene";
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
import { getReadyEggs } from "#data/egg-turn-progress";
import { DexAttr } from "#enums/dex-attr";
import { EggSourceType } from "#enums/egg-source-types";
import { UiMode } from "#enums/ui-mode";
import { VariantTier } from "#enums/variant-tier";
import type { PlayerPokemon } from "#field/pokemon";
import { achvs } from "#system/achv";
import { randSeedInt } from "#utils/common";
import i18next from "i18next";

/**
 * Phase that hatches ready eggs. Turn progression is handled independently.
 * Also handles prompts for skipping animation, and calling the egg summary phase
 */
export class EggLapsePhase extends Phase {
  public readonly phaseName = "EggLapsePhase";
  private eggHatchData: EggHatchData[] = [];
  private readonly minEggsToSkip: number = 2;
  private pausedBattleBgm = false;

  constructor(private readonly resumeBattleBgm = false) {
    super();
  }

  /** Keep the current track/position intact for hatches in the middle of a battle. */
  beginHatchBgm(): void {
    if (this.resumeBattleBgm) {
      if (!this.pausedBattleBgm) {
        this.pausedBattleBgm = globalScene.pauseBgm();
      }
    } else {
      globalScene.fadeOutBgm(undefined, false);
    }
  }

  restoreHatchBgm(): void {
    if (this.pausedBattleBgm) {
      this.pausedBattleBgm = false;
      if (!globalScene.resumeBgm()) {
        globalScene.playBgm();
      }
    }
  }

  start() {
    super.start();

    // No decrement here: a hatch phase can be queued by several transition paths.
    const eggsToHatch = getReadyEggs();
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
    globalScene.phaseManager.unshiftNew("EggSummaryPhase", this.eggHatchData, this);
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
        newHatchData = new EggHatchData(ret, egg.eggMoveIndex, egg);
        newHatchData.setDex();
        this.eggHatchData.push(newHatchData);
      },
      egg.id,
      EGG_SEED.toString(),
    );
    return newHatchData!;
  }
}
