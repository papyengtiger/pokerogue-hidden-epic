import type { Ability } from "#abilities/ability";
import { CLASSIC_MODE_MYSTERY_ENCOUNTER_WAVES } from "#app/constants";
import { globalScene } from "#app/global-scene";
import { pokemonPrevolutions } from "#balance/pokemon-evolutions";
import { speciesStarterCosts } from "#balance/starters";
import { allAbilities } from "#data/data-lists";
import { getNatureName } from "#data/nature";
import { AbilityAttr } from "#enums/ability-attr";
import { AbilityId } from "#enums/ability-id";
import { BattlerTagType } from "#enums/battler-tag-type";
import { MysteryEncounterOptionMode } from "#enums/mystery-encounter-option-mode";
import { MysteryEncounterTier } from "#enums/mystery-encounter-tier";
import { MysteryEncounterType } from "#enums/mystery-encounter-type";
import { Nature } from "#enums/nature";
import { Passive as PassiveAttr } from "#enums/passive";
import type { SpeciesId } from "#enums/species-id";
import { getStatKey } from "#enums/stat";
import type { PlayerPokemon, Pokemon } from "#field/pokemon";
import type { PokemonHeldItemModifier } from "#modifiers/modifier";
import { queueEncounterMessage, showEncounterText } from "#mystery-encounters/encounter-dialogue-utils";
import type { EnemyPartyConfig } from "#mystery-encounters/encounter-phase-utils";
import {
  initBattleWithEnemyConfig,
  leaveEncounterWithoutBattle,
  selectPokemonForOption,
  setEncounterRewards,
} from "#mystery-encounters/encounter-phase-utils";
import { isPokemonValidForEncounterOptionSelection } from "#mystery-encounters/encounter-pokemon-utils";
import type { MysteryEncounter } from "#mystery-encounters/mystery-encounter";
import { MysteryEncounterBuilder } from "#mystery-encounters/mystery-encounter";
import { MysteryEncounterOptionBuilder } from "#mystery-encounters/mystery-encounter-option";
import { EncounterSceneRequirement } from "#mystery-encounters/mystery-encounter-requirements";
import { PokemonData } from "#system/pokemon-data";
import type { HeldModifierConfig } from "#types/held-modifier-config";
import type { OptionSelectItem } from "#ui/abstract-option-select-ui-handler";
import { randSeedShuffle } from "#utils/common";
import { getEnumValues } from "#utils/enums";
import i18next from "i18next";

/** The i18n namespace for the encounter */
const namespace = "mysteryEncounters/trainingSession";

/** Match the root-species unlock storage used by the starter UI. */
function getPassiveTrainingRootId(pokemon: Pokemon): SpeciesId {
  let speciesId = pokemon.species.speciesId;
  while (Object.prototype.hasOwnProperty.call(pokemonPrevolutions, speciesId)) {
    speciesId = pokemonPrevolutions[speciesId] as SpeciesId;
  }
  return speciesId;
}

function getPassiveTrainingStarterData(pokemon: Pokemon) {
  const rootId = getPassiveTrainingRootId(pokemon);
  const { gameData } = globalScene;
  // Rental/uncaught species must not grant permanent starter unlocks.
  if (
    !Object.prototype.hasOwnProperty.call(speciesStarterCosts, rootId)
    || !gameData.dexData[rootId]?.caughtAttr
  ) {
    return undefined;
  }
  return gameData.starterData[rootId];
}

function getPassiveTrainingText(ko: string, en: string): string {
  return (i18next.resolvedLanguage ?? i18next.language ?? "en").toLowerCase().startsWith("ko") ? ko : en;
}

function getPassiveTrainingChoices(pokemon: Pokemon): { index: number; ability: Ability }[] {
  const entry = getPassiveTrainingStarterData(pokemon);
  if (!entry) {
    return [];
  }
  const unlocks = entry.passiveUnlocks ?? (entry.passiveAttr & PassiveAttr.UNLOCKED ? 1 : 0);
  const choices: { index: number; ability: Ability }[] = [];
  const seen = new Set<AbilityId>();
  // getPassiveAbility can fall back to slot 0 for nonexistent slots.
  // Deduplicate by ability ID, preserving the real slot indices in the save.
  for (let index = 0; index < 4; index++) {
    const abilityId = pokemon.species.getPassiveAbility(pokemon.formIndex, index);
    const ability = allAbilities[abilityId];
    if (abilityId === AbilityId.NONE || !ability || seen.has(abilityId)) {
      continue;
    }
    seen.add(abilityId);
    if (!(unlocks & (1 << index))) {
      choices.push({ index, ability });
    }
  }
  return choices;
}

function getPassiveTrainingSelectionError(pokemon: Pokemon): string | null {
  const invalid = isPokemonValidForEncounterOptionSelection(pokemon, `${namespace}:invalidSelection`);
  if (invalid) {
    return invalid;
  }
  if (!getPassiveTrainingStarterData(pokemon)) {
    return getPassiveTrainingText(
      "스타팅에 등록된 포켓몬만 패시브를 해금할 수 있습니다.",
      "Only registered starters can unlock passives.",
    );
  }
  if (getPassiveTrainingChoices(pokemon).length === 0) {
    return getPassiveTrainingText(
      "해금할 수 있는 패시브가 없습니다.",
      "There are no remaining passives to unlock.",
    );
  }
  return null;
}

/** Disable the training choice when no legal member has a locked passive. */
class PassiveTrainingRequirement extends EncounterSceneRequirement {
  override meetsRequirement(): boolean {
    return globalScene.getPlayerParty().some(pokemon => getPassiveTrainingSelectionError(pokemon) === null);
  }

  override getDialogueToken(): [string, string] {
    return ["passiveTrainingAvailable", String(this.meetsRequirement())];
  }
}

/** Only called after victory, never during selection or setup. */
function unlockTrainedPassive(pokemon: PlayerPokemon, passiveIndex: number): boolean {
  const entry = getPassiveTrainingStarterData(pokemon);
  if (!entry || !getPassiveTrainingChoices(pokemon).some(choice => choice.index === passiveIndex)) {
    return false;
  }

  const previousUnlocks = entry.passiveUnlocks ?? (entry.passiveAttr & PassiveAttr.UNLOCKED ? 1 : 0);
  entry.passiveUnlocks = previousUnlocks | (1 << passiveIndex);
  entry.passiveAttr |= PassiveAttr.UNLOCKED | PassiveAttr.ENABLED;
  const savedIndex = entry.passiveIndex ?? 0;
  // Keep previously selected starter passives unless this is the first
  // unlock or the account's stored active slot is invalid.
  if (previousUnlocks === 0 || savedIndex < 0 || savedIndex >= 4 || !(previousUnlocks & (1 << savedIndex))) {
    entry.passiveIndex = passiveIndex;
  }
  pokemon.passive = true;
  pokemon.passiveIndex = passiveIndex;
  return true;
}

/**
 * Training Session encounter.
 * @see {@link https://github.com/pagefaultgames/pokerogue/issues/3802 | GitHub Issue #3802}
 * @see For biome requirements check {@linkcode mysteryEncountersByBiome}
 */
export const TrainingSessionEncounter: MysteryEncounter = MysteryEncounterBuilder.withEncounterType(
  MysteryEncounterType.TRAINING_SESSION,
)
  .withEncounterTier(MysteryEncounterTier.ULTRA)
  .withSceneWaveRangeRequirement(...CLASSIC_MODE_MYSTERY_ENCOUNTER_WAVES)
  .withScenePartySizeRequirement(2, 6, true) // Must have at least 2 unfainted pokemon in party
  .withFleeAllowed(false)
  .withHideWildIntroMessage(true)
  .withPreventGameStatsUpdates(true) // Do not count the Pokemon as seen or defeated since it is ours
  .withIntroSpriteConfigs([
    {
      spriteKey: "training_session_gear",
      fileRoot: "mystery-encounters",
      hasShadow: true,
      y: 6,
      x: 5,
      yShadow: -2,
    },
  ])
  .withIntroDialogue([
    {
      text: `${namespace}:intro`,
    },
  ])
  .setLocalizationKey(`${namespace}`)
  .withTitle(`${namespace}:title`)
  .withDescription(`${namespace}:description`)
  .withQuery(`${namespace}:query`)
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DEFAULT)
      .withHasDexProgress(true)
      .withDialogue({
        buttonLabel: `${namespace}:option.1.label`,
        buttonTooltip: `${namespace}:option.1.tooltip`,
        selected: [
          {
            text: `${namespace}:option.selected`,
          },
        ],
      })
      .withPreOptionPhase(async (): Promise<boolean> => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const onPokemonSelected = (pokemon: PlayerPokemon) => {
          encounter.misc = {
            playerPokemon: pokemon,
          };
        };

        // Only Pokemon that are not KOed/legal can be trained
        const selectableFilter = (pokemon: Pokemon) => {
          return isPokemonValidForEncounterOptionSelection(pokemon, `${namespace}:invalidSelection`);
        };

        return selectPokemonForOption(onPokemonSelected, undefined, selectableFilter);
      })
      .withOptionPhase(async () => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const playerPokemon: PlayerPokemon = encounter.misc.playerPokemon;

        // Spawn light training session with chosen pokemon
        // Every 50 waves, add +1 boss segment, capping at 5
        const segments = Math.min(2 + Math.floor(globalScene.currentBattle.waveIndex / 50), 5);
        const modifiers = new ModifiersHolder();
        const config = getEnemyConfig(playerPokemon, segments, modifiers);
        globalScene.removePokemonFromPlayerParty(playerPokemon, false);

        const onBeforeRewardsPhase = () => {
          encounter.setDialogueToken("stat1", "-");
          encounter.setDialogueToken("stat2", "-");
          // Add the pokemon back to party with IV boost
          let ivIndexes: any[] = [];
          playerPokemon.ivs.forEach((iv, index) => {
            if (iv < 31) {
              ivIndexes.push({ iv, index });
            }
          });

          // Improves 2 random non-maxed IVs
          // +10 if IV is < 10, +5 if between 10-20, and +3 if > 20
          // A 0-4 starting IV will cap in 6 encounters (assuming you always rolled that IV)
          // 5-14 starting IV caps in 5 encounters
          // 15-19 starting IV caps in 4 encounters
          // 20-24 starting IV caps in 3 encounters
          // 25-27 starting IV caps in 2 encounters
          let improvedCount = 0;
          while (ivIndexes.length > 0 && improvedCount < 2) {
            ivIndexes = randSeedShuffle(ivIndexes);
            const ivToChange = ivIndexes.pop();
            let newVal = ivToChange.iv;
            if (improvedCount === 0) {
              encounter.setDialogueToken("stat1", i18next.t(getStatKey(ivToChange.index)) ?? "");
            } else {
              encounter.setDialogueToken("stat2", i18next.t(getStatKey(ivToChange.index)) ?? "");
            }

            // Corrects required encounter breakpoints to be continuous for all IV values
            if (ivToChange.iv <= 21 && ivToChange.iv - (1 % 5) === 0) {
              newVal += 1;
            }

            newVal += ivToChange.iv <= 10 ? 10 : ivToChange.iv <= 20 ? 5 : 3;
            newVal = Math.min(newVal, 31);
            playerPokemon.ivs[ivToChange.index] = newVal;
            improvedCount++;
          }

          if (improvedCount > 0) {
            playerPokemon.calculateStats();
            globalScene.gameData.updateSpeciesDexIvs(playerPokemon.species.getRootSpeciesId(true), playerPokemon.ivs);
            globalScene.gameData.setPokemonCaught(playerPokemon, false);
          }

          // Add pokemon and mods back
          globalScene.getPlayerParty().push(playerPokemon);
          for (const mod of modifiers.value) {
            mod.pokemonId = playerPokemon.id;
            globalScene.addModifier(mod, true, false, false, true);
          }
          globalScene.updateModifiers(true);
          queueEncounterMessage(`${namespace}:option.1.finished`);
        };

        setEncounterRewards({ fillRemaining: true }, undefined, onBeforeRewardsPhase);

        await initBattleWithEnemyConfig(config);
      })
      .build(),
  )
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DEFAULT)
      .withHasDexProgress(true)
      .withDialogue({
        buttonLabel: `${namespace}:option.2.label`,
        buttonTooltip: `${namespace}:option.2.tooltip`,
        secondOptionPrompt: `${namespace}:option.2.selectPrompt`,
        selected: [
          {
            text: `${namespace}:option.selected`,
          },
        ],
      })
      .withPreOptionPhase(async (): Promise<boolean> => {
        // Open menu for selecting pokemon and Nature
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const onPokemonSelected = (pokemon: PlayerPokemon) => {
          // Return the options for nature selection
          return getEnumValues(Nature).map((nature: Nature) => {
            const option: OptionSelectItem = {
              label: getNatureName(nature, true, true, true),
              handler: () => {
                // Pokemon and second option selected
                encounter.setDialogueToken("nature", getNatureName(nature));
                encounter.misc = {
                  playerPokemon: pokemon,
                  chosenNature: nature,
                };
                return true;
              },
            };
            return option;
          });
        };

        // Only Pokemon that are not KOed/legal can be trained
        const selectableFilter = (pokemon: Pokemon) => {
          return isPokemonValidForEncounterOptionSelection(pokemon, `${namespace}:invalidSelection`);
        };

        return selectPokemonForOption(onPokemonSelected, undefined, selectableFilter);
      })
      .withOptionPhase(async () => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const playerPokemon: PlayerPokemon = encounter.misc.playerPokemon;

        // Spawn medium training session with chosen pokemon
        // Every 40 waves, add +1 boss segment, capping at 6
        const segments = Math.min(2 + Math.floor(globalScene.currentBattle.waveIndex / 40), 6);
        const modifiers = new ModifiersHolder();
        const config = getEnemyConfig(playerPokemon, segments, modifiers);
        globalScene.removePokemonFromPlayerParty(playerPokemon, false);

        const onBeforeRewardsPhase = () => {
          queueEncounterMessage(`${namespace}:option.2.finished`);
          // Add the pokemon back to party with Nature change
          playerPokemon.setCustomNature(encounter.misc.chosenNature);
          globalScene.gameData.unlockSpeciesNature(playerPokemon.species, encounter.misc.chosenNature);

          // Add pokemon and modifiers back
          globalScene.getPlayerParty().push(playerPokemon);
          for (const mod of modifiers.value) {
            mod.pokemonId = playerPokemon.id;
            globalScene.addModifier(mod, true, false, false, true);
          }
          globalScene.updateModifiers(true);
        };

        setEncounterRewards({ fillRemaining: true }, undefined, onBeforeRewardsPhase);

        await initBattleWithEnemyConfig(config);
      })
      .build(),
  )
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DEFAULT)
      .withHasDexProgress(true)
      .withDialogue({
        buttonLabel: `${namespace}:option.3.label`,
        buttonTooltip: `${namespace}:option.3.tooltip`,
        secondOptionPrompt: `${namespace}:option.3.selectPrompt`,
        selected: [
          {
            text: `${namespace}:option.selected`,
          },
        ],
      })
      .withPreOptionPhase(async (): Promise<boolean> => {
        // Open menu for selecting pokemon and ability to learn
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const onPokemonSelected = (pokemon: PlayerPokemon) => {
          // Return the options for ability selection
          const speciesForm = pokemon.getFusionSpeciesForm()
            ? pokemon.getFusionSpeciesForm()
            : pokemon.getSpeciesForm();
          const abilityCount = speciesForm.getAbilityCount();
          const abilities: Ability[] = new Array(abilityCount)
            .fill(null)
            .map((_val, i) => allAbilities[speciesForm.getAbility(i)]);

          const optionSelectItems: OptionSelectItem[] = [];
          abilities.forEach((ability: Ability, index) => {
            if (!optionSelectItems.some(o => o.label === ability.name)) {
              const option: OptionSelectItem = {
                label: ability.name,
                handler: () => {
                  // Pokemon and ability selected
                  encounter.setDialogueToken("ability", ability.name);
                  encounter.misc = {
                    playerPokemon: pokemon,
                    abilityIndex: index,
                  };
                  return true;
                },
                onHover: () => {
                  showEncounterText(ability.description, 0, 0, false);
                },
              };
              optionSelectItems.push(option);
            }
          });

          return optionSelectItems;
        };

        // Only Pokemon that are not KOed/legal can be trained
        const selectableFilter = (pokemon: Pokemon) => {
          return isPokemonValidForEncounterOptionSelection(pokemon, `${namespace}:invalidSelection`);
        };

        return selectPokemonForOption(onPokemonSelected, undefined, selectableFilter);
      })
      .withOptionPhase(async () => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const playerPokemon: PlayerPokemon = encounter.misc.playerPokemon;

        // Spawn hard training session with chosen pokemon
        // Every 30 waves, add +1 boss segment, capping at 6
        // Also starts with +1 to all stats
        const segments = Math.min(2 + Math.floor(globalScene.currentBattle.waveIndex / 30), 6);
        const modifiers = new ModifiersHolder();
        const config = getEnemyConfig(playerPokemon, segments, modifiers);
        config.pokemonConfigs![0].tags = [BattlerTagType.MYSTERY_ENCOUNTER_POST_SUMMON];
        globalScene.removePokemonFromPlayerParty(playerPokemon, false);

        const onBeforeRewardsPhase = () => {
          queueEncounterMessage(`${namespace}:option.3.finished`);
          // Add the pokemon back to party with ability change
          const abilityIndex = encounter.misc.abilityIndex;

          if (playerPokemon.getFusionSpeciesForm()) {
            playerPokemon.fusionAbilityIndex = abilityIndex;

            // Only update the fusion's dex data if the Pokemon is already caught in dex (ignore rentals)
            const rootFusionSpecies = playerPokemon.fusionSpecies?.getRootSpeciesId();
            if (
              rootFusionSpecies != null
              && speciesStarterCosts.hasOwnProperty(rootFusionSpecies)
              && !!globalScene.gameData.dexData[rootFusionSpecies].caughtAttr
            ) {
              globalScene.gameData.starterData[rootFusionSpecies].abilityAttr |=
                playerPokemon.fusionAbilityIndex !== 1 || playerPokemon.fusionSpecies?.ability2
                  ? 1 << playerPokemon.fusionAbilityIndex
                  : AbilityAttr.ABILITY_HIDDEN;
            }
          } else {
            playerPokemon.abilityIndex = abilityIndex;
          }

          playerPokemon.calculateStats();
          globalScene.gameData.setPokemonCaught(playerPokemon, false);

          // Add pokemon and mods back
          globalScene.getPlayerParty().push(playerPokemon);
          for (const mod of modifiers.value) {
            mod.pokemonId = playerPokemon.id;
            globalScene.addModifier(mod, true, false, false, true);
          }
          globalScene.updateModifiers(true);
        };

        setEncounterRewards({ fillRemaining: true }, undefined, onBeforeRewardsPhase);

        await initBattleWithEnemyConfig(config);
      })
      .build(),
  )
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DISABLED_OR_DEFAULT)
      .withHasDexProgress(true)
      .withSceneRequirement(new PassiveTrainingRequirement())
      .withDialogue({
        get buttonLabel() {
          return getPassiveTrainingText("패시브 해금", "Unlock Passive");
        },
        get buttonTooltip() {
          return getPassiveTrainingText(
            "포켓몬의 미해금 패시브 중 하나를 선택합니다. 훈련에서 승리하면 해당 패시브가 영구 해금됩니다.",
            "Select one locked passive. Win the training battle to permanently unlock it.",
          );
        },
        get disabledButtonTooltip() {
          return getPassiveTrainingText(
            "훈련 가능한 포켓몬 중 해금할 패시브가 남아 있는 포켓몬이 없습니다.",
            "No eligible party member has any locked passives remaining.",
          );
        },
        get secondOptionPrompt() {
          return getPassiveTrainingText("해금할 패시브를 선택하세요.", "Choose a passive to unlock.");
        },
        selected: [{ text: `${namespace}:option.selected` }],
      })
      .withPreOptionPhase(async (): Promise<boolean> => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const onPokemonSelected = (pokemon: PlayerPokemon): OptionSelectItem[] => {
          return getPassiveTrainingChoices(pokemon).map(({ index, ability }) => ({
            label: ability.name,
            handler: () => {
              encounter.misc = {
                playerPokemon: pokemon,
                chosenPassiveIndex: index,
              };
              return true;
            },
            onHover: () => {
              showEncounterText(ability.description, 0, 0, false);
            },
          }));
        };

        return selectPokemonForOption(onPokemonSelected, undefined, getPassiveTrainingSelectionError);
      })
      .withOptionPhase(async () => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        const playerPokemon: PlayerPokemon = encounter.misc.playerPokemon;
        const chosenPassiveIndex: number = encounter.misc.chosenPassiveIndex;
        const chosenPassive = getPassiveTrainingChoices(playerPokemon).find(choice => choice.index === chosenPassiveIndex);
        if (!chosenPassive) {
          // Never start a training battle if the selected slot is no longer locked.
          leaveEncounterWithoutBattle(true);
          return;
        }

        // Match the difficulty and normal rewards of regular ability training.
        const segments = Math.min(2 + Math.floor(globalScene.currentBattle.waveIndex / 30), 6);
        const modifiers = new ModifiersHolder();
        const config = getEnemyConfig(playerPokemon, segments, modifiers);
        config.pokemonConfigs![0].tags = [BattlerTagType.MYSTERY_ENCOUNTER_POST_SUMMON];
        globalScene.removePokemonFromPlayerParty(playerPokemon, false);

        let rewardApplied = false;
        const onBeforeRewardsPhase = () => {
          if (rewardApplied) {
            return;
          }
          rewardApplied = true;

          const unlocked = unlockTrainedPassive(playerPokemon, chosenPassiveIndex);
          if (unlocked) {
            playerPokemon.calculateStats();
            queueEncounterMessage(getPassiveTrainingText(
              `${playerPokemon.getNameToRender()}의 패시브 ${chosenPassive.ability.name}을(를) 해금했다!`,
              `${playerPokemon.getNameToRender()} unlocked the passive ${chosenPassive.ability.name}!`,
            ));
          }

          // Restore the trained party member and its original held items.
          globalScene.getPlayerParty().push(playerPokemon);
          for (const mod of modifiers.value) {
            mod.pokemonId = playerPokemon.id;
            globalScene.addModifier(mod, true, false, false, true);
          }
          globalScene.updateModifiers(true);

          if (unlocked) {
            void globalScene.gameData.saveSystem().then(success => {
              if (!success) {
                return globalScene.reset(true);
              }
            }).catch(error => {
              console.error("Failed to save trained passive unlock", error);
              return globalScene.reset(true);
            });
          }
        };

        setEncounterRewards({ fillRemaining: true }, undefined, onBeforeRewardsPhase);
        await initBattleWithEnemyConfig(config);
      })
      .build(),
  )
  .withSimpleOption(
    {
      buttonLabel: `${namespace}:option.4.label`,
      buttonTooltip: `${namespace}:option.4.tooltip`,
      selected: [
        {
          text: `${namespace}:option.4.selected`,
        },
      ],
    },
    async () => {
      // Leave encounter with no rewards or exp
      leaveEncounterWithoutBattle(true);
      return true;
    },
  )
  .build();

function getEnemyConfig(playerPokemon: PlayerPokemon, segments: number, modifiers: ModifiersHolder): EnemyPartyConfig {
  playerPokemon.resetSummonData();

  // Passes modifiers by reference
  modifiers.value = playerPokemon.getHeldItems();
  const modifierConfigs = modifiers.value.map(mod => {
    return {
      modifier: mod.clone(),
      isTransferable: false,
      stackCount: mod.stackCount,
    };
  }) as HeldModifierConfig[];

  const data = new PokemonData(playerPokemon);
  return {
    pokemonConfigs: [
      {
        species: playerPokemon.species,
        isBoss: true,
        bossSegments: segments,
        formIndex: playerPokemon.formIndex,
        level: playerPokemon.level,
        dataSource: data,
        modifierConfigs,
      },
    ],
  };
}

class ModifiersHolder {
  public value: PokemonHeldItemModifier[] = [];
}
