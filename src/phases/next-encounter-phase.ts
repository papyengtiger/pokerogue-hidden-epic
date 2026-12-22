import { globalScene } from "#app/global-scene";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { isNewShopOrHouseBlocked } from "#data/side-event-wave-protection";
import { BattleType } from "#enums/battle-type";
import { EncounterPhase } from "#phases/encounter-phase";

/**
 * The phase between defeating an encounter and starting another wild wave.
 * Handles generating, loading and preparing for it.
 */
export class NextEncounterPhase extends EncounterPhase {
  public readonly phaseName: "NextEncounterPhase" | "NewBiomeEncounterPhase" = "NextEncounterPhase";
  private sideEventDispatchStarted = false;

  start() {
    // Both normal and new-biome encounters share this single dispatcher.
    if (this.sideEventDispatchStarted) return;
    this.sideEventDispatchStarted = true;
    const battle = globalScene.currentBattle;
    const waveIndex = battle.waveIndex;

    // A completed house from the previous floor is not a current reservation.
    if (monsterHouseManager.isActive() && monsterHouseManager.getWaveIndex() !== waveIndex) {
      monsterHouseManager.reset();
    }

    const enterShop = () => {
      globalScene.phaseManager.clearPhaseQueue(true);
      globalScene.phaseManager.pushNew("KecleonShopPhase");
      globalScene.phaseManager.shiftPhase();
    };

    // Established multi-floor events are processed before any new rolls.
    if (kecleonShopManager.isTheftChaseWave(waveIndex)) {
      console.log("[KECLEON_THEFT_CHASE_WAVE]", { wave: waveIndex });
      globalScene.phaseManager.clearPhaseQueue(true);
      globalScene.phaseManager.pushNew("KecleonTheftBattlePhase");
      globalScene.phaseManager.shiftPhase();
      return;
    }

    if (mysteryTimeManager.blocksOtherEvents(waveIndex)) {
      if (monsterHouseManager.isActive()) monsterHouseManager.reset();
      super.start();
      return;
    }

    // ME was already chosen by BattleScene.newBattle. Do not even roll shop,
    // house or gate. The EncounterPhase gate guard also rejects this battle type.
    if (battle.isBattleMysteryEncounter()) {
      if (monsterHouseManager.isActive()) monsterHouseManager.reset();
      if (kecleonShopManager.hasShop() && kecleonShopManager.getGeneratedWave() === waveIndex) kecleonShopManager.clearShop();
      super.start();
      return;
    }

    if (isNewShopOrHouseBlocked(waveIndex) || battle.battleType !== BattleType.WILD) {
      if (monsterHouseManager.isActive()) monsterHouseManager.reset();
      super.start();
      return;
    }

    // The existing reservation is authoritative; never roll another event over it.
    if (kecleonShopManager.hasShop() && kecleonShopManager.getGeneratedWave() === waveIndex) {
      if (monsterHouseManager.isActive()) monsterHouseManager.reset();
      enterShop();
      return;
    }
    if (monsterHouseManager.isActive() && monsterHouseManager.getWaveIndex() === waveIndex) {
      super.start();
      return;
    }

    // Keep the original new-event order: ME (already rolled), shop, house,
    // then the gate in base EncounterPhase if none of the earlier events won.
    const shopOptions = kecleonShopManager.tryGenerateShop(waveIndex);
    if (shopOptions.length > 0) {
      console.log("[KECLEON_SHOP_OVERRIDE_ENCOUNTER]", { wave: waveIndex });
      enterShop();
      return;
    }

    if (monsterHouseManager.checkSpawn({ waveIndex })) {
      const totalEnemies = battle.randSeedInt(30, 7);
      monsterHouseManager.start(totalEnemies);
      console.log("[MONSTER_HOUSE_DETECTED]", { waveIndex, totalEnemies });
    }

    super.start();
  }

  doEncounter(): void {
    if (this.tryStartMysteryTimeCountdown(() => this.doEncounter())) {
      return;
    }

    this.playEncounterBgm();

    // Reset all player transient wave data/intel before starting a new wild encounter.
    // We exclusively reset wave data here as wild waves are considered one continuous "battle"
    // for lack of an arena transition.
    for (const pokemon of globalScene.getPlayerParty()) {
      if (pokemon) {
        pokemon.resetWaveData();
      }
    }

    globalScene.arenaNextEnemy.setBiome(globalScene.arena.biomeType);
    globalScene.arenaNextEnemy.setVisible(true);

    const enemyField = globalScene.getEnemyField();
    const moveTargets: any[] = [
      globalScene.arenaEnemy,
      globalScene.arenaNextEnemy,
      globalScene.currentBattle.trainer,
      enemyField,
      globalScene.lastEnemyTrainer,
    ];
    const lastEncounterVisuals = globalScene.lastMysteryEncounter?.introVisuals;
    if (lastEncounterVisuals) {
      moveTargets.push(lastEncounterVisuals);
    }
    const nextEncounterVisuals = globalScene.currentBattle.mysteryEncounter?.introVisuals;
    if (nextEncounterVisuals) {
      const enterFromRight = nextEncounterVisuals.enterFromRight;
      if (enterFromRight) {
        nextEncounterVisuals.x += 500;
        globalScene.tweens.add({
          targets: nextEncounterVisuals,
          x: "-=200",
          duration: 2000,
        });
      } else {
        moveTargets.push(nextEncounterVisuals);
      }
    }

    globalScene.tweens.add({
      targets: moveTargets.flat(),
      x: "+=300",
      duration: 2000,
      onComplete: () => {
        globalScene.arenaEnemy.setBiome(globalScene.arena.biomeType);
        globalScene.arenaEnemy.setX(globalScene.arenaNextEnemy.x);
        globalScene.arenaEnemy.setAlpha(1);
        globalScene.arenaNextEnemy.setX(globalScene.arenaNextEnemy.x - 300);
        globalScene.arenaNextEnemy.setVisible(false);
        if (globalScene.lastEnemyTrainer) {
          globalScene.lastEnemyTrainer.destroy();
        }
        if (lastEncounterVisuals) {
          globalScene.field.remove(lastEncounterVisuals, true);
          globalScene.lastMysteryEncounter!.introVisuals = undefined;
        }

        if (!this.tryOverrideForBattleSpec()) {
          this.doEncounterCommon();
        }
      },
    });
  }

  /**
   * Do nothing (since this is simply the next wave in the same biome).
   */
  trySetWeatherIfNewBiome(): void {}
}
