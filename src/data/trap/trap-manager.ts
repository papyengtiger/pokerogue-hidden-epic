import { globalScene } from "#app/global-scene";
import type { AbilityId } from "#enums/ability-id";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { GameModes } from "#enums/game-modes";
import { SpikesTrapGrade } from "#enums/trap-category";
import { TRAP_GRADE_WEIGHTS, type TrapGrade } from "#enums/trap-grade";
import { TrapType } from "#enums/trap-type";
import type { Pokemon } from "#field/pokemon";
import { RogueRadarModifier, SynchroMachineModifier } from "#modifiers/modifier";
import { randSeedInt } from "#utils/common";
import {
  CHANGE_TRAP_TYPES,
  ChangeTrap,
  COMBAT_TRAP_TYPES,
  CombatTrap,
  ExplosionTrap,
  PokemonEffectTrap,
  SEAL_TRAP_TYPES,
  SealTrap,
  SpikesTrap,
  STATUS_TRAP_TYPES,
  StatusTrap,
  StealthRockTrap,
  type Trap,
  WarpTrap,
} from "./trap";
import { TRAP_DEFINITIONS } from "./trap-definition";
import { rollTrapReward, type TrapReward, type TrapRewardEntry, TrapRewardType } from "./trap-reward";
import type { TrapPokemonEffectSave, TrapResolvedSave } from "./trap-save-types";
import { isTrapItemBanned, isTrapItemSealed } from "./trap-seal-state";

export type TrapDetection =
  | { kind: "none" }
  | { kind: "ability"; pokemon: Pokemon; ability: AbilityId }
  | { kind: "radar" };

export class TrapManager {
  private pendingTrap: Trap | null = null;

  private pendingReward: TrapReward | null = null;

  // 현재 전투 객체에만 귀속. 보상/발견용 pendingTrap을 지워도 첫 출전 및 교체 시 적용 가능.
  private activePokemonTraps = new WeakMap<object, PokemonEffectTrap>();
  private resolvedBattles = new WeakSet<object>();
  private resolvedTraps = new WeakMap<object, TrapResolvedSave>();
  private baseRewardClaimed = false;
  private bonusRewardClaimed = false;
  private decision: "activated" | "disarmed" | undefined;

  public resetRun(): void {
    this.pendingTrap = null;
    this.pendingReward = null;
    this.activePokemonTraps = new WeakMap();
    this.resolvedBattles = new WeakSet();
    this.resolvedTraps = new WeakMap();
    this.baseRewardClaimed = false;
    this.bonusRewardClaimed = false;
    this.decision = undefined;
  }
  public isBattleResolved(): boolean {
    const b = globalScene.currentBattle;
    return !!b && this.resolvedBattles.has(b);
  }
  public exportActiveEffect(): TrapPokemonEffectSave | undefined {
    const b = globalScene.currentBattle;
    const trap = b && this.activePokemonTraps.get(b);
    return trap ? { type: trap.type, targetSide: trap.targetSide, triggeredIds: trap.exportTriggeredIds() } : undefined;
  }
  public exportResolvedTrap(): TrapResolvedSave | undefined {
    const b = globalScene.currentBattle;
    const saved = b && this.resolvedTraps.get(b);
    return saved ? { ...saved } : undefined;
  }
  public restoreResolvedBattle(resolved: boolean, data?: TrapPokemonEffectSave, result?: TrapResolvedSave): void {
    const b = globalScene.currentBattle;
    if (!b || !resolved) {
      return;
    }
    this.resolvedBattles.add(b);
    if (
      result
      && TRAP_DEFINITIONS.some(
        d =>
          d.type === result.type
          && Number.isInteger(result.variant)
          && result.variant >= 1
          && result.variant <= (d.variants?.length ?? 1),
      )
      && [ArenaTagSide.PLAYER, ArenaTagSide.ENEMY, ArenaTagSide.BOTH].includes(result.targetSide)
      && (result.decision === "activated" || result.decision === "disarmed")
    ) {
      this.resolvedTraps.set(b, { ...result });
    }
    if (
      !data
      || !Array.isArray(data.triggeredIds)
      || ![ArenaTagSide.PLAYER, ArenaTagSide.ENEMY, ArenaTagSide.BOTH].includes(data.targetSide)
    ) {
      return;
    }
    const status = STATUS_TRAP_TYPES.find(type => type === data.type);
    const combat = COMBAT_TRAP_TYPES.find(type => type === data.type);
    const trap =
      status !== undefined
        ? new StatusTrap(data.targetSide, status)
        : combat !== undefined
          ? new CombatTrap(data.targetSide, combat)
          : undefined;
    if (trap) {
      trap.importTriggeredIds(data.triggeredIds);
      this.activePokemonTraps.set(b, trap);
    }
  }

  public applyActivePokemonTrap(pokemon: Pokemon): boolean {
    const battle = globalScene.currentBattle;
    if (!battle || !pokemon.isOnField()) {
      return false;
    }
    return this.activePokemonTraps.get(battle)?.applyToPokemon(pokemon) ?? false;
  }

  /** 이전 패치/기존 호출부 호환. */
  public applyActiveStatusTrap(pokemon: Pokemon): boolean {
    return this.applyActivePokemonTrap(pokemon);
  }

  public clearActivePokemonTrap(): void {
    const battle = globalScene.currentBattle;
    if (battle) {
      this.activePokemonTraps.delete(battle);
    }
  }

  private async activateTrap(trap: Trap): Promise<void> {
    const battle = globalScene.currentBattle;
    await trap.apply();
    if (battle && globalScene.currentBattle === battle && trap instanceof PokemonEffectTrap) {
      this.activePokemonTraps.set(battle, trap);
    }
  }

  /**
   * 함정이 어느 진영에 작동할지 결정
   * PLAYER 40% / ENEMY 40% / BOTH 20%
   */
  private rollTargetSide(): ArenaTagSide {
    const roll = randSeedInt(100);

    if (roll < 40) {
      return ArenaTagSide.PLAYER;
    }

    if (roll < 80) {
      return ArenaTagSide.ENEMY;
    }

    return ArenaTagSide.BOTH;
  }

  private rollSpikesGrade(): SpikesTrapGrade {
    switch (randSeedInt(3)) {
      case 0:
        return SpikesTrapGrade.GRADE_1;

      case 1:
        return SpikesTrapGrade.GRADE_2;

      default:
        return SpikesTrapGrade.GRADE_3;
    }
  }

  /** 효과 구현이 완료된 함정만 등록합니다. 미구현 ID는 추첨하지 않습니다. */
  private getTrapFactories(): ReadonlyMap<TrapType, (side: ArenaTagSide) => Trap> {
    const factories = new Map<TrapType, (side: ArenaTagSide) => Trap>([
      [TrapType.STEALTH_ROCK, side => new StealthRockTrap(side)],
      [TrapType.SPIKES, side => new SpikesTrap(side, this.rollSpikesGrade())],
      [TrapType.EXPLOSION, side => new ExplosionTrap(side)],
      [TrapType.BIG_EXPLOSION, side => new ExplosionTrap(side, TrapType.BIG_EXPLOSION)],
    ]);
    for (const type of STATUS_TRAP_TYPES) {
      factories.set(type, side => new StatusTrap(side, type));
    }
    for (const type of COMBAT_TRAP_TYPES) {
      factories.set(type, side => new CombatTrap(side, type));
    }
    for (const type of SEAL_TRAP_TYPES) {
      factories.set(
        type,
        side =>
          new SealTrap(
            type === TrapType.SHOP_SEAL ? ArenaTagSide.PLAYER : side,
            type,
            type === TrapType.ABILITY_SEAL ? randSeedInt(3) + 1 : 1,
          ),
      );
    }
    for (const type of CHANGE_TRAP_TYPES) {
      factories.set(
        type,
        side => new ChangeTrap(side, type, type === TrapType.MOVE_RANDOMIZE ? 1 : randSeedInt(3) + 1),
      );
    }
    return factories;
  }

  /** 현재 사용 가능한 등급의 가중치만 정규화한 뒤 종류를 균등 추첨합니다. */
  private rollTrapType(side: ArenaTagSide): Trap | null {
    const factories = this.getTrapFactories();
    // 워프는 세계 경로를 바꾸므로 적 전용 판정에서는 등장하지 않습니다.
    // 양측 판정에서는 플레이어용 워프로 표기합니다.
    const warp = new WarpTrap(ArenaTagSide.PLAYER);
    const warpAllowed = side !== ArenaTagSide.ENEMY && warp.canTrigger();
    const enabled = TRAP_DEFINITIONS.filter(
      definition =>
        (factories.has(definition.type) && (definition.type !== TrapType.SHOP_SEAL || side !== ArenaTagSide.ENEMY))
        || (definition.type === TrapType.TELEPORT && warpAllowed),
    );
    const grades = [...new Set(enabled.map(definition => definition.grade))];
    const total = grades.reduce((sum, grade) => sum + TRAP_GRADE_WEIGHTS[grade], 0);
    if (total <= 0) {
      return null;
    }

    // 단일 등급만 활성화된 동안은 기존 시드 소비 순서를 유지합니다.
    let selectedGrade: TrapGrade | undefined = grades[0];
    if (grades.length > 1) {
      let roll = randSeedInt(total);
      selectedGrade = undefined;
      for (const grade of grades) {
        roll -= TRAP_GRADE_WEIGHTS[grade];
        if (roll < 0) {
          selectedGrade = grade;
          break;
        }
      }
    }
    const candidates = enabled.filter(definition => definition.grade === selectedGrade);
    if (candidates.length === 0) {
      return null;
    }
    const selected = candidates[randSeedInt(candidates.length)];
    return selected.type === TrapType.TELEPORT ? warp : (factories.get(selected.type)?.(side) ?? null);
  }

  public getBaseRewards(): TrapRewardEntry[] {
    return this.pendingReward?.baseRewards ?? [];
  }

  public getDisarmBonuses(): TrapRewardEntry[] {
    return this.pendingReward?.disarmBonuses ?? [];
  }

  public prepareBattleTrap(): Trap | null {
    if (this.isBattleResolved()) {
      return null;
    }
    if (this.pendingTrap) {
      return this.pendingTrap;
    }
    this.pendingTrap = null;
    this.pendingReward = null;
    this.baseRewardClaimed = false;
    this.bonusRewardClaimed = false;
    this.decision = undefined;

    const trap = this.tryTriggerTrap();

    if (!trap) {
      this.clearPendingTrap();
      return null;
    }

    // 이미 같은 함정이 필드에 복원되어 있다면
    // 다시 설치하지 않는다.
    if (!trap.canTrigger()) {
      this.clearPendingTrap();
      return null;
    }

    this.pendingTrap = trap;
    this.pendingReward = rollTrapReward(trap);
    // The identity is registered only when revealed, not at hidden preparation.

    return trap;
  }

  /** Radar takes precedence. Living, eligible player party members can detect before first summon. */
  public getDetection(): TrapDetection {
    if (!this.pendingTrap?.canBeDetected()) {
      return { kind: "none" };
    }
    if (
      !isTrapItemBanned(true)
      && globalScene.getModifiers(RogueRadarModifier).some(item => item.stackCount > 0 && !isTrapItemSealed(item))
    ) {
      return { kind: "radar" };
    }
    for (const pokemon of globalScene.getPlayerParty()) {
      if (!pokemon?.isAllowedInBattle() || pokemon.isFainted()) {
        continue;
      }
      // Use the shared attribute check (including ability suppression and Distorted World).
      if (!pokemon.hasAbilityWithAttr("TrapDetectionAbAttr")) {
        continue;
      }
      // Resolve the exact active ability for the existing detection message.
      const ability = pokemon.getAbility();
      if (ability.hasAttr("TrapDetectionAbAttr") && pokemon.canApplyAbility(false)) {
        return { kind: "ability", pokemon, ability: ability.id };
      }
      if (pokemon.hasPassive()) {
        const passive = pokemon.getPassiveAbility();
        if (passive.hasAttr("TrapDetectionAbAttr") && pokemon.canApplyAbility(true)) {
          return { kind: "ability", pokemon, ability: passive.id };
        }
      }
    }
    return { kind: "none" };
  }

  private getUsableMachines(): SynchroMachineModifier[] {
    if (isTrapItemBanned(true)) {
      return [];
    }
    return globalScene
      .getModifiers(SynchroMachineModifier)
      .filter(item => item.stackCount > 0 && !isTrapItemSealed(item));
  }

  public getSynchroMachineCount(): number {
    return this.getUsableMachines().reduce((sum, item) => sum + item.stackCount, 0);
  }

  public canDisarmPreparedTrap(): boolean {
    return (
      !!this.pendingTrap?.canBePrevented()
      && !this.decision
      && this.getDetection().kind !== "none"
      && this.getSynchroMachineCount() > 0
    );
  }

  public revealPreparedTrap(): void {
    const trap = this.pendingTrap;
    if (trap) {
      globalScene.gameData.recordTrapDexEvent(trap.type, trap.variant, "discovered");
    }
  }

  public getPendingTrap(): Trap | null {
    return this.pendingTrap;
  }

  public getPendingReward(): TrapReward | null {
    return this.pendingReward;
  }

  public async activatePreparedTrap(): Promise<boolean> {
    if (!this.pendingTrap || this.decision) {
      return false;
    }
    const trap = this.pendingTrap;
    this.decision = "activated";
    this.revealPreparedTrap();
    await this.activateTrap(trap);
    globalScene.gameData.recordTrapDexEvent(trap.type, trap.variant, "activated");

    return true;
  }

  private getTrapChance(): number {
    const waveIndex = globalScene.currentBattle?.waveIndex ?? 0;

    const modeId = globalScene.gameMode.modeId;

    switch (modeId) {
      // 데일리: 20층부터 시작
      // 10층마다 2.5% 증가
      // 최대 12.5%
      case GameModes.DAILY:
        if (waveIndex < 20) {
          return 0;
        }

        return Math.min(5 + Math.floor((waveIndex - 20) / 10) * 2.5, 12.5);

      // 주간: 50층부터 시작
      // 25층마다 2.5% 증가
      // 최대 15%
      case GameModes.WEEKLY:
        if (waveIndex < 50) {
          return 0;
        }

        return Math.min(5 + Math.floor((waveIndex - 50) / 25) * 2.5, 15);

      // 월간: 50층부터 시작
      // 25층마다 2.5% 증가
      // 최대 20%
      case GameModes.MONTHLY:
        if (waveIndex < 50) {
          return 0;
        }

        return Math.min(5 + Math.floor((waveIndex - 50) / 25) * 2.5, 20);

      // 클래식: 50층부터 시작
      // 50층마다 2.5% 증가
      // 최대 12.5%
      case GameModes.CLASSIC:
        if (waveIndex < 50) {
          return 0;
        }

        return Math.min(5 + Math.floor((waveIndex - 50) / 50) * 2.5, 12.5);

      // 그 외 모드:
      // 50층 이전에는 등장하지 않고
      // 50층부터 기본 5%
      default:
        if (waveIndex < 50) {
          return 0;
        }

        return 5;
    }
  }

  public tryTriggerTrap(): Trap | null {
    // 1. 현재 층/모드에 따른 함정 발생 확률 계산
    const trapChance = this.getTrapChance();

    // 함정이 등장하지 않는 층
    if (trapChance <= 0) {
      return null;
    }

    // 2. 함정 발생 판정
    // 0.1% 단위로 계산하여 2.5%, 7.5% 등도 처리
    const roll = randSeedInt(1000);

    if (roll >= trapChance * 10) {
      return null;
    }

    // 3. 대상 진영 판정
    const side = this.rollTargetSide();

    // 4. 함정 종류 판정
    return this.rollTrapType(side);
  }

  public async setupBattleTraps(): Promise<Trap | null> {
    const trap = this.prepareBattleTrap();
    if (trap) {
      await this.activatePreparedTrap();
    }
    return trap;
  }

  public applyPendingTrap(pokemon: Pokemon): boolean {
    if (!this.pendingTrap || this.decision !== "activated") {
      return false;
    }
    return this.pendingTrap.applyToPokemon(pokemon);
  }

  public tryDisarmPreparedTrap(): boolean {
    const trap = this.pendingTrap;
    if (!trap || !this.canDisarmPreparedTrap()) {
      return false;
    }
    const machine = this.getUsableMachines()[0];
    if (!machine) {
      return false;
    }
    // Last stack: remove the actual inventory object. Otherwise spend exactly one real stack.
    if (machine.stackCount === 1) {
      if (!globalScene.removeModifier(machine)) {
        return false;
      }
    } else {
      machine.stackCount--;
    }
    this.decision = "disarmed";
    this.revealPreparedTrap();
    globalScene.gameData.recordTrapDexEvent(trap.type, trap.variant, "disarmed");
    globalScene.ui?.refreshModifierIcons?.();
    console.log("[TRAP_DISARM]", {
      trapType: this.pendingTrap.type,
      success: true,
    });

    return true;
  }

  public async grantBaseReward(): Promise<void> {
    // 기본 보상도 싱크로머신 해체 성공 시에만 지급합니다.
    if (this.baseRewardClaimed || this.decision !== "disarmed") {
      return;
    }
    this.baseRewardClaimed = true;
    const rewards = this.pendingReward?.baseRewards;

    if (!rewards) {
      return;
    }

    for (const reward of rewards) {
      // 구버전 또는 잘못 구성된 기본 보상에도 도구 지급을 허용하지 않는다.
      if (reward.type !== TrapRewardType.ITEM) {
        await this.grantReward(reward);
      }
    }
  }

  public async grantDisarmBonus(): Promise<void> {
    if (this.bonusRewardClaimed || this.decision !== "disarmed") {
      return;
    }
    this.bonusRewardClaimed = true;
    const rewards = this.pendingReward?.disarmBonuses;

    if (!rewards) {
      return;
    }

    let itemQueued = false;
    for (const reward of rewards) {
      if (reward.type === TrapRewardType.ITEM) {
        // 잘못 구성된 보상에 도구가 여러 개 있어도 유효한 첫 도구만 지급한다.
        if (itemQueued || !reward.item) {
          continue;
        }
        itemQueued = true;
      }
      await this.grantReward(reward);
    }
  }

  private async grantReward(reward: TrapRewardEntry): Promise<void> {
    // 다른 호출 경로가 추가되더라도 작동/미결정 상태에는 모든 함정 보상 차단.
    if (this.decision !== "disarmed") {
      return;
    }
    console.log("[TRAP_REWARD_GRANT_START]", {
      trapSide: this.pendingTrap?.targetSide,
      trapType: this.pendingTrap?.type,
      rewardType: reward.type,
      amount: reward.amount,
      itemTier: reward.itemTier,
    });

    switch (reward.type) {
      case TrapRewardType.MONEY:
        globalScene.addMoney(reward.amount);
        break;

      case TrapRewardType.ROGUE_POINT:
        globalScene.gameData.addRoguePoints(reward.amount);
        globalScene.updateroguePointText();
        break;

      case TrapRewardType.ITEM:
        if (this.decision === "disarmed") {
          this.grantItemReward(reward);
        }
        break;

      case TrapRewardType.EXP:
        this.grantExpReward(reward.amount);
        break;
    }

    console.log("[TRAP_REWARD_GRANT_END]", {
      trapSide: this.pendingTrap?.targetSide,
      rewardType: reward.type,
    });
  }

  private grantItemReward(reward: TrapRewardEntry): void {
    const item = reward.item;

    if (!item) {
      console.warn("[TRAP_REWARD_ITEM_MISSING]", {
        tier: reward.itemTier,
      });
      return;
    }

    console.log("[TRAP_REWARD_ITEM_GRANTED]", {
      tier: reward.itemTier,
      itemId: item.type.id,
      itemName: item.type.name,
    });

    globalScene.phaseManager.unshiftNew("SelectModifierPhase", 0, undefined, {
      guaranteedModifierTypeOptions: [item],
      fillRemaining: false,
      rerollMultiplier: -1,
    });
  }

  private grantExpReward(amount: number): void {
    const party = globalScene.getPlayerParty().filter(pokemon => pokemon.isAllowedInBattle());

    if (party.length === 0) {
      return;
    }

    const participantIds = new Set(party.map(pokemon => pokemon.id));

    globalScene.phaseManager.unshiftNew("PartyExpPhase", amount, false, participantIds);

    console.log("[TRAP_REWARD_EXP]", {
      amount,
      participants: [...participantIds],
    });
  }

  public clearPendingTrap(): void {
    const battle = globalScene.currentBattle;
    if (battle) {
      this.resolvedBattles.add(battle);
      const trap = this.pendingTrap;
      if (trap && this.decision) {
        this.resolvedTraps.set(battle, {
          type: trap.type,
          variant: trap.variant,
          targetSide: trap.targetSide,
          decision: this.decision,
        });
      }
    }
    this.pendingTrap = null;
    this.pendingReward = null;
  }
}

export const trapManager = new TrapManager();
