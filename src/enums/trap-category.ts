export enum TrapCategory {
  DAMAGE,
  STATUS,
  FIELD,
  RESOURCE,
  SEAL,
  STAT,
  MOVEMENT,
  TRANSFORM,
}

export enum SpikesTrapGrade {
  GRADE_1 = 1,
  GRADE_2 = 2,
  GRADE_3 = 3,
}

/** 함정의 변형 단계. 위험도(TrapGrade)와는 별개입니다. */
export enum TrapVariant {
  STAGE_1 = 1,
  STAGE_2 = 2,
  STAGE_3 = 3,
}
