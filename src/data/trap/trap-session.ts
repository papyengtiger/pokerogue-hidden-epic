import { globalScene } from "#app/global-scene";
import { BiomeId } from "#enums/biome-id";
import { loadMoveAnimations } from "#sprites/pokemon-asset-loader";
import { exportTrapChanges, getTrapChange, resetTrapChangeState, restoreTrapChanges } from "./trap-change-state";
import { trapManager } from "./trap-manager";
import type { TrapSessionSaveData } from "./trap-save-types";
import { exportTrapSeals, resetTrapSealState, restoreTrapSeals } from "./trap-seal-state";
import { getTrapWarpDestination, resetTrapWarpState, setTrapWarpDestination } from "./trap-warp-state";
export function resetTrapRunState(): void {
  trapManager.resetRun();
  resetTrapSealState();
  resetTrapChangeState();
  resetTrapWarpState();
}
export function exportTrapSession(): TrapSessionSaveData | undefined {
  const battle = globalScene.currentBattle;
  if (!battle || !trapManager.isBattleResolved()) {
    return undefined;
  }
  return {
    version: 1,
    seed: globalScene.seed,
    wave: battle.waveIndex,
    resolved: true,
    resolvedTrap: trapManager.exportResolvedTrap(),
    activeEffect: trapManager.exportActiveEffect(),
    seals: exportTrapSeals(),
    changes: exportTrapChanges(),
    warpDestination: getTrapWarpDestination(battle),
  };
}
/** Restore only state explicitly saved for the same run and wave. No new damage/reward roll. */
export async function restoreTrapSession(data?: TrapSessionSaveData): Promise<void> {
  resetTrapRunState();
  const battle = globalScene.currentBattle;
  if (
    !battle
    || data?.version !== 1
    || data.seed !== globalScene.seed
    || data.wave !== battle.waveIndex
    || data.resolved !== true
  ) {
    return;
  }
  restoreTrapSeals(data.seals);
  const restored = restoreTrapChanges(data.changes);
  trapManager.restoreResolvedBattle(true, data.activeEffect, data.resolvedTrap);
  if (
    data.warpDestination !== undefined
    && typeof BiomeId[data.warpDestination] === "string"
    && data.warpDestination > BiomeId.TOWN
    && data.warpDestination < BiomeId.ISLAND
    && data.warpDestination !== globalScene.arena.biomeType
  ) {
    setTrapWarpDestination(battle, data.warpDestination);
  }
  const moveIds = [...new Set(restored.flatMap(p => getTrapChange(p)?.moves?.map(m => m.moveId) ?? []))];
  if (moveIds.length > 0) {
    await loadMoveAnimations(moveIds);
  }
  // HP and stat stages come from PokemonData. Do not recalculate HP or re-run trap/ability effects here.
}
