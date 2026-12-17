import { TrapCategory } from "#enums/trap-category";
import { TrapGrade } from "#enums/trap-grade";
import { TrapType } from "#enums/trap-type";

export interface TrapDefinition {
  readonly type: TrapType;
  readonly name: string;
  readonly grade: TrapGrade;
  readonly category: TrapCategory;
  readonly description: string;
  /** 배열의 첫 번째 원소가 1단계. 없는 경우 단일 형태. */
  readonly variants?: readonly [string, string, string];
}

/** 설계 목록. 실제 출현 여부는 trap-manager.ts의 팩토리 등록으로 결정합니다. */
export const TRAP_DEFINITIONS: readonly TrapDefinition[] = [
  // NORMAL
  {
    type: TrapType.STEALTH_ROCK,
    name: "스텔스록함정",
    description: "출전 시 바위 상성에 따른 스텔스록 피해를 받는다.",
    grade: TrapGrade.NORMAL,
    category: TrapCategory.FIELD,
  },
  {
    type: TrapType.SPIKES,
    name: "압정함정",
    description: "지면에 닿는 포켓몬이 압정 중첩 수에 따른 피해를 받는다.",
    grade: TrapGrade.NORMAL,
    category: TrapCategory.FIELD,
    variants: ["1스택", "2스택", "3스택"],
  },
  {
    type: TrapType.TRAP_BIND,
    name: "구속함정",
    description: "이번 전투 동안 교체·도주를 제한한다.",
    grade: TrapGrade.NORMAL,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.POISON,
    name: "독함정",
    description: "독 상태로 만든다.",
    grade: TrapGrade.NORMAL,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.CONFUSION,
    name: "혼란함정",
    description: "혼란 상태로 만든다.",
    grade: TrapGrade.NORMAL,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.TELEPORT,
    name: "워프함정",
    description: "전투 종료 후 다른 바이옴으로 이동한다.",
    grade: TrapGrade.NORMAL,
    category: TrapCategory.MOVEMENT,
  },
  // SUPER
  {
    type: TrapType.PARALYSIS,
    name: "마비함정",
    description: "마비 상태로 만든다.",
    grade: TrapGrade.SUPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.BURN,
    name: "화상함정",
    description: "화상 상태로 만든다.",
    grade: TrapGrade.SUPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.FROSTBITE,
    name: "동상함정",
    description: "동상 상태로 만든다.",
    grade: TrapGrade.SUPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.SLEEP,
    name: "수면함정",
    description: "잠듦 상태로 만든다.",
    grade: TrapGrade.SUPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.FLINCH,
    name: "풀죽음함정",
    description: "1턴간 풀죽게 한다.",
    grade: TrapGrade.SUPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.ITEM_SEAL,
    name: "도구봉인함정",
    description: "각 대상의 지닌도구 하나를 이번 전투 동안 봉인한다.",
    grade: TrapGrade.SUPER,
    category: TrapCategory.SEAL,
  },
  // HYPER
  {
    type: TrapType.TOXIC,
    name: "맹독함정",
    description: "맹독 상태로 만든다.",
    grade: TrapGrade.HYPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.FREEZE,
    name: "빙결함정",
    description: "빙결 상태로 만든다.",
    grade: TrapGrade.HYPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.HEAL_BLOCK,
    name: "회복봉인함정",
    description: "최대 5턴간 HP 회복을 제한한다.",
    grade: TrapGrade.HYPER,
    category: TrapCategory.SEAL,
  },
  {
    type: TrapType.STAT_RESET,
    name: "랭크초기화함정",
    description: "모든 능력치 랭크를 0으로 만든다.",
    grade: TrapGrade.HYPER,
    category: TrapCategory.STAT,
  },
  {
    type: TrapType.SALT_CURE,
    name: "소금절이함정",
    description: "매 턴 최대 HP의 1/8 피해를 준다. 물·강철 타입은 1/4 피해.",
    grade: TrapGrade.HYPER,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.MOVE_SEAL,
    name: "기술봉인함정",
    description: "각 대상의 기술 하나를 이번 전투 동안 봉인한다.",
    grade: TrapGrade.HYPER,
    category: TrapCategory.SEAL,
  },
  // ROGUE
  {
    type: TrapType.EXPLOSION,
    name: "폭발함정",
    description: "파티 전체에 최대 HP의 50% 피해를 준다. 최소 HP 1 및 기존 피해 보정 적용.",
    grade: TrapGrade.ROGUE,
    category: TrapCategory.DAMAGE,
  },
  {
    type: TrapType.STAT_INVERT,
    name: "역전함정",
    description: "능력치 랭크를 반전시킨다.",
    grade: TrapGrade.ROGUE,
    category: TrapCategory.STAT,
  },
  {
    type: TrapType.CURSE,
    name: "저주함정",
    description: "매 턴 최대 HP의 1/4 피해를 준다.",
    grade: TrapGrade.ROGUE,
    category: TrapCategory.STATUS,
  },
  {
    type: TrapType.ABILITY_SEAL,
    name: "특성봉인함정",
    description: "해당 단계의 특성 또는 패시브를 이번 전투 동안 봉인한다.",
    grade: TrapGrade.ROGUE,
    category: TrapCategory.SEAL,
    variants: ["특성", "패시브", "특성·패시브"],
  },
  {
    type: TrapType.ITEM_BAN,
    name: "도구금지함정",
    description: "이번 전투 동안 지닌도구 및 트레이너 도구 사용을 제한한다.",
    grade: TrapGrade.ROGUE,
    category: TrapCategory.SEAL,
  },
  {
    type: TrapType.TAUNT,
    name: "도발함정",
    description: "최대 3턴간 변화기 사용을 제한한다.",
    grade: TrapGrade.ROGUE,
    category: TrapCategory.STATUS,
  },
  // HAZARD
  {
    type: TrapType.BIG_EXPLOSION,
    name: "대폭발함정",
    description: "파티 전체에 최대 HP의 75% 피해를 준다. 최소 HP 1 및 기존 피해 보정 적용.",
    grade: TrapGrade.HAZARD,
    category: TrapCategory.DAMAGE,
  },
  {
    type: TrapType.POKEMON_SEAL,
    name: "포켓몬봉인함정",
    description: "대상 진영의 포켓몬 한 마리를 봉인한다. 어느 한쪽이라도 전투 가능 개체가 1마리 이하면 실패한다.",
    grade: TrapGrade.HAZARD,
    category: TrapCategory.SEAL,
  },
  {
    type: TrapType.SHOP_SEAL,
    name: "상점봉인함정",
    description: "이번 층 일반 상점 및 리롤을 봉인한다. 무료 보상은 유지된다.",
    grade: TrapGrade.HAZARD,
    category: TrapCategory.SEAL,
  },
  {
    type: TrapType.TYPE_RANDOMIZE,
    name: "타입변조함정",
    description: "해당 단계의 타입을 이번 전투 동안 무작위 변경한다. 미스터리·스텔라 제외.",
    grade: TrapGrade.HAZARD,
    category: TrapCategory.TRANSFORM,
    variants: ["제1타입", "제2타입", "두 타입"],
  },
  {
    type: TrapType.ABILITY_RANDOMIZE,
    name: "특성변조함정",
    description: "해당 단계의 특성 또는 패시브를 이번 전투 동안 무작위 변경한다.",
    grade: TrapGrade.HAZARD,
    category: TrapCategory.TRANSFORM,
    variants: ["특성", "패시브", "특성·패시브"],
  },
  {
    type: TrapType.MOVE_RANDOMIZE,
    name: "기술변조함정",
    description: "보유 기술을 이번 전투 동안 무작위 변경한다.",
    grade: TrapGrade.HAZARD,
    category: TrapCategory.TRANSFORM,
  },
];

const definitionsByType = new Map(TRAP_DEFINITIONS.map(definition => [definition.type, definition]));

export function getTrapDefinition(type: TrapType): TrapDefinition {
  const definition = definitionsByType.get(type);
  if (!definition) {
    throw new Error(`Unregistered trap type: ${type}`);
  }
  return definition;
}

/** Detailed radar text includes the rolled variant, but never predicts a random outcome. */
export function getTrapDescription(type: TrapType, variant = 1): string {
  const definition = getTrapDefinition(type);
  const detail = definition.variants?.[variant - 1];
  return detail ? `${detail}: ${definition.description}` : definition.description;
}
