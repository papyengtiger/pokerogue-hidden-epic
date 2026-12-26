import { globalScene } from "#app/global-scene";
import { Phase } from "#app/phase";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { BattlerIndex } from "#enums/battler-index";
import { SwitchType } from "#enums/switch-type";

/** Finalize one spread attack; also used as the one-shot empty-field recovery. */
export class MonsterHouseSpreadEndPhase extends Phase {
  public readonly phaseName = "MonsterHouseSpreadEndPhase";

  constructor(private readonly recoveryPass = 0) {
    super();
  }

  start(): void {
    super.start();
    if (!monsterHouseManager.isActive()) {
      monsterHouseManager.endSpreadAttack();
      this.end();
      return;
    }

    // Keep the spread lock until all actual and virtual KOs have settled.
    monsterHouseManager.restoreLockedBossIfFainted();
    const pending = monsterHouseManager.getUnprocessedFaintedMembers();
    if (pending.length > 0 && this.recoveryPass < 2) {
      if (!monsterHouseManager.isSpreadAttackResolving()) {
        monsterHouseManager.beginSpreadAttack();
      }
      console.warn("[MONSTER_HOUSE_UNREGISTERED_FAINT_RECOVERY]", {
        ids: pending.map(p => p.id),
        remaining: monsterHouseManager.getRemainingEnemies(),
      });
      for (const pokemon of pending) {
        if (pokemon.isOnField()) {
          // Actual field KOs still need normal faint effects/revive checks.
          globalScene.phaseManager.queueFaintPhase(pokemon.getBattlerIndex(), false, undefined, pokemon.id);
        } else {
          globalScene.phaseManager.queueMonsterHouseVirtualFaint(pokemon.id);
        }
      }
      // Same deferred ordering, explicitly after the recovered KOs.
      globalScene.phaseManager.queueMonsterHouseSpreadEnd(this.recoveryPass + 1);
      this.end();
      return;
    }

    monsterHouseManager.endSpreadAttack();
    if (monsterHouseManager.canReleaseBoss()) {
      monsterHouseManager.releaseBoss();
    }

    // Do not let a retired member's field flag block final settlement.
    if (monsterHouseManager.isCleared()) {
      if (
        !globalScene.phaseManager.hasPhaseOfType("BattleEndPhase")
        && !globalScene.phaseManager.hasPhaseOfType("VictoryPhase", phase => !phase.isExpOnly)
      ) {
        globalScene.phaseManager.unshiftNew("VictoryPhase", BattlerIndex.ENEMY, false, true);
      }
      this.end();
      return;
    }

    const party = globalScene.getEnemyParty();
    // Recover a live original member if a previous slot swap accidentally removed it.
    for (const pokemon of monsterHouseManager.getAliveMembers()) {
      if (!party.some(p => p?.id === pokemon.id)) {
        console.warn("[MONSTER_HOUSE_RESTORE_MISSING_MEMBER]", { id: pokemon.id });
        party.push(pokemon);
      }
    }

    const active = party.some(
      pokemon => pokemon?.isOnField() && !pokemon.isFainted() && !monsterHouseManager.isEnemyProcessed(pokemon.id),
    );
    if (active) {
      this.end();
      return;
    }

    const nextIndex = party.findIndex(
      pokemon =>
        pokemon
        && !pokemon.isOnField()
        && !pokemon.isFainted()
        && !monsterHouseManager.isEnemyProcessed(pokemon.id)
        && !monsterHouseManager.isLockedBoss(pokemon),
    );

    console.log("[MONSTER_HOUSE_SPREAD_FINALIZE_CHECK]", {
      remaining: monsterHouseManager.getRemainingEnemies(),
      bossReleased: monsterHouseManager.isBossReleased(),
      bossIndex: monsterHouseManager.getBossIndex(),
      hasReserve: nextIndex >= 0,
      alive: monsterHouseManager
        .getAliveMembers()
        .map(p => ({ id: p.id, hp: p.hp, boss: monsterHouseManager.isBossPokemon(p) })),
      pending: monsterHouseManager.getUnprocessedFaintedMembers().map(p => p.id),
    });

    if (nextIndex >= 0) {
      if (
        !globalScene.phaseManager.hasPhaseOfType("SwitchSummonPhase", phase => !(phase as { player?: boolean }).player)
      ) {
        globalScene.phaseManager.unshiftNew("SwitchSummonPhase", SwitchType.SWITCH, 0, nextIndex, false, false);
      }
    } else {
      console.error("[MONSTER_HOUSE_FIELD_RECOVERY_FAILED]", {
        remaining: monsterHouseManager.getRemainingEnemies(),
        members: monsterHouseManager.getMembers().map(p => ({ id: p.id, hp: p.hp, fainted: p.isFainted() })),
      });
    }

    this.end();
  }
}
