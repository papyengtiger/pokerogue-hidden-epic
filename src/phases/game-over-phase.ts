import { pokerogueApi } from "#api/pokerogue-api";
import { clientSessionId } from "#app/account";
import { getGameMode } from "#app/game-mode";
import { globalScene } from "#app/global-scene";
import { pokemonEvolutions } from "#balance/pokemon-evolutions";
import { bypassLogin } from "#constants/app-constants";
import { anotherStory } from "#data/another/another-story";
import { modifierTypes } from "#data/data-lists";
import { getCharVariantFromDialogue } from "#data/dialogue";
import { completeEggHatchTurn, hasReadyEggsForBattle } from "#data/egg-turn-progress";
import { GENESIS_PUBLIC_ENABLED } from "#data/genesis/genesis-battles";
import { getGenesisEnding } from "#data/genesis/genesis-story";
import type { PokemonSpecies } from "#data/pokemon-species";
import { theOther300Story } from "#data/theother/theother-300-story";
import { resetTrapRunState } from "#data/trap/trap-session";
import { BattleType } from "#enums/battle-type";
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { PlayerGender } from "#enums/player-gender";
import { TrainerType } from "#enums/trainer-type";
import { UiMode } from "#enums/ui-mode";
import { Unlockables } from "#enums/unlockables";
import type { Pokemon } from "#field/pokemon";
import { BattlePhase } from "#phases/battle-phase";
import type { EndCardPhase } from "#phases/end-card-phase";
import { achvs, ChallengeAchv } from "#system/achv";
import { ArenaData } from "#system/arena-data";
import { ChallengeData } from "#system/challenge-data";
import { ModifierData as PersistentModifierData } from "#system/modifier-data";
import { PokemonData } from "#system/pokemon-data";
import { RibbonData, type RibbonFlag } from "#system/ribbons/ribbon-data";
import { awardRibbonsToSpeciesLine } from "#system/ribbons/ribbon-methods";
import { TrainerData } from "#system/trainer-data";
import { trainerConfigs } from "#trainers/trainer-config";
import type { SessionSaveData } from "#types/save-data";
import { checkSpeciesValidForChallenge, isNuzlockeChallenge } from "#utils/challenge-utils";
import { isLocalServerConnected } from "#utils/common";
import { getPokemonSpecies } from "#utils/pokemon-utils";
import i18next from "i18next";

/**
 * The Other: +100 candies per member of the final player party.
 * Receipt stores a fixed target before saving so that a repeated clear,
 * including retries after a failed save, never adds the same reward twice.
 */
async function claimTheOtherClearCandies(): Promise<void> {
  const scene = globalScene;
  if (
    scene.gameMode.modeId !== GameModes.THEOTHER
    || scene.currentBattle.waveIndex !== 300
    || scene.theOther300Stage !== 2
  ) {
    return;
  }

  const party = scene.getPlayerParty();
  const ids = party.map(pokemon => pokemon.id).sort((a, b) => a - b);
  const key = `theOtherClearCandy:v1:${JSON.stringify([scene.seed, scene.sessionSlotId, ids])}`;
  type CandyReceipt = { targets: Record<string, number>; done: boolean };
  let receipt: CandyReceipt | null = null;
  try {
    const value = localStorage.getItem(key);
    if (value) {
      const parsed = JSON.parse(value) as CandyReceipt;
      if (parsed && typeof parsed.targets === "object") {
        receipt = parsed;
      }
    }
  } catch (error) {
    console.error("[THEOTHER_CANDY_RECEIPT_READ_ERROR]", error);
    throw error;
  }

  if (receipt?.done) {
    return;
  }
  if (!receipt) {
    const amounts: Record<string, number> = {};
    for (const pokemon of party) {
      const rootId = pokemon.species.getRootSpeciesId();
      if (scene.gameData.starterData[rootId]) {
        amounts[rootId] = (amounts[rootId] ?? 0) + 100;
      }
    }
    const targets: Record<string, number> = {};
    for (const [id, amount] of Object.entries(amounts)) {
      targets[id] = (scene.gameData.starterData[Number(id)]?.candyCount ?? 0) + amount;
    }
    receipt = { targets, done: false };
    localStorage.setItem(key, JSON.stringify(receipt));
  }

  for (const [id, target] of Object.entries(receipt.targets)) {
    const data = scene.gameData.starterData[Number(id)];
    if (data) {
      data.candyCount = Math.max(data.candyCount ?? 0, target);
    }
  }
  const saved = await scene.gameData.saveSystem();
  if (!saved) {
    throw new Error("[THEOTHER_CANDY_SAVE_FAILED] Final party candy reward was not saved");
  }
  receipt.done = true;
  localStorage.setItem(key, JSON.stringify(receipt));
  console.log("[THEOTHER_CLEAR_CANDY_AWARDED]", receipt.targets);
}

export class GameOverPhase extends BattlePhase {
  public readonly phaseName = "GameOverPhase";
  private isVictory: boolean;

  private clearType: "NORMAL" | "QUEST";

  private firstRibbons: PokemonSpecies[] = [];

  constructor(isVictory = false, clearType: "NORMAL" | "QUEST" = "NORMAL") {
    super();

    this.isVictory = isVictory;
    this.clearType = clearType;
  }

  start() {
    super.start();

    // A final faint can jump directly here without TurnEndPhase or BattleEndPhase.
    completeEggHatchTurn();
    if (hasReadyEggsForBattle()) {
      // PhaseTree runs siblings FIFO: hatch first, then resume the same GameOver arguments.
      // Do not start ending/retry logic until the ready eggs have been processed.
      globalScene.phaseManager.removeAllPhasesOfType("EggLapsePhase");
      globalScene.phaseManager.unshiftNew("EggLapsePhase", false);
      globalScene.phaseManager.unshiftNew("GameOverPhase", this.isVictory, this.clearType);
      return this.end();
    }

    globalScene.phaseManager.hideAbilityBar();

    // Failsafe if players somehow skip floor 200 in classic mode
    if (globalScene.gameMode.isClassic && globalScene.currentBattle.waveIndex > 200) {
      this.isVictory = true;
    }

    // Handle Mystery Encounter special Game Over cases
    // Situations such as when player lost a battle, but it isn't treated as full Game Over
    if (
      !this.isVictory
      && globalScene.currentBattle.mysteryEncounter?.onGameOver
      && !globalScene.currentBattle.mysteryEncounter.onGameOver()
    ) {
      // Do not end the game
      return this.end();
    }
    // Otherwise, continue standard Game Over logic

    if (this.isVictory && globalScene.gameMode.isEndless) {
      const genderIndex = globalScene.gameData.gender ?? PlayerGender.UNSET;
      const genderStr = PlayerGender[genderIndex].toLowerCase();
      globalScene.ui.showDialogue(
        i18next.t("miscDialogue:endingEndless", { context: genderStr }),
        i18next.t("miscDialogue:endingName"),
        0,
        () => this.handleGameOver(),
      );
    } else if (this.isVictory || !globalScene.enableRetries) {
      this.handleGameOver();
    } else {
      const isPracticeBattle = (globalScene.currentBattle as any)?.isPracticeBattle === true;

      const retryMessage = isPracticeBattle
        ? "연습모드에서 모든 포켓몬이 기절했습니다.\n다시 처음부터 도전하시겠습니까?"
        : i18next.t("battle:retryBattle");

      globalScene.ui.showText(retryMessage, null, () => {
        globalScene.ui.setMode(
          UiMode.CONFIRM,
          () => {
            globalScene.ui.fadeOut(1250).then(() => {
              const wasPracticeBattle =
                (globalScene.currentBattle as any)?.isPracticeBattle === true
                || globalScene.gameMode?.modeId === GameModes.PRACTICE;

              console.log("[RETRY_PRACTICE_CHECK]", { wasPracticeBattle });

              if (wasPracticeBattle) {
                console.log("[PRACTICE_RETRY_START]");

                (globalScene as any).practiceTurnResult = null;
                (globalScene as any).practiceLastResult = null;

                globalScene.phaseManager.clearAllPhases();
                globalScene.ui.clearText();

                globalScene.gameMode = getGameMode(GameModes.PRACTICE);

                const battle = globalScene.newBattle(1, BattleType.WILD, undefined, false) as any;

                battle.turnCommands = [];
                battle.preTurnCommands = [];
                battle.commandPhase = null;
                battle.cancelledMove = false;
                battle.started = false;
                battle.enemySwitchCounter = 0;

                battle.isPracticeBattle = true;
                battle.waveIndex = 1;

                console.log("[PRACTICE_RETRY_RESET]", {
                  turnCommands: battle.turnCommands,
                  preTurnCommands: battle.preTurnCommands,
                  started: battle.started,
                  waveIndex: battle.waveIndex,
                });

                globalScene.phaseManager.unshiftNew("PracticeEncounterPhase");

                globalScene.ui.fadeIn(250).then(() => {
                  console.log("[PRACTICE_RETRY_READY]");
                  this.end();
                });

                return;
              }

              globalScene.reset();
              globalScene.phaseManager.clearPhaseQueue();

              globalScene.gameData.loadSession(globalScene.sessionSlotId).then(() => {
                globalScene.phaseManager.pushNew("EncounterPhase", true);

                const availablePartyMembers = globalScene.getPokemonAllowedInBattle().length;

                globalScene.phaseManager.pushNew("SummonPhase", 0);

                if (globalScene.currentBattle.double && availablePartyMembers > 1) {
                  globalScene.phaseManager.pushNew("SummonPhase", 1);
                }

                globalScene.ui.fadeIn(1250);
                this.end();
              });
            });
          },
          () => this.handleGameOver(),
          false,
          0,
          0,
          1000,
        );
      });
    }
  }

  /**
   * Submethod of {@linkcode handleGameOver} that awards ribbons to Pokémon in the player's party based on the current
   * game mode and challenges.
   */
  private awardRibbons(): void {
    let ribbonFlags = 0n;
    for (const challenge of globalScene.gameMode.challenges) {
      const ribbon = challenge.ribbonAwarded;
      if (challenge.value && ribbon) {
        ribbonFlags |= ribbon;
      }
    }
    // Block other ribbons if flip stats or inverse is active
    const flip_or_inverse = ribbonFlags & (RibbonData.FLIP_STATS | RibbonData.INVERSE);
    if (flip_or_inverse) {
      ribbonFlags = flip_or_inverse;
    } else {
      if (globalScene.gameMode.isClassic) {
        ribbonFlags |= RibbonData.CLASSIC;
      }
      if (isNuzlockeChallenge()) {
        ribbonFlags |= RibbonData.NUZLOCKE;
      }
    }
    // Award ribbons to all Pokémon in the player's party that are considered valid
    // for the current game mode and challenges.
    for (const pokemon of globalScene.getPlayerParty()) {
      const species = pokemon.species;
      if (
        checkSpeciesValidForChallenge(
          species,
          globalScene.gameData.getSpeciesDexAttrProps(species, pokemon.getDexAttr()),
          false,
        )
      ) {
        awardRibbonsToSpeciesLine(species.speciesId, ribbonFlags as RibbonFlag);
      }
    }
  }

  handleGameOver(): void {
    const isQuestClear = this.clearType === "QUEST";
    if (this.isVictory && globalScene.gameMode.modeId === GameModes.THEOTHER) {
      console.log("[THEOTHER_CLEAR_UNLOCK_CHECK]", {
        wave: globalScene.currentBattle.waveIndex,
        stage: globalScene.theOther300Stage,
        isQuestClear,
      });
    }
    // 네크로즈마 1·2페이즈에서 승리 처리로 잘못 진입하면 세션 클리어를 막습니다.
    // 전투 전환 로직 자체는 앞서 제공한 네크로즈마 패치가 담당합니다.
    if (
      this.isVictory
      && !isQuestClear
      && globalScene.gameMode.modeId === GameModes.ANOTHER
      && globalScene.currentBattle.waveIndex === 400
      && globalScene.another400Stage !== 2
    ) {
      console.error("[ANOTHER_400_EARLY_GAMEOVER_BLOCKED]", globalScene.another400Stage);
      globalScene.ui.showText("네크로즈마의 마지막 형태까지 쓰러뜨려야 클리어할 수 있습니다.");
      return;
    }

    const doGameOver = (newClear: boolean) => {
      globalScene.disableMenu = true;
      globalScene.time.delayedCall(1000, () => {
        let firstClear = false;
        if (this.isVictory) {
          if (!isQuestClear && globalScene.gameMode.modeId !== GameModes.PRACTICE) {
            const baseRp = globalScene.gameMode.isClassic
              ? 10000
              : globalScene.gameMode.isDaily
                ? 7000
                : globalScene.gameMode.isEndless
                  ? 15000
                  : globalScene.gameMode.isChallenge
                    ? 12000
                    : 0;

            const difficulty = globalScene.gameMode.difficulty;

            const rpMultiplier =
              difficulty === GameDifficulty.EASY ? 0.5 : difficulty === GameDifficulty.HARD ? 1.5 : 1;

            const bonusRp = Math.floor(baseRp * rpMultiplier);

            globalScene.gameData.addRoguePoints(bonusRp);

            console.log("[DIFFICULTY_CLEAR_RP]", {
              mode: globalScene.gameMode.modeId,
              difficulty,
              baseRp,
              multiplier: rpMultiplier,
              bonusRp,
            });
          }

          if (!isQuestClear && globalScene.gameMode.isClassic) {
            firstClear = globalScene.validateAchv(achvs.CLASSIC_VICTORY);
            globalScene.validateAchv(achvs.UNEVOLVED_CLASSIC_VICTORY);
            globalScene.gameData.gameStats.sessionsWon++;
            for (const pokemon of globalScene.getPlayerParty()) {
              this.awardFirstClassicCompletion(pokemon);
              if (pokemon.species.getRootSpeciesId() !== pokemon.species.getRootSpeciesId(true)) {
                this.awardFirstClassicCompletion(pokemon, true);
              }
            }
            this.awardRibbons();
          } else if (!isQuestClear && globalScene.gameMode.isDaily && newClear) {
            globalScene.gameData.gameStats.dailyRunSessionsWon++;
            globalScene.validateAchv(achvs.DAILY_VICTORY);
          }
        }

        const fadeDuration = this.isVictory ? 10000 : 5000;
        globalScene.fadeOutBgm(fadeDuration, true);
        const activeBattlers = globalScene.getField().filter(p => p?.isActive(true));
        activeBattlers.map(p => p.hideInfo());
        globalScene.ui.fadeOut(fadeDuration).then(() => {
          activeBattlers.map(a => a.setVisible(false));

          globalScene.pbTray?.setVisible(false);
          globalScene.pbTrayEnemy?.setVisible(false);

          globalScene.setFieldScale(1, true);
          globalScene.phaseManager.clearPhaseQueue();
          globalScene.ui.clearText();

          if (this.isVictory && !isQuestClear && globalScene.gameMode.isChallenge) {
            globalScene.gameMode.challenges.forEach(c => globalScene.validateAchvs(ChallengeAchv, c));
          }

          const clear = async (endCardPhase?: EndCardPhase) => {
            if (this.isVictory) {
              const isTutorial = globalScene.gameMode.modeId === GameModes.TUTORIAL;

              // 해금 처리를 먼저 실행
              if (!isQuestClear && (newClear || isTutorial)) {
                this.handleUnlocks();
              }

              // Rayquaza phase 2 victory ONLY. Save candies before clearing the run.
              if (
                !isQuestClear
                && globalScene.gameMode.modeId === GameModes.THEOTHER
                && globalScene.currentBattle.waveIndex === 300
                && globalScene.theOther300Stage === 2
              ) {
                try {
                  await claimTheOtherClearCandies();
                } catch (error) {
                  console.error("[THEOTHER_CANDY_REWARD_FAILED] Clear finalization postponed", error);
                  // Do not finalize the run until the candy receipt has been saved.
                  globalScene.ui.showText("사탕 보상 저장에 실패했습니다. 저장 상태를 확인해 주세요.");
                  return;
                }

                // 레쿠쟈 최종 2차전까지 모두 승리했을 때만 어나더 게이트 해금.
                // 디 아더 중간 전투나 300층의 앞선 단계에서는 실행되지 않습니다.
                try {
                  const wasUnlocked = globalScene.gameData.unlocks[Unlockables.ANOTHER_GATE_MODE] === true;
                  const unlocked = await globalScene.gameData.unlockAnotherGateOnTheOtherClear();
                  if (!unlocked) {
                    console.error("[ANOTHER_GATE_UNLOCK_FAILED] Clear finalization postponed");
                    globalScene.ui.showText("어나더 게이트 해금 저장에 실패했습니다. 저장 상태를 확인해 주세요.");
                    return;
                  }
                  if (!wasUnlocked) {
                    globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.ANOTHER_GATE_MODE);
                  }
                } catch (error) {
                  console.error("[ANOTHER_GATE_UNLOCK_EXCEPTION] Clear finalization postponed", error);
                  globalScene.ui.showText("어나더 게이트 해금 저장에 실패했습니다. 저장 상태를 확인해 주세요.");
                  return;
                }
              }

              // Only actual Another final victory can unlock Genesis (not an intermediate form or quest clear).
              if (
                !isQuestClear
                && globalScene.gameMode.modeId === GameModes.ANOTHER
                && globalScene.currentBattle.waveIndex === 400
                && globalScene.another400Stage === 2
              ) {
                const wasUnlocked = globalScene.gameData.unlocks[Unlockables.GENESIS_MODE] === true;
                if (!(await globalScene.gameData.unlockGenesisOnAnotherClear())) {
                  globalScene.ui.showText("제네시스 해금 저장에 실패했습니다. 저장 상태를 확인해 주세요.");
                  return;
                }
                if (GENESIS_PUBLIC_ENABLED && !wasUnlocked) {
                  globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.GENESIS_MODE);
                }
              }

              // Genesis workshop/mine unlock is a *clear* reward, not an entry unlock.
              // VictoryPhase already validates the final M.E.W.2.0 KO and roster.
              if (
                !isQuestClear
                && globalScene.gameMode.modeId === GameModes.GENESIS
                && globalScene.gameMode.isWaveFinal(globalScene.currentBattle.waveIndex)
              ) {
                const wasUnlocked = globalScene.gameData.isUnlocked(Unlockables.GENESIS_CLEARED);
                if (!(await globalScene.gameData.unlockGenesisFacilitiesOnClear())) {
                  await globalScene.ui.fadeIn(250);
                  globalScene.ui.showText("공방·로그광산 해금 저장에 실패했습니다. 저장 상태를 확인해 주세요.");
                  return;
                }
                if (!wasUnlocked) {
                  globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.GENESIS_CLEARED);
                }
              }

              // 종료 전 시스템 데이터 스냅샷을 남기고, 서버 저장 실패 시 종료하지 않는다.
              // 주의: saveSystem()은 로컬 캐시를 먼저 갱신하므로 원본을 별도로 보존한다.
              if (globalScene.gameMode.modeId !== GameModes.PRACTICE) {
                const data = globalScene.gameData;
                const beforeStorage = data.getStorageItems().map(item => ({ ...item }));
                const beforeRunStorage = data.getRunStorageItems().map(item => ({ ...item }));
                console.log("[GAME_OVER_STORAGE_BEFORE]", {
                  roguePoints: data.roguePoints,
                  bankRoguePoints: data.bankRoguePoints,
                  storageCount: beforeStorage.length,
                  runStorageCount: beforeRunStorage.length,
                  storageItems: beforeStorage,
                  runStorageItems: beforeRunStorage,
                });

                data.depositRemainingRunItemsToStorage(
                  this.isVictory && !isQuestClear && globalScene.gameMode.difficulty === GameDifficulty.HARD,
                );
                console.log("[GAME_OVER_STORAGE_AFTER_DEPOSIT]", {
                  roguePoints: data.roguePoints,
                  bankRoguePoints: data.bankRoguePoints,
                  storageCount: data.getStorageItems().length,
                  runStorageCount: data.getRunStorageItems().length,
                });

                let saved = false;
                try {
                  saved = await data.saveSystem();
                } catch (error) {
                  console.error("[GAME_OVER_SYSTEM_SAVE_EXCEPTION]", error);
                }
                console.log("[GAME_OVER_SYSTEM_SAVE_RESULT]", {
                  saved,
                  roguePoints: data.roguePoints,
                  storageCount: data.getStorageItems().length,
                });
                if (!saved) {
                  // 메모리에서 원래 상태를 유지해 재진입 시 회수 중복을 막는다.
                  // 저장 실패 후 자동 종료하면 미저장 보상이 사라질 위험이 있다.
                  data.storageItems = beforeStorage;
                  data.runStorageItems = beforeRunStorage;
                  console.error("[GAME_OVER_SAVE_BLOCKED] 시스템 저장 실패로 종료를 중단했습니다.");
                  globalScene.ui.fadeIn(250).then(() => {
                    globalScene.ui.showText(
                      "시스템 저장에 실패하여 종료를 중단했습니다. 새로고침하지 말고 관리자에게 알려 주세요.",
                    );
                  });
                  return;
                }
              }

              const difficulty = globalScene.gameMode.isEndless
                ? GameDifficulty.NORMAL
                : globalScene.gameMode.difficulty;

              const clearVoucher =
                difficulty === GameDifficulty.EASY
                  ? modifierTypes.VOUCHER_PLUS
                  : difficulty === GameDifficulty.HARD
                    ? modifierTypes.VOUCHER_GOLDEN
                    : modifierTypes.VOUCHER_PREMIUM;

              // 기존 클리어 보상 유지
              if (newClear && !isQuestClear) {
                for (const species of this.firstRibbons) {
                  globalScene.phaseManager.unshiftNew("RibbonModifierRewardPhase", clearVoucher, species);
                }

                if (!firstClear) {
                  globalScene.phaseManager.unshiftNew("GameOverModifierRewardPhase", modifierTypes.VOUCHER_PREMIUM);
                }
              }
            }

            this.getRunHistoryEntry().then(runHistoryEntry => {
              globalScene.gameData.saveRunHistory(runHistoryEntry, this.isVictory && !isQuestClear);
              resetTrapRunState();

              globalScene.phaseManager.pushNew("PostGameOverPhase", globalScene.sessionSlotId, endCardPhase);

              this.end();
            });
          };

          if (this.isVictory && !isQuestClear && globalScene.gameMode.isClassic) {
            const dialogueKey = "miscDialogue:ending";

            if (!globalScene.ui.shouldSkipDialogue(dialogueKey)) {
              globalScene.ui.fadeIn(500).then(() => {
                const genderIndex = globalScene.gameData.gender ?? PlayerGender.UNSET;
                const genderStr = PlayerGender[genderIndex].toLowerCase();
                // Dialogue has to be retrieved so that the rival's expressions can be loaded and shown via getCharVariantFromDialogue
                const dialogue = i18next.t(dialogueKey, { context: genderStr });
                globalScene.charSprite
                  .showCharacter(
                    `rival_${globalScene.gameData.gender === PlayerGender.FEMALE ? "m" : "f"}`,
                    getCharVariantFromDialogue(dialogue),
                  )
                  .then(() => {
                    globalScene.ui.showDialogue(
                      dialogueKey,
                      globalScene.gameData.gender === PlayerGender.FEMALE
                        ? trainerConfigs[TrainerType.RIVAL].name
                        : trainerConfigs[TrainerType.RIVAL].nameFemale,
                      null,
                      () => {
                        globalScene.ui.fadeOut(500).then(() => {
                          globalScene.charSprite.hide().then(() => {
                            const endCardPhase = globalScene.phaseManager.create("EndCardPhase");
                            globalScene.phaseManager.unshiftPhase(endCardPhase);
                            clear(endCardPhase);
                          });
                        });
                      },
                    );
                  });
              });
            } else {
              const endCardPhase = globalScene.phaseManager.create("EndCardPhase");
              globalScene.phaseManager.unshiftPhase(endCardPhase);
              clear(endCardPhase);
            }
          } else if (
            this.isVictory
            && !isQuestClear
            && globalScene.gameMode.modeId === GameModes.TUTORIAL
            && globalScene.currentBattle.waveIndex === 50
          ) {
            // 튜토리얼: 50층 마지막 전투를 이긴 뒤 환영 대사 → 전용 엔딩카드.
            // 이전 웨이브의 진입 이벤트에서는 캡틴R을 등장시키지 않습니다.
            const finishTutorialEnding = (): void => {
              globalScene.ui.fadeOut(500).then(() => {
                const endCardPhase = globalScene.phaseManager.create("EndCardPhase");
                globalScene.phaseManager.unshiftPhase(endCardPhase);
                void clear(endCardPhase);
              });
            };

            const endingKeys = [
              "ending01",
              "ending02",
              "ending03",
              "ending04",
              "ending05",
              "ending06",
              "ending07",
              "ending08",
              "ending09",
            ];

            const showEndingLine = (index: number): void => {
              if (index >= endingKeys.length) {
                finishTutorialEnding();
                return;
              }

              const key = `tutorialStory:${endingKeys[index]}`;
              if (!i18next.exists(key)) {
                console.warn("[TUTORIAL_ENDING_MISSING]", key);
                showEndingLine(index + 1);
                return;
              }
              globalScene.ui.showText(i18next.t(key), null, () => showEndingLine(index + 1), 0, true);
            };

            globalScene.ui.fadeIn(500).then(() => showEndingLine(0));
          } else if (
            this.isVictory
            && !isQuestClear
            && globalScene.gameMode.modeId === GameModes.GENESIS
            && globalScene.currentBattle.waveIndex === 400
          ) {
            const lines = getGenesisEnding(i18next.language);
            const advance = (index: number): void => {
              if (index >= lines.length) {
                globalScene.ui.fadeOut(500).then(() => {
                  const endCardPhase = globalScene.phaseManager.create("EndCardPhase");
                  globalScene.phaseManager.unshiftPhase(endCardPhase);
                  void clear(endCardPhase);
                });
                return;
              }
              const [speaker, message] = lines[index];
              globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
            };
            globalScene.ui.fadeIn(500).then(() => advance(0));
          } else if (
            this.isVictory
            && !isQuestClear
            && globalScene.gameMode.modeId === GameModes.ANOTHER
            && globalScene.currentBattle.waveIndex === 400
            && globalScene.another400Stage === 2
          ) {
            const lines = anotherStory.ending;
            const advance = (index: number): void => {
              if (index >= lines.length) {
                // 네크로즈마 최종 페이즈 승리 후 모든 엔딩 대사가 종료되면
                // 어나더 게이트 전용 엔딩 카드(another_ending)를 보여줍니다.
                // 실제 이미지 선택은 EndCardPhase가 담당하며,
                // 보상/저장/런 종료는 기존 clear() 흐름에서 처리합니다.
                globalScene.ui.fadeOut(500).then(() => {
                  const endCardPhase = globalScene.phaseManager.create("EndCardPhase");
                  globalScene.phaseManager.unshiftPhase(endCardPhase);
                  void clear(endCardPhase);
                });
                return;
              }
              const [speaker, message] = lines[index];
              globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
            };
            globalScene.ui.fadeIn(500).then(() => advance(0));
          } else if (
            this.isVictory
            && !isQuestClear
            && globalScene.gameMode.modeId === GameModes.THEOTHER
            && globalScene.currentBattle.waveIndex === 300
          ) {
            // 디 아더 최종전 승리 뒤에만 연출. 다른 모드 엔딩은 그대로 유지합니다.
            const female = globalScene.gameData.gender === PlayerGender.FEMALE;
            const lines: readonly (readonly [string, string])[] = [
              ...theOther300Story.rayquazaWin,
              ...theOther300Story.legendsTalk,
              ...(female ? theOther300Story.endingFemale : theOther300Story.endingMale),
            ];
            // 기존 모든 엔딩 대사가 끝나면 성별 전용 CG를 표시합니다.
            // 이미지를 넘긴 후에만 기존 보상/저장 흐름(clear)을 재개합니다.
            const showTheOtherEndingCg = (): void => {
              const imageKey = female ? "theother_ending_female" : "theother_ending_male";
              const imagePath = `/images/cg/${imageKey}.png`;

              const displayImage = (): void => {
                const texture = globalScene.textures.get(imageKey);
                if (!texture || !globalScene.textures.exists(imageKey)) {
                  console.warn("[THEOTHER_ENDING_CG_MISSING]", imagePath);
                  void clear();
                  return;
                }

                globalScene.ui.clearText();
                const handler = globalScene.ui.getMessageHandler();
                handler.bg.setVisible(false);
                handler.nameBoxContainer.setVisible(false);

                const cg = globalScene.add.image(0, 0, imageKey).setOrigin(0.5);
                const frame = texture.get();
                const width = frame.width || 1;
                const height = frame.height || 1;
                cg.setPosition(globalScene.scaledCanvas.width / 2, globalScene.scaledCanvas.height / 2);
                cg.setScale(Math.min(globalScene.scaledCanvas.width / width, globalScene.scaledCanvas.height / height));
                globalScene.field.add(cg);

                let finished = false;
                globalScene.ui.showText(
                  "",
                  null,
                  () => {
                    if (finished) {
                      return;
                    }
                    finished = true;
                    globalScene.ui.fadeOut(500).then(() => {
                      cg.destroy();
                      handler.bg.setVisible(true);
                      handler.nameBoxContainer.setVisible(true);
                      void clear();
                    });
                  },
                  null,
                  true,
                );
                void globalScene.ui.fadeIn(500);
              };

              if (globalScene.textures.exists(imageKey)) {
                displayImage();
                return;
              }

              // 로딩에 실패해도 게임 클리어/보상은 정상 진행되게 합니다.
              const onSuccess = (): void => {
                globalScene.load.off("loaderror", onError);
                displayImage();
              };
              const onError = (file: { key?: string }): void => {
                if (file.key !== imageKey) {
                  return;
                }
                globalScene.load.off(`filecomplete-image-${imageKey}`, onSuccess);
                globalScene.load.off("loaderror", onError);
                console.warn("[THEOTHER_ENDING_CG_LOAD_FAILED]", imagePath);
                void clear();
              };
              globalScene.load.once(`filecomplete-image-${imageKey}`, onSuccess);
              globalScene.load.on("loaderror", onError);
              globalScene.load.image(imageKey, imagePath);
              if (!globalScene.load.isLoading()) {
                globalScene.load.start();
              }
            };

            const advance = (index: number): void => {
              if (index >= lines.length) {
                showTheOtherEndingCg();
                return;
              }
              const [speaker, message] = lines[index];
              globalScene.ui.showDialogue(message, speaker, null, () => advance(index + 1));
            };
            globalScene.ui.fadeIn(500).then(() => advance(0));
          } else {
            clear();
          }
        });
      });
    };

    // If Online, execute apiFetch as intended
    // If Offline, execute offlineNewClear() only for victory, a localStorage implementation of newClear daily run checks
    if (isQuestClear) {
      doGameOver(false);
      return;
    }

    if (!bypassLogin || isLocalServerConnected) {
      pokerogueApi.savedata.session
        .newclear({
          slot: globalScene.sessionSlotId,
          isVictory: this.isVictory,
          clientSessionId,
        })
        .then(success => doGameOver(!globalScene.gameMode.isDaily || !!success))
        .catch(_err => {
          globalScene.phaseManager.clearPhaseQueue();
          globalScene.phaseManager.unshiftNew("MessagePhase", i18next.t("menu:serverCommunicationFailed"), 2500);
          // force the game to reload after 2 seconds.
          setTimeout(() => {
            window.location.reload();
          }, 2000);
          this.end();
        });
    } else if (this.isVictory) {
      globalScene.gameData.offlineNewClear().then(result => {
        doGameOver(result);
      });
    } else {
      doGameOver(false);
    }
  }

  handleUnlocks(): void {
    // 튜토리얼 모드 클리어 보상

    // 튜토리얼 모드 클리어 보상
    if (this.isVictory && globalScene.gameMode.modeId === GameModes.TUTORIAL) {
      const tutorialUnlocks = [
        Unlockables.CLASSIC_MODE,
        Unlockables.DAILY_MODE,
        Unlockables.WEEKLY_MODE,
        Unlockables.MONTHLY_MODE,
      ];

      for (const unlockable of tutorialUnlocks) {
        if (!globalScene.gameData.isUnlocked(unlockable)) {
          // 해금 연출 예약
          globalScene.phaseManager.unshiftNew("UnlockPhase", unlockable);

          // 저장 전에 해금 상태 변경
          globalScene.gameData.unlocks[unlockable] = true;
        }
      }

      console.log("[TUTORIAL_CLEAR] 4개 모드 해금 처리");

      return;
    }

    if (this.isVictory && globalScene.gameMode.isClassic) {
      if (!globalScene.gameData.unlocks[Unlockables.ENDLESS_MODE]) {
        globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.ENDLESS_MODE);
      }
      // 로그센터는 클래식 클리어 시 함께 해금하며, 기존 해금 값은 유지합니다.
      if (!globalScene.gameData.isUnlocked(Unlockables.LOG_CENTER)) {
        globalScene.gameData.unlocks[Unlockables.LOG_CENTER] = true;
        console.log("[LOG_CENTER_UNLOCKED]");
      }
      if (
        globalScene.getPlayerParty().filter(p => p.fusionSpecies).length > 0
        && !globalScene.gameData.unlocks[Unlockables.SPLICED_ENDLESS_MODE]
      ) {
        globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.SPLICED_ENDLESS_MODE);
      }
      if (!globalScene.gameData.unlocks[Unlockables.MINI_BLACK_HOLE]) {
        globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.MINI_BLACK_HOLE);
      }
      if (
        !globalScene.gameData.unlocks[Unlockables.EVIOLITE]
        && globalScene.getPlayerParty().some(p => p.getSpeciesForm(true).speciesId in pokemonEvolutions)
      ) {
        globalScene.phaseManager.unshiftNew("UnlockPhase", Unlockables.EVIOLITE);
      }
    }
  }

  awardFirstClassicCompletion(pokemon: Pokemon, forStarter = false): void {
    const species = pokemon.species;

    // 기존 클래식 클리어 횟수 및 리본 기록 유지
    globalScene.gameData.incrementRibbonCount(getPokemonSpecies(species.speciesId), forStarter);

    const rootSpeciesId = species.getRootSpeciesId(forStarter);

    // 모드·난이도별 최초 클리어 보상 검사
    const isFirstReward = globalScene.gameData.registerFirstClearVoucher(
      globalScene.gameMode.modeId,
      globalScene.gameMode.difficulty,
      rootSpeciesId,
    );

    if (isFirstReward) {
      this.firstRibbons.push(getPokemonSpecies(rootSpeciesId));
    }

    console.log("[DIFFICULTY_CLEAR_VOUCHER]", {
      pokemon: species.name,
      rootSpeciesId,
      mode: globalScene.gameMode.modeId,
      difficulty: globalScene.gameMode.difficulty,
      firstReward: isFirstReward,
    });
  }

  // TODO: Make function use existing getSessionSaveData() function and then modify the values from there.
  /**
   * Slightly modified version of {@linkcode GameData.getSessionSaveData}.
   * @returns A promise containing the {@linkcode SessionSaveData}
   */
  private async getRunHistoryEntry(): Promise<SessionSaveData> {
    const preWaveSessionData = await globalScene.gameData.getSession(globalScene.sessionSlotId);
    return {
      seed: globalScene.seed,
      playTime: globalScene.sessionPlayTime,
      gameMode: globalScene.gameMode.modeId,
      party: globalScene.getPlayerParty().map(p => new PokemonData(p)),
      enemyParty: globalScene.getEnemyParty().map(p => new PokemonData(p)),
      modifiers: preWaveSessionData
        ? preWaveSessionData.modifiers
        : globalScene.findModifiers(() => true).map(m => new PersistentModifierData(m, true)),
      enemyModifiers: preWaveSessionData
        ? preWaveSessionData.enemyModifiers
        : globalScene.findModifiers(() => true, false).map(m => new PersistentModifierData(m, false)),
      arena: new ArenaData(globalScene.arena),
      pokeballCounts: globalScene.pokeballCounts,
      money: Math.floor(globalScene.money),
      score: globalScene.score,
      waveIndex: globalScene.currentBattle.waveIndex,
      battleType: globalScene.currentBattle.battleType,
      trainer: globalScene.currentBattle.trainer ? new TrainerData(globalScene.currentBattle.trainer) : null,
      gameVersion: globalScene.game.config.gameVersion,
      timestamp: Date.now(),
      challenges: globalScene.gameMode.challenges.map(c => new ChallengeData(c)),
      mysteryEncounterType: globalScene.currentBattle.mysteryEncounter?.encounterType ?? -1,
      mysteryEncounterSaveData: globalScene.mysteryEncounterSaveData,
      playerFaints: globalScene.arena.playerFaints,
    } as SessionSaveData;
  }
}
