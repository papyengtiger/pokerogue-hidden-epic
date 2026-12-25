import { globalScene } from "#app/global-scene";
import { capSideEventEnd, isProtectedSideEventWave, isMysteryEncounterOnWave } from "#data/side-event-wave-protection";
import { capGenesisSideEventEnd, isGenesisStoryWave } from "#data/genesis/genesis-battles";
import { capTheOtherLeagueEventEnd, isTheOtherLeagueWave } from "#data/theother/theother-league-waves";
import { ClassicFixedBossWaves } from "#enums/fixed-boss-waves";
import { GameModes } from "#enums/game-modes";
import { MarkId } from "#enums/mark-id";
import { MysteryMonsterId } from "#enums/mystery-monster-id";
import { Unlockables } from "#enums/unlockables";
import type { MysteryMonster } from "#field/pokemon";

/** 1~3단계 사용. 기존 4/5등급 enum 값은 외부 코드 및 저장 호환을 위해 보존한다. */
export enum MysteryTimeRank {
  RANK_1 = 1,
  RANK_2,
  RANK_3,
  /** @deprecated */
  RANK_4,
  /** @deprecated */
  RANK_5,
}

type ActiveMysteryTimeRank = MysteryTimeRank.RANK_1 | MysteryTimeRank.RANK_2 | MysteryTimeRank.RANK_3;

const MYSTERY_TIME_ROSTERS = {
  [MysteryTimeRank.RANK_1]: {
    minionId: MysteryMonsterId.MYSTERIAN,
    bossId: MysteryMonsterId.DEMONSTERY,
    bossName: "데몬스터리",
  },
  [MysteryTimeRank.RANK_2]: {
    minionId: MysteryMonsterId.ENIGMIAN,
    bossId: MysteryMonsterId.ENIGMARIS,
    bossName: "에니그마리스",
  },
  [MysteryTimeRank.RANK_3]: {
    minionId: MysteryMonsterId.OBLIVION,
    bossId: MysteryMonsterId.ABYSTERY,
    bossName: "아비스테리",
  },
} as const;

function normalizeRank(rank: MysteryTimeRank | undefined): ActiveMysteryTimeRank {
  return rank === MysteryTimeRank.RANK_2 || rank === MysteryTimeRank.RANK_3
    ? rank
    : MysteryTimeRank.RANK_1;
}

export interface MysteryTimeSaveData {
  active: boolean;

  /** 미스터리타임이 시작된 층 */
  startWave: number | null;

  /** 미스터리타임의 마지막 층 */
  endWave: number | null;

  /** 미스터리타임 등급 */
  rank: MysteryTimeRank;

  /** Legacy sessions used the Rank 1 roster regardless of the rank field. */
  rankedRoster?: true;

  ominousSpawned: boolean;

  ominousSpawnWave: number | null;
  /**
   * "불길한 기운이 감도는" 미스터리언을
   * 쓰러뜨렸는지 여부.
   */
  ominousDefeated: boolean;

  /**
   * 보스가 각성했는지 여부.
   * ominousDefeated와 분리해 두면
   * 이후 연출/저장 복구에 사용하기 편하다.
   */
  bossAwakened: boolean;

  /** 미스터리타임 보스를 쓰러뜨렸는지 */
  bossDefeated: boolean;

  /** 클리어 보상을 이미 지급했는지 */
  rewardGranted: boolean;

  /** 미스터리타임 재발동 금지 마지막 층 */
  cooldownUntilWave: number;

  currentSpawnChance?: number;
}

export class MysteryTimeManager {
  private active = false;

  private startWave: number | null = null;
  private endWave: number | null = null;

  private rank: ActiveMysteryTimeRank = MysteryTimeRank.RANK_1;

  private ominousSpawnWave: number | null = null;
  private ominousSpawned = false;
  private ominousDefeated = false;
  private bossAwakened = false;
  private bossDefeated = false;

  private rewardGranted = false;

  /**
   * 우선 테스트하기 쉽도록 기본 발생률을
   * 별도 값으로 관리한다.
   *
   * 나중에 증표/이로치/아이템 등에 의해
   * 발생률을 보정하기도 쉬워진다.
   */
  private baseSpawnChance = 2;

  private readonly maxSpawnChance = 8;
  private readonly spawnChanceIncrease = 1;

  private currentSpawnChance = this.baseSpawnChance;

  private cooldownUntilWave = 0;
  private rolledBattles = new WeakSet<object>();
  private gateOffers = new WeakSet<object>();

  /** Set by the auto-run module; blocks new entries only, never an active run. */
  public isEntryBlocked: () => boolean = () => false;

  public resetRunState(): void {
    this.reset();
    this.cooldownUntilWave = 0;
    this.currentSpawnChance = this.baseSpawnChance;
    this.rolledBattles = new WeakSet<object>();
    this.gateOffers = new WeakSet<object>();
  }

  public reserveGateOffer(wave: number): void {
    const battle = globalScene.currentBattle;
    if (battle?.waveIndex === wave) {
      this.gateOffers.add(battle);
    }
  }

  public isGateOfferReserved(wave: number): boolean {
    const battle = globalScene.currentBattle;
    return !!battle && battle.waveIndex === wave && this.gateOffers.has(battle);
  }

  public blocksOtherEvents(wave: number): boolean {
    return this.isMysteryTimeWave(wave) || this.isGateOfferReserved(wave);
  }

  /** Fleeing is not a KO, even if the escape cleanup marks the enemy fainted. */
  public markOminousEscaped(): void {
    if (this.isMysteryTimeWave(globalScene.currentBattle.waveIndex)
      && this.ominousSpawnWave === globalScene.currentBattle.waveIndex && !this.ominousDefeated) {
      this.ominousSpawned = true;
      this.ominousSpawnWave = null;
    }
  }

  /** 종료 후 다시 발생할 수 있기까지의 층 수 */
  private readonly respawnCooldownWaves = 10;

  public reset(): void {
    this.active = false;

    this.startWave = null;
    this.endWave = null;

    this.rank = MysteryTimeRank.RANK_1;

    this.ominousSpawnWave = null;
    this.ominousSpawned = false;
    this.ominousDefeated = false;
    this.bossAwakened = false;
    this.bossDefeated = false;

    this.rewardGranted = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getStartWave(): number | null {
    return this.startWave;
  }

  public getEndWave(): number | null {
    return this.endWave;
  }

  public getRank(): ActiveMysteryTimeRank {
    return this.rank;
  }

  public getMinionId(): MysteryMonsterId {
    return MYSTERY_TIME_ROSTERS[this.rank].minionId;
  }

  public getBossId(): MysteryMonsterId {
    return MYSTERY_TIME_ROSTERS[this.rank].bossId;
  }

  public getBossName(): string {
    return MYSTERY_TIME_ROSTERS[this.rank].bossName;
  }

  public getHighestUnlockedRank(): ActiveMysteryTimeRank {
    const unlocks = globalScene.gameData?.unlocks;
    if (unlocks?.[Unlockables.MYSTERY_TIME_RANK_2] !== true) {
      return MysteryTimeRank.RANK_1;
    }
    return unlocks[Unlockables.MYSTERY_TIME_RANK_3] === true
      ? MysteryTimeRank.RANK_3
      : MysteryTimeRank.RANK_2;
  }

  /** Gate discovery rolls once. Locked ranks transfer their entire chance to rank 1. */
  public rollGateRank(): ActiveMysteryTimeRank {
    const roll = globalScene.currentBattle.randSeedInt(100);
    const rolled = roll < 70 ? MysteryTimeRank.RANK_1
      : roll < 95 ? MysteryTimeRank.RANK_2 : MysteryTimeRank.RANK_3;
    return rolled <= this.getHighestUnlockedRank() ? rolled : MysteryTimeRank.RANK_1;
  }

  public hasDefeatedOminous(): boolean {
    return this.ominousDefeated;
  }

  public isBossAwakened(): boolean {
    return this.bossAwakened;
  }

  public isBossDefeated(): boolean {
    return this.bossDefeated;
  }

  public isRewardGranted(): boolean {
    return this.rewardGranted;
  }

  /**
   * 클래식의 스토리/고정 트레이너전 및 50층 단위 주요 전투를 보호한다.
   * 실제 classicFixedBattles가 사용하는 ClassicFixedBossWaves 값과 동일한 기준이다.
   */
  private isProtectedClassicWave(waveIndex: number): boolean {
    if (!globalScene.gameMode.isClassic) {
      return false;
    }

    if (waveIndex % 50 === 0) {
      return true;
    }

    return Object.values(ClassicFixedBossWaves).some(wave => typeof wave === "number" && wave === waveIndex);
  }

  /**
   * 기존 10층 구간의 끝을 기본 종료층으로 삼되, 클래식 중요 전투층은 포함하지 않는다.
   * 중요 전투층이 중간에 있으면 그 직전 층에서 미스터리타임을 끝낸다.
   * 예: 111층 시작 → 112층 보호 → 111층 종료(시작 불가),
   *     141층 시작 → 145층 보호 → 144층 종료.
   */
  private calculateEndWave(startWave: number): number {
    let endWave = Math.floor((startWave - 1) / 10) * 10 + 10;

    // 클래식 최종 구간(180층 이후)에는 미스터리타임이 이어지지 않도록 한다.
    if (globalScene.gameMode.isClassic) {
      endWave = Math.min(endWave, 179);
    }

    if (endWave % 50 === 0) {
      endWave -= 1;
    }

    if (globalScene.gameMode.isClassic) {
      for (let wave = startWave; wave <= endWave; wave++) {
        if (this.isProtectedClassicWave(wave)) {
          return wave - 1;
        }
      }
    }

    if (globalScene.gameMode.modeId === GameModes.THEOTHER) {
      endWave = capTheOtherLeagueEventEnd(startWave, endWave);
    } else if (globalScene.gameMode.modeId === GameModes.GENESIS) {
      endWave = capGenesisSideEventEnd(startWave, endWave);
    }
    return capSideEventEnd(startWave, endWave);
  }

  private getMinimumSpawnWave(): number {
    return globalScene.gameMode.isDaily ? 21 : 101;
  }

  /**
   * 현재 층에서 미스터리타임을 시작한다.
   */
  public start(
    waveIndex = globalScene.currentBattle.waveIndex,
    rank: MysteryTimeRank = MysteryTimeRank.RANK_1,
    gateWaves?: number,
  ): void {
    if (this.active || isProtectedSideEventWave(waveIndex) || isMysteryEncounterOnWave(waveIndex)) return;
    if (this.isEntryBlocked()) return;
    const minimumSpawnWave = this.getMinimumSpawnWave();

    if (globalScene.gameMode.isClassic && waveIndex >= 180) {
      console.log("[MYSTERY_TIME_BLOCKED_CLASSIC_FINAL_WAVES]", { wave: waveIndex });
      return;
    }

    if (waveIndex < minimumSpawnWave) {
      console.warn("[MYSTERY_TIME_START_BLOCKED_EARLY_WAVE]", {
        wave: waveIndex,
        minimumSpawnWave,
        modeId: globalScene.gameMode.modeId,
        isDaily: globalScene.gameMode.isDaily,
        isClassic: globalScene.gameMode.isClassic,
      });

      return;
    }

    const endWave = Math.min(
      this.calculateEndWave(waveIndex),
      gateWaves == null ? Number.POSITIVE_INFINITY : waveIndex + Math.max(2, Math.floor(gateWaves)) - 1,
    );
    // 보스층까지 최소 두 층이 필요하다. 중요 전투에 걸치는 짧은 구간은 시작하지 않는다.
    if (endWave <= waveIndex) {
      console.warn("[MYSTERY_TIME_START_BLOCKED_PROTECTED_WAVE]", { wave: waveIndex, endWave });
      return;
    }

    this.active = true;

    this.startWave = waveIndex;
    this.endWave = endWave;

    const selectedRank = normalizeRank(rank);
    this.rank = selectedRank <= this.getHighestUnlockedRank() ? selectedRank : MysteryTimeRank.RANK_1;

    this.ominousSpawned = false;
    this.ominousDefeated = false;
    this.bossAwakened = false;
    this.bossDefeated = false;

    this.rewardGranted = false;

    // ========================================
    // 특수 미스터리언 출현층 결정
    // 마지막층은 반드시 제외
    // ========================================
    if (this.startWave !== null && this.endWave !== null && this.startWave < this.endWave) {
      const possibleWaveCount = this.endWave - this.startWave;

      this.ominousSpawnWave = this.startWave + globalScene.currentBattle.randSeedInt(possibleWaveCount);
    } else {
      this.ominousSpawnWave = null;
    }

    console.log("[MYSTERY_TIME_STARTED]", {
      startWave: this.startWave,
      endWave: this.endWave,
      ominousSpawnWave: this.ominousSpawnWave,
      rank: this.rank,
    });
  }

  /**
   * 현재 층이 미스터리타임 구간인지 확인.
   */
  public isMysteryTimeWave(waveIndex: number): boolean {
    if (isProtectedSideEventWave(waveIndex)) return false;
    if (globalScene.gameMode.modeId === GameModes.GENESIS && isGenesisStoryWave(waveIndex)) {
      return false;
    }
    if (globalScene.gameMode.modeId === GameModes.THEOTHER && isTheOtherLeagueWave(waveIndex)) {
      return false;
    }
    if (globalScene.gameMode.isClassic && (waveIndex >= 180 || this.isProtectedClassicWave(waveIndex))) {
      return false;
    }

    if (!this.active || this.startWave === null || this.endWave === null) {
      return false;
    }

    return waveIndex >= this.startWave && waveIndex <= this.endWave;
  }

  /**
   * 현재 층이 미스터리타임 마지막 층인지 확인.
   */
  public isFinalWave(waveIndex: number): boolean {
    if (globalScene.gameMode.modeId === GameModes.GENESIS && isGenesisStoryWave(waveIndex)) {
      return false;
    }
    if (globalScene.gameMode.modeId === GameModes.THEOTHER && isTheOtherLeagueWave(waveIndex)) {
      return false;
    }
    return this.isMysteryTimeWave(waveIndex) && waveIndex === this.endWave;
  }

  /**
   * 현재 마지막 층에서 보스전을 발생시켜야 하는지.
   */
  public shouldSpawnBoss(waveIndex: number): boolean {
    return this.isFinalWave(waveIndex) && this.bossAwakened && !this.bossDefeated;
  }

  /**
   * 이번 미스터리타임에서
   * 미스터리 증표를 가진 특수 미스터리언을
   * 아직 출현시키지 않았는지 확인.
   */
  public shouldSpawnOminousMonster(waveIndex = globalScene.currentBattle.waveIndex): boolean {
    return (
      this.active
      && !(globalScene.gameMode.modeId === GameModes.GENESIS && isGenesisStoryWave(waveIndex))
      && !(globalScene.gameMode.modeId === GameModes.THEOTHER && isTheOtherLeagueWave(waveIndex))
      && this.ominousSpawnWave !== null
      && waveIndex === this.ominousSpawnWave
      && !this.ominousSpawned
      && !this.ominousDefeated
      && !this.bossAwakened
      && !this.isFinalWave(waveIndex)
    );
  }

  /**
   * 미스터리 증표 미스터리언이 실제로 생성됐을 때 호출.
   * 한 미스터리타임에 단 1마리만 생성되도록 잠근다.
   */
  public markOminousMonsterSpawned(): void {
    if (!this.active || this.ominousSpawned) {
      return;
    }

    this.ominousSpawned = true;

    console.log("[MYSTERY_TIME_OMINOUS_SPAWNED]", {
      wave: globalScene.currentBattle.waveIndex,
      startWave: this.startWave,
      endWave: this.endWave,
    });
  }

  /**
   * "불길한 기운이 감도는" 미스터리언을
   * 쓰러뜨렸을 때 호출.
   */
  public defeatOminousMonster(): void {
    if (!this.active || this.ominousDefeated || !this.ominousSpawned || this.ominousSpawnWave === null) {
      return;
    }

    const wave = globalScene.currentBattle.waveIndex;

    // 특수 미스터리언이 나온 바로 그 층에서만 인정
    if (wave !== this.ominousSpawnWave) {
      console.warn("[MYSTERY_TIME_OMINOUS_DEFEAT_REJECTED_WRONG_WAVE]", {
        wave,
        ominousSpawnWave: this.ominousSpawnWave,
      });

      return;
    }

    // 실제 MYSTERY 증표 개체가 존재하며
    // 정말 기절했는지 재검증
    const ominousMonster = globalScene.getEnemyParty().find(pokemon =>
      pokemon?.isMysteryMonster()
      && (pokemon as MysteryMonster).mysterySpecies.id === this.getMinionId()
      && pokemon.mark === MarkId.MYSTERY
    );

    if (!ominousMonster || !ominousMonster.isFainted()) {
      console.warn("[MYSTERY_TIME_OMINOUS_DEFEAT_REJECTED]", {
        wave,
        found: !!ominousMonster,
        fainted: ominousMonster?.isFainted() ?? false,
      });

      return;
    }

    this.ominousDefeated = true;
    this.bossAwakened = true;

    console.log("[MYSTERY_TIME_BOSS_AWAKENED]", {
      wave,
      startWave: this.startWave,
      endWave: this.endWave,
      rank: this.rank,
    });
  }

  /**
   * 보스 격파 처리.
   */
  public defeatBoss(): void {
    if (!this.shouldSpawnBoss(globalScene.currentBattle.waveIndex)
      || !globalScene.getEnemyParty().some(pokemon =>
        pokemon?.isMysteryMonster()
        && (pokemon as MysteryMonster).mysterySpecies.id === this.getBossId()
        && pokemon.isFainted()
      )) {
      return;
    }

    this.bossDefeated = true;

    console.log("[MYSTERY_TIME_BOSS_DEFEATED]", {
      wave: globalScene.currentBattle.waveIndex,
      rank: this.rank,
    });
  }

  public markRewardGranted(): void {
    this.rewardGranted = true;
  }

  /**
   * 미스터리타임 종료.
   */
  public finish(): void {
    if (!this.active) return;
    const finishedWave = globalScene.currentBattle.waveIndex;
    // Keep this floor reserved until the Battle object changes, including post-battle shops.
    this.reserveGateOffer(finishedWave);

    this.cooldownUntilWave = finishedWave + this.respawnCooldownWaves;

    console.log("[MYSTERY_TIME_FINISHED]", {
      startWave: this.startWave,
      endWave: this.endWave,
      rank: this.rank,
      ominousDefeated: this.ominousDefeated,
      bossAwakened: this.bossAwakened,
      bossDefeated: this.bossDefeated,
      finishedWave,
      cooldownUntilWave: this.cooldownUntilWave,
    });

    this.reset();
  }

  /**
   * 테스트용 발생 확률.
   *
   * 실제 연결 단계에서
   * encounter-phase 쪽에서 호출한다.
   */
  public shouldSpawn(): boolean {
    if (this.active) {
      return false;
    }

    const wave = globalScene.currentBattle.waveIndex;
    if (isProtectedSideEventWave(wave) || isMysteryEncounterOnWave(wave)) return false;

    if (globalScene.gameMode.isClassic && wave >= 180) {
      return false;
    }

    // ========================================
    // 최소 등장층 제한
    // ========================================
    const minimumSpawnWave = this.getMinimumSpawnWave();

    if (wave < minimumSpawnWave) {
      console.log("[MYSTERY_TIME_BLOCKED_EARLY_WAVE]", {
        mode: GameModes[globalScene.gameMode.modeId],
        wave,
        minimumSpawnWave,
      });

      return false;
    }

    // ========================================
    // 구간 마지막층에서는 시작 금지
    // ========================================
    const prospectiveEndWave = this.calculateEndWave(wave);

    if (wave >= prospectiveEndWave) {
      console.log("[MYSTERY_TIME_BLOCKED_FINAL_OR_PROTECTED_WAVE]", {
        wave,
        prospectiveEndWave,
      });

      return false;
    }

    // ========================================
    // 종료 후 10웨이브 쿨다운
    // ========================================
    if (wave <= this.cooldownUntilWave) {
      console.log("[MYSTERY_TIME_COOLDOWN]", {
        wave,
        cooldownUntilWave: this.cooldownUntilWave,
        remaining: this.cooldownUntilWave - wave + 1,
      });

      return false;
    }

    // ========================================
    // 실제 등장 판정
    // ========================================
    const battle = globalScene.currentBattle;
    if (this.rolledBattles.has(battle)) return false;
    this.rolledBattles.add(battle);
    const chanceUsed = this.currentSpawnChance;

    const roll = globalScene.currentBattle.randSeedInt(100);

    const spawned = roll < chanceUsed;

    if (!spawned) {
      this.currentSpawnChance = Math.min(this.maxSpawnChance, this.currentSpawnChance + this.spawnChanceIncrease);

      console.log("[MYSTERY_TIME_SPAWN_FAILED]", {
        wave,
        roll,
        chanceUsed,
        nextChance: this.currentSpawnChance,
      });

      return false;
    }

    this.currentSpawnChance = this.baseSpawnChance;

    console.log("[MYSTERY_TIME_SPAWN_SUCCESS]", {
      wave,
      roll,
      chanceUsed,
      nextChance: this.currentSpawnChance,
    });

    return true;
  }

  public setBaseSpawnChance(chance: number): void {
    this.baseSpawnChance = Math.max(0, Math.min(100, chance));
  }

  public getSaveData(): MysteryTimeSaveData {
    return {
      active: this.active,

      startWave: this.startWave,
      endWave: this.endWave,

      rank: this.rank,
      rankedRoster: true,

      ominousSpawnWave: this.ominousSpawnWave,

      ominousSpawned: this.ominousSpawned,
      ominousDefeated: this.ominousDefeated,
      bossAwakened: this.bossAwakened,
      bossDefeated: this.bossDefeated,

      rewardGranted: this.rewardGranted,

      cooldownUntilWave: this.cooldownUntilWave,

      currentSpawnChance: this.currentSpawnChance,
    };
  }

  public enforceProtectedWaves(currentWave: number): void {
    if (!this.active || this.startWave === null || this.endWave === null) return;
    this.endWave = Math.min(this.endWave, this.calculateEndWave(this.startWave));
    // Do not invent a new boss on a shortened/expired already-saved encounter.
    if (this.endWave <= this.startWave || currentWave > this.endWave || isProtectedSideEventWave(currentWave)) {
      this.reset();
      return;
    }
    if (this.ominousSpawnWave !== null && this.ominousSpawnWave >= this.endWave && !this.ominousSpawned) {
      this.ominousSpawnWave = null;
    }
  }

  public restore(data: MysteryTimeSaveData): void {
    const minimumSpawnWave = this.getMinimumSpawnWave();

    if (data.active && data.startWave !== null && data.startWave < minimumSpawnWave) {
      console.warn("[MYSTERY_TIME_INVALID_SAVE_RESET]", {
        startWave: data.startWave,
        minimumSpawnWave,
        modeId: globalScene.gameMode.modeId,
      });

      this.reset();
      return;
    }

    // 과거 세이브에서 최종 구간에 활성화된 미스터리타임을 복구하지 않는다.
    if (globalScene.gameMode.isClassic && data.active && data.startWave !== null && data.startWave >= 180) {
      console.warn("[MYSTERY_TIME_RESTORE_BLOCKED_CLASSIC_FINAL_WAVES]", { startWave: data.startWave });
      this.reset();
      return;
    }

    this.active = data.active;

    this.startWave = data.startWave;
    this.endWave = data.endWave;

    // 이전 버전에서 저장한 미스터리타임이 클래식 고정 전투층을 침범하지 않게 보정.
    if (
      this.active
      && this.startWave !== null
      && this.endWave !== null
      && (globalScene.gameMode.isClassic
        || globalScene.gameMode.modeId === GameModes.GENESIS
        || globalScene.gameMode.modeId === GameModes.THEOTHER)
    ) {
      const safeEndWave = this.calculateEndWave(this.startWave);
      this.endWave = Math.min(this.endWave, safeEndWave);
      if (this.endWave <= this.startWave) {
        console.warn("[MYSTERY_TIME_RESTORE_BLOCKED_PROTECTED_WAVE]", {
          startWave: this.startWave,
          savedEndWave: data.endWave,
        });
        this.reset();
        return;
      }
    }

    // Prior versions always spawned Mysterian / Demonstery, including legacy rank 2+ data.
    this.rank = data.rankedRoster === true ? normalizeRank(data.rank) : MysteryTimeRank.RANK_1;

    this.ominousSpawnWave = data.ominousSpawnWave ?? null;
    if (
      this.active
      && this.startWave !== null
      && this.endWave !== null
      && this.ominousSpawnWave !== null
      && (this.ominousSpawnWave < this.startWave || this.ominousSpawnWave >= this.endWave)
    ) {
      this.ominousSpawnWave = this.startWave;
    }

    this.ominousSpawned = data.ominousSpawned ?? false;

    this.ominousDefeated = data.ominousDefeated ?? false;

    this.bossAwakened = data.bossAwakened ?? false;

    this.bossDefeated = data.bossDefeated ?? false;

    this.rewardGranted = data.rewardGranted ?? false;

    this.cooldownUntilWave = data.cooldownUntilWave ?? 0;

    this.currentSpawnChance = data.currentSpawnChance ?? this.baseSpawnChance;

    console.log("[MYSTERY_TIME_RESTORE]", {
      active: this.active,
      startWave: this.startWave,
      endWave: this.endWave,
      rank: this.rank,
      ominousDefeated: this.ominousDefeated,
      bossAwakened: this.bossAwakened,
      bossDefeated: this.bossDefeated,
      rewardGranted: this.rewardGranted,
    });
  }
}

export const mysteryTimeManager = new MysteryTimeManager();
