import { globalScene } from "#app/global-scene";
import { modifierTypes } from "#data/data-lists";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { ArenaTagType } from "#enums/arena-tag-type";
import {
  MoneyMultiplierModifier,
  PersistentModifier,
  PokemonHeldItemModifier,
} from "#modifiers/modifier";
import { type ModifierType, PokemonModifierType } from "#modifiers/modifier-type";
import { BattlePhase } from "#phases/battle-phase";
import { NumberHolder } from "#utils/common";

type RewardItem = readonly [id: Extract<keyof typeof modifierTypes, string>, amount: number];
type RewardPlan = {
  readonly shared: readonly RewardItem[];
  readonly held: readonly RewardItem[];
};

type RewardReceipt = {
  id: string;
  name: string;
  requested: number;
  granted: number;
  perPokemon?: { pokemonId: number; granted: number }[];
};

// Shared modifiers are awarded once per party; held items are awarded to every party member.
const CORE_HELD_REWARDS = [
  ["POWER_UP_WEIGHT", 1],
  ["LIFE_ORB", 3],
  ["LEFTOVERS", 4],
  ["SHELL_BELL", 5],
  ["SIMPLE_BAND", 1],
  ["UNAWARE_BAND", 1],
  ["CRITICAL_BAND", 1],
] as const satisfies readonly RewardItem[];

const ADVANCED_HELD_REWARDS = [
  ["MOLD_BREAKER_BRACER", 1],
  ["SCRAPPY_BELT", 1],
  ["CHOICE_BAND", 1],
  ["CHOICE_SPECS", 1],
  ["CHOICE_SCARF", 1],
  ["ASSAULT_VEST", 1],
] as const satisfies readonly RewardItem[];

// Future reward only: 고대의부적 ×1 / ×2 / ×5. Not awarded until its implementation is ready.
const MYSTERY_TIME_REWARDS = {
  1: {
    shared: [
      ["GOLDEN_EXP_CHARM", 3],
      ["SHINY_CHARM", 2],
      ["MARK_CHARM", 2],
    ],
    held: [
      ["LUCKY_EGG", 5],
      ["GOLDEN_EGG", 5],
      ...CORE_HELD_REWARDS,
    ],
  },
  2: {
    shared: [
      ["GOLDEN_EXP_CHARM", 5],
      ["SHINY_CHARM", 3],
      ["MARK_CHARM", 3],
    ],
    held: [
      ["LUCKY_EGG", 10],
      ["GOLDEN_EGG", 10],
      ...CORE_HELD_REWARDS,
      ...ADVANCED_HELD_REWARDS,
    ],
  },
  3: {
    shared: [
      ["GOLDEN_EXP_CHARM", 10],
      ["SHINY_CHARM", 4],
      ["MARK_CHARM", 4],
      ["HEALING_CHARM", 5],
      ["ABILITY_CHARM", 4],
      ["AMULET_COIN", 5],
      ["COIN_CASE", 3],
      ["ROGUE_RADAR", 1],
      ["SYNCHRO_MACHINE", 1],
    ],
    held: [
      ["LUCKY_EGG", 20],
      ["GOLDEN_EGG", 20],
      ...CORE_HELD_REWARDS,
      ...ADVANCED_HELD_REWARDS,
      ["CHAMPION_BELT", 1],
      ["SCHOLAR_TOME", 1],
    ],
  },
} as const satisfies Record<1 | 2 | 3, RewardPlan>;

/** 미스터리타임 단계별 보스 격파 보상. */
export class MysteryTimeRewardPhase extends BattlePhase {
  public readonly phaseName = "MysteryTimeRewardPhase";

  private readonly rank: ReturnType<typeof mysteryTimeManager.getRank>;
  private readonly bossName: string;
  private readonly battle = globalScene.currentBattle;

  constructor() {
    super();

    /*
     * Phase가 실행되기 전에 MysteryTimeManager가 초기화될 가능성에
     * 대비해서 큐에 들어가는 시점의 등급을 복사한다.
     */
    this.rank = mysteryTimeManager.getRank();
    this.bossName = mysteryTimeManager.getBossName();
  }

  public start(): void {
    super.start();

    /*
     * 중복 지급 방지.
     */
    if (this.battle !== globalScene.currentBattle
      || !mysteryTimeManager.isFinalWave(this.battle.waveIndex)
      || !mysteryTimeManager.isBossDefeated()
      || mysteryTimeManager.isRewardGranted()) {
      console.warn("[MYSTERY_TIME_REWARD_ALREADY_GRANTED]", {
        rank: this.rank,
      });

      this.end();
      return;
    }

    /*
     * ========================================
     * 1. 골드 / 로그포인트
     * ========================================
     *
     * 몬스터소굴보다 조금 높은 보상.
     */
    // Claim before any side effects so duplicate queued phases cannot pay twice.
    mysteryTimeManager.markRewardGranted();

    // Persist the account unlock before granting run/RP rewards, avoiding an early
    // account-only save of newly granted RP while the session still points at the boss.
    void this.unlockAndGrantRewards();
  }

  private async unlockAndGrantRewards(): Promise<void> {
    const unlocked = await globalScene.gameData.unlockMysteryTimeRankOnBossClear(this.rank);
    if (this.battle !== globalScene.currentBattle || globalScene.phaseManager.getCurrentPhase() !== this) {
      return;
    }
    // A session-out-of-date response can enqueue a reload and clear the current phase queue.
    if (globalScene.phaseManager.hasPhaseOfType("ReloadSessionPhase")) {
      this.end();
      return;
    }
    const moneyMultipliers = [0, 3, 5, 7] as const;
    const roguePointRewards = [0, 100, 200, 350] as const;

    const moneyMultiplier = moneyMultipliers[this.rank] ?? 3;

    const roguePoints = roguePointRewards[this.rank] ?? 100;

    const moneyAmount = new NumberHolder(globalScene.getWaveMoneyAmount(moneyMultiplier));

    globalScene.applyModifiers(MoneyMultiplierModifier, true, moneyAmount);

    /*
     * 해피아워도 정상 적용.
     */
    if (globalScene.arena.getTag(ArenaTagType.HAPPY_HOUR)) {
      moneyAmount.value *= 2;
    }

    if (moneyAmount.value > 0) {
      globalScene.addMoney(moneyAmount.value);
    }

    if (roguePoints > 0) {
      globalScene.gameData.addRoguePoints(roguePoints);

      globalScene.updateroguePointText();
    }

    const plan = MYSTERY_TIME_REWARDS[this.rank];

    const sharedRewards = plan.shared.map(([id, amount]) => this.grantSharedItem(id, amount));
    const heldRewards = plan.held.map(([id, amount]) => this.grantHeldItemToEntireParty(id, amount));

    // Batch all modifier updates once the full reward plan is applied.
    globalScene.updateModifiers(true);

    const userLocale = navigator.language || "ko-KR";
    const formattedMoney = moneyAmount.value.toLocaleString(userLocale);
    const formattedRoguePoints = roguePoints.toLocaleString(userLocale);

    const sharedGranted = sharedRewards.reduce((total, item) => total + item.granted, 0);
    const sharedRequested = sharedRewards.reduce((total, item) => total + item.requested, 0);
    const heldGranted = heldRewards.reduce((total, item) => total + item.granted, 0);
    const heldRequested = heldRewards.reduce((total, item) => total + item.requested, 0);

    console.log("[MYSTERY_TIME_BOSS_REWARD]", {
      rank: this.rank,
      moneyMultiplier,
      money: moneyAmount.value,
      roguePoints,
      sharedRewards,
      heldRewards,
      sharedGranted,
      sharedRequested,
      heldGranted,
      heldRequested,
    });

    globalScene.ui.showText(
      [
        `${this.bossName}를 쓰러뜨렸다!`,
        "",
        `미스터리타임 ${this.rank}단계 보상을 획득했다!`,
        ...(unlocked ? [
          unlocked.saved
            ? `미스터리타임 ${unlocked.rank}단계가 영구 해금되었다!`
            : `미스터리타임 ${unlocked.rank}단계 해금 저장에 실패했다. 다시 토벌하면 재시도할 수 있다.`,
        ] : []),
        `골드 ${formattedMoney}`,
        `로그포인트 ${formattedRoguePoints} RP`,
        `파티 공용 도구 ×${sharedGranted}`,
        `파티원 지닌도구 합계 ×${heldGranted}`,
        ...(sharedGranted < sharedRequested || heldGranted < heldRequested
          ? ["중첩 한도 또는 지급 조건으로 일부 도구가 제외되었다."]
          : []),
      ].join("\n"),
      null,
      () => {
        const countdownPhase = globalScene.phaseManager.create("MysteryTimeCountdownPhase", () => {
          console.log("[MYSTERY_TIME_EXIT_COUNTDOWN_COMPLETE]", {
            wave: globalScene.currentBattle.waveIndex,
          });

          globalScene.toggleMysteryTimeGrayscale(false);

          // 카운트다운이 완전히 끝난 뒤
          // 미스터리타임 상태 종료
          mysteryTimeManager.finish();

          // 미스터리타임 BGM 잠금 해제 후
          // 현재 바이옴 BGM으로 복귀
          globalScene.playBgm(undefined, true);

          // 기존 보상 Phase 종료
          this.end();
        });

        const overridden = globalScene.phaseManager.overridePhase(countdownPhase);

        if (overridden) {
          console.log("[MYSTERY_TIME_EXIT_COUNTDOWN_START]", {
            wave: globalScene.currentBattle.waveIndex,
          });

          return;
        }

        /*
         * 예외적으로 override 실패 시
         * 게임 진행이 막히지 않도록 바로 종료.
         */
        console.warn("[MYSTERY_TIME_EXIT_COUNTDOWN_OVERRIDE_FAILED]", {
          wave: globalScene.currentBattle.waveIndex,
        });

        mysteryTimeManager.finish();
        globalScene.toggleMysteryTimeGrayscale(false);

        globalScene.playBgm(undefined, true);

        this.end();
      },
      null,
      true,
    );
  }

  /** Construct the registered item type with the same persistent ID used by shop rewards. */
  private createRewardType(id: RewardItem[0]): ModifierType | null {
    const factory = modifierTypes[id];
    const type = factory();
    type.withIdFromFunc(factory);
    if (!type.id) {
      console.warn("[MYSTERY_TIME_REWARD_INVALID_ID]", { id });
      return null;
    }
    return type;
  }

  /**
   * Add no more than the matching modifier's remaining capacity.
   * Use the engine's match() contract (not a broad instanceof check) so EXP
   * charm tiers and the two CategoryPowerBoostModifier variants stay distinct.
   * Preclamping also avoids addModifier()'s automatic full-stack replacement.
   */
  private grantCappedModifier(modifier: PersistentModifier, amount: number): number {
    const findMatching = () => globalScene.findModifier(existing => modifier.match(existing), true);
    const existing = findMatching();
    const before = existing?.getStackCount() ?? 0;
    const maxCount = (existing ?? modifier).getMaxStackCount();
    const grantCount = Math.min(amount, Math.max(0, maxCount - before));

    if (!Number.isFinite(grantCount) || grantCount <= 0) {
      return 0;
    }

    modifier.stackCount = grantCount;
    if (!globalScene.addModifier(modifier, true, false, false, true)) {
      return 0;
    }

    const after = findMatching()?.getStackCount() ?? before;
    return Math.max(0, Math.min(grantCount, after - before));
  }

  private grantSharedItem(id: RewardItem[0], amount: number): RewardReceipt {
    const type = this.createRewardType(id);
    const modifier = type?.newModifier();
    const granted = modifier instanceof PersistentModifier && !(modifier instanceof PokemonHeldItemModifier)
      ? this.grantCappedModifier(modifier, amount)
      : 0;

    return { id, name: type?.name ?? id, requested: amount, granted };
  }

  /** Each current player party member receives the specified number of copies. */
  private grantHeldItemToEntireParty(id: RewardItem[0], amount: number): RewardReceipt {
    const type = this.createRewardType(id);
    const party = globalScene.getPlayerParty();
    const perPokemon: { pokemonId: number; granted: number }[] = [];

    for (const pokemon of party) {
      let granted = 0;
      if (type instanceof PokemonModifierType && !type.selectFilter?.(pokemon)) {
        const modifier = type.newModifier(pokemon);
        if (modifier instanceof PokemonHeldItemModifier) {
          granted = this.grantCappedModifier(modifier, amount);
        }
      }
      perPokemon.push({ pokemonId: pokemon.id, granted });
    }

    return {
      id,
      name: type?.name ?? id,
      requested: amount * party.length,
      granted: perPokemon.reduce((total, entry) => total + entry.granted, 0),
      perPokemon,
    };
  }
}
