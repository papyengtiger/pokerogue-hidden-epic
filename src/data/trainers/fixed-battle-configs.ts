import { FixedBattleConfig, getRandomTrainerFunc } from "#app/battle";
import { Trainer } from "#app/field/trainer";
import { globalScene } from "#app/global-scene";
import { randSeedInt } from "#app/utils/common";
import { createExtremeLeaderTrainer, EXTREME_LEADER_WAVES } from "#data/extreme/extreme-leaders";
import { GENESIS_VILLAIN_BASE_WAVES, GENESIS_VILLAIN_REMATCH_OFFSET } from "#data/genesis/genesis-battles";
import { THEOTHER_LEAGUE_ROUNDS } from "#data/theother/theother-league-waves";
import { BattleType } from "#enums/battle-type";
import { ClassicFixedBossWaves } from "#enums/fixed-boss-waves";
import { ModifierTier } from "#enums/modifier-tier";
import { PlayerGender } from "#enums/player-gender";
import { TrainerType } from "#enums/trainer-type";
import { TrainerVariant } from "#enums/trainer-variant";

export interface FixedBattleConfigs {
  [key: number]: FixedBattleConfig;
}
/**
 * Youngster/Lass on 5
 * Rival on 8, 55, 95, 145, 195
 * Evil team grunts on 35, 62, 64, and 112
 * Evil team admin on 66 and 114
 * Evil leader on 115, 165
 * E4 on 182, 184, 186, 188
 * Champion on 190
 */
/** 익스트림 전용. 클래식 기본 고정 트레이너 배열은 그대로 보존합니다. */
export const extremeLeaderFixedBattles: FixedBattleConfigs = Object.fromEntries(
  EXTREME_LEADER_WAVES.map(wave => [
    wave,
    new FixedBattleConfig().setBattleType(BattleType.TRAINER).setGetTrainerFunc(() => createExtremeLeaderTrainer(wave)),
  ]),
);

export const classicFixedBattles: FixedBattleConfigs = {
  [ClassicFixedBossWaves.TOWN_YOUNGSTER]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () => new Trainer(TrainerType.YOUNGSTER, randSeedInt(2) ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT),
    ),
  [ClassicFixedBossWaves.RIVAL_1]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () =>
        new Trainer(
          TrainerType.RIVAL,
          globalScene.gameData.gender === PlayerGender.MALE ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT,
        ),
    ),
  [ClassicFixedBossWaves.RIVAL_2]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () =>
        new Trainer(
          TrainerType.RIVAL_2,
          globalScene.gameData.gender === PlayerGender.MALE ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT,
        ),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [ModifierTier.ULTRA, ModifierTier.GREAT, ModifierTier.GREAT],
      allowLuckUpgrades: false,
    }),
  [ClassicFixedBossWaves.EVIL_GRUNT_1]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          TrainerType.ROCKET_GRUNT,
          TrainerType.MAGMA_GRUNT,
          TrainerType.AQUA_GRUNT,
          TrainerType.GALACTIC_GRUNT,
          TrainerType.PLASMA_GRUNT,
          TrainerType.FLARE_GRUNT,
          TrainerType.AETHER_GRUNT,
          TrainerType.SKULL_GRUNT,
          TrainerType.MACRO_GRUNT,
          TrainerType.STAR_GRUNT,
        ],
        true,
      ),
    ),
  [ClassicFixedBossWaves.RIVAL_3]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () =>
        new Trainer(
          TrainerType.RIVAL_3,
          globalScene.gameData.gender === PlayerGender.MALE ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT,
        ),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [ModifierTier.ULTRA, ModifierTier.ULTRA, ModifierTier.GREAT, ModifierTier.GREAT],
      allowLuckUpgrades: false,
    }),
  [ClassicFixedBossWaves.EVIL_GRUNT_2]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          TrainerType.ROCKET_GRUNT,
          TrainerType.MAGMA_GRUNT,
          TrainerType.AQUA_GRUNT,
          TrainerType.GALACTIC_GRUNT,
          TrainerType.PLASMA_GRUNT,
          TrainerType.FLARE_GRUNT,
          TrainerType.AETHER_GRUNT,
          TrainerType.SKULL_GRUNT,
          TrainerType.MACRO_GRUNT,
          TrainerType.STAR_GRUNT,
        ],
        true,
      ),
    ),
  [ClassicFixedBossWaves.EVIL_GRUNT_3]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          TrainerType.ROCKET_GRUNT,
          TrainerType.MAGMA_GRUNT,
          TrainerType.AQUA_GRUNT,
          TrainerType.GALACTIC_GRUNT,
          TrainerType.PLASMA_GRUNT,
          TrainerType.FLARE_GRUNT,
          TrainerType.AETHER_GRUNT,
          TrainerType.SKULL_GRUNT,
          TrainerType.MACRO_GRUNT,
          TrainerType.STAR_GRUNT,
        ],
        true,
      ),
    ),
  [ClassicFixedBossWaves.EVIL_ADMIN_1]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          TrainerType.PETREL,
          [TrainerType.TABITHA, TrainerType.COURTNEY],
          [TrainerType.MATT, TrainerType.SHELLY],
          [TrainerType.JUPITER, TrainerType.MARS, TrainerType.SATURN],
          TrainerType.COLRESS,
          [TrainerType.BRYONY, TrainerType.ALIANA, TrainerType.CELOSIA, TrainerType.MABLE],
          TrainerType.FABA,
          TrainerType.PLUMERIA,
          TrainerType.OLEANA,
          [TrainerType.GIACOMO, TrainerType.MELA, TrainerType.ATTICUS, TrainerType.ORTEGA, TrainerType.ERI],
        ],
        true,
      ),
    ),
  [ClassicFixedBossWaves.RIVAL_4]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () =>
        new Trainer(
          TrainerType.RIVAL_4,
          globalScene.gameData.gender === PlayerGender.MALE ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT,
        ),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [ModifierTier.ULTRA, ModifierTier.ULTRA, ModifierTier.ULTRA, ModifierTier.ULTRA],
      allowLuckUpgrades: false,
    }),
  [ClassicFixedBossWaves.EVIL_GRUNT_4]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          TrainerType.ROCKET_GRUNT,
          TrainerType.MAGMA_GRUNT,
          TrainerType.AQUA_GRUNT,
          TrainerType.GALACTIC_GRUNT,
          TrainerType.PLASMA_GRUNT,
          TrainerType.FLARE_GRUNT,
          TrainerType.AETHER_GRUNT,
          TrainerType.SKULL_GRUNT,
          TrainerType.MACRO_GRUNT,
          TrainerType.STAR_GRUNT,
        ],
        true,
      ),
    ),
  [ClassicFixedBossWaves.EVIL_ADMIN_2]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          TrainerType.PROTON,
          [TrainerType.TABITHA, TrainerType.COURTNEY],
          [TrainerType.MATT, TrainerType.SHELLY],
          [TrainerType.JUPITER, TrainerType.MARS, TrainerType.SATURN],
          TrainerType.ZINZOLIN,
          [TrainerType.BRYONY, TrainerType.ALIANA, TrainerType.CELOSIA, TrainerType.MABLE],
          TrainerType.FABA,
          TrainerType.PLUMERIA,
          TrainerType.OLEANA,
          [TrainerType.GIACOMO, TrainerType.MELA, TrainerType.ATTICUS, TrainerType.ORTEGA, TrainerType.ERI],
        ],
        true,
        1,
      ),
    ),
  [ClassicFixedBossWaves.EVIL_BOSS_1]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.ROCKET_BOSS_GIOVANNI_1,
        TrainerType.MAXIE,
        TrainerType.ARCHIE,
        TrainerType.CYRUS,
        TrainerType.GHETSIS,
        TrainerType.LYSANDRE,
        TrainerType.LUSAMINE,
        TrainerType.GUZMA,
        TrainerType.ROSE,
        TrainerType.PENNY,
      ]),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [
        ModifierTier.ROGUE,
        ModifierTier.ROGUE,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
      ],
      allowLuckUpgrades: false,
    }),
  [ClassicFixedBossWaves.RIVAL_5]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () =>
        new Trainer(
          TrainerType.RIVAL_5,
          globalScene.gameData.gender === PlayerGender.MALE ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT,
        ),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [
        ModifierTier.ROGUE,
        ModifierTier.ROGUE,
        ModifierTier.ROGUE,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
      ],
      allowLuckUpgrades: false,
    }),
  [ClassicFixedBossWaves.EVIL_ADMIN_3]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc(
        [
          [TrainerType.ARCHER, TrainerType.ARIANA],
          [TrainerType.TABITHA, TrainerType.COURTNEY],
          [TrainerType.MATT, TrainerType.SHELLY],
          [TrainerType.JUPITER, TrainerType.MARS, TrainerType.SATURN],
          TrainerType.COLRESS,
          TrainerType.XEROSIC,
          TrainerType.FABA,
          TrainerType.PLUMERIA,
          TrainerType.OLEANA,
          [TrainerType.GIACOMO, TrainerType.MELA, TrainerType.ATTICUS, TrainerType.ORTEGA, TrainerType.ERI],
        ],
        true,
        2,
      ),
    ),
  [ClassicFixedBossWaves.EVIL_BOSS_2]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.ROCKET_BOSS_GIOVANNI_2,
        TrainerType.MAXIE_2,
        TrainerType.ARCHIE_2,
        TrainerType.CYRUS_2,
        TrainerType.GHETSIS_2,
        TrainerType.LYSANDRE_2,
        TrainerType.LUSAMINE_2,
        TrainerType.GUZMA_2,
        TrainerType.ROSE_2,
        TrainerType.PENNY_2,
      ]),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [
        ModifierTier.ROGUE,
        ModifierTier.ROGUE,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
      ],
      allowLuckUpgrades: false,
    }),
  [ClassicFixedBossWaves.ELITE_FOUR_1]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.LORELEI,
        TrainerType.WILL,
        TrainerType.SIDNEY,
        TrainerType.AARON,
        TrainerType.SHAUNTAL,
        TrainerType.MALVA,
        [TrainerType.HALA_ELITE, TrainerType.MOLAYNE],
        [TrainerType.MARNIE_ELITE, TrainerType.BEDE_ELITE],
        TrainerType.RIKA,
        TrainerType.CRISPIN,
      ]),
    ),
  [ClassicFixedBossWaves.ELITE_FOUR_2]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.ELITE_FOUR_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.BRUNO,
        TrainerType.KOGA,
        TrainerType.PHOEBE,
        TrainerType.BERTHA,
        TrainerType.MARSHAL,
        TrainerType.SIEBOLD,
        TrainerType.OLIVIA_ELITE,
        TrainerType.NESSA_ELITE,
        TrainerType.POPPY,
        TrainerType.AMARYS,
      ]),
    ),
  [ClassicFixedBossWaves.ELITE_FOUR_3]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.ELITE_FOUR_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.AGATHA,
        TrainerType.BRUNO,
        TrainerType.GLACIA,
        TrainerType.FLINT,
        TrainerType.GRIMSLEY,
        TrainerType.WIKSTROM,
        TrainerType.ACEROLA,
        [TrainerType.BEA_ELITE, TrainerType.ALLISTER_ELITE],
        TrainerType.LARRY_ELITE,
        TrainerType.LACEY,
      ]),
    ),
  [ClassicFixedBossWaves.ELITE_FOUR_4]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.ELITE_FOUR_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.LANCE,
        TrainerType.KAREN,
        TrainerType.DRAKE,
        TrainerType.LUCIAN,
        TrainerType.CAITLIN,
        TrainerType.DRASNA,
        TrainerType.KAHILI,
        TrainerType.RAIHAN_ELITE,
        TrainerType.HASSEL,
        TrainerType.DRAYTON,
      ]),
    ),
  [ClassicFixedBossWaves.CHAMPION]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.ELITE_FOUR_1)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.BLUE,
        [TrainerType.RED, TrainerType.LANCE_CHAMPION],
        [TrainerType.STEVEN, TrainerType.WALLACE],
        TrainerType.CYNTHIA,
        [TrainerType.ALDER, TrainerType.IRIS_CHAMPION],
        TrainerType.DIANTHA,
        [TrainerType.KUKUI, TrainerType.HAU],
        [TrainerType.LEON, TrainerType.MUSTARD],
        [TrainerType.GEETA, TrainerType.NEMONA],
        TrainerType.KIERAN,
      ]),
    ),
  [ClassicFixedBossWaves.RIVAL_6]: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      () =>
        new Trainer(
          TrainerType.RIVAL_6,
          globalScene.gameData.gender === PlayerGender.MALE ? TrainerVariant.FEMALE : TrainerVariant.DEFAULT,
        ),
    )
    .setCustomModifierRewards({
      guaranteedModifierTiers: [
        ModifierTier.ROGUE,
        ModifierTier.ROGUE,
        ModifierTier.ULTRA,
        ModifierTier.ULTRA,
        ModifierTier.GREAT,
        ModifierTier.GREAT,
      ],
      allowLuckUpgrades: false,
    }),
};

export const monthlyFixedBattles: FixedBattleConfigs = {
  // ================================
  // 사천왕 1
  // ================================
  192: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.LORELEI,
        TrainerType.WILL,
        TrainerType.SIDNEY,
        TrainerType.AARON,
        TrainerType.SHAUNTAL,
        TrainerType.MALVA,
        [TrainerType.HALA_ELITE, TrainerType.MOLAYNE],
        [TrainerType.MARNIE_ELITE, TrainerType.BEDE_ELITE],
        TrainerType.RIKA,
        TrainerType.CRISPIN,
      ]),
    ),

  // ================================
  // 사천왕 2
  // ================================
  194: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(192)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.BRUNO,
        TrainerType.KOGA,
        TrainerType.PHOEBE,
        TrainerType.BERTHA,
        TrainerType.MARSHAL,
        TrainerType.SIEBOLD,
        TrainerType.OLIVIA_ELITE,
        TrainerType.NESSA_ELITE,
        TrainerType.POPPY,
        TrainerType.AMARYS,
      ]),
    ),

  // ================================
  // 사천왕 3
  // ================================
  196: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(192)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.AGATHA,
        TrainerType.BRUNO,
        TrainerType.GLACIA,
        TrainerType.FLINT,
        TrainerType.GRIMSLEY,
        TrainerType.WIKSTROM,
        TrainerType.ACEROLA,
        [TrainerType.BEA_ELITE, TrainerType.ALLISTER_ELITE],
        TrainerType.LARRY_ELITE,
        TrainerType.LACEY,
      ]),
    ),

  // ================================
  // 사천왕 4
  // ================================
  198: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(192)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.LANCE,
        TrainerType.KAREN,
        TrainerType.DRAKE,
        TrainerType.LUCIAN,
        TrainerType.CAITLIN,
        TrainerType.DRASNA,
        TrainerType.KAHILI,
        TrainerType.RAIHAN_ELITE,
        TrainerType.HASSEL,
        TrainerType.DRAYTON,
      ]),
    ),

  // ================================
  // 챔피언
  // ================================
  199: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(192)
    .setGetTrainerFunc(
      getRandomTrainerFunc([
        TrainerType.BLUE,
        [TrainerType.RED, TrainerType.LANCE_CHAMPION],
        [TrainerType.STEVEN, TrainerType.WALLACE],
        TrainerType.CYNTHIA,
        [TrainerType.ALDER, TrainerType.IRIS_CHAMPION],
        TrainerType.DIANTHA,
        [TrainerType.KUKUI, TrainerType.HAU],
        [TrainerType.LEON, TrainerType.MUSTARD],
        [TrainerType.GEETA, TrainerType.NEMONA],
        TrainerType.KIERAN,
      ]),
    ),
};

/** Fresh configs keep the classic schedule untouched and use one regional seed in both rounds. */
function theOtherLeagueRound(waves: readonly number[]): FixedBattleConfigs {
  const sourceWaves = [
    ClassicFixedBossWaves.ELITE_FOUR_1,
    ClassicFixedBossWaves.ELITE_FOUR_2,
    ClassicFixedBossWaves.ELITE_FOUR_3,
    ClassicFixedBossWaves.ELITE_FOUR_4,
    ClassicFixedBossWaves.CHAMPION,
  ];
  return Object.fromEntries(
    waves.map((wave, index) => [
      wave,
      new FixedBattleConfig()
        .setBattleType(BattleType.TRAINER)
        .setDouble(false)
        .setSeedOffsetWave(ClassicFixedBossWaves.ELITE_FOUR_1)
        .setGetTrainerFunc(classicFixedBattles[sourceWaves[index]].getTrainer),
    ]),
  );
}

/**
 * 디 아더(THEOTHER) 전용 고정 트레이너전.
 * 클래식의 빌런전은 유지하지만, 라이벌전과 기존 사천왕/챔피언 층은
 * 디 아더 스토리 및 190~200층 구간과 겹치므로 제거합니다.
 * 5층 반바지꼬마/미니스커트는 클래식 설정을 그대로 유지합니다.
 *
 * 로보키드/M.F.O/N.O.2.4.8은 EncounterPhase에서 별도로 생성해야 합니다.
 * 300층 피아나 승리 이후 레쿠쟈 연속 전투 또한 별도 페이즈에서 처리합니다.
 */
export const theOtherFixedBattles: FixedBattleConfigs = {
  ...Object.fromEntries(
    Object.entries(classicFixedBattles).filter(([key]) => {
      const wave = Number(key);
      const excludedStoryWaves = [
        ClassicFixedBossWaves.RIVAL_1,
        ClassicFixedBossWaves.RIVAL_2,
        ClassicFixedBossWaves.RIVAL_3,
        ClassicFixedBossWaves.RIVAL_4,
        ClassicFixedBossWaves.RIVAL_5,
        ClassicFixedBossWaves.RIVAL_6,
        ClassicFixedBossWaves.ELITE_FOUR_1,
        ClassicFixedBossWaves.ELITE_FOUR_2,
        ClassicFixedBossWaves.ELITE_FOUR_3,
        ClassicFixedBossWaves.ELITE_FOUR_4,
        ClassicFixedBossWaves.CHAMPION,
      ];
      return wave <= 200 && !excludedStoryWaves.includes(wave);
    }),
  ),

  // M.F.O는 트레이너 역할만 담당하며 로보키드 3/6대를 차례대로 내보냅니다.
  25: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(() => new Trainer(TrainerType.MFO, TrainerVariant.DEFAULT)),
  55: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(() => new Trainer(TrainerType.MFO_55, TrainerVariant.DEFAULT)),

  // 1차 사천왕/챔피언 (192, 194, 196, 198, 200층)
  ...theOtherLeagueRound(THEOTHER_LEAGUE_ROUNDS[0]),

  // 피아나 1차전 — 실제 TrainerType.ZINNIA 등록 확인 필요
  245: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(() => new Trainer(TrainerType.ZINNIA, TrainerVariant.DEFAULT)),

  // 2차 사천왕/챔피언 (282, 284, 286, 288, 290층)
  ...theOtherLeagueRound(THEOTHER_LEAGUE_ROUNDS[1]),

  // 피아나 2차전
  295: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(() => new Trainer(TrainerType.ZINNIA, TrainerVariant.DEFAULT)),

  // 피아나 최종전. 이후 레쿠쟈는 별도 페이즈에서 연속 등장시켜야 합니다.
  300: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setGetTrainerFunc(() => new Trainer(TrainerType.ZINNIA, TrainerVariant.DEFAULT)),
};

/** 어나더 게이트 전용 고정 전투. 클래식 빌런전과 5층 일반 트레이너는 보존합니다. */
export const anotherFixedBattles: FixedBattleConfigs = {
  ...Object.fromEntries(
    Object.entries(classicFixedBattles).filter(([key]) => {
      const wave = Number(key);
      return (
        wave <= 200
        && ![
          ClassicFixedBossWaves.RIVAL_1,
          ClassicFixedBossWaves.RIVAL_2,
          ClassicFixedBossWaves.RIVAL_3,
          ClassicFixedBossWaves.RIVAL_4,
          ClassicFixedBossWaves.RIVAL_5,
          ClassicFixedBossWaves.RIVAL_6,
          ClassicFixedBossWaves.ELITE_FOUR_1,
          ClassicFixedBossWaves.ELITE_FOUR_2,
          ClassicFixedBossWaves.ELITE_FOUR_3,
          ClassicFixedBossWaves.ELITE_FOUR_4,
          ClassicFixedBossWaves.CHAMPION,
        ].includes(wave)
      );
    }),
  ),
  ...Object.fromEntries(
    [8, 25, 55, 95, 145, 185, 245, 305, 355, 395].map(wave => [
      wave,
      new FixedBattleConfig()
        .setBattleType(BattleType.TRAINER)
        .setGetTrainerFunc(() => new Trainer(TrainerType.GREEN_GENTLEMAN, TrainerVariant.DEFAULT)),
    ]),
  ),
  // 191~200층 및 381~390층: 4명의 사천왕 + 챔피언.
  192: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_1],
  194: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_2],
  196: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_3],
  198: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_4],
  200: classicFixedBattles[ClassicFixedBossWaves.CHAMPION],
  382: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_1],
  384: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_2],
  386: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_3],
  388: classicFixedBattles[ClassicFixedBossWaves.ELITE_FOUR_4],
  390: classicFixedBattles[ClassicFixedBossWaves.CHAMPION],
};

/** Use the classic regional trainer pools, but a single Genesis-specific seed
 * for all five league members and their rematches. Never mutate the classic configs.
 */
function genesisLeagueBattle(wave: number): FixedBattleConfig {
  return new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setSeedOffsetWave(192)
    .setGetTrainerFunc(classicFixedBattles[wave].getTrainer);
}

/** Keep the classic team selection seed across both Genesis halves.
 * Build a fresh config so the classic/Another/The Other settings are never mutated.
 * For late boss rematches use the existing stronger second-battle trainer type.
 */
function genesisVillainBattle(baseWave: number, rematch = false): FixedBattleConfig {
  const sourceWave =
    rematch && baseWave === ClassicFixedBossWaves.EVIL_BOSS_1 ? ClassicFixedBossWaves.EVIL_BOSS_2 : baseWave;
  const source = classicFixedBattles[sourceWave];
  const config = new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setSeedOffsetWave(ClassicFixedBossWaves.EVIL_GRUNT_1)
    .setGetTrainerFunc(source.getTrainer);
  if (source.customModifierRewardSettings) {
    config.setCustomModifierRewards(source.customModifierRewardSettings);
  }
  return config;
}

/** Genesis scripted encounters; independent of The Other and Another. */
export const genesisFixedBattles: FixedBattleConfigs = {
  // Classic ordinary trainer and first-half evil-team encounters.
  [ClassicFixedBossWaves.TOWN_YOUNGSTER]: classicFixedBattles[ClassicFixedBossWaves.TOWN_YOUNGSTER],
  ...Object.fromEntries(GENESIS_VILLAIN_BASE_WAVES.map(wave => [wave, genesisVillainBattle(wave)])),
  // Same evil team reappears in the second half, with current-wave levels.
  ...Object.fromEntries(
    GENESIS_VILLAIN_BASE_WAVES.map(wave => [wave + GENESIS_VILLAIN_REMATCH_OFFSET, genesisVillainBattle(wave, true)]),
  ),

  // 1차 사천왕/챔피언 (191~200층)
  192: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_1),
  194: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_2),
  196: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_3),
  198: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_4),
  200: genesisLeagueBattle(ClassicFixedBossWaves.CHAMPION),
  // 2차 사천왕/챔피언 (381~390층): 동일 지역/트레이너, 현재 층의 파티 생성.
  382: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_1),
  384: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_2),
  386: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_3),
  388: genesisLeagueBattle(ClassicFixedBossWaves.ELITE_FOUR_4),
  390: genesisLeagueBattle(ClassicFixedBossWaves.CHAMPION),

  8: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_8, TrainerVariant.DEFAULT)),
  25: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_25, TrainerVariant.DEFAULT)),
  55: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_55, TrainerVariant.DEFAULT)),
  95: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_95, TrainerVariant.DEFAULT)),
  145: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_145, TrainerVariant.DEFAULT)),
  185: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_185, TrainerVariant.DEFAULT)),
  245: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_245, TrainerVariant.DEFAULT)),
  345: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_345, TrainerVariant.DEFAULT)),
  395: new FixedBattleConfig()
    .setBattleType(BattleType.TRAINER)
    .setDouble(false)
    .setGetTrainerFunc(() => new Trainer(TrainerType.GENESIS_395, TrainerVariant.DEFAULT)),
  295: new FixedBattleConfig().setBattleType(BattleType.WILD).setDouble(false),
  400: new FixedBattleConfig().setBattleType(BattleType.WILD).setDouble(false),
};
