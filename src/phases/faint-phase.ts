import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { FRIENDSHIP_LOSS_FROM_FAINT } from "#balance/starters";
import { getMysteryMonster } from "#data/balance/mystery-monster-species-list";
import { allMoves } from "#data/data-lists";
import { battleSpecDialogue } from "#data/dialogue";
import { EXTREME_LEADER_WAVES, EXTREME_LEADERS, isExtremeLeaderWave } from "#data/extreme/extreme-leaders";
import { SpeciesFormChangeActiveTrigger } from "#data/form-change-triggers";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { BattleSpec } from "#enums/battle-spec";
import { BattleType } from "#enums/battle-type";
import type { BattlerIndex } from "#enums/battler-index";
import { BattlerTagLapseType } from "#enums/battler-tag-lapse-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import { GameModes } from "#enums/game-modes";
import { HitResult } from "#enums/hit-result";
import { MarkId } from "#enums/mark-id";
import { SpeciesId } from "#enums/species-id";
import { StatusEffect } from "#enums/status-effect";
import { SwitchType } from "#enums/switch-type";
import type { EnemyPokemon, MysteryMonster, PlayerPokemon, Pokemon } from "#field/pokemon";
import {
  CalyrexReinsUnifiedModifier,
  DawnWingsBeadModifier,
  DuskManeBeadModifier,
  PokemonInstantReviveModifier,
  UltraBeadModifier,
  VictoryStatBoostModifier,
} from "#modifiers/modifier";
import { PokemonMove } from "#moves/pokemon-move";
import { PokemonPhase } from "#phases/pokemon-phase";
import i18next from "i18next";

export class FaintPhase extends PokemonPhase {
  public readonly phaseName = "FaintPhase";

  private preventInstantRevive: boolean;
  private source?: Pokemon;

  private mysteryTimeAwakeningPending = false;

  constructor(
    battlerIndex: BattlerIndex,
    preventInstantRevive = false,
    source?: Pokemon,
    private readonly monsterHousePokemonId?: number,
  ) {
    super(battlerIndex);
    this.preventInstantRevive = preventInstantRevive;
    this.source = source;
  }

  override getPokemon(): Pokemon {
    if (this.monsterHousePokemonId !== undefined) {
      return monsterHouseManager.getMembers().find(p => p?.id === this.monsterHousePokemonId) as Pokemon;
    }
    return super.getPokemon();
  }

  start() {
    super.start();

    const faintPokemon = this.getPokemon();

    if (!faintPokemon) {
      console.warn("[FAINT_PHASE_NO_FIELD_POKEMON]", {
        battlerIndex: this.battlerIndex,
        monsterHouse: monsterHouseManager.isActive(),
        spreadResolving: monsterHouseManager.isSpreadAttackResolving(),
      });

      return this.end();
    }

    if (
      monsterHouseManager.isMember(faintPokemon)
      && (monsterHouseManager.isEnemyProcessed(faintPokemon.id) || monsterHouseManager.isLockedBoss(faintPokemon))
    ) {
      return this.end();
    }
    if (monsterHouseManager.isMember(faintPokemon) && !faintPokemon.isOnField() && faintPokemon.isFainted()) {
      globalScene.phaseManager.queueMonsterHouseVirtualFaint(faintPokemon.id);
      return this.end();
    }

    if (faintPokemon.hp > 0 && faintPokemon.status?.effect !== StatusEffect.FAINT) {
      console.log("[FAINT_PHASE_CANCEL_ALREADY_ALIVE]", {
        pokemon: faintPokemon.getName(),
        hp: faintPokemon.hp,
        status: faintPokemon.status?.effect,
      });

      return this.end();
    }

    console.log("[FAINT_PHASE_ENTER]", {
      name: faintPokemon?.getName?.(),
      hp: faintPokemon?.hp,
      isPlayer: faintPokemon?.isPlayer?.(),
      isPractice: (globalScene.currentBattle as any)?.isPracticeBattle,
    });

    const battle = globalScene.currentBattle as any;

    const allowAllyFaint = globalScene.gameData.practiceDummyConfig?.rewardFlags?.allowAllyFaint ?? false;

    const isPracticeAllyFaint = battle?.isPracticeBattle && faintPokemon.isPlayer();

    if (isPracticeAllyFaint && !allowAllyFaint) {
      console.log("[PRACTICE_PLAYER_FAINT_BLOCKED]", {
        pokemon: faintPokemon.getName(),
        hpBefore: faintPokemon.hp,
        maxHp: faintPokemon.getMaxHp(),
      });

      faintPokemon.hp = 1;
      faintPokemon.doSetStatus(StatusEffect.NONE);
      faintPokemon.updateInfo();

      return this.end();
    }

    // 디아더 300층 레쿠쟈 1차전: 무한다이노처럼 기절 대신 2페이즈로 전환.
    // 일반적인 Faint/Victory/BattleEnd 처리가 실행되기 전에 가로채므로
    // 레쿠쟈를 제거하거나 새 배틀을 시작하지 않습니다.
    if (
      globalScene.gameMode.modeId === GameModes.THEOTHER
      && globalScene.currentBattle.waveIndex === 300
      && globalScene.theOther300Stage === 1
      && !faintPokemon.isPlayer()
      && faintPokemon.species.speciesId === SpeciesId.RAYQUAZA
    ) {
      // 간접 피해 등으로 피해 제한을 우회했을 때도 동일한 HP·배리어 복원 적용.
      // 복원 구현은 EnemyPokemon에 모아 두어 두 경로가 어긋나지 않게 합니다.
      const rayquaza = faintPokemon as EnemyPokemon;
      rayquaza.enterTheOtherRayquazaPhaseTwo();
      this.end();
      return;
    }

    // 익스트림 전용 관장 에이스: 첫 기절만 2페이즈로 전환.
    // 기존 디 아더 300층, 하드 300층, 일반 트레이너전에는 전혀 적용하지 않음.
    if (
      !faintPokemon.isPlayer()
      && !battle?.isPracticeBattle
      && isExtremeLeaderWave(globalScene.currentBattle.waveIndex)
      && globalScene.currentBattle.battleType === BattleType.TRAINER
    ) {
      const wave = globalScene.currentBattle.waveIndex;
      const index = EXTREME_LEADER_WAVES.indexOf(wave as (typeof EXTREME_LEADER_WAVES)[number]);
      const leader = EXTREME_LEADERS[index];
      const enemy = faintPokemon as EnemyPokemon;
      const party = globalScene.getEnemyParty();
      const isAce = leader != null && enemy.species.speciesId === leader.ace && party[party.length - 1] === enemy;
      if (isAce) {
        const phaseState = enemy.customPokemonData as typeof enemy.customPokemonData & {
          extremeLeaderPhase?: number;
        };
        if (phaseState.extremeLeaderPhase !== 2) {
          phaseState.extremeLeaderPhase = 2;
          enemy.hp = enemy.getMaxHp();
          enemy.doSetStatus(StatusEffect.NONE);
          if (enemy.bossSegments > 1) {
            enemy.bossSegmentIndex = enemy.bossSegments - 1;
          }
          // battleInfo is protected; updateInfo refreshes the public battle UI.
          void enemy.updateInfo(true);
          globalScene.phaseManager.queueMessage(`${leader.name}의 에이스가 다시 일어섰다!`, null, true);
          console.log("[EXTREME_LEADER_PHASE_TWO]", { wave, name: leader.name, ace: enemy.getName() });
          this.end();
          return;
        }
      }
    }

    if (this.source) {
      faintPokemon.getTag(BattlerTagType.DESTINY_BOND)?.lapse(this.source, BattlerTagLapseType.CUSTOM);
      faintPokemon.getTag(BattlerTagType.GRUDGE)?.lapse(faintPokemon, BattlerTagLapseType.CUSTOM, this.source);
    }

    faintPokemon.resetSummonData();

    if (!this.preventInstantRevive) {
      const instantReviveModifier = globalScene.applyModifier(
        PokemonInstantReviveModifier,
        this.player,
        faintPokemon,
      ) as PokemonInstantReviveModifier;

      if (instantReviveModifier) {
        faintPokemon.loseHeldItem(instantReviveModifier);
        globalScene.updateModifiers(this.player);
        return this.end();
      }
    }

    // 플레이어 필드 참여 포켓몬 처리
    for (const pokemon of globalScene.getPlayerField()) {
      if (pokemon?.isActive(true) && pokemon.isPlayer()) {
        globalScene.currentBattle.addParticipant(pokemon as PlayerPokemon);
      }
    }

    if (!this.tryOverrideForBattleSpec()) {
      this.doFaint();
    }
  }

  doFaint(): void {
    const pokemon = this.getPokemon();

    const isCompanionPokemon = pokemon.isPlayer() && globalScene.getCompanionParty().some(p => p.id === pokemon.id);

    // 관장 전원 격파 시 배지를 런 상태에 기록 (중복 지급 방지).
    // 세이브는 기존 GameData.getSessionSaveData()의 extremeRun에 포함됨.
    if (
      !pokemon.isPlayer()
      && !(globalScene.currentBattle as any)?.isPracticeBattle
      && globalScene.currentBattle.battleType === BattleType.TRAINER
      && isExtremeLeaderWave(globalScene.currentBattle.waveIndex)
      && globalScene.getEnemyParty().every(p => p === pokemon || p.isFainted())
    ) {
      const index = EXTREME_LEADER_WAVES.indexOf(
        globalScene.currentBattle.waveIndex as (typeof EXTREME_LEADER_WAVES)[number],
      );
      const badge = EXTREME_LEADERS[index]?.badge;
      if (badge) {
        const run = (globalScene.gameMode.extremeRun ??= { choices: {}, badges: [] });
        run.badges ??= [];
        if (!run.badges.includes(badge)) {
          run.badges.push(badge);
          globalScene.phaseManager.queueMessage(
            `${EXTREME_LEADERS[index].name}에게 승리! ${badge} 배지를 획득했다!`,
            null,
            true,
          );
          console.log("[EXTREME_LEADER_BADGE]", {
            badge,
            wave: globalScene.currentBattle.waveIndex,
            badges: [...run.badges],
          });
        }
      }
    }

    // KO 카운트 기록 (라스트 리스펙트, 대장군 등에 사용)
    if (pokemon.isPlayer()) {
      globalScene.arena.playerFaints += 1;
      globalScene.currentBattle.playerFaintsHistory.push({
        pokemon,
        turn: globalScene.currentBattle.turn,
      });
    } else {
      globalScene.currentBattle.enemyFaints += 1;
      globalScene.currentBattle.enemyFaintsHistory.push({
        pokemon,
        turn: globalScene.currentBattle.turn,
      });
    }

    globalScene.phaseManager.queueMessage(
      i18next.t("battle:fainted", { pokemonNameWithAffix: getPokemonNameWithAffix(pokemon) }),
      null,
      true,
    );

    globalScene.triggerPokemonFormChange(pokemon, SpeciesFormChangeActiveTrigger, true);
    pokemon.resetTera();

    // PostFaintAbAttr (기절한 포켓몬의 특성 발동)
    if (pokemon.turnData.attacksReceived?.length > 0) {
      const lastAttack = pokemon.turnData.attacksReceived[0];
      applyAbAttrs("PostFaintAbAttr", {
        pokemon,
        attacker: globalScene.getPokemonById(lastAttack.sourceId) ?? undefined,
        move: new PokemonMove(lastAttack.move).getMove(),
        hitResult: lastAttack.result,
      });
    } else {
      applyAbAttrs("PostFaintAbAttr", { pokemon });
    }

    // 🔽 PostKnockOutAbAttr 브로드캐스트 (Soul-Heart, Grim Neigh 등)
    const alivePlayField = globalScene.getField(true);
    for (const p of alivePlayField) {
      if (p !== pokemon) {
        applyAbAttrs("PostKnockOutAbAttr", { pokemon: p, victim: pokemon });
      }
    }

    // 승자 계산 (아이템/특성 로직 포함)
    if (pokemon.turnData.attacksReceived?.length > 0) {
      const lastAttack = pokemon.turnData.attacksReceived[0];
      const victor =
        this.source ?? (lastAttack?.sourceId ? globalScene.getPokemonById(lastAttack.sourceId) : undefined);

      if (lastAttack && victor && victor.isOnField()) {
        // 1) 승리 모디파이어 적용 (VictoryStatBoostModifier 등)
        const victoryModifier = globalScene.applyModifier(
          VictoryStatBoostModifier,
          victor.isPlayer(),
          victor,
          1,
        ) as VictoryStatBoostModifier;

        if (victoryModifier) {
          victoryModifier.applyPostVictory(victor, pokemon, new PokemonMove(lastAttack.move).getMove(), false);
        }

        // 🌆 황혼 / 🌅 새벽 / 🌟 광명 비드 공통 KO 트리거
        const beadMods = victor
          .getHeldItems()
          .filter(
            i =>
              i instanceof DuskManeBeadModifier || i instanceof DawnWingsBeadModifier || i instanceof UltraBeadModifier,
          ) as (DuskManeBeadModifier | DawnWingsBeadModifier | UltraBeadModifier)[];

        for (const m of beadMods) {
          m.applyPostVictory(victor, pokemon, new PokemonMove(lastAttack.move).getMove(), false);
        }

        // ✅ 검은갈기/하얀갈기: 승리 시(혼연일체 발동) 아이템 효과
        const reinsMods = victor
          .getHeldItems()
          .filter(i => i instanceof CalyrexReinsUnifiedModifier) as CalyrexReinsUnifiedModifier[];

        for (const m of reinsMods) {
          m.applyPostVictory(victor, pokemon, new PokemonMove(lastAttack.move).getMove(), false);
        }

        // 2) 승리 특성(PostVictoryAbAttr) 적용
        // Retain the existing runtime victim field for legacy PostVictory handlers.
        // The current attribute parameter type does not declare that legacy field.
        applyAbAttrs("PostVictoryAbAttr", {
          pokemon: victor,
          victim: pokemon,
          move: new PokemonMove(lastAttack.move).getMove(),
          hitResult: lastAttack.result,
        } as any);

        // 3) PostVictoryStatStageChangeAttr (예: 맘보르기니 Boost 특성)
        const pvmove = allMoves[lastAttack.move];
        const pvattrs = pvmove.getAttrs("PostVictoryStatStageChangeAttr");
        for (const pvattr of pvattrs) {
          pvattr.applyPostVictory(victor, victor, pvmove);
        }
      }
    }

    if (this.player && !isCompanionPokemon) {
      const battle = globalScene.currentBattle as any;

      if (battle?.isPracticeBattle && globalScene.getPlayerParty().every((p: any) => p.hp <= 0 || p.isFainted?.())) {
        console.log("[PRACTICE_ALL_PLAYER_FAINTED]");

        this.end();
        return;
      }

      const legalPlayerPokemon = globalScene.getPokemonAllowedInBattle();

      const legalPlayerPartyPokemon = legalPlayerPokemon.filter(p => !p.isActive(true));

      if (legalPlayerPokemon.length === 0) {
        globalScene.phaseManager.unshiftNew("GameOverPhase");
      } else if (
        globalScene.currentBattle.double
        && legalPlayerPokemon.length === 1
        && legalPlayerPartyPokemon.length === 0
      ) {
        globalScene.phaseManager.unshiftNew("ToggleDoublePositionPhase", true);
      } else if (legalPlayerPartyPokemon.length > 0) {
        globalScene.phaseManager.pushNew("SwitchPhase", SwitchType.SWITCH, this.fieldIndex, true, false);
      }
    } else if (isCompanionPokemon) {
      const companionParty = globalScene.getCompanionParty();

      const availableCompanions = companionParty.filter(
        p => p.id !== pokemon.id && p.isAllowedInBattle() && !p.isOnField(),
      );

      if (availableCompanions.length > 0) {
        const nextPokemon = availableCompanions[globalScene.currentBattle.randSeedInt(availableCompanions.length)];

        const nextIndex = companionParty.indexOf(nextPokemon);

        // 현재 필드 동료는 companionParty[0]을 사용하므로
        // 랜덤 선택된 포켓몬을 0번으로 이동
        [companionParty[0], companionParty[nextIndex]] = [companionParty[nextIndex], companionParty[0]];

        console.log("[COMPANION_RANDOM_REPLACEMENT]", {
          fainted: pokemon.getName(),
          next: nextPokemon.getName(),
          remaining: availableCompanions.map(p => p.getName()),
        });
        globalScene.phaseManager.pushNew("SummonPhase", 0, true, false, 1, true);
      } else {
        console.log("[COMPANION_PARTY_EXHAUSTED]", {
          trainer: globalScene.currentBattle.companionTrainer?.getName(),
        });
      }
    } else {
      if (!(globalScene.currentBattle as any)?.isPracticeBattle) {
        const isKecleonTheftBattle = kecleonShopManager.isTheftBattleActive();

        const isMonsterHouse = monsterHouseManager.isActive();

        // ========================================
        // 미스터리타임 단계별 특수 개체 격파
        // ========================================
        if (
          mysteryTimeManager.isActive()
          && pokemon.isMysteryMonster()
          && (pokemon as MysteryMonster).mysterySpecies.id === mysteryTimeManager.getMinionId()
          && pokemon.mark === MarkId.MYSTERY
          && !mysteryTimeManager.hasDefeatedOminous()
        ) {
          mysteryTimeManager.defeatOminousMonster();

          this.mysteryTimeAwakeningPending = mysteryTimeManager.isBossAwakened();

          console.log("[MYSTERY_TIME_OMINOUS_DEFEATED]", {
            wave: globalScene.currentBattle.waveIndex,
            name: pokemon.getName(),
            mark: pokemon.mark,
            bossAwakened: mysteryTimeManager.isBossAwakened(),
            bossWave: mysteryTimeManager.getEndWave(),
          });
        }

        // ========================================
        // 미스터리타임 보스 격파
        // ========================================
        // ========================================
        // 미스터리타임 보스 격파
        // ========================================
        if (
          mysteryTimeManager.isActive()
          && mysteryTimeManager.shouldSpawnBoss(globalScene.currentBattle.waveIndex)
          && pokemon.isMysteryMonster()
          && (pokemon as MysteryMonster).mysterySpecies.id === mysteryTimeManager.getBossId()
          && !mysteryTimeManager.isBossDefeated()
        ) {
          mysteryTimeManager.defeatBoss();

          console.log("[MYSTERY_TIME_BOSS_DEFEATED]", {
            wave: globalScene.currentBattle.waveIndex,
            name: pokemon.getName(),
            rank: mysteryTimeManager.getRank(),
            bossDefeated: mysteryTimeManager.isBossDefeated(),
          });
        }
        /*
         * 몬스터소굴:
         * 적 1마리가 기절할 때마다 소굴 처리 수를 1 증가시킵니다.
         * 마지막 일반 개체가 쓰러지면 우두머리를 해금합니다.
         */
        if (isMonsterHouse) {
          monsterHouseManager.registerEnemyDefeated(pokemon.id);

          if (monsterHouseManager.canReleaseBoss()) {
            monsterHouseManager.releaseBoss();
          }
        }

        const hasMonsterHouseReserve = isMonsterHouse && monsterHouseManager.getRemainingEnemies() > 0;

        const isMultiEnemyBattle =
          [BattleType.TRAINER, BattleType.MYSTERY_ENCOUNTER].includes(globalScene.currentBattle.battleType)
          || isKecleonTheftBattle
          || isMonsterHouse;

        const hasReservePartyMember = isMonsterHouse
          ? hasMonsterHouseReserve
          : isMultiEnemyBattle
            ? isKecleonTheftBattle
              ? globalScene.getEnemyParty().some(p => p !== pokemon && !p.isFainted() && !p.isOnField())
              : globalScene
                  .getEnemyParty()
                  .some(p => p.isActive() && !p.isOnField() && p.trainerSlot === (pokemon as EnemyPokemon).trainerSlot)
            : false;

        /*
         * 캘리몬 추격전 / 몬스터소굴:
         * 다음 적이 남아 있으면 중간 VictoryPhase만 실행하여
         * 경험치 등을 처리하고 전투는 계속합니다.
         */
        if ((isKecleonTheftBattle || isMonsterHouse) && hasReservePartyMember) {
          globalScene.phaseManager.unshiftNew(
            "VictoryPhase",
            this.battlerIndex,
            true,
            false,
            isMonsterHouse ? pokemon.id : undefined,
          );
        } else {
          // 마지막 적 또는 일반 전투
          globalScene.phaseManager.unshiftNew(
            "VictoryPhase",
            this.battlerIndex,
            false,
            false,
            isMonsterHouse ? pokemon.id : undefined,
          );
        }

        if (isMonsterHouse) {
          console.log("[MONSTER_HOUSE_FAINT_FLOW]", {
            pokemon: pokemon.getName(),
            defeated: monsterHouseManager.getDefeatedEnemies(),
            captured: monsterHouseManager.getCapturedEnemies(),
            remaining: monsterHouseManager.getRemainingEnemies(),
            bossReleased: monsterHouseManager.isBossReleased(),
            hasReservePartyMember,
          });
        }

        if (isKecleonTheftBattle) {
          const wave = globalScene.currentBattle.waveIndex;

          // 골드
          globalScene.phaseManager.pushNew("MoneyRewardPhase", 3);

          // RP
          const kecleonRp = 500 + Math.floor(wave / 10) * 250;

          globalScene.gameData.addRoguePoints(kecleonRp);
          globalScene.updateroguePointText();

          globalScene.phaseManager.queueMessage(`+${kecleonRp.toLocaleString()} RP`);
        }

        const isKecleonCleared = isKecleonTheftBattle && !hasReservePartyMember;

        const wave = globalScene.currentBattle.waveIndex;

        const isKecleonLuxuryRewardWave = wave % 10 === 0;

        const isTheftSettlementWave = globalScene.currentBattle.waveIndex === kecleonShopManager.getTheftEndWave();

        if (isKecleonTheftBattle && !hasReservePartyMember && isTheftSettlementWave) {
          globalScene.phaseManager.pushNew("KecleonLuxuryRewardPhase");

          kecleonShopManager.finishTheftChase();
        }

        const isMonsterHouseSpreadResolving = isMonsterHouse && monsterHouseManager.isSpreadAttackResolving();

        if (hasReservePartyMember && !isMonsterHouseSpreadResolving) {
          globalScene.phaseManager.pushNew("SwitchSummonPhase", SwitchType.SWITCH, this.fieldIndex, -1, false, false);
        }
      }

      if (
        !isCompanionPokemon
        && (!monsterHouseManager.isActive() || !globalScene.getPlayerField().some(p => p?.isActive(true)))
      ) {
        const legalPlayerPokemon = globalScene.getPokemonAllowedInBattle();
        const legalPlayerPartyPokemon = legalPlayerPokemon.filter(p => !p.isActive(true));

        if (legalPlayerPokemon.length === 0) {
          globalScene.phaseManager.unshiftNew("GameOverPhase");
        } else if (
          globalScene.currentBattle.double
          && legalPlayerPokemon.length === 1
          && legalPlayerPartyPokemon.length === 0
        ) {
          globalScene.phaseManager.unshiftNew("ToggleDoublePositionPhase", true);
        } else if (legalPlayerPartyPokemon.length > 0) {
          globalScene.phaseManager.pushNew("SwitchPhase", SwitchType.SWITCH, this.fieldIndex, true, false);
        }
      }
    }
    // in double battles redirect potential moves off fainted pokemon
    const allyPokemon = pokemon.getAlly();
    if (globalScene.currentBattle.double && allyPokemon != null) {
      globalScene.redirectPokemonMoves(pokemon, allyPokemon);
    }

    pokemon.faintCry(() => {
      if (pokemon.isPlayer()) {
        pokemon.addFriendship(-FRIENDSHIP_LOSS_FROM_FAINT);
      }
      pokemon.hideInfo();
      globalScene.playSound("se/faint");
      globalScene.tweens.add({
        targets: pokemon,
        duration: 500,
        y: pokemon.y + 150,
        ease: "Sine.easeIn",
        onComplete: () => {
          pokemon.lapseTags(BattlerTagLapseType.FAINT);

          pokemon.y -= 150;
          pokemon.doSetStatus(StatusEffect.FAINT);

          if (pokemon.isPlayer()) {
            globalScene.currentBattle.removeFaintedParticipant(pokemon as PlayerPokemon);
          } else if ((globalScene.currentBattle as any)?.isPracticeBattle) {
            globalScene.refreshPracticeDummy?.();
          } else {
            globalScene.addFaintedEnemyScore(pokemon as EnemyPokemon);
            globalScene.currentBattle.addPostBattleLoot(pokemon as EnemyPokemon);
          }

          console.log("[FAINT_ON_COMPLETE]", {
            name: pokemon.getName(),
            isPlayer: pokemon.isPlayer(),
            isPractice: (globalScene.currentBattle as any)?.isPracticeBattle,
            beforeOnField: pokemon.isOnField?.(),
          });

          if ((globalScene.currentBattle as any)?.isPracticeBattle && !pokemon.isPlayer()) {
            globalScene.refreshPracticeDummy?.();
          } else if (!pokemon.isPlayer() && monsterHouseManager.isMember(pokemon)) {
            pokemon.leaveField(true, true, false);
          } else {
            pokemon.leaveField();
          }

          // ========================================
          // 미스터리타임 단계별 보스 각성 연출
          // ========================================
          if (this.mysteryTimeAwakeningPending) {
            this.mysteryTimeAwakeningPending = false;

            this.playMysteryTimeAwakening();
          }

          this.end();
        },
      });
    });
  }

  private playMysteryTimeAwakening(): void {
    const battle = globalScene.currentBattle;
    const boss = getMysteryMonster(mysteryTimeManager.getBossId());
    const cryKey = boss.getCryKey();

    const playAwakening = (cryLoaded: boolean) => {
      // A delayed audio callback must not affect a later battle.
      if (globalScene.currentBattle !== battle || !mysteryTimeManager.isBossAwakened()) {
        return;
      }

      console.log("[MYSTERY_TIME_BOSS_AWAKENING]", {
        wave: battle.waveIndex,
        rank: mysteryTimeManager.getRank(),
        boss: boss.name,
        cryKey,
      });

      globalScene.cameras.main.shake(1000, 0.012);
      if (cryLoaded) {
        globalScene.playSound(cryKey);
      }
      globalScene.playBgm("something_is_comming!", true);
    };

    // Use the species-level M4A/MP3 fallback and shared concurrent loading.
    if (globalScene.cache.audio.exists(cryKey)) {
      playAwakening(true);
    } else {
      void boss.loadCry().then(playAwakening).catch(error => {
        console.warn("[MYSTERY_TIME_BOSS_CRY_LOAD_FAILED]", error);
        playAwakening(false);
      });
    }
  }

  tryOverrideForBattleSpec(): boolean {
    switch (globalScene.currentBattle.battleSpec) {
      case BattleSpec.FINAL_BOSS:
        if (!this.player) {
          const enemy = this.getPokemon();
          if (enemy.formIndex) {
            globalScene.ui.showDialogue(
              battleSpecDialogue[BattleSpec.FINAL_BOSS].secondStageWin,
              enemy.species.name,
              null,
              () => this.doFaint(),
            );
          } else {
            // Final boss' HP threshold has been bypassed; cancel faint and force check for 2nd phase
            enemy.hp++;
            globalScene.phaseManager.unshiftNew("DamageAnimPhase", enemy.getBattlerIndex(), 0, HitResult.INDIRECT);
            this.end();
          }
          return true;
        }
    }

    return false;
  }
}
