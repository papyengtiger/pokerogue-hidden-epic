import { globalScene } from "#app/global-scene";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { BattleType } from "#enums/battle-type";
import { GameModes } from "#enums/game-modes";
import { BattlePhase } from "#phases/battle-phase";

export class NewBattlePhase extends BattlePhase {
  public readonly phaseName = "NewBattlePhase";
  start() {
    super.start();

    const beforeWave = globalScene.currentBattle.waveIndex;

    globalScene.phaseManager.removeAllPhasesOfType("NewBattlePhase");

    // Recovery for old runs whose exit phase was skipped. Do not drop an unclaimed boss reward.
    const endWave = mysteryTimeManager.getEndWave();
    if (mysteryTimeManager.isActive() && endWave !== null && beforeWave >= endWave
      && (!mysteryTimeManager.isBossDefeated() || mysteryTimeManager.isRewardGranted())) {
      mysteryTimeManager.finish();
      globalScene.toggleMysteryTimeGrayscale(false);
      globalScene.playBgm(undefined, true);
    }

    if (globalScene.gameMode.modeId === GameModes.THEOTHER && beforeWave === 300 && globalScene.theOther300Stage > 0) {
      globalScene.newBattle(300, BattleType.WILD, undefined, false);
    } else {
      globalScene.newBattle();
    }

    console.log("[NEW_BATTLE_AFTER_KECLEON]", {
      beforeWave,
      afterWave: globalScene.currentBattle.waveIndex,
    });

    this.end();
  }
}
