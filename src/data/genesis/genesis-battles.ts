import { matchesMysteryMonsterForms } from "#data/mystery-monster-forms";
import { ClassicFixedBossWaves } from "#enums/fixed-boss-waves";
import { MysteryMonsterId } from "#enums/mystery-monster-id";

/** Genesis battle plans, independent of the actual encounter scheduling. */
export type GenesisMonsterKey = "ROBOKID" | "MFO" | "MNO248" | "MYSTERIUS" | "MEW20" | "UNDECIDED";
export interface GenesisGroup {
  readonly monster: GenesisMonsterKey;
  readonly count: number;
}
export interface GenesisBattlePlan {
  readonly groups: readonly GenesisGroup[];
  readonly transform?: {
    readonly from: GenesisMonsterKey;
    readonly to: GenesisMonsterKey;
    readonly count: number;
    readonly rampage: true;
  };
}
export const GENESIS_FINAL_WAVE = 400;
export const GENESIS_BATTLE_PLANS: Readonly<Partial<Record<number, GenesisBattlePlan>>> = {
  8: { groups: [{ monster: "ROBOKID", count: 3 }] },
  25: { groups: [{ monster: "ROBOKID", count: 6 }] },
  55: {
    groups: [
      { monster: "MFO", count: 1 },
      { monster: "ROBOKID", count: 5 },
    ],
  },
  95: { groups: [{ monster: "MFO", count: 3 }] },
  145: { groups: [{ monster: "MFO", count: 6 }] },
  185: { groups: [{ monster: "MFO", count: 6 }], transform: { from: "MFO", to: "MNO248", count: 6, rampage: true } },
  245: { groups: [{ monster: "MNO248", count: 6 }] },
  295: { groups: [{ monster: "MYSTERIUS", count: 1 }] },
  345: {
    groups: [
      { monster: "MYSTERIUS", count: 1 },
      { monster: "UNDECIDED", count: 5 },
    ],
  },
  395: {
    groups: [
      { monster: "ROBOKID", count: 2 },
      { monster: "MFO", count: 2 },
      { monster: "MYSTERIUS", count: 2 },
    ],
  },
  400: { groups: [{ monster: "MEW20", count: 1 }] },
};
export function getGenesisBattlePlan(wave: number): GenesisBattlePlan | undefined {
  return GENESIS_BATTLE_PLANS[wave];
}

const GENESIS_MONSTER_IDS: Record<Exclude<GenesisMonsterKey, "UNDECIDED">, MysteryMonsterId> = {
  ROBOKID: MysteryMonsterId.ROBOKID,
  MFO: MysteryMonsterId.MFO,
  MNO248: MysteryMonsterId.MNO248,
  MYSTERIUS: MysteryMonsterId.MYSTERIUS,
  MEW20: MysteryMonsterId.MEW20,
};

/** Returns the initial enemy party when all groups are specified.
 * The 185F transformation still needs a separate battle controller.
 * Undefined on non-story waves or an incomplete plan (345F).
 */
export function getGenesisInitialParty(wave: number): MysteryMonsterId[] | undefined {
  const plan = getGenesisBattlePlan(wave);
  if (!plan) {
    return undefined;
  }
  const result: MysteryMonsterId[] = [];
  for (const group of plan.groups) {
    if (group.monster === "UNDECIDED") {
      return undefined;
    }
    for (let i = 0; i < group.count; i++) {
      result.push(GENESIS_MONSTER_IDS[group.monster]);
    }
  }
  return result;
}

/** Preview only: enable manually after both monsters' PNG/JSON/audio are installed. */
export const GENESIS_PUBLIC_ENABLED = true;
/** 345F is not finalized; this is a development roster only, not confirmed canon. */
export const GENESIS_345_PREVIEW_PARTY: readonly MysteryMonsterId[] = [
  MysteryMonsterId.MYSTERIUS,
  ...new Array(5).fill(MysteryMonsterId.MNO248),
];
export function getGenesisBattleParty(wave: number): MysteryMonsterId[] | undefined {
  return wave === 345 ? [...GENESIS_345_PREVIEW_PARTY] : getGenesisInitialParty(wave);
}
/** League trainer encounters use normal trainer parties, not monster plans. */
export const GENESIS_LEAGUE_WAVES: readonly number[] = [192, 194, 196, 198, 200, 382, 384, 386, 388, 390];
export function isGenesisLeagueWave(wave: number): boolean {
  return GENESIS_LEAGUE_WAVES.includes(wave);
}

/** Reuse the classic evil-team schedule; repeat it 200 floors later. */
export const GENESIS_VILLAIN_BASE_WAVES: readonly number[] = [
  ClassicFixedBossWaves.EVIL_GRUNT_1,
  ClassicFixedBossWaves.EVIL_GRUNT_2,
  ClassicFixedBossWaves.EVIL_GRUNT_3,
  ClassicFixedBossWaves.EVIL_GRUNT_4,
  ClassicFixedBossWaves.EVIL_ADMIN_1,
  ClassicFixedBossWaves.EVIL_ADMIN_2,
  ClassicFixedBossWaves.EVIL_ADMIN_3,
  ClassicFixedBossWaves.EVIL_BOSS_1,
  ClassicFixedBossWaves.EVIL_BOSS_2,
];
export const GENESIS_VILLAIN_REMATCH_OFFSET = 200;
export const GENESIS_CLASSIC_TRAINER_WAVES: readonly number[] = [
  ClassicFixedBossWaves.TOWN_YOUNGSTER,
  ...GENESIS_VILLAIN_BASE_WAVES,
  ...GENESIS_VILLAIN_BASE_WAVES.map(wave => wave + GENESIS_VILLAIN_REMATCH_OFFSET),
];
export function isGenesisClassicTrainerWave(wave: number): boolean {
  return GENESIS_CLASSIC_TRAINER_WAVES.includes(wave);
}

/** All protected scripted encounters, including the league and evil-team rounds. */
export function isGenesisStoryWave(wave: number): boolean {
  return getGenesisBattlePlan(wave) !== undefined || isGenesisLeagueWave(wave) || isGenesisClassicTrainerWave(wave);
}

/** End a multi-wave side event before the next scripted encounter. */
export function capGenesisSideEventEnd(startWave: number, endWave: number): number {
  const nextStory = [
    ...Object.keys(GENESIS_BATTLE_PLANS).map(Number),
    ...GENESIS_LEAGUE_WAVES,
    ...GENESIS_CLASSIC_TRAINER_WAVES,
  ]
    .filter(wave => wave >= startWave && wave <= endWave)
    .sort((a, b) => a - b)[0];
  return nextStory === undefined ? endWave : nextStory - 1;
}

/** Validate saved rosters regardless of switching order or valid HP-based transformations. */
export function matchesGenesisSavedParty(wave: number, ids: readonly (MysteryMonsterId | undefined)[]): boolean {
  const expected = getGenesisBattleParty(wave);
  return !expected || matchesMysteryMonsterForms(expected, ids);
}
