import { globalScene } from "#app/global-scene";
import { getArenaTag } from "#data/arena-tag";
import { biomePokemonPools } from "#data/balance/biomes";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattleSpec } from "#enums/battle-spec";
import { BattleType } from "#enums/battle-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import { BiomeId } from "#enums/biome-id";
import { GameModes } from "#enums/game-modes";
import { MoveId } from "#enums/move-id";
import { BATTLE_STATS } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { SpikesTrapGrade, TrapCategory } from "#enums/trap-category";
import { TRAP_GRADE_NAMES, type TrapGrade } from "#enums/trap-grade";
import { TrapType } from "#enums/trap-type";
import type { Pokemon } from "#field/pokemon";
import { loadMoveAnimations } from "#sprites/pokemon-asset-loader";
import { randSeedInt } from "#utils/common";
import { applyTrapChange, planTrapAbilities, planTrapMoves, planTrapTypes, type TrapChange } from "./trap-change-state";
import { getTrapDefinition } from "./trap-definition";
import {
  banTrapItems,
  banTrapShop,
  sealTrapAbilities,
  sealTrapItem,
  sealTrapMove,
  sealTrapPokemon,
} from "./trap-seal-state";
import { setTrapWarpDestination } from "./trap-warp-state";

export abstract class Trap {
  public abstract readonly type: TrapType;
  public abstract readonly category: TrapCategory;
  public abstract readonly imageKey: string;

  public weight = 100;

  /** 위험도 등급. 압정의 기존 grade(중첩 수)와는 별개입니다. */
  public get trapGrade(): TrapGrade {
    return getTrapDefinition(this.type).grade;
  }

  public get variant(): number {
    return 1;
  }

  public get displayName(): string {
    const definition = getTrapDefinition(this.type);
    const variant = definition.variants?.[this.variant - 1];
    return variant ? `${definition.name} (${variant})` : definition.name;
  }

  public get gradeName(): string {
    return TRAP_GRADE_NAMES[this.trapGrade];
  }

  private readonly triggeredPokemonIds = new Set<number>();

  constructor(public readonly targetSide: ArenaTagSide) {}

  public canTrigger(): boolean {
    return true;
  }

  public canBeDetected(): boolean {
    return true;
  }

  public canBePrevented(): boolean {
    return true;
  }

  protected getTargetSides(): ArenaTagSide[] {
    return this.targetSide === ArenaTagSide.BOTH ? [ArenaTagSide.PLAYER, ArenaTagSide.ENEMY] : [this.targetSide];
  }

  protected hasTriggered(pokemon: Pokemon): boolean {
    return this.triggeredPokemonIds.has(pokemon.id);
  }

  protected markTriggered(pokemon: Pokemon): void {
    this.triggeredPokemonIds.add(pokemon.id);
  }

  public exportTriggeredIds(): number[] {
    return [...this.triggeredPokemonIds];
  }
  public importTriggeredIds(ids: number[]): void {
    this.triggeredPokemonIds.clear();
    for (const id of ids) {
      if (Number.isInteger(id)) {
        this.triggeredPokemonIds.add(id);
      }
    }
  }

  public abstract applyToPokemon(pokemon: Pokemon): boolean;

  public abstract apply(): Promise<void> | void;
}

export class StealthRockTrap extends Trap {
  public readonly type = TrapType.STEALTH_ROCK;
  public readonly category = TrapCategory.FIELD;

  public readonly imageKey = "stealth-rock";
  /**
   * 특정 포켓몬 한 마리에게 자연 스텔스록 적용
   */
  public applyToPokemon(pokemon: Pokemon): boolean {
    // 이미 이번 자연함정을 밟았다면 다시 발동하지 않음
    if (this.hasTriggered(pokemon)) {
      return false;
    }

    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;

    if (this.targetSide !== ArenaTagSide.BOTH && this.targetSide !== side) {
      return false;
    }

    const tag = getArenaTag(ArenaTagType.STEALTH_ROCK, 0, MoveId.STEALTH_ROCK, undefined, side);

    if (!tag) {
      return false;
    }

    const applied = !!tag.apply(false, pokemon);

    if (applied) {
      this.markTriggered(pokemon);
    }

    return applied;
  }

  /**
   * 조우 시작 시 이미 필드에 존재하는 포켓몬에게 적용
   */
  public apply(): void {
    for (const side of this.getTargetSides()) {
      const field = side === ArenaTagSide.PLAYER ? globalScene.getPlayerField() : globalScene.getEnemyField();

      for (const pokemon of field) {
        if (!pokemon || pokemon.isFainted()) {
          continue;
        }

        // 이미 필드에 나와 있는 플레이어 포켓몬
        if (side === ArenaTagSide.PLAYER && pokemon.isOnField()) {
          this.applyToPokemon(pokemon);
        }

        // 이미 생성되어 있는 야생 포켓몬
        if (side === ArenaTagSide.ENEMY && globalScene.currentBattle.battleType === BattleType.WILD) {
          this.applyToPokemon(pokemon);
        }
      }
    }
  }
}

export class SpikesTrap extends Trap {
  public readonly type = TrapType.SPIKES;
  public readonly category = TrapCategory.FIELD;

  constructor(
    targetSide: ArenaTagSide,
    public readonly grade: SpikesTrapGrade,
  ) {
    super(targetSide);
  }

  public override get variant(): number {
    return this.grade;
  }

  public get imageKey(): string {
    switch (this.grade) {
      case SpikesTrapGrade.GRADE_1:
        return "spike-trap1";

      case SpikesTrapGrade.GRADE_2:
        return "spike-trap2";

      case SpikesTrapGrade.GRADE_3:
        return "spike-trap3";
    }
  }

  public applyToPokemon(pokemon: Pokemon): boolean {
    if (this.hasTriggered(pokemon)) {
      return false;
    }

    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;

    if (this.targetSide !== ArenaTagSide.BOTH && this.targetSide !== side) {
      return false;
    }

    const tag = getArenaTag(ArenaTagType.SPIKES, 0, MoveId.SPIKES, undefined, side);

    if (!tag) {
      return false;
    }

    // 1등급은 기본 1레이어.
    // 2등급은 한 번 중첩.
    // 3등급은 두 번 중첩.
    for (let i = 1; i < this.grade; i++) {
      tag.onOverlap();
    }

    const applied = !!tag.apply(false, pokemon);

    if (applied) {
      this.markTriggered(pokemon);
    }

    return applied;
  }

  public apply(): void {
    for (const side of this.getTargetSides()) {
      const field = side === ArenaTagSide.PLAYER ? globalScene.getPlayerField() : globalScene.getEnemyField();

      for (const pokemon of field) {
        if (!pokemon || pokemon.isFainted()) {
          continue;
        }

        if (side === ArenaTagSide.PLAYER && pokemon.isOnField()) {
          this.applyToPokemon(pokemon);
        }

        if (side === ArenaTagSide.ENEMY && globalScene.currentBattle.battleType === BattleType.WILD) {
          this.applyToPokemon(pokemon);
        }
      }
    }
  }
}

/** 상태이상 함정의 이미지 및 기존 전투 효과 연결. */
type StatusTrapEffect =
  | { readonly imageKey: string; readonly status: StatusEffect }
  | { readonly imageKey: string; readonly tag: BattlerTagType.CONFUSED | BattlerTagType.FLINCHED };

const STATUS_TRAP_EFFECTS = {
  [TrapType.POISON]: { imageKey: "poison-trap", status: StatusEffect.POISON },
  [TrapType.CONFUSION]: { imageKey: "stunned-trap", tag: BattlerTagType.CONFUSED },
  [TrapType.PARALYSIS]: { imageKey: "paralysis-trap", status: StatusEffect.PARALYSIS },
  [TrapType.BURN]: { imageKey: "burn-trap", status: StatusEffect.BURN },
  [TrapType.FROSTBITE]: { imageKey: "frostbite-trap", status: StatusEffect.FROSTBITE },
  [TrapType.SLEEP]: { imageKey: "sleep-trap", status: StatusEffect.SLEEP },
  [TrapType.FLINCH]: { imageKey: "annoying-clown-trap", tag: BattlerTagType.FLINCHED },
  [TrapType.TOXIC]: { imageKey: "venom-trap", status: StatusEffect.TOXIC },
  [TrapType.FREEZE]: { imageKey: "freeze-trap", status: StatusEffect.FREEZE },
} as const satisfies Partial<Record<TrapType, StatusTrapEffect>>;

export type StatusTrapType = keyof typeof STATUS_TRAP_EFFECTS;
export const STATUS_TRAP_TYPES = Object.keys(STATUS_TRAP_EFFECTS).map(Number) as StatusTrapType[];

/** 출전한 각 포켓몬에게 현재 웨이브에서 한 번만 적용하는 자연함정. */
export abstract class PokemonEffectTrap extends Trap {
  public applyToPokemon(pokemon: Pokemon): boolean {
    if (pokemon.isFainted() || this.hasTriggered(pokemon) || !pokemon.isOnField() || pokemon.getFieldIndex() < 0) {
      return false;
    }
    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    if (this.targetSide !== ArenaTagSide.BOTH && this.targetSide !== side) {
      return false;
    }
    // 면역, 기존 상태이상 등으로 실패해도 같은 웨이브에서 반복 판정하지 않습니다.
    this.markTriggered(pokemon);
    return this.applyEffect(pokemon);
  }

  protected abstract applyEffect(pokemon: Pokemon): boolean;

  public apply(): void {
    for (const side of this.getTargetSides()) {
      const field = side === ArenaTagSide.PLAYER ? globalScene.getPlayerField() : globalScene.getEnemyField();
      for (const pokemon of field) {
        if (pokemon?.isOnField()) {
          this.applyToPokemon(pokemon);
        }
      }
    }
  }
}

/** 기존 상태이상 API와 면역 판정을 그대로 사용합니다. */
export class StatusTrap extends PokemonEffectTrap {
  public readonly category = TrapCategory.STATUS;
  public readonly imageKey: string;

  constructor(
    targetSide: ArenaTagSide,
    public readonly type: StatusTrapType,
  ) {
    super(targetSide);
    this.imageKey = STATUS_TRAP_EFFECTS[type].imageKey;
  }

  protected applyEffect(pokemon: Pokemon): boolean {
    const effect = STATUS_TRAP_EFFECTS[this.type];
    if ("status" in effect) {
      return pokemon.trySetStatus(effect.status, null, undefined, null, false, false);
    }
    if (effect.tag === BattlerTagType.CONFUSED) {
      return pokemon.addTag(effect.tag, pokemon.randBattleSeedIntRange(2, 5));
    }
    return pokemon.addTag(BattlerTagType.FLINCHED, 1);
  }
}

const COMBAT_TRAP_EFFECTS = {
  [TrapType.TRAP_BIND]: { imageKey: "run-and-exchange-banned-trap", tag: BattlerTagType.TRAPPED, turns: 1 },
  [TrapType.HEAL_BLOCK]: { imageKey: "heal-sealed-trap", tag: BattlerTagType.HEAL_BLOCK, turns: 5 },
  [TrapType.STAT_RESET]: { imageKey: "stat-clear-trap", statOperation: "reset" },
  [TrapType.SALT_CURE]: { imageKey: "salted-trap", tag: BattlerTagType.SALT_CURED, turns: 1 },
  [TrapType.STAT_INVERT]: { imageKey: "stat-reverse-trap", statOperation: "invert" },
  [TrapType.CURSE]: { imageKey: "curse-trap", tag: BattlerTagType.CURSED, turns: 1 },
  [TrapType.TAUNT]: { imageKey: "status-move-banned-trap", tag: BattlerTagType.TAUNT, turns: 3 },
} as const;

export type CombatTrapType = keyof typeof COMBAT_TRAP_EFFECTS;
export const COMBAT_TRAP_TYPES = Object.keys(COMBAT_TRAP_EFFECTS).map(Number) as CombatTrapType[];

export class CombatTrap extends PokemonEffectTrap {
  public readonly category: TrapCategory;
  public readonly imageKey: string;

  constructor(
    targetSide: ArenaTagSide,
    public readonly type: CombatTrapType,
  ) {
    super(targetSide);
    this.category = getTrapDefinition(type).category;
    this.imageKey = COMBAT_TRAP_EFFECTS[type].imageKey;
  }

  protected applyEffect(pokemon: Pokemon): boolean {
    const effect = COMBAT_TRAP_EFFECTS[this.type];
    if ("tag" in effect) {
      // 시전자나 사용 기술이 없는 자연함정. 가짜 sourceId를 만들지 않습니다.
      return pokemon.addTag(effect.tag, effect.turns);
    }

    // 자연함정은 각 대상의 현재 랭크 자체를 변환합니다.
    // setStatStage의 몬스터소굴 공유 delta를 반복 호출하면 여러 대상의 역전이 중복되므로
    // 기존 배열에서 해당 대상의 전투 랭크만 직접 치환합니다. HP/EV/IV/기초 능력치는 그대로.
    const stages = pokemon.getStatStages();
    for (const stat of BATTLE_STATS) {
      const previous = pokemon.getStatStage(stat);
      stages[stat - 1] = effect.statOperation === "invert" ? -previous || 0 : 0;
    }
    pokemon.updateInfo();
    globalScene.phaseManager.queueMessage(
      effect.statOperation === "invert"
        ? `${pokemon.getName()}의 능력 변화가 반전되었다!`
        : `${pokemon.getName()}의 능력 변화가 초기화되었다!`,
    );
    return true;
  }
}

/** 파티 전체에 즉시 적용. 교체 시 다시 피해를 주지 않습니다. */
export class ExplosionTrap extends Trap {
  public readonly category = TrapCategory.DAMAGE;
  public readonly imageKey: string;

  constructor(
    targetSide: ArenaTagSide,
    public readonly type: TrapType.EXPLOSION | TrapType.BIG_EXPLOSION = TrapType.EXPLOSION,
  ) {
    super(targetSide);
    this.imageKey = type === TrapType.BIG_EXPLOSION ? "explosion2" : "explosion1";
  }

  public applyToPokemon(pokemon: Pokemon): boolean {
    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    if (
      pokemon.isFainted()
      || this.hasTriggered(pokemon)
      || (this.targetSide !== ArenaTagSide.BOTH && this.targetSide !== side)
    ) {
      return false;
    }
    this.markTriggered(pokemon);
    const fraction = this.type === TrapType.BIG_EXPLOSION ? 0.75 : 0.5;
    // 현재 HP가 부족해도 함정 자체로는 기절하지 않습니다.
    const damage = Math.min(pokemon.hp - 1, Math.max(1, Math.floor(pokemon.getMaxHp() * fraction)));
    if (damage <= 0) {
      return false;
    }
    // 기존 피해/보스 배리어/다이맥스 로직 유지. 후열에도 안전하게 적용.
    const dealt = pokemon.damage(damage, false, true);
    if (dealt <= 0) {
      return false;
    }
    if (pokemon.isOnField()) {
      void pokemon.updateInfo(true);
    }
    return true;
  }

  public apply(): void {
    for (const side of this.getTargetSides()) {
      const party =
        side === ArenaTagSide.PLAYER
          ? [...globalScene.getPlayerParty(), ...globalScene.getCompanionParty()]
          : globalScene.getEnemyParty();
      for (const pokemon of party) {
        if (pokemon) {
          this.applyToPokemon(pokemon);
        }
      }
    }
  }
}

/** 진행/보스/연습 전용 바이옴은 워프의 출발지와 목적지에서 제외합니다. */
const TRAP_WARP_EXCLUDED_BIOMES: ReadonlySet<BiomeId> = new Set([
  BiomeId.END,
  BiomeId.OTHER,
  BiomeId.TUTORIAL_ROOM,
]);

function isWarpBiome(id: BiomeId): boolean {
  return (
    !TRAP_WARP_EXCLUDED_BIOMES.has(id)
    && (biomePokemonPools as Partial<Record<BiomeId, unknown>>)[id] != null
  );
}

/** 인접 경로, 깊이, ID 범위와 관계없이 등록된 전체 일반 바이옴을 균등 추첨합니다. */
function getWarpCandidates(): BiomeId[] {
  const current = globalScene.arena.biomeType;
  return Object.values(BiomeId).filter(
    (id): id is BiomeId => typeof id === "number" && id !== current && isWarpBiome(id),
  );
}

/** 워프는 진영 전체가 아니라 런 경로에 작용하므로 플레이어 쪽에서만 출현. */
export class WarpTrap extends Trap {
  public readonly type = TrapType.TELEPORT;
  public readonly category = TrapCategory.MOVEMENT;
  public readonly imageKey = "warp-trap";

  public override canTrigger(): boolean {
    const battle = globalScene.currentBattle;
    const mode = globalScene.gameMode;
    if (!battle || this.targetSide !== ArenaTagSide.PLAYER) {
      return false;
    }
    const wave = battle.waveIndex;
    const next = wave + 1;
    if (
      battle.battleType !== BattleType.WILD
      || battle.battleSpec === BattleSpec.FINAL_BOSS
      || (battle as { isPracticeBattle?: boolean }).isPracticeBattle
      || battle.isBattleMysteryEncounter()
      || monsterHouseManager.isActive()
      || kecleonShopManager.isTheftBattleActive()
      || mysteryTimeManager.isMysteryTimeWave(wave)
      || mode.isFixedBattle(wave)
      || mode.isFixedBattle(next)
      || mode.isWaveFinal(wave)
      || mode.isWaveFinal(next)
      || (mode.isClassic && mode.isWaveFinal(next + 9))
      || (mode.hasShortBiomes && next % 50 === 0)
      || (mode.modeId === GameModes.THEOTHER && wave >= 289)
      || ((mode.modeId === GameModes.ANOTHER || mode.modeId === GameModes.GENESIS) && wave >= 390)
      || !isWarpBiome(globalScene.arena.biomeType)
    ) {
      return false;
    }
    return getWarpCandidates().length > 0;
  }

  public applyToPokemon(_pokemon: Pokemon): boolean {
    return false;
  }

  public apply(): void {
    if (!this.canTrigger()) {
      return;
    }
    const candidates = getWarpCandidates();
    if (candidates.length === 0) {
      return;
    }
    const nextBiome = candidates[randSeedInt(candidates.length)];
    setTrapWarpDestination(globalScene.currentBattle, nextBiome);
    globalScene.phaseManager.queueMessage("워프함정이 작동했다! 전투가 끝나면 무작위 바이옴으로 이동한다!");
  }
}

const SEAL_IMAGES = {
  [TrapType.ITEM_SEAL]: "tool-sealed-trap",
  [TrapType.MOVE_SEAL]: "move-sealed-trap",
  [TrapType.ABILITY_SEAL]: "ability-sealed-trap",
  [TrapType.ITEM_BAN]: "tool-banned-trap",
  [TrapType.POKEMON_SEAL]: "pokemon-sealed-trap",
  [TrapType.SHOP_SEAL]: "shop-banned-trap",
} as const;
export type SealTrapType = keyof typeof SEAL_IMAGES;
export const SEAL_TRAP_TYPES = Object.keys(SEAL_IMAGES).map(Number) as SealTrapType[];

/** Enemy challenge filters must not accidentally reject ordinary enemy Pokemon. */
function getLegalSealParty(player: boolean): Pokemon[] {
  return (player ? globalScene.getPlayerParty() : globalScene.getEnemyParty()).filter(
    p => !!p && !p.isFainted() && (!player || p.isAllowedInBattle()),
  );
}

/** Pure all-or-nothing guard, independent of the rolled target side. */
export function canSealPokemonParties(playerCount: number, enemyCount: number): boolean {
  return playerCount >= 2 && enemyCount >= 2;
}

export class SealTrap extends Trap {
  public readonly category = TrapCategory.SEAL;
  public readonly imageKey: string;
  constructor(
    targetSide: ArenaTagSide,
    public readonly type: SealTrapType,
    private readonly sealVariant = 1,
  ) {
    super(targetSide);
    this.imageKey = SEAL_IMAGES[type];
  }
  public override get variant(): number {
    return this.type === TrapType.ABILITY_SEAL ? this.sealVariant : 1;
  }

  public applyToPokemon(pokemon: Pokemon): boolean {
    if (pokemon.isFainted() || this.hasTriggered(pokemon)) {
      return false;
    }
    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    if (this.targetSide !== ArenaTagSide.BOTH && this.targetSide !== side) {
      return false;
    }
    this.markTriggered(pokemon);
    if (this.type === TrapType.ITEM_SEAL) {
      const items = pokemon.getHeldItems().filter(item => item.stackCount > 0);
      if (items.length === 0) {
        return false;
      }
      const item = items[randSeedInt(items.length)];
      sealTrapItem(item);
      globalScene.phaseManager.queueMessage(`${pokemon.getName()}의 ${item.type.name}이(가) 봉인되었다!`);
      return true;
    }
    if (this.type === TrapType.MOVE_SEAL) {
      const moves = pokemon.getMoveset().filter(move => move.moveId !== MoveId.NONE && move.moveId !== MoveId.STRUGGLE);
      if (moves.length === 0) {
        return false;
      }
      const move = moves[randSeedInt(moves.length)];
      sealTrapMove(pokemon, move.moveId);
      globalScene.phaseManager.queueMessage(`${pokemon.getName()}의 ${move.getMove().name}이(가) 봉인되었다!`);
      return true;
    }
    return false;
  }

  private failPokemonSeal(): void {
    globalScene.phaseManager.queueMessage("포켓몬봉인함정이 작동하지 않았다!");
  }

  private applyPokemonSeal(): void {
    const player = getLegalSealParty(true);
    const enemy = getLegalSealParty(false);
    // Always validate both sides first, even if only one side is targeted.
    // No partial seal is ever applied when either side has 0 or 1 usable member.
    if (!canSealPokemonParties(player.length, enemy.length)) {
      this.failPokemonSeal();
      return;
    }
    const battle = globalScene.currentBattle;
    // Special encounters have their own victory/summon loops; don't interfere.
    if (
      !battle
      || battle.isBattleMysteryEncounter()
      || monsterHouseManager.isActive()
      || kecleonShopManager.isTheftBattleActive()
      || mysteryTimeManager.isMysteryTimeWave(battle.waveIndex)
      || battle.battleSpec === BattleSpec.FINAL_BOSS
      || (battle as { isPracticeBattle?: boolean }).isPracticeBattle
      || battle.companionTrainer
    ) {
      this.failPokemonSeal();
      return;
    }
    const plans: Pokemon[][] = [];
    for (const side of this.getTargetSides()) {
      const isPlayer = side === ArenaTagSide.PLAYER;
      const party = isPlayer ? player : enemy;
      const field = isPlayer ? globalScene.getPlayerField() : globalScene.getEnemyField();
      // Prefer a bench member. If everyone is in the battle's two slots,
      // the right-hand battler may be removed while retaining the lead slot.
      const reserves = party.filter(p => !p.isOnField() && !field.some(f => f.id === p.id));
      const candidates = reserves.length > 0 ? reserves : field.slice(1).filter(p => party.includes(p));
      if (candidates.length === 0) {
        this.failPokemonSeal();
        return;
      }
      plans.push(candidates);
    }
    // Selection is atomic: validate all candidate sets before mutating either party.
    const selected = plans.map(candidates => candidates[randSeedInt(candidates.length)]);
    for (const p of selected) {
      if (p.isOnField()) {
        p.leaveField();
      }
      sealTrapPokemon(p);
      globalScene.phaseManager.queueMessage(`${p.getName()}은(는) 이번 전투 동안 봉인되었다!`);
    }
    globalScene.refreshActiveFieldPositions();
  }

  public apply(): void {
    if (this.type === TrapType.POKEMON_SEAL) {
      this.applyPokemonSeal();
      return;
    }
    if (this.type === TrapType.SHOP_SEAL) {
      if (this.targetSide !== ArenaTagSide.ENEMY) {
        banTrapShop();
        globalScene.phaseManager.queueMessage("이번 층의 상점 이용이 봉인되었다!");
      }
      return;
    }
    for (const side of this.getTargetSides()) {
      const player = side === ArenaTagSide.PLAYER;
      if (this.type === TrapType.ITEM_BAN) {
        banTrapItems(player);
        globalScene.phaseManager.queueMessage(`${player ? "아군" : "상대"}의 모든 도구가 봉인되었다!`);
      } else if (this.type === TrapType.ABILITY_SEAL) {
        sealTrapAbilities(player, this.variant);
        globalScene.phaseManager.queueMessage(
          `${player ? "아군" : "상대"}의 ${this.variant === 1 ? "특성" : this.variant === 2 ? "패시브" : "특성 및 패시브"}이(가) 봉인되었다!`,
        );
      } else {
        const party = player
          ? [...globalScene.getPlayerParty(), ...globalScene.getCompanionParty()]
          : globalScene.getEnemyParty();
        for (const p of party) {
          if (p) {
            this.applyToPokemon(p);
          }
        }
      }
    }
    // Recalculate derived stats and item icons without deleting the inventory.
    if (this.type === TrapType.ITEM_SEAL || this.type === TrapType.ITEM_BAN || this.type === TrapType.ABILITY_SEAL) {
      for (const p of [
        ...globalScene.getPlayerParty(),
        ...globalScene.getCompanionParty(),
        ...globalScene.getEnemyParty(),
      ]) {
        if (!p || p.isFainted()) {
          continue;
        }
        p.calculateStats();
        if (p.isOnField()) {
          void p.updateInfo(true);
        }
      }
      globalScene.ui?.refreshModifierIcons?.();
    }
  }
}

const CHANGE_IMAGES = {
  [TrapType.ABILITY_RANDOMIZE]: "ability-change-trap",
  [TrapType.MOVE_RANDOMIZE]: "move-change-trap",
  [TrapType.TYPE_RANDOMIZE]: "type-change-trap",
} as const;
export type ChangeTrapType = keyof typeof CHANGE_IMAGES;
export const CHANGE_TRAP_TYPES = Object.keys(CHANGE_IMAGES).map(Number) as ChangeTrapType[];

/** All existing eligible party members are prepared once. No reroll on switch. */
export class ChangeTrap extends Trap {
  public readonly category = TrapCategory.TRANSFORM;
  public readonly imageKey: string;
  constructor(
    targetSide: ArenaTagSide,
    public readonly type: ChangeTrapType,
    private readonly changeVariant = 1,
  ) {
    super(targetSide);
    this.imageKey = CHANGE_IMAGES[type];
  }
  public override get variant(): number {
    return this.type === TrapType.MOVE_RANDOMIZE ? 1 : this.changeVariant;
  }
  public override canTrigger(): boolean {
    const battle = globalScene.currentBattle;
    return !!battle && !(battle as { isPracticeBattle?: boolean }).isPracticeBattle;
  }
  private plan(pokemon: Pokemon): TrapChange | undefined {
    if (pokemon.isFainted() || this.hasTriggered(pokemon)) {
      return undefined;
    }
    const side = pokemon.isPlayer() ? ArenaTagSide.PLAYER : ArenaTagSide.ENEMY;
    if (this.targetSide !== ArenaTagSide.BOTH && this.targetSide !== side) {
      return undefined;
    }
    this.markTriggered(pokemon);
    switch (this.type) {
      case TrapType.TYPE_RANDOMIZE:
        return planTrapTypes(pokemon, this.variant);
      case TrapType.ABILITY_RANDOMIZE:
        return planTrapAbilities(pokemon, this.variant);
      case TrapType.MOVE_RANDOMIZE:
        return planTrapMoves(pokemon);
    }
  }
  // Move effects need animations loaded before the trap commits. Use apply() for all variants.
  public applyToPokemon(pokemon: Pokemon): boolean {
    if (this.type === TrapType.MOVE_RANDOMIZE) {
      return false;
    }
    const change = this.plan(pokemon);
    return !!change && applyTrapChange(pokemon, change);
  }
  public async apply(): Promise<void> {
    if (!this.canTrigger()) {
      return;
    }
    const battle = globalScene.currentBattle;
    const plans = new Map<Pokemon, TrapChange>();
    for (const side of this.getTargetSides()) {
      const party =
        side === ArenaTagSide.PLAYER
          ? [...globalScene.getPlayerParty(), ...globalScene.getCompanionParty(), ...globalScene.getPlayerField()]
          : [...globalScene.getEnemyParty(), ...globalScene.getEnemyField()];
      for (const pokemon of new Set(party)) {
        if (!pokemon || plans.has(pokemon)) {
          continue;
        }
        const change = this.plan(pokemon);
        if (change) {
          plans.set(pokemon, change);
        }
      }
    }
    if (this.type === TrapType.MOVE_RANDOMIZE) {
      const moveIds = [...new Set([...plans.values()].flatMap(change => change.moves?.map(m => m.moveId) ?? []))];
      if (moveIds.length > 0) {
        try {
          await loadMoveAnimations(moveIds);
        } catch (error) {
          console.error("[TRAP_MOVE_CHANGE_ASSET_ERROR]", error);
          globalScene.phaseManager.queueMessage("기술변조함정이 작동하지 않았다!");
          return;
        }
      }
    }
    if (globalScene.currentBattle !== battle) {
      return;
    }
    let changed = 0;
    for (const [pokemon, change] of plans) {
      if (applyTrapChange(pokemon, change)) {
        changed++;
      }
    }
    globalScene.phaseManager.queueMessage(
      changed
        ? `${this.displayName}이(가) 작동했다! ${changed}마리의 포켓몬이 변조되었다!`
        : `${this.displayName}이(가) 작동하지 않았다!`,
    );
  }
}
