import { PLAYER_PARTY_MAX_SIZE } from "#app/constants";
import { timedEventManager } from "#app/global-event-manager";
import { globalScene } from "#app/global-scene";
import { shouldAutoKeepFullParty } from "#system/endless-auto-play";
import { getPokemonNameWithAffix } from "#app/messages";
import { isBeta, isDev } from "#constants/app-constants";
import { SubstituteTag } from "#data/battler-tags";
import { getEggTierForSpecies } from "#data/egg";
import { getExtremeCardFactor } from "#data/extreme/extreme-debuffs";
import { Gender } from "#data/gender";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import {
  doPokeballBounceAnim,
  getCriticalCaptureChance,
  getPokeballAtlasKey,
  getPokeballCatchMultiplier,
  getPokeballTintColor,
} from "#data/pokeball";
import { getStatusEffectCatchRateMultiplier } from "#data/status-effect";
import { isUncatchableStoryFinalBoss } from "#data/story-final-boss-capture";
import { BattlerIndex } from "#enums/battler-index";
import { ChallengeType } from "#enums/challenge-type";
import { EggTier } from "#enums/egg-type";
import { PokeballType } from "#enums/pokeball";
import { StatusEffect } from "#enums/status-effect";
import { SwitchType } from "#enums/switch-type";
import { UiMode } from "#enums/ui-mode";
import { VariantTier } from "#enums/variant-tier";
import { addPokeballCaptureStars, addPokeballOpenParticles } from "#field/anims";
import type { EnemyPokemon } from "#field/pokemon";
import { PokemonHeldItemModifier } from "#modifiers/modifier";
import { PokemonPhase } from "#phases/pokemon-phase";
import { achvs } from "#system/achv";
import { questManager } from "#system/quest-manager";
import { trainerCardManager } from "#system/trainer-card-manager";
import type { PartyOption } from "#ui/party-ui-handler";
import { PartyUiMode } from "#ui/party-ui-handler";
import { SummaryUiMode } from "#ui/summary-ui-handler";
import { applyChallenges } from "#utils/challenge-utils";
import { BooleanHolder } from "#utils/common";
import i18next from "i18next";

// TODO: Refactor and split up to allow for overriding capture chance
// TODO: Refactor and split up to allow for overriding capture chance
export class AttemptCapturePhase extends PokemonPhase {
  public readonly phaseName = "AttemptCapturePhase";

  private pokeballType: PokeballType;
  private pokeball: Phaser.GameObjects.Sprite;
  private originalY: number;

  private targetPokemonId?: number;

  constructor(targetIndex: number, pokeballType: PokeballType, targetPokemonId?: number) {
    super(BattlerIndex.ENEMY + targetIndex);

    this.pokeballType = pokeballType;
    this.targetPokemonId = targetPokemonId;
  }

  private getCaptureTarget(): EnemyPokemon {
    if (monsterHouseManager.isActive() && this.targetPokemonId !== undefined) {
      const target = globalScene.getEnemyParty().find(p => p.id === this.targetPokemonId);

      if (target) {
        return target as EnemyPokemon;
      }
    }

    return this.getPokemon() as EnemyPokemon;
  }

  start() {
    super.start();

    console.log("[ATTEMPT_CAPTURE_START]", {
      theftActive: kecleonShopManager.isTheftBattleActive(),
    });

    if (
      this.targetPokemonId !== undefined
      && (!monsterHouseManager.isActive()
        || monsterHouseManager.isEnemyProcessed(this.targetPokemonId)
        || !globalScene.getEnemyParty().some(p => p.id === this.targetPokemonId && !p.isFainted()))
    ) {
      return this.end();
    }
    const pokemon = this.getCaptureTarget();
    if (
      !pokemon
      || (monsterHouseManager.isActive()
        && (monsterHouseManager.isEnemyProcessed(pokemon.id) || monsterHouseManager.isLockedBoss(pokemon)))
    ) {
      return this.end();
    }
    if (
      monsterHouseManager.isActive()
      && this.targetPokemonId !== undefined
      && (pokemon.id !== this.targetPokemonId || !pokemon.isOnField() || !pokemon.isActive(true))
    ) {
      // Reject before spending a ball; never silently capture a replacement.
      console.warn("[MONSTER_HOUSE_CAPTURE_TARGET_NOT_READY]", { id: this.targetPokemonId });
      globalScene.phaseManager.queueMonsterHouseSpreadEnd();
      return this.end();
    }
    // Check before quest guarantees, ball consumption and every capture-rate override.
    if (isUncatchableStoryFinalBoss(pokemon)) {
      globalScene.ui.showText(i18next.t("battle:noPokeballForceFinalBoss"), null, () => this.end(), 1500, true);
      return;
    }

    // 미스터리몬스터는 포획 불가
    if (pokemon.isMysteryMonster()) {
      globalScene.ui.showText("미스터리몬스터는 포획할 수 없다!", null, () => this.end(), 1500, true);

      return;
    }

    // 기존 캘리몬 도둑전 포획 금지
    if (kecleonShopManager.isTheftBattleActive()) {
      globalScene.ui.showText(i18next.t("battle:kecleonCaptureBlocked"), null, () => this.end(), 1500, true);

      return;
    }

    const activeCatchQuest = questManager
      .getQuests()
      .find(
        quest =>
          quest.accepted
          && !quest.completed
          && quest.objectiveType === "CATCH_POKEMON"
          && quest.targetSpeciesId !== undefined
          && Number(quest.targetSpeciesId) === Number(pokemon.species.speciesId)
          && quest.targetCatchWave === globalScene.currentBattle.waveIndex,
      );

    const isHeldItemQuestTarget = questManager.isActiveHeldItemQuestPokemon(
      pokemon.id,
      globalScene.currentBattle.waveIndex,
    );

    const isQuestTarget = activeCatchQuest !== undefined || isHeldItemQuestTarget;

    if (activeCatchQuest) {
      console.log("[QUEST_CAPTURE_GUARANTEED]", {
        questId: activeCatchQuest.id,
        speciesId: pokemon.species.speciesId,
        speciesName: pokemon.getName?.(),
        wave: globalScene.currentBattle.waveIndex,
        pokeballType: this.pokeballType,
      });
    }

    if (isHeldItemQuestTarget) {
      console.log("[QUEST_ITEM_CAPTURE_GUARANTEED]", {
        pokemonId: pokemon.id,
        speciesId: pokemon.species.speciesId,
        speciesName: pokemon.getName?.(),
        wave: globalScene.currentBattle.waveIndex,
        pokeballType: this.pokeballType,
      });
    }

    if (!pokemon?.hp) {
      return this.end();
    }

    const substitute = pokemon.getTag(SubstituteTag) as SubstituteTag | undefined;
    if (substitute) {
      substitute.sprite.setVisible(false);
    }

    globalScene.pokeballCounts[this.pokeballType]--;

    this.originalY = pokemon.y;

    const _3m = 3 * pokemon.getMaxHp();
    const _2h = 2 * pokemon.hp;
    const catchRate = pokemon.species.catchRate;
    const pokeballMultiplier = getPokeballCatchMultiplier(this.pokeballType, pokemon);
    const statusMultiplier = pokemon.status ? getStatusEffectCatchRateMultiplier(pokemon.status.effect) : 1;
    const shinyMultiplier = pokemon.isShiny() ? timedEventManager.getShinyCatchMultiplier() : 1;
    // 우리는친구: 플레이어의 야생 포켓몬 포획 계산에만 1.25배 적용.
    // 확정 포획(-1)과 포획 불가(0) 등의 특수 판정은 기존 동작을 유지한다.
    const cardCatchMultiplier =
      !pokemon.hasTrainer() && catchRate > 0 && pokeballMultiplier > 0
        ? trainerCardManager.getMultiplier("CATCH_RATE")
        : 1;
    // EXTREME 포켓볼 탈출: 자연 포획률만 20% 감소.
    // 의뢰 확정 포획, 마스터볼(-1), 포획 금지 및 트레이너 포획은 변경하지 않습니다.
    const extremeCatchFactor =
      !pokemon.hasTrainer() && catchRate > 0 && pokeballMultiplier > 0 && !isQuestTarget
        ? getExtremeCardFactor("CATCH_RATE")
        : 1;
    const modifiedCatchRate = Math.round(
      (((_3m - _2h) * catchRate * pokeballMultiplier) / _3m)
        * statusMultiplier
        * shinyMultiplier
        * cardCatchMultiplier
        * extremeCatchFactor,
    );
    console.log("[TRAINER_CARD_CATCH_RATE]", {
      pokemon: pokemon.getName(),
      cardCatchMultiplier,
      extremeCatchFactor,
      modifiedCatchRate,
      isWild: !pokemon.hasTrainer(),
      pokeballMultiplier,
    });
    const shakeProbability = Math.round(65536 / Math.pow(255 / modifiedCatchRate, 0.1875)); // Formula taken from gen 6
    const criticalCaptureChance = getCriticalCaptureChance(modifiedCatchRate);

    if ((isBeta || isDev) && import.meta.env.NODE_ENV !== "test") {
      console.log(
        "Base Catch Rate: %d\nBall Mult: %d\nStatus Mult: %d\nShiny Bonus: %d\nModified Catch Rate: %d\nShake Probability: %d\nCritical Catch Chance: %d",
        catchRate,
        pokeballMultiplier,
        statusMultiplier,
        shinyMultiplier,
        modifiedCatchRate,
        shakeProbability,
        criticalCaptureChance,
      );
    }

    const isCritical = pokemon.randBattleSeedInt(256) < criticalCaptureChance;
    const fpOffset = pokemon.getFieldPositionOffset();

    const pokeballAtlasKey = getPokeballAtlasKey(this.pokeballType);
    this.pokeball = globalScene.addFieldSprite(16, 80, "pb", pokeballAtlasKey);
    this.pokeball.setOrigin(0.5, 0.625);
    globalScene.field.add(this.pokeball);

    globalScene.playSound(isCritical ? "se/crit_throw" : "se/pb_throw");
    globalScene.time.delayedCall(300, () => {
      const fieldList = globalScene.field.list;

      if (fieldList.includes(this.pokeball) && fieldList.includes(pokemon)) {
        globalScene.field.moveBelow(this.pokeball as Phaser.GameObjects.GameObject, pokemon);
      }
    });

    globalScene.tweens.add({
      // Throw animation
      targets: this.pokeball,
      x: { value: 236 + fpOffset[0], ease: "Linear" },
      y: { value: 16 + fpOffset[1], ease: "Cubic.easeOut" },
      duration: 500,
      onComplete: () => {
        // Ball opens
        this.pokeball.setTexture("pb", `${pokeballAtlasKey}_opening`);
        globalScene.time.delayedCall(17, () => this.pokeball.setTexture("pb", `${pokeballAtlasKey}_open`));
        globalScene.playSound("se/pb_rel");
        pokemon.tint(getPokeballTintColor(this.pokeballType));

        addPokeballOpenParticles(this.pokeball.x, this.pokeball.y, this.pokeballType);

        globalScene.tweens.add({
          // Mon enters ball
          targets: pokemon,
          duration: 500,
          ease: "Sine.easeIn",
          scale: 0.25,
          y: 20,
          onComplete: () => {
            // Ball closes
            this.pokeball.setTexture("pb", `${pokeballAtlasKey}_opening`);
            pokemon.setVisible(false);
            globalScene.playSound("se/pb_catch");
            globalScene.time.delayedCall(17, () => this.pokeball.setTexture("pb", `${pokeballAtlasKey}`));

            const doShake = () => {
              // After the overall catch rate check, the game does 3 shake checks before confirming the catch.
              let shakeCount = 0;
              const pbX = this.pokeball.x;
              const shakeCounter = globalScene.tweens.addCounter({
                from: 0,
                to: 1,
                repeat: isCritical ? 2 : 4, // Critical captures only perform 1 shake check
                yoyo: true,
                ease: "Cubic.easeOut",
                duration: 250,
                repeatDelay: 500,
                onUpdate: t => {
                  if (shakeCount && shakeCount < (isCritical ? 2 : 4)) {
                    const value = t.getValue() ?? 0;
                    const directionMultiplier = shakeCount % 2 === 1 ? 1 : -1;
                    this.pokeball.setX(pbX + value * 4 * directionMultiplier);
                    this.pokeball.setAngle(value * 27.5 * directionMultiplier);
                  }
                },
                onRepeat: () => {
                  if (!pokemon.species.isObtainable()) {
                    shakeCounter.stop();
                    this.failCatch(shakeCount);
                  } else if (shakeCount++ < (isCritical ? 1 : 3)) {
                    // 흔들기 판정
                    if (
                      isQuestTarget
                      || pokeballMultiplier === -1
                      || isCritical
                      || modifiedCatchRate >= 255
                      || pokemon.randBattleSeedInt(65536) < shakeProbability
                    ) {
                      globalScene.playSound("se/pb_move");
                    } else {
                      shakeCounter.stop();
                      this.failCatch(shakeCount);
                    }
                  } else if (!isQuestTarget && isCritical && pokemon.randBattleSeedInt(65536) >= shakeProbability) {
                    // 일반 크리티컬 포획의 최종 실패 판정
                    shakeCounter.stop();
                    this.failCatch(shakeCount);
                  } else {
                    // 포획 성공
                    globalScene.playSound("se/pb_lock");
                    addPokeballCaptureStars(this.pokeball);

                    const pbTint = globalScene.add.sprite(this.pokeball.x, this.pokeball.y, "pb", "pb");

                    pbTint.setOrigin(this.pokeball.originX, this.pokeball.originY);

                    pbTint.setTintFill(0);
                    pbTint.setAlpha(0);

                    globalScene.field.add(pbTint);

                    globalScene.tweens.add({
                      targets: pbTint,
                      alpha: 0.375,
                      duration: 200,
                      easing: "Sine.easeOut",
                      onComplete: () => {
                        globalScene.tweens.add({
                          targets: pbTint,
                          alpha: 0,
                          duration: 200,
                          easing: "Sine.easeIn",
                          onComplete: () => pbTint.destroy(),
                        });
                      },
                    });
                  }
                },
                onComplete: () => {
                  this.catch();
                },
              });
            };

            // Ball bounces (handled in pokemon.ts)
            globalScene.time.delayedCall(250, () =>
              doPokeballBounceAnim(this.pokeball, 16, 72, 350, doShake, isCritical),
            );
          },
        });
      },
    });
  }

  failCatch(_shakeCount: number) {
    const pokemon = this.getCaptureTarget();
    pokemon.captureFailures = Math.min(3, (pokemon.captureFailures ?? 0) + 1);
    globalScene.playSound("se/pb_rel");
    pokemon.setY(this.originalY);
    if (pokemon.status?.effect !== StatusEffect.SLEEP) {
      pokemon.cry(pokemon.getHpRatio() > 0.25 ? undefined : { rate: 0.85 });
    }
    pokemon.tint(getPokeballTintColor(this.pokeballType));
    pokemon.setVisible(true);
    pokemon.untint(250, "Sine.easeOut");

    const substitute = pokemon.getTag(SubstituteTag) as SubstituteTag | undefined;
    if (substitute) {
      substitute.sprite.setVisible(true);
    }

    const pokeballAtlasKey = getPokeballAtlasKey(this.pokeballType);
    this.pokeball.setTexture("pb", `${pokeballAtlasKey}_opening`);
    globalScene.time.delayedCall(17, () => this.pokeball.setTexture("pb", `${pokeballAtlasKey}_open`));

    globalScene.tweens.add({
      targets: pokemon,
      duration: 250,
      ease: "Sine.easeOut",
      scale: 1,
    });

    globalScene.currentBattle.lastUsedPokeball = this.pokeballType;
    this.removePb();
    this.end();
  }

  catch() {
    const pokemon = this.getCaptureTarget();
    // 몬스터소굴 예비 개체가 실제 필드 준비를 마칠 때까지 대기
    if (
      monsterHouseManager.isActive()
      && this.targetPokemonId !== undefined
      && (pokemon.id !== this.targetPokemonId || !pokemon.isOnField() || !pokemon.isActive(true))
    ) {
      console.warn("[MONSTER_HOUSE_CAPTURE_WAIT_FOR_TARGET]", {
        pokemonId: pokemon.id,
        pokemon: pokemon.getName?.() ?? pokemon.name,
        onField: pokemon.isOnField?.(),
        active: pokemon.isActive?.(true),
      });

      // The target is no longer valid after the throw. Do not create a second
      // AttemptCapturePhase (which would consume a second ball).
      globalScene.pokeballCounts[this.pokeballType]++;
      this.removePb();
      globalScene.phaseManager.queueMonsterHouseSpreadEnd();
      this.end();
      return;
    }

    if (pokemon.isMysteryMonster()) {
      this.removePb();
      this.end();
      return;
    }

    if (
      monsterHouseManager.isActive()
      && (monsterHouseManager.isEnemyProcessed(pokemon.id) || monsterHouseManager.isLockedBoss(pokemon))
    ) {
      this.removePb();
      this.end();
      return;
    }

    this.validateCaptureAchievements(pokemon);
    globalScene.pokemonInfoContainer.show(pokemon, true);
    const inMonsterHouse = monsterHouseManager.isActive();
    const ordinaryCaughtData = inMonsterHouse ? undefined : this.registerCaughtData(pokemon);
    void ordinaryCaughtData?.catch(error => console.error("[CAPTURE_DATA_FAILED]", error));
    const addStatus = new BooleanHolder(true);
    applyChallenges(ChallengeType.POKEMON_ADD_TO_PARTY, pokemon, addStatus);
    const captureBattle = globalScene.currentBattle;
    const isCurrentCapture = () =>
      globalScene.phaseManager.getCurrentPhase() === this && globalScene.currentBattle === captureBattle;
    let captureMessageHandled = false;

    globalScene.ui.showText(
      i18next.t(addStatus.value ? "battle:pokemonCaught" : "battle:pokemonCaughtButChallenge", {
        pokemonName: getPokemonNameWithAffix(pokemon),
      }),
      null,
      async () => {
        if (captureMessageHandled || !isCurrentCapture()) {
          return;
        }
        captureMessageHandled = true;
        // Catch/dex registration can issue its own notifications. Let it settle
        // before showing the party-full prompt or advancing the capture.
        if (inMonsterHouse) {
          try {
            await this.registerCaughtData(pokemon);
          } catch (error) {
            console.error("[CAPTURE_DATA_FAILED]", error);
          }
        }
        if (!isCurrentCapture()) {
          return;
        }
        console.log("[CAPTURE_MESSAGE_CALLBACK]", {
          pokemon: pokemon.getName(),
          monsterHouse: monsterHouseManager.isActive(),
        });

        const withMessageMode = (next: () => void, retry = 0): void => {
          if (!isCurrentCapture()) {
            return;
          }
          if (globalScene.ui.getMode() === UiMode.MESSAGE) {
            next();
            return;
          }
          const check = () => {
            if (!isCurrentCapture()) {
              return;
            }
            if (globalScene.ui.getMode() === UiMode.MESSAGE) {
              next();
            } else if (retry === 0) {
              withMessageMode(next, 1);
            } else {
              console.error("[CAPTURE_UI_MESSAGE_MODE_FAILED]");
            }
          };
          void globalScene.ui.setMode(UiMode.MESSAGE).then(check).catch(error => {
            console.error("[CAPTURE_UI_RETURN_FAILED]", error);
            check();
          });
        };

        let phaseFinished = false;
        const finishPhase = () => {
          if (phaseFinished || !isCurrentCapture()) {
            return;
          }
          phaseFinished = true;
          // Victory/rewards must not start until the capture UI has returned
          // to the battle message handler.
          withMessageMode(() => {
            try {
              globalScene.pokemonInfoContainer.hide();
              this.removePb();
            } finally {
              this.end();
            }
          });
        };
        let finishing = false;
        const end = () => {
          if (finishing || !isCurrentCapture()) {
            return;
          }
          finishing = true;
          void (async () => {
            if (ordinaryCaughtData) {
              try {
                await ordinaryCaughtData;
              } catch (error) {
                console.error("[CAPTURE_DATA_FAILED]", error);
              }
            }
            if (!isCurrentCapture()) {
              return;
            }
            if (monsterHouseManager.isActive()) {
              if (!monsterHouseManager.registerEnemyCaptured(pokemon.id)) {
                console.warn("[MONSTER_HOUSE_CAPTURE_DUPLICATE]", { id: pokemon.id });
                finishPhase();
                return;
              }
              const manager = monsterHouseManager;
              if (
                questCompletedThisCapture
                && questManager.isAcceptedQuestClear()
                && !globalScene.phaseManager.hasPhaseOfType("QuestClearPromptPhase")
              ) {
                globalScene.phaseManager.unshiftNew("QuestClearPromptPhase");
              }
              const manualExp = pokemon.getExpValue();
              const caughtBoss = manager.isBossPokemon(pokemon);
              const result = caughtBoss ? this.disperseRemainingMonsterHouseMembers() : { count: 0, pendingKoExp: 0 };
              // Save only actual captures; dispersed members grant no capture rewards.
              void globalScene.gameData
                .saveSystem()
                .then(saved => {
                  if (!saved) {
                    console.error("[MONSTER_HOUSE_CAPTURE_SAVE_FAILED]");
                  }
                })
                .catch(error => console.error("[MONSTER_HOUSE_CAPTURE_SAVE_FAILED]", error));
              if (manager.isCleared()) {
                globalScene.phaseManager.cancelMonsterHouseCombatAfterCapture();
                globalScene.applyPartyExp(manualExp + result.pendingKoExp, true);
                if (result.count > 0) {
                  // Use an ordinary message phase after the capture UI closes.
                  // Do not make victory depend on another capture UI callback.
                  globalScene.phaseManager.queueMessage(
                    `우두머리 포획 성공!\n남은 ${result.count}마리가 흩어졌다!`,
                    null,
                    true,
                  );
                }
                if (
                  !globalScene.phaseManager.hasPhaseOfType("BattleEndPhase")
                  && !globalScene.phaseManager.hasPhaseOfType("VictoryPhase", phase => !phase.isExpOnly)
                ) {
                  globalScene.phaseManager.unshiftNew("VictoryPhase", this.battlerIndex, false, true);
                }
                finishPhase();
                return;
              }
              globalScene.applyPartyExp(manualExp + result.pendingKoExp, true);
              const wasBossReleased = manager.isBossReleased();
              if (manager.canReleaseBoss()) {
                manager.releaseBoss();
              }
              const party = globalScene.getEnemyParty();
              const eligible = (p: EnemyPokemon) =>
                p && !p.isFainted() && !p.isOnField() && !manager.isEnemyProcessed(p.id) && !manager.isLockedBoss(p);
              const normalIndex = party.findIndex(p => eligible(p) && !manager.isBossPokemon(p));
              const next = normalIndex >= 0 ? normalIndex : party.findIndex(eligible);
              if (!wasBossReleased && manager.isBossReleased()) {
                globalScene.phaseManager.queueMessage(
                  "우두머리를 포획할 수 있게 되었다!\n다른 개체도 계속 포획할 수 있다!\n우두머리를 포획하면 남은 개체는 해산한다!",
                  0,
                  true,
                );
              } else if (!manager.isBossReleased()) {
                globalScene.phaseManager.queueMessage(
                  `소굴 포획 진행도: ${manager.getCapturedEnemies()}/${manager.getCaptureQuota()}`,
                  700,
                  false,
                );
              }
              if (next >= 0) {
                globalScene.phaseManager.unshiftNew("SwitchSummonPhase", SwitchType.SWITCH, 0, next, false, false);
              } else {
                // Recover any pending KO or missing reserve via the existing recovery phase.
                globalScene.phaseManager.queueMonsterHouseSpreadEnd();
              }
            } else {
              globalScene.phaseManager.unshiftNew("VictoryPhase", this.battlerIndex);
            }
            finishPhase();
          })().catch(error => {
            console.error("[MONSTER_HOUSE_CAPTURE_FINISH_FAILED]", error);
            if (isCurrentCapture() && monsterHouseManager.isCleared()
                && !globalScene.phaseManager.hasPhaseOfType("BattleEndPhase")
                && !globalScene.phaseManager.hasPhaseOfType("VictoryPhase", phase => !phase.isExpOnly)) {
              globalScene.phaseManager.cancelMonsterHouseCombatAfterCapture();
              globalScene.phaseManager.unshiftNew("VictoryPhase", this.battlerIndex, false, true);
            }
            finishPhase();
          });
        };
        let pokemonRemoved = false;
        const removePokemon = () => {
          if (pokemonRemoved || !isCurrentCapture()) {
            return;
          }
          pokemonRemoved = true;
          globalScene.addFaintedEnemyScore(pokemon);
          pokemon.hp = 0;
          pokemon.doSetStatus(StatusEffect.FAINT);
          const inMonsterHouse = monsterHouseManager.isActive();
          globalScene.clearEnemyHeldItemModifiers(inMonsterHouse ? pokemon : undefined);
          // Keep the original roster object alive until BattleEndPhase (EXP/clear rewards need it).
          pokemon.leaveField(true, true, !inMonsterHouse);
        };

        // 의뢰 완료 여부를 포획 처리 전체에서 공유
        let questCompletedThisCapture = false;

        // 포획 의뢰 판정
        const completedCatchQuests = questManager.onPokemonCaught(pokemon.species.speciesId);

        if (completedCatchQuests.length > 0) {
          questCompletedThisCapture = true;
        }

        let addingToParty = false;
        const addToParty = (slotIndex?: number) => {
          if (addingToParty || !isCurrentCapture()) {
            return;
          }
          addingToParty = true;
          console.log("[CAPTURE_ADD_TO_PARTY]", {
            pokemon: pokemon.getName(),
            slotIndex,
            monsterHouse: monsterHouseManager.isActive(),
          });

          const newPokemon = pokemon.addToParty(this.pokeballType, slotIndex);
          if (newPokemon && this.pokeballType === PokeballType.HEAL_BALL) {
            newPokemon.hp = newPokemon.getMaxHp();
            newPokemon.resetStatus(false, false, false, false);
            newPokemon.getMoveset(true).forEach(move => {
              move.ppUsed = 0;
            });
            newPokemon.friendship = Math.min(255, newPokemon.friendship + 10);
          } else if (newPokemon && this.pokeballType === PokeballType.FRIEND_BALL) {
            newPokemon.friendship = Math.min(255, newPokemon.friendship + 50);
          }
          const modifiers = globalScene.findModifiers(
            m => m instanceof PokemonHeldItemModifier && m.pokemonId === pokemon.id,
            false,
          ) as PokemonHeldItemModifier[];
          // 포획한 포켓몬의 지닌도구 의뢰 판정
          for (const modifier of modifiers) {
            const itemId = modifier.type?.id;

            if (!itemId) {
              continue;
            }

            console.log("[QUEST_CAPTURE_HELD_ITEM]", {
              pokemon: pokemon.name,
              pokemonId: pokemon.id,
              itemId,
              itemName: modifier.type?.name,
              stackCount: modifier.stackCount,
            });

            const completedItemQuests = questManager.onItemObtained(itemId, modifier.stackCount ?? 1);

            if (completedItemQuests.length > 0) {
              questCompletedThisCapture = true;
            }
          }

          // 아이템 의뢰까지 판정한 뒤 전체 완료 확인
          if (questCompletedThisCapture && questManager.isAcceptedQuestClear()) {
            console.log("[QUEST_ALL_ACCEPTED_CLEAR]");

            globalScene.phaseManager.unshiftNew("QuestClearPromptPhase");
          }

          if (globalScene.getPlayerParty().filter(p => p.isShiny()).length === PLAYER_PARTY_MAX_SIZE) {
            globalScene.validateAchv(achvs.SHINY_PARTY);
          }

          // 실제 지닌도구를 플레이어 쪽으로 이전
          Promise.all(modifiers.map(m => globalScene.addModifier(m, true)))
            .then(() => {
              if (!isCurrentCapture()) {
                return;
              }
              globalScene.updateModifiers(true);

              removePokemon();

              if (newPokemon) {
                newPokemon.leaveField(true, true, false);
                newPokemon
                  .loadAssets()
                  .then(() => {
                    // Heal Ball clears status before the back sprite is loaded.
                    // Restore normal animation speed now that its assets are available.
                    if (this.pokeballType === PokeballType.HEAL_BALL && !newPokemon.status) {
                      newPokemon.setFrameRate(10);
                    }
                    console.log("[CAPTURE_NEW_POKEMON_ASSETS_LOADED]", {
                      pokemon: pokemon.getName(),
                      pokemonId: pokemon.id,
                    });

                    end();
                  })
                  .catch(error => {
                    console.error("[CAPTURE_NEW_POKEMON_ASSET_LOAD_FAILED]", {
                      pokemon: pokemon.getName(),
                      pokemonId: pokemon.id,
                      error,
                    });

                    end();
                  });
              } else {
                end();
              }
            })
            .catch(error => {
              console.error("[CAPTURE_MODIFIER_TRANSFER_FAILED]", error);
              // The capture already succeeded. A modifier transfer failure
              // must not strand the completion callback in either battle type.
              if (isCurrentCapture()) {
                removePokemon();
                end();
              }
            });
        };

        const eggTier = getEggTierForSpecies(pokemon.species);
        const variantTier = pokemon.variant as VariantTier;

        let gainedRp = 0;
        gainedRp += this.getEggTierRoguePoints(eggTier);
        gainedRp += this.getVariantRoguePoints(variantTier, pokemon.isShiny());

        if (gainedRp > 0) {
          globalScene.gameData.addRoguePoints(gainedRp);
          globalScene.updateroguePointText();
        }

        if (!addStatus.value) {
          removePokemon();
          end();
          return;
        }
        if (globalScene.getPlayerParty().length >= PLAYER_PARTY_MAX_SIZE && shouldAutoKeepFullParty(pokemon.id)) {
          // Catch data, dex IVs, RP and quest progress have already been registered.
          // Keep the existing party; use the same removal/completion path as
          // declining a replacement in the standard full-party prompt.
          removePokemon();
          end();
          return;
        }
        if (globalScene.getPlayerParty().length === PLAYER_PARTY_MAX_SIZE) {
          const returnToMessage = (next: () => void) => withMessageMode(next);
          const promptRelease = () => {
            if (!isCurrentCapture()) {
              return;
            }
            globalScene.ui.showText(
              i18next.t("battle:partyFull", {
                pokemonName: pokemon.getNameToRender(),
              }),
              null,
              () => {
                if (!isCurrentCapture()) {
                  return;
                }
                globalScene.pokemonInfoContainer.makeRoomForConfirmUi(1, true);
                globalScene.ui.setMode(
                  UiMode.CONFIRM,
                  () => {
                    const newPokemon = globalScene.addPlayerPokemon(
                      pokemon.species,
                      pokemon.level,
                      pokemon.abilityIndex,
                      pokemon.formIndex,
                      pokemon.gender,
                      pokemon.shiny,
                      pokemon.variant,
                      pokemon.ivs,
                      pokemon.nature,
                      pokemon,
                    );
                    globalScene.ui.setMode(
                      UiMode.SUMMARY,
                      newPokemon,
                      SummaryUiMode.DEFAULT,
                      0,
                      () => returnToMessage(promptRelease),
                      false,
                    );
                  },
                  () => {
                    const attributes = {
                      shiny: pokemon.shiny,
                      variant: pokemon.variant,
                      form: pokemon.formIndex,
                      female: pokemon.gender === Gender.FEMALE,
                    };
                    // The capture prompt is recreated explicitly on exit;
                    // do not leave a CONFIRM entry on the overlay stack.
                    void globalScene.ui.setMode(
                      UiMode.POKEDEX_PAGE,
                      pokemon.species,
                      attributes,
                      null,
                      null,
                      () => returnToMessage(promptRelease),
                    );
                  },
                  () => {
                    globalScene.ui.setMode(
                      UiMode.PARTY,
                      PartyUiMode.RELEASE,
                      this.fieldIndex,
                      (slotIndex: number, _option: PartyOption) => {
                        returnToMessage(() => {
                          if (slotIndex < 6) {
                            addToParty(slotIndex);
                          } else {
                            promptRelease();
                          }
                        });
                      },
                    );
                  },
                  () => {
                    returnToMessage(() => {
                      removePokemon();
                      end();
                    });
                  },
                  "fullParty",
                );
              },
            );
          };
          promptRelease();
        } else {
          addToParty();
        }
      },
      0,
      true,
    );
  }

  private validateCaptureAchievements(pokemon: EnemyPokemon): void {
    const speciesForm = !pokemon.fusionSpecies ? pokemon.getSpeciesForm() : pokemon.getFusionSpeciesForm();

    if (
      speciesForm.abilityHidden
      && (pokemon.fusionSpecies ? pokemon.fusionAbilityIndex : pokemon.abilityIndex)
        === speciesForm.getAbilityCount() - 1
    ) {
      globalScene.validateAchv(achvs.HIDDEN_ABILITY);
    }

    if (pokemon.species.subLegendary) {
      globalScene.validateAchv(achvs.CATCH_SUB_LEGENDARY);
    }

    if (pokemon.species.legendary) {
      globalScene.validateAchv(achvs.CATCH_LEGENDARY);
    }

    if (pokemon.species.mythical) {
      globalScene.validateAchv(achvs.CATCH_MYTHICAL);
    }
  }

  private async registerCaughtData(pokemon: EnemyPokemon): Promise<void> {
    await globalScene.gameData.setPokemonCaught(pokemon, true, false, false);
    globalScene.gameData.updateSpeciesDexIvs(pokemon.species.getRootSpeciesId(true), pokemon.ivs);
  }

  /** The boss was actually caught; surviving members flee without granting catch or KO rewards. */
  private disperseRemainingMonsterHouseMembers(): { count: number; pendingKoExp: number } {
    const manager = monsterHouseManager;
    let count = 0;
    let pendingKoExp = 0;
    // Already-fainted members are real KOs, not fleeing members.
    for (const target of manager.getUnprocessedFaintedMembers() as EnemyPokemon[]) {
      if (manager.registerEnemyDefeated(target.id)) {
        globalScene.gameData.gameStats.pokemonDefeated++;
        pendingKoExp += target.getExpValue();
        try {
          if (target.isOnField()) {
            target.leaveField(true, true, false);
          }
        } catch (error) {
          console.warn("[MONSTER_HOUSE_PENDING_KO_VISUAL_FAILED]", { id: target.id, error });
        }
      }
    }
    for (const target of manager.getAliveMembers() as EnemyPokemon[]) {
      if (!manager.registerEnemyDispersed(target.id)) {
        continue;
      }
      count++;
      // HP=0 is the internal retired-slot sentinel only. Do not queue FaintPhase,
      // register catch data, grant EXP/RP, update quests, or transfer held items.
      target.hp = 0;
      try {
        target.doSetStatus(StatusEffect.FAINT);
        globalScene.clearEnemyHeldItemModifiers(target);
      } catch (error) {
        console.warn("[MONSTER_HOUSE_DISPERSE_CLEANUP_FAILED]", { id: target.id, error });
      }
      try {
        if (target.isOnField()) {
          target.leaveField(true, true, false);
        }
        target.setVisible(false);
      } catch (error) {
        console.warn("[MONSTER_HOUSE_DISPERSE_VISUAL_FAILED]", { id: target.id, error });
      }
    }
    manager.endSpreadAttack();
    console.log("[MONSTER_HOUSE_DISPERSED]", { count, pendingKoExp, remaining: manager.getRemainingEnemies() });
    return { count, pendingKoExp };
  }

  private getEggTierRoguePoints(tier?: EggTier): number {
    switch (tier) {
      case EggTier.COMMON:
        return 10;
      case EggTier.RARE:
        return 25;
      case EggTier.EPIC:
        return 50;
      case EggTier.LEGENDARY:
        return 100;
      default:
        return 0;
    }
  }

  private showQuestClearPrompt(): void {
    globalScene.ui.showText("모든 의뢰를 해결했다!\n복귀하시겠습니까?", null, () => {
      globalScene.ui.setMode(
        UiMode.CONFIRM,

        // YES
        () => {
          globalScene.phaseManager.clearPhaseQueue();

          globalScene.phaseManager.pushNew("QuestClearRewardPhase");

          return true;
        },

        // NO
        () => {
          globalScene.ui.setMode(UiMode.MESSAGE);
          globalScene.ui.showText("계속 여행하기로 했다.", null, () => {
            // 기존 포획 후 진행 계속
          });

          return true;
        },
      );
    });
  }

  private getVariantRoguePoints(tier?: VariantTier, isShiny?: boolean): number {
    // 일반 이로치
    if (isShiny && tier === VariantTier.STANDARD) {
      return 10;
    }

    switch (tier) {
      case VariantTier.RARE:
        return 50;

      case VariantTier.EPIC:
        return 100;

      default:
        return 5;
    }
  }

  removePb() {
    globalScene.tweens.add({
      targets: this.pokeball,
      duration: 250,
      delay: 250,
      ease: "Sine.easeIn",
      alpha: 0,
      onComplete: () => this.pokeball.destroy(),
    });
  }
}
