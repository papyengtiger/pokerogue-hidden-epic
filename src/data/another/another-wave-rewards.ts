/** 어나더 게이트 전용 층별 확정 보상. 다른 모드에는 적용하지 않습니다. */
import { globalScene } from "#app/global-scene";
import { modifierTypes } from "#data/data-lists";
import { GameModes } from "#enums/game-modes";

type RewardKey = string;
type WaveRewards = readonly RewardKey[];

/**
 * 메가링 = 기존 MEGA_BRACELET 아이템.
 * 실버볼은 SILVER_POKEBALL, 카드 등급 고정 도구는 CARD_RECORD로 등록되어 있습니다.
 * 미등록 아이템은 다른 아이템으로 대체하지 않고 경고를 기록합니다.
 */
const rewardIds: Record<RewardKey, readonly string[]> = {
  GOLDEN_POKEBALL: ["GOLDEN_POKEBALL"],
  EXP_SHARE: ["EXP_SHARE"],
  EXP_CHARM: ["EXP_CHARM"],
  SUPER_EXP_CHARM: ["SUPER_EXP_CHARM"],
  MAP: ["MAP"],
  TERA_ORB: ["TERA_ORB"],
  ABILITY_CHARM: ["ABILITY_CHARM"],
  MEGA_BRACELET: ["MEGA_BRACELET", "MEGA_RING"],
  DYNAMAX_BAND: ["DYNAMAX_BAND"],
  Z_RING: ["Z_RING"],
  Z_POWER_RING: ["Z_POWER_RING"],
  SILVER_BALL: ["SILVER_BALL", "SILVER_POKEBALL", "SILVER_BALL_CHARM"],
  SHINY_CHARM: ["SHINY_CHARM"],
  MARK_CHARM: ["MARK_CHARM"],
  LOCK_CAPSULE: ["LOCK_CAPSULE"],
  HEALING_CHARM: ["HEALING_CHARM"],
  CARD_READER: ["CARD_RECORD"], // 카드 등급 고정 리롤용 카드레코더
};

const expPair = ["EXP_CHARM", "SUPER_EXP_CHARM"] as const;
const specialWaveRewards: Readonly<Record<number, WaveRewards>> = {
  8: ["EXP_SHARE", ...expPair, "MAP"],
  25: ["TERA_ORB", "EXP_SHARE", "ABILITY_CHARM", ...expPair],
  55: ["MEGA_BRACELET", "DYNAMAX_BAND", "EXP_SHARE", "ABILITY_CHARM", ...expPair],
  95: ["Z_RING", "Z_POWER_RING", "EXP_SHARE", ...expPair, "SILVER_BALL", "ABILITY_CHARM"],
  145: ["EXP_SHARE", "ABILITY_CHARM", "SILVER_BALL", ...expPair, "SHINY_CHARM", "MARK_CHARM"],
  165: ["LOCK_CAPSULE", "HEALING_CHARM"],
  185: ["SILVER_BALL", "SHINY_CHARM", "MARK_CHARM", ...expPair, "HEALING_CHARM"],
  200: ["CARD_READER", "HEALING_CHARM"],
  245: ["SHINY_CHARM", "MARK_CHARM", ...expPair, "HEALING_CHARM"],
  305: ["SHINY_CHARM", "MARK_CHARM", ...expPair, "HEALING_CHARM"],
  355: ["SHINY_CHARM", "MARK_CHARM", ...expPair],
  395: [...expPair],
};

export function getAnotherWaveRewards(wave: number): string[] {
  // 10층마다 지급. 400층은 최종 클리어/엔딩으로 진입하므로 반복 보상에서 제외.
  const isRegularRewardWave = wave > 0 && wave < 400 && wave % 10 === 0;
  const normal: string[] = isRegularRewardWave ? [...expPair] : [];
  // 어나더 게이트: 50·100·150·200·250·300·350층 승리 시 황금볼 1개.
  // 400층은 최종 클리어이므로 정기 보상에서 제외합니다.
  if (isRegularRewardWave && wave % 50 === 0) {
    normal.push("GOLDEN_POKEBALL");
  }
  return [...normal, ...(specialWaveRewards[wave] ?? [])];
}

export function grantAnotherWaveRewards(): void {
  const scene = globalScene;
  const battle = scene.currentBattle;
  if (scene.gameMode?.modeId !== GameModes.ANOTHER || !battle) return;

  const wave = battle.waveIndex;
  const rewards = getAnotherWaveRewards(wave);
  if (!rewards.length) return;

  // 같은 전투에서 BattleEndPhase가 중복 실행되어도 다시 지급하지 않습니다.
  const markerBattle = battle as typeof battle & { anotherWaveRewardsGranted?: boolean };
  if (markerBattle.anotherWaveRewardsGranted) return;
  markerBattle.anotherWaveRewardsGranted = true;

  const registry = modifierTypes as unknown as Record<string, (() => any) | undefined>;
  const granted: string[] = [];
  const skipped: string[] = [];
  for (const rewardId of rewards) {
    const resolvedId = (rewardIds[rewardId] ?? [rewardId]).find(id => typeof registry[id] === "function");
    const factory = resolvedId ? registry[resolvedId] : undefined;
    if (!factory) {
      console.warn("[ANOTHER_REWARD_ID_MISSING]", { wave, rewardId, candidates: rewardIds[rewardId] });
      skipped.push(rewardId);
      continue;
    }

    try {
      const type = factory();
      if (!type || typeof type.newModifier !== "function") {
        console.warn("[ANOTHER_REWARD_UNSUPPORTED]", { wave, rewardId, resolvedId });
        skipped.push(rewardId);
        continue;
      }
      const typed = typeof type.withIdFromFunc === "function" ? type.withIdFromFunc(factory) : type;
      // 최대 중첩 상태에서는 기존 addModifier()가 랜덤 대체 보상을 주므로 사전에 차단.
      const current = scene.modifiers.find(mod => mod.type?.id === resolvedId);
      if (current && typeof current.getMaxStackCount === "function"
          && current.stackCount >= current.getMaxStackCount()) {
        console.info("[ANOTHER_REWARD_STACK_FULL]", { wave, rewardId, resolvedId });
        skipped.push(rewardId);
        continue;
      }
      const success = scene.addModifier(typed.newModifier(), true, false, false, true);
      if (success) granted.push(rewardId);
      else skipped.push(rewardId);
    } catch (error) {
      console.error("[ANOTHER_REWARD_FAILED]", { wave, rewardId, error });
      skipped.push(rewardId);
    }
  }
  if (granted.length) scene.updateModifiers(true, true);
  console.info("[ANOTHER_WAVE_REWARDS]", { wave, granted, skipped });
}
