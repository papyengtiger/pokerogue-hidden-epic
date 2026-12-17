import { globalScene } from "#app/global-scene";
import { GameModes } from "#enums/game-modes";
import { trainerCardManager } from "#system/trainer-card-manager";
import {
  allTrainerStrategies,
  getStrategySchedule,
  getTrainerStrategy,
  STANDARD_STRATEGY_SCHEDULE,
  type TrainerStrategy,
  TrainerStrategyId,
  type TrainingSlotType,
} from "#trainers/trainer-strategy";

// Nominal floors at mark luck 0. Tune these independently of card rarity.
export const TRAINER_DEVELOPMENT = {
  unitsPerFloor: 30,
  maxMarkLuck: 30,
  firstCardCost: 5,
  additionalCardCost: 1,
  // At max mark luck: cards 1–10 take 2 floors, later cards take 3.
  earlyCardMinFloors: 2,
  lateCardMinFloors: 3,
  earlyCardCount: 10,
  // Strategy durations can shrink by at most 50%, independently of card research.
  maxStrategyReduction: 0.5,
  strategyThresholds: STANDARD_STRATEGY_SCHEDULE.thresholds,
  finalReviewInterval: STANDARD_STRATEGY_SCHEDULE.reviewInterval,
  retainStrategyRp: 500,
} as const;

export interface TrainerStrategySaveData {
  selectedStrategyId: TrainerStrategyId;
  // Optional for older sessions. Integer units preserve fractional floor progress.
  development?: {
    lastCreditedFloor: number;
    cardUnits: number;
    strategyUnits: number;
    nextReviewAt: number;
    /** Optional migration marker for the shorter ordinary-mode schedule. */
    scheduleVersion?: number;
  };
}

function nonNegativeInt(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(value)))
    : fallback;
}

export class TrainerStrategyManager {
  private selectedId: TrainerStrategyId = TrainerStrategyId.ROOKIE;
  private lastCreditedFloor = 0;
  private cardUnits = 0;
  private strategyUnits = 0;
  private nextReviewAt = 0;

  private get schedule() {
    return getStrategySchedule(globalScene?.gameMode?.modeId);
  }
  private get initialReviewAt(): number {
    return this.schedule.thresholds[4] + this.schedule.reviewInterval;
  }
  private get reviewTarget(): number {
    return this.nextReviewAt || this.initialReviewAt;
  }

  get currentId(): TrainerStrategyId {
    return this.selectedId;
  }
  get currentStrategy(): TrainerStrategy {
    return getTrainerStrategy(this.selectedId) ?? allTrainerStrategies[0];
  }
  getSlots(): Readonly<Record<TrainingSlotType, number>> {
    return this.currentStrategy.slots;
  }

  isEnabled(): boolean {
    return (
      !!globalScene.currentBattle
      && !!globalScene.gameMode
      && globalScene.gameMode.modeId !== GameModes.TUTORIAL
      && !(globalScene.currentBattle as { isPracticeBattle?: boolean }).isPracticeBattle
    );
  }

  /** Card durations interpolate from their own base cost to 2 or 3 floors. */
  private getCardUnitsPerFloor(ownedCount: number, markLuck: number): number {
    const { unitsPerFloor, maxMarkLuck, earlyCardCount, earlyCardMinFloors, lateCardMinFloors } = TRAINER_DEVELOPMENT;
    const luck = Math.min(maxMarkLuck, nonNegativeInt(markLuck));
    const base = this.getCardCost(ownedCount);
    const minimum = ownedCount < earlyCardCount ? earlyCardMinFloors : lateCardMinFloors;
    // Integer floor durations avoid an off-by-one at intermediate mark values.
    const duration = Math.ceil((base * (maxMarkLuck - luck) + minimum * luck) / maxMarkLuck);
    return Math.ceil((base * unitsPerFloor) / duration);
  }

  /** At maximum mark luck the strategy rate is exactly twice the base rate. */
  private getStrategyUnitsPerFloor(markLuck: number): number {
    const { unitsPerFloor, maxMarkLuck, maxStrategyReduction } = TRAINER_DEVELOPMENT;
    const luck = Math.min(maxMarkLuck, nonNegativeInt(markLuck));
    // Keep existing integer save units; round conservatively at intermediate marks.
    return Math.floor((unitsPerFloor * maxMarkLuck) / (maxMarkLuck - maxStrategyReduction * luck));
  }

  private getStrategyTarget(): number {
    const tier = this.currentStrategy.tier;
    return tier < 4 ? this.schedule.thresholds[tier + 1] : this.reviewTarget;
  }

  /** Credit at most the current target; no excess boost can buy another choice on the same floor. */
  private advanceUnits(progress: number, target: number, credit: number): number {
    return progress + Math.min(credit, Math.max(0, target - progress));
  }

  /** Called only on normal forward floor transitions; never on turn end or item selection. */
  creditFloor(clearedFloor: number, markLuck: number): boolean {
    const floor = nonNegativeInt(clearedFloor);
    if (floor <= this.lastCreditedFloor) {
      return false;
    }
    const ownedCount = trainerCardManager.exportSaveData().owned.length;
    const cardCost = this.getCardCost(ownedCount);
    const unit = TRAINER_DEVELOPMENT.unitsPerFloor;
    this.lastCreditedFloor = floor;
    this.cardUnits = this.advanceUnits(
      this.cardUnits,
      cardCost * unit,
      this.getCardUnitsPerFloor(ownedCount, markLuck),
    );
    const strategyTarget = this.getStrategyTarget() * unit;
    const strategyCredit = this.getStrategyUnitsPerFloor(markLuck);
    if (this.strategyUnits < strategyTarget) {
      // Carry the small rounding remainder across the first three thresholds so
      // the unlocks remain cumulative (10/50/100/150). The smallest gap is
      // 10 floors and credit is at most 2 floors, so this cannot skip a tier.
      // At master unlock/review, start a fresh full review interval instead.
      this.strategyUnits =
        this.currentStrategy.tier < 3
          ? this.strategyUnits + strategyCredit
          : this.advanceUnits(this.strategyUnits, strategyTarget, strategyCredit);
    }
    return true;
  }

  getCardCost(ownedCount: number): number {
    return TRAINER_DEVELOPMENT.firstCardCost + TRAINER_DEVELOPMENT.additionalCardCost * nonNegativeInt(ownedCount);
  }
  canResearchCard(ownedCount: number, totalCards: number): boolean {
    return (
      ownedCount < totalCards && this.cardUnits >= this.getCardCost(ownedCount) * TRAINER_DEVELOPMENT.unitsPerFloor
    );
  }
  consumeCardResearch(ownedCount: number, totalCards: number): boolean {
    if (!this.canResearchCard(ownedCount, totalCards)) {
      return false;
    }
    this.cardUnits -= this.getCardCost(ownedCount) * TRAINER_DEVELOPMENT.unitsPerFloor;
    return true;
  }
  getPendingStrategyTier(): number | null {
    const tier = this.currentStrategy.tier;
    const target = this.getStrategyTarget();
    return this.strategyUnits >= target * TRAINER_DEVELOPMENT.unitsPerFloor ? Math.min(4, tier + 1) : null;
  }
  getPendingStrategies(): TrainerStrategy[] {
    const tier = this.getPendingStrategyTier();
    return tier === null ? [] : allTrainerStrategies.filter(s => s.tier === tier);
  }
  getAvailableStrategies(_waveIndex?: number): TrainerStrategy[] {
    const tier = this.getPendingStrategyTier() ?? this.currentStrategy.tier;
    return allTrainerStrategies.filter(s => s.tier <= tier);
  }
  hasPendingDevelopment(ownedCount: number, totalCards: number): boolean {
    return this.getPendingStrategyTier() !== null || this.canResearchCard(ownedCount, totalCards);
  }

  /** Only a pending development choice can change the strategy. The caller saves after slot sync. */
  selectStrategy(id: TrainerStrategyId, _waveIndex?: number): boolean {
    const target = getTrainerStrategy(id);
    const pendingTier = this.getPendingStrategyTier();
    if (!target || pendingTier === null || target.tier !== pendingTier) {
      return false;
    }
    if (this.currentStrategy.tier === 4) {
      this.nextReviewAt = this.reviewTarget + this.schedule.reviewInterval;
    } else if (target.tier === 4) {
      // A migrated run may already exceed the final threshold. Do not grant
      // retroactive batches of review rewards on its first master selection.
      this.nextReviewAt = Math.max(
        this.initialReviewAt,
        Math.floor(this.strategyUnits / TRAINER_DEVELOPMENT.unitsPerFloor) + this.schedule.reviewInterval,
      );
    }
    this.selectedId = target.id;
    return true;
  }

  getProgress(ownedCount: number, totalCards: number, markLuck: number) {
    const tier = this.currentStrategy.tier;
    const strategyTarget = this.getStrategyTarget();
    const cardTarget = this.getCardCost(ownedCount);
    const cardUnitsPerFloor = this.getCardUnitsPerFloor(ownedCount, markLuck);
    const strategyUnitsPerFloor = this.getStrategyUnitsPerFloor(markLuck);
    return {
      cardsComplete: ownedCount >= totalCards,
      cardProgress: this.cardUnits / TRAINER_DEVELOPMENT.unitsPerFloor,
      cardTarget,
      cardFloorsLeft: Math.max(
        0,
        Math.ceil((cardTarget * TRAINER_DEVELOPMENT.unitsPerFloor - this.cardUnits) / cardUnitsPerFloor),
      ),
      strategyProgress: this.strategyUnits / TRAINER_DEVELOPMENT.unitsPerFloor,
      strategyTarget,
      strategyFloorsLeft: Math.max(
        0,
        Math.ceil((strategyTarget * TRAINER_DEVELOPMENT.unitsPerFloor - this.strategyUnits) / strategyUnitsPerFloor),
      ),
      nextSlotCount: tier < 4 ? [2, 4, 6, 8, 12][tier + 1] : 12,
    };
  }

  reset(): void {
    this.selectedId = TrainerStrategyId.ROOKIE;
    this.lastCreditedFloor = 0;
    this.cardUnits = 0;
    this.strategyUnits = 0;
    this.nextReviewAt = 0;
  }
  exportSaveData(): TrainerStrategySaveData {
    return {
      selectedStrategyId: this.selectedId,
      development: {
        lastCreditedFloor: this.lastCreditedFloor,
        cardUnits: this.cardUnits,
        strategyUnits: this.strategyUnits,
        nextReviewAt: this.reviewTarget,
        scheduleVersion: 2,
      },
    };
  }
  importSaveData(
    data?: Partial<TrainerStrategySaveData> | null,
    waveIndex = 0,
    mode = globalScene?.gameMode?.modeId,
  ): void {
    this.reset();
    // The session loader supplies the saved mode, since globalScene.gameMode
    // is not restored until after the trainer/card data.
    const schedule = getStrategySchedule(mode);
    const initialReviewAt = schedule.thresholds[4] + schedule.reviewInterval;
    if (data?.selectedStrategyId && getTrainerStrategy(data.selectedStrategyId)) {
      this.selectedId = data.selectedStrategyId;
    }
    const baseline = Math.max(0, nonNegativeInt(waveIndex) - 1);
    const tierMinimum = schedule.thresholds[this.currentStrategy.tier] * TRAINER_DEVELOPMENT.unitsPerFloor;
    if (data?.development) {
      this.lastCreditedFloor = nonNegativeInt(data.development.lastCreditedFloor, baseline);
      this.cardUnits = nonNegativeInt(data.development.cardUnits);
      this.strategyUnits = Math.max(tierMinimum, nonNegativeInt(data.development.strategyUnits));
      if (this.currentStrategy.tier === 4) {
        const savedReview = nonNegativeInt(data.development.nextReviewAt, initialReviewAt);
        if (schedule === STANDARD_STRATEGY_SCHEDULE && data.development.scheduleVersion !== 2) {
          // Legacy 500-floor schedule: restart the review countdown once,
          // preserving all accumulated research/development and the selection.
          this.nextReviewAt = Math.max(
            initialReviewAt,
            Math.floor(this.strategyUnits / TRAINER_DEVELOPMENT.unitsPerFloor) + schedule.reviewInterval,
          );
        } else {
          this.nextReviewAt = Math.max(initialReviewAt, savedReview);
        }
      }
    } else {
      // No historical mark-luck data: credit only a conservative unboosted strategy baseline.
      // Preserve owned cards; do not grant retroactive card research to old saves.
      this.lastCreditedFloor = baseline;
      this.strategyUnits = Math.max(tierMinimum, baseline * TRAINER_DEVELOPMENT.unitsPerFloor);
      if (this.currentStrategy.tier === 4) {
        this.nextReviewAt = Math.max(schedule.thresholds[4], baseline) + schedule.reviewInterval;
      }
    }
  }
}

export const trainerStrategyManager = new TrainerStrategyManager();
