import { canUseTrainerGimmick, isLimitedTrainerPokemon, isTrainerZMove, tryUseTrainerGimmick } from "#app/ai/trainer-gimmick-limit";
import { getActiveLawAbilityHolder } from "#abilities/ability";
import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import type { Battle, TurnCommand } from "#app/battle";
import { globalScene } from "#app/global-scene";
import { TrickRoomTag } from "#data/arena-tag";
import { finishPriorityBerryAction, getPriorityBerryPlan, type PriorityBerryPlan } from "#data/berry";
import { allMoves } from "#data/data-lists";
import { markEggHatchTurnStarted } from "#data/egg-turn-progress";
import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { Command } from "#enums/command";
import { isIgnoreStatus, isVirtual, MoveUseMode } from "#enums/move-use-mode";
import { Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { SwitchType } from "#enums/switch-type";
import type { Pokemon } from "#field/pokemon";
import { AlwaysMoveLastModifier, BypassSpeedChanceModifier } from "#modifiers/modifier";
import { PokemonMove } from "#moves/pokemon-move";
import { FieldPhase } from "#phases/field-phase";
import { BooleanHolder, NumberHolder, randSeedShuffle } from "#utils/common";

/** Predict the same wake-up as MovePhase.checkSleep without changing the real status.
 * This is a command-order tier, not a change to the move's intrinsic priority.
 */
export function willEarlyBirdWakeThisAction(pokemon: Pokemon, command: TurnCommand | null | undefined): boolean {
  if (
    !command
    || command.skip
    || command.command !== Command.FIGHT
    || !command.move
    || !pokemon.isActive(true)
    || pokemon.switchOutStatus
    || (pokemon.turnData as any)?.skipTurnForImmediateBerry
    || pokemon.status?.effect !== StatusEffect.SLEEP
    || !pokemon.hasAbility(AbilityId.EARLY_BIRD)
  ) {
    return false;
  }

  const useMode = command.move.useMode ?? MoveUseMode.NORMAL;
  if (useMode === MoveUseMode.INDIRECT || isIgnoreStatus(useMode)) {
    return false;
  }

  // Status.incrementTurn subtracts one when sleepTurnsRemaining is truthy.
  // The existing Early Bird attribute subtracts its extra turn(s) from a copy.
  const remaining = pokemon.status.sleepTurnsRemaining ?? 0;
  const duration = new NumberHolder(remaining ? remaining - 1 : remaining);
  applyAbAttrs("ReduceStatusEffectDurationAbAttr", {
    pokemon,
    statusEffect: StatusEffect.SLEEP,
    duration,
    simulated: true,
  });
  return duration.value <= 0;
}

// Keep the original turn's random priority results for mid-turn room/ability changes.
const orderedBerryPlans = new WeakMap<BattlerIndex[], Map<BattlerIndex, PriorityBerryPlan | null>>();

export function getOrderedPriorityBerryPlan(moveOrder: BattlerIndex[], index: BattlerIndex): PriorityBerryPlan | null {
  return orderedBerryPlans.get(moveOrder)?.get(index) ?? null;
}

// A battler slot is a target position, not the owner of a reserved action.
// Keep the object and its turn data: switching out/in resets turnData even
// when the very same Pokemon returns to the field during this turn.
type CommandOwner = { pokemon: Pokemon; turnData: Pokemon["turnData"] };
type CommandOwnerSnapshot = { battle: Battle; turn: number; owners: Map<BattlerIndex, CommandOwner> };
const orderedCommandOwners = new WeakMap<BattlerIndex[], CommandOwnerSnapshot>();
const currentCommandOwners = new WeakMap<Battle, CommandOwnerSnapshot>();

function matchesCommandOwner(
  snapshot: CommandOwnerSnapshot | undefined,
  index: BattlerIndex,
  pokemon: Pokemon,
): boolean {
  if (!snapshot || snapshot.battle !== globalScene.currentBattle || snapshot.turn !== globalScene.currentBattle.turn) {
    return false;
  }
  const owner = snapshot.owners.get(index);
  return owner?.pokemon === pokemon && owner.turnData === pokemon.turnData && !pokemon.switchOutStatus;
}

export function isOrderedCommandOwner(moveOrder: BattlerIndex[], index: BattlerIndex, pokemon: Pokemon): boolean {
  return matchesCommandOwner(orderedCommandOwners.get(moveOrder), index, pokemon);
}

/** Also used by Pursuit, which executes outside the normal command driver. */
export function isCurrentTurnCommandOwner(index: BattlerIndex, pokemon: Pokemon): boolean {
  return matchesCommandOwner(currentCommandOwners.get(globalScene.currentBattle), index, pokemon);
}

const roomOrderRefreshers = new WeakMap<BattlerIndex[], (index: number) => void>();

export function refreshTrickRoomOrder(moveOrder: BattlerIndex[], index: number): void {
  roomOrderRefreshers.get(moveOrder)?.(index);
}

export class TurnStartPhase extends FieldPhase {
  public readonly phaseName = "TurnStartPhase";

  /**
   * Speed order of all on-field active Pokemon (with Trick Room handling).
   */
  getSpeedOrder(): BattlerIndex[] {
    const playerField = globalScene.getPlayerField().filter(p => p.isActive());
    const enemyField = globalScene.getEnemyField().filter(p => p.isActive());

    // Shuffle first so speed ties are deterministic random per turn
    let orderedTargets = (playerField as Pokemon[]).concat(enemyField);
    globalScene.executeWithSeedOffset(
      () => {
        orderedTargets = randSeedShuffle(orderedTargets);
      },
      globalScene.currentBattle.turn,
      globalScene.waveSeed,
    );

    // Trick Room check
    const speedReversed = !!globalScene.arena.getTag(TrickRoomTag);

    orderedTargets.sort((a: Pokemon, b: Pokemon) => {
      const aSpeed = a.getEffectiveStat(Stat.SPD);
      const bSpeed = b.getEffectiveStat(Stat.SPD);
      return speedReversed ? aSpeed - bSpeed : bSpeed - aSpeed;
    });

    return orderedTargets.map(t => t.getFieldIndex() + (t.isEnemy() ? BattlerIndex.ENEMY : BattlerIndex.PLAYER));
  }

  /**
   * Command order = speed order + command priority + bypassSpeed + alwaysLast + your type-priority berries.
   */
  getCommandOrder(): BattlerIndex[] {
    const baseSpeedOrder = this.getSpeedOrder();
    const moveOrder = baseSpeedOrder.slice();

    // ✅ 이번 턴 실제로 행동하는(= active) 포켓몬만
    const activeField = globalScene.getField(true).filter(p => p?.isActive());

    // battlerIndex -> pokemon cache
    const battlerToPokemon = new Map<number, Pokemon>();
    for (const p of activeField) {
      battlerToPokemon.set(p.getBattlerIndex(), p);
    }

    const battle = globalScene.currentBattle;
    const ownerSnapshot: CommandOwnerSnapshot = {
      battle,
      turn: battle.turn,
      owners: new Map(activeField.map(p => [p.getBattlerIndex(), { pokemon: p, turnData: p.turnData }])),
    };
    orderedCommandOwners.set(moveOrder, ownerSnapshot);
    currentCommandOwners.set(battle, ownerSnapshot);

    // Snapshot only the qualifying commands; never decrement sleep here.
    const getEarlyBirdWakeOrder = (): Set<BattlerIndex> => {
      const result = new Set<BattlerIndex>();
      for (const [index, pokemon] of battlerToPokemon) {
        const bi = index as BattlerIndex;
        if (willEarlyBirdWakeThisAction(pokemon, globalScene.currentBattle.turnCommands[bi])) {
          result.add(bi);
        }
      }
      return result;
    };
    let earlyBirdWakeOrder = getEarlyBirdWakeOrder();

    // stable tie-break index based on base speed order
    const baseIndex: Record<number, number> = {};
    baseSpeedOrder.forEach((b, i) => (baseIndex[b] = i));

    const initialTieIndex = { ...baseIndex };

    // per-battler flags
    const battlerBypassSpeed: Record<number, BooleanHolder> = {};
    const battlerAlwaysLast: Record<number, BooleanHolder> = {};

    // Snapshot one eligible berry and one actual priority per pending command.
    const berryPlans = new Map<BattlerIndex, PriorityBerryPlan | null>();
    const priorities = new Map<BattlerIndex, number>();
    orderedBerryPlans.set(moveOrder, berryPlans);
    const refreshPriority = (bi: BattlerIndex): void => {
      const pokemon = battlerToPokemon.get(bi);
      const command = globalScene.currentBattle.turnCommands[bi];
      const move =
        command?.command === Command.FIGHT && !command.skip && command.move ? allMoves[command.move.move] : undefined;
      const plan =
        pokemon
        && move
        && !(pokemon.turnData as any).skipTurnForImmediateBerry
        && !isVirtual(command?.move?.useMode ?? MoveUseMode.NORMAL)
          ? getPriorityBerryPlan(pokemon, move)
          : null;
      berryPlans.set(bi, plan);
      priorities.set(bi, pokemon && move ? move.getPriority(pokemon, true, plan) : 0);
    };
    moveOrder.forEach(refreshPriority);

    // ✅ flags 계산 (active만)
    activeField.forEach(p => {
      const bypassSpeed = new BooleanHolder(false);
      const alwaysLast = new BooleanHolder(false);
      const canCheckHeldItems = new BooleanHolder(true);

      const bi = p.getBattlerIndex();
      const cmd = globalScene.currentBattle.turnCommands[bi];

      // --- bypassSpeed(퀵클로/특성 등) 기본 로직
      applyAbAttrs("BypassSpeedChanceAbAttr", { pokemon: p, bypass: bypassSpeed });
      applyAbAttrs("PreventBypassSpeedChanceAbAttr", { pokemon: p, bypass: bypassSpeed, canCheckHeldItems });

      if (canCheckHeldItems.value) {
        globalScene.applyModifiers(BypassSpeedChanceModifier, p.isPlayer(), p, bypassSpeed);
      }

      // ✅ 원작: 느림보꼬리/만복향로(alwaysLast)는 "기술 사용(FIGHT)"일 때만 적용
      if (cmd?.command === Command.FIGHT) {
        globalScene.applyModifiers(AlwaysMoveLastModifier, p.isPlayer(), p, alwaysLast);
      } else {
        alwaysLast.value = false;
      }

      battlerBypassSpeed[bi] = bypassSpeed;
      battlerAlwaysLast[bi] = alwaysLast;
    });

    // defaults for safety
    for (const b of moveOrder) {
      battlerBypassSpeed[b] ??= new BooleanHolder(false);
      battlerAlwaysLast[b] ??= new BooleanHolder(false);
    }

    // ✅ 정렬
    const compareCommands = (a: BattlerIndex, b: BattlerIndex): number => {
      // Absolute Zone: opposing commands cannot precede its holder.
      // This is enforced before normal priority/Quick Claw/Trick Room ordering.
      const zoneHolder = getActiveLawAbilityHolder("AbsoluteZoneAbAttr");
      if (zoneHolder) {
        const ha = battlerToPokemon.get(a);
        const hb = battlerToPokemon.get(b);
        if (ha?.id === zoneHolder.id && hb && hb.isPlayer() !== zoneHolder.isPlayer()) {
          return -1;
        }
        if (hb?.id === zoneHolder.id && ha && ha.isPlayer() !== zoneHolder.isPlayer()) {
          return 1;
        }
      }
      const aCommand = globalScene.currentBattle.turnCommands[a];
      const bCommand = globalScene.currentBattle.turnCommands[b];

      // command missing/null => fallback base order
      if (!aCommand && !bCommand) {
        return (baseIndex[a] ?? 0) - (baseIndex[b] ?? 0);
      }
      if (!aCommand) {
        return 1;
      }
      if (!bCommand) {
        return -1;
      }

      const aFight = aCommand.command === Command.FIGHT;
      const bFight = bCommand.command === Command.FIGHT;

      // 1) 커맨드 종류 우선 (네 기존 정책 유지)
      //    - FIGHT는 다른 커맨드(스위치/볼/런 등)보다 뒤로
      if (aCommand.command !== bCommand.command) {
        if (aFight) {
          return 1;
        }
        if (bFight) {
          return -1;
        }
        // 둘 다 FIGHT가 아니고 서로 다른 커맨드면 base로
        return (baseIndex[a] ?? 0) - (baseIndex[b] ?? 0);
      }

      // 2) 둘 다 FIGHT일 때: 기술 priority 비교
      let aPriority = 0;
      let bPriority = 0;

      if (aFight && bFight) {
        const aUser = battlerToPokemon.get(a);
        const bUser = battlerToPokemon.get(b);
        if (!aUser || !bUser) {
          return (baseIndex[a] ?? 0) - (baseIndex[b] ?? 0);
        }

        // Early Bird's wake-up action outranks every ordinary move priority,
        // including Quick Claw, Stall/AlwaysLast, and Trick Room. If both wake
        // this action, retain the existing priority and speed tie-breaks.
        const aWakeFirst = earlyBirdWakeOrder.has(a);
        const bWakeFirst = earlyBirdWakeOrder.has(b);
        if (aWakeFirst !== bWakeFirst) {
          return aWakeFirst ? -1 : 1;
        }

        aPriority = priorities.get(a) ?? 0;
        bPriority = priorities.get(b) ?? 0;

        if (aPriority !== bPriority) {
          return aPriority < bPriority ? 1 : -1;
        }

        // 3) (원작) alwaysLast: 둘 다 FIGHT + priority 동일일 때만 적용
        if (battlerAlwaysLast[a].value !== battlerAlwaysLast[b].value) {
          return battlerAlwaysLast[a].value ? 1 : -1;
        }

        // 4) bypassSpeed: "같은 priority 브라켓"에서만 속도 무시로 앞당김
        //    (priority가 정확히 같으니 브라켓도 같다고 봐도 되지만,
        //     혹시 네 시스템에서 priority가 0.5 같은 값이 있을 수 있으면 브라켓 체크 유지 가능)
        const aBypass = battlerBypassSpeed[a].value || !!berryPlans.get(a)?.bypassSpeed;
        const bBypass = battlerBypassSpeed[b].value || !!berryPlans.get(b)?.bypassSpeed;
        if (aBypass !== bBypass) {
          return aBypass ? -1 : 1;
        }

        // 5) 마지막 tie-break: base speed order
        return (baseIndex[a] ?? 0) - (baseIndex[b] ?? 0);
      }

      // 둘 다 FIGHT가 아닌 같은 커맨드면 (스위치끼리 등)
      // 기본 speed order로만 정렬 (원래 네 정책 유지)
      return (baseIndex[a] ?? 0) - (baseIndex[b] ?? 0);
    };
    moveOrder.sort(compareCommands);

    roomOrderRefreshers.set(moveOrder, (index: number) => {
      const nowActive = !!globalScene.arena.getTag(TrickRoomTag);

      // A previous command may have switched in a suppressing ability, put
      // someone to sleep, or cured their sleep. Recheck pending commands,
      // without rolling Quick Claw or changing any status a second time.
      battlerToPokemon.clear();
      for (const p of globalScene.getField(true).filter(p => p?.isActive())) {
        const battlerIndex = p.getBattlerIndex();
        if (isOrderedCommandOwner(moveOrder, battlerIndex, p)) {
          battlerToPokemon.set(battlerIndex, p);
        }
      }
      const nextWakeOrder = getEarlyBirdWakeOrder();
      const pending = moveOrder.slice(index);
      const wakeChanged = pending.some(b => nextWakeOrder.has(b) !== earlyBirdWakeOrder.has(b));
      earlyBirdWakeOrder = nextWakeOrder;
      // Previous action and all its effects have completed. Never consume or
      // reroll a priority item while refreshing the pending commands.
      if (index > 0) {
        const previous = battlerToPokemon.get(moveOrder[index - 1]);
        if (previous) {
          finishPriorityBerryAction(previous);
        }
      }
      pending.forEach(refreshPriority);

      // Also reflect mid-turn speed changes (paralysis / boosts / weather).
      // The initial randomized tie-break order remains stable.
      const updatedSpeedOrder = pending.slice().sort((a, b) => {
        const pa = battlerToPokemon.get(a);
        const pb = battlerToPokemon.get(b);
        if (!pa || !pb) {
          return pa ? -1 : pb ? 1 : 0;
        }
        const diff = pa.getEffectiveStat(Stat.SPD) - pb.getEffectiveStat(Stat.SPD);
        return (nowActive ? diff : -diff) || (initialTieIndex[a] ?? 0) - (initialTieIndex[b] ?? 0);
      });
      const speedRank = new Map(updatedSpeedOrder.map((b, i) => [b, i]));
      // Stable sort first by speed, then by the other tiers. The comparator's
      // final tie-break uses the refreshed rank, not the original speed.
      pending.forEach(b => {
        baseIndex[b] = speedRank.get(b) ?? 0;
      });
      const remaining = pending.sort(compareCommands);
      moveOrder.splice(index, remaining.length, ...remaining);
      console.log("[COMMAND_ORDER_REFRESH]", { roomActive: nowActive, wakeChanged, remaining });
    });

    console.table(
      moveOrder.map(i => {
        const p = globalScene.getField(true).find(pp => pp?.isActive() && pp.getBattlerIndex() === i);
        const cmd = globalScene.currentBattle.turnCommands[i];
        return {
          i,
          name: p?.getName?.(),
          command: cmd?.command,
          skip: cmd?.skip,
          alwaysLast: battlerAlwaysLast[i]?.value,
          bypass: battlerBypassSpeed[i]?.value,
          earlyBirdWakeFirst: earlyBirdWakeOrder.has(i),
          base: baseIndex[i],
        };
      }),
    );
    console.log("[CMD_ORDER_FINAL_RAW]", moveOrder);

    console.log("[PRACTICE_TURN_ORDER_CHECK]", {
      moveOrder,

      turnCommands: Object.entries(globalScene.currentBattle.turnCommands ?? {}).map(([i, c]: [string, any]) => ({
        slot: i,
        command: c?.command,
        move: c?.move,
        targets: c?.targets,
        skip: c?.skip,
      })),

      activeField: globalScene.getField(true).map((p: any) => ({
        name: p?.getName?.(),
        fieldIndex: p?.getFieldIndex?.(),
        battlerIndex: p?.getBattlerIndex?.(),
        isActive: p?.isActive?.(),
      })),
    });

    return moveOrder;
  }

  start() {
    super.start();

    const field = globalScene.getField();
    const moveOrder = this.getCommandOrder();

    // ✅ preTurnCommands (tera etc.) - NULL SAFE
    for (const o of this.getSpeedOrder()) {
      const pokemon = field[o];
      const preTurnCommand = globalScene.currentBattle.preTurnCommands[o];

      if (!pokemon || !preTurnCommand || preTurnCommand.skip || preTurnCommand.command == null) {
        continue;
      }

      switch (preTurnCommand.command) {
        case Command.TERA: {
          const action = globalScene.currentBattle.turnCommands[o];
          // Never Tera a member that is about to use its eligible Z move.
          if (isLimitedTrainerPokemon(pokemon) && action?.command === Command.FIGHT
            && action.move && isTrainerZMove(action.move.move) && canUseTrainerGimmick(pokemon, "z")) break;
          // Consume at phase scheduling, not at AI evaluation: both doubles
          // cannot reserve Tera in the same turn.
          if (tryUseTrainerGimmick(pokemon, "tera")) {
            globalScene.phaseManager.pushNew("TeraPhase", pokemon);
          }
          break;
        }
      }
    }

    const phaseManager = globalScene.phaseManager;

    // ✅ 행동 실행은 드라이버 Phase가 “한 개씩” 처리
    markEggHatchTurnStarted();
    phaseManager.pushNew("TurnCommandExecutionPhase", moveOrder);

    this.end();
  }

  private handleTurnCommand(turnCommand: TurnCommand, pokemon: Pokemon) {
    // ✅ NULL SAFE (혹시라도)
    if (!turnCommand || turnCommand.command == null) {
      return;
    }

    switch (turnCommand.command) {
      case Command.FIGHT:
        this.handleFightCommand(turnCommand, pokemon);
        break;

      case Command.BALL:
        globalScene.phaseManager.unshiftNew("AttemptCapturePhase", turnCommand.targets![0] % 2, turnCommand.cursor!);
        break;

      case Command.POKEMON:
        globalScene.phaseManager.unshiftNew(
          "SwitchSummonPhase",
          turnCommand.args?.[0] ? SwitchType.BATON_PASS : SwitchType.SWITCH,
          pokemon.getFieldIndex(),
          turnCommand.cursor!,
          true,
          pokemon.isPlayer(),
        );
        break;

      case Command.RUN:
        globalScene.phaseManager.unshiftNew("AttemptRunPhase");
        break;
    }
  }

  private handleFightCommand(turnCommand: TurnCommand, pokemon: Pokemon) {
    const queuedMove = turnCommand.move;
    if (!queuedMove) {
      return;
    }

    const move =
      pokemon.getMoveset().find(m => m.moveId === queuedMove.move && m.ppUsed < m.getMovePp())
      ?? new PokemonMove(queuedMove.move);

    // ✅ MovePhase는 unshift (즉시 실행)
    globalScene.phaseManager.unshiftNew(
      "MovePhase",
      pokemon,
      turnCommand.targets ?? queuedMove.targets,
      move,
      queuedMove.useMode,
    );

    // ✅ 헤더는 MovePhase보다 먼저 떠야 하니 더 앞에 unshift
    if (move.getMove().hasAttr("MoveHeaderAttr")) {
      globalScene.phaseManager.unshiftNew("MoveHeaderPhase", pokemon, move);
    }
  }
}
