import type { Battle } from "#app/battle";
import { globalScene } from "#app/global-scene";
import { EggHatchSpeedUpModifier } from "#app/modifier/modifier";
import Overrides from "#app/overrides";
import type { Egg } from "#data/egg";
import { EggTier } from "#enums/egg-type";
import { GameModes } from "#enums/game-modes";

interface EggTurnState {
  startedTurn: number;
  completedTurn?: number;
}

/** One entry per live battle, not per battler or wave number. */
const eggTurnStates = new WeakMap<Battle, EggTurnState>();

function isEligibleBattle(battle: Battle | null | undefined): battle is Battle {
  return !!battle && !battle.isPracticeBattle && globalScene.gameMode?.modeId !== GameModes.PRACTICE;
}

/** Called only after the player's commands have been finalized for a real turn. */
export function markEggHatchTurnStarted(): void {
  const battle = globalScene.currentBattle;
  if (!isEligibleBattle(battle)) {
    return;
  }
  const previous = eggTurnStates.get(battle);
  if (previous?.startedTurn === battle.turn) {
    return;
  }
  eggTurnStates.set(battle, { startedTurn: battle.turn, completedTurn: previous?.completedTurn });
}

function getOriginalHatchCount(egg: Egg): number {
  // Manaphy eggs are Epic for hatch-count purposes.
  switch (egg.isManaphyEgg() ? EggTier.EPIC : egg.tier) {
    case EggTier.COMMON:
      return 10;
    case EggTier.RARE:
      return 25;
    case EggTier.EPIC:
      return 50;
    case EggTier.LEGENDARY:
      return 100;
    default:
      return 20;
  }
}

/** Retain the existing Oval Charm initialization formula and saved remaining count. */
export function advanceEggHatchCounters(eggs: readonly Egg[], charmStacks: number): void {
  const stacks = Math.min(Math.max(charmStacks, 0), 3);
  const reductionFactor = 1 - 0.3 * stacks;

  for (const egg of eggs) {
    egg.originalHatchWaves ??= getOriginalHatchCount(egg);
    if (egg.hatchWaves === undefined || egg.hatchWaves === egg.originalHatchWaves) {
      egg.hatchWaves = Math.max(Math.floor(egg.originalHatchWaves * reductionFactor), 1);
    }

    // Keep the serialized name hatchWaves for save compatibility. Its unit is now turns.
    egg.hatchWaves = Math.max(egg.hatchWaves - 1, 0);
  }
}

/**
 * Credit a completed turn exactly once. Call before incrementTurn() or at
 * battle/game termination when the usual TurnEndPhase was skipped.
 * A battle with no committed turn does not advance eggs.
 */
export function completeEggHatchTurn(): boolean {
  const battle = globalScene.currentBattle;
  if (!isEligibleBattle(battle)) {
    return false;
  }
  const state = eggTurnStates.get(battle);
  if (!state || state.startedTurn !== battle.turn || state.completedTurn === battle.turn) {
    return false;
  }

  state.completedTurn = battle.turn;
  const eggs = globalScene.gameData.eggs;
  if (eggs.length === 0) {
    return true;
  }

  const charm = globalScene.findModifiers(m => m instanceof EggHatchSpeedUpModifier)[0] as
    | EggHatchSpeedUpModifier
    | undefined;
  advanceEggHatchCounters(eggs, charm?.stackCount ?? 0);
  return true;
}

function isReadyEgg(egg: Egg): boolean {
  return egg.hatchWaves <= 0 || !!Overrides.EGG_IMMEDIATE_HATCH_OVERRIDE;
}

/** Determine readiness without advancing a counter. Legacy calls cannot double-credit eggs. */
export function getReadyEggs(): Egg[] {
  return globalScene.gameData.eggs.filter(isReadyEgg);
}

export function hasReadyEggsForBattle(): boolean {
  return isEligibleBattle(globalScene.currentBattle) && globalScene.gameData.eggs.some(isReadyEgg);
}

/** Run only when there is something to hatch. Existing PhaseTree FIFO ordering is preserved. */
export function queueReadyEggHatch(resumeBattleBgm: boolean): void {
  if (hasReadyEggsForBattle() && !globalScene.phaseManager.hasPhaseOfType("EggLapsePhase")) {
    globalScene.phaseManager.unshiftNew("EggLapsePhase", resumeBattleBgm);
  }
}
