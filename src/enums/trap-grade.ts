export enum TrapGrade {
  NORMAL,
  SUPER,
  HYPER,
  ROGUE,
  HAZARD,
}

/** 함정 발생이 확정된 후 등급을 고르는 상대 가중치 (초기 밸런스안). */
export const TRAP_GRADE_WEIGHTS: Readonly<Record<TrapGrade, number>> = {
  [TrapGrade.NORMAL]: 50,
  [TrapGrade.SUPER]: 25,
  [TrapGrade.HYPER]: 15,
  [TrapGrade.ROGUE]: 8,
  [TrapGrade.HAZARD]: 2,
};

export const TRAP_GRADE_NAMES: Readonly<Record<TrapGrade, string>> = {
  [TrapGrade.NORMAL]: "노말",
  [TrapGrade.SUPER]: "슈퍼",
  [TrapGrade.HYPER]: "하이퍼",
  [TrapGrade.ROGUE]: "로그",
  [TrapGrade.HAZARD]: "해저드",
};
