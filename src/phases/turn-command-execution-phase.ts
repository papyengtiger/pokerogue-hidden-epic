import { globalScene } from "#app/global-scene";
import { commitPriorityBerryPlan } from "#data/berry";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import type { BattlerIndex } from "#enums/battler-index";
import { Command } from "#enums/command";
import { MoveId } from "#enums/move-id";
import { SwitchType } from "#enums/switch-type";
import { PokemonMove } from "#moves/pokemon-move";
import { FieldPhase } from "#phases/field-phase";
import { getOrderedPriorityBerryPlan, isOrderedCommandOwner, refreshTrickRoomOrder } from "#phases/turn-start-phase";

export class TurnCommandExecutionPhase extends FieldPhase {
  public readonly phaseName = "TurnCommandExecutionPhase";

  constructor(
    private readonly moveOrder: BattlerIndex[],
    private index = 0,
  ) {
    super();
  }

  start() {
    super.start();
    const phaseManager = globalScene.phaseManager;
    refreshTrickRoomOrder(this.moveOrder, this.index);

    while (this.index < this.moveOrder.length) {
      const o = this.moveOrder[this.index++];

      const pokemon = globalScene.getField(true).find(p => p?.isActive() && p.getBattlerIndex() === o);
      // ✅ 여기!
      const turnCommand = globalScene.currentBattle.turnCommands[o];

      if (!pokemon || !turnCommand || turnCommand.skip) {
        continue;
      }

      // The slot may now contain a reserve Pokemon after a KO, a voluntary
      // switch, or a forced switch. It must not inherit the old command.
      if (!isOrderedCommandOwner(this.moveOrder, o, pokemon)) {
        turnCommand.skip = true;
        console.debug("[TURN_COMMAND_OWNER_CHANGED]", { battlerIndex: o, pokemonId: pokemon.id });
        continue;
      }

      if ((pokemon.turnData as any).skipTurnForImmediateBerry) {
        (pokemon.turnData as any).skipTurnForImmediateBerry = false;
        turnCommand.skip = true;
        continue;
      }

      const queueNextUnshift = () => phaseManager.unshiftNew("TurnCommandExecutionPhase", this.moveOrder, this.index);

      switch (turnCommand.command) {
        case Command.FIGHT: {
          const queuedMove = turnCommand.move;
          if (!queuedMove) {
            continue;
          }

          // A selected learned move can lose its last PP before its action.
          // Preserve the real move object so MovePhase can reject it rather
          // than silently creating a fresh copy with restored PP.
          const pokemonMove = queuedMove.move === MoveId.STRUGGLE
            ? new PokemonMove(MoveId.STRUGGLE)
            : pokemon.getMoveset().find(m => m.moveId === queuedMove.move)
              ?? new PokemonMove(queuedMove.move);

          // Commit exactly the plan used to choose this command.
          commitPriorityBerryPlan(pokemon, pokemonMove.getMove(), getOrderedPriorityBerryPlan(this.moveOrder, o));

          // ✅ MovePhase/헤더를 먼저
          phaseManager.unshiftNew(
            "MovePhase",
            pokemon,
            turnCommand.targets ?? queuedMove.targets,
            pokemonMove,
            queuedMove.useMode,
          );

          if (pokemonMove.getMove().hasAttr("MoveHeaderAttr")) {
            phaseManager.unshiftNew("MoveHeaderPhase", pokemon, pokemonMove);
          }

          // Preserve root priority (MoveEnd and deferred effects settle first),
          // but never let an already queued turn-end phase overtake this action.
          phaseManager.pushBeforeTurnEnd("TurnCommandExecutionPhase", this.moveOrder, this.index);

          return this.end();
        }

        case Command.BALL: {
          const pokeballType = turnCommand.cursor!;
          const targetIndex = turnCommand.targets![0] % 2;

          const monsterHousePokemonId = turnCommand.args?.[0] as number | undefined;

          /*
           * 소굴 일반 개체:
           * CommandPhase에서 이미 대상 선택 완료
           */
          if (monsterHouseManager.isActive() && monsterHousePokemonId != null) {
            phaseManager.unshiftNew("MonsterHouseCaptureTargetPhase", monsterHousePokemonId, pokeballType);

            return this.end();
          }

          /*
           * 일반 야생 포켓몬 또는
           * 실제 등장한 소굴 우두머리
           */
          phaseManager.unshiftNew("AttemptCapturePhase", targetIndex, pokeballType);

          queueNextUnshift();
          return this.end();
        }

        case Command.POKEMON: {
          (pokemon.turnData as any).isSwitching = true;

          const sideKey = pokemon.isPlayer() ? "player" : "enemy";
          (globalScene.currentBattle as any).pendingSwitchOut ??= {};
          (globalScene.currentBattle as any).pendingSwitchOut[sideKey] = pokemon.getBattlerIndex();

          phaseManager.unshiftNew(
            "SwitchSummonPhase",
            turnCommand.args?.[0] ? SwitchType.BATON_PASS : SwitchType.SWITCH,
            pokemon.getFieldIndex(),
            turnCommand.cursor!,
            true,
            pokemon.isPlayer(),
          );

          // Recall, summon and entry effects must settle before the next command.
          phaseManager.pushBeforeTurnEnd("TurnCommandExecutionPhase", this.moveOrder, this.index);

          return this.end();
        }

        case Command.RUN:
          // Escape owns the continuation: a successful escape ends this battle,
          // whereas a failed escape must resume the remaining reserved actions.
          phaseManager.unshiftNew("AttemptRunPhase", this.moveOrder, this.index, o);
          return this.end();
      }
    }

    // ✅ 모든 실제 필드 행동 종료
    //
    // 몬스터소굴에서는 턴 종료 처리 전에
    // 대기 중인 소굴 개체들의 가상 행동을 먼저 실행한다.
    //
    // MonsterHouseVirtualActionPhase 내부에서 다음 가상 행동을
    // unshiftNew으로 이어 붙이므로, 아래 턴 종료 페이즈들보다
    // 모든 소굴 추가 행동이 먼저 처리된다.
    if (monsterHouseManager.isActive() && !phaseManager.hasPhaseOfType("MonsterHouseVirtualActionPhase")) {
      phaseManager.pushBeforeTurnEnd("MonsterHouseVirtualActionPhase");
    }

    // ✅ 모든 행동 끝 → 턴 종료 페이즈 1회만
    if (!phaseManager.hasPhaseOfType("CheckInterludePhase")) {
      phaseManager.pushBeforeTurnEnd("CheckInterludePhase");
    }
    // A legacy caller may have already queued the residual sequence for this turn.
    // Do not append a second sequence (and increment the turn twice).
    if (phaseManager.hasPhaseOfType("TurnEndPhase")) {
      return this.end();
    }
    phaseManager.pushNew("WeatherEffectPhase");
    phaseManager.pushNew("BerryPhase");
    phaseManager.pushNew("CheckStatusEffectPhase", this.moveOrder);
    phaseManager.pushNew("PositionalTagPhase");
    phaseManager.pushNew("TurnEndPhase");

    this.end();
  }
}
