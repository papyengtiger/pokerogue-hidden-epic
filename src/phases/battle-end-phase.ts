import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { grantAnotherWaveRewards } from "#data/another/another-wave-rewards";
import { isNaturalCombatTrapTag } from "#data/battler-tags";
import { completeEggHatchTurn, queueReadyEggHatch } from "#data/egg-turn-progress";
import { grantGenesisWaveRewards } from "#data/genesis/genesis-wave-rewards";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { clearTrapChanges } from "#data/trap/trap-change-state";
import { trapManager } from "#data/trap/trap-manager";
import { clearTrapCombatSeals } from "#data/trap/trap-seal-state";
import {
  LapsingPersistentModifier,
  LapsingPokemonHeldItemModifier,
  PostBattleLootItemModifier,
} from "#modifiers/modifier";
import { BattlePhase } from "#phases/battle-phase";

export class BattleEndPhase extends BattlePhase {
  public readonly phaseName = "BattleEndPhase";
  /** If true, will increment battles won */
  isVictory: boolean;

  constructor(
    isVictory: boolean,
    private readonly isQuestRescue = false,
  ) {
    super();
    this.isVictory = isVictory;
  }

  start() {
    super.start();

    // A KO, capture, escape, or scripted battle end can bypass TurnEndPhase.
    // Read the Oval Charm before any post-battle modifier lapse.
    completeEggHatchTurn();

    const isKecleonTheftVictory = this.isVictory && kecleonShopManager.isTheftBattleActive();

    if (isKecleonTheftVictory) {
      const wave = globalScene.currentBattle.waveIndex;
      const endWave = kecleonShopManager.getTheftEndWave();

      console.log("[KECLEON_THEFT_WAVE_CLEARED]", {
        wave,
        endWave,
      });

      if (wave >= endWave) {
        console.log("[KECLEON_THEFT_CHASE_COMPLETE]", {
          wave,
          startWave: kecleonShopManager.getTheftStartWave(),
          endWave,
        });

        kecleonShopManager.finishTheftChase();
      }
    }

    // 기존 BattleEnd 처리 계속
    this.isVictory ||= globalScene.phaseManager.hasPhaseOfType(
      "BattleEndPhase",
      (phase: BattleEndPhase) => phase.isVictory,
    );
    globalScene.phaseManager.removeAllPhasesOfType("BattleEndPhase");

    // Ordinary final floor (KO or escape): no Demonstery reward phase will run.
    // Never end the real boss clear here; its queued reward phase owns the exit.
    if (mysteryTimeManager.isFinalWave(globalScene.currentBattle.waveIndex)
      && !mysteryTimeManager.isBossDefeated()
      && !mysteryTimeManager.isBossAwakened()) {
      mysteryTimeManager.finish();
      globalScene.toggleMysteryTimeGrayscale(false);
      globalScene.playBgm(undefined, true);
    }

    // 스토리 게이트 확정 보상: 해당 층 승리 시 한 번만 지급합니다.
    if (this.isVictory && !this.isQuestRescue) {
      grantAnotherWaveRewards();
      grantGenesisWaveRewards();
    }

    if (!this.isQuestRescue) {
      globalScene.gameData.gameStats.battles++;

      if (
        globalScene.gameMode.isEndless
        && globalScene.currentBattle.waveIndex + 1 > globalScene.gameData.gameStats.highestEndlessWave
      ) {
        globalScene.gameData.gameStats.highestEndlessWave = globalScene.currentBattle.waveIndex + 1;
      }
    }

    if (this.isVictory && !this.isQuestRescue) {
      globalScene.currentBattle.addBattleScore();

      if (globalScene.currentBattle.trainer) {
        globalScene.gameData.gameStats.trainersDefeated++;
      }
    }

    // Endless graceful end
    if (globalScene.gameMode.isEndless && globalScene.currentBattle.waveIndex >= 5850) {
      globalScene.phaseManager.clearPhaseQueue();
      globalScene.phaseManager.unshiftNew("GameOverPhase", true);
    }

    // 🔹 새로 추가: 승리 시 소환된 포켓몬들의 waveTurnCount 초기화
    if (this.isVictory) {
      for (const pokemon of globalScene.getField()) {
        if (pokemon?.battleSummonData) {
          pokemon.battleSummonData.waveTurnCount = 1;
        }
      }
    }

    for (const pokemon of globalScene.getPokemonAllowedInBattle()) {
      // 기존 방식 (어빌리티 후처리)
      applyAbAttrs("PostBattleAbAttr", { pokemon, victory: this.isVictory });

      // 🔹 새로 추가: PostBattleLootItemModifier 처리
      const postBattleLootItem = globalScene
        .getActiveModifiers(PostBattleLootItemModifier)
        .find(mod => mod.pokemonId === pokemon.id);

      if (postBattleLootItem instanceof PostBattleLootItemModifier) {
        try {
          postBattleLootItem.applyPostBattleIfPossible(pokemon, this.isVictory);
        } catch (e) {
          console.error("[PostBattleLootItemModifier] 적용 중 오류", e);
        }
      }
    }

    if (globalScene.currentBattle.moneyScattered) {
      globalScene.currentBattle.pickUpScatteredMoney();
    }

    // 현재 웨이브의 자연함정만 종료합니다. 일반 기술이 부여한 태그 및 주요 상태이상은 유지.
    trapManager.clearActivePokemonTrap();
    clearTrapCombatSeals();
    clearTrapChanges();
    for (const pokemon of [...globalScene.getPlayerParty(), ...globalScene.getCompanionParty()]) {
      pokemon.findAndRemoveTags(isNaturalCombatTrapTag);
    }

    globalScene.clearEnemyHeldItemModifiers();
    for (const p of globalScene.getEnemyParty()) {
      try {
        p.destroy();
      } catch {
        console.warn("Unable to destroy stale pokemon object in BattleEndPhase:", p);
      }
    }

    const lapsingModifiers = globalScene.findModifiers(
      m => m instanceof LapsingPersistentModifier || m instanceof LapsingPokemonHeldItemModifier,
    ) as (LapsingPersistentModifier | LapsingPokemonHeldItemModifier)[];
    for (const m of lapsingModifiers) {
      const args: any[] = [];
      if (m instanceof LapsingPokemonHeldItemModifier) {
        args.push(globalScene.getPokemonById(m.pokemonId));
      }
      if (!m.lapse(...args)) {
        globalScene.removeModifier(m);
      }
    }

    globalScene.updateModifiers();
    // Place after cleanup so Endless queue clearing cannot drop the hatch phase.
    queueReadyEggHatch(false);
    this.end();
  }
}
