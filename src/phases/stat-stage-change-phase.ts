import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { handleTutorial, Tutorial } from "#app/tutorial";
import type { ArenaTag } from "#data/arena-tag";
import { MistTag } from "#data/arena-tag";
import { OctolockTag } from "#data/battler-tags";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import type { BattlerIndex } from "#enums/battler-index";
import { type BattleStat, getStatKey, getStatStageChangeDescriptionKey, isBattleStat, Stat } from "#enums/stat";
import { StatChangeSource } from "#enums/stat-change-source";
import type { Pokemon } from "#field/pokemon";
import {
  DuskManeBeadModifier,
  PreserveItemModifier,
  ProtectStatModifier,
  ResetNegativeStatStageModifier,
  StatStageChangeBoostModifier,
  StatStageChangeCopyModifier,
  StatStageChangeReverseModifier,
} from "#modifiers/modifier";
import { recordRecycleSnapshot } from "#moves/recycle-snapshot";
import { PokemonPhase } from "#phases/pokemon-phase";
import type { ConditionalUserFieldProtectStatAbAttrParams, PreStatStageChangeAbAttrParams } from "#types/ability-types";
import type { StatChange, StatStageChangePhaseOptions } from "#types/stat-change";
import { BooleanHolder, NumberHolder } from "#utils/common";
import i18next from "i18next";

export type StatStageChangeCallback = (
  target: Pokemon | null,
  changed: BattleStat[],
  relativeChanges: number[],
) => void;

type StatMessageEntry = { stat: BattleStat; delta: number; attempted: number };
type StatMessageBatch = {
  pokemon: Pokemon;
  remaining: number;
  entries: StatMessageEntry[][];
};
type StatMessageBatchSlot = { batch: StatMessageBatch; index: number };

export class StatStageChangePhase extends PokemonPhase {
  public readonly phaseName = "StatStageChangePhase";
  private stats: BattleStat[];
  private selfTarget: boolean;
  private stages: number;
  private showMessage: boolean;
  private ignoreAbilities: boolean;
  private canBeCopied: boolean;
  private onChange: StatStageChangeCallback | null;
  private comingFromMirrorArmorUser: boolean;
  private comingFromStickyWeb: boolean;
  private expectedPokemonId?: number;
  /** 적 등장 시 다중 능력치 강화 연출을 하나로 묶습니다. */
  private groupEntryBoost: boolean;
  private statList?: BattleStat[];
  private stage?: number;
  /** Keep the requested amount for each stat in the object-based constructor. */
  private individualStages?: number[];
  /** Shared only by child phases created from one explicit stat-change request. */
  private messageBatchSlot?: StatMessageBatchSlot;
  /** A phase instance must never apply its stat changes twice. */
  private started = false;

  constructor(
    optionsOrBattlerIndex: StatStageChangePhaseOptions | BattlerIndex,
    selfTarget = true,
    stats: BattleStat[] = [],
    stages = 0,
    showMessage = true,
    ignoreAbilities = false,
    canBeCopied = true,
    onChange: StatStageChangeCallback | null = null,
    comingFromMirrorArmorUser = false,
    comingFromStickyWeb = false,
    expectedPokemonId?: number,
    groupEntryBoost = false,
    messageBatchSlot?: StatMessageBatchSlot,
  ) {
    if (typeof optionsOrBattlerIndex === "object") {
      const options = optionsOrBattlerIndex;
      super(options.battlerIndex as BattlerIndex);

      const changes = Array.isArray(options.changes) ? options.changes : [options.changes];

      this.selfTarget = options.sourcePokemon != null && options.sourcePokemon === this.getPokemon();
      this.stats = changes.map(c => c?.stat);
      this.stages = changes[0]?.stages ?? 0;
      if (changes.some(c => c?.stages !== this.stages)) {
        this.individualStages = changes.map(c => c?.stages);
      }
      this.showMessage = true;
      this.ignoreAbilities = !!options.ignoreAbilities;
      this.canBeCopied = true;
      this.onChange = options.onChange
        ? (target, changed, relativeChanges) => {
            const resultChanges: StatChange[] = changed.map((stat, i) => ({
              stat,
              stages: relativeChanges[i] ?? this.stages,
            }));
            options.onChange?.(target, resultChanges);
          }
        : null;
      this.comingFromMirrorArmorUser = options.sourceEffectType === StatChangeSource.MIRROR_ARMOR;
      this.comingFromStickyWeb = false;
      this.expectedPokemonId = undefined;
      this.groupEntryBoost = false;

      this.sanitizeStatChanges();
      this.statList = this.stats;
      this.stage = this.stages;
      return;
    }

    super(optionsOrBattlerIndex);

    this.selfTarget = selfTarget;
    this.stats = [...stats];
    this.stages = stages;
    this.showMessage = showMessage;
    this.ignoreAbilities = ignoreAbilities;
    this.canBeCopied = canBeCopied;
    this.onChange = onChange;
    this.comingFromMirrorArmorUser = comingFromMirrorArmorUser;
    this.comingFromStickyWeb = comingFromStickyWeb;
    this.expectedPokemonId = expectedPokemonId;
    this.groupEntryBoost = groupEntryBoost;
    this.messageBatchSlot = messageBatchSlot;

    this.sanitizeStatChanges();
    this.statList = this.stats;
    this.stage = this.stages;
  }

  /** Drop only malformed requests, retaining valid stats and their exact individual amounts. */
  private sanitizeStatChanges(): void {
    const validStats: BattleStat[] = [];
    const validStages: number[] = [];
    let invalid = false;
    for (let i = 0; i < this.stats.length; i++) {
      const stat = this.stats[i];
      const amount = this.individualStages ? this.individualStages[i] : this.stages;
      if (!isBattleStat(stat) || !Number.isFinite(amount)) {
        invalid = true;
        console.warn("[SSCP] Invalid stat change ignored", {
          battlerIndex: this.battlerIndex,
          expectedPokemonId: this.expectedPokemonId,
          stat,
          amount,
          requestedStats: this.stats,
          requestedStages: this.individualStages ?? this.stages,
          stack: new Error().stack,
        });
        continue;
      }
      validStats.push(stat);
      validStages.push(amount);
    }
    if (!invalid) {
      return;
    }
    this.stats = validStats;
    this.stages = validStages[0] ?? 0;
    this.individualStages = validStages.some(amount => amount !== this.stages) ? validStages : undefined;
    this.statList = this.stats;
    this.stage = this.stages;
  }

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    console.log("StatStageChangePhase start", this.battlerIndex);

    const pokemon = this.getPokemon();
    if (!pokemon || !pokemon.isActive(true)) {
      this.finishStatMessageBatch([]);
      return this.end();
    }

    if (this.expectedPokemonId != null && pokemon.id !== this.expectedPokemonId) {
      console.log("[SSCP] target mismatch", { expected: this.expectedPokemonId, got: pokemon.id });
      this.finishStatMessageBatch([]);
      return this.end();
    }

    // A queued phase may have merged with another request after construction.
    this.sanitizeStatChanges();
    if (this.stats.length === 0) {
      this.finishStatMessageBatch([]);
      return this.end();
    }

    if (this.stats.length > 1 && !this.groupEntryBoost) {
      // Keep the original per-stat battle processing and callbacks, but share one message.
      // Never group unrelated requests merely because they target the same Pokémon.
      const batch: StatMessageBatch | undefined = this.showMessage
        ? { pokemon, remaining: this.stats.length, entries: this.stats.map(() => []) }
        : undefined;
      for (let i = 0; i < this.stats.length; i++) {
        globalScene.phaseManager.unshiftNew(
          "StatStageChangePhase",
          this.battlerIndex,
          this.selfTarget,
          [this.stats[i]],
          this.individualStages?.[i] ?? this.stages,
          this.showMessage,
          this.ignoreAbilities,
          this.canBeCopied,
          this.onChange,
          this.comingFromMirrorArmorUser,
          this.comingFromStickyWeb,
          this.expectedPokemonId ?? pokemon.id,
          false,
          batch ? { batch, index: i } : undefined,
        );
      }
      return this.end();
    }

    let opponentPokemon: Pokemon | undefined;

    /** Gets the position of last enemy or player pokemon that used ability or move, primarily for double battles involving Mirror Armor */
    if (pokemon.isPlayer()) {
      /** If this SSCP is not from sticky web, then we find the opponent pokemon that last did something */
      if (!this.comingFromStickyWeb) {
        opponentPokemon = globalScene.getEnemyField()[globalScene.currentBattle.lastEnemyInvolved];
      } else {
        /** If this SSCP is from sticky web, then check if pokemon that last sucessfully used sticky web is on field */
        const stickyTagID = globalScene.arena.findTagsOnSide(
          (t: ArenaTag) => t.tagType === ArenaTagType.STICKY_WEB,
          ArenaTagSide.PLAYER,
        )[0].sourceId;
        globalScene.getEnemyField().forEach(e => {
          if (e.id === stickyTagID) {
            opponentPokemon = e;
          }
        });
      }
    } else if (!this.comingFromStickyWeb) {
      opponentPokemon = globalScene.getPlayerField()[globalScene.currentBattle.lastPlayerInvolved];
    } else {
      const stickyTagID = globalScene.arena.findTagsOnSide(
        (t: ArenaTag) => t.tagType === ArenaTagType.STICKY_WEB,
        ArenaTagSide.ENEMY,
      )[0].sourceId;
      globalScene.getPlayerField().forEach(e => {
        if (e.id === stickyTagID) {
          opponentPokemon = e;
        }
      });
    }

    if (!pokemon.isActive(true)) {
      this.finishStatMessageBatch([]);
      return this.end();
    }

    // ProtectStatModifier(클리어참)가 적용된 상태인지 확인
    // ✅ 클리어참: 해당 포켓몬이 실제로 들고 있는지 확인
    const hasClearAmulet = pokemon.getHeldItems?.().some(item => item instanceof ProtectStatModifier);

    const stages = new NumberHolder(this.stages);
    let statProtected = false; // 보호 여부 변수 추가
    const protectedStats: BattleStat[] = []; // 보호된 능력치 목록 추가

    // 특성/아이템 배율
    let boostMultiplier = 1;
    let reverseMultiplier = 1;

    // 특성 적용 (예: 단순)
    if (!this.ignoreAbilities) {
      applyAbAttrs("StatStageChangeMultiplierAbAttr", {
        pokemon,
        numStages: stages,
      });

      // 단순한밴드
      const boostModifier = pokemon.getHeldItems?.().find(item => item instanceof StatStageChangeBoostModifier) as
        | StatStageChangeBoostModifier
        | undefined;

      if (boostModifier) {
        boostMultiplier = 2;
      }

      // 내맘대로밴드
      const reverseModifier = pokemon.getHeldItems?.().find(item => item instanceof StatStageChangeReverseModifier) as
        | StatStageChangeReverseModifier
        | undefined;

      if (reverseModifier) {
        reverseMultiplier = -1;
      }
    }

    // 최종 배율 적용
    stages.value *= boostMultiplier * reverseMultiplier;

    // Ensure holder is initialized and properly used in subsequent logic
    if (stages && stages.value !== undefined) {
      // If holder needs to be used in another part of the code, make sure it's initialized
      const holder = stages; // This ensures you're working with the correct value
    }

    // 클리어참(ProtectStatModifier)이 적용된 경우 능력치 감소 차단
    if (hasClearAmulet && stages.value < 0) {
      statProtected = true;
    }

    let simulate = false;
    const filteredStats: BattleStat[] = []; // 필터링된 결과를 담을 배열

    const duskBeadMods = pokemon
      .getHeldItems()
      .filter(i => i instanceof DuskManeBeadModifier) as DuskManeBeadModifier[];

    // stats 배열을 순회하면서 필터링
    for (let i = 0; i < this.stats.length; i++) {
      const stat = this.stats[i];
      const cancelled = new BooleanHolder(false);

      // ✅ 황혼비드: 능력치 감소 가드 (감소 + 상대효과일 때만)
      if (!this.selfTarget && stages.value < 0 && duskBeadMods.length > 0) {
        const cur = pokemon.getStatStage(stat);
        const desiredStage = Math.max(cur + stages.value, -6);

        let finalStage = desiredStage;
        for (const m of duskBeadMods) {
          finalStage = m.applyStatChange(pokemon, stat, finalStage, opponentPokemon);
        }

        if (finalStage === cur) {
          cancelled.value = true;
          protectedStats.push(stat);
        }
      }

      // MistTag가 있을 때 능력치 보호
      if (!this.selfTarget && stages.value < 0 && pokemon.findTag(tag => tag instanceof MistTag)) {
        cancelled.value = true; // MistTag가 있을 때 능력치 감소 차단
        protectedStats.push(stat); // 보호된 능력치 저장
      }

      // 상대 효과인 경우에만 ProtectStatModifier가 발동하도록 수정
      if (hasClearAmulet && stages.value < 0 && !this.selfTarget) {
        cancelled.value = true;
        protectedStats.push(stat);
      }
      if (!cancelled.value && !this.selfTarget && stages.value < 0) {
        const abAttrParams: PreStatStageChangeAbAttrParams & ConditionalUserFieldProtectStatAbAttrParams = {
          pokemon,
          stat,
          cancelled,
          simulated: simulate,
          target: pokemon,
          stages: this.stages,
        };
        // 능력치 변화가 있는 경우만 적용 (단, 상승하는 경우는 제외)
        applyAbAttrs("ProtectStatAbAttr", abAttrParams);
        applyAbAttrs("ConditionalUserFieldProtectStatAbAttr", abAttrParams);
        // TODO: Consider skipping this call if `cancelled` is false.
        const ally = pokemon.getAlly();
        if (ally != null) {
          applyAbAttrs("ConditionalUserFieldProtectStatAbAttr", { ...abAttrParams, pokemon: ally });
        }

        // Mirror Armor와 반사 능력치 변경 (Octolock에 의한 변화 제외)
        if (
          opponentPokemon !== undefined // TODO: investigate whether this is stoping mirror armor from applying to non-octolock
          // reasons for stat drops if the user has the Octolock tag
          && !pokemon.findTag(t => t instanceof OctolockTag)
          && !this.comingFromMirrorArmorUser
        ) {
          applyAbAttrs("ReflectStatStageChangeAbAttr", {
            pokemon,
            stat,
            cancelled,
            simulated: simulate,
            source: opponentPokemon,
            stages: this.stages,
          });
        }
      }
      // 능력치 감소가 취소되었을 때 나머지 효과 시뮬레이션
      if (cancelled.value) {
        simulate = true;
      }

      // 필터링된 결과 배열에 추가
      if (!cancelled.value) {
        filteredStats.push(stat);
      }
    }

    // 보호된 능력치 메시지 출력
    if (protectedStats.length > 0) {
      globalScene.phaseManager.queueMessage(
        i18next.t("modifier:protectStatStageBlocked", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          statName: protectedStats.join(", "),
        }),
      );
    }

    const relLevels = filteredStats.map(
      s =>
        (stages.value >= 1
          ? Math.min(pokemon.getStatStage(s) + stages.value, 6)
          : Math.max(pokemon.getStatStage(s) + stages.value, -6)) - pokemon.getStatStage(s),
    );

    // 🔽 여기에 추가
    this.statList = filteredStats;
    this.stage = stages.value;

    // Callbacks observe the changes; they must not mutate the arrays used by this phase.
    this.onChange && this.onChange(this.getPokemon(), [...filteredStats], [...relLevels]);

    let applied = false;
    const end = () => {
      if (applied) {
        return;
      }
      applied = true;
      const entries = filteredStats.map((stat, index) => ({
        stat,
        delta: relLevels[index],
        attempted: stages.value,
      }));
      if (this.messageBatchSlot) {
        this.finishStatMessageBatch(this.showMessage ? entries : []);
      } else if (this.showMessage) {
        const message = this.getCombinedStatMessage(pokemon, entries);
        if (message) {
          globalScene.phaseManager.queueMessage(message);
        }
      }

      for (const s of filteredStats) {
        if (stages.value > 0 && pokemon.getStatStage(s) < 6) {
          if (!pokemon.turnData) {
            // Temporary fix for missing turn data struct on turn 1
            pokemon.resetTurnData();
          }
          pokemon.turnData.statStagesIncreased = true;
        } else if (stages.value < 0 && pokemon.getStatStage(s) > -6) {
          if (!pokemon.turnData) {
            // Temporary fix for missing turn data struct on turn 1
            pokemon.resetTurnData();
          }
          pokemon.turnData.statStagesDecreased = true;
        }

        pokemon.setStatStage(s, pokemon.getStatStage(s) + stages.value);
      }

      const copiedSet = new Set<number>(); // 중복 방지용

      const copyStats = this.statList;
      const copyStage = this.stage;
      if (copyStats && copyStats.length > 0 && copyStage != null && copyStage > 0 && this.canBeCopied) {
        for (const opponent of pokemon.getOpponents()) {
          if (copiedSet.has(opponent.id)) {
            continue;
          }

          // ✅ 이미 같은 battlerIndex 대상으로 복사 큐에 있으면 생략
          const existingPhase = globalScene.phaseManager.hasPhaseOfType(
            "StatStageChangePhase",
            p => p.battlerIndex === this.battlerIndex,
          );
          if (existingPhase) {
            continue;
          }

          // ✅ opponent에게 실제 적용된 흉내허브 modifier만 필터링
          // ✅ opponent에게 실제 적용된 흉내허브 modifier만 필터링
          const mirrorHerb = opponent.getHeldItems?.().find(item => item instanceof StatStageChangeCopyModifier) as
            | StatStageChangeCopyModifier
            | undefined;

          if (!mirrorHerb) {
            continue;
          }

          const copied = mirrorHerb.apply(opponent, copyStats, copyStage);

          if (copied) {
            copiedSet.add(opponent.id);

            const preserve = new BooleanHolder(false);

            globalScene.applyModifiers(PreserveItemModifier, opponent.isPlayer(), opponent, preserve, "item");

            if (!preserve.value) {
              recordRecycleSnapshot(opponent, mirrorHerb, { args: [] });

              if (mirrorHerb.stackCount > 1) {
                mirrorHerb.stackCount--;
              } else {
                opponent.loseHeldItem(mirrorHerb);
              }
            }

            globalScene.updateModifiers(opponent.isPlayer());
            opponent.updateInfo();

            applyAbAttrs("StatStageChangeCopyAbAttr", {
              pokemon: opponent,
              stats: this.stats,
              numStages: stages.value,
            });
          }
        }
      }

      applyAbAttrs("PostStatStageChangeAbAttr", {
        pokemon,
        stats: filteredStats,
        stages: this.stages,
        selfTarget: this.selfTarget,
      });

      // Look for any other stat change phases; if this is the last one, do White Herb check
      if (!globalScene.phaseManager.hasPhaseOfType("StatStageChangePhase", p => p.battlerIndex === this.battlerIndex)) {
        // Apply White Herb if needed
        const whiteHerb = globalScene.applyModifier(
          ResetNegativeStatStageModifier,
          this.player,
          pokemon,
        ) as ResetNegativeStatStageModifier;
        // If the White Herb was applied, consume it
        if (whiteHerb) {
          pokemon.loseHeldItem(whiteHerb);
          globalScene.updateModifiers(this.player);
        }
      }

      pokemon.updateInfo();

      if ((pokemon as any).isPracticeDummy) {
        (pokemon as any).keepDummySpriteVisible?.();
      }

      handleTutorial(Tutorial.Stat_Change).then(() => super.end());
    };

    if (relLevels.filter(l => l).length > 0 && globalScene.moveAnimations && !(pokemon as any).isPracticeDummy) {
      pokemon.enableMask();
      const pokemonMaskSprite = pokemon.maskSprite;

      const tileX = (this.player ? 106 : 236) * pokemon.getSpriteScale() * globalScene.field.scale;
      const tileY =
        ((this.player ? 148 : 84) + (stages.value >= 1 ? 160 : 0)) * pokemon.getSpriteScale() * globalScene.field.scale;
      const tileWidth = 156 * globalScene.field.scale * pokemon.getSpriteScale();
      const tileHeight = 316 * globalScene.field.scale * pokemon.getSpriteScale();

      // On increase, show the red sprite located at ATK
      // On decrease, show the blue sprite located at SPD
      const spriteColor = stages.value >= 1 ? Stat[Stat.ATK].toLowerCase() : Stat[Stat.SPD].toLowerCase();
      const statSprite = globalScene.add.tileSprite(tileX, tileY, tileWidth, tileHeight, "battle_stats", spriteColor);
      statSprite.setPipeline(globalScene.fieldSpritePipeline);
      statSprite.setAlpha(0);
      statSprite.setScale(6);
      statSprite.setOrigin(0.5, 1);

      globalScene.playSound(`se/stat_${stages.value >= 1 ? "up" : "down"}`);

      statSprite.setMask(new Phaser.Display.Masks.BitmapMask(globalScene, pokemonMaskSprite ?? undefined));

      globalScene.tweens.add({
        targets: statSprite,
        duration: 250,
        alpha: 0.8375,
        onComplete: () => {
          globalScene.tweens.add({
            targets: statSprite,
            delay: 1000,
            duration: 250,
            alpha: 0,
          });
        },
      });

      globalScene.tweens.add({
        targets: statSprite,
        duration: 1500,
        y: `${stages.value >= 1 ? "-" : "+"}=${160 * 6}`,
      });

      globalScene.time.delayedCall(1750, () => {
        pokemon.disableMask();
        end();
      });
    } else {
      end();
    }
  }

  private finishStatMessageBatch(entries: StatMessageEntry[]): void {
    const slot = this.messageBatchSlot;
    if (!slot) {
      return;
    }
    this.messageBatchSlot = undefined;
    const { batch, index } = slot;
    batch.entries[index] = entries;
    if (--batch.remaining === 0) {
      const message = this.getCombinedStatMessage(batch.pokemon, batch.entries.flat());
      if (message) {
        globalScene.phaseManager.queueMessage(message);
      }
    }
  }

  /** Compose one message using actual, capped rank changes. */
  private getCombinedStatMessage(pokemon: Pokemon, entries: StatMessageEntry[]): string {
    const groups = new Map<string, StatMessageEntry[]>();
    for (const entry of entries) {
      if (!isBattleStat(entry.stat) || !Number.isFinite(entry.delta) || !Number.isFinite(entry.attempted)) {
        console.warn("[SSCP] Invalid stat message entry ignored", entry);
        continue;
      }
      // At +6/-6, preserve the original "cannot go higher/lower" message.
      if (entry.delta === 0 && entry.attempted === 0) {
        continue;
      }
      const key = entry.delta === 0 ? `0:${Math.sign(entry.attempted)}` : String(entry.delta);
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
    const grouped = [...groups.values()];
    const localized = (group: StatMessageEntry[]): string => {
      const first = group[0];
      const direction = (first.delta || first.attempted) > 0;
      return i18next.t(getStatStageChangeDescriptionKey(Math.abs(first.delta), direction), {
        pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
        stats: this.formatStatNames(group.map(entry => entry.stat)),
        count: group.length,
      });
    };
    if (grouped.length <= 1) {
      return grouped.length > 0 ? localized(grouped[0]) : "";
    }

    // The existing localization keys describe a single magnitude/direction.
    // Korean mixed changes use one connected sentence; other languages reuse their translations.
    if (!(i18next.resolvedLanguage ?? i18next.language ?? "").toLowerCase().startsWith("ko")) {
      return grouped.map(localized).join(" ");
    }
    const actual = grouped.filter(group => group[0].delta !== 0);
    const blocked = grouped.filter(group => group[0].delta === 0);
    const clauses = actual.map((group, index) => {
      const delta = group[0].delta;
      const names = group.map(entry => i18next.t(getStatKey(entry.stat))).join("·");
      const lastCode = names.charCodeAt(names.length - 1);
      const particle = lastCode >= 0xac00 && lastCode <= 0xd7a3 && (lastCode - 0xac00) % 28 !== 0 ? "이" : "가";
      const degree = Math.abs(delta) >= 3 ? " 매우 크게" : Math.abs(delta) === 2 ? " 크게" : "";
      const last = index === actual.length - 1;
      const verb = delta > 0 ? (last ? "올라갔다!" : "올라가고") : last ? "떨어졌다!" : "떨어지고";
      return `${names}${particle}${degree} ${verb}`;
    });
    const changed = clauses.length > 0 ? `${getPokemonNameWithAffix(pokemon)}의 ${clauses.join(", ")}` : "";
    return [changed, ...blocked.map(localized)].filter(Boolean).join(" ");
  }

  private formatStatNames(stats: BattleStat[]): string {
    const names = stats.map(stat => i18next.t(getStatKey(stat)));
    if (names.length === 1) {
      return names[0];
    }
    if (
      names.length === 5
      && [Stat.ATK, Stat.DEF, Stat.SPATK, Stat.SPDEF, Stat.SPD].every(stat => stats.includes(stat))
    ) {
      return i18next.t("battle:stats");
    }
    return `${names.slice(0, -1).join(", ")}${names.length > 2 ? "," : ""} ${i18next.t("battle:statsAnd")} ${names[names.length - 1]}`;
  }

  aggregateStatStageChanges(): void {
    // Do not merge these child phases into unrelated effects or lose mixed amounts.
    if (this.messageBatchSlot || this.individualStages) {
      return;
    }
    // The project runtime supports predicate searches/removals. Its public TS signatures
    // currently expose a narrower overload, so keep this local compatibility adapter.
    const phaseQueue = globalScene.phaseManager as unknown as {
      hasPhaseOfType: (predicate: (phase: StatStageChangePhase) => boolean) => StatStageChangePhase | false;
      tryRemovePhase: (predicate: (phase: StatStageChangePhase) => boolean) => boolean;
    };
    const accEva: BattleStat[] = [Stat.ACC, Stat.EVA];
    const isAccEva = accEva.some(s => this.stats.includes(s));
    let existingPhase: StatStageChangePhase;
    if (this.stats.length === 1) {
      while (
        (existingPhase = phaseQueue.hasPhaseOfType(
          p =>
            p.is("StatStageChangePhase")
            && !p.messageBatchSlot
            && !p.individualStages
            && p.battlerIndex === this.battlerIndex
            && p.stats.length === 1
            && p.stats[0] === this.stats[0]
            && p.selfTarget === this.selfTarget
            && p.showMessage === this.showMessage
            && p.ignoreAbilities === this.ignoreAbilities,
        ) as StatStageChangePhase)
      ) {
        this.stages += existingPhase.stages;

        if (!phaseQueue.tryRemovePhase(p => p === existingPhase)) {
          break;
        }
      }
    }
    while (
      (existingPhase = phaseQueue.hasPhaseOfType(
        p =>
          p.is("StatStageChangePhase")
          && !p.messageBatchSlot
          && !p.individualStages
          && p.battlerIndex === this.battlerIndex
          && p.selfTarget === this.selfTarget
          && accEva.some(s => p.stats.includes(s)) === isAccEva
          && p.stages === this.stages
          && p.showMessage === this.showMessage
          && p.ignoreAbilities === this.ignoreAbilities,
      ) as StatStageChangePhase)
    ) {
      this.stats.push(...existingPhase.stats);
      if (!phaseQueue.tryRemovePhase(p => p === existingPhase)) {
        break;
      }
    }
  }

  getStatStageChangeMessages(stats: BattleStat[], stages: number, relStages: number[]): string[] {
    const messages: string[] = [];

    const relStageStatIndexes = {};
    for (let rl = 0; rl < relStages.length; rl++) {
      const relStage = relStages[rl];
      if (!relStageStatIndexes[relStage]) {
        relStageStatIndexes[relStage] = [];
      }
      relStageStatIndexes[relStage].push(rl);
    }

    Object.keys(relStageStatIndexes).forEach(rl => {
      const relStageStats = stats.filter((stat, i) => isBattleStat(stat) && relStageStatIndexes[rl].includes(i));
      if (relStageStats.length === 0) {
        return;
      }
      let statsFragment = "";

      if (relStageStats.length > 1) {
        statsFragment =
          relStageStats.length >= 5
            ? i18next.t("battle:stats")
            : `${relStageStats
                .slice(0, -1)
                .map(s => i18next.t(getStatKey(s)))
                .join(
                  ", ",
                )}${relStageStats.length > 2 ? "," : ""} ${i18next.t("battle:statsAnd")} ${i18next.t(getStatKey(relStageStats[relStageStats.length - 1]))}`;
        messages.push(
          i18next.t(getStatStageChangeDescriptionKey(Math.abs(Number.parseInt(rl)), stages >= 1), {
            pokemonNameWithAffix: getPokemonNameWithAffix(this.getPokemon()),
            stats: statsFragment,
            count: relStageStats.length,
          }),
        );
      } else {
        statsFragment = i18next.t(getStatKey(relStageStats[0]));
        messages.push(
          i18next.t(getStatStageChangeDescriptionKey(Math.abs(Number.parseInt(rl)), stages >= 1), {
            pokemonNameWithAffix: getPokemonNameWithAffix(this.getPokemon()),
            stats: statsFragment,
            count: relStageStats.length,
          }),
        );
      }
    });

    return messages;
  }
}
