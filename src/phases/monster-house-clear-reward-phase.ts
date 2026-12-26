import { globalScene } from "#app/global-scene";
import { type MonsterHouseRank, monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { ArenaTagType } from "#enums/arena-tag-type";
import { ModifierTier } from "#enums/modifier-tier";
import { MoneyMultiplierModifier } from "#modifiers/modifier";
import {
  getMonsterHouseModifierTypeOptions,
  isExcludedMonsterHouseReward,
  type ModifierType,
  type ModifierTypeOption,
  PokemonModifierType,
} from "#modifiers/modifier-type";
import { BattlePhase } from "#phases/battle-phase";
import { NumberHolder } from "#utils/common";

/**
 * 몬스터소굴 완전 소탕 시 경험치·골드·로그포인트를 지급한다.
 *
 * 이 Phase는 큐에 추가되는 순간 소굴 정보를 복사한다.
 * 따라서 앞선 BattleEndPhase 등에서 소굴 매니저가 초기화되더라도
 * 계산에 필요한 등급과 경험치 정보가 사라지지 않는다.
 *
 * 아이템 보상은 몬스터소굴 전용 후보에서 추첨하여 이 Phase에서 직접 지급한다.
 */
export class MonsterHouseClearRewardPhase extends BattlePhase {
  public readonly phaseName = "MonsterHouseClearRewardPhase";

  private readonly rank: MonsterHouseRank;
  private readonly totalEnemies: number;
  private readonly defeatedEnemies: number;
  private readonly capturedEnemies: number;
  private readonly baseExpValue: number;

  constructor() {
    super();

    this.rank = monsterHouseManager.getRank();
    this.totalEnemies = monsterHouseManager.getTotalEnemies();
    this.defeatedEnemies = monsterHouseManager.getDefeatedEnemies();
    this.capturedEnemies = monsterHouseManager.getCapturedEnemies();

    this.baseExpValue = monsterHouseManager
      .getMembers()
      .reduce((total, pokemon) => total + Math.max(0, Number(pokemon?.getExpValue?.() ?? 0)), 0);
  }

  public start(): void {
    super.start();
    const battle = globalScene.currentBattle;
    void this.grantAndShow().catch(error => {
      console.error("[MONSTER_HOUSE_CLEAR_REWARD_FAILED]", error);
      // The clear was already registered. Never automatically grant rewards
      // again after a partial failure, or EXP/money/RP could be duplicated.
      if (globalScene.currentBattle === battle && globalScene.phaseManager.getCurrentPhase() === this) {
        this.end();
      }
    });
  }

  private async grantAndShow(): Promise<void> {
    const battle = globalScene.currentBattle;
    const expBonusRates = [0, 0.25, 0.35, 0.5, 0.7, 1] as const;

    const moneyMultipliers = [0, 2, 3, 4, 6, 10] as const;

    const roguePointRewards = [0, 50, 100, 200, 350, 500] as const;

    const expBonusRate = expBonusRates[this.rank] ?? 0;

    const moneyMultiplier = moneyMultipliers[this.rank] ?? 0;

    const roguePoints = roguePointRewards[this.rank] ?? 0;

    const bonusExp = Math.max(0, Math.round(this.baseExpValue * expBonusRate));

    const moneyAmount = new NumberHolder(globalScene.getWaveMoneyAmount(moneyMultiplier));

    globalScene.applyModifiers(MoneyMultiplierModifier, true, moneyAmount);

    if (globalScene.arena.getTag(ArenaTagType.HAPPY_HOUR)) {
      moneyAmount.value *= 2;
    }

    if (bonusExp > 0) {
      // A clear bonus is extra EXP, not another defeated enemy.
      globalScene.applyPartyExp(bonusExp, false);
    }

    if (moneyAmount.value > 0) {
      globalScene.addMoney(moneyAmount.value);
    }

    if (roguePoints > 0) {
      globalScene.gameData.addRoguePoints(roguePoints);

      globalScene.updateroguePointText();
    }

    const itemRewards = this.generateItemRewards();

    const itemRewardNames = await this.grantAllItemRewards(itemRewards);
    if (globalScene.currentBattle !== battle || globalScene.phaseManager.getCurrentPhase() !== this) {
      return;
    }

    const userLocale = navigator.language || "ko-KR";

    const formattedExp = bonusExp.toLocaleString(userLocale);

    const formattedMoney = moneyAmount.value.toLocaleString(userLocale);

    const formattedRoguePoints = roguePoints.toLocaleString(userLocale);

    console.log("[MONSTER_HOUSE_CLEAR_REWARD]", {
      rank: this.rank,
      totalEnemies: this.totalEnemies,
      defeatedEnemies: this.defeatedEnemies,
      capturedEnemies: this.capturedEnemies,
      baseExpValue: this.baseExpValue,
      expBonusRate,
      bonusExp,
      moneyMultiplier,
      money: moneyAmount.value,
      roguePoints,
    });

    const itemRewardText = itemRewardNames.length > 0 ? `아이템: ${itemRewardNames.join(", ")}` : "아이템 보상 없음";

    globalScene.ui.showText(
      [
        `몬스터소굴 ${this.rank}등급을 완전히 소탕했다!`,
        `추가 경험치 ${formattedExp}`,
        `골드 ${formattedMoney}`,
        `로그포인트 ${formattedRoguePoints} RP`,
        itemRewardText,
      ].join("\n"),
      null,
      () => this.end(),
      null,
      true,
    );
  }
  private getItemRewardTiers(): ModifierTier[] {
    switch (this.rank) {
      case 1:
        return [ModifierTier.GREAT, ModifierTier.GREAT, ModifierTier.GREAT];

      case 2:
        return [ModifierTier.GREAT, ModifierTier.GREAT, ModifierTier.ULTRA];

      case 3:
        return [ModifierTier.ULTRA, ModifierTier.ULTRA, ModifierTier.ULTRA];

      case 4:
        return [ModifierTier.ULTRA, ModifierTier.ULTRA, ModifierTier.ROGUE];

      case 5:
        return [ModifierTier.ROGUE, ModifierTier.ROGUE, ModifierTier.MASTER];

      default:
        return [];
    }
  }

  private generateItemRewards(): ModifierTypeOption[] {
    return getMonsterHouseModifierTypeOptions(this.getItemRewardTiers(), globalScene.getPlayerParty());
  }

  private async grantReward(modifierType: ModifierType): Promise<number> {
    const mode = modifierType.getRogueShopPurchaseMode();

    /*
     * 포켓몬 지닌물건:
     * 파티원마다 동일한 아이템을 각각 지급한다.
     */
    if (modifierType instanceof PokemonModifierType) {
      let grantedCount = 0;

      for (const pokemon of globalScene.getPlayerParty()) {
        const filterMessage = modifierType.selectFilter?.(pokemon);

        if (filterMessage) {
          console.log("[MONSTER_HOUSE_HELD_REWARD_SKIPPED]", {
            item: modifierType.name,
            pokemon: pokemon.name,
            reason: filterMessage,
          });

          continue;
        }

        try {
          const modifier = modifierType.newModifier(pokemon);
          if (modifier && await globalScene.addModifier(modifier, true, false, false, true)) {
            grantedCount++;
          }
        } catch (error) {
          console.error("[MONSTER_HOUSE_HELD_REWARD_FAILED]", { item: modifierType.name, id: pokemon.id, error });
        }
      }

      return grantedCount;
    }

    /*
     * 트레이너 도구:
     * 파티 공용이므로 modifier를 한 번 추가한다.
     */
    if (mode === "TRAINER_LOADOUT") {
      const modifier = modifierType.newModifier();

      if (!modifier) {
        return 0;
      }

      const added = await globalScene.addModifier(modifier, true, false, false, true);

      return added ? 1 : 0;
    }

    /*
     * 몬스터볼·바우처 등 즉시 지급 아이템
     */
    const modifier = modifierType.newModifier();

    if (!modifier) {
      return 0;
    }

    const added = await globalScene.addModifier(modifier, true, false, false, true);

    return added ? 1 : 0;
  }

  private async grantAllItemRewards(rewards: ModifierTypeOption[]): Promise<string[]> {
    const rewardNames: string[] = [];

    for (const reward of rewards) {
      const modifierType = reward.type;

      if (!modifierType || isExcludedMonsterHouseReward(modifierType)) {
        continue;
      }

      let grantedCount = 0;
      try {
        grantedCount = await this.grantReward(modifierType);
      } catch (error) {
        console.error("[MONSTER_HOUSE_ITEM_REWARD_FAILED]", { item: modifierType.name, error });
        continue;
      }

      if (grantedCount > 0) {
        rewardNames.push(modifierType.name);
      }

      console.log("[MONSTER_HOUSE_ITEM_REWARD]", {
        rank: this.rank,
        item: modifierType.name,
        mode: modifierType.getRogueShopPurchaseMode(),
        grantedCount,
      });
    }

    globalScene.updateModifiers(true);

    return rewardNames;
  }
}
