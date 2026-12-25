import type { TurnCommand } from "#app/battle";
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { speciesStarterCosts } from "#balance/starters";
import { discardOrphanedFrenzy, interruptFrenzy, selectFrenzyTargets, TrappedTag } from "#data/battler-tags";
import { allMoves } from "#data/data-lists";
import { getPokeballCatchMultiplier } from "#data/pokeball";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { openRogueScannerMenu } from "#data/monster-house/rogue-scanner";
import { isGuaranteedMysteryTimeEscape, isImportantMysteryMonsterBattle } from "#data/mystery-monster-escape";
import { isUncatchableStoryFinalBoss } from "#data/story-final-boss-capture";
import { isTrapItemBanned, isTrapPokemonSealed } from "#data/trap/trap-seal-state";
import { AbilityId } from "#enums/ability-id";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattleType } from "#enums/battle-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import { BiomeId } from "#enums/biome-id";
import { Command } from "#enums/command";
import { FieldPosition } from "#enums/field-position";
import { MoveId } from "#enums/move-id";
import { MoveCategory } from "#enums/move-category";
import { MoveTarget } from "#enums/move-target";
import { Stat } from "#enums/stat";
import { isIgnorePP, isVirtual, MoveUseMode } from "#enums/move-use-mode";
import { MysteryEncounterMode } from "#enums/mystery-encounter-mode";
import { PokeballType } from "#enums/pokeball";
import { UiMode } from "#enums/ui-mode";
import type { EnemyPokemon, PlayerPokemon, Pokemon } from "#field/pokemon";
import type { PokemonHeldItemModifier } from "#modifiers/modifier";
import type { MoveTargetSet } from "#moves/move";
import { getMoveTargets, isDualRinkConverted, isSpreadMove } from "#moves/move-utils";
import { FieldPhase } from "#phases/field-phase";
import { questManager } from "#system/quest-manager";
import {
  allowAutoMasterBall,
  clearAutoCapture,
  countAutoCaptureAttempts,
  getAutoCaptureBonus,
  getAutoCaptureRank,
  matchesAutoCapture,
  noteAutoCapture,
  pauseEndlessAuto,
  registerEndlessAutoAction,
} from "#system/endless-auto-play";
import { trainerCardManager } from "#system/trainer-card-manager";
import type { TurnMove } from "#types/turn-move";
import i18next from "i18next";

export class CommandPhase extends FieldPhase {
  public readonly phaseName = "CommandPhase";
  protected fieldIndex: number;

  /**
   * Whether the command phase is handling a switch command
   */
  private isSwitch = false;
  private ending = false;
  private autoSelecting = false;
  private static autoSwitchHistory = new WeakMap<object, Set<number>>();
  private static readonly autoHazardHistory = new WeakMap<object, Set<number>>();
  private static readonly autoKeepChoice = new WeakMap<object, number>();
  private static readonly autoWaitMoves: readonly MoveId[] = [MoveId.MAT_BLOCK, MoveId.WIDE_GUARD, MoveId.PROTECT,
    MoveId.DETECT, MoveId.ENDURE, MoveId.RECOVER, MoveId.ROOST, MoveId.SWORDS_DANCE, MoveId.CALM_MIND, MoveId.NASTY_PLOT];
  private static readonly autoTrapHistory = new WeakMap<object, Set<number>>();
  private static autoEscapeSwitchHistory = new WeakSet<object>();
  private static autoForceOutHistory = new WeakMap<object, Set<string>>();

  constructor(fieldIndex: number) {
    super();

    this.fieldIndex = fieldIndex;
  }

  private isQuestCatchTargetBattle(): boolean {
    const enemy = globalScene.getEnemyPokemon(false);

    if (!enemy) {
      return false;
    }

    return questManager.isActiveCatchQuestTarget(enemy.species.speciesId, globalScene.currentBattle.waveIndex);
  }

  /**
   * Resets the cursor to the position of {@linkcode Command.FIGHT} if any of the following are true
   * - The setting to remember the last action is not enabled
   * - This is the first turn of a mystery encounter, trainer battle, or the END biome
   * - The cursor is currently on the POKEMON command
   */
  private resetCursorIfNeeded(): void {
    const commandUiHandler = globalScene.ui.handlers[UiMode.COMMAND];
    const { arena, commandCursorMemory, currentBattle } = globalScene;
    const { battleType, turn } = currentBattle;
    const { biomeType } = arena;

    // If one of these conditions is true, we always reset the cursor to Command.FIGHT
    const cursorResetEvent =
      battleType === BattleType.MYSTERY_ENCOUNTER || battleType === BattleType.TRAINER || biomeType === BiomeId.END;

    if (!commandUiHandler) {
      return;
    }
    if (
      (turn === 1 && (!commandCursorMemory || cursorResetEvent))
      || commandUiHandler.getCursor() === Command.POKEMON
    ) {
      commandUiHandler.setCursor(Command.FIGHT);
    }
  }

  /**
   * Submethod of {@linkcode start} that validates field index logic for nonzero field indices.
   * Must only be called if the field index is nonzero.
   */
  private handleFieldIndexLogic(): void {
    // If we somehow are attempting to check the right pokemon but there's only one pokemon out
    // Switch back to the center pokemon. This can happen rarely in double battles with mid turn switching
    // TODO: Prevent this from happening in the first place
    if (globalScene.getPlayerField().filter(p => p.isActive()).length === 1) {
      this.fieldIndex = FieldPosition.CENTER;
      return;
    }

    const allyCommand = globalScene.currentBattle.turnCommands[this.fieldIndex - 1];
    if (allyCommand?.command === Command.BALL || allyCommand?.command === Command.RUN) {
      globalScene.currentBattle.turnCommands[this.fieldIndex] = {
        command: allyCommand?.command,
        skip: true,
      };
    }
  }

  /**
   * Submethod of {@linkcode start} that sets the turn command to skip if this pokemon
   * is commanding its ally via {@linkcode AbilityId.COMMANDER}.
   */
  private checkCommander(): void {
    // If the Pokemon has applied Commander's effects to its ally, skip this command
    if (
      globalScene.currentBattle?.double
      && this.getPokemon().getAlly()?.getTag(BattlerTagType.COMMANDED)?.getSourcePokemon() === this.getPokemon()
    ) {
      globalScene.currentBattle.turnCommands[this.fieldIndex] = {
        command: Command.FIGHT,
        move: { move: MoveId.NONE, targets: [], useMode: MoveUseMode.NORMAL },
        skip: true,
      };
    }
  }

  /**
   * Clear out all unusable moves in front of the currently acting pokemon's move queue.
   */
  // TODO: Refactor move queue handling to ensure that this method is not necessary.
  private clearUnusableMoves(): void {
    const playerPokemon = this.getPokemon();
    const moveQueue = playerPokemon.getMoveQueue();
    if (moveQueue.length === 0) {
      return;
    }

    let entriesToDelete = 0;
    const moveset = playerPokemon.getMoveset();
    for (const queuedMove of moveQueue) {
      const movesetQueuedMove = moveset.find(m => m.moveId === queuedMove.move);
      if (
        queuedMove.move !== MoveId.NONE
        && !isVirtual(queuedMove.useMode)
        && !movesetQueuedMove?.isUsable(playerPokemon, isIgnorePP(queuedMove.useMode), true)?.[0]
      ) {
        entriesToDelete++;
      } else {
        break;
      }
    }
    if (entriesToDelete) {
      const frenzy = playerPokemon.getTag(BattlerTagType.FRENZY);
      const removed = moveQueue.splice(0, entriesToDelete);
      // A disabled or otherwise unusable reserved attack really interrupts frenzy.
      if (frenzy?.sourceMove !== undefined && removed.some(q => q.move === frenzy.sourceMove)) {
        interruptFrenzy(playerPokemon, frenzy.sourceMove);
      }
    }
  }

  /**
   * Attempt to execute the first usable move in this Pokemon's move queue
   * @returns Whether a queued move was successfully set to be executed.
   */
  private tryExecuteQueuedMove(): boolean {
    this.clearUnusableMoves();
    const playerPokemon = globalScene.getPlayerField()[this.fieldIndex];
    discardOrphanedFrenzy(playerPokemon);
    const moveQueue = playerPokemon.getMoveQueue();

    if (moveQueue.length === 0) {
      return false;
    }

    const queuedMove = moveQueue[0];
    if (queuedMove.move === MoveId.NONE) {
      this.handleCommand(Command.FIGHT, -1);
      return true;
    }
    const moveIndex = playerPokemon.getMoveset().findIndex(m => m.moveId === queuedMove.move);
    if (!isVirtual(queuedMove.useMode) && moveIndex === -1) {
      globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
    } else {
      this.handleCommand(Command.FIGHT, moveIndex, queuedMove.useMode, queuedMove);
    }

    return true;
  }

  public override start(): void {
    super.start();

    const playerPokemon = this.getPokemon();
    const td: any = playerPokemon.turnData;

    // ✅ FLING 자동 확정
    if (td._autoConfirmFling) {
      td._autoConfirmFling = false;

      const pending = td._flingCmdPending;
      delete td._flingCmdPending;

      if (pending && td.flingItemSelectedThisTurn) {
        this.handleFightCommand(pending.command, pending.cursor, pending.useMode, pending.move);
      }

      this.end();
      return;
    }

    if (td._autoConfirmMonsterHouseBall) {
      td._autoConfirmMonsterHouseBall = false;

      const pending = td._monsterHouseBallPending;

      if (pending) {
        const success = this.handleBallCommand(pending.cursor);

        if (success) {
          this.end();
        }
      } else {
        delete td._monsterHouseCaptureSelectedId;

        globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
      }

      return;
    }

    if (td._autoConfirmBestow) {
      td._autoConfirmBestow = false;

      const pending = td._bestowCmdPending;
      delete td._bestowCmdPending;

      // ✅ 이 CommandPhase의 포켓몬을 기준으로 다시 잡기(안전)
      const playerPokemon = this.getPokemon();
      const selected = (playerPokemon.summonData as any).bestowItem as PokemonHeldItemModifier | undefined;

      // 선택이 없으면 그냥 입력으로 복귀
      if (!pending || !selected) {
        globalScene.ui.setMode(UiMode.FIGHT, this.fieldIndex);
        return;
      }

      // ✅ 여기서 handleFightCommand는 "다시 선택창 띄우면 안 됨"
      const ok = this.handleFightCommand(pending.command, pending.cursor, pending.useMode, pending.move);

      if (ok) {
        this.end();
      } else {
        // 실패면 선택값을 날려서 루프 방지 + 입력 복귀
        delete (playerPokemon.summonData as any).bestowItem;
        globalScene.ui.setMode(UiMode.FIGHT, this.fieldIndex);
      }

      return;
    }

    // ✅✅✅ TRICK 자동 확정 (여기 추가)
    if (td._autoConfirmTrick) {
      td._autoConfirmTrick = false;

      const pending = td._trickCmdPending;
      delete td._trickCmdPending;

      if (pending && td.trickItemSelectedThisTurn) {
        this.handleFightCommand(pending.command, pending.cursor, pending.useMode, pending.move);
      }

      this.end();
      return;
    }

    // ✅ NATURAL GIFT 자동 확정
    if (td._autoConfirmNaturalGift) {
      td._autoConfirmNaturalGift = false;

      const pending = td._naturalGiftCmdPending;
      delete td._naturalGiftCmdPending;

      const hasPick = td.naturalGiftReservedBerry != null;

      // 선택이 없거나 pending이 없으면 입력 복귀
      if (!pending || !hasPick) {
        globalScene.ui.setMode(UiMode.FIGHT, this.fieldIndex);
        return;
      }

      const ok = this.handleFightCommand(pending.command, pending.cursor, pending.useMode, pending.move);

      if (ok) {
        this.end();
      } else {
        // 실패면 예약값 날리고 루프 방지 + 입력 복귀
        delete td.naturalGiftReservedBerry;
        delete td.naturalGiftReservedMoveId;
        globalScene.ui.setMode(UiMode.FIGHT, this.fieldIndex);
      }

      return;
    }

    globalScene.updateGameInfo();
    this.resetCursorIfNeeded();

    if (this.fieldIndex) {
      this.handleFieldIndexLogic();
    }

    this.checkCommander();

    playerPokemon.lapseTag(BattlerTagType.ENCORE);

    if (globalScene.currentBattle.turnCommands[this.fieldIndex]?.skip) {
      this.end();
      return;
    }

    if (this.tryExecuteQueuedMove()) {
      return;
    }

    if ((globalScene.currentBattle as any)?.isPracticeBattle) {
      globalScene.ui.clearText();
      globalScene.ui.setMode(UiMode.FIGHT, this.fieldIndex);
    } else if (
      globalScene.currentBattle.isBattleMysteryEncounter()
      && globalScene.currentBattle.mysteryEncounter?.skipToFightInput
    ) {
      globalScene.ui.clearText();
      globalScene.ui.setMode(UiMode.FIGHT, this.fieldIndex);
    } else {
      void globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex).then(() => {
        if (this.isWaitingForCommand()) {
          registerEndlessAutoAction(this, UiMode.COMMAND, () => this.handleEndlessAutoCommand());
        }
      });
    }
  }

  /**
   * Submethod of {@linkcode handleFightCommand} responsible for queuing the provided error message when the move cannot be used
   * @param msg - The reason why the move cannot be used
   */
  private queueFightErrorMessage(msg: string): void {
    const ui = globalScene.ui;
    ui.setMode(UiMode.MESSAGE);
    ui.showText(
      msg,
      null,
      () => {
        ui.clearText();
        ui.setMode(UiMode.FIGHT, this.fieldIndex);
      },
      null,
      true,
    );
  }

  /**
   * A usable forced-switch move is a legitimate alternative to RUN in an
   * ordinary wild encounter. Never apply it to the house roster: that move's
   * vanilla effect bypasses the house's capture/defeat ledger.
   */
  private findAutoForceOut(player: PlayerPokemon, targets: readonly EnemyPokemon[]) {
    const battle = globalScene.currentBattle;
    if (battle.battleType !== BattleType.WILD || battle.waveIndex % 50 === 0
      || globalScene.arena.biomeType === BiomeId.END || monsterHouseManager.isActive()
      || isImportantMysteryMonsterBattle() || battle.isBattleMysteryEncounter()
      || kecleonShopManager.isTheftBattleActive()) return undefined;
    const used = CommandPhase.autoForceOutHistory.get(battle) ?? new Set<string>();
    if (!CommandPhase.autoForceOutHistory.has(battle)) CommandPhase.autoForceOutHistory.set(battle, used);
    // Prioritize non-damaging forced exit over low-accuracy attacks.
    for (const moveId of [MoveId.WHIRLWIND, MoveId.ROAR, MoveId.DRAGON_TAIL, MoveId.CIRCLE_THROW]) {
      const cursor = player.getMoveset().findIndex(m => m.moveId === moveId);
      if (cursor < 0 || !player.trySelectMove(cursor, false, true)) continue;
      const move = allMoves[moveId];
      if (!move || isDualRinkConverted(player, move) || isSpreadMove(move)) continue;
      const set = getMoveTargets(player, moveId);
      if (set.multiple) continue;
      for (const target of targets) {
        const index = target.getBattlerIndex();
        const key = player.id + ":" + target.id + ":" + moveId;
        if (used.has(key) || !set.targets.includes(index) || !move.applyConditions(player,target,move)) continue;
        // A status move may be bounced or blocked even if its switch condition passes.
        if (move.category === MoveCategory.STATUS && (target.hasAbility(AbilityId.MAGIC_BOUNCE)
          || (moveId === MoveId.ROAR && target.hasAbility(AbilityId.SOUNDPROOF)))) continue;
        if (!move.getAttrs("ForceSwitchOutAttr").some(attr => attr.getSwitchOutCondition()(player,target,move))) continue;
        if (move.category !== MoveCategory.STATUS
          && target.getMoveEffectiveness(player, move, !target.waveData.abilityRevealed, true, undefined, true) <= 0) continue;
        return { cursor, moveId, index, key, used };
      }
    }
    return undefined;
  }

  private tryAutoForceOut(player: PlayerPokemon, targets: readonly EnemyPokemon[]): boolean | undefined {
    const found = this.findAutoForceOut(player, targets);
    if (!found) return undefined;
    this.autoSelecting = true;
    try {
      const ok = this.handleCommand(Command.FIGHT, found.cursor, MoveUseMode.NORMAL,
        { move: found.moveId, targets: [found.index], useMode: MoveUseMode.NORMAL });
      if (ok) found.used.add(found.key);
      return ok;
    } finally { this.autoSelecting = false; }
  }

  /** Execute only an existing, legal hazard/binding removal move.
   * Never spend a capture-only house turn or touch a protected/quest target.
   * One accepted attempt per Pokemon per battle prevents a failed removal loop.
   */
  private tryAutoRemovalMove(
    player: PlayerPokemon,
    enemies: readonly EnemyPokemon[],
    protectedIds: ReadonlySet<number>,
    house: boolean,
    moveIds: readonly MoveId[],
    history: WeakMap<object, Set<number>>,
  ): boolean | undefined {
    if (house) return undefined;
    const battle = globalScene.currentBattle;
    const used = history.get(battle) ?? new Set<number>();
    if (used.has(player.id)) return undefined;
    for (const moveId of moveIds) {
      const cursor = player.getMoveset().findIndex(m => m.moveId === moveId);
      const move = allMoves[moveId];
      if (cursor < 0 || !move || !player.trySelectMove(cursor, false, true)
        || isDualRinkConverted(player, move)) continue;
      const set = getMoveTargets(player, moveId);
      const groups = set.multiple ? [set.targets] : set.targets.map(index => [index]);
      for (const group of groups) {
        if (!group.length) continue;
        const selfMove = move.category === MoveCategory.STATUS && moveId === MoveId.TIDY_UP;
        if (selfMove) {
          if (!group.every(index => index === player.getBattlerIndex()) || !move.applyConditions(player, player, move)) continue;
        } else {
          // Defog has a target and can be reflected; damaging spins must never
          // hit a wanted Pokemon, an ally, or an unresolved/immune target.
          if (group.some(index => {
            const target = enemies.find(p => p.getBattlerIndex() === index);
            if (!target || protectedIds.has(target.id)
              || questManager.isActiveCatchQuestTarget(target.species.speciesId, battle.waveIndex)
              || questManager.isActiveHeldItemQuestPokemon(target.id, battle.waveIndex)
              || !move.applyConditions(player, target, move)) return true;
            return move.category === MoveCategory.STATUS
              ? target.hasAbility(AbilityId.MAGIC_BOUNCE)
              : target.getMoveEffectiveness(player, move, !target.waveData.abilityRevealed, true, undefined, true) <= 0;
          })) continue;
        }
        this.autoSelecting = true;
        try {
          const ok = this.handleCommand(Command.FIGHT, cursor, MoveUseMode.NORMAL,
            { move: moveId, targets: group, useMode: MoveUseMode.NORMAL });
          if (ok) {
            used.add(player.id);
            history.set(battle, used);
          }
          return ok;
        } finally { this.autoSelecting = false; }
      }
    }
    return undefined;
  }

  /** Only consider the allied hazards that the existing RemoveArenaTrapAttr clears. */
  private tryAutoClearHazards(
    player: PlayerPokemon, enemies: readonly EnemyPokemon[], protectedIds: ReadonlySet<number>, house: boolean,
  ): boolean | undefined {
    const hazards = [ArenaTagType.SPIKES, ArenaTagType.TOXIC_SPIKES, ArenaTagType.STEALTH_ROCK,
      ArenaTagType.ICE_SPIKE, ArenaTagType.STICKY_WEB];
    if (!hazards.some(tag => !!globalScene.arena.getTagOnSide(tag, ArenaTagSide.PLAYER))) return undefined;
    // Prefer a self-targeting, non-damaging move, then Defog, then the spins.
    return this.tryAutoRemovalMove(player, enemies, protectedIds, house,
      [MoveId.TIDY_UP, MoveId.DEFOG, MoveId.RAPID_SPIN, MoveId.MORTAL_SPIN], CommandPhase.autoHazardHistory);
  }

  /** Binding/Leech Seed removal uses the game's actual Rapid/Mortal Spin effects.
   * Natural one-turn run traps are already handled by tryAutoEscape, not forcibly removed.
   */
  private tryAutoClearTrapEffects(
    player: PlayerPokemon, enemies: readonly EnemyPokemon[], protectedIds: ReadonlySet<number>, house: boolean,
  ): boolean | undefined {
    if (player.getTag(TrappedTag)?.isNaturalTrap) return undefined;
    const bindingTags = [BattlerTagType.BIND, BattlerTagType.WRAP, BattlerTagType.FIRE_SPIN,
      BattlerTagType.WHIRLPOOL, BattlerTagType.CLAMP, BattlerTagType.SAND_TOMB, BattlerTagType.MAGMA_STORM,
      BattlerTagType.SNAP_TRAP, BattlerTagType.THUNDER_CAGE, BattlerTagType.SEEDED, BattlerTagType.INFESTATION];
    if (!bindingTags.some(tag => !!player.getTag(tag))) return undefined;
    return this.tryAutoRemovalMove(player, enemies, protectedIds, house,
      [MoveId.RAPID_SPIN, MoveId.MORTAL_SPIN], CommandPhase.autoTrapHistory);
  }

  /** Conservative single-target KO check (low damage roll, 90%+ accuracy). */
  private canAutoKnockOut(attacker: PlayerPokemon, targets: readonly EnemyPokemon[]): boolean {
    return attacker.getMoveset().some((m, cursor) => {
      const move = allMoves[m.moveId];
      if (!move || move.category === MoveCategory.STATUS || move.power <= 0 || (move.accuracy >= 0 && move.accuracy < 90)
        || move.isChargingMove() || move.hasAttr("DelayedAttackAttr") || move.hasAttr("ForceSwitchOutAttr")
        || [MoveId.SUCKER_PUNCH, MoveId.UPPER_HAND, MoveId.THUNDERCLAP, MoveId.FALSE_SWIPE, MoveId.HOLD_BACK].includes(move.id)
        || !attacker.trySelectMove(cursor, false, true)) return false;
      const set = getMoveTargets(attacker, move.id);
      if (set.multiple) return false;
      return targets.some(target => {
        const effectiveness = target.getMoveEffectiveness(attacker, move, !target.waveData.abilityRevealed, true, undefined, true);
        if (!set.targets.includes(target.getBattlerIndex()) || effectiveness <= 0
          || !move.applyConditions(attacker, target, move)) return false;
        const physical = move.category === MoveCategory.PHYSICAL;
        const attack = attacker.getEffectiveStat(physical ? Stat.ATK : Stat.SPATK, target);
        const defense = target.getEffectiveStat(physical ? Stat.DEF : Stat.SPDEF, attacker);
        const damage = ((2 * attacker.level / 5 + 2) * move.power * attack / Math.max(1, defense) / 50 + 2)
          * effectiveness * (attacker.isOfType(move.type) ? 1.5 : 1);
        return damage * 0.85 >= target.hp;
      });
    });
  }

  /** Use a move that cannot touch any enemy (Mat Block first). Undefined if none is usable. */
  private tryAutoWaitMove(player: PlayerPokemon, enemies: readonly EnemyPokemon[]): boolean | undefined {
    for (const moveId of CommandPhase.autoWaitMoves) {
      const cursor = player.getMoveset().findIndex(m => m.moveId === moveId);
      if (cursor < 0 || !player.trySelectMove(cursor, false, true)
        || !allMoves[moveId].applyConditions(player, player, allMoves[moveId])) continue;
      const set = getMoveTargets(player, moveId);
      if (enemies.some(e => set.targets.includes(e.getBattlerIndex()))) continue;
      const targets = set.multiple ? set.targets : [player.getBattlerIndex()];
      this.autoSelecting = true;
      try {
        return this.handleCommand(Command.FIGHT, cursor, MoveUseMode.NORMAL,
          { move: moveId, targets, useMode: MoveUseMode.NORMAL });
      } finally { this.autoSelecting = false; }
    }
    return undefined;
  }

  /** Only predict existing run rules; the original AttemptRunPhase owns the rolls. */
  private estimateAutoEscapeChance(): number {
    if (monsterHouseManager.isActive()) return monsterHouseManager.getEscapeChance();
    const battle = globalScene.currentBattle;
    const enemyField = globalScene.getEnemyField();
    const playerField = globalScene.getPlayerField();
    const enemySpeed = Math.max(1, enemyField.reduce((sum,p) => sum + p.getStat(Stat.SPD),0));
    const playerSpeed = playerField.reduce((sum,p) => sum + p.getStat(Stat.SPD),0);
    const boss = enemyField.some(p => p.isBoss());
    const maximum = boss ? 45 : 95;
    const cap = boss ? 6 : 4;
    const bonus = boss ? 2 : 10;
    return Math.max(5, Math.min(maximum, Math.round((maximum - 5) / cap * playerSpeed / enemySpeed
      + 5 + bonus * (battle.escapeAttempts ?? 0))));
  }

  private hasAutoEscapeItem(p: PlayerPokemon): boolean {
    return p.getActiveHeldItems().some(item => item.type.id === "SMOKE_BALL");
  }

  /**
   * Default route for a wild encounter with no wanted/quest target:
   * guaranteed flee, escape-capable reserve, forced switch, ordinary run.
   * Undefined permits the existing combat fallback only when fleeing is blocked.
   */
  private tryAutoEscape(player: PlayerPokemon, enemies: readonly EnemyPokemon[]): boolean | undefined {
    const battle = globalScene.currentBattle;
    if (battle.battleType !== BattleType.WILD || globalScene.arena.biomeType === BiomeId.END
      || battle.mysteryEncounter?.fleeAllowed === false || isImportantMysteryMonsterBattle()
      || kecleonShopManager.isTheftBattleActive()) return undefined;
    const field = globalScene.getPlayerField().filter(p => p?.isActive(true));
    const specialEscape = isGuaranteedMysteryTimeEscape();
    const trapped = !specialEscape && player.isTrapped([], true, false);
    const guaranteed = specialEscape || field.some(p => this.hasAutoEscapeItem(p))
      || !!field[0]?.hasAbilityWithAttr("RunSuccessAbAttr");
    const run = () => {
      this.autoSelecting = true;
      try { return this.handleCommand(Command.RUN,0) || pauseEndlessAuto("도주 제한"); }
      finally { this.autoSelecting = false; }
    };
    // 10th-floor battles: removing the opponent with a forced switch comes first.
    if (battle.waveIndex % 10 === 0) {
      const forced = this.tryAutoForceOut(player, enemies);
      if (forced !== undefined) return forced;
    }
    const begunAttempts = battle.escapeAttempts ?? 0;
    // Even an anticipated guaranteed escape must not create an infinite loop
    // if a newly applied effect changes the actual execution result.
    if (!trapped && guaranteed && begunAttempts < 3) return run();

    const chance = this.estimateAutoEscapeChance();
    if (!trapped && begunAttempts < 2 && chance >= 85) return run();

    // In a genuine single battle the reserve can safely become the next runner.
    // Double-battle RUN can cancel a prior ally switch, so don't schedule this combo.
    if (!trapped && field.length === 1 && enemies.length === 1
      && !CommandPhase.autoEscapeSwitchHistory.has(battle) && !player.isTrapped([],true,true)) {
      const party = globalScene.getPlayerParty();
      const reserve = party.map((p,index) => ({p,index}))
        .filter(({p}) => p.id !== player.id && p.isAllowedInBattle() && !p.isOnField()
          && !isTrapPokemonSealed(p) && p.getHpRatio() >= 0.6
          && (this.hasAutoEscapeItem(p) || p.hasAbilityWithAttr("RunSuccessAbAttr", false)))
        .sort((a,b) => Number(this.hasAutoEscapeItem(b.p)) - Number(this.hasAutoEscapeItem(a.p))
          || b.p.getHpRatio() - a.p.getHpRatio())[0];
      if (reserve) {
        CommandPhase.autoEscapeSwitchHistory.add(battle);
        this.autoSelecting = true;
        try { return this.handleCommand(Command.POKEMON,reserve.index,false); }
        finally { this.autoSelecting = false; }
      }
    }

    // The natural bind trap lasts a single turn: wait it out, then flee.
    const bind = player.getTag(TrappedTag);
    if (trapped && bind?.isNaturalTrap) {
      const waitMoves = [MoveId.PROTECT, MoveId.DETECT, MoveId.ENDURE, MoveId.RECOVER, MoveId.ROOST,
        MoveId.SWORDS_DANCE, MoveId.CALM_MIND, MoveId.NASTY_PLOT];
      const cursor = player.getMoveset().findIndex((m,i) => waitMoves.includes(m.moveId)
        && player.trySelectMove(i,false,true) && allMoves[m.moveId].applyConditions(player,player,allMoves[m.moveId]));
      if (cursor >= 0) {
        this.autoSelecting = true;
        try {
          return this.handleCommand(Command.FIGHT,cursor,MoveUseMode.NORMAL,
            { move: player.getMoveset()[cursor].moveId, targets: [player.getBattlerIndex()], useMode: MoveUseMode.NORMAL });
        } finally { this.autoSelecting = false; }
      }
    }

    // Low-priority phazing is useful when the ordinary escape chance is poor.
    // In a normal double a RUN command escapes both at once; if run fails,
    // phaze one at a time rather than deliberately damaging both.
    if (enemies.length === 1 || trapped || begunAttempts > 0) {
      const forced = this.tryAutoForceOut(player,enemies);
      if (forced !== undefined) return forced;
    }
    if (!trapped && begunAttempts < 2) return run();
    if (!trapped) return pauseEndlessAuto("도주 2회 실패");
    // Trapping effects can force a real battle if there is no legal phazing move.
    return undefined;
  }

  /** Keep the original catch/switch/attack command validation and execution pipeline. */
  private handleEndlessAutoCommand(): boolean {
    if (!this.isWaitingForCommand() || !globalScene.gameMode.isEndless || globalScene.ui.getMode() !== UiMode.COMMAND) {
      return false;
    }
    const battle = globalScene.currentBattle;
    if (battle.isBattleMysteryEncounter() || kecleonShopManager.isTheftBattleActive() || isImportantMysteryMonsterBattle()) {
      return pauseEndlessAuto("특수 전투");
    }
    clearAutoCapture();
    const player = this.getPokemon();
    const enemies = globalScene.getEnemyField().filter(p => p?.isActive(true));
    if (!player?.isActive(true) || !enemies.length) return pauseEndlessAuto("전투 대상 없음");
    const house = monsterHouseManager.isActive();
    const catchAllowed = battle.battleType === BattleType.WILD && globalScene.arena.biomeType !== BiomeId.END
      && !enemies.some(p => isUncatchableStoryFinalBoss(p));
    const roster = house ? monsterHouseManager.getAliveMembers() as EnemyPokemon[] : enemies;
    const targets = roster
      .filter(p => p && !p.isFainted() && !p.hasTrainer() && !p.isMysteryMonster()
        && p.species.catchRate > 0 && !isUncatchableStoryFinalBoss(p));
    const waveIndex = battle.waveIndex;
    const isQuestTarget = (p: Pokemon) => questManager.isActiveCatchQuestTarget(p.species.speciesId, waveIndex)
      || questManager.isActiveHeldItemQuestPokemon(p.id, waveIndex);
    const desired = catchAllowed ? targets.filter(p => matchesAutoCapture(p) || isQuestTarget(p)) : [];
    const protectedIds = new Set(desired.map(p => p.id));
    const captureCandidates = desired
      .filter(p => !house || !monsterHouseManager.isLockedBoss(p))
      // Catch wanted ordinary members before a boss catch can disperse them.
      .sort((a,b) => Number(house && monsterHouseManager.isBossPokemon(a)) - Number(house && monsterHouseManager.isBossPokemon(b))
        || Number(isQuestTarget(b)) - Number(isQuestTarget(a))
        || getAutoCaptureRank(b) - getAutoCaptureRank(a)
        || getAutoCaptureBonus(b) - getAutoCaptureBonus(a) || a.getHpRatio() - b.getHpRatio());

    // Two wanted opponents: keep one (quest, rank, bonus, then random) and remove the other.
    if (!house && enemies.length > 1) {
      const wanted = captureCandidates.filter(p => enemies.some(e => e.id === p.id));
      if (wanted.length > 1) {
        let keep = wanted.find(p => p.id === CommandPhase.autoKeepChoice.get(battle));
        if (!keep) {
          const score = (p: Pokemon) => Number(isQuestTarget(p)) * 1000 + getAutoCaptureRank(p) * 100 + getAutoCaptureBonus(p);
          const top = Math.max(...wanted.map(score));
          const tied = wanted.filter(p => score(p) === top);
          keep = tied[Math.floor(Math.random() * tied.length)];
          CommandPhase.autoKeepChoice.set(battle, keep.id);
        }
        for (const p of wanted) {
          if (p.id !== keep.id) protectedIds.delete(p.id);
        }
      }
    }

    // Houses are capture-only. When the wanted member is a still-locked boss,
    // capture (never KO or phaze) the ordinary members that are blocking it.
    if (house && desired.length && !captureCandidates.length) {
      captureCandidates.push(...targets
        .filter(p => !monsterHouseManager.isLockedBoss(p) && !monsterHouseManager.isBossPokemon(p))
        .sort((a,b) => a.getHpRatio() - b.getHpRatio()));
    }

    let barrierTargetId: number | undefined;
    const catchTarget = captureCandidates.find(p => !house || !monsterHouseManager.isBossPokemon(p)
      || !desired.some(q => q.id !== p.id && !monsterHouseManager.isBossPokemon(q)));
    if (catchTarget && enemies.length === 1) {
      if (isTrapItemBanned(true)) return pauseEndlessAuto("볼 봉인");
      if (countAutoCaptureAttempts(catchTarget.id) >= 12) return pauseEndlessAuto("포획 12회 실패");
      const cardBypass = trainerCardManager.canBypassBossCaptureBarrier();
      const barrier = (!house || monsterHouseManager.isBossPokemon(catchTarget))
        && catchTarget.isBoss() && catchTarget.bossSegmentIndex >= 1
        && !catchTarget.hasAbility(AbilityId.WONDER_GUARD, false, true) && !cardBypass;
      const quickFirst = house ? catchTarget.tempSummonData.monsterHouseFirstTurn
        : catchTarget.tempSummonData.waveTurnCount === 1;
      const balls = Object.entries(globalScene.pokeballCounts)
        .map(([id, count]) => ({ id: Number(id) as PokeballType, count }))
        .filter(b => b.count > 0 && (allowAutoMasterBall() || b.id !== PokeballType.MASTER_BALL))
        .filter(b => !barrier || b.id === PokeballType.MASTER_BALL || (b.id === PokeballType.QUICK_BALL && quickFirst))
        .map(b => ({ ...b, mult: getPokeballCatchMultiplier(b.id, catchTarget) }))
        .filter(b => Number.isFinite(b.mult) && b.mult !== 0)
        // A negative multiplier is the engine's guaranteed capture sentinel.
        // Preserve master balls unless a guaranteed non-master alternative is absent.
        .sort((a,b) => (b.mult < 0 ? 1e6 : b.mult) - (a.mult < 0 ? 1e6 : a.mult)
          || Number(a.id === PokeballType.MASTER_BALL) - Number(b.id === PokeballType.MASTER_BALL)
          || b.count - a.count);
      if (balls.length) {
        this.autoSelecting = true;
        // The existing house selection/target phase consumes this exact member id.
        const td = player.turnData as any;
        if (house && (!monsterHouseManager.isBossPokemon(catchTarget) || enemies[0].id !== catchTarget.id)) {
          td._monsterHouseCaptureSelectedId = catchTarget.id;
        }
        try {
          // Set before ending so even an immediately scheduled capture phase sees the marker.
          noteAutoCapture(catchTarget.id);
          const ok = this.handleCommand(Command.BALL, balls[0].id);
          if (!ok) {
            clearAutoCapture();
            delete td._monsterHouseCaptureSelectedId;
            return pauseEndlessAuto("포획 제한");
          }
          return true;
        } finally { this.autoSelecting = false; }
      }
      if (!barrier) return pauseEndlessAuto("사용할 볼 없음");
      // A segmented boss cannot be caught with the available balls yet. Only
      // break an on-field boss barrier; never attack a wanted final segment.
      if (catchTarget.id === enemies[0].id) {
        barrierTargetId = catchTarget.id;
        protectedIds.delete(catchTarget.id);
      }
    }

    // Clear hazards on our side first (skipped when a ball was thrown above).
    if (barrierTargetId === undefined && !(enemies.length > 1 && protectedIds.size)) {
      const cleared = this.tryAutoClearHazards(player, enemies, protectedIds, house)
        ?? this.tryAutoClearTrapEffects(player, enemies, protectedIds, house);
      if (cleared !== undefined) return cleared;
    }

    // Ordinary wild encounters without a selected target are escape-run
    // encounters, including empty/finished hunting rosters inside houses.
    if (!desired.length && !roster.some(p => p && !p.isFainted() && isQuestTarget(p))) {
      const escaped = this.tryAutoEscape(player,enemies);
      if (escaped !== undefined) return escaped;
    }

    if (house && desired.length && barrierTargetId === undefined) return pauseEndlessAuto("소굴 포획 전용");

    // In ordinary doubles, remove the unwanted opponent first. Two
    // wanted opponents cannot both be captured under the existing ball rules.
    const attackable = enemies.filter(p => !protectedIds.has(p.id) && !isQuestTarget(p)
      && (!house || !monsterHouseManager.isLockedBoss(p)));
    if (!attackable.length) return pauseEndlessAuto("포획 대상 보호");

    // The first ally can KO the only unwanted opponent before the second ally acts.
    // A second damaging command may then auto-retarget to the wanted Pokemon.
    // Use a move that cannot reach an enemy, or switch.
    if (enemies.length > 1 && protectedIds.size && this.fieldIndex > 0
      && Object.values(battle.turnCommands).some(cmd => cmd?.command === Command.FIGHT && !cmd.skip
        && !CommandPhase.autoWaitMoves.includes(cmd.move?.move as MoveId))) {
      const waited = this.tryAutoWaitMove(player, enemies);
      if (waited !== undefined) return waited;
      // A switch resolves without touching the wanted Pokemon.
      const onField = new Set(globalScene.getPlayerField().filter(Boolean).map(p => p.id));
      const reserved = new Set(Object.values(battle.turnCommands)
        .filter(cmd => cmd?.command === Command.POKEMON).map(cmd => cmd!.cursor));
      const index = globalScene.getPlayerParty().findIndex((p,i) => !onField.has(p.id) && !reserved.has(i)
        && p.isAllowedInBattle() && !isTrapPokemonSealed(p) && p.getHpRatio() >= 0.45);
      if (index < 0 || player.isTrapped([], true, true)) return pauseEndlessAuto("더블 포획 보호");
      this.autoSelecting = true;
      try { return this.handleCommand(Command.POKEMON, index, false) || pauseEndlessAuto("더블 포획 보호"); }
      finally { this.autoSelecting = false; }
    }

    // A desired Pokemon must stay. Force out only its unwanted double partner,
    // never use a whole-battle RUN or force-switch a monster-house member.
    if (!house && enemies.length > 1 && protectedIds.size) {
      const forced = this.tryAutoForceOut(player,attackable);
      if (forced !== undefined) return forced;
      // Leave the removal to the partner when only it can finish this turn.
      const partner = this.fieldIndex === 0 ? globalScene.getPlayerField()[1] : undefined;
      if (partner?.isActive(true) && !this.canAutoKnockOut(player, attackable)
        && (this.findAutoForceOut(partner, attackable) || this.canAutoKnockOut(partner, attackable))) {
        const waited = this.tryAutoWaitMove(player, enemies);
        if (waited !== undefined) return waited;
      }
    }

    const excludedMoves = new Set([
      MoveId.FLING, MoveId.BESTOW, MoveId.TRICK, MoveId.NATURAL_GIFT,
      MoveId.SUCKER_PUNCH, MoveId.UPPER_HAND, MoveId.THUNDERCLAP, MoveId.ME_FIRST, MoveId.PAYBACK, MoveId.BIDE,
    ]);
    const moves = player.getMoveset();
    const field = globalScene.getField(true);
    let best: { cursor: number; move: TurnMove; score: number } | undefined;
    for (let cursor = 0; cursor < moves.length; cursor++) {
      const move = allMoves[moves[cursor].moveId];
      if (!move || excludedMoves.has(move.id) || move.category === MoveCategory.STATUS || move.power <= 0
        || !player.trySelectMove(cursor, false, true)) continue;
      // A forced-switch attr in a house can bypass the house ledger. On
      // mandatory 10th wild floors the original attr disallows forced exit,
      // so Dragon Tail/Circle Throw remain usable as ordinary attacks.
      const phazingAttack = move.id === MoveId.DRAGON_TAIL || move.id === MoveId.CIRCLE_THROW;
      if (move.hasAttr("ForceSwitchOutAttr") || phazingAttack) {
        if (house || !phazingAttack || (battle.battleType === BattleType.WILD && battle.waveIndex % 50 !== 0)) continue;
      }
      if (protectedIds.size && (move.moveTarget === MoveTarget.RANDOM_NEAR_ENEMY
        || move.isChargingMove() || move.hasAttr("FrenzyAttr") || move.hasAttr("DelayedAttackAttr"))) continue;
      // Only a deliberately nonlethal blow may be used on a desired segmented boss.
      if (barrierTargetId !== undefined && (move.id !== MoveId.FALSE_SWIPE && move.id !== MoveId.HOLD_BACK)) continue;
      const targetSet = getMoveTargets(player, move.id);
      if (house && desired.some(p => protectedIds.has(p.id)) && (targetSet.multiple || isDualRinkConverted(player, move) || isSpreadMove(move))) continue;
      const targetGroups = targetSet.multiple ? [targetSet.targets] : targetSet.targets.map(index => [index]);
      for (const group of targetGroups) {
        if (!group.length) continue;
        const actual = group.map(index => field.find(p => p.getBattlerIndex() === index));
        // No friendly fire, no hidden/locked/desired targets, no unresolved random attacker.
        if (actual.some(p => !p || !attackable.some(a => a.id === p.id))) continue;
        let score = 0;
        for (const target of actual as Pokemon[]) {
          const effectiveness = target.getMoveEffectiveness(player, move, !target.waveData.abilityRevealed, true, undefined, true);
          if (effectiveness <= 0 || !move.applyConditions(player, target, move)) continue;
          const physical = move.category === MoveCategory.PHYSICAL;
          const attack = player.getEffectiveStat(physical ? Stat.ATK : Stat.SPATK, target);
          const defense = target.getEffectiveStat(physical ? Stat.DEF : Stat.SPDEF, player);
          const stab = player.isOfType(move.type) ? 1.5 : 1;
          const damage = ((2 * player.level / 5 + 2) * move.power * attack / Math.max(1, defense) / 50 + 2)
            * effectiveness * stab;
          const accuracy = move.accuracy < 0 ? 1 : Math.min(1, Math.max(0, move.accuracy / 100));
          score += (Math.min(1.5, damage * 0.85 / Math.max(1,target.hp)) * 40
            + (damage * 0.85 >= target.hp ? 30 + Math.max(0, move.priority) * 5 : 0)) * accuracy;
        }
        if (move.isChargingMove() || move.hasAttr("RechargeAttr") || move.hasAttr("DelayedAttackAttr") || phazingAttack) score *= 0.55;
        if (score > 0 && (!best || score > best.score)) {
          best = { cursor, move: { move: move.id, targets: group, useMode: MoveUseMode.NORMAL }, score };
        }
      }
    }

    const endangered = player.getHpRatio() <= 0.25;
    if (endangered || !best) {
      const swapped = CommandPhase.autoSwitchHistory.get(battle) ?? new Set<number>();
      if (!CommandPhase.autoSwitchHistory.has(battle)) CommandPhase.autoSwitchHistory.set(battle, swapped);
      if (!swapped.has(player.id) && !player.isTrapped([], true, true)) {
        const party = globalScene.getPlayerParty();
        const currentIds = new Set(globalScene.getPlayerField().filter(Boolean).map(p => p.id));
        const reserved = new Set(Object.values(battle.turnCommands).filter(cmd => cmd?.command === Command.POKEMON).map(cmd => cmd!.cursor));
        const candidates = party.map((p,index) => ({ p, index }))
          .filter(({p,index}) => !currentIds.has(p.id) && !reserved.has(index) && !swapped.has(p.id)
            && p.isAllowedInBattle() && !isTrapPokemonSealed(p) && p.getHpRatio() >= 0.45
            && p.getMoveset().some(m => {
              const move = allMoves[m.moveId];
              return move && move.category !== MoveCategory.STATUS && move.power > 0 && m.getPpRatio() > 0
                && attackable.some(t => t.getAttackTypeEffectiveness(move.type,p,false,true) > 0);
            }))
          .map(candidate => ({ ...candidate, score: Math.min(...attackable.map(e => candidate.p.getMatchupScore(e))) }))
          .sort((a,b) => b.score - a.score);
        if (candidates.length) {
          const ok = this.handleCommand(Command.POKEMON, candidates[0].index, false);
          if (ok) { swapped.add(player.id); return true; }
        }
      }
      if (!best || (endangered && best.score < 65)) return pauseEndlessAuto(endangered ? "위험 HP" : barrierTargetId !== undefined ? "포획 방벽" : "공격 PP/상성");
    }
    if (!best) return pauseEndlessAuto("포획 방벽");
    this.autoSelecting = true;
    try { return this.handleCommand(Command.FIGHT, best.cursor, MoveUseMode.NORMAL, best.move); }
    finally { this.autoSelecting = false; }
  }

  /** Whether the active player has any selectable learned attack or status move. */
  public hasSelectableFightMove(ignorePP = false): boolean {
    const pokemon = this.getPokemon();
    return pokemon.getMoveset().some((_, index) => pokemon.trySelectMove(index, ignorePP, true));
  }

  /**
   * Helper method for {@linkcode handleFightCommand} that returns the moveID for the phase
   * based on the move passed in or the cursor.
   *
   * Does not check if the move is usable or not, that should be handled by the caller.
   */
  private computeMoveId(playerPokemon: PlayerPokemon, cursor: number, move: TurnMove | undefined): MoveId {
    return move?.move ?? (cursor > -1 ? playerPokemon.getMoveset()[cursor]?.moveId : MoveId.NONE);
  }

  /**
   * Process the logic for executing a fight-related command
   *
   * @remarks
   * - Validates whether the move can be used, using struggle if not
   * - Constructs the turn command and inserts it into the battle's turn commands
   *
   * @param command - The command to handle (FIGHT or TERA)
   * @param cursor - The index that the cursor is placed on, or -1 if no move can be selected.
   * @param ignorePP - Whether to ignore PP when checking if the move can be used.
   * @param move - The move to force the command to use, if any.
   */
  private handleFightCommand(
    command: Command.FIGHT | Command.TERA,
    cursor: number,
    useMode: MoveUseMode = MoveUseMode.NORMAL,
    move?: TurnMove,
  ): boolean {
    const playerPokemon = this.getPokemon();

    const isCatchQuestTarget = this.isQuestCatchTargetBattle();

    const ignorePP = isIgnorePP(useMode);
    // -1 is also the explicit no-action/queued NONE sentinel. Do not turn
    // recharge/other forced skips into a free Struggle.
    const manualSelection = cursor >= 0 && (move === undefined || this.autoSelecting);
    const canUse = cursor === -1 || playerPokemon.trySelectMove(cursor, ignorePP, manualSelection);
    const reason = "이 기술은 현재 사용할 수 없습니다.";

    // isUsable returns a tuple; checking the array itself is always truthy.
    // Fall back only for a genuine player selection with no selectable move.
    const useStruggle = !this.autoSelecting && manualSelection && !canUse && !this.hasSelectableFightMove(ignorePP);

    if (!canUse && !useStruggle) {
      console.error("Cannot use move:", reason);
      this.queueFightErrorMessage(reason);
      return false;
    }

    const moveId = useStruggle ? MoveId.STRUGGLE : this.computeMoveId(playerPokemon, cursor, move);
    const resolvedUseMode = useStruggle ? MoveUseMode.NORMAL : useMode;

    // ✅ FLING: 아이템 선택이 먼저다 (turnCommands 확정 전에!)
    if (moveId === MoveId.FLING) {
      const td: any = playerPokemon.turnData;

      // 아직 선택 안 했으면: 선택창 띄우고 커맨드 확정은 보류
      if (!td.flingItemSelectedThisTurn) {
        td._flingCmdPending = { command, cursor, useMode, move };
        td._flingReturnFieldIndex = this.fieldIndex;

        // ✅ 안전빵: 혹시 남아있을지 모르는 흔적 제거
        playerPokemon.turnData.acted = false;
        delete globalScene.currentBattle.turnCommands[this.fieldIndex];
        delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

        const partyIndex = globalScene.getPlayerParty().findIndex(p => p.id === playerPokemon.id);
        if (partyIndex >= 0) {
          globalScene.phaseManager.unshiftNew("FlingItemSelectPhase", partyIndex);

          // ✅ 중요: 현재 CommandPhase는 종료(선택 끝나면 새 CommandPhase를 다시 올릴 거니까)
          this.end();
          return false;
        }

        // 파티 인덱스 못 찾으면 그냥 실패 취급
        return false;
      }
    }

    if (moveId === MoveId.BESTOW) {
      const td: any = playerPokemon.turnData;

      // ✅ 플래그 말고 "실제 선택된 아이템" 기준
      const chosen = (playerPokemon.summonData as any).bestowItem as PokemonHeldItemModifier | undefined;

      if (!chosen) {
        td._bestowCmdPending = { command, cursor, useMode, move };
        td._bestowReturnFieldIndex = this.fieldIndex;

        playerPokemon.turnData.acted = false;
        delete globalScene.currentBattle.turnCommands[this.fieldIndex];
        delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

        const partyIndex = globalScene.getPlayerParty().findIndex(p => p.id === playerPokemon.id);
        if (partyIndex >= 0) {
          globalScene.phaseManager.unshiftNew("BestowItemSelectPhase", partyIndex);
          this.end();
          return false;
        }
        return false;
      }
    }

    if (moveId === MoveId.TRICK) {
      const td: any = playerPokemon.turnData;

      if (!td.trickItemSelectedThisTurn) {
        td._trickCmdPending = { command, cursor, useMode, move };
        td._trickReturnFieldIndex = this.fieldIndex;

        // 흔적 제거
        playerPokemon.turnData.acted = false;
        delete globalScene.currentBattle.turnCommands[this.fieldIndex];
        delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

        const partyIndex = globalScene.getPlayerParty().findIndex(p => p.id === playerPokemon.id);
        if (partyIndex >= 0) {
          // ✅ getMoveTargets() 쓰지 말고 "상대 활성"에서 직접 고르기
          const enemies = globalScene.getEnemyField().filter(p => p?.isActive(true));
          const targetPokemon = enemies[0]; // 가장 앞 활성 1마리
          const targetIndex = targetPokemon?.getBattlerIndex();

          if (typeof targetIndex === "number") {
            globalScene.phaseManager.unshiftNew("TrickItemSelectPhase", partyIndex, targetIndex);
            this.end();
            return false;
          }

          // 타겟이 진짜 없으면 그냥 실패 처리
          this.end();
          return false;
        }

        return false;
      }
    }

    if (moveId === MoveId.NATURAL_GIFT) {
      const td: any = playerPokemon.turnData;

      const hasPick = td.naturalGiftReservedBerry != null; // + 필요하면 moveId까지 체크

      if (!hasPick) {
        td._naturalGiftCmdPending = { command, cursor, useMode, move };
        td._naturalGiftReturnFieldIndex = this.fieldIndex;

        playerPokemon.turnData.acted = false;
        delete globalScene.currentBattle.turnCommands[this.fieldIndex];
        delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

        const partyIndex = globalScene.getPlayerParty().findIndex(p => p.id === playerPokemon.id);
        if (partyIndex >= 0) {
          globalScene.phaseManager.unshiftNew("NaturalGiftBerrySelectPhase", partyIndex);
          this.end();
          return false;
        }

        return false;
      }
    }

    // ---- 이하 기존 로직 그대로 ----
    const turnCommand: TurnCommand = {
      command: Command.FIGHT,
      cursor,
      move: { move: moveId, targets: [], useMode: resolvedUseMode },
      args: [resolvedUseMode, move],
    };
    const preTurnCommand: TurnCommand = {
      command,
      targets: [this.fieldIndex],
      skip: command === Command.FIGHT,
    };

    const isFrenzyContinuation =
      move !== undefined
      && playerPokemon.getTag(BattlerTagType.FRENZY)?.sourceMove === moveId
      && allMoves[moveId]?.hasAttr("FrenzyAttr");
    const moveTargets: MoveTargetSet =
      move === undefined || isDualRinkConverted(playerPokemon, allMoves[moveId])
        ? getMoveTargets(playerPokemon, moveId)
        : isFrenzyContinuation
          ? { targets: selectFrenzyTargets(playerPokemon), multiple: false }
          : {
              targets: move.targets,
              multiple: move.targets.length > 1,
            };

    if (this.autoSelecting && move && (moveTargets.targets.length !== move.targets.length
      || moveTargets.targets.some(index => !move.targets.includes(index)))) {
      return false;
    }

    const waveIndex = globalScene.currentBattle.waveIndex;

    const protectedQuestTargets = moveTargets.targets
      .map(targetIndex => globalScene.getField(true).find(p => p?.getBattlerIndex?.() === targetIndex))
      .filter(targetPokemon => targetPokemon && !targetPokemon.isPlayer())
      .filter(Boolean)
      .filter(targetPokemon => {
        const heldItemQuestTarget = questManager.isActiveHeldItemQuestPokemon(targetPokemon!.id, waveIndex);

        const catchQuestTarget = questManager.isActiveCatchQuestTarget(targetPokemon!.species.speciesId, waveIndex);

        return heldItemQuestTarget || catchQuestTarget;
      });

    if (protectedQuestTargets.length > 0) {
      const protectedPokemon = protectedQuestTargets[0]!;

      const isHeldItemQuestTarget = questManager.isActiveHeldItemQuestPokemon(protectedPokemon.id, waveIndex);

      this.queueFightErrorMessage(
        isHeldItemQuestTarget ? "의뢰 물품을 지닌 포켓몬이라 공격할 수 없다!" : "의뢰 대상 포켓몬이라 공격할 수 없다!",
      );

      return false;
    }

    if (moveId === MoveId.NONE) {
      turnCommand.targets = [this.fieldIndex];
    }

    if (!this.autoSelecting && moveTargets.targets.length > 1 && moveTargets.multiple) {
      globalScene.phaseManager.unshiftNew("SelectTargetPhase", this.fieldIndex);
    }

    if (turnCommand.move && (moveTargets.targets.length <= 1 || moveTargets.multiple)) {
      turnCommand.move.targets = moveTargets.targets;
    } else if (
      turnCommand.move
      && playerPokemon.getTag(BattlerTagType.CHARGING)
      && playerPokemon.getMoveQueue().length > 0
    ) {
      turnCommand.move.targets = playerPokemon.getMoveQueue()[0].targets;
    } else {
      globalScene.phaseManager.unshiftNew("SelectTargetPhase", this.fieldIndex);
    }

    globalScene.currentBattle.preTurnCommands[this.fieldIndex] = preTurnCommand;
    globalScene.currentBattle.turnCommands[this.fieldIndex] = turnCommand;
    if ((globalScene.currentBattle as any)?.isPracticeBattle) {
      console.log("[PRACTICE] player command set", {
        fieldIndex: this.fieldIndex,
        command: globalScene.currentBattle.turnCommands[this.fieldIndex],
      });
    }
    return true;
  }

  /**
   * Set the mode in preparation to show the text, and then show the text.
   * Only works for parameterless i18next keys.
   * @param key - The i18next key for the text to show
   */
  private queueShowText(key: string): void {
    globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
    globalScene.ui.setMode(UiMode.MESSAGE);

    globalScene.ui.showText(
      i18next.t(key),
      null,
      () => {
        globalScene.ui.showText("", 0);
        globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
      },
      null,
      true,
    );
  }

  /**
   * Helper method for {@linkcode handleBallCommand} that checks if a pokeball can be thrown
   * and displays the appropriate error message.
   *
   * @remarks
   * The pokeball may not be thrown if any of the following are true:
   * - It is a trainer battle
   * - The player is in the {@linkcode BiomeId.END | End} biome and
   *   - it is not classic mode; or
   *   - the player has not caught the target before and the player is still missing more than one starter
   * - The player is in a mystery encounter that disallows catching the pokemon
   * @returns Whether a pokeball can be thrown
   */
  private checkCanUseBall(): boolean {
    // Story final bosses cannot be caught, even with every starter unlocked or a barrier bypass.
    if (globalScene.getEnemyField().some(p => p && !p.isFainted() && isUncatchableStoryFinalBoss(p))) {
      this.queueShowText("battle:noPokeballForceFinalBoss");
      return false;
    }

    // 캘리몬 도둑질 추격전의 캘리몬은 전부 포획 불가.
    // 캘리몬 추격전 전용
    if (kecleonShopManager.isTheftBattleActive()) {
      this.queueShowText("battle:kecleonCaptureBlocked");
      return false;
    }

    const { arena, currentBattle, gameData, gameMode } = globalScene;
    const { battleType } = currentBattle;
    const { biomeType } = arena;
    const { isClassic, isEndless, isDaily } = gameMode;
    const { dexData } = gameData;

    const isClassicFinalBoss = gameMode.isBattleClassicFinalBoss(globalScene.currentBattle.waveIndex);
    const isEndlessMinorBoss = gameMode.isEndlessMinorBoss(globalScene.currentBattle.waveIndex);
    const isFullFreshStart = gameMode.isFullFreshStartChallenge();
    const someUncaughtSpeciesOnField = globalScene
      .getEnemyField()
      .some(p => p.isActive() && !dexData[p.species.speciesId].caughtAttr);
    const missingMultipleStarters =
      gameData.getStarterCount(d => !!d.caughtAttr) < Object.keys(speciesStarterCosts).length - 1;

    if (biomeType === BiomeId.END && battleType === BattleType.WILD) {
      if (
        (isClassic && !isClassicFinalBoss && someUncaughtSpeciesOnField)
        || (isFullFreshStart && !isClassicFinalBoss)
        || (isEndless && !isEndlessMinorBoss)
      ) {
        // Uncatchable paradox mons in classic and endless
        this.queueShowText("battle:noPokeballForce");
      } else if (
        (isClassic && isClassicFinalBoss && missingMultipleStarters)
        || (isFullFreshStart && isClassicFinalBoss)
        || (isEndless && isEndlessMinorBoss)
        || isDaily
      ) {
        // Uncatchable final boss in classic, endless and daily
        this.queueShowText("battle:noPokeballForceFinalBoss");
      } else {
        return true;
      }
    } else if (battleType === BattleType.TRAINER) {
      this.queueShowText("battle:noPokeballTrainer");
    } else if (currentBattle.isBattleMysteryEncounter() && !currentBattle.mysteryEncounter!.catchAllowed) {
      this.queueShowText("battle:noPokeballMysteryEncounter");
    } else {
      return true;
    }

    return false;
  }

  /**
   * Helper method for {@linkcode handleCommand} that handles the logic when the selected command is to use a pokeball.
   *
   * @param cursor - The index of the pokeball to use
   * @returns Whether the command was successfully initiated
   */
  private handleBallCommand(cursor: number): boolean {
    if (isTrapItemBanned(true)) {
      globalScene.ui.playError();
      return false;
    }
    const targets = globalScene
      .getEnemyField()
      .filter(p => p.isActive(true))
      .map(p => p.getBattlerIndex());

    if (!this.checkCanUseBall()) {
      return false;
    }

    if (targets.length > 1) {
      this.queueShowText("battle:noPokeballMulti");
      return false;
    }

    const numBallTypes = Object.keys(globalScene.pokeballCounts).length;

    if (cursor >= numBallTypes) {
      return false;
    }

    const targetPokemon = globalScene.getEnemyPokemon(false);

    const playerPokemon = this.getPokemon();
    const td: any = playerPokemon.turnData;

    /*
     * ============================
     * 몬스터소굴 일반 개체 포획
     * ============================
     */
    if (monsterHouseManager.isActive() && targetPokemon
      && (!monsterHouseManager.isBossPokemon(targetPokemon)
        || (this.autoSelecting && td._monsterHouseCaptureSelectedId != null))) {
      const selectedPokemonId = td._monsterHouseCaptureSelectedId;

      // 아직 선택하지 않음
      if (selectedPokemonId == null) {
        td._monsterHouseBallPending = {
          cursor,
          fieldIndex: this.fieldIndex,
        };

        playerPokemon.turnData.acted = false;

        delete globalScene.currentBattle.turnCommands[this.fieldIndex];

        delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

        globalScene.phaseManager.unshiftNew(
          "MonsterHouseCaptureSelectPhase",

          // 선택 완료
          (pokemonId: number) => {
            td._monsterHouseCaptureSelectedId = pokemonId;

            const pending = td._monsterHouseBallPending;

            if (!pending) {
              globalScene.phaseManager.unshiftNew("CommandPhase", this.fieldIndex);
              return;
            }

            td._autoConfirmMonsterHouseBall = true;

            globalScene.phaseManager.unshiftNew("CommandPhase", pending.fieldIndex);
          },

          // 취소
          () => {
            delete td._monsterHouseBallPending;
            delete td._monsterHouseCaptureSelectedId;
            delete td._autoConfirmMonsterHouseBall;

            playerPokemon.turnData.acted = false;

            delete globalScene.currentBattle.turnCommands[this.fieldIndex];

            delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

            globalScene.phaseManager.unshiftNew("CommandPhase", this.fieldIndex);
          },
          cursor,
        );

        this.end();
        return false;
      }

      // 선택 완료 후 BALL 커맨드 확정
      globalScene.currentBattle.turnCommands[this.fieldIndex] = {
        command: Command.BALL,
        cursor,
        targets,
        args: [selectedPokemonId],
      };

      delete td._monsterHouseBallPending;
      delete td._monsterHouseCaptureSelectedId;
      delete td._autoConfirmMonsterHouseBall;

      if (this.fieldIndex) {
        globalScene.currentBattle.turnCommands[this.fieldIndex - 1]!.skip = true;
      }

      return true;
    }

    /*
     * ============================
     * 일반 포획 / 소굴 우두머리
     * ============================
     */

    const isChallengeActive = globalScene.gameMode.hasAnyChallenges();

    const isFinalBoss = globalScene.gameMode.isBattleClassicFinalBoss(globalScene.currentBattle.waveIndex);

    const cardBypass = trainerCardManager.canBypassBossCaptureBarrier();
    const isMasterBall = cursor === PokeballType.MASTER_BALL;

    const isQuickBallBossCatch =
      cursor === PokeballType.QUICK_BALL
      && ((monsterHouseManager.isActive()
        && monsterHouseManager.isBossPokemon(targetPokemon)
        && targetPokemon.tempSummonData.monsterHouseFirstTurn)
        || (!monsterHouseManager.isActive() && targetPokemon.tempSummonData.waveTurnCount === 1));

    if (
      targetPokemon?.isBoss()
      && targetPokemon.bossSegmentIndex >= 1
      && !targetPokemon.hasAbility(AbilityId.WONDER_GUARD, false, true)
    ) {
      /*
       * 소굴 우두머리
       * - 마스터볼: 즉시 포획 시도 가능
       * - 퀵볼: 첫 턴이면 즉시 포획 시도 가능
       */
      if (monsterHouseManager.isActive() && monsterHouseManager.isBossPokemon(targetPokemon)) {
        if (!isMasterBall && !isQuickBallBossCatch && !cardBypass) {
          this.queueShowText("battle:noPokeballStrong");
          return false;
        }
      } else if (isFinalBoss && ((!isMasterBall && !isQuickBallBossCatch && !cardBypass) || isChallengeActive)) {
        /*
         * 클래식 최종보스
         */
        this.queueShowText("battle:noPokeballForceFinalBossCatchable");
        return false;
      } else if (!isFinalBoss && !isMasterBall && !isQuickBallBossCatch && !cardBypass) {
        /*
         * 일반 보스
         */
        this.queueShowText("battle:noPokeballStrong");
        return false;
      }
    }

    globalScene.currentBattle.turnCommands[this.fieldIndex] = {
      command: Command.BALL,
      cursor,
      targets,
    };

    if (this.fieldIndex) {
      globalScene.currentBattle.turnCommands[this.fieldIndex - 1]!.skip = true;
    }

    return true;

    /*
     * 몬스터소굴 일반 개체 포획
     *
     * 아직 포획 대상이 선택되지 않았다면
     * BALL 커맨드를 확정하지 않고 먼저 대상 선택창을 연다.
     *
     * 우두머리가 실제 필드에 나온 뒤에는
     * 일반 포획 흐름을 그대로 사용한다.
     */
    if (monsterHouseManager.isActive() && targetPokemon && !monsterHouseManager.isBossPokemon(targetPokemon)) {
      const selectedPokemonId = td._monsterHouseCaptureSelectedId;

      /*
       * 아직 대상 선택 전
       */
      if (selectedPokemonId == null) {
        td._monsterHouseBallPending = {
          cursor,
          fieldIndex: this.fieldIndex,
        };

        playerPokemon.turnData.acted = false;

        delete globalScene.currentBattle.turnCommands[this.fieldIndex];

        delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

        globalScene.phaseManager.unshiftNew(
          "MonsterHouseCaptureSelectPhase",

          // 선택 완료
          (pokemonId: number) => {
            td._monsterHouseCaptureSelectedId = pokemonId;

            const pending = td._monsterHouseBallPending;

            if (!pending) {
              globalScene.phaseManager.unshiftNew("CommandPhase", this.fieldIndex);
              return;
            }

            /*
             * 새 CommandPhase에서 handleBallCommand를
             * 다시 호출하도록 표시
             */
            td._autoConfirmMonsterHouseBall = true;

            globalScene.phaseManager.unshiftNew("CommandPhase", pending.fieldIndex);
          },

          // 선택 취소
          () => {
            delete td._monsterHouseBallPending;
            delete td._monsterHouseCaptureSelectedId;
            delete td._autoConfirmMonsterHouseBall;

            playerPokemon.turnData.acted = false;

            delete globalScene.currentBattle.turnCommands[this.fieldIndex];

            delete globalScene.currentBattle.preTurnCommands[this.fieldIndex];

            globalScene.phaseManager.unshiftNew("CommandPhase", this.fieldIndex);
          },
        );

        /*
         * 현재 CommandPhase는 여기서 끝낸다.
         * 아직 BALL 커맨드는 확정되지 않았다.
         */
        this.end();
        return false;
      }

      /*
       * 대상 선택 완료 후 재진입한 경우.
       * 이제 BALL 커맨드를 최종 확정한다.
       */
      globalScene.currentBattle.turnCommands[this.fieldIndex] = {
        command: Command.BALL,
        cursor,
        targets,
        args: [selectedPokemonId],
      };

      delete td._monsterHouseBallPending;
      delete td._monsterHouseCaptureSelectedId;
      delete td._autoConfirmMonsterHouseBall;

      if (this.fieldIndex) {
        globalScene.currentBattle.turnCommands[this.fieldIndex - 1]!.skip = true;
      }

      return true;
    }

    /*
     * 일반 야생 포켓몬 / 소굴 우두머리
     */
    globalScene.currentBattle.turnCommands[this.fieldIndex] = {
      command: Command.BALL,
      cursor,
      targets,
    };

    if (this.fieldIndex) {
      globalScene.currentBattle.turnCommands[this.fieldIndex - 1]!.skip = true;
    }

    return true;
  }

  /**
   * Submethod of {@linkcode tryLeaveField} to handle the logic for effects that prevent the pokemon from leaving the field
   * due to trapping abilities or effects.
   *
   * This method queues the proper messages in the case of trapping abilities or effects.
   *
   * @returns Whether the pokemon is currently trapped
   */
  private handleTrap(): boolean {
    const playerPokemon = this.getPokemon();
    const trappedAbMessages: string[] = [];
    const isSwitch = this.isSwitch;
    if (!playerPokemon.isTrapped(trappedAbMessages, true, isSwitch)) {
      return false;
    }
    if (trappedAbMessages.length > 0) {
      if (isSwitch) {
        globalScene.ui.setMode(UiMode.MESSAGE).then(() => {
          globalScene.ui.showText(
            trappedAbMessages[0],
            null,
            () => {
              globalScene.ui.showText("", 0);
              if (isSwitch) {
                globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
              }
            },
            null,
            true,
          );
        });
      }
    } else {
      const trapTag = playerPokemon.getTag(TrappedTag);
      const fairyLockTag = globalScene.arena.getTagOnSide(ArenaTagType.FAIRY_LOCK, ArenaTagSide.PLAYER);

      if (!isSwitch) {
        globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
        globalScene.ui.setMode(UiMode.MESSAGE);
      }
      if (trapTag) {
        this.showNoEscapeText(trapTag, false);
      } else if (fairyLockTag) {
        this.showNoEscapeText(fairyLockTag, false);
      }
    }

    return true;
  }

  /**
   * Common helper method that attempts to have the pokemon leave the field.
   * Checks for trapping abilities and effects.
   *
   * @param cursor - The index of the option that the cursor is on
   * @returns Whether the pokemon is able to leave the field, indicating the command phase should end
   */
  private tryLeaveField(cursor?: number, isBatonSwitch = false, guaranteedEscape = false): boolean {
    const currentBattle = globalScene.currentBattle;

    if (isBatonSwitch || guaranteedEscape || !this.handleTrap()) {
      currentBattle.turnCommands[this.fieldIndex] = this.isSwitch
        ? {
            command: Command.POKEMON,
            cursor,
            args: [isBatonSwitch],
          }
        : {
            command: Command.RUN,
          };
      if (!this.isSwitch && this.fieldIndex) {
        currentBattle.turnCommands[this.fieldIndex - 1]!.skip = true;
      }
      return true;
    }

    return false;
  }

  /**
   * Helper method for {@linkcode handleCommand} that handles the logic when the selected command is RUN.
   *
   * @remarks
   * Checks if the player is allowed to flee, and if not, queues the appropriate message.
   *
   * The player cannot flee if:
   * - The player is in the {@linkcode BiomeId.END | End} biome
   * - The player is in a trainer battle
   * - The player is in a mystery encounter that disallows fleeing
   * - The player's pokemon is trapped by an ability or effect
   * @returns Whether the pokemon is able to leave the field, indicating the command phase should end
   */
  private handleRunCommand(): boolean {
    // A scripted monster encounter cannot be skipped, even with guaranteed escape.
    if (isImportantMysteryMonsterBattle()) {
      this.queueShowText("battle:noEscapeForce");
      return false;
    }

    if (kecleonShopManager.isTheftBattleActive()) {
      this.queueShowText("battle:noEscapeKecleon");
      return false;
    }

    if (isGuaranteedMysteryTimeEscape()) {
      return this.tryLeaveField(undefined, false, true);
    }

    const isCatchQuestTarget = this.isQuestCatchTargetBattle();

    const isHeldItemQuestTarget = this.isQuestHeldItemTargetBattle();

    if (isCatchQuestTarget || isHeldItemQuestTarget) {
      globalScene.ui.setMode(UiMode.MESSAGE);

      globalScene.ui.showText(
        isHeldItemQuestTarget ? "의뢰 물품을 두고 도망칠 수 없다!" : "의뢰 대상 포켓몬을 두고 도망칠 수 없다!",
        null,
        () => {
          globalScene.ui.showText("", 0);
          globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
        },
        null,
        true,
      );

      return false;
    }

    const { currentBattle, arena } = globalScene;
    const mysteryEncounterFleeAllowed = currentBattle.mysteryEncounter?.fleeAllowed ?? true;
    if (arena.biomeType === BiomeId.END || !mysteryEncounterFleeAllowed) {
      this.queueShowText("battle:noEscapeForce");
      return false;
    }
    if (
      currentBattle.battleType === BattleType.TRAINER
      || currentBattle.mysteryEncounter?.encounterMode === MysteryEncounterMode.TRAINER_BATTLE
    ) {
      this.queueShowText("battle:noEscapeTrainer");
      return false;
    }

    const success = this.tryLeaveField();

    return success;
  }

  private isQuestHeldItemTargetBattle(): boolean {
    const enemy = globalScene.getEnemyPokemon(false);

    if (!enemy) {
      return false;
    }

    return questManager.isActiveHeldItemQuestPokemon(enemy.id, globalScene.currentBattle.waveIndex);
  }

  /**
   * Show a message indicating that the pokemon cannot escape, and then return to the command phase.
   */
  private showNoEscapeText(tag: any, isSwitch: boolean): void {
    globalScene.ui.showText(
      tag instanceof TrappedTag && tag.isNaturalTrap
        ? "구속함정 때문에 교체하거나 도망칠 수 없다!"
        : i18next.t("battle:noEscapePokemon", {
            pokemonName:
              tag.sourceId && globalScene.getPokemonById(tag.sourceId)
                ? getPokemonNameWithAffix(globalScene.getPokemonById(tag.sourceId)!)
                : "",
            moveName: tag.getMoveName(),
            escapeVerb: i18next.t(isSwitch ? "battle:escapeVerbSwitch" : "battle:escapeVerbFlee"),
          }),
      null,
      () => {
        globalScene.ui.showText("", 0);
        if (!isSwitch) {
          globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
        }
      },
      null,
      true,
    );
  }

  // Overloads for handleCommand to provide a more specific signature for the different options
  /**
   * Process the command phase logic based on the selected command
   *
   * @param command - The kind of command to handle
   * @param cursor - The index of option that the cursor is on, or -1 if no option is selected
   * @param useMode - The mode to use for the move, if applicable. For switches, a boolean that specifies whether the switch is a Baton switch.
   * @param move - For {@linkcode Command.FIGHT}, the move to use
   * @returns Whether the command was successful
   */
  handleCommand(command: Command.FIGHT | Command.TERA, cursor: number, useMode?: MoveUseMode, move?: TurnMove): boolean;
  handleCommand(command: Command.POKEMON, cursor: number, useBaton: boolean): boolean;
  handleCommand(command: Command.BALL | Command.RUN, cursor: number): boolean;
  handleCommand(command: Command, cursor: number, useMode?: boolean | MoveUseMode, move?: TurnMove): boolean;

  public handleCommand(
    command: Command,
    cursor: number,
    useMode: boolean | MoveUseMode = false,
    move?: TurnMove,
  ): boolean {
    if (!this.isWaitingForCommand()) {
      return false;
    }
    if (!this.autoSelecting && command === Command.BALL) clearAutoCapture();
    let success = false;

    switch (command) {
      case Command.TERA:
      case Command.FIGHT:
        success = this.handleFightCommand(command, cursor, typeof useMode === "boolean" ? undefined : useMode, move);
        break;
      case Command.BALL:
        success = this.handleBallCommand(cursor);
        break;
      case Command.POKEMON:
        if (globalScene.getPlayerParty()[cursor] && isTrapPokemonSealed(globalScene.getPlayerParty()[cursor])) {
          globalScene.ui.playError();
          return false;
        }
        this.isSwitch = true;
        success = this.tryLeaveField(cursor, typeof useMode === "boolean" ? useMode : undefined);
        this.isSwitch = false;
        break;
      case Command.RUN:
        success = this.handleRunCommand();
    }

    if (success) {
      this.end();
    }

    return success;
  }

  /** 입력 가능한 현재 CommandPhase인지 확인한다 (종료 Promise 중인 경우도 제외). */
  public isWaitingForCommand(): boolean {
    return !this.ending && globalScene.phaseManager.getCurrentPhase() === this;
  }

  /** 정보 열람은 턴 명령을 등록하거나 CommandPhase를 종료하지 않는다. */
  public showRogueScanner(): boolean {
    if (!this.isWaitingForCommand()) {
      return false;
    }
    return openRogueScannerMenu(
      () => {
        if (this.isWaitingForCommand()) {
          void globalScene.ui.setMode(UiMode.COMMAND, this.fieldIndex);
        }
      },
      () => this.isWaitingForCommand(),
    );
  }

  cancel() {
    if (this.fieldIndex) {
      globalScene.phaseManager.unshiftNew("CommandPhase", 0);
      globalScene.phaseManager.unshiftNew("CommandPhase", 1);
      this.end();
    }
  }

  getFieldIndex(): number {
    return this.fieldIndex;
  }

  getPokemon(): PlayerPokemon {
    return globalScene.getPlayerField()[this.fieldIndex];
  }

  end() {
    if (!this.isWaitingForCommand()) {
      return;
    }
    this.ending = true;
    const ui = globalScene.ui;
    // BALL은 setModeWithoutClear로 COMMAND 위에 열리므로 두 UI를 순서대로 정리한다.
    const clearBall = ui.getMode() === UiMode.BALL ? ui.setMode(UiMode.COMMAND, this.fieldIndex) : Promise.resolve();
    void clearBall
      .then(() => ui.setMode(UiMode.MESSAGE))
      .then(() => {
        if (globalScene.phaseManager.getCurrentPhase() === this) {
          super.end();
        }
      });
  }
}
