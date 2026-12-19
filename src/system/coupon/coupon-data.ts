import { VoucherType } from "#system/voucher";

export type CouponReward =
  | {
      type: "ROGUE_POINTS";
      amount: number;
    }
  | {
      type: "VOUCHER";
      voucherType: VoucherType;
      amount: number;
    }
  | {
      type: "BANK_GOLD";
      amount: number;
    }
  | {
      type: "STORAGE_ITEM";
      itemId: string;
      amount: number;
    };

export interface CouponData {
  /** 실제 입력할 쿠폰 코드 */
  code: string;

  /** 쿠폰 표시 이름 */
  name: string;

  /** 사용 가능 시작 시각 */
  startAt?: string;

  /** 사용 가능 종료 시각 */
  endAt?: string;

  /** 쿠폰 보상 */
  rewards: CouponReward[];
}

/**
 * 모든 쿠폰은 여기에 등록합니다.
 *
 * 날짜는 ISO 8601 형식을 사용합니다.
 * +09:00 = 한국 표준시(KST)
 */
export const coupons: Record<string, CouponData> = {
  CHUSEOK2026POKEROGUE: {
    code: "CHUSEOK2026POKEROGUE",
    name: "2026 추석 기념 쿠폰",

    startAt: "2026-09-23T00:00:00+09:00",
    endAt: "2026-10-09T23:59:59+09:00",

    rewards: [
      {
        type: "ROGUE_POINTS",
        amount: 30000,
      },
      {
        type: "BANK_GOLD",
        amount: 30000,
      },
      {
        type: "STORAGE_ITEM",
        itemId: "GOLDEN_EXP_CHARM",
        amount: 50,
      },
      {
        type: "STORAGE_ITEM",
        itemId: "SHINY_CHARM",
        amount: 40,
      },
      {
        type: "STORAGE_ITEM",
        itemId: "MARK_CHARM",
        amount: 40,
      },
      {
        type: "STORAGE_ITEM",
        itemId: "GOLDEN_EGG",
        amount: 40,
      },
      {
        type: "STORAGE_ITEM",
        itemId: "LUCKY_EGG",
        amount: 40,
      },
    ],
  },

  HIDDENEPICBETA: {
    code: "HIDDENEPICBETA",
    name: "히든 에픽 공개 베타 출시 기념",
    startAt: "2026-10-26T00:00:00+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "BANK_GOLD", amount: 10000 },
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 2 },
    ],
  },

  HALLOWEEN2026: {
    code: "HALLOWEEN2026",
    name: "2026 할로윈 특전",
    startAt: "2026-10-26T00:00:00+09:00",
    endAt: "2026-11-07T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 3000 },
      { type: "BANK_GOLD", amount: 5000 },
      { type: "STORAGE_ITEM", itemId: "SHINY_CHARM", amount: 1 },
      { type: "STORAGE_ITEM", itemId: "MARK_CHARM", amount: 1 },
    ],
  },

  THANKYOU2026: {
    code: "THANKYOU2026",
    name: "히든 에픽 서비스 감사 쿠폰",
    startAt: "2026-10-26T00:00:00+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 2000 },
      { type: "BANK_GOLD", amount: 10000 },
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 3 },
    ],
  },
  /** 2026-10-27 저장 데이터 롤백 방지 패치 사과 보상 */
  SAVEFIX2026: {
    code: "SAVEFIX2026",
    name: "히든 에픽 저장 데이터 안정화 사과 보상",
    startAt: "2026-10-27T00:00:00+09:00",
    endAt: "2026-11-10T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 5 },
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 10 },
      { type: "STORAGE_ITEM", itemId: "SHINY_CHARM", amount: 3 },
      { type: "STORAGE_ITEM", itemId: "MARK_CHARM", amount: 3 },
    ],
  },

  /** 2026 빼빼로데이 기념 */
  PEPERO2026: {
    code: "PEPERO2026",
    name: "2026 빼빼로데이 기념 쿠폰",
    startAt: "2026-11-11T00:00:00+09:00",
    endAt: "2026-11-18T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 3000 },
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 3 },
    ],
  },

  /** 2026 대학수학능력시험 응원 */
  CSAT2026: {
    code: "CSAT2026",
    name: "2026 수능 응원 쿠폰",
    startAt: "2026-11-12T00:00:00+09:00",
    endAt: "2026-11-22T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 5 },
      { type: "STORAGE_ITEM", itemId: "SHINY_CHARM", amount: 2 },
    ],
  },

  /** 디 아더 패치 기념 (실제 패치 배포일에 맞춰 startAt 조정 가능) */
  THEOTHER2026: {
    code: "THEOTHER2026",
    name: "히든 에픽 디 아더 패치 기념",
    startAt: "2026-11-07T00:00:00+09:00",
    endAt: "2026-12-31T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 5 },
    ],
  },

  /** 휴일 없는 11월 응원 */
  KEEPGOING2026: {
    code: "KEEPGOING2026",
    name: "휴일 없는 11월, 함께 힘내요!",
    startAt: "2026-11-07T00:00:00+09:00",
    endAt: "2026-11-30T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "BANK_GOLD", amount: 10000 },
    ],
  },

  /** 2026 추수감사절 기념 */
  THANKSGIVING2026: {
    code: "THANKSGIVING2026",
    name: "2026 추수감사절 기념 쿠폰",
    startAt: "2026-11-26T00:00:00+09:00",
    endAt: "2026-12-03T23:59:59+09:00",
    rewards: [
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 5 },
      { type: "STORAGE_ITEM", itemId: "MARK_CHARM", amount: 2 },
    ],
  },

  /** 2026 겨울 감사제 신규 쿠폰 12종 (KST) */
  WINTER2026: {
    code: "WINTER2026",
    name: "2026 겨울 감사제",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EXP_CHARM", amount: 5 },
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "BANK_GOLD", amount: 10000 },
    ],
  },

  CHRISTMAS2026: {
    code: "CHRISTMAS2026",
    name: "2026 크리스마스 기념",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 10 },
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
    ],
  },

  YEAREND2026: {
    code: "YEAREND2026",
    name: "2026 연말 감사",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 5 },
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
    ],
  },

  HAPPYNEWYEAR2027: {
    code: "HAPPYNEWYEAR2027",
    name: "2027 새해 맞이",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 5 },
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
    ],
  },

  GENESIS2026: {
    code: "GENESIS2026",
    name: "제네시스 공개 기념",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EXP_CHARM", amount: 10 },
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
    ],
  },

  BIGUPDATE2026: {
    code: "BIGUPDATE2026",
    name: "히든 에픽 대형 업데이트 기념",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EXP_CHARM", amount: 5 },
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "BANK_GOLD", amount: 10000 },
    ],
  },

  WAITTHANKS2026: {
    code: "WAITTHANKS2026",
    name: "업데이트를 기다려주신 대원님께",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 5 },
      { type: "STORAGE_ITEM", itemId: "SHINY_CHARM", amount: 5 },
      { type: "STORAGE_ITEM", itemId: "MARK_CHARM", amount: 5 },
      { type: "ROGUE_POINTS", amount: 10000 },
      { type: "BANK_GOLD", amount: 20000 },
    ],
  },

  EXPLORERS2026: {
    code: "EXPLORERS2026",
    name: "탐사대원 감사 쿠폰",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 5 },
      { type: "ROGUE_POINTS", amount: 5000 },
      { type: "BANK_GOLD", amount: 10000 },
    ],
  },

  SHINYFEST2026: {
    code: "SHINYFEST2026",
    name: "이로치 탐사 축제",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [{ type: "STORAGE_ITEM", itemId: "SHINY_CHARM", amount: 15 }],
  },

  MARKFEST2026: {
    code: "MARKFEST2026",
    name: "증표 탐사 축제",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [{ type: "STORAGE_ITEM", itemId: "MARK_CHARM", amount: 15 }],
  },

  HATCHFEST2026: {
    code: "HATCHFEST2026",
    name: "알 부화 축제",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EGG", amount: 10 },
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 10 },
    ],
  },

  TRAINING2026: {
    code: "TRAINING2026",
    name: "포켓몬 육성 지원",
    startAt: "2026-12-17T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "STORAGE_ITEM", itemId: "GOLDEN_EXP_CHARM", amount: 20 },
      { type: "STORAGE_ITEM", itemId: "LUCKY_EGG", amount: 10 },
    ],
  },

  /** 2026 겨울 편의성 및 육성 개편 기념 신규 쿠폰 7종 (KST) */
  QOL2026: {
    code: "QOL2026",
    name: "편의성 개선 업데이트 기념",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 50 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 20 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 10 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 5 },
      { type: "ROGUE_POINTS", amount: 20000 },
    ],
  },

  BULKGACHA2026: {
    code: "BULKGACHA2026",
    name: "대량 알뽑기 개편 기념",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 100 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 30 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 20 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 20 },
      { type: "ROGUE_POINTS", amount: 15000 },
    ],
  },

  EGGMOVES2026: {
    code: "EGGMOVES2026",
    name: "알기술 육성 개편 지원",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 50 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 20 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 20 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 10 },
      { type: "ROGUE_POINTS", amount: 20000 },
    ],
  },

  TURNHATCH2026: {
    code: "TURNHATCH2026",
    name: "턴 기준 알 부화 개편 기념",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 50 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 20 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 10 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 10 },
      { type: "ROGUE_POINTS", amount: 15000 },
    ],
  },

  CARDSTRATEGY2026: {
    code: "CARDSTRATEGY2026",
    name: "전략 및 카드 편의성 개선 기념",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 30 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 10 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 10 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 10 },
      { type: "ROGUE_POINTS", amount: 25000 },
    ],
  },

  SHINYWAVE2026: {
    code: "SHINYWAVE2026",
    name: "신규 이로치 탐사 기념",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 50 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 30 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 15 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 15 },
      { type: "ROGUE_POINTS", amount: 20000 },
    ],
  },

  EPICFINALE2026: {
    code: "EPICFINALE2026",
    name: "2026 마지막 감사 특전",
    startAt: "2026-12-19T00:00:00+09:00",
    endAt: "2027-01-10T23:59:59+09:00",
    rewards: [
      { type: "VOUCHER", voucherType: VoucherType.REGULAR, amount: 100 },
      { type: "VOUCHER", voucherType: VoucherType.PLUS, amount: 50 },
      { type: "VOUCHER", voucherType: VoucherType.PREMIUM, amount: 25 },
      { type: "VOUCHER", voucherType: VoucherType.GOLDEN, amount: 25 },
      { type: "ROGUE_POINTS", amount: 30000 },
    ],
  },
};
