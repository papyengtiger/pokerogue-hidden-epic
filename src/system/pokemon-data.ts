import { isTrainerGimmick, type TrainerGimmick } from "#app/ai/trainer-gimmick-limit";
import { globalScene } from "#app/global-scene";
import { getMysteryMonster } from "#data/balance/mystery-monster-species-list";
import type { Gender } from "#data/gender";
import { normalizeMarkLuck } from "#data/mark";
import { CustomPokemonData, PokemonBattleData, PokemonSummonData } from "#data/pokemon-data";
import { Status } from "#data/status-effect";
import { BattleType } from "#enums/battle-type";
import type { BiomeId } from "#enums/biome-id";
import { MarkId } from "#enums/mark-id";
import type { MoveId } from "#enums/move-id";
import type { MysteryMonsterId } from "#enums/mystery-monster-id";
import { Nature } from "#enums/nature";
import { PokeballType } from "#enums/pokeball";
import type { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import { StatusEffect } from "#enums/status-effect";
import { TrainerSlot } from "#enums/trainer-slot";
import { EnemyPokemon, type MysteryMonster, Pokemon } from "#field/pokemon";
import { PokemonMove } from "#moves/pokemon-move";
import type { Variant } from "#sprites/variant";
import { getPokemonSpecies, getPokemonSpeciesForm } from "#utils/pokemon-utils";

export class PokemonData {
  public id: number;
  public captureFailures = 0;
  public player: boolean;
  public species: SpeciesId;
  public nickname: string;
  public formIndex: number;
  public abilityIndex: number;
  public passive: boolean;
  public passiveIndex: number;
  public shiny: boolean;
  public variant: Variant;
  public mark: MarkId;
  public markLuck?: number;
  public pokeball: PokeballType;
  public level: number;
  public exp: number;
  public levelExp: number;
  public gender: Gender;
  public hp: number;
  public stats: number[];
  public customBaseStats?: number[];
  public ivs: number[];
  public evs: number[];
  public nature: Nature;
  public moveset: PokemonMove[];
  public status: Status | null;
  public friendship: number;
  public metLevel: number;
  public metBiome: BiomeId | -1; // -1 for starters
  public metSpecies: SpeciesId;
  public metWave: number; // 0 for unknown (previous saves), -1 for starters
  public luck: number;
  public pauseEvolutions: boolean;
  public pokerus: boolean;
  public usedTMs: MoveId[];
  public usedTRs: MoveId[];
  public usedZMoves: MoveId[];
  public teraType: PokemonType;
  public isTerastallized: boolean;
  public trainerGimmickUsed?: TrainerGimmick;
  public stellarTypesBoosted: PokemonType[];
  /** Optional to read existing JSON saves without migration. */
  public autoMagicianActive?: boolean;

  public mysteryMonsterId?: MysteryMonsterId;

  public fusionSpecies: SpeciesId;
  public fusionFormIndex: number;
  public fusionAbilityIndex: number;
  public fusionShiny: boolean;
  public fusionVariant: Variant;
  public fusionGender: Gender;
  public fusionLuck: number;
  /** Optional for compatibility with session saves written before fusion marks. */
  public fusionMark?: MarkId;
  public fusionMarkLuck?: number;
  public fusionTeraType: PokemonType;

  public boss: boolean;
  public bossSegments: number;

  // Effects that need to be preserved between waves
  public summonData: PokemonSummonData;
  public battleData: PokemonBattleData;
  public summonDataSpeciesFormIndex: number;

  public customPokemonData: CustomPokemonData;
  public fusionCustomPokemonData: CustomPokemonData;

  // Deprecated attributes, needed for now to allow SessionData migration (see PR#4619 comments)
  // TODO: Remove these once pre-session migration is implemented
  public natureOverride: Nature | -1;
  public mysteryEncounterPokemonData: CustomPokemonData | null;
  public fusionMysteryEncounterPokemonData: CustomPokemonData | null;

  /**
   * Construct a new {@linkcode PokemonData} instance out of a {@linkcode Pokemon}
   * or JSON representation thereof.
   * @param source The {@linkcode Pokemon} to convert into data (or a JSON object representing one)
   */
  // TODO: Remove any from type signature in favor of 2 separate method funcs
  constructor(source: Pokemon | any) {
    const sourcePokemon = source instanceof Pokemon ? source : undefined;

    this.id = source.id;
    this.captureFailures = Math.max(0, Math.min(3, Number(source.captureFailures) || 0));
    this.player = sourcePokemon?.isPlayer() ?? source.player;
    this.species = sourcePokemon?.species.speciesId ?? source.species;
    this.nickname = source.nickname;
    this.formIndex = Math.max(Math.min(source.formIndex, getPokemonSpecies(this.species).forms.length - 1), 0);
    this.abilityIndex = source.abilityIndex;
    this.passive = source.passive;
    this.passiveIndex = source.passiveIndex ?? 0;
    this.shiny = source.shiny;
    this.shiny = source.shiny;
    this.variant = source.variant;
    this.mark = source.mark ?? MarkId.NONE;
    this.markLuck = sourcePokemon ? sourcePokemon.getPrimaryMarkLuck() : normalizeMarkLuck(source.markLuck);
    this.pokeball = source.pokeball ?? PokeballType.POKEBALL;
    this.level = source.level;
    this.exp = source.exp;
    this.levelExp = source.levelExp;
    this.gender = source.gender;
    this.hp = source.hp;
    this.stats = source.stats;
    const customBaseStats = sourcePokemon?.customBaseStats ?? source.customBaseStats;

    this.customBaseStats =
      Array.isArray(customBaseStats) && customBaseStats.length === 6 ? [...customBaseStats] : undefined;
    this.ivs = source.ivs;
    this.evs = Array.isArray(source.evs)
      ? Array.from({ length: 6 }, (_, s) => Math.max(0, Math.min(255, Math.floor(source.evs[s] ?? 0))))
      : [0, 0, 0, 0, 0, 0];
    // TODO: Can't we move some of this verification stuff to an upgrade script?
    this.nature = source.nature ?? Nature.HARDY;
    this.moveset = source.moveset?.map((m: any) => PokemonMove.loadMove(m)) ?? [];
    this.status = source.status
      ? new Status(source.status.effect, source.status.toxicTurnCount, source.status.sleepTurnsRemaining)
      : null;
    this.autoMagicianActive =
      source.autoMagicianActive === true && this.hp > 0 && this.status?.effect !== StatusEffect.FAINT;
    this.friendship = source.friendship ?? getPokemonSpecies(this.species).baseFriendship;
    this.metLevel = source.metLevel || 5;
    this.metBiome = source.metBiome ?? -1;
    this.metSpecies = source.metSpecies;
    this.metWave = source.metWave ?? (this.metBiome === -1 ? -1 : 0);
    this.luck = source.luck ?? (source.shiny ? source.variant + 1 : 0);
    this.pauseEvolutions = !!source.pauseEvolutions;
    this.pokerus = !!source.pokerus;
    this.usedTMs = source.usedTMs ?? [];
    this.usedTRs = source.usedTRs ?? [];
    this.usedZMoves = source.usedZMoves ?? [];
    this.teraType = source.teraType as PokemonType;
    this.isTerastallized = !!source.isTerastallized;
    if (!this.player && isTrainerGimmick(source.trainerGimmickUsed)) this.trainerGimmickUsed = source.trainerGimmickUsed;
    this.stellarTypesBoosted = source.stellarTypesBoosted ?? [];

    this.mysteryMonsterId = sourcePokemon?.isMysteryMonster()
      ? (sourcePokemon as MysteryMonster).mysterySpecies.id
      : source.mysteryMonsterId;

    // Deprecated, but needed for session data migration
    this.natureOverride = source.natureOverride;
    this.mysteryEncounterPokemonData = source.mysteryEncounterPokemonData
      ? new CustomPokemonData(source.mysteryEncounterPokemonData)
      : null;
    this.fusionMysteryEncounterPokemonData = source.fusionMysteryEncounterPokemonData
      ? new CustomPokemonData(source.fusionMysteryEncounterPokemonData)
      : null;

    this.fusionSpecies = sourcePokemon?.fusionSpecies?.speciesId ?? source.fusionSpecies;
    this.fusionFormIndex = source.fusionFormIndex;
    this.fusionAbilityIndex = source.fusionAbilityIndex;
    this.fusionShiny = source.fusionShiny;
    this.fusionVariant = source.fusionVariant;
    this.fusionGender = source.fusionGender;
    this.fusionLuck = source.fusionLuck ?? (source.fusionShiny ? source.fusionVariant + 1 : 0);
    this.fusionMark = this.fusionSpecies ? (source.fusionMark ?? MarkId.NONE) : MarkId.NONE;
    this.fusionMarkLuck = this.fusionSpecies
      ? sourcePokemon
        ? sourcePokemon.getFusionMarkLuck()
        : normalizeMarkLuck(source.fusionMarkLuck)
      : 0;
    this.fusionTeraType = (source.fusionTeraType ?? 0) as PokemonType;

    this.boss = (source instanceof EnemyPokemon && !!source.bossSegments) || (!this.player && !!source.boss);
    this.bossSegments = source.bossSegments ?? 0;

    this.summonData = new PokemonSummonData(source.summonData);
    this.battleData = new PokemonBattleData(source.battleData);
    this.summonDataSpeciesFormIndex =
      sourcePokemon?.summonData.speciesForm?.formIndex ?? source.summonDataSpeciesFormIndex;

    this.customPokemonData = new CustomPokemonData(source.customPokemonData);
    this.fusionCustomPokemonData = new CustomPokemonData(source.fusionCustomPokemonData);
  }

  toPokemon(battleType?: BattleType, partyMemberIndex = 0, double = false): Pokemon {
    const species = getPokemonSpecies(this.species);

    const isEnemy = !this.player;
    const isTrainer = battleType === BattleType.TRAINER;

    // 🔥 임시: 메가싸리용 야생 로드시 강제 기본폼
    if (
      isEnemy
      && !isTrainer
      && !this.boss
      && this.species === SpeciesId.TATSUGIRI
      && this.formIndex === 1 // ← 메가 폼 인덱스가 1일 경우
    ) {
      this.formIndex = 0;
      if (this.summonData) {
        this.summonData.speciesForm = null;
      }
    }

    let ret: Pokemon;

    if (this.player) {
      ret = globalScene.addPlayerPokemon(
        species,
        this.level,
        this.abilityIndex,
        this.formIndex,
        this.gender,
        this.shiny,
        this.variant,
        this.ivs,
        this.nature,
        this,
        playerPokemon => {
          if (this.nickname) {
            playerPokemon.nickname = this.nickname;
          }
        },
      );
    } else if (this.mysteryMonsterId !== undefined) {
      ret = globalScene.addMysteryMonster(
        getMysteryMonster(this.mysteryMonsterId),
        this.level,
        isTrainer
          ? !double || !(partyMemberIndex % 2)
            ? TrainerSlot.TRAINER
            : TrainerSlot.TRAINER_PARTNER
          : TrainerSlot.NONE,
        this.boss,
        this,
      );
    } else {
      ret = globalScene.addEnemyPokemon(
        species,
        this.level,
        isTrainer
          ? !double || !(partyMemberIndex % 2)
            ? TrainerSlot.TRAINER
            : TrainerSlot.TRAINER_PARTNER
          : TrainerSlot.NONE,
        this.boss,
        false,
        this,
      );
    }

    if (Array.isArray(this.customBaseStats) && this.customBaseStats.length === 6) {
      const wasFainted = this.hp <= 0;

      const previousMaxHp = Math.max(1, this.stats?.[0] ?? ret.getMaxHp());

      const hpRatio = Math.max(0, this.hp) / previousMaxHp;

      ret.customBaseStats = [...this.customBaseStats];

      ret.calculateStats();

      ret.hp = wasFainted ? 0 : Math.max(1, Math.min(ret.getMaxHp(), Math.round(ret.getMaxHp() * hpRatio)));

      console.log("[CUSTOM_BASE_STATS_RESTORED]", {
        id: ret.id,
        species: ret.species.speciesId,
        customBaseStats: [...ret.customBaseStats],
        stats: [...ret.stats],
        hp: ret.hp,
      });
    }

    // ✅ "전투 시작 전" 로드라면 적은 무조건 풀피로 (네가 추가한 부분)
    if (!this.player) {
      const battleStarted = globalScene.currentBattle?.started;
      if (!battleStarted) {
        // A saved enemy can have full HP restored while retaining the FAINT status.
        // Clear only that contradictory status; preserve other status conditions.
        const hadFaintStatus = ret.status?.effect === StatusEffect.FAINT;
        ret.hp = ret.getMaxHp();
        if (hadFaintStatus) {
          ret.status = null;
          console.warn("[ENEMY_PREBATTLE_FAINT_STATUS_CLEARED]", {
            pokemon: ret.name,
            hp: ret.hp,
            wave: globalScene.currentBattle?.waveIndex,
          });
        }
        ret.updateInfo?.(true);
      }
    }

    // ✅ transformed 유지 로직 (단, 야생 적은 위에서 speciesForm을 null 처리했으니 안 탐)
    if (this.summonData.speciesForm) {
      ret.summonData.speciesForm = getPokemonSpeciesForm(
        this.summonData.speciesForm.speciesId,
        this.summonDataSpeciesFormIndex,
      );
    }

    return ret;
  }
}
