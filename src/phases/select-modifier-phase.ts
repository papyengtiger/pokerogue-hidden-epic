import { globalScene } from "#app/global-scene";
import Overrides from "#app/overrides";
import { ChangeAbilityPhase } from "#app/phases/change-ability-phase";
import { RegisterAbilityPhase, RegisterAbilityType } from "#app/phases/register-ability-phase";
import {
  EXTREME_DEBUFF_INFO,
  getAvailableExtremeCards,
  getExtremeCardFactor,
  isExtremeCardWave,
} from "#data/extreme/extreme-debuffs";
import { Gender } from "#data/gender";
import { isTrapShopBanned } from "#data/trap/trap-seal-state";
import type { BerryType } from "#enums/berry-type";
import { ModifierPoolType } from "#enums/modifier-pool-type";
import { ModifierTier } from "#enums/modifier-tier";
import { MoveId } from "#enums/move-id";
import { UiMode } from "#enums/ui-mode";
import type { Modifier } from "#modifiers/modifier";
import {
  BaseStatModifier,
  ChangeAbilityModifier,
  ExtraModifierModifier,
  LockModifierTiersModifier,
  HealShopCostModifier,
  PokemonHeldItemModifier,
  PersistentModifier,
  RegisterAbilityModifier,
  TempExtraModifierModifier,
} from "#modifiers/modifier";
import type { CustomModifierSettings, ModifierType, ModifierTypeOption } from "#modifiers/modifier-type";
import {
  BerryModifierType,
  AddPokeballModifierType,
  AddVoucherModifierType,
  AllPokemonLevelIncrementModifierType,
  PokemonAllMovePpRestoreModifierType,
  PokemonHpRestoreModifierType,
  PokemonReviveModifierType,
  PokemonStatusHealModifierType,
  ChangeAbilityModifierType,
  FusePokemonModifierType,
  FreshStartMochiModifierType,
  getModifierTypeById,
  getPlayerModifierTypeOptions,
  getPlayerShopModifierTypeOptionsForWave,
  PokemonHeldItemModifierType,
  PokemonModifierType,
  PokemonMoveModifierType,
  PokemonPpRestoreModifierType,
  PokemonPpUpModifierType,
  RememberMoveModifierType,
  regenerateModifierPoolThresholds,
  TmModifierType,
  TrModifierType,
  ZExclusiveCrystalMoveModifierType,
  ZGenericCrystalMoveModifierType,
} from "#modifiers/modifier-type";
import { BattlePhase } from "#phases/battle-phase";
import { getAutoRerollSettings } from "#system/endless-auto-play";
import { questManager } from "#system/quest-manager";
import { trainerCardManager } from "#system/trainer-card-manager";
import type { ModifierSelectUiHandler } from "#ui/modifier-select-ui-handler";
import { SHOP_OPTIONS_ROW_LIMIT } from "#ui/modifier-select-ui-handler";
import { PartyOption, PartyUiHandler, PartyUiMode } from "#ui/party-ui-handler";
import { NumberHolder } from "#utils/common";
import i18next from "i18next";

export type ModifierSelectCallback = (rowCursor: number, cursor: number) => boolean;

type RewardClaim = { readonly option: ModifierTypeOption };

/** A one-use EV reset/candy reward must never be exported to the warehouse. */
function isFreshStartMochi(type: ModifierType): boolean {
  return type instanceof FreshStartMochiModifierType || type.id === "FRESH_START_MOCHI";
}


export class SelectModifierPhase extends BattlePhase {
  public readonly phaseName = "SelectModifierPhase";
  private rerollCount: number;
  private modifierTiers?: ModifierTier[];
  private customModifierSettings?: CustomModifierSettings;
  private isCopy: boolean;

  private typeOptions: ModifierTypeOption[];

  // A reroll or a shop-induced phase copy must not mint another reward allowance.
  private rewardBudget?: { initial: number; remaining: number };
  private started = false;
  private rewardGrantInProgress = false;
  private pendingRewardClaim?: RewardClaim;
  private readonly autoTriedRewards = new Set<ModifierTypeOption>();

  private get remainingRewardChoices(): number {
    return this.rewardBudget?.remaining ?? 0;
  }

  private get initialRewardChoices(): number {
    return this.rewardBudget?.initial ?? 0;
  }

  private beginRewardClaim(option: ModifierTypeOption): RewardClaim | undefined {
    if (
      this.rewardGrantInProgress || this.rewardCompleted || this.rewardEnding
      || this.rerollInProgress || this.skipQuestionPending || !this.isCurrentRewardPhase()
      || this.remainingRewardChoices <= 0 || !this.typeOptions.includes(option)
    ) {
      return undefined;
    }
    if (this.rewardBudget && trainerCardManager.getExtraItemRewardChoices() === 0) {
      const alreadyClaimed = this.initialRewardChoices - this.remainingRewardChoices;
      this.rewardBudget.initial = Math.min(this.initialRewardChoices, 1);
      this.rewardBudget.remaining = Math.max(0, this.initialRewardChoices - alreadyClaimed);
      if (this.remainingRewardChoices <= 0) {
        this.finishRewardSelection();
        return undefined;
      }
    }
    this.rewardGrantInProgress = true;
    return (this.pendingRewardClaim = { option });
  }

  private isPendingRewardClaim(claim: RewardClaim | undefined): claim is RewardClaim {
    return !!claim && this.rewardGrantInProgress && this.pendingRewardClaim === claim
      && !this.rewardCompleted && !this.rewardEnding && this.remainingRewardChoices > 0
      && this.isCurrentRewardPhase() && this.typeOptions.includes(claim.option);
  }
  private rewardSelectCallback?: ModifierSelectCallback;
  private rewardCompleted = false;
  private rerollInProgress = false;
  private rewardEnding = false;
  private skipQuestionPending = false;

  private isCurrentRewardPhase(): boolean {
    return globalScene.phaseManager.getCurrentPhase() === this;
  }

  constructor(
    rerollCount = 0,
    modifierTiers?: ModifierTier[],
    customModifierSettings?: CustomModifierSettings,
    isCopy = false,
  ) {
    super();

    this.rerollCount = rerollCount;
    this.modifierTiers = modifierTiers;
    this.customModifierSettings = customModifierSettings;
    this.isCopy = isCopy;
  }

  start() {
    // Returning to this same phase must preserve its choices and budget.
    if (this.started) {
      if (this.rewardSelectCallback) {
        this.resetModifierSelect(this.rewardSelectCallback);
      }
      return;
    }
    this.started = true;
    super.start();

    if (!this.isPlayer()) {
      return false;
    }

    if (!this.rerollCount && !this.isCopy) {
      this.updateSeed();
    } else if (this.rerollCount) {
      globalScene.reroll = false;
    }

    const party = globalScene.getPlayerParty();
    if (!this.isCopy) {
      regenerateModifierPoolThresholds(party, this.getPoolType(), this.rerollCount);
    }
    const modifierCount = this.getModifierCount();

    this.typeOptions = this.getModifierTypeOptions(modifierCount);

    // 원모어원은 유효한 슬롯에 장착된 경우에만 보상 획득 횟수 +1.
    // 리롤/복사된 보상 단계는 원래 보상의 획득 횟수를 공유한다.
    const extraChoices = trainerCardManager.getExtraItemRewardChoices();
    if (!this.rewardBudget) {
      const initial = 1 + (this.isCopy ? 0 : extraChoices);
      this.rewardBudget = { initial, remaining: initial };
    } else {
      // If the card was removed, do not retain an unspent extra claim.
      const alreadyClaimed = this.initialRewardChoices - this.remainingRewardChoices;
      this.rewardBudget.initial = Math.min(this.initialRewardChoices, 1 + extraChoices);
      this.rewardBudget.remaining = Math.max(0, this.initialRewardChoices - alreadyClaimed);
    }
    console.log("[TRAINER_CARD_ONE_MORE_ONE_INIT]", {
      equipped: extraChoices === 1,
      initialChoices: this.initialRewardChoices,
      remainingChoices: this.remainingRewardChoices,
    });
    if (this.remainingRewardChoices <= 0) {
      this.finishRewardSelection();
      return;
    }

    // ★ REWARD 방식 물건 찾기 의뢰
    const rewardItemQuest = questManager.getActiveRewardItemFindQuest(globalScene.currentBattle.waveIndex);

    if (rewardItemQuest && rewardItemQuest.targetItemId) {
      const questModifierType = getModifierTypeById(rewardItemQuest.targetItemId);

      if (questModifierType) {
        this.typeOptions = [
          {
            type: questModifierType,
            upgradeCount: 0,
            cost: 0,
          } as ModifierTypeOption,
        ];

        console.log("[QUEST_REWARD_ITEM_FORCED]", {
          questId: rewardItemQuest.id,
          wave: globalScene.currentBattle.waveIndex,
          itemId: rewardItemQuest.targetItemId,
          itemName: rewardItemQuest.targetItemName,
        });
      } else {
        console.warn("[QUEST_REWARD_ITEM_TYPE_NOT_FOUND]", {
          questId: rewardItemQuest.id,
          itemId: rewardItemQuest.targetItemId,
        });
      }
    }

    const modifierSelectCallback = (rowCursor: number, cursor: number) => {
      if (this.rewardGrantInProgress || this.rerollInProgress || this.rewardCompleted || this.rewardEnding
        || this.skipQuestionPending || !this.isCurrentRewardPhase()) {
        return false;
      }
      if (rowCursor < 0 || cursor < 0) {
        this.skipQuestionPending = true;
        let handled = false;
        const finishSkip = (skip: boolean): void => {
          if (handled || !this.isCurrentRewardPhase()) {
            return;
          }
          handled = true;
          // The previous input handler must finish before the retained reward
          // screen is restored or the phase is ended. Revert the overlay once.
          void Promise.resolve().then(async () => {
            if (!this.isCurrentRewardPhase()) {
              return;
            }
            await globalScene.ui.revertMode();
            if (!this.isCurrentRewardPhase()) {
              return;
            }
            this.skipQuestionPending = false;
            if (skip) {
              this.finishRewardSelection();
            } else {
              this.resetModifierSelect(modifierSelectCallback);
            }
          });
        };
        globalScene.ui.showText(i18next.t("battle:skipItemQuestion"), 0, () => {
          if (!this.isCurrentRewardPhase() || handled) {
            return;
          }
          void globalScene.ui.setOverlayMode(
            UiMode.CONFIRM,
            () => finishSkip(true),
            () => finishSkip(false),
            null,
            null,
            null,
            null,
            false,
            "phaseManaged",
          );
        });
        return false;
      }

      switch (rowCursor) {
        // Execute one of the options from the bottom row
        case 0:
          switch (cursor) {
            case 0:
              return this.rerollModifiers();

            case 1:
              this.openModifierTransferScreen(modifierSelectCallback);
              return true;

            case 2:
              globalScene.ui.setModeWithoutClear(UiMode.ROGUE_SHOP, {
                source: "MENU",
                allowShop: false,
                allowBank: true,
                allowStorage: false,
                initialTab: "BANK",
                onExit: () => {
                  this.resetModifierSelect(modifierSelectCallback);
                },
              });
              return true;

            case 3: {
              const starters = globalScene.getPlayerParty().map(p => ({
                speciesId: p.species.speciesId,
                formIndex: p.formIndex ?? 0,
                shiny: !!p.shiny,
                variant: p.variant ?? 0,
                female: p.getGender() === Gender.FEMALE,
              }));

              console.log("[SELECT_MODIFIER] open storage", {
                starters,
                length: starters.length,
              });

              globalScene.ui.setModeWithoutClear(UiMode.ROGUE_SHOP, {
                source: "MENU",
                starters,
                allowShop: false,
                allowBank: false,
                allowStorage: true,
                initialTab: "STORAGE",
                onExit: () => {
                  this.resetModifierSelect(modifierSelectCallback);
                },
              });
              return true;
            }

            case 4:
              globalScene.ui.setModeWithoutClear(UiMode.PARTY, PartyUiMode.CHECK, -1, () => {
                this.resetModifierSelect(modifierSelectCallback);
              });
              return true;

            case 5:
              return this.toggleRerollLock();

            default:
              return false;
          }

        // Pick a reward, or proceed if the encounter provided no reward choices.
        case 1:
          if (this.remainingRewardChoices <= 0 || this.typeOptions.length === 0) {
            this.finishRewardSelection();
            return true;
          }
          return this.selectRewardModifierOption(cursor, modifierSelectCallback);
        // Pick an option from the shop
        default: {
          return this.selectShopModifierOption(rowCursor, cursor, modifierSelectCallback);
        }
      }
    };

    this.rewardSelectCallback = modifierSelectCallback;
    this.resetModifierSelect(modifierSelectCallback);
  }

  private openRewardActionMenu(typeOption: ModifierTypeOption, modifierSelectCallback: ModifierSelectCallback): boolean {
    const modifierType = typeOption.type;

    if (!modifierType) {
      return false;
    }

    globalScene.ui.setOverlayMode(UiMode.MENU_OPTION_SELECT, {
      options: [
        {
          label: isFreshStartMochi(modifierType) ? "포켓몬에게 사용한다" : "포켓몬에게 지니게 한다",
          handler: () => {
            globalScene.ui.revertMode(); // 오버레이만 먼저 닫기
            return this.applyRewardToPokemon(typeOption, modifierSelectCallback);
          },
          keepOpen: true,
        },
        // Fresh-Start Mochi is immediate-use only. Other existing storage
        // rules, including the Endless held-item restriction, remain intact.
        ...(isFreshStartMochi(modifierType)
          || (modifierType instanceof PokemonHeldItemModifierType && !globalScene.gameData.canStoreRunHeldItems())
          ? []
          : [{
            label: "창고로 보낸다",
            handler: () => {
              globalScene.ui.revertMode(); // 오버레이만 먼저 닫기
              return this.sendRewardToStorage(typeOption, modifierSelectCallback);
            },
            keepOpen: true,
          }]),
        {
          label: "취소",
          handler: () => {
            globalScene.ui.revertMode(); // 오버레이만 닫기
            return true;
          },
          keepOpen: true,
        },
      ],
      xOffset: 0,
      yOffset: 48,
      maxOptions: 3,
    });

    console.log("NEW MENU CODE");
    return false;
  }

  private finishRewardSelection(): void {
    if (this.rewardCompleted || this.rewardEnding || !this.isCurrentRewardPhase()) {
      return;
    }

    this.rewardCompleted = true;
    this.pendingRewardClaim = undefined;
    this.rewardGrantInProgress = false;
    if (this.rewardBudget) {
      this.rewardBudget.remaining = 0;
    }

    // 익스트림 디버프: 보상 처리 후 1회 선택. 같은 웨이브 재진입/리롤 중복 방지.
    const wave = globalScene.currentBattle.waveIndex;
    const state = globalScene.gameMode.extremeRun;
    if (!this.isCopy && isExtremeCardWave(wave) && state && !state.choices[wave]) {
      const pool = getAvailableExtremeCards();
      if (pool.length > 0) {
        const offerings = [...pool];
        // 전투 시드로 최대 세 장. 선택 여부는 세션에 영구 기록됩니다.
        const cards = [] as typeof pool;
        while (cards.length < 3 && offerings.length > 0) {
          cards.push(offerings.splice(globalScene.currentBattle.randSeedInt(offerings.length), 1)[0]);
        }
        void Promise.resolve().then(async () => {
          if (!this.isCurrentRewardPhase()) {
            return;
          }
          await globalScene.ui.setMode(UiMode.MESSAGE);
          if (!this.isCurrentRewardPhase()) {
            return;
          }
          (globalScene.ui.handlers[UiMode.MODIFIER_SELECT] as ModifierSelectUiHandler).closeRetainedPresentation();
          globalScene.ui.clearText();
          globalScene.ui.showText("익스트림 시련: 불리한 카드를 한 장 선택하세요.", 0, () => {
            if (!this.isCurrentRewardPhase()) {
              return;
            }
            void globalScene.ui.setMode(UiMode.OPTION_SELECT, {
              options: cards.map(id => ({
                label: `${EXTREME_DEBUFF_INFO[id].name} — ${EXTREME_DEBUFF_INFO[id].description}`,
                keepOpen: true,
                handler: () => {
                  if (this.rewardEnding || !this.isCurrentRewardPhase()) {
                    return false;
                  }
                  state.choices[wave] = { id };
                  console.log("[EXTREME_DEBUFF_CHOSEN]", { wave, id });
                  this.finishRewardSelectionAfterExtremeCard();
                  return true;
                },
              })),
              maxOptions: cards.length,
              noCancel: true,
            });
          });
        });
        return;
      }
    }
    this.finishRewardSelectionAfterExtremeCard();
  }

  private finishRewardSelectionAfterExtremeCard(): void {
    if (this.rewardEnding || !this.isCurrentRewardPhase()) {
      return;
    }
    this.rewardEnding = true;
    const battle = globalScene.currentBattle;
    // Never let the next encounter start until the reward UI is closed.
    void Promise.resolve().then(async () => {
      if (!this.isCurrentRewardPhase() || globalScene.currentBattle !== battle) {
        return;
      }
      await globalScene.ui.setMode(UiMode.MESSAGE);
      if (!this.isCurrentRewardPhase() || globalScene.currentBattle !== battle) {
        return;
      }
      (globalScene.ui.handlers[UiMode.MODIFIER_SELECT] as ModifierSelectUiHandler).closeRetainedPresentation();
      globalScene.ui.clearText();
      super.end();
    });
  }

  private completeRewardSelection(
    claim: RewardClaim,
    modifierSelectCallback: ModifierSelectCallback,
  ): void {
    // Only a currently reserved, successful claim can spend the budget.
    // Late callbacks from an old screen cannot remove or grant a second item.
    if (!this.rewardBudget || !this.isPendingRewardClaim(claim)) {
      return;
    }
    const selectedOption = claim.option;

    this.typeOptions.splice(this.typeOptions.indexOf(selectedOption), 1);
    this.rewardBudget.remaining = Math.max(0, this.remainingRewardChoices - 1);
    // A removed card cannot be used for the additional claim.
    if (trainerCardManager.getExtraItemRewardChoices() === 0) {
      this.rewardBudget.remaining = 0;
    }
    this.pendingRewardClaim = undefined;

    console.log("[TRAINER_CARD_ONE_MORE_ONE_REWARD]", {
      item: selectedOption.type?.getSafeName(),
      remainingChoices: this.remainingRewardChoices,
      remainingOptions: this.typeOptions.length,
    });

    if (this.remainingRewardChoices > 0 && this.typeOptions.length > 0) {
      // 동일 MODIFIER_SELECT 모드 안에서 setMode를 다시 호출하면
      // 선택 입력 상태가 복구되지 않을 수 있다. 모드를 한 번 전환한다.
      globalScene.ui.clearText();
      globalScene.ui.setMode(UiMode.MESSAGE).then(() => {
        this.rewardGrantInProgress = false;
        if (!this.rewardCompleted) {
          this.resetModifierSelect(modifierSelectCallback);
        }
      });
      return;
    }

    // 두 번째 보상까지 획득하면 정상 종료
    this.finishRewardSelection();
  }

  // Pick a modifier from among the rewards and apply it
  /**
   * Select exactly one existing free reward through the same allowance/claim and
   * application transaction as manual play; never reroll, buy or export an item.
   */
  public tryAutoSelectReward(): boolean {
    if (!globalScene.gameMode.isEndless || !this.isCurrentRewardPhase()
      || this.rewardGrantInProgress || this.rewardCompleted || this.rewardEnding
      || this.rerollInProgress || this.skipQuestionPending || !this.rewardSelectCallback
      || this.remainingRewardChoices <= 0) return false;

    const party = globalScene.getPlayerParty();
    const escapeMoves = new Set([MoveId.ROAR, MoveId.WHIRLWIND, MoveId.DRAGON_TAIL, MoveId.CIRCLE_THROW]);
    const hasEscapeTool = party.some(p => !p.isFainted() && p.getHeldItems().some(item => item.type.id === "SMOKE_BALL"));
    // group: 4 voucher, 2 balls, 1 item someone lacks, 0 everything else.
    const candidates: { option: ModifierTypeOption; modifier: Modifier; group: number; score: number }[] = [];
    const isOwned = (id: string) => !!globalScene.findModifier(m => m.type.id === id);
    for (const option of this.typeOptions) {
      if (this.autoTriedRewards.has(option)) continue;
      const type = option.type;
      if (!type) continue;
      const tier = Number(type.tier ?? 0);
      const base = 10 + tier * 8;
      const name = String(type.name ?? "").replace(/\s/g, "");
      if (type.id === "LAGGING_TAIL" || name.includes("우격다짐밴드") || name.includes("느림보꼬리")) continue;
      // The previous automation stored this item, not used it. Now that it is
      // immediate-use only, never automatically erase the player's trained EVs.
      // The player can still select and use it manually.
      if (isFreshStartMochi(type)) continue;
      try {
        if (type instanceof PokemonModifierType) {
          // An ether has a deterministic, safe target when replenishing a
          // learned escape move. Use the same move-index/filter as the party UI.
          if (type instanceof PokemonPpRestoreModifierType) {
            for (let i = 0; i < party.length; i++) {
              const pokemon = party[i];
              if (pokemon.isFainted() || type.selectFilter?.(pokemon)) continue;
              pokemon.getMoveset().forEach((move,index) => {
                if (!escapeMoves.has(move.moveId) || !move.ppUsed || type.moveSelectFilter?.(move)) return;
                const modifier = type.newModifier(pokemon,index);
                if (modifier) candidates.push({ option, modifier, group: 0, score: base + (1 - move.getPpRatio()) * 100 - i });
              });
            }
            continue;
          }
          // These require a second move/ability/fusion selection instead of a simple target.
          if (type instanceof PokemonMoveModifierType || type instanceof FusePokemonModifierType
            || type instanceof ChangeAbilityModifierType) continue;
          const isRevive = type instanceof PokemonReviveModifierType;
          const isHeal = type instanceof PokemonHpRestoreModifierType;
          const isStatus = type instanceof PokemonStatusHealModifierType;
          const isPp = type instanceof PokemonAllMovePpRestoreModifierType;
          const isHeld = type instanceof PokemonHeldItemModifierType;
          if (!isHeal && !isStatus && !isPp && !isHeld) continue;
          for (let i = 0; i < party.length; i++) {
            const pokemon = party[i];
            if (!isRevive && pokemon.isFainted()) continue;
            if (type.selectFilter?.(pokemon)) continue;
            let score = base - i * 0.5;
            if (isRevive) score += 120;
            else if (isHeal) score += (1 - pokemon.getHpRatio()) * 110;
            else if (isStatus) score += 65;
            else if (isPp) {
              const used = pokemon.getMoveset().reduce((n,m) => n + (1 - m.getPpRatio()), 0);
              score += used * 24;
              score += pokemon.getMoveset().reduce((n,m) => n + (escapeMoves.has(m.moveId) ? 60 * (1 - m.getPpRatio()) : 0), 0);
            }
            if (isHeld && type.id === "SMOKE_BALL" && !hasEscapeTool) score += 200;
            const modifier = type.newModifier(pokemon);
            if (!modifier) continue;
            if (isHeld && !(modifier instanceof PokemonHeldItemModifier)) continue;
            const matching = modifier instanceof PokemonHeldItemModifier
              ? pokemon.getHeldItems().find(m => m.matchType(modifier))
              : undefined;
            if (matching && matching.getStackCount() >= matching.getMaxStackCount()) continue;
            const lacks = modifier instanceof PokemonHeldItemModifier && !matching;
            candidates.push({ option, modifier, group: lacks ? 1 : 0, score });
          }
        } else {
          // MAX_PER_TYPE_POKEBALLS: a full ball slot cannot take more.
          const ballType = type instanceof AddPokeballModifierType ? (type as any).pokeballType as number : undefined;
          const ballCount = ballType === undefined ? 0 : Number((globalScene.pokeballCounts as any)[ballType] ?? 0);
          if (ballCount >= 99) continue;
          const modifier = type.newModifier();
          if (!modifier) continue;
          if (modifier instanceof PersistentModifier) {
            const matching = globalScene.findModifier(m => m.matchType(modifier));
            if (!modifier.getMaxStackCount() || matching && matching.getStackCount() >= modifier.getMaxStackCount()) continue;
          }
          const group = type instanceof AddVoucherModifierType ? 4 : ballType !== undefined ? 2
            : modifier instanceof PersistentModifier && !isOwned(type.id) ? 1 : 0;
          // Among balls, the scarcest slot wins.
          const score = ballType !== undefined ? 100 - ballCount
            : base + (type instanceof AllPokemonLevelIncrementModifierType ? 10 : 0);
          candidates.push({ option, modifier, group, score });
        }
      } catch (e) { console.warn("[ENDLESS_AUTO_REWARD_UNAVAILABLE]", type.id, e); }
    }
    candidates.sort((a,b) => b.group - a.group || b.score - a.score);
    const choice = candidates[0];
    const questReward = !!questManager.getActiveRewardItemFindQuest(globalScene.currentBattle.waveIndex);
    if (!questReward && !choice?.group && this.tryAutoReroll()) return true;
    if (!choice) {
      // Never silently discard a quest item; otherwise pass the unobtainable rewards.
      if (questReward) return false;
      this.finishRewardSelection();
      return true;
    }
    this.autoTriedRewards.add(choice.option);
    const claim = this.beginRewardClaim(choice.option);
    if (!claim) return false;
    this.applyModifier(choice.modifier, -1, true, claim);
    return true;
  }

  /** Reroll with the lock capsule when the shown rarity reaches the chosen tier. */
  private tryAutoReroll(): boolean {
    const { lockTier, rerollMax } = getAutoRerollSettings();
    if (this.rerollCount >= rerollMax || this.remainingRewardChoices < this.initialRewardChoices) return false;
    const affordable = (lock: boolean) => {
      const cost = this.getRerollCost(lock);
      return cost >= 0 && globalScene.money >= cost;
    };
    const highest = Math.max(0, ...this.typeOptions.map(o => Number(o.type?.tier ?? 0)));
    const lock = lockTier >= 0 && highest >= lockTier && affordable(true)
      && !!globalScene.findModifier(m => m instanceof LockModifierTiersModifier);
    if (!affordable(lock)) return false;
    if (!!globalScene.lockModifierTiers !== lock) this.toggleRerollLock();
    return this.rerollModifiers();
  }

  private selectRewardModifierOption(cursor: number, modifierSelectCallback: ModifierSelectCallback): boolean {
    const selectedOption = this.typeOptions[cursor];
    const modifierType = selectedOption?.type;

    if (!modifierType || this.rewardCompleted || this.rewardGrantInProgress || this.remainingRewardChoices <= 0) {
      return false;
    }

    // Merely opening/cancelling the action overlay does not reserve a reward.
    if (modifierType instanceof PokemonModifierType) {
      return this.openRewardActionMenu(selectedOption, modifierSelectCallback);
    }

    if (!this.beginRewardClaim(selectedOption)) {
      return false;
    }
    return this.applyChosenModifier(modifierType, -1, modifierSelectCallback);
  }

  private applyRewardToPokemon(selectedOption: ModifierTypeOption, modifierSelectCallback: ModifierSelectCallback): boolean {
    const modifierType = selectedOption.type;
    if (!modifierType) {
      return false;
    }

    if (!(modifierType instanceof PokemonModifierType)) {
      globalScene.ui.showText("이 아이템은 포켓몬에게 지니게 할 수 없습니다.", 1000, () => {
        this.resetModifierSelect(modifierSelectCallback);
      });
      return true;
    }

    if (!this.beginRewardClaim(selectedOption)) {
      return false;
    }
    return this.applyChosenModifier(modifierType, -1, modifierSelectCallback);
  }

  private sendRewardToStorage(selectedOption: ModifierTypeOption, modifierSelectCallback: ModifierSelectCallback): boolean {
    const modifierType = selectedOption.type;
    if (!modifierType) {
      return false;
    }
    // Check BEFORE reserving a reward: stale UI callbacks must not consume it.
    if (isFreshStartMochi(modifierType)) {
      globalScene.ui.playError();
      this.resetModifierSelect(modifierSelectCallback);
      return false;
    }
    const heldItem = modifierType instanceof PokemonHeldItemModifierType;
    if (heldItem && !globalScene.gameData.canStoreRunHeldItems()) {
      globalScene.ui.playError();
      return false;
    }
    const claim = this.beginRewardClaim(selectedOption);
    if (!claim) {
      return false;
    }

    let itemId = modifierType.id;

    if (modifierType instanceof BerryModifierType) {
      const berryType = (modifierType as any).berryType as BerryType;
      itemId = `BERRY_${berryType}`;
    }

    if (!itemId) {
      globalScene.ui.showText("창고로 보낼 수 없는 아이템입니다.", 1000, () => {
        this.returnToModifierSelect(modifierSelectCallback, claim);
      });
      return true;
    }

    const stored = heldItem
      ? globalScene.gameData.storeRunHeldItem(itemId, 1)
      : globalScene.gameData.addToStorage(itemId, 1);

    if (!stored) {
      globalScene.ui.showText("창고 저장에 실패했습니다.", 1000, () => {
        this.returnToModifierSelect(modifierSelectCallback, claim);
      });
      return true;
    }

    const completedQuests = questManager.onItemObtained(itemId, 1);

    if (completedQuests.length > 0 && questManager.isAcceptedQuestClear()) {
      globalScene.phaseManager.unshiftNew("QuestClearPromptPhase");
    }

    globalScene.gameData.saveSystem();

    globalScene.ui.showText(`${modifierType.name}을(를) 창고로 보냈습니다.`, undefined, () => {
      this.completeRewardSelection(claim, modifierSelectCallback);
    });

    return true;
  }

  // Pick a modifier from the shop and apply it
  private selectShopModifierOption(
    rowCursor: number,
    cursor: number,
    modifierSelectCallback: ModifierSelectCallback,
  ): boolean {
    if (isTrapShopBanned()) {
      globalScene.ui.playError();
      return false;
    }
    const shopOptions = getPlayerShopModifierTypeOptionsForWave(
      globalScene.currentBattle.waveIndex,
      globalScene.getWaveMoneyAmount(1),
    );
    const shopOption =
      shopOptions[
        rowCursor > 2 || shopOptions.length <= SHOP_OPTIONS_ROW_LIMIT ? cursor : cursor + SHOP_OPTIONS_ROW_LIMIT
      ];
    if (!shopOption) {
      globalScene.ui.playError();
      return false;
    }
    const modifierType = shopOption.type;
    // Apply Black Sludge to healing item cost
    const healingItemCost = new NumberHolder(shopOption.cost);
    globalScene.applyModifier(HealShopCostModifier, true, healingItemCost);
    const cost = healingItemCost.value;

    if (globalScene.money < cost && !Overrides.WAIVE_ROLL_FEE_OVERRIDE) {
      globalScene.ui.playError();
      return false;
    }

    return this.applyChosenModifier(modifierType, cost, modifierSelectCallback);
  }

  // Apply a chosen modifier: do an effect or open the party menu
  private applyChosenModifier(
    modifierType: ModifierType,
    cost: number,
    modifierSelectCallback: ModifierSelectCallback,
  ): boolean {
    const rewardClaim = cost === -1 ? this.pendingRewardClaim : undefined;
    if (cost === -1 && (!this.isPendingRewardClaim(rewardClaim) || rewardClaim.option.type !== modifierType)) {
      return false;
    }
    if (modifierType instanceof PokemonModifierType) {
      if (modifierType instanceof FusePokemonModifierType) {
        this.openFusionMenu(modifierType, cost, modifierSelectCallback);
      } else {
        this.openModifierMenu(modifierType, cost, modifierSelectCallback);
      }
    } else {
      const modifier = modifierType.newModifier();
      if (!modifier) {
        this.returnToModifierSelect(modifierSelectCallback, rewardClaim);
        return false;
      }
      this.applyModifier(modifier, cost, false, rewardClaim);
    }
    return cost === -1;
  }

  // Reroll rewards
  private rerollModifiers() {
    if (this.remainingRewardChoices < this.initialRewardChoices) {
      globalScene.ui.playError();
      console.log("[ONE_MORE_ONE_REROLL_BLOCKED]");
      return false;
    }

    const rerollCost = this.getRerollCost(globalScene.lockModifierTiers);
    if (rerollCost < 0 || globalScene.money < rerollCost) {
      globalScene.ui.playError();
      return false;
    }
    if (this.rewardGrantInProgress || this.rerollInProgress || this.rewardCompleted || globalScene.phaseManager.getCurrentPhase() !== this) {
      return false;
    }
    this.rerollInProgress = true;
    const battle = globalScene.currentBattle;
    console.debug("[REROLL_START]", { wave: battle.waveIndex, count: this.rerollCount + 1 });
    globalScene.reroll = true;
    const nextPhase = globalScene.phaseManager.create(
      "SelectModifierPhase",
      this.rerollCount + 1,
      this.typeOptions.map(o => o.type?.tier).filter(t => t !== undefined) as ModifierTier[],
    );
    nextPhase.rewardBudget = this.rewardBudget;
    globalScene.phaseManager.unshiftPhase(nextPhase);
    globalScene.ui.clearText();
    globalScene.ui.setMode(UiMode.MESSAGE).then(() => {
      if (globalScene.currentBattle === battle && globalScene.phaseManager.getCurrentPhase() === this) {
        (globalScene.ui.handlers[UiMode.MODIFIER_SELECT] as ModifierSelectUiHandler).closeRetainedPresentation();
        console.debug("[REROLL_END]", { wave: battle.waveIndex });
        super.end();
      }
    });
    if (!Overrides.WAIVE_ROLL_FEE_OVERRIDE) {
      globalScene.money -= rerollCost;
      globalScene.updateMoneyText();
      globalScene.animateMoneyChanged(false);
    }
    globalScene.playSound("se/buy");
    return true;
  }

  // Transfer modifiers among party pokemon
  private openModifierTransferScreen(modifierSelectCallback: ModifierSelectCallback) {
    const party = globalScene.getPlayerParty();

    globalScene.ui.setModeWithoutClear(
      UiMode.PARTY,
      PartyUiMode.MODIFIER_TRANSFER,
      -1,
      (fromSlotIndex: number, itemIndex: number, itemQuantity: number, toSlotIndex: number) => {
        if (fromSlotIndex < 6 && itemIndex > -1) {
          const itemModifiers = globalScene.findModifiers(
            m => m instanceof PokemonHeldItemModifier && !m.isParasiticEffectCopy
              && m.isTransferable && m.pokemonId === party[fromSlotIndex].id,
          ) as PokemonHeldItemModifier[];

          const itemModifier = itemModifiers[itemIndex];
          if (!itemModifier) {
            this.resetModifierSelect(modifierSelectCallback);
            return;
          }

          // 창고로 보내기
          if (toSlotIndex === -2) {
            if (!globalScene.gameData.canStoreRunHeldItems()) {
              globalScene.ui.playError();
              globalScene.ui.showText("무한모드에서는 지닌 도구를 창고로 보낼 수 없습니다.", 1000);
              this.resetModifierSelect(modifierSelectCallback);
              return;
            }
            let itemId = itemModifier.type?.id;

            if (itemModifier.type instanceof BerryModifierType) {
              const berryType = (itemModifier.type as any).berryType as BerryType;
              itemId = `BERRY_${berryType}`;
            }

            if (!itemId) {
              globalScene.ui.showText("창고로 보낼 수 없는 아이템입니다.", 1000);
              this.resetModifierSelect(modifierSelectCallback);
              return;
            }

            const stored = globalScene.gameData.storeRunHeldItem(itemId, itemQuantity);
            if (!stored) {
              globalScene.ui.showText("창고 저장에 실패했습니다.", 1000);
              this.resetModifierSelect(modifierSelectCallback);
              return;
            }

            if (itemQuantity >= itemModifier.stackCount) {
              globalScene.removeModifier(itemModifier);
            } else {
              itemModifier.stackCount -= itemQuantity;
            }

            globalScene.updateModifiers(true);
            globalScene.gameData.saveSystem();
            globalScene.ui.showText(`${itemModifier.type.name}을(를) 창고로 보냈습니다.`, 1000);
            this.resetModifierSelect(modifierSelectCallback);
            return;
          }

          // 기존 포켓몬끼리 이동
          if (toSlotIndex !== undefined && toSlotIndex < 6 && fromSlotIndex !== toSlotIndex) {
            globalScene.tryTransferHeldItemModifier(
              itemModifier,
              party[toSlotIndex],
              true,
              itemQuantity,
              undefined,
              undefined,
              false,
            );
          } else {
            this.resetModifierSelect(modifierSelectCallback);
          }
        } else {
          this.resetModifierSelect(modifierSelectCallback);
        }
      },
      PartyUiHandler.FilterItemMaxStacks,
    );
  }

  // Toggle reroll lock
  private toggleRerollLock() {
    const rerollCost = this.getRerollCost(globalScene.lockModifierTiers);
    if (rerollCost < 0) {
      // Reroll lock button is also disabled when reroll is disabled
      globalScene.ui.playError();
      return false;
    }
    globalScene.lockModifierTiers = !globalScene.lockModifierTiers;
    const uiHandler = globalScene.ui.getHandler() as ModifierSelectUiHandler;
    uiHandler.setRerollCost(this.getRerollCost(globalScene.lockModifierTiers));
    uiHandler.updateLockRaritiesText();
    uiHandler.updateRerollCostText();
    return false;
  }

  private getModifierTierRoguePoints(tier?: ModifierTier): number {
    switch (tier) {
      case ModifierTier.COMMON:
        return 10;
      case ModifierTier.GREAT:
        return 20;
      case ModifierTier.ULTRA:
        return 40;
      case ModifierTier.ROGUE:
        return 70;
      case ModifierTier.MASTER:
        return 120;
      default:
        return 0;
    }
  }

  /**
   * Apply the effects of the chosen modifier
   * @param modifier - The modifier to apply
   * @param cost - The cost of the modifier if it was purchased, or -1 if selected as the modifier reward
   * @param playSound - Whether the 'obtain modifier' sound should be played when adding the modifier.
   */
  private applyModifier(
    modifier: Modifier, cost = -1, playSound = false, rewardClaim?: RewardClaim,
  ): void {
    if (!this.isCurrentRewardPhase() || (cost === -1 && !this.isPendingRewardClaim(rewardClaim))) {
      return;
    }
    // 캡슐/패치는 선택 확정 후에만 보상/구매를 처리한다.
    // 취소는 기술머신과 같이 기존 보상 목록/상점으로 돌아간다.
    if (modifier instanceof ChangeAbilityModifier || modifier instanceof RegisterAbilityModifier) {
      const callback = this.rewardSelectCallback;
      let settled = false;
      modifier.onSelectionComplete = (confirmed: boolean) => {
        if (settled || !this.isCurrentRewardPhase() || (cost === -1 && !this.isPendingRewardClaim(rewardClaim))) {
          return;
        }
        settled = true;
        if (!confirmed) {
          if (callback) {
            this.returnToModifierSelect(callback, rewardClaim);
          }
          return;
        }
        const itemId = modifier.type?.id;
        if (cost === -1) {
          if (itemId) {
            questManager.onItemObtained(itemId, 1);
          }
          const gainedRp = this.getModifierTierRoguePoints(modifier.type?.tier);
          if (gainedRp > 0) {
            globalScene.gameData.addRoguePoints(gainedRp);
          }
          if (rewardClaim && callback) {
            this.completeRewardSelection(rewardClaim, callback);
          }
        } else {
          if (!Overrides.WAIVE_ROLL_FEE_OVERRIDE) {
            globalScene.money -= cost;
            globalScene.updateMoneyText();
            globalScene.animateMoneyChanged(false);
          }
          globalScene.playSound("se/buy");
          if (callback) {
            this.returnToModifierSelect(callback);
          }
        }
      };
      // 기존 addModifier()는 phaseManager에 예약만 하므로 아이템 메뉴가
      // 활성화된 동안 선택 화면이 열리지 않는다. 직접 UI를 열어 처리한다.
      const partyIndex = globalScene.getPlayerParty().findIndex(p => p.id === modifier.pokemonId);
      if (partyIndex < 0) {
        globalScene.ui.playError();
        if (callback) {
          this.returnToModifierSelect(callback, rewardClaim);
        }
        return;
      }
      if (modifier instanceof ChangeAbilityModifier) {
        new ChangeAbilityPhase(
          partyIndex,
          modifier.changeAbilityType,
          cost,
          modifier.onSelectionComplete,
        ).showSelectionDirect();
      } else {
        new RegisterAbilityPhase(
          partyIndex,
          RegisterAbilityType.ABILITY_PATCH,
          cost,
          modifier.onSelectionComplete,
        ).showSelectionDirect();
      }
      return;
    }
    if (modifier instanceof PokemonHeldItemModifier) {
      const owners = [...globalScene.getPlayerParty(), ...globalScene.getCompanionParty()]
        .filter(pokemon => pokemon.id === modifier.pokemonId);
      // Do not award an item to an ambiguous owner in an already-corrupt save.
      // Assigning a new ID to a loaded Pokemon here would lose existing ownership.
      if (owners.length !== 1 || !globalScene.getPlayerParty().includes(owners[0]) || modifier.isParasiticEffectCopy) {
        console.error("[HELD_ITEM_OWNER_INVALID]", {
          itemId: modifier.type.id,
          pokemonId: modifier.pokemonId,
          owners: owners.map(pokemon => pokemon.name),
          party: globalScene.getPlayerParty().map(pokemon => ({ id: pokemon.id, name: pokemon.name })),
        });
        globalScene.ui.playError();
        const callback = this.rewardSelectCallback;
        if (callback) {
          this.returnToModifierSelect(callback, rewardClaim);
        }
        return;
      }
    }
    const result = globalScene.addModifier(modifier, false, playSound, undefined, undefined, cost);

    if (result && cost === -1) {
      const itemId = modifier.type?.id;
      const amount = (modifier as any).stackCount ?? 1;

      if (itemId) {
        const completedQuests = questManager.onItemObtained(itemId, amount);

        if (completedQuests.length > 0) {
          for (const quest of completedQuests) {
            console.log("[QUEST_ITEM_COMPLETE]", quest.title);
          }

          if (questManager.isAcceptedQuestClear()) {
            console.log("[QUEST_ALL_ACCEPTED_CLEAR]");

            globalScene.phaseManager.unshiftNew("QuestClearPromptPhase");
          }
        }
      }
    }

    const shouldTrackRunItem =
      modifier instanceof PokemonHeldItemModifier
      && !(modifier instanceof BaseStatModifier)
      && !(modifier as any).isPracticeRental;

    if (result && shouldTrackRunItem) {
      const itemId = modifier.type?.id;
      const amount = (modifier as any).stackCount ?? 1;

      if (itemId) {
        globalScene.gameData.addRunStorageItem(itemId, amount);
      }
    }

    if (result) {
      const gainedRp = this.getModifierTierRoguePoints(modifier.type?.tier);

      if (gainedRp > 0) {
        globalScene.gameData.addRoguePoints(gainedRp);
        globalScene.updateroguePointText();
      }
    }

    if (
      cost !== -1
      && (modifier.type instanceof RememberMoveModifierType
        || modifier.type instanceof TmModifierType
        || modifier.type instanceof TrModifierType
        || modifier.type instanceof ZGenericCrystalMoveModifierType
        || modifier.type instanceof ZExclusiveCrystalMoveModifierType)
    ) {
      globalScene.phaseManager.unshiftPhase(this.copy());
    }

    if (cost !== -1 && !(modifier.type instanceof RememberMoveModifierType)) {
      if (result) {
        if (!Overrides.WAIVE_ROLL_FEE_OVERRIDE) {
          globalScene.money -= cost;
          globalScene.updateMoneyText();
          globalScene.animateMoneyChanged(false);
        }
        globalScene.playSound("se/buy");
        (globalScene.ui.getHandler() as ModifierSelectUiHandler).updateCostText();
      } else {
        globalScene.ui.playError();
      }
    } else {
      // 보상 아이템 획득
      if (cost === -1) {
        if (!result) {
          globalScene.ui.playError();

          if (this.rewardSelectCallback) {
            this.returnToModifierSelect(this.rewardSelectCallback, rewardClaim);
          }
          return;
        }

        if (rewardClaim && this.rewardSelectCallback) {
          this.completeRewardSelection(rewardClaim, this.rewardSelectCallback);
        }

        return;
      }

      // 기존 유료 아이템 관련 예외 처리
      this.finishRewardSelectionAfterExtremeCard();
    }
  }

  // Opens the party menu specifically for fusions
  private openFusionMenu(
    modifierType: PokemonModifierType,
    cost: number,
    modifierSelectCallback: ModifierSelectCallback,
  ): void {
    const rewardClaim = cost === -1 ? this.pendingRewardClaim : undefined;
    const party = globalScene.getPlayerParty();
    globalScene.ui.setModeWithoutClear(
      UiMode.PARTY,
      PartyUiMode.SPLICE,
      -1,
      (fromSlotIndex: number, spliceSlotIndex: number) => {
        if (cost === -1 && !this.isPendingRewardClaim(rewardClaim)) {
          return;
        }
        if (
          spliceSlotIndex !== undefined
          && fromSlotIndex < 6
          && spliceSlotIndex < 6
          && fromSlotIndex !== spliceSlotIndex
        ) {
          globalScene.ui.setMode(UiMode.MODIFIER_SELECT, this.isPlayer()).then(() => {
            if (cost === -1 && !this.isPendingRewardClaim(rewardClaim)) {
              return;
            }
            const modifier = modifierType.newModifier(party[fromSlotIndex], party[spliceSlotIndex])!; //TODO: is the bang correct?
            this.applyModifier(modifier, cost, true, rewardClaim);
          });
        } else {
          this.returnToModifierSelect(modifierSelectCallback, rewardClaim);
        }
      },
      modifierType.selectFilter,
    );
  }

  // Opens the party menu to apply one of various modifiers
  private openModifierMenu(
    modifierType: PokemonModifierType,
    cost: number,
    modifierSelectCallback: ModifierSelectCallback,
  ): void {
    const rewardClaim = cost === -1 ? this.pendingRewardClaim : undefined;
    const party = globalScene.getPlayerParty();
    const pokemonModifierType = modifierType as PokemonModifierType;
    const isMoveModifier = modifierType instanceof PokemonMoveModifierType;
    const isTmModifier = modifierType instanceof TmModifierType;
    const isTrModifier = modifierType instanceof TrModifierType;
    const isRememberMoveModifier = modifierType instanceof RememberMoveModifierType;
    const isFusePokemonModifier = modifierType instanceof FusePokemonModifierType;
    const isChangeAbilityModifier = modifierType instanceof ChangeAbilityModifierType;
    const isZGenericCrystalMoveModifier = modifierType instanceof ZGenericCrystalMoveModifierType;
    const isZExclusiveCrystalMoveModifier = modifierType instanceof ZExclusiveCrystalMoveModifierType;
    const isPpRestoreModifier =
      modifierType instanceof PokemonPpRestoreModifierType || modifierType instanceof PokemonPpUpModifierType;
    const partyUiMode = isMoveModifier
      ? PartyUiMode.MOVE_MODIFIER
      : isTmModifier || isTrModifier || isZGenericCrystalMoveModifier || isZExclusiveCrystalMoveModifier
        ? PartyUiMode.TM_MODIFIER
        : isRememberMoveModifier
          ? PartyUiMode.REMEMBER_MOVE_MODIFIER
          : PartyUiMode.MODIFIER;
    // All four move-teaching item families must pass their move ID to PartyUiHandler.
    // Otherwise TR/Z items show the compatibility for MoveId.NONE instead of their own move.
    const isTeachMoveModifier =
      isTmModifier || isTrModifier || isZGenericCrystalMoveModifier || isZExclusiveCrystalMoveModifier;
    const tmMoveId = isTeachMoveModifier
      ? (modifierType as PokemonModifierType & { moveId?: number }).moveId
      : undefined;
    if (isTeachMoveModifier && tmMoveId == null) {
      console.warn("[TEACH_MOVE_MISSING_ID]", { typeId: modifierType.id, typeName: modifierType.constructor.name });
    }
    // 캡슐/패치는 선택을 확정하기 전까지 보상은 유지하지만,
    // 화면 자체는 반드시 닫아야 한다. setModeWithoutClear는 보상 UI를 남긴다.
    const isAbilityItem = modifierType.id === "ABILITY_CAPSULE" || modifierType.id === "ABILITY_PATCH";
    const openParty = isAbilityItem
      ? globalScene.ui.setMode.bind(globalScene.ui)
      : globalScene.ui.setModeWithoutClear.bind(globalScene.ui);
    openParty(
      UiMode.PARTY,
      partyUiMode,
      -1,
      (slotIndex: number, option: PartyOption) => {
        if (cost === -1 && !this.isPendingRewardClaim(rewardClaim)) {
          return;
        }
        // Cancelling a TM/TR or move-selection menu must not consume the item.
        if (slotIndex >= 0 && slotIndex < party.length && option !== PartyOption.CANCEL) {
          // Capture the actual selection before awaiting the UI transition.
          const selectedPokemon = party[slotIndex];
          // 특성캡슐/패치: 아이템 선택창을 다시 켜지 않고 PARTY를 닫은 뒤
          // OPTION_SELECT를 표시한다. MODIFIER_SELECT를 활성화하면 두 화면이 겹친다.
          const abilityItem = modifierType.id === "ABILITY_CAPSULE" || modifierType.id === "ABILITY_PATCH";
          const nextMode = abilityItem ? UiMode.MESSAGE : UiMode.MODIFIER_SELECT;
          // PARTY (교체 확인창 포함) 전환이 완료된 후 옵션 화면 표시
          globalScene.ui.clearText();
          globalScene.ui.setMode(nextMode, ...(abilityItem ? [] : [this.isPlayer()])).then(() => {
            if (cost === -1 && !this.isPendingRewardClaim(rewardClaim)) {
              return;
            }
            if (!globalScene.getPlayerParty().includes(selectedPokemon)) {
              this.returnToModifierSelect(modifierSelectCallback, rewardClaim);
              return;
            }
            const modifier = !isMoveModifier
              ? !isRememberMoveModifier
                ? modifierType.newModifier(selectedPokemon)
                : modifierType.newModifier(selectedPokemon, option as number)
              : modifierType.newModifier(selectedPokemon, option - PartyOption.MOVE_1);
            if (!modifier || (modifier instanceof PokemonHeldItemModifier && modifier.pokemonId !== selectedPokemon.id)) {
              this.returnToModifierSelect(modifierSelectCallback, rewardClaim);
              return;
            }
            this.applyModifier(modifier, cost, true, rewardClaim);
          });
        } else {
          // Leave PARTY first so the modifier selection is shown with a fresh callback.
          this.returnToModifierSelect(modifierSelectCallback, rewardClaim);
        }
      },
      pokemonModifierType.selectFilter,
      modifierType instanceof PokemonMoveModifierType
        ? (modifierType as PokemonMoveModifierType).moveSelectFilter
        : undefined,
      tmMoveId,
      isPpRestoreModifier,
    );
  }

  // Function that determines how many reward slots are available
  private getModifierCount(): number {
    const difficulty = globalScene.gameMode.difficulty;

    const baseModifierCount = difficulty === "EASY" ? 4 : difficulty === "HARD" ? 2 : 3;

    const modifierCountHolder = new NumberHolder(baseModifierCount);
    globalScene.applyModifiers(ExtraModifierModifier, true, modifierCountHolder);
    globalScene.applyModifiers(TempExtraModifierModifier, true, modifierCountHolder);

    // If custom modifiers are specified, overrides default item count
    if (this.customModifierSettings) {
      const newItemCount =
        (this.customModifierSettings.guaranteedModifierTiers?.length ?? 0)
        + (this.customModifierSettings.guaranteedModifierTypeOptions?.length ?? 0)
        + (this.customModifierSettings.guaranteedModifierTypeFuncs?.length ?? 0);
      if (this.customModifierSettings.fillRemaining) {
        const originalCount = modifierCountHolder.value;
        modifierCountHolder.value = originalCount > newItemCount ? originalCount : newItemCount;
      } else {
        modifierCountHolder.value = newItemCount;
      }
    }

    return Math.max(1, Math.floor(modifierCountHolder.value - (getExtremeCardFactor("REWARD_COUNT") < 1 ? 1 : 0)));
  }

  /** Restore the reward screen after cancelling a party or move-item selection. */
  private returnToModifierSelect(modifierSelectCallback: ModifierSelectCallback, rewardClaim?: RewardClaim): void {
    if (this.rewardCompleted || this.rewardEnding || !this.isCurrentRewardPhase()) {
      return;
    }
    if (rewardClaim) {
      if (!this.isPendingRewardClaim(rewardClaim)) {
        return;
      }
      // Failure/cancel releases the reservation without consuming a pick.
      this.pendingRewardClaim = undefined;
    }
    globalScene.ui.clearText();
    globalScene.ui.setMode(UiMode.MESSAGE).then(() => {
      if (rewardClaim) {
        this.rewardGrantInProgress = false;
      }
      if (!this.rewardCompleted) {
        this.resetModifierSelect(modifierSelectCallback);
      }
    });
  }

  // Function that resets the reward selection screen,
  // e.g. after pressing cancel in the party ui or while learning a move
  private resetModifierSelect(modifierSelectCallback: ModifierSelectCallback): void {
    if (this.rewardGrantInProgress || this.rewardCompleted || this.rewardEnding || this.rerollInProgress || !this.isCurrentRewardPhase()) {
      return;
    }
    const ui = globalScene.ui;
    const args = [
      this.isPlayer(),
      this.typeOptions,
      modifierSelectCallback,
      this.getRerollCost(globalScene.lockModifierTiers),
    ];
    if (ui.getMode() === UiMode.MODIFIER_SELECT) {
      // setMode on the same mode is intentionally a no-op in UI. Refresh or
      // resume the actual reward handler with the complete current choices.
      ui.getHandler<ModifierSelectUiHandler>().show(args);
    } else {
      void ui.setMode(UiMode.MODIFIER_SELECT, ...args);
    }
  }

  updateSeed(): void {
    globalScene.resetSeed();
  }

  isPlayer(): boolean {
    return true;
  }

  getRerollCost(lockRarities: boolean): number {
    if (isTrapShopBanned()) {
      return -1;
    }
    let baseValue = 0;
    if (Overrides.WAIVE_ROLL_FEE_OVERRIDE) {
      return baseValue;
    }
    if (lockRarities) {
      const tierValues = [50, 125, 300, 750, 2000];
      for (const opt of this.typeOptions) {
        baseValue += tierValues[opt.type.tier ?? 0];
      }
    } else {
      baseValue = 250;
    }

    let multiplier = 1;
    if (this.customModifierSettings?.rerollMultiplier != null) {
      if (this.customModifierSettings.rerollMultiplier < 0) {
        // Completely overrides reroll cost to -1 and early exits
        return -1;
      }

      // Otherwise, continue with custom multiplier
      multiplier = this.customModifierSettings.rerollMultiplier;
    }

    const baseMultiplier = Math.min(
      Math.ceil(globalScene.currentBattle.waveIndex / 10) * baseValue * 2 ** this.rerollCount * multiplier,
      Number.MAX_SAFE_INTEGER,
    );

    // Apply Black Sludge to reroll cost
    const modifiedRerollCost = new NumberHolder(baseMultiplier);

    globalScene.applyModifier(HealShopCostModifier, true, modifiedRerollCost);

    // 난이도별 리롤 비용 보정
    const difficulty = globalScene.gameMode.difficulty;

    const difficultyMultiplier = globalScene.gameMode.getRerollCostMultiplier();

    const frugalMultiplier = trainerCardManager.getMultiplier("REROLL_PRICE");

    const finalCost = Math.floor(modifiedRerollCost.value * difficultyMultiplier * frugalMultiplier);

    console.log("[TRAINER_CARD_FRUGAL_REROLL]", {
      difficulty,
      frugalMultiplier,
      finalCost,
    });

    console.log("[DIFFICULTY_REROLL_COST]", {
      difficulty,
      beforeCost: modifiedRerollCost.value,
      multiplier: difficultyMultiplier,
      afterCost: finalCost,
    });

    return finalCost;
  }

  getPoolType(): ModifierPoolType {
    return ModifierPoolType.PLAYER;
  }

  getModifierTypeOptions(modifierCount: number): ModifierTypeOption[] {
    return getPlayerModifierTypeOptions(
      modifierCount,
      globalScene.getPlayerParty(),
      globalScene.lockModifierTiers ? this.modifierTiers : undefined,
      this.customModifierSettings,
    );
  }

  copy(): SelectModifierPhase {
    const copy = globalScene.phaseManager.create(
      "SelectModifierPhase",
      this.rerollCount,
      this.modifierTiers,
      {
        guaranteedModifierTypeOptions: this.typeOptions,
        rerollMultiplier: this.customModifierSettings?.rerollMultiplier,
        allowLuckUpgrades: false,
      },
      true,
    );
    copy.rewardBudget = this.rewardBudget;
    return copy;
  }

  addModifier(modifier: Modifier): boolean {
    return globalScene.addModifier(modifier, false, true);
  }
}
