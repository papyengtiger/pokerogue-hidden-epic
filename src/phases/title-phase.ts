import { pokerogueApi } from "#api/pokerogue-api";
import { loggedInUser } from "#app/account";
import { GameMode, getGameMode } from "#app/game-mode";
import { timedEventManager } from "#app/global-event-manager";
import { globalScene } from "#app/global-scene";
import Overrides from "#app/overrides";
import { Phase } from "#app/phase";
import { bypassLogin } from "#constants/app-constants";
import { getDailyRunStarters } from "#data/daily-seed/daily-run";
import { getMonthlyRunSeed, getMonthlyRunStarters } from "#data/daily-seed/monthly-run";
import { getWeeklyRunSeed, getWeeklyRunStarters } from "#data/daily-seed/weekly-run";
import { modifierTypes } from "#data/data-lists";
import { Gender } from "#data/gender";
import { GENESIS_PUBLIC_ENABLED } from "#data/genesis/genesis-battles";
import { BattleType } from "#enums/battle-type";
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { ModifierPoolType } from "#enums/modifier-pool-type";
import { PokeballType } from "#enums/pokeball";
import { UiMode } from "#enums/ui-mode";
import { Unlockables } from "#enums/unlockables";
import { getBiomeKey } from "#field/arena";
import type { Modifier } from "#modifiers/modifier";
import { getDailyRunStarterModifiers, regenerateModifierPoolThresholds } from "#modifiers/modifier-type";
import { vouchers } from "#system/voucher";
import type { OptionSelectConfig, OptionSelectItem } from "#ui/abstract-option-select-ui-handler";
import { SaveSlotUiMode } from "#ui/save-slot-select-ui-handler";
import { isLocalServerConnected } from "#utils/common";
import { getDailyResetDate } from "#utils/date-utils";
import { getPokemonSpecies } from "#utils/pokemon-utils";
import i18next from "i18next";

const NO_SAVE_SLOT = -1;

export class TitlePhase extends Phase {
  public readonly phaseName = "TitlePhase";
  private loaded = false;
  private enteringRogueShop = false;
  // TODO: Make `end` take a `GameModes` as a parameter rather than storing it on the class itself
  public gameMode: GameModes;
  private selectedDifficulty: GameDifficulty = GameDifficulty.EASY;

  async start(): Promise<void> {
    super.start();

    globalScene.ui.clearText();
    globalScene.ui.fadeIn(250);

    const now = new Date();
    if (now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 15)) {
      globalScene.playBgm("winter_title", true);
    } else {
      globalScene.playBgm("title", true);
    }

    const lastSlot = await this.checkLastSaveSlot();

    console.log("[TITLE_PHASE] 출석체크 호출 직전");

    await this.checkAttendance();

    console.log("[TITLE_PHASE] 출석체크 호출 완료");

    // 이전 빌드에서 클래식을 이미 클리어한 사용자의 로그센터 해금을 보정합니다.
    // 게임모드 enum 값 및 기존 해금 번호는 변경하지 않습니다.
    if (
      globalScene.gameData.isUnlocked(Unlockables.ANOTHER_MODE)
      && !globalScene.gameData.isUnlocked(Unlockables.LOG_CENTER)
    ) {
      globalScene.gameData.unlocks[Unlockables.LOG_CENTER] = true;
      try {
        await globalScene.gameData.saveSystem();
      } catch (error) {
        console.error("[LOG_CENTER_MIGRATION_SAVE_FAILED]", error);
      }
    }

    await this.restoreStoryUnlocksFromHistory();

    await this.showOptions(lastSlot);
  }

  /** Recover completed story runs from local history, independently of developer overrides. */
  private async restoreStoryUnlocksFromHistory(): Promise<void> {
    const data = globalScene.gameData;
    const needsAnother = data.unlocks[Unlockables.ANOTHER_GATE_MODE] !== true;
    const needsGenesis = data.unlocks[Unlockables.GENESIS_MODE] !== true;
    if (!needsAnother && !needsGenesis) {
      return;
    }

    try {
      const history = Object.values((await data.getRunHistoryData()) ?? {});
      if (
        needsAnother
        && history.some(
          run =>
            run?.isVictory === true
            && run.entry?.gameMode === GameModes.THEOTHER
            && run.entry.waveIndex === 300
            && run.entry.battleType === BattleType.CLEAR,
        )
      ) {
        const saved = await data.unlockAnotherGateOnTheOtherClear();
        console.log("[ANOTHER_GATE_HISTORY_RECOVERY]", { saved });
      }

      // Older history entries do not include another400Stage. The completed
      // 400F CLEAR record is sufficient; if a stage is explicitly recorded,
      // it must be the final Necrozma stage (2).
      if (
        needsGenesis
        && history.some(
          run =>
            run?.isVictory === true
            && run.entry?.gameMode === GameModes.ANOTHER
            && run.entry.waveIndex === 400
            && run.entry.battleType === BattleType.CLEAR
            && (run.entry.another400Stage == null || run.entry.another400Stage === 2),
        )
      ) {
        const saved = await data.unlockGenesisOnAnotherClear();
        console.log("[GENESIS_HISTORY_RECOVERY]", { saved });
      }
    } catch (error) {
      console.error("[STORY_UNLOCK_HISTORY_RECOVERY_FAILED]", error);
    }
  }

  /**
   * If a user is logged in, check the last save slot they loaded and adjust various variables
   * to account for it.
   * @returns A Promise that resolves with the last loaded session's slot ID.
   * Returns `NO_SAVE_SLOT` if not logged in or no session was found.
   */
  private async checkLastSaveSlot(): Promise<number> {
    if (loggedInUser == null) {
      return NO_SAVE_SLOT;
    }
    try {
      const sessionData = await globalScene.gameData.getSession(loggedInUser.lastSessionSlot);
      if (!sessionData) {
        return NO_SAVE_SLOT;
      }

      globalScene.sessionSlotId = loggedInUser.lastSessionSlot;
      // Set the BG texture to the last save's current biome
      const biomeKey = getBiomeKey(sessionData.arena.biome);
      const bgTexture = `${biomeKey}_bg`;
      globalScene.arenaBg.setTexture(bgTexture);
      return loggedInUser.lastSessionSlot;
    } catch (err) {
      console.error(err);
      return NO_SAVE_SLOT;
    }
  }

  private async showOptions(lastSessionSlot: number): Promise<void> {
    const options: OptionSelectItem[] = [];
    // Add a "continue" menu if the session slot ID is >-1
    if (lastSessionSlot > NO_SAVE_SLOT) {
      options.push({
        label: i18next.t("continue", { ns: "menu" }),
        handler: () => {
          this.loadSaveSlot(lastSessionSlot);
          return true;
        },
      });
    }
    options.push(
      {
        label: i18next.t("menu:newGame"),
        handler: () => {
          const setModeAndEnd = (gameMode: GameModes) => {
            const isEndlessMode = gameMode === GameModes.ENDLESS || gameMode === GameModes.SPLICED_ENDLESS;

            if (isEndlessMode) {
              this.gameMode = gameMode;
              this.selectedDifficulty = GameDifficulty.NORMAL;

              console.log("[ENDLESS_NORMAL_FIXED]", {
                gameMode,
                difficulty: GameDifficulty.NORMAL,
              });

              globalScene.ui.setMode(UiMode.MESSAGE);
              globalScene.ui.clearText();
              this.end();
              return;
            }

            const difficulties = getGameMode(gameMode).getAvailableDifficulties();

            const difficultyOptions: OptionSelectItem[] = difficulties.map(difficulty => ({
              label:
                difficulty === GameDifficulty.EASY
                  ? "이지"
                  : difficulty === GameDifficulty.NORMAL
                    ? "노말"
                    : difficulty === GameDifficulty.HARD
                      ? "하드"
                      : "익스트림",

              handler: () => {
                console.log("[DIFFICULTY_SELECTED]", gameMode, difficulty);

                this.gameMode = gameMode;
                this.selectedDifficulty = difficulty;

                globalScene.ui.setMode(UiMode.MESSAGE);
                globalScene.ui.clearText();

                this.end();
                return true;
              },
            }));

            // 기존 모드 선택창을 먼저 종료
            globalScene.ui.setMode(UiMode.MESSAGE);

            // 난이도 선택 안내를 표시한 뒤 새 선택창 열기
            globalScene.ui.showText("난이도를 선택해주세요.", null, () => {
              globalScene.ui.setMode(UiMode.OPTION_SELECT, {
                options: difficultyOptions,
                maxOptions: difficulties.length,
              });
            });
          };

          const { gameData } = globalScene;

          const options: OptionSelectItem[] = [];

          // ========================================
          // 튜토리얼 모드: 처음부터 선택 가능
          // ========================================
          options.push({
            label: GameMode.getModeName(GameModes.TUTORIAL),
            handler: () => {
              setModeAndEnd(GameModes.TUTORIAL);
              return true;
            },
          });

          // ========================================
          // 클래식 모드: 튜토리얼 클리어 후 해금
          // ========================================
          if (gameData.isUnlocked(Unlockables.CLASSIC_MODE)) {
            options.push({
              label: GameMode.getModeName(GameModes.CLASSIC),
              handler: () => {
                setModeAndEnd(GameModes.CLASSIC);
                return true;
              },
            });
          }

          // ========================================
          // 어나더 모드: 클래식 클리어 후 해금
          // ========================================
          if (gameData.isUnlocked(Unlockables.ANOTHER_MODE)) {
            options.push({
              label: "디 아더 (The Other)",
              handler: () => {
                // 디 아더 전용 모드 ID로 시작해야 고정 트레이너전과 스토리 몬스터전이 적용됩니다.
                setModeAndEnd(GameModes.THEOTHER);
                return true;
              },
            });
          }

          // ========================================
          // 어나더 게이트: 디 아더 최종 클리어 이후 개방
          // ========================================
          if (gameData.isUnlocked(Unlockables.ANOTHER_GATE_MODE)) {
            options.push({
              label: "어나더 (Another)",
              handler: () => {
                setModeAndEnd(GameModes.ANOTHER);
                return true;
              },
            });
          }

          if (GENESIS_PUBLIC_ENABLED && gameData.isUnlocked(Unlockables.GENESIS_MODE)) {
            options.push({
              label: GameMode.getModeName(GameModes.GENESIS),
              handler: () => {
                setModeAndEnd(GameModes.GENESIS);
                return true;
              },
            });
          }

          // ========================================
          // 데일리 모드
          // ========================================
          if (gameData.isUnlocked(Unlockables.DAILY_MODE)) {
            options.push({
              label: i18next.t("menu:dailyRun"),
              handler: () => {
                this.initDailyRun();
                return true;
              },
            });
          }

          // ========================================
          // 주간 모드
          // ========================================
          if (gameData.isUnlocked(Unlockables.WEEKLY_MODE)) {
            options.push({
              label: GameMode.getModeName(GameModes.WEEKLY),
              handler: () => {
                this.initWeeklyRun();
                return true;
              },
            });
          }

          // ========================================
          // 월간 모드
          // ========================================
          if (gameData.isUnlocked(Unlockables.MONTHLY_MODE)) {
            options.push({
              label: GameMode.getModeName(GameModes.MONTHLY),
              handler: () => {
                this.initMonthlyRun();
                return true;
              },
            });
          }

          if (gameData.isUnlocked(Unlockables.ENDLESS_MODE)) {
            options.push({
              label: GameMode.getModeName(GameModes.CHALLENGE),
              handler: () => {
                setModeAndEnd(GameModes.CHALLENGE);
                return true;
              },
            });
            options.push({
              label: GameMode.getModeName(GameModes.ENDLESS),
              handler: () => {
                setModeAndEnd(GameModes.ENDLESS);
                return true;
              },
            });
            if (gameData.isUnlocked(Unlockables.SPLICED_ENDLESS_MODE)) {
              options.push({
                label: GameMode.getModeName(GameModes.SPLICED_ENDLESS),
                handler: () => {
                  setModeAndEnd(GameModes.SPLICED_ENDLESS);
                  return true;
                },
              });
            }
          }
          // Cancel button = back to title
          options.push({
            label: i18next.t("menu:cancel"),
            handler: () => {
              globalScene.phaseManager.toTitleScreen();
              super.end();
              return true;
            },
          });
          globalScene.ui.showText(i18next.t("menu:selectGameMode"), null, () =>
            globalScene.ui.setMode(UiMode.OPTION_SELECT, {
              options,
              maxOptions: 6,
              showScrollbar: true,
            }),
          );
          return true;
        },
      },
      {
        label: i18next.t("menu:loadGame"),
        handler: () => {
          globalScene.ui.setMode(UiMode.SAVE_SLOT, SaveSlotUiMode.LOAD, (slotId: number) => {
            if (slotId === NO_SAVE_SLOT) {
              console.warn("Attempted to load save slot of -1 through load game menu!");
              return this.showOptions(slotId);
            }
            this.loadSaveSlot(slotId);
          });
          return true;
        },
      },
      {
        label: i18next.t("menu:runHistory"),
        handler: () => {
          globalScene.ui.setOverlayMode(UiMode.RUN_HISTORY);
          return true;
        },
        keepOpen: true,
      },
      {
        label: globalScene.gameData.lastAttendanceDate !== getDailyResetDate() ? "출석체크 !" : "출석체크",
        handler: () => {
          globalScene.ui.setOverlayMode(UiMode.ATTENDANCE);
          return true;
        },
        keepOpen: true,
      },
      {
        // 첫 방문 알림은 2단계의 회의실 스토리 이벤트를 확인할 때 해제합니다.
        label:
          globalScene.gameData.isUnlocked(Unlockables.LOG_CENTER)
          && !globalScene.gameData.isUnlocked(Unlockables.LOG_CENTER_BRIEFING_SEEN)
            ? `${i18next.t("menu:logShop")} !`
            : i18next.t("menu:logShop"),
        handler: () => {
          if (!globalScene.gameData.isUnlocked(Unlockables.LOG_CENTER)) {
            globalScene.ui.setMode(UiMode.MESSAGE);
            globalScene.ui.showText("로그센터는 클래식 모드 클리어 후 이용할 수 있습니다.", null, () => {
              void this.showOptions(lastSessionSlot);
            });
            return true;
          }
          this.enteringRogueShop = true;
          globalScene.ui.setMode(UiMode.MESSAGE);
          globalScene.ui.clearText();
          globalScene.phaseManager.pushNew("RogueShopPhase");
          super.end();
          return true;
        },
      },
      {
        label: i18next.t("menu:settings"),
        handler: () => {
          globalScene.ui.setOverlayMode(UiMode.SETTINGS);
          return true;
        },
        keepOpen: true,
      },
    );
    const config: OptionSelectConfig = {
      options,
      noCancel: true,
      yOffset: 47,
    };
    await globalScene.ui.setMode(UiMode.TITLE, config);
  }

  // TODO: Make callers actually wait for the save slot to load
  private async loadSaveSlot(slotId: number): Promise<void> {
    // 저장 슬롯 화면을 닫은 후 메시지 UI로 전환한다.
    // 전환이 완료되기 전에 세션을 불러오면 타이틀/저장 슬롯 UI가 겹칠 수 있다.
    await globalScene.ui.setMode(UiMode.MESSAGE);
    globalScene.ui.resetModeChain();
    try {
      const success = await globalScene.gameData.loadSession(slotId);
      if (success) {
        this.loaded = true;
        globalScene.ui.showText(i18next.t("menu:sessionSuccess"), null, () => this.end());
      } else {
        this.end();
      }
    } catch (err) {
      console.error(err);
      globalScene.ui.showText(i18next.t("menu:failedToLoadSession"), null);
    }
  }

  private checkAttendance(): void {
    const today = getDailyResetDate();
    const gameData = globalScene.gameData;

    const canClaim = gameData.lastAttendanceDate !== today;

    console.log("[ATTENDANCE_CHECK]", {
      today,
      lastAttendanceDate: gameData.lastAttendanceDate,
      attendanceCount: gameData.attendanceCount,
      canClaim,
    });
  }

  initDailyRun(): void {
    globalScene.ui.clearText();
    globalScene.ui.setMode(UiMode.SAVE_SLOT, SaveSlotUiMode.SAVE, (slotId: number) => {
      if (slotId === -1) {
        globalScene.phaseManager.toTitleScreen();
        super.end();
        return;
      }
      globalScene.phaseManager.clearPhaseQueue();
      globalScene.sessionSlotId = slotId;

      const generateDaily = (seed: string) => {
        globalScene.gameMode = getGameMode(GameModes.DAILY);
        // Daily runs don't support all challenges yet (starter select restrictions aren't considered)
        timedEventManager.startEventChallenges();

        globalScene.setSeed(seed);
        globalScene.resetSeed();

        globalScene.money = globalScene.gameMode.getStartingMoney();

        const starters = getDailyRunStarters();
        const startingLevel = globalScene.gameMode.getStartingLevel();

        // TODO: Dedupe this
        const party = globalScene.getPlayerParty();
        const loadPokemonAssets: Promise<void>[] = [];
        for (const starter of starters) {
          const species = getPokemonSpecies(starter.speciesId);
          const starterFormIndex = starter.formIndex;
          const starterGender =
            species.malePercent !== null ? (starter.female ? Gender.FEMALE : Gender.MALE) : Gender.GENDERLESS;
          const starterPokemon = globalScene.addPlayerPokemon(
            species,
            startingLevel,
            starter.abilityIndex,
            starterFormIndex,
            starterGender,
            starter.shiny,
            starter.variant,
            starter.ivs,
            starter.nature,
          );
          starterPokemon.setVisible(false);
          if (starter.moveset) {
            // avoid validating daily run starter movesets which are pre-populated already
            starterPokemon.tryPopulateMoveset(starter.moveset);
          }

          party.push(starterPokemon);
          loadPokemonAssets.push(starterPokemon.loadAssets());
        }

        regenerateModifierPoolThresholds(party, ModifierPoolType.DAILY_STARTER);

        const modifiers: Modifier[] = new Array(5)
          .fill(null)
          .map(() => modifierTypes.EXP_SHARE().withIdFromFunc(modifierTypes.EXP_SHARE).newModifier())
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.GOLDEN_EXP_CHARM().withIdFromFunc(modifierTypes.GOLDEN_EXP_CHARM).newModifier()),
          )
          .concat([modifierTypes.MAP().withIdFromFunc(modifierTypes.MAP).newModifier()])
          .concat(
            new Array(2)
              .fill(null)
              .map(() => modifierTypes.ABILITY_CHARM().withIdFromFunc(modifierTypes.ABILITY_CHARM).newModifier()),
          )
          .concat(
            new Array(2)
              .fill(null)
              .map(() => modifierTypes.SHINY_CHARM().withIdFromFunc(modifierTypes.SHINY_CHARM).newModifier()),
          )
          .concat(
            new Array(2)
              .fill(null)
              .map(() => modifierTypes.MARK_CHARM().withIdFromFunc(modifierTypes.MARK_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.OVAL_CHARM().withIdFromFunc(modifierTypes.OVAL_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.HEALING_CHARM().withIdFromFunc(modifierTypes.HEALING_CHARM).newModifier()),
          )

          // 추가
          .concat([modifierTypes.MEGA_BRACELET().withIdFromFunc(modifierTypes.MEGA_BRACELET).newModifier()])
          .concat([modifierTypes.DYNAMAX_BAND().withIdFromFunc(modifierTypes.DYNAMAX_BAND).newModifier()])
          .concat([modifierTypes.ARMORITE_ORE().withIdFromFunc(modifierTypes.ARMORITE_ORE).newModifier()])
          .concat([modifierTypes.TERA_ORB().withIdFromFunc(modifierTypes.TERA_ORB).newModifier()])
          .concat([modifierTypes.Z_RING().withIdFromFunc(modifierTypes.Z_RING).newModifier()])
          .concat([modifierTypes.Z_POWER_RING().withIdFromFunc(modifierTypes.Z_POWER_RING).newModifier()])

          .concat(getDailyRunStarterModifiers(party))
          .filter(m => m !== null);

        for (const m of modifiers) {
          globalScene.addModifier(m, true, false, false, true);
        }
        for (const m of timedEventManager.getEventDailyStartingItems()) {
          globalScene.addModifier(
            modifierTypes[m]().withIdFromFunc(modifierTypes[m]).newModifier(),
            true,
            false,
            false,
            true,
          );
        }
        globalScene.updateModifiers(true, true);

        Promise.all(loadPokemonAssets).then(() => {
          globalScene.time.delayedCall(500, () => globalScene.playBgm());
          globalScene.gameData.gameStats.dailyRunSessionsPlayed++;
          globalScene.newArena(globalScene.gameMode.getStartingBiome());
          globalScene.newBattle();
          globalScene.arena.init();
          globalScene.sessionPlayTime = 0;
          globalScene.lastSavePlayTime = 0;
          this.end();
        });
      };

      // If Online, calls seed fetch from db to generate daily run. If Offline, generates a daily run based on current date.
      if (!bypassLogin || isLocalServerConnected) {
        pokerogueApi.daily
          .getSeed()
          .then(seed => {
            if (seed) {
              generateDaily(seed);
            } else {
              throw new Error("Daily run seed is null!");
            }
          })
          .catch(err => {
            console.error("Failed to load daily run:\n", err);
          });
      } else {
        // Grab first 10 chars of ISO date format (YYYY-MM-DD) and convert to base64
        let seed: string = btoa(getDailyResetDate());
        if (Overrides.DAILY_RUN_SEED_OVERRIDE != null) {
          seed = Overrides.DAILY_RUN_SEED_OVERRIDE;
        }
        generateDaily(seed);
      }
    });
  }

  initWeeklyRun(): void {
    globalScene.ui.clearText();

    globalScene.ui.setMode(UiMode.SAVE_SLOT, SaveSlotUiMode.SAVE, (slotId: number) => {
      if (slotId === -1) {
        globalScene.phaseManager.toTitleScreen();
        super.end();
        return;
      }

      globalScene.phaseManager.clearPhaseQueue();
      globalScene.sessionSlotId = slotId;

      const generateWeekly = (seed: string) => {
        globalScene.gameMode = getGameMode(GameModes.WEEKLY);

        globalScene.setSeed(seed);
        globalScene.resetSeed();

        globalScene.money = globalScene.gameMode.getStartingMoney();

        globalScene.pokeballCounts[PokeballType.POKEBALL] = 10;
        globalScene.pokeballCounts[PokeballType.GREAT_BALL] = 10;
        globalScene.pokeballCounts[PokeballType.ULTRA_BALL] = 10;
        globalScene.pokeballCounts[PokeballType.ROGUE_BALL] = 10;
        globalScene.pokeballCounts[PokeballType.MASTER_BALL] = 5;

        const starters = getWeeklyRunStarters();
        const startingLevel = globalScene.gameMode.getStartingLevel();

        const party = globalScene.getPlayerParty();
        const loadPokemonAssets: Promise<void>[] = [];

        for (const starter of starters) {
          const species = getPokemonSpecies(starter.speciesId);

          const starterGender =
            species.malePercent !== null ? (starter.female ? Gender.FEMALE : Gender.MALE) : Gender.GENDERLESS;

          const starterPokemon = globalScene.addPlayerPokemon(
            species,
            startingLevel,
            starter.abilityIndex,
            starter.formIndex,
            starterGender,
            starter.shiny,
            starter.variant,
            starter.ivs,
            starter.nature,
          );

          starterPokemon.setVisible(false);

          if (starter.moveset) {
            starterPokemon.tryPopulateMoveset(starter.moveset);
          }

          party.push(starterPokemon);

          loadPokemonAssets.push(starterPokemon.loadAssets());
        }

        /*
         * 주간 전용 ModifierPoolType을 아직 만들지 않았다면
         * 임시로 DAILY_STARTER를 사용합니다.
         */
        regenerateModifierPoolThresholds(party, ModifierPoolType.DAILY_STARTER);

        /*
         * 첫 구현에서는 데일리 기반 아이템을 사용합니다.
         * 이후 주간 전용 보상표로 분리하면 됩니다.
         */
        const modifiers: Modifier[] = new Array(5)
          .fill(null)
          .map(() => modifierTypes.EXP_SHARE().withIdFromFunc(modifierTypes.EXP_SHARE).newModifier())
          .concat(
            new Array(5)
              .fill(null)
              .map(() => modifierTypes.EXP_CHARM().withIdFromFunc(modifierTypes.EXP_CHARM).newModifier()),
          )
          .concat(
            new Array(5)
              .fill(null)
              .map(() => modifierTypes.SUPER_EXP_CHARM().withIdFromFunc(modifierTypes.SUPER_EXP_CHARM).newModifier()),
          )
          .concat(
            new Array(5)
              .fill(null)
              .map(() => modifierTypes.GOLDEN_EXP_CHARM().withIdFromFunc(modifierTypes.GOLDEN_EXP_CHARM).newModifier()),
          )
          .concat(
            new Array(10)
              .fill(null)
              .map(() => modifierTypes.CANDY_JAR().withIdFromFunc(modifierTypes.CANDY_JAR).newModifier()),
          )
          .concat(
            new Array(1)
              .fill(null)
              .map(() => modifierTypes.BERRY_POUCH().withIdFromFunc(modifierTypes.BERRY_POUCH).newModifier()),
          )
          .concat(
            new Array(1)
              .fill(null)
              .map(() => modifierTypes.STRANGE_BOX().withIdFromFunc(modifierTypes.STRANGE_BOX).newModifier()),
          )
          .concat([modifierTypes.IV_SCANNER().withIdFromFunc(modifierTypes.IV_SCANNER).newModifier()])
          .concat([modifierTypes.MAP().withIdFromFunc(modifierTypes.MAP).newModifier()])
          .concat([modifierTypes.LOCK_CAPSULE().withIdFromFunc(modifierTypes.LOCK_CAPSULE).newModifier()])
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.ABILITY_CHARM().withIdFromFunc(modifierTypes.ABILITY_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.SHINY_CHARM().withIdFromFunc(modifierTypes.SHINY_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.MARK_CHARM().withIdFromFunc(modifierTypes.MARK_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.OVAL_CHARM().withIdFromFunc(modifierTypes.OVAL_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.CATCHING_CHARM().withIdFromFunc(modifierTypes.CATCHING_CHARM).newModifier()),
          )
          .concat(
            new Array(4)
              .fill(null)
              .map(() => modifierTypes.HEALING_CHARM().withIdFromFunc(modifierTypes.HEALING_CHARM).newModifier()),
          )
          .concat([modifierTypes.MEGA_BRACELET().withIdFromFunc(modifierTypes.MEGA_BRACELET).newModifier()])
          .concat([modifierTypes.DYNAMAX_BAND().withIdFromFunc(modifierTypes.DYNAMAX_BAND).newModifier()])
          .concat([modifierTypes.ARMORITE_ORE().withIdFromFunc(modifierTypes.ARMORITE_ORE).newModifier()])
          .concat([modifierTypes.TERA_ORB().withIdFromFunc(modifierTypes.TERA_ORB).newModifier()])
          .concat([modifierTypes.Z_RING().withIdFromFunc(modifierTypes.Z_RING).newModifier()])
          .concat([modifierTypes.Z_POWER_RING().withIdFromFunc(modifierTypes.Z_POWER_RING).newModifier()])
          .concat(getDailyRunStarterModifiers(party))
          .filter((modifier): modifier is Modifier => modifier !== null);

        for (const modifier of modifiers) {
          globalScene.addModifier(modifier, true, false, false, true);
        }

        globalScene.updateModifiers(true, true);

        Promise.all(loadPokemonAssets).then(() => {
          globalScene.time.delayedCall(500, () => globalScene.playBgm());

          globalScene.newArena(globalScene.gameMode.getStartingBiome());

          globalScene.newBattle();
          globalScene.arena.init();

          globalScene.sessionPlayTime = 0;
          globalScene.lastSavePlayTime = 0;

          this.end();
        });
      };

      generateWeekly(getWeeklyRunSeed());
    });
  }

  initMonthlyRun(): void {
    globalScene.ui.clearText();

    globalScene.ui.setMode(UiMode.SAVE_SLOT, SaveSlotUiMode.SAVE, (slotId: number) => {
      if (slotId === -1) {
        globalScene.phaseManager.toTitleScreen();
        super.end();
        return;
      }

      globalScene.phaseManager.clearPhaseQueue();
      globalScene.sessionSlotId = slotId;

      const generateMonthly = (seed: string) => {
        globalScene.gameMode = getGameMode(GameModes.MONTHLY);

        globalScene.setSeed(seed);
        globalScene.resetSeed();

        globalScene.money = globalScene.gameMode.getStartingMoney();

        globalScene.pokeballCounts[PokeballType.POKEBALL] = 20;
        globalScene.pokeballCounts[PokeballType.GREAT_BALL] = 20;
        globalScene.pokeballCounts[PokeballType.ULTRA_BALL] = 20;
        globalScene.pokeballCounts[PokeballType.ROGUE_BALL] = 20;
        globalScene.pokeballCounts[PokeballType.MASTER_BALL] = 10;

        const starters = getMonthlyRunStarters();
        const startingLevel = globalScene.gameMode.getStartingLevel();

        const party = globalScene.getPlayerParty();
        const loadPokemonAssets: Promise<void>[] = [];

        for (const starter of starters) {
          const species = getPokemonSpecies(starter.speciesId);

          const starterGender =
            species.malePercent !== null ? (starter.female ? Gender.FEMALE : Gender.MALE) : Gender.GENDERLESS;

          const starterPokemon = globalScene.addPlayerPokemon(
            species,
            startingLevel,
            starter.abilityIndex,
            starter.formIndex,
            starterGender,
            starter.shiny,
            starter.variant,
            starter.ivs,
            starter.nature,
          );

          starterPokemon.setVisible(false);

          if (starter.moveset) {
            starterPokemon.tryPopulateMoveset(starter.moveset);
          }

          party.push(starterPokemon);

          loadPokemonAssets.push(starterPokemon.loadAssets());
        }

        /*
         * 주간 전용 ModifierPoolType을 아직 만들지 않았다면
         * 임시로 DAILY_STARTER를 사용합니다.
         */
        regenerateModifierPoolThresholds(party, ModifierPoolType.DAILY_STARTER);

        /*
         * 첫 구현에서는 데일리 기반 아이템을 사용합니다.
         * 이후 주간 전용 보상표로 분리하면 됩니다.
         */
        const modifiers: Modifier[] = new Array(5)
          .fill(null)
          .map(() => modifierTypes.EXP_SHARE().withIdFromFunc(modifierTypes.EXP_SHARE).newModifier())
          .concat(
            new Array(10)
              .fill(null)
              .map(() => modifierTypes.EXP_CHARM().withIdFromFunc(modifierTypes.EXP_CHARM).newModifier()),
          )
          .concat(
            new Array(10)
              .fill(null)
              .map(() => modifierTypes.SUPER_EXP_CHARM().withIdFromFunc(modifierTypes.SUPER_EXP_CHARM).newModifier()),
          )
          .concat(
            new Array(10)
              .fill(null)
              .map(() => modifierTypes.GOLDEN_EXP_CHARM().withIdFromFunc(modifierTypes.GOLDEN_EXP_CHARM).newModifier()),
          )
          .concat(
            new Array(20)
              .fill(null)
              .map(() => modifierTypes.CANDY_JAR().withIdFromFunc(modifierTypes.CANDY_JAR).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.BERRY_POUCH().withIdFromFunc(modifierTypes.BERRY_POUCH).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.STRANGE_BOX().withIdFromFunc(modifierTypes.STRANGE_BOX).newModifier()),
          )
          .concat([modifierTypes.IV_SCANNER().withIdFromFunc(modifierTypes.IV_SCANNER).newModifier()])
          .concat([modifierTypes.MAP().withIdFromFunc(modifierTypes.MAP).newModifier()])
          .concat([modifierTypes.LOCK_CAPSULE().withIdFromFunc(modifierTypes.LOCK_CAPSULE).newModifier()])
          .concat(
            new Array(4)
              .fill(null)
              .map(() => modifierTypes.ABILITY_CHARM().withIdFromFunc(modifierTypes.ABILITY_CHARM).newModifier()),
          )
          .concat(
            new Array(4)
              .fill(null)
              .map(() => modifierTypes.SHINY_CHARM().withIdFromFunc(modifierTypes.SHINY_CHARM).newModifier()),
          )
          .concat(
            new Array(4)
              .fill(null)
              .map(() => modifierTypes.MARK_CHARM().withIdFromFunc(modifierTypes.MARK_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.OVAL_CHARM().withIdFromFunc(modifierTypes.OVAL_CHARM).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.CATCHING_CHARM().withIdFromFunc(modifierTypes.CATCHING_CHARM).newModifier()),
          )
          .concat(
            new Array(5)
              .fill(null)
              .map(() => modifierTypes.AMULET_COIN().withIdFromFunc(modifierTypes.AMULET_COIN).newModifier()),
          )
          .concat(
            new Array(3)
              .fill(null)
              .map(() => modifierTypes.COIN_CASE().withIdFromFunc(modifierTypes.COIN_CASE).newModifier()),
          )
          .concat(
            new Array(5)
              .fill(null)
              .map(() => modifierTypes.HEALING_CHARM().withIdFromFunc(modifierTypes.HEALING_CHARM).newModifier()),
          )
          .concat([modifierTypes.MEGA_BRACELET().withIdFromFunc(modifierTypes.MEGA_BRACELET).newModifier()])
          .concat([modifierTypes.DYNAMAX_BAND().withIdFromFunc(modifierTypes.DYNAMAX_BAND).newModifier()])
          .concat([modifierTypes.ARMORITE_ORE().withIdFromFunc(modifierTypes.ARMORITE_ORE).newModifier()])
          .concat([modifierTypes.TERA_ORB().withIdFromFunc(modifierTypes.TERA_ORB).newModifier()])
          .concat([modifierTypes.Z_RING().withIdFromFunc(modifierTypes.Z_RING).newModifier()])
          .concat([modifierTypes.Z_POWER_RING().withIdFromFunc(modifierTypes.Z_POWER_RING).newModifier()])
          .concat(getDailyRunStarterModifiers(party))
          .filter((modifier): modifier is Modifier => modifier !== null);

        for (const modifier of modifiers) {
          globalScene.addModifier(modifier, true, false, false, true);
        }

        globalScene.updateModifiers(true, true);

        Promise.all(loadPokemonAssets).then(() => {
          globalScene.time.delayedCall(500, () => globalScene.playBgm());

          globalScene.newArena(globalScene.gameMode.getStartingBiome());

          globalScene.newBattle();
          globalScene.arena.init();

          globalScene.sessionPlayTime = 0;
          globalScene.lastSavePlayTime = 0;

          this.end();
        });
      };

      generateMonthly(getMonthlyRunSeed());
    });
  }

  // TODO: Refactor this
  end(): void {
    if (this.enteringRogueShop) {
      super.end();
      return;
    }
    const hasGeneratedStarters =
      globalScene.gameMode.modeId === GameModes.DAILY
      || globalScene.gameMode.modeId === GameModes.WEEKLY
      || globalScene.gameMode.modeId === GameModes.MONTHLY;

    if (!this.loaded && !hasGeneratedStarters) {
      globalScene.arena.preloadBgm();
      globalScene.gameMode = getGameMode(this.gameMode);

      const difficulty = globalScene.gameMode.isEndless ? GameDifficulty.NORMAL : this.selectedDifficulty;

      globalScene.gameMode.setDifficulty(difficulty);

      if (this.gameMode === GameModes.CHALLENGE) {
        globalScene.phaseManager.pushNew("SelectChallengePhase");
      } else {
        globalScene.phaseManager.pushNew("SelectStarterPhase");
      }

      globalScene.newArena(globalScene.gameMode.getStartingBiome());
    } else {
      globalScene.playBgm();
    }

    globalScene.phaseManager.pushNew("EncounterPhase", this.loaded);

    if (this.loaded) {
      const availablePartyMembers = globalScene.getPokemonAllowedInBattle().length;

      globalScene.phaseManager.pushNew("SummonPhase", 0, true, true);
      if (globalScene.currentBattle.double && availablePartyMembers > 1) {
        globalScene.phaseManager.pushNew("SummonPhase", 1, true, true);
      }

      if (
        globalScene.currentBattle.battleType !== BattleType.TRAINER
        && (globalScene.currentBattle.waveIndex > 1 || !globalScene.gameMode.isDaily)
      ) {
        const minPartySize = globalScene.currentBattle.double ? 2 : 1;
        if (availablePartyMembers > minPartySize) {
          globalScene.phaseManager.pushNew("CheckSwitchPhase", 0, globalScene.currentBattle.double);
          if (globalScene.currentBattle.double) {
            globalScene.phaseManager.pushNew("CheckSwitchPhase", 1, globalScene.currentBattle.double);
          }
        }
      }
    }

    // TODO: Move this to a migrate script instead of running it on save slot load
    for (const achv of Object.keys(globalScene.gameData.achvUnlocks)) {
      if (vouchers.hasOwnProperty(achv) && achv !== "CLASSIC_VICTORY") {
        globalScene.validateVoucher(vouchers[achv]);
      }
    }

    super.end();
  }
}
