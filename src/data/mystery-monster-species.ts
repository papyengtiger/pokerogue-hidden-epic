import { globalScene } from "#app/global-scene";
import { mysteryMonsterLevelMoves, type MysteryMonsterLevelMove } from "#data/balance/mystery-monster-level-move";
import { AbilityId } from "#enums/ability-id";
import { MysteryMonsterId } from "#enums/mystery-monster-id";
import { PokemonType } from "#enums/pokemon-type";
import Phaser from "phaser";

export class MysteryMonsterSpecies {
  // Share concurrent requests for the same cry within a scene (e.g. a monster army).
  private static readonly pendingCryLoads = new WeakMap<typeof globalScene, Map<string, Promise<boolean>>>();

  public readonly id: MysteryMonsterId;
  public readonly name: string;

  public readonly type1: PokemonType;
  public readonly type2: PokemonType | null;

  public readonly ability1: AbilityId;
  public readonly ability2: AbilityId;
  public readonly abilityHidden: AbilityId;

  public readonly baseStats: number[];

  public readonly spriteKey: string;
  public readonly frameCount: number;

  constructor(
    id: MysteryMonsterId,
    name: string,
    type1: PokemonType,
    type2: PokemonType | null,
    ability1: AbilityId,
    ability2: AbilityId,
    abilityHidden: AbilityId,
    baseHp: number,
    baseAtk: number,
    baseDef: number,
    baseSpatk: number,
    baseSpdef: number,
    baseSpd: number,
    spriteKey: string,
    frameCount: number,
  ) {
    this.id = id;
    this.name = name;

    this.type1 = type1;
    this.type2 = type2;

    this.ability1 = ability1;
    this.ability2 = ability2 === AbilityId.NONE ? ability1 : ability2;

    this.abilityHidden = abilityHidden;

    this.baseStats = [baseHp, baseAtk, baseDef, baseSpatk, baseSpdef, baseSpd];

    this.spriteKey = spriteKey;
    this.frameCount = frameCount;
  }

  getAbility(index: number): AbilityId {
    if (index === 0) {
      return this.ability1;
    }

    if (index === 1) {
      return this.ability2;
    }

    return this.abilityHidden;
  }

  getBaseStat(stat: number): number {
    return this.baseStats[stat];
  }

  getCryKey(): string {
    return `cry/mystery-monster/${this.spriteKey}`;
  }

  /** Load the existing M4A cry, or retry with MP3 if it is unavailable. */
  public loadCry(): Promise<boolean> {
    const scene = globalScene;
    const key = this.getCryKey();
    if (scene.cache.audio.exists(key)) {
      return Promise.resolve(true);
    }

    let pending = MysteryMonsterSpecies.pendingCryLoads.get(scene);
    if (!pending) {
      pending = new Map<string, Promise<boolean>>();
      MysteryMonsterSpecies.pendingCryLoads.set(scene, pending);
    }
    const existing = pending.get(key);
    if (existing) {
      return existing;
    }

    // Defer starting the loader so callers can register their own COMPLETE listener first.
    const request = Promise.resolve()
      .then(async () => {
        for (const format of ["m4a", "mp3"] as const) {
          if (scene.cache.audio.exists(key)) {
            return true;
          }
          if (scene.game.device.audio[format] === false) {
            continue;
          }

          try {
            await new Promise<void>((resolve, reject) => {
              const loader = scene.load;
              const complete = () => resolve();
              loader.once(Phaser.Loader.Events.COMPLETE, complete);
              try {
                loader.audio(key, `audio/${key}.${format}`);
                if (!loader.isLoading()) {
                  loader.start();
                }
              } catch (error) {
                loader.off(Phaser.Loader.Events.COMPLETE, complete);
                reject(error);
              }
            });
          } catch (error) {
            console.warn("[MYSTERY_CRY_LOAD]", key, format, error);
          }
          // A loader COMPLETE event also fires when a file fails to load.
          // Only a successfully cached sound counts as success.
          if (scene.cache.audio.exists(key)) {
            return true;
          }
        }
        console.warn("[MYSTERY_CRY_MISSING]", key);
        return false;
      })
      .finally(() => pending.delete(key));

    pending.set(key, request);
    return request;
  }

  getBaseStatTotal(): number {
    return this.baseStats.reduce((total, stat) => total + stat, 0);
  }

  getLevelMoves(): MysteryMonsterLevelMove[] {
    return mysteryMonsterLevelMoves[this.id]?.slice() ?? [];
  }
}

// 단일 미스터리몬 종족 등록소. 기존 목록 파일은 호환용 재내보내기만 담당한다.
export const allMysteryMonsters: MysteryMonsterSpecies[] = [
  new MysteryMonsterSpecies(
  MysteryMonsterId.ROBOKID,
  "Robokid",
  PokemonType.MYSTERY,
  null,

  AbilityId.DOWNLOAD,
  AbilityId.NONE,
  AbilityId.NONE,

  80, // HP
  80, // 공격
  80, // 방어
  80, // 특수공격
  80, // 특수방어
  80, // 스피드

  "robokid",
  52,
),
  // 디 아더: 로보키드 폭주형 (HP 50% 이하 시 전환 예정)
  new MysteryMonsterSpecies(
  MysteryMonsterId.ROBOKID_BERSERK,
  "Robokid (Berserk)",
  PokemonType.MYSTERY,
  null,
  AbilityId.DOWNLOAD,
  AbilityId.NONE,
  AbilityId.NONE,
  120, 120, 120, 120, 120, 120,
  "robokid_berserk",
  45,
),
  // 디 아더: M.F.O 외피형
  new MysteryMonsterSpecies(
    MysteryMonsterId.MFO, "M.F.O",
    PokemonType.MYSTERY, null,
    AbilityId.LEVITATE, AbilityId.NONE, AbilityId.NONE,
    130, 130, 130, 130, 130, 130,
    "mfo", 52, // 실제 스프라이트 키 및 프레임 개수 확인 필요
  ),
  // 디 아더: M.N.O.2.4.8 일반형 (종족값 합계 800)
  new MysteryMonsterSpecies(
    MysteryMonsterId.MNO248, "M.N.O.2.4.8",
    PokemonType.MYSTERY, null,
    AbilityId.CLEAR_BODY, AbilityId.NONE, AbilityId.NONE,
    100, 184, 160, 95, 160, 101,
    "mno248", 52, // 실제 스프라이트 키 및 프레임 개수 확인 필요
  ),
  // 디 아더: M.N.O.2.4.8 폭주형 (입력 능력치 합계는 899)
  new MysteryMonsterSpecies(
    MysteryMonsterId.MNO248_BERSERK, "M.N.O.2.4.8 (Berserk)",
    PokemonType.MYSTERY, null,
    AbilityId.CLEAR_BODY, AbilityId.NONE, AbilityId.NONE,
    100, 200, 160, 95, 160, 184,
    "mno248-berserk", 52, // 실제 스프라이트 키 및 프레임 개수 확인 필요
  ),
  new MysteryMonsterSpecies(
    MysteryMonsterId.MYSTERIAN,
    "Mysterian",
    PokemonType.MYSTERY,
    null,

    AbilityId.PRESSURE,
    AbilityId.NONE,
    AbilityId.NONE,

    80, // HP
    80, // 공격
    80, // 방어
    80, // 특수공격
    80, // 특수방어
    80, // 스피드

    "mysterian",
    52,
  ),
  new MysteryMonsterSpecies(
  MysteryMonsterId.DEMONSTERY,
  "Demonstery",
  PokemonType.MYSTERY,
  null,

  AbilityId.PRESSURE, // 임시. 나중에 전용 특성으로 교체
  AbilityId.NONE,
  AbilityId.NONE,

  200, 200, 200, 200, 200, 200, // 임시 능력치

  "demonstery",
  128,
),
  // Genesis test values: balance and final abilities are not yet confirmed.
  new MysteryMonsterSpecies(
    MysteryMonsterId.MYSTERIUS, "Mysterius",
    PokemonType.MYSTERY, null,
    AbilityId.PRESSURE, AbilityId.NONE, AbilityId.NONE,
    150, 120, 140, 180, 160, 150, // BST 900 (provisional)
    "mysterius", 47, // verified non-empty atlas frames
  ),
  new MysteryMonsterSpecies(
    MysteryMonsterId.MEW20, "M.E.W.2.0",
    PokemonType.MYSTERY, null,
    AbilityId.PRESSURE, AbilityId.NONE, AbilityId.NONE,
    200, 180, 200, 240, 200, 180, // BST 1200 (provisional)
    "mew_2_0", 33,
  ),
  // 미스터리타임 2단계 잡몹: 종족값 합계 600
  new MysteryMonsterSpecies(
    MysteryMonsterId.ENIGMIAN, "Enigmian",
    PokemonType.MYSTERY, null,
    AbilityId.INFILTRATOR, AbilityId.NONE, AbilityId.NONE,
    100, 100, 100, 100, 100, 100,
    "enigmian", 1, // 신규 4종은 loadAssets에서 실제 아틀라스 프레임을 사용
  ),
  // 미스터리타임 2단계 보스: 종족값 합계 1800
  new MysteryMonsterSpecies(
    MysteryMonsterId.ENIGMARIS, "Enigmaris",
    PokemonType.MYSTERY, null,
    AbilityId.COMPETITIVE, AbilityId.NONE, AbilityId.NONE,
    300, 300, 300, 300, 300, 300,
    "enigmaris", 1, // 신규 4종은 loadAssets에서 실제 아틀라스 프레임을 사용
  ),
  // 미스터리타임 3단계 잡몹: 종족값 합계 720
  new MysteryMonsterSpecies(
    MysteryMonsterId.OBLIVION, "Oblivion",
    PokemonType.MYSTERY, null,
    AbilityId.CURSED_BODY, AbilityId.NONE, AbilityId.NONE,
    120, 120, 120, 120, 120, 120,
    "oblivion", 1, // 신규 4종은 loadAssets에서 실제 아틀라스 프레임을 사용
  ),
  // 미스터리타임 3단계 보스: 종족값 합계 3000
  new MysteryMonsterSpecies(
    MysteryMonsterId.ABYSTERY, "Abystery",
    PokemonType.MYSTERY, null,
    AbilityId.MOLD_BREAKER, AbilityId.NONE, AbilityId.NONE,
    500, 500, 500, 500, 500, 500,
    "abystery", 1, // 신규 4종은 loadAssets에서 실제 아틀라스 프레임을 사용
  ),
];

export function getMysteryMonster(
  id: MysteryMonsterId,
): MysteryMonsterSpecies {
  const monster =
    allMysteryMonsters.find(m => m.id === id);

  if (!monster) {
    throw new Error(
      `Mystery Monster not found: ${id}`,
    );
  }

  return monster;
}
