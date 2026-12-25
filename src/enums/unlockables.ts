export enum Unlockables {
  ENDLESS_MODE,
  MINI_BLACK_HOLE,
  SPLICED_ENDLESS_MODE,
  EVIOLITE,

  // 튜토리얼 클리어 후 해금
  CLASSIC_MODE,
  DAILY_MODE,
  WEEKLY_MODE,
  MONTHLY_MODE,

  // 클래식 클리어 후 해금
  ANOTHER_MODE,

  // 클래식 클리어로 개방되는 로그센터
  LOG_CENTER,

  // 회의실 첫 스토리 안내를 확인하면 해제 (2단계에서 연결)
  LOG_CENTER_BRIEFING_SEEN,

  // 디 아더 클리어 후 개방되는 어나더 게이트 (기존 ANOTHER_MODE는 디 아더용)
  ANOTHER_GATE_MODE,

  // 어나더 최종 클리어 후 해금
  GENESIS_MODE,

  // Mystery Time: append only to preserve existing account unlock IDs.
  MYSTERY_TIME_RANK_2,
  MYSTERY_TIME_RANK_3,

  // Genesis final clear: workshop and mine. Append to preserve saved enum IDs.
  GENESIS_CLEARED,
}
