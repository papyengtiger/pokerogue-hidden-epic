import { globalScene } from "#app/global-scene";
import { isNewShopOrHouseBlocked, isMysteryEncounterOnWave } from "#data/side-event-wave-protection";
import { isGenesisStoryWave } from "#data/genesis/genesis-battles";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { getMarkTier } from "#data/mark";
import { pokemonFormChanges, type SpeciesFormChange } from "#data/pokemon-forms";
import { isTheOtherLeagueWave } from "#data/theother/theother-league-waves";
import { BiomeId } from "#enums/biome-id";
import { GameModes } from "#enums/game-modes";
import { MarkId } from "#enums/mark-id";
import { MarkTier } from "#enums/mark-tier";
import { ModifierPoolType } from "#enums/modifier-pool-type";
import type { PokemonHeldItemModifier } from "#modifiers/modifier";
import {
  getEnemyModifierTypesForWave,
  type PokemonHeldItemModifierType,
  regenerateModifierPoolThresholds,
} from "#modifiers/modifier-type";

export enum MonsterHouseRank {
  RANK_1 = 1,
  RANK_2,
  RANK_3,
  RANK_4,
  RANK_5,
}

export interface MonsterHouseSpawnContext {
  waveIndex: number;
  forceSpawn?: boolean;
}

export interface MonsterHouseSaveData {
  active: boolean;
  waveIndex: number | null;

  rank: MonsterHouseRank;

  totalEnemies: number;
  defeatedEnemies: number;
  capturedEnemies: number;
  /** Members that fled after the boss was caught; not captures or defeats. */
  dispersedEnemies?: number;
  /** Optional for older sessions. Defeated, captured and dispersed member IDs. */
  processedEnemyIds?: number[];

  bossIndex: number | null;
  bossReleased: boolean;
  /** True only after an actual successful capture of the leader. */
  bossCaptured?: boolean;

  bossPokemonId: number | null;

  heldItemsGranted: boolean;

  /** 도망으로 소굴을 포기했는지 */
  escaped?: boolean;

  /** 소탕 보상을 이미 지급했는지 */
  clearRewardGranted?: boolean;

  showcaseLeftIndex?: number | null;
  showcaseCenterIndex?: number | null;
  showcaseRightIndex?: number | null;
}

export class MonsterHouseManager {
  private active = false;
  private waveIndex: number | null = null;

  // Runtime-only reservation: clearing manager state or moving to a new run
  // cannot accidentally carry the lock into a different battle/floor.
  private readonly mysteryGateReservations = new WeakMap<object, number>();

  private baseSpawnChance = 1;
  private readonly maxSpawnChance = 5;
  private readonly spawnChanceIncrease = 1;

  private currentSpawnChance = this.baseSpawnChance;

  // 소굴 구성
  private totalEnemies = 0;
  private defeatedEnemies = 0;
  private capturedEnemies = 0;
  private dispersedEnemies = 0;
  private processedEnemyIds = new Set<number>();

  private showcaseLeftIndex: number | null = null;
  private showcaseCenterIndex: number | null = null;
  private showcaseRightIndex: number | null = null;

  // 우두머리
  private bossIndex: number | null = null;
  private bossReleased = false;
  private bossCaptured = false;

  private spreadAttackResolving = false;
  private fieldRecoveryAttempted = false;

  // 몬스터소굴 생성 당시의 전체 멤버.
  // enemyParty의 순서가 SwitchSummonPhase에서 바뀌어도
  // 소굴 구성 자체는 이 배열을 기준으로 추적한다.
  private members: any[] = [];
  private bossPokemonId: number | null = null;

  private rank: MonsterHouseRank = MonsterHouseRank.RANK_1;

  private heldItemsGranted = false;

  private escaped = false;
  private clearRewardGranted = false;

  public reset(): void {
    this.active = false;
    this.waveIndex = null;

    this.totalEnemies = 0;
    this.defeatedEnemies = 0;
    this.capturedEnemies = 0;
    this.dispersedEnemies = 0;
    this.processedEnemyIds.clear();

    this.showcaseLeftIndex = null;
    this.showcaseCenterIndex = null;
    this.showcaseRightIndex = null;

    this.bossIndex = null;
    this.bossReleased = false;
    this.bossCaptured = false;

    this.spreadAttackResolving = false;
    this.fieldRecoveryAttempted = false;

    this.members = [];
    this.bossPokemonId = null;

    this.rank = MonsterHouseRank.RANK_1;

    this.heldItemsGranted = false;
    this.escaped = false;
    this.clearRewardGranted = false;
  }

  public getSaveData(): MonsterHouseSaveData {
    return {
      active: this.active,
      waveIndex: this.waveIndex,

      totalEnemies: this.totalEnemies,
      defeatedEnemies: this.defeatedEnemies,
      capturedEnemies: this.capturedEnemies,
      dispersedEnemies: this.dispersedEnemies,
      processedEnemyIds: [...this.processedEnemyIds],

      bossIndex: this.bossIndex,
      bossReleased: this.bossReleased,
      bossCaptured: this.bossCaptured,

      bossPokemonId: this.bossPokemonId,

      rank: this.rank,

      heldItemsGranted: this.heldItemsGranted,

      escaped: this.escaped,

      clearRewardGranted: this.clearRewardGranted,

      showcaseLeftIndex: this.showcaseLeftIndex,

      showcaseCenterIndex: this.showcaseCenterIndex,

      showcaseRightIndex: this.showcaseRightIndex,
    };
  }

  public getBossPokemonId(): number | null {
    return this.bossPokemonId;
  }

  public restore(data: MonsterHouseSaveData, members: any[]): void {
    // 이전 버전의 저장 데이터도 클래식 180층 이후 구간에서는 소굴을 복구하지 않는다.
    if (data.waveIndex !== null && isNewShopOrHouseBlocked(data.waveIndex)) {
      console.warn("[MONSTER_HOUSE_RESTORE_BLOCKED_CLASSIC_FINAL_WAVES]", { wave: data.waveIndex });
      this.reset();
      this.syncBattleState();
      return;
    }

    this.active = data.active;
    this.waveIndex = data.waveIndex;
    if (this.active && this.waveIndex !== null) {
      kecleonShopManager.recordMonsterHouseSpawn(this.waveIndex);
    }

    this.totalEnemies = data.totalEnemies;
    this.defeatedEnemies = data.defeatedEnemies;
    this.capturedEnemies = data.capturedEnemies;
    this.dispersedEnemies = data.dispersedEnemies ?? 0;

    this.bossIndex = data.bossIndex;
    this.bossCaptured = data.bossCaptured ?? false;
    this.bossReleased = data.bossReleased || this.bossCaptured;

    this.spreadAttackResolving = false;
    this.fieldRecoveryAttempted = false;

    this.members = [...members];
    this.bossPokemonId =
      data.bossPokemonId
      ?? (data.defeatedEnemies === 0 && data.capturedEnemies === 0 && data.bossIndex !== null
        ? (members[data.bossIndex]?.id ?? null)
        : null);
    // Old saves do not identify individual captures/defeats. Preserve the capture
    // total, and infer processed IDs from the persisted, fainted roster.
    const dead = this.members.filter(p => p?.isFainted());
    this.processedEnemyIds = new Set(data.processedEnemyIds ?? dead.map(p => p.id));
    if (!this.bossReleased && this.bossPokemonId !== null) {
      const boss = this.members.find(p => this.isBossPokemon(p));
      if (boss?.isFainted()) {
        boss.hp = boss.getMaxHp();
        boss.status = null;
        if (this.processedEnemyIds.delete(boss.id) && data.processedEnemyIds) {
          this.defeatedEnemies = Math.max(0, this.defeatedEnemies - 1);
        }
        console.warn("[MONSTER_HOUSE_RESTORE_LOCKED_BOSS]", { id: boss.id });
      }
    }
    if (this.members.length === this.totalEnemies) {
      const processed = this.processedEnemyIds.size;
      this.dispersedEnemies = Math.min(this.dispersedEnemies, processed);
      this.capturedEnemies = Math.min(this.capturedEnemies, processed - this.dispersedEnemies);
      this.defeatedEnemies = processed - this.capturedEnemies - this.dispersedEnemies;
    }

    this.rank = data.rank ?? MonsterHouseRank.RANK_1;

    this.heldItemsGranted =
      data.heldItemsGranted ?? members.some(pokemon => (pokemon?.getHeldItems?.().length ?? 0) > 0);

    this.escaped = data.escaped ?? false;

    this.clearRewardGranted = data.clearRewardGranted ?? false;

    this.showcaseLeftIndex = data.showcaseLeftIndex ?? null;

    this.showcaseCenterIndex = data.showcaseCenterIndex ?? null;

    this.showcaseRightIndex = data.showcaseRightIndex ?? null;

    if (this.canReleaseBoss()) {
      this.releaseBoss();
    }

    console.log("[MONSTER_HOUSE_RESTORE]", {
      waveIndex: this.waveIndex,
      totalEnemies: this.totalEnemies,
      defeatedEnemies: this.defeatedEnemies,
      capturedEnemies: this.capturedEnemies,
      dispersedEnemies: this.dispersedEnemies,
      bossReleased: this.bossReleased,
      bossPokemonId: this.bossPokemonId,
      members: this.members.length,
      showcase: {
        left: this.showcaseLeftIndex,
        center: this.showcaseCenterIndex,
        right: this.showcaseRightIndex,
      },
    });
  }

  public getMaxAttackersPerTurn(): number {
    switch (this.rank) {
      case MonsterHouseRank.RANK_1:
        return 2;

      case MonsterHouseRank.RANK_2:
      case MonsterHouseRank.RANK_3:
        return 3;

      case MonsterHouseRank.RANK_4:
        return 4;

      case MonsterHouseRank.RANK_5:
        return 5;

      default:
        return 1;
    }
  }

  private getMinimumSpawnWave(): number {
    switch (globalScene.gameMode.modeId) {
      case GameModes.DAILY:
        return 31;

      case GameModes.WEEKLY:
        return 91;

      case GameModes.MONTHLY:
        return 101;

      default:
        return 101;
    }
  }

  public getRank(): MonsterHouseRank {
    return this.rank;
  }

  public beginSpreadAttack(): void {
    if (!this.active) {
      return;
    }

    this.spreadAttackResolving = true;

    console.log("[MONSTER_HOUSE_SPREAD_BEGIN]", {
      waveIndex: this.waveIndex,
      remaining: this.getRemainingEnemies(),
    });
  }

  public endSpreadAttack(): void {
    if (!this.spreadAttackResolving) {
      return;
    }

    this.spreadAttackResolving = false;

    console.log("[MONSTER_HOUSE_SPREAD_END]", {
      waveIndex: this.waveIndex,
      remaining: this.getRemainingEnemies(),
    });
  }

  public isSpreadAttackResolving(): boolean {
    return this.active && this.spreadAttackResolving;
  }

  public setBaseSpawnChance(chance: number): void {
    this.baseSpawnChance = Math.max(0, Math.min(100, chance));

    this.currentSpawnChance = Math.max(this.baseSpawnChance, Math.min(this.maxSpawnChance, this.currentSpawnChance));
  }

  private async trySetBossEnhancedForm(boss: any): Promise<void> {
    if (boss?.species?.forms?.length === 0) {
      return;
    }

    const currentForm = boss.getSpeciesForm?.();

    if (!currentForm) {
      return;
    }

    const currentTotal = currentForm.getBaseStatTotal();

    const formChanges: SpeciesFormChange[] = pokemonFormChanges[boss.species.speciesId] ?? [];

    const candidates = formChanges.filter(formChange => {
      const targetForm = boss.species.forms.find((form: any) => form.formKey === formChange.formKey);

      if (!targetForm) {
        return false;
      }

      // 현재 폼과 동일한 폼 제외
      if (targetForm.formKey === currentForm.formKey) {
        return false;
      }

      // ★ 실제 종족값 총합이 더 높은 폼만
      return targetForm.getBaseStatTotal() > currentTotal;
    });

    if (candidates.length === 0) {
      console.log("[MONSTER_HOUSE_BOSS_FORM_NONE]", {
        pokemon: boss.name,
        formKey: currentForm.formKey,
        baseTotal: currentTotal,
      });

      return;
    }

    const selected = candidates[globalScene.currentBattle.randSeedInt(candidates.length)];

    console.log("[MONSTER_HOUSE_BOSS_FORM_SELECTED]", {
      pokemon: boss.name,
      from: currentForm.formKey,
      to: selected.formKey,
      candidates: candidates.map(change => change.formKey),
    });

    await boss.changeForm(selected);

    console.log("[MONSTER_HOUSE_BOSS_FORM_CHANGED]", {
      pokemon: boss.name,
      formIndex: boss.formIndex,
      formKey: boss.getSpeciesForm?.()?.formKey,
      baseTotal: boss.getSpeciesForm?.()?.getBaseStatTotal?.(),
    });
  }

  /**
   * 소굴 개체 한 마리에게 소지품을 실제로 등록한다.
   */
  private giveHeldItem(pokemon: any, modifierType: PokemonHeldItemModifierType, stackCount = 1): void {
    if (!pokemon || !modifierType) {
      return;
    }

    const modifier = modifierType.newModifier(pokemon) as PokemonHeldItemModifier;

    if (!modifier) {
      return;
    }

    modifier.pokemonId = pokemon.id;
    modifier.stackCount = Math.min(stackCount, modifier.getMaxStackCount());

    globalScene.addEnemyModifier(modifier, true, true);
  }

  /**
   * 일반 소굴 개체의 소지품 개수를 결정한다.
   *
   * 0개: 75%
   * 1개: 20%
   * 2개: 5%
   */
  private rollNormalHeldItemCount(): number {
    const roll = globalScene.currentBattle.randSeedInt(100);

    if (roll < 75) {
      return 0;
    }

    if (roll < 95) {
      return 1;
    }

    return 2;
  }

  /**
   * 우두머리는 소굴 등급에 따라 더 많은 소지품을 가진다.
   */
  private rollBossHeldItemCount(): number {
    switch (this.rank) {
      case MonsterHouseRank.RANK_1:
        return 1;

      case MonsterHouseRank.RANK_2:
        return 1 + globalScene.currentBattle.randSeedInt(2);

      case MonsterHouseRank.RANK_3:
        return 2;

      case MonsterHouseRank.RANK_4:
        return 2 + globalScene.currentBattle.randSeedInt(2);

      case MonsterHouseRank.RANK_5:
        return 3;

      default:
        return 1;
    }
  }

  /**
   * 우두머리 도구의 등급 상승 확률.
   *
   * 0: 승급 없음
   * 8: 1/8
   * 4: 1/4
   * 2: 1/2
   * 1: 확정
   */
  private getBossItemUpgradeChance(): number {
    switch (this.rank) {
      case MonsterHouseRank.RANK_1:
        return 0;

      case MonsterHouseRank.RANK_2:
        return 8;

      case MonsterHouseRank.RANK_3:
        return 4;

      case MonsterHouseRank.RANK_4:
        return 2;

      case MonsterHouseRank.RANK_5:
        return 1;

      default:
        return 0;
    }
  }

  /**
   * 특정 소굴 개체에게 야생 도구 풀 기반 아이템을 지급한다.
   */
  private giveRandomHeldItems(pokemon: any, itemCount: number, upgradeChance = 0): void {
    if (!pokemon || itemCount <= 0) {
      return;
    }

    const wave = this.waveIndex ?? globalScene.currentBattle.waveIndex;

    const itemTypes = getEnemyModifierTypesForWave(wave, itemCount, [pokemon], ModifierPoolType.WILD, upgradeChance);

    for (const type of itemTypes) {
      if (!type) {
        continue;
      }

      this.giveHeldItem(pokemon, type);
    }
  }

  /**
   * 소굴 전체 개체에게 소지품을 배분한다.
   */
  private giveMonsterHouseHeldItems(): void {
    if (this.heldItemsGranted || this.members.length === 0) {
      return;
    }

    this.heldItemsGranted = true;

    // 조건부 아이템이 소굴 전체 멤버를 검사할 수 있게
    // 멤버가 모두 생성된 뒤 threshold를 준비한다.
    regenerateModifierPoolThresholds(this.members, ModifierPoolType.WILD);

    for (const pokemon of this.members) {
      if (!pokemon) {
        continue;
      }

      const isBoss = this.isBossPokemon(pokemon);

      const itemCount = isBoss ? this.rollBossHeldItemCount() : this.rollNormalHeldItemCount();

      const upgradeChance = isBoss ? this.getBossItemUpgradeChance() : 0;

      this.giveRandomHeldItems(pokemon, itemCount, upgradeChance);
    }

    // 모든 적 modifier를 등록한 다음 한 번만 갱신한다.
    void globalScene.updateModifiers(false, true);

    console.log("[MONSTER_HOUSE_HELD_ITEMS_GRANTED]", {
      rank: this.rank,
      members: this.members.map(pokemon => ({
        id: pokemon.id,
        name: pokemon.name,
        boss: this.isBossPokemon(pokemon),
        heldItems:
          pokemon.getHeldItems?.().map((modifier: PokemonHeldItemModifier) => ({
            id: modifier.type.id,
            name: modifier.type.getSafeName(),
            stackCount: modifier.stackCount,
          })) ?? [],
      })),
    });
  }

  private syncBattleState(): void {
    const battle = globalScene.currentBattle as any;

    if (!battle) {
      return;
    }

    battle.monsterHouse = this.active ? this.getSaveData() : undefined;
  }

  public setShowcaseIndices(left: number, center: number, right: number): void {
    this.showcaseLeftIndex = left;
    this.showcaseCenterIndex = center;
    this.showcaseRightIndex = right;
  }

  public getShowcaseIndices(): {
    left: number | null;
    center: number | null;
    right: number | null;
  } {
    return {
      left: this.showcaseLeftIndex,
      center: this.showcaseCenterIndex,
      right: this.showcaseRightIndex,
    };
  }

  public getBaseSpawnChance(): number {
    return this.baseSpawnChance;
  }

  private getPartyMarkEncounterBonus(): number {
    const party = globalScene.getPlayerParty?.() ?? [];

    let bonus = 0;

    for (const pokemon of party) {
      if (!pokemon || pokemon.mark === MarkId.NONE) {
        continue;
      }

      switch (getMarkTier(pokemon.mark)) {
        case MarkTier.COMMON:
          bonus += 1;
          break;

        case MarkTier.RARE:
          bonus += 2;
          break;

        case MarkTier.ROGUE:
          bonus += 3;
          break;

        case MarkTier.EPIC:
          bonus += 4;
          break;

        case MarkTier.LEGENDARY:
          bonus += 5;
          break;

        // 미스터리/특수 증표는 일반 희귀도와 별개
        case MarkTier.MYSTERY:
        case MarkTier.SPECIAL:
        default:
          break;
      }
    }

    // 파티 전체 증표 보너스 상한
    return Math.min(15, bonus);
  }

  /** A mystery-gate offer reserves its current floor, regardless of the choice. */
  public isMysteryGateReserved(waveIndex: number): boolean {
    const battle = globalScene.currentBattle;
    return !!battle && this.mysteryGateReservations.get(battle) === waveIndex;
  }

  public reserveMysteryGateWave(waveIndex: number): void {
    const battle = globalScene.currentBattle;
    if (!battle || battle.waveIndex !== waveIndex) {
      return;
    }

    this.mysteryGateReservations.set(battle, waveIndex);
    // The gate is reserved before enemy creation, so a conflicting late house
    // is not a live battle and must not create a second roster.
    if (this.active) {
      console.warn("[MONSTER_HOUSE_REMOVED_BY_MYSTERY_GATE]", { wave: waveIndex });
      this.reset();
    }
    this.syncBattleState();
  }

  public checkSpawn(context: MonsterHouseSpawnContext): boolean {
    if (isMysteryEncounterOnWave(context.waveIndex)
      || kecleonShopManager.isTheftChaseWave(context.waveIndex)
      || (kecleonShopManager.hasShop() && kecleonShopManager.getGeneratedWave() === context.waveIndex)) {
      if (this.active) this.reset();
      this.syncBattleState();
      return false;
    }
    if (isNewShopOrHouseBlocked(context.waveIndex)) {
      if (this.active) this.reset();
      this.syncBattleState();
      return false;
    }
    if (this.isMysteryGateReserved(context.waveIndex) || mysteryTimeManager.blocksOtherEvents(context.waveIndex)) {
      this.reserveMysteryGateWave(context.waveIndex);
      console.log("[MONSTER_HOUSE_BLOCKED_BY_MYSTERY_GATE]", { wave: context.waveIndex });
      return false;
    }

    if (
      (globalScene.gameMode.modeId === GameModes.GENESIS && isGenesisStoryWave(context.waveIndex))
      || (globalScene.gameMode.modeId === GameModes.THEOTHER && isTheOtherLeagueWave(context.waveIndex))
    ) {
      if (this.active) {
        this.reset();
        this.syncBattleState();
      }
      return false;
    }
    // 강제 등장 요청이 있더라도 클래식 180층 이후에는 소굴을 배치하지 않는다.
    if (globalScene.gameMode.isClassic && context.waveIndex >= 180) {
      if (this.active) {
        this.reset();
        this.syncBattleState();
      }
      console.log("[MONSTER_HOUSE_BLOCKED_CLASSIC_FINAL_WAVES]", { wave: context.waveIndex });
      return false;
    }

    /*
     * 이미 같은 wave의 소굴이 복원되어 있다면
     * 새 등장 판정을 다시 하지 않는다.
     */
    if (globalScene.arena?.biomeType === BiomeId.END) {
      if (this.active) {
        this.reset();
      }

      console.log("[MONSTER_HOUSE_BLOCKED_END_BIOME]", {
        wave: context.waveIndex,
      });

      return false;
    }

    if (this.active && this.waveIndex === context.waveIndex) {
      console.log("[MONSTER_HOUSE_KEEP_EXISTING]", {
        waveIndex: context.waveIndex,
        remaining: this.getRemainingEnemies(),
      });

      return true;
    }

    // Remove stale active state before a new floor's eligibility checks.
    if (this.active) {
      this.reset();
      this.syncBattleState();
    }

    // All modes: even forced spawns cannot replace a 10th-floor encounter.
    // An already restored, in-progress legacy house is kept by the branch above.
    if (context.waveIndex % 10 === 0) {
      console.log("[MONSTER_HOUSE_BLOCKED_TENTH_WAVE]", { wave: context.waveIndex });
      return false;
    }

    if (kecleonShopManager.isMonsterHouseSpawnBlocked(context.waveIndex)) {
      console.log("[MONSTER_HOUSE_SPACING_SKIP]", { wave: context.waveIndex });
      return false;
    }

    const minimumSpawnWave = this.getMinimumSpawnWave();

    if (context.forceSpawn !== true && context.waveIndex < minimumSpawnWave) {
      console.log("[MONSTER_HOUSE_BLOCKED_EARLY_WAVE]", {
        mode: GameModes[globalScene.gameMode.modeId],
        waveIndex: context.waveIndex,
        minimumSpawnWave,
      });

      return false;
    }

    this.reset();

    const markBonus = this.getPartyMarkEncounterBonus();

    // The 5% cap applies to the final random roll, including mark bonuses.
    // Explicit scripted/debug requests still obey the floor/event guards above.
    const chanceUsed = Math.min(this.maxSpawnChance, this.currentSpawnChance + markBonus);

    const roll = globalScene.currentBattle.randSeedInt(100);

    const shouldSpawn = context.forceSpawn === true || roll < chanceUsed;

    if (!shouldSpawn) {
      this.currentSpawnChance = Math.min(this.maxSpawnChance, this.currentSpawnChance + this.spawnChanceIncrease);

      console.log("[MONSTER_HOUSE_SPAWN_FAILED]", {
        waveIndex: context.waveIndex,
        roll,
        baseChance: this.currentSpawnChance,
        markBonus,
        chanceUsed,
        nextChance: this.currentSpawnChance,
      });

      return false;
    }

    // 등장 성공 후 다음 판정은 기본 확률(기본 설정 1%)로 돌아간다.
    this.currentSpawnChance = this.baseSpawnChance;

    this.active = true;
    this.waveIndex = context.waveIndex;
    kecleonShopManager.recordMonsterHouseSpawn(context.waveIndex);

    this.syncBattleState();

    console.log("[MONSTER_HOUSE_SPAWN]", {
      waveIndex: context.waveIndex,
      roll,
      baseChance: this.baseSpawnChance,
      markBonus,
      chanceUsed,
      forced: context.forceSpawn === true,
    });

    return true;
  }

  public start(totalEnemies: number, rank?: MonsterHouseRank): void {
    const wave = globalScene.currentBattle?.waveIndex;
    if (wave !== undefined && (isMysteryEncounterOnWave(wave)
      || kecleonShopManager.isTheftChaseWave(wave)
      || (kecleonShopManager.hasShop() && kecleonShopManager.getGeneratedWave() === wave))) {
      if (this.active) this.reset();
      this.syncBattleState();
      return;
    }
    if (wave !== undefined && (isNewShopOrHouseBlocked(wave) || this.isMysteryGateReserved(wave) || mysteryTimeManager.blocksOtherEvents(wave))) {
      this.reserveMysteryGateWave(wave);
      return;
    }

    this.rank = rank ?? this.rollRank();

    this.totalEnemies = Math.max(7, Math.min(36, Math.floor(totalEnemies)));

    this.defeatedEnemies = 0;
    this.capturedEnemies = 0;
    this.dispersedEnemies = 0;
    this.processedEnemyIds.clear();

    this.bossIndex = this.totalEnemies - 1;
    this.bossReleased = false;
    this.bossCaptured = false;

    this.heldItemsGranted = false;
    this.escaped = false;
    this.clearRewardGranted = false;

    this.syncBattleState();

    this.heldItemsGranted = false;

    console.log("[MONSTER_HOUSE_START]", {
      waveIndex: this.waveIndex,
      rank: this.rank,
      totalEnemies: this.totalEnemies,
      normalEnemies: this.totalEnemies - 1,
      bossIndex: this.bossIndex,
    });
  }

  private rollRank(): MonsterHouseRank {
    const wave = this.waveIndex ?? 1;
    const roll = globalScene.currentBattle.randSeedInt(100);

    if (wave < 50) {
      if (roll < 70) {
        return MonsterHouseRank.RANK_1;
      }
      if (roll < 95) {
        return MonsterHouseRank.RANK_2;
      }
      return MonsterHouseRank.RANK_3;
    }

    if (wave < 100) {
      if (roll < 50) {
        return MonsterHouseRank.RANK_1;
      }
      if (roll < 80) {
        return MonsterHouseRank.RANK_2;
      }
      if (roll < 95) {
        return MonsterHouseRank.RANK_3;
      }
      return MonsterHouseRank.RANK_4;
    }

    if (wave < 150) {
      if (roll < 35) {
        return MonsterHouseRank.RANK_1;
      }
      if (roll < 65) {
        return MonsterHouseRank.RANK_2;
      }
      if (roll < 85) {
        return MonsterHouseRank.RANK_3;
      }
      if (roll < 97) {
        return MonsterHouseRank.RANK_4;
      }
      return MonsterHouseRank.RANK_5;
    }

    if (wave < 200) {
      if (roll < 20) {
        return MonsterHouseRank.RANK_1;
      }
      if (roll < 45) {
        return MonsterHouseRank.RANK_2;
      }
      if (roll < 70) {
        return MonsterHouseRank.RANK_3;
      }
      if (roll < 90) {
        return MonsterHouseRank.RANK_4;
      }
      return MonsterHouseRank.RANK_5;
    }

    if (wave < 250) {
      if (roll < 10) {
        return MonsterHouseRank.RANK_1;
      }
      if (roll < 30) {
        return MonsterHouseRank.RANK_2;
      }
      if (roll < 55) {
        return MonsterHouseRank.RANK_3;
      }
      if (roll < 80) {
        return MonsterHouseRank.RANK_4;
      }
      return MonsterHouseRank.RANK_5;
    }

    // 250층 이후
    if (roll < 5) {
      return MonsterHouseRank.RANK_1;
    }
    if (roll < 15) {
      return MonsterHouseRank.RANK_2;
    }
    if (roll < 35) {
      return MonsterHouseRank.RANK_3;
    }
    if (roll < 65) {
      return MonsterHouseRank.RANK_4;
    }
    return MonsterHouseRank.RANK_5;
  }

  public getEscapeChance(): number {
    switch (this.rank) {
      case MonsterHouseRank.RANK_1:
        return 80;

      case MonsterHouseRank.RANK_2:
        return 65;

      case MonsterHouseRank.RANK_3:
        return 50;

      case MonsterHouseRank.RANK_4:
        return 35;

      case MonsterHouseRank.RANK_5:
        return 20;

      default:
        return 50;
    }
  }

  public hasEscaped(): boolean {
    return this.escaped;
  }

  public hasClearRewardGranted(): boolean {
    return this.clearRewardGranted;
  }

  public canGrantClearReward(): boolean {
    return this.isCleared() && !this.escaped && !this.clearRewardGranted;
  }

  /**
   * 소탕 보상 지급권을 한 번만 확정한다.
   *
   * true가 반환된 호출만 보상 Phase를 등록해야 한다.
   */
  public claimClearReward(): boolean {
    if (!this.canGrantClearReward()) {
      return false;
    }

    this.clearRewardGranted = true;
    this.syncBattleState();

    console.log("[MONSTER_HOUSE_CLEAR_REWARD_CLAIMED]", {
      waveIndex: this.waveIndex,
      rank: this.rank,
      defeatedEnemies: this.defeatedEnemies,
      capturedEnemies: this.capturedEnemies,
      dispersedEnemies: this.dispersedEnemies,
    });

    return true;
  }

  public finishEscape(): void {
    if (!this.active) {
      return;
    }

    console.log("[MONSTER_HOUSE_ESCAPED]", {
      waveIndex: this.waveIndex,
      rank: this.rank,
      defeatedEnemies: this.defeatedEnemies,
      capturedEnemies: this.capturedEnemies,
      dispersedEnemies: this.dispersedEnemies,
      remainingEnemies: this.getRemainingEnemies(),
    });

    this.escaped = true;
    this.active = false;
    this.spreadAttackResolving = false;
    this.bossReleased = false;
    this.bossCaptured = false;

    this.syncBattleState();
  }

  public setMembers(members: any[]): void {
    this.members = [...members];

    const bossIndex = this.bossIndex;

    if (bossIndex !== null && this.members[bossIndex]) {
      const boss = this.members[bossIndex];

      this.bossPokemonId = boss.id;

      void this.trySetBossEnhancedForm(boss);
    } else {
      this.bossPokemonId = null;
    }

    // 모든 멤버와 우두머리 ID가 확정된 다음 지급
    this.giveMonsterHouseHeldItems();

    this.syncBattleState();

    console.log("[MONSTER_HOUSE_MEMBERS_SET]", {
      total: this.members.length,
      bossIndex: this.bossIndex,
      bossPokemonId: this.bossPokemonId,
      members: this.members.map(pokemon => ({
        id: pokemon.id,
        name: pokemon.name,
      })),
    });
  }

  public getMembers(): any[] {
    return this.members;
  }

  public getAliveMembers(): any[] {
    return this.members.filter(pokemon => pokemon && !pokemon.isFainted() && !this.isEnemyProcessed(pokemon.id));
  }

  public isBossPokemon(pokemon: any): boolean {
    return this.bossPokemonId !== null && pokemon?.id === this.bossPokemonId;
  }

  public isMember(pokemon: any): boolean {
    return this.active && !!pokemon && this.members.includes(pokemon);
  }

  public isEnemyProcessed(pokemonId: number): boolean {
    return this.processedEnemyIds.has(pokemonId);
  }

  public isLockedBoss(pokemon: any): boolean {
    return this.isMember(pokemon) && !this.bossReleased && this.isBossPokemon(pokemon);
  }

  public restoreLockedBossIfFainted(): void {
    const boss = this.members.find(pokemon => this.isLockedBoss(pokemon));
    if (!boss?.isFainted() || this.isEnemyProcessed(boss.id)) {
      return;
    }
    boss.hp = boss.getMaxHp();
    boss.status = null;
    console.warn("[MONSTER_HOUSE_LOCKED_BOSS_RECOVERED]", { id: boss.id });
  }

  public requestFieldRecovery(): boolean {
    if (this.fieldRecoveryAttempted) {
      return false;
    }
    this.fieldRecoveryAttempted = true;
    return true;
  }

  public clearFieldRecovery(): void {
    this.fieldRecoveryAttempted = false;
  }

  public getUnprocessedFaintedMembers(): any[] {
    return this.members.filter(
      pokemon => pokemon?.isFainted() && !this.isEnemyProcessed(pokemon.id) && !this.isLockedBoss(pokemon),
    );
  }

  public registerEnemyDefeated(pokemonId: number): boolean {
    const pokemon = this.members.find(member => member?.id === pokemonId);
    if (!this.active || !pokemon?.isFainted() || this.isLockedBoss(pokemon) || this.isEnemyProcessed(pokemonId)) {
      return false;
    }
    this.processedEnemyIds.add(pokemonId);
    this.defeatedEnemies++;
    this.syncBattleState();
    console.log("[MONSTER_HOUSE_ENEMY_DEFEATED]", {
      pokemonId,
      defeated: this.defeatedEnemies,
      captured: this.capturedEnemies,
      remaining: this.getRemainingEnemies(),
    });
    return true;
  }

  /** Capture quota is based on the original roster, not the number still alive. */
  public getCaptureQuota(): number {
    return Math.max(1, Math.ceil(this.totalEnemies / 6));
  }

  /** A real boss capture lets the remaining members flee, without capture/KO credit. */
  public canDisperseRemainingMembers(): boolean {
    return this.active && !this.escaped && this.bossCaptured && this.getRemainingEnemies() > 0;
  }

  public registerEnemyDispersed(pokemonId: number): boolean {
    const pokemon = this.members.find(member => member?.id === pokemonId);
    if (
      !this.canDisperseRemainingMembers()
      || !pokemon
      || this.isBossPokemon(pokemon)
      || pokemon.isFainted()
      || this.isEnemyProcessed(pokemonId)
    ) {
      return false;
    }
    this.processedEnemyIds.add(pokemonId);
    this.dispersedEnemies++;
    this.syncBattleState();
    return true;
  }

  public registerEnemyCaptured(pokemonId: number): boolean {
    const pokemon = this.members.find(member => member?.id === pokemonId);
    if (!this.active || this.escaped || !pokemon || this.isEnemyProcessed(pokemonId) || this.isLockedBoss(pokemon)) {
      return false;
    }
    if (this.isBossPokemon(pokemon)) {
      this.bossCaptured = true;
    }
    this.processedEnemyIds.add(pokemonId);
    this.capturedEnemies++;
    this.syncBattleState();
    console.log("[MONSTER_HOUSE_ENEMY_CAPTURED]", {
      pokemonId,
      defeated: this.defeatedEnemies,
      captured: this.capturedEnemies,
      remaining: this.getRemainingEnemies(),
    });
    return true;
  }

  public canReleaseBoss(): boolean {
    if (!this.active || this.bossReleased || this.bossPokemonId === null) {
      return false;
    }
    const boss = this.members.find(pokemon => this.isBossPokemon(pokemon));
    return (
      !!boss
      && !boss.isFainted()
      && this.members.length === this.totalEnemies
      && (this.capturedEnemies >= this.getCaptureQuota()
        || this.members.every(
          pokemon => !!pokemon && (this.isBossPokemon(pokemon) || this.isEnemyProcessed(pokemon.id)),
        ))
    );
  }

  public releaseBoss(): void {
    if (!this.canReleaseBoss()) {
      return;
    }

    this.bossReleased = true;

    const boss = this.members.find(pokemon => this.isBossPokemon(pokemon));

    if (boss) {
      boss.tempSummonData.monsterHouseFirstTurn = true;

      console.log("[MONSTER_HOUSE_BOSS_FIRST_TURN]", {
        pokemonId: boss.id,
        pokemon: boss.name,
      });
    }

    this.syncBattleState();

    console.log("[MONSTER_HOUSE_BOSS_RELEASED]", {
      waveIndex: this.waveIndex,
      bossIndex: this.bossIndex,
    });
  }

  public isCleared(): boolean {
    return this.active && !this.escaped && this.totalEnemies > 0 && this.getRemainingEnemies() === 0;
  }

  public getTotalEnemies(): number {
    return this.totalEnemies;
  }

  public getBossIndex(): number | null {
    return this.bossIndex;
  }

  public isBossReleased(): boolean {
    return this.bossReleased;
  }

  public getCapturedEnemies(): number {
    return this.capturedEnemies;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getWaveIndex(): number | null {
    return this.waveIndex;
  }

  public getRemainingEnemies(): number {
    return Math.max(0, this.totalEnemies - this.defeatedEnemies - this.capturedEnemies - this.dispersedEnemies);
  }

  public getDispersedEnemies(): number {
    return this.dispersedEnemies;
  }

  public getDefeatedEnemies(): number {
    return this.defeatedEnemies;
  }
}

export const monsterHouseManager = new MonsterHouseManager();
