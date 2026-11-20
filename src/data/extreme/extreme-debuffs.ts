/** 5.1.3 배포 번들의 익스트림 전용 디버프 카드 수치. */
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { globalScene } from "#app/global-scene";

export const EXTREME_DEBUFF_EFFECTS = {
  bestLoyalty: { INCOMING_DAMAGE: 1.2 },
  captureTime: { BALL_REWARD_WEIGHT: 0.75 },
  diligent: { EV_GAIN: 0.75 },
  frugal: { SHOP_PRICE: 1.25, HEALING_ITEM_PRICE: 1.25, REROLL_PRICE: 1.25 },
  growTogether: { COMPANION_EXP: 0.75 },
  harmonyOfAll: { SUPER_EFFECTIVE_DAMAGE: 0.9, NOT_VERY_EFFECTIVE_DAMAGE: 0.9, QUARTER_EFFECTIVE_DAMAGE: 0.9 },
  notVeryEffectivePower: { NOT_VERY_EFFECTIVE_DAMAGE: 0.8, QUARTER_EFFECTIVE_DAMAGE: 0.8 },
  oneMoreOne: { REWARD_COUNT: 0.5 },
  ppSaver: { PP_COST: 2 },
  smallProfit: { EXP_GAIN: 0.8, GOLD_GAIN: 0.8, RP_GAIN: 0.8 },
  superEffective: { SUPER_EFFECTIVE_DAMAGE: 0.8 },
  sweetReward: { CANDY_REWARD: 0.75 },
  weAreFriends: { CATCH_RATE: 0.8 },
} as const;

export const EXTREME_DEBUFF_INFO: Record<keyof typeof EXTREME_DEBUFF_EFFECTS, { name: string; description: string }> = {
  bestLoyalty: { name: "갈라진 의리", description: "받는 기술 피해 +20%" },
  captureTime: { name: "쓴맛의 보물상자", description: "고급 포획 볼 보상 가중치 -25%" },
  diligent: { name: "멈춘 성장", description: "노력치 획득 -25%" },
  frugal: { name: "과대가격", description: "상점·회복 도구·리롤 비용 +25%" },
  growTogether: { name: "낯선 동료", description: "동료 경험치 -25%" },
  harmonyOfAll: { name: "불협화음", description: "상성이 있는 공격의 피해 -10%" },
  notVeryEffectivePower: { name: "감쇠 수정", description: "반감·이중 반감 기술 피해 -20%" },
  oneMoreOne: { name: "사라진 보상", description: "기본 보상 선택지 1개 감소" },
  ppSaver: { name: "마력 고갈", description: "기술 사용 PP 소모 2배" },
  smallProfit: { name: "새어 나가는 동전", description: "경험치·골드·전투 RP 획득 -20%" },
  superEffective: { name: "약해진 불꽃", description: "효과가 굉장한 기술 피해 -20%" },
  sweetReward: { name: "쓰라린 사탕", description: "사탕 획득 -25%" },
  weAreFriends: { name: "포켓볼 탈출", description: "포획 보정 -20%" },
};

export type ExtremeDebuffId = keyof typeof EXTREME_DEBUFF_EFFECTS;
export type ExtremeDebuffFactor = keyof {
  INCOMING_DAMAGE: 0; BALL_REWARD_WEIGHT: 0; EV_GAIN: 0; SHOP_PRICE: 0;
  HEALING_ITEM_PRICE: 0; REROLL_PRICE: 0; COMPANION_EXP: 0; SUPER_EFFECTIVE_DAMAGE: 0;
  NOT_VERY_EFFECTIVE_DAMAGE: 0; QUARTER_EFFECTIVE_DAMAGE: 0; REWARD_COUNT: 0;
  PP_COST: 0; EXP_GAIN: 0; GOLD_GAIN: 0; RP_GAIN: 0; CANDY_REWARD: 0; CATCH_RATE: 0;
};

export function isExtremeClassic(): boolean {
  return globalScene.gameMode?.modeId === GameModes.CLASSIC
    && globalScene.gameMode?.difficulty === GameDifficulty.EXTREME;
}

export function getExtremeCardFactor(key: ExtremeDebuffFactor): number {
  if (!isExtremeClassic()) return 1;
  const choices = globalScene.gameMode.extremeRun?.choices ?? {};
  let factor = 1;
  for (const choice of Object.values(choices)) {
    const effects = EXTREME_DEBUFF_EFFECTS[choice?.id as ExtremeDebuffId];
    if (effects) factor *= (effects as Partial<Record<ExtremeDebuffFactor, number>>)[key] ?? 1;
  }
  return factor;
}

export function isExtremeCardWave(wave: number): boolean {
  return isExtremeClassic() && (wave === 1 || (wave % 10 === 0 && ![30,60,90,120,150].includes(wave)));
}

export function getAvailableExtremeCards(): ExtremeDebuffId[] {
  const used = new Set(Object.values(globalScene.gameMode.extremeRun?.choices ?? {}).map(c => c.id));
  return (Object.keys(EXTREME_DEBUFF_EFFECTS) as ExtremeDebuffId[]).filter(id => !used.has(id));
}
