import { pokerogueApi } from "#api/pokerogue-api";
import { clientSessionId, loggedInUser, updateUserInfo } from "#app/account";
import { defaultStarterSpecies, saveKey } from "#app/constants";
import { getGameMode } from "#app/game-mode";
import { globalScene } from "#app/global-scene";
import Overrides from "#app/overrides";
import { Tutorial } from "#app/tutorial";
import { getEggMoveOwner, getEggMovePool, getHatchableEggMoveIndices, getSpeciesEggMoveSlots, unlockEggMoveSlot } from "#balance/egg-moves";
import { pokemonPrevolutions } from "#balance/pokemon-evolutions";
import { speciesStarterCosts } from "#balance/starters";
import { bypassLogin, isApp, isBeta, isDev } from "#constants/app-constants";
import { EntryHazardTag } from "#data/arena-tag";
import { allMoves, allSpecies } from "#data/data-lists";
import type { Egg } from "#data/egg";
import { GENESIS_FINAL_WAVE, getGenesisBattleParty, matchesGenesisSavedParty } from "#data/genesis/genesis-battles";
import { isNewShopOrHouseBlocked } from "#data/side-event-wave-protection";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { getMaxMarkLuck, markData } from "#data/mark";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import { pokemonFormChanges } from "#data/pokemon-forms";
import type { PokemonSpecies } from "#data/pokemon-species";
import { loadPositionalTag } from "#data/positional-tags/load-positional-tag";
import { TerrainType } from "#data/terrain";
import {
  getTrapDexEntries,
  normalizeTrapDex,
  recordTrapDex,
  type TrapDexData,
  type TrapDexEvent,
} from "#data/trap/trap-dex";
import { exportTrapSession, resetTrapRunState, restoreTrapSession } from "#data/trap/trap-session";
import { AbilityAttr } from "#enums/ability-attr";
import { BankCurrencyType } from "#enums/bank-currency-type";
import { BattleType } from "#enums/battle-type";
import { BiomeId } from "#enums/biome-id";
import { ChallengeType } from "#enums/challenge-type";
import { Device } from "#enums/devices";
import { DexAttr } from "#enums/dex-attr";
import { ExchangeCurrencyType } from "#enums/exchange-currency-type";
import { GameDataType } from "#enums/game-data-type";
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { MarkId } from "#enums/mark-id";
import { MarkTier } from "#enums/mark-tier";
import { MoveId } from "#enums/move-id";
import type { MysteryEncounterType } from "#enums/mystery-encounter-type";
import { Nature } from "#enums/nature";
import { Passive as PassiveAttr } from "#enums/passive";
import { PlayerGender } from "#enums/player-gender";
import { PokeballType } from "#enums/pokeball";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesFormKey } from "#enums/species-form-key";
import { SpeciesId } from "#enums/species-id";
import { StatusEffect } from "#enums/status-effect";
import { TrainerVariant } from "#enums/trainer-variant";
import type { TrapType } from "#enums/trap-type";
import { UiMode } from "#enums/ui-mode";
import { Unlockables } from "#enums/unlockables";
import { WeatherType } from "#enums/weather-type";
import { TagAddedEvent, TerrainChangedEvent, WeatherChangedEvent } from "#events/arena";
import type { EnemyPokemon, PlayerPokemon, Pokemon } from "#field/pokemon";
// biome-ignore lint/performance/noNamespaceImport: Something weird is going on here and I don't want to touch it
import * as Modifier from "#modifiers/modifier";
import { ModifierClassMap } from "#modifiers/modifier";
import { buildRogueShopListings } from "#modifiers/rogue-shop-utils";
import { MysteryEncounterSaveData } from "#mystery-encounters/mystery-encounter-save-data";
import type { Variant } from "#sprites/variant";
import { achvs } from "#system/achv";
import { ArenaData, type SerializedArenaData } from "#system/arena-data";
import { ChallengeData } from "#system/challenge-data";
import { companionManager } from "#system/companion-manager";
import { EggData } from "#system/egg-data";
import { type ExchangePreviewResult, getExchangePreviewToRp } from "#system/exchange-utils";
import { GameStats } from "#system/game-stats";
import { ModifierData as PersistentModifierData } from "#system/modifier-data";
import { PokemonData } from "#system/pokemon-data";
import {
  mergeOfficialAccount,
  OFFICIAL_IMPORT_MAX_FILE,
  parseOfficialAccount,
  type OfficialAccount,
} from "#system/official-account-import";
import type { QuestEntry } from "#system/quest-manager";
import { RibbonData } from "#system/ribbons/ribbon-data";
import { resetSettings, SettingKeys, setSetting } from "#system/settings";
import { SettingGamepad, setSettingGamepad, settingGamepadDefaults } from "#system/settings-gamepad";
import type { SettingKeyboard } from "#system/settings-keyboard";
import { setSettingKeyboard } from "#system/settings-keyboard";
import { trainerCardManager } from "#system/trainer-card-manager";
import { TrainerData } from "#system/trainer-data";
import { trainerStrategyManager } from "#system/trainer-strategy-manager";
import {
  applySessionVersionMigration,
  applySettingsVersionMigration,
  applySystemVersionMigration,
} from "#system/version-migration/version-converter";
import { getVoucherTypeFromItemId, VoucherType, vouchers } from "#system/voucher";
import { trainerConfigs } from "#trainers/trainer-config";
import type { DexData, DexEntry } from "#types/dex-data";
import type {
  AchvUnlocks,
  BerryPlanterSlotSaveData,
  DexAttrProps,
  PracticeDummyConfig,
  PracticePresetData,
  ResourceInventoryData,
  RunHistoryData,
  RunItemData,
  SameSpeciesEggPity,
  SeenDialogues,
  SessionSaveData,
  Starter,
  StarterData,
  StoredItemData,
  SystemSaveData,
  TutorialFlags,
  Unlocks,
  VoucherCounts,
  VoucherUnlocks,
} from "#types/save-data";
import { RUN_HISTORY_LIMIT } from "#ui/run-history-ui-handler";
import { applyChallenges } from "#utils/challenge-utils";
import { executeIf, fixedInt, NumberHolder, randInt, randSeedItem } from "#utils/common";
import { decrypt, encrypt } from "#utils/data";
import { getEnumKeys } from "#utils/enums";
import { getPokemonSpecies } from "#utils/pokemon-utils";
import { toCamelCase } from "#utils/strings";
import { AES, enc } from "crypto-js";
import i18next from "i18next";

/** Difficulty is immutable for one run. Accept only the current enum values. */
function isSessionDifficulty(value: unknown): value is GameDifficulty {
  return value === GameDifficulty.EASY || value === GameDifficulty.NORMAL
    || value === GameDifficulty.HARD || value === GameDifficulty.EXTREME;
}

/**
 * The local cache and remote payload are written from the same snapshot.
 * Require the exact checkpoint, not just the seed (seeds and Pokemon IDs can
 * be reused by another run), before repairing a stripped/defaulted difficulty.
 */
function recoverCheckpointDifficulty(
  remote: SessionSaveData,
  local: SessionSaveData,
  rawRemoteDifficulty: unknown,
  rawLocalDifficulty: unknown,
): GameDifficulty | undefined {
  if (!isSessionDifficulty(rawLocalDifficulty)
    || (isSessionDifficulty(rawRemoteDifficulty)
      && (rawRemoteDifficulty !== GameDifficulty.NORMAL || rawLocalDifficulty === GameDifficulty.NORMAL))) {
    return;
  }
  if (typeof remote.seed !== "string" || !remote.seed
    || remote.seed !== local.seed || remote.gameMode !== local.gameMode
    || remote.waveIndex !== local.waveIndex
    || remote.battleType !== local.battleType
    || !Number.isFinite(remote.timestamp) || remote.timestamp <= 0
    || remote.timestamp !== local.timestamp
    || !Array.isArray(remote.party) || !remote.party.length
    || !Array.isArray(local.party) || remote.party.length !== local.party.length
    || !remote.party.every((pokemon, index) => pokemon?.id != null && pokemon.id === local.party[index]?.id)) {
    return;
  }
  return rawLocalDifficulty;
}

function getDataTypeKey(dataType: GameDataType, slotId = 0): string {
  switch (dataType) {
    case GameDataType.SYSTEM:
      return "data";
    case GameDataType.SESSION: {
      let ret = "sessionData";
      if (slotId) {
        ret += slotId;
      }
      return ret;
    }
    case GameDataType.SETTINGS:
      return "settings";
    case GameDataType.TUTORIALS:
      return "tutorials";
    case GameDataType.SEEN_DIALOGUES:
      return "seenDialogues";
    case GameDataType.RUN_HISTORY:
      return "runHistoryData";
  }
}

const systemShortKeys = {
  seenAttr: "$sa",
  caughtAttr: "$ca",
  natureAttr: "$na",
  seenCount: "$s",
  caughtCount: "$c",
  hatchedCount: "$hc",
  ivs: "$i",
  moveset: "$m",
  eggMoves: "$em",
  candyCount: "$x",
  friendship: "$f",
  abilityAttr: "$a",
  passiveAttr: "$pa",
  passiveUnlocks: "$pu",
  passiveIndex: "$pi",
  valueReduction: "$vr",
  classicWinCount: "$wc",
};

export class GameData {
  public trainerId: number;
  public secretId: number;

  public gender: PlayerGender;

  public dexData: DexData;
  public trapDex: TrapDexData = {};
  public recordTrapDexEvent(type: TrapType, variant: number, event: TrapDexEvent): void {
    recordTrapDex(this.trapDex, type, variant, event);
  }
  public getTrapDexEntries() {
    return getTrapDexEntries(this.trapDex);
  }
  private defaultDexData: DexData | null;

  public starterData: StarterData;

  public gameStats: GameStats;
  public runHistory: RunHistoryData;

  public unlocks: Unlocks;

  public achvUnlocks: AchvUnlocks;

  public voucherUnlocks: VoucherUnlocks;
  public voucherCounts: VoucherCounts;
  public clearVoucherRewards: Record<string, number[]>;
  public eggs: Egg[];
  public eggPity: number[];
  public unlockPity: number[];
  public sameSpeciesEggPity: Record<number, SameSpeciesEggPity> = {};
  public roguePoints: number;
  public lastAttendanceDate: string;
  public attendanceCount: number;

  private battleRpRemainder = 0;

  // Serialize system and combined session saves in a single request queue.
  private systemSaveQueue: Promise<boolean> = Promise.resolve(true);
  // A failed account load must never be followed by an implicit overwrite with empty defaults.
  private systemLoadBlocked = false;
  private officialImportCompleted = false;
  private officialImportInProgress = false;
  /** Original server snapshot identity for an explicitly approved one-time legacy recovery. */
  private legacyRecoveryIdentity: { trainerId: number; secretId: number; timestamp: number } | null = null;

  public bankMoney: number;
  public bankRoguePoints: number;
  public achvPointsGranted = false;

  public questList: QuestEntry[];

  public storageItems: StoredItemData[];
  public runStorageItems: RunItemData[];

  public practiceDummyConfig: PracticeDummyConfig;

  public practicePresets: PracticePresetData[];

  public pendingRunItems: string[];
  public lastSelectedStarters: Starter[] = [];

  public pendingPracticePresetStarters: Starter[] = [];

  public usedCoupons: string[];

  public berryPlanterSlots: BerryPlanterSlotSaveData[];
  public resourceInventory: ResourceInventoryData;

  /**
   * @param fromRaw - If true, will skip initialization of fields that are normally randomized on new game start. Used for the admin panel; default `false`
   */
  constructor(fromRaw = false) {
    if (fromRaw) {
      this.trainerId = 0;
      this.secretId = 0;
    } else {
      this.loadSettings();
      this.loadGamepadSettings();
      this.loadMappingConfigs();
      this.trainerId = randInt(65536);
      this.secretId = randInt(65536);
    }
    this.starterData = {};
    this.gameStats = new GameStats();
    this.runHistory = {};

    this.unlocks = {
      [Unlockables.LOG_CENTER]: false,
      [Unlockables.LOG_CENTER_BRIEFING_SEEN]: false,
      [Unlockables.GENESIS_CLEARED]: false,
      [Unlockables.ENDLESS_MODE]: false,
      [Unlockables.MINI_BLACK_HOLE]: false,
      [Unlockables.SPLICED_ENDLESS_MODE]: false,
      [Unlockables.EVIOLITE]: false,

      // 튜토리얼 클리어 후 해금
      [Unlockables.CLASSIC_MODE]: false,
      [Unlockables.ANOTHER_MODE]: false,
      [Unlockables.DAILY_MODE]: false,
      [Unlockables.WEEKLY_MODE]: false,
      [Unlockables.MONTHLY_MODE]: false,
      [Unlockables.ANOTHER_GATE_MODE]: false,
      [Unlockables.GENESIS_MODE]: false,
      [Unlockables.MYSTERY_TIME_RANK_2]: false,
      [Unlockables.MYSTERY_TIME_RANK_3]: false,
    };

    this.achvUnlocks = {};
    this.voucherUnlocks = {};
    this.clearVoucherRewards = {};
    this.voucherCounts = {
      [VoucherType.REGULAR]: 0,
      [VoucherType.PLUS]: 0,
      [VoucherType.PREMIUM]: 0,
      [VoucherType.GOLDEN]: 0,
    };
    this.roguePoints = 0;
    this.lastAttendanceDate = "";
    this.attendanceCount = 0;
    this.bankMoney = 0;
    this.bankRoguePoints = 0;
    this.questList = [];
    this.eggs = [];
    this.eggPity = [0, 0, 0, 0];
    this.unlockPity = [0, 0, 0, 0];
    this.initDexData();
    this.initStarterData();
    this.storageItems = [];
    this.runStorageItems = [];

    this.pendingRunItems = [];

    this.lastSelectedStarters = [];
    this.practicePresets = [];

    this.pendingPracticePresetStarters = [];

    this.usedCoupons = [];

    this.practiceDummyConfig = {
      dummy1: {},
      dummy2: {},
      battleType: "SINGLE",
      rentalModifiers: [],
    };

    this.berryPlanterSlots = [
      { state: "EMPTY", growthStage: 0 },
      { state: "EMPTY", growthStage: 0 },
      { state: "EMPTY", growthStage: 0 },
    ];

    this.resourceInventory = {};
  }

  public addBankMoney(amount: number): boolean {
    if (amount <= 0) {
      return false;
    }

    this.bankMoney = Math.max(0, (this.bankMoney ?? 0) + Math.floor(amount));

    return true;
  }

  public isGenerationDexComplete(generation: number): boolean {
    const generationSpecies = allSpecies.filter(species => {
      const speciesId = species.speciesId;

      switch (generation) {
        case 1:
          return speciesId >= 1 && speciesId <= 151;
        case 2:
          return speciesId >= 152 && speciesId <= 251;
        case 3:
          return speciesId >= 252 && speciesId <= 386;
        case 4:
          return speciesId >= 387 && speciesId <= 493;
        case 5:
          return speciesId >= 494 && speciesId <= 649;
        case 6:
          return speciesId >= 650 && speciesId <= 721;
        case 7:
          return speciesId >= 722 && speciesId <= 809;
        case 8:
          return speciesId >= 810 && speciesId <= 905;
        case 9:
          return speciesId >= 906 && speciesId <= 1025;
        default:
          return false;
      }
    });

    if (generationSpecies.length === 0) {
      return false;
    }

    return generationSpecies.every(species => !!this.dexData[species.speciesId]?.caughtAttr);
  }

  public addResource(resourceId: string, amount: number): boolean {
    if (!resourceId || amount <= 0) {
      return false;
    }

    const qty = Math.floor(amount);

    this.resourceInventory[resourceId] = (this.resourceInventory[resourceId] ?? 0) + qty;

    return true;
  }

  public addRoguePoints(amount: number, source: "GENERAL" | "BATTLE" = "GENERAL"): void {
    const practiceConfig = this.practiceDummyConfig;
    const isPractice = !!(globalScene.currentBattle as any)?.isPracticeBattle;

    // 전투 RP만 카드 보정
    // 연습장은 기존 보상 설정을 유지
    if (source === "BATTLE" && !isPractice && amount > 0) {
      const multiplier = trainerCardManager.getMultiplier("RP_GAIN");

      const total = amount * multiplier + this.battleRpRemainder;

      const before = amount;

      amount = Math.floor(total + 1e-9);
      this.battleRpRemainder = Math.max(0, total - amount);

      console.log("[TRAINER_CARD_SMALL_PROFIT_RP]", {
        before,
        multiplier,
        after: amount,
        remainder: this.battleRpRemainder,
      });
    }

    if (isPractice) {
      const result = (globalScene as any).practiceTurnResult;

      if (result) {
        result.roguePointsGained += amount;
        result.roguePointFactors ??= [];
        result.roguePointFactors.push(`RP +${amount}`);
        console.log("[PRACTICE_RP]", amount);
      }

      if (!practiceConfig?.rewardFlags?.roguePoints) {
        return;
      }
    }

    this.roguePoints = Math.max(0, this.roguePoints + amount);

    globalScene.updateroguePointText?.();
  }

  public spendroguePoints(amount: number): boolean {
    if (this.roguePoints < amount) {
      return false;
    }
    this.roguePoints -= amount;
    return true;
  }

  public getBankBalance(type: BankCurrencyType): number {
    switch (type) {
      case BankCurrencyType.MONEY:
        return this.bankMoney ?? 0;

      case BankCurrencyType.ROGUE_POINTS:
        return this.bankRoguePoints ?? 0;
    }

    return 0;
  }

  public getExchangeCurrencyAmount(type: ExchangeCurrencyType, speciesId?: SpeciesId): number {
    switch (type) {
      case ExchangeCurrencyType.MONEY:
        return Math.max(0, globalScene.money ?? 0);

      case ExchangeCurrencyType.CANDY:
        if (speciesId == null) {
          return 0;
        }
        return this.starterData?.[speciesId]?.candyCount ?? 0;

      case ExchangeCurrencyType.VOUCHER_REGULAR:
        return this.voucherCounts?.[VoucherType.REGULAR] ?? 0;

      case ExchangeCurrencyType.VOUCHER_PLUS:
        return this.voucherCounts?.[VoucherType.PLUS] ?? 0;

      case ExchangeCurrencyType.VOUCHER_PREMIUM:
        return this.voucherCounts?.[VoucherType.PREMIUM] ?? 0;

      case ExchangeCurrencyType.VOUCHER_GOLD:
        return this.voucherCounts?.[VoucherType.GOLDEN] ?? 0;

      default:
        return 0;
    }
  }

  public getTotalStarterCandyCount(): number {
    let total = 0;

    for (const speciesIdStr of Object.keys(this.starterData ?? {})) {
      const speciesId = Number(speciesIdStr) as SpeciesId;
      total += this.starterData[speciesId]?.candyCount ?? 0;
    }

    return total;
  }

  public getExchangeableCandySpecies(minCandy = 10): SpeciesId[] {
    const result: SpeciesId[] = [];

    for (const speciesIdStr of Object.keys(this.starterData ?? {})) {
      const speciesId = Number(speciesIdStr) as SpeciesId;
      const candyCount = this.starterData[speciesId]?.candyCount ?? 0;

      if (candyCount >= minCandy) {
        result.push(speciesId);
      }
    }

    return result;
  }

  private spendExchangeCurrency(type: ExchangeCurrencyType, amount: number, speciesId?: SpeciesId): boolean {
    if (amount <= 0) {
      return false;
    }

    switch (type) {
      case ExchangeCurrencyType.MONEY:
        if ((globalScene.money ?? 0) < amount) {
          return false;
        }
        globalScene.money -= amount;
        globalScene.updateMoneyText();
        return true;

      case ExchangeCurrencyType.CANDY: {
        if (speciesId == null) {
          return false;
        }
        const entry = this.starterData?.[speciesId];
        if (!entry || (entry.candyCount ?? 0) < amount) {
          return false;
        }
        entry.candyCount -= amount;
        return true;
      }

      case ExchangeCurrencyType.VOUCHER_REGULAR:
        if ((this.voucherCounts?.[VoucherType.REGULAR] ?? 0) < amount) {
          return false;
        }
        this.voucherCounts[VoucherType.REGULAR] -= amount;
        return true;

      case ExchangeCurrencyType.VOUCHER_PLUS:
        if ((this.voucherCounts?.[VoucherType.PLUS] ?? 0) < amount) {
          return false;
        }
        this.voucherCounts[VoucherType.PLUS] -= amount;
        return true;

      case ExchangeCurrencyType.VOUCHER_PREMIUM:
        if ((this.voucherCounts?.[VoucherType.PREMIUM] ?? 0) < amount) {
          return false;
        }
        this.voucherCounts[VoucherType.PREMIUM] -= amount;
        return true;

      case ExchangeCurrencyType.VOUCHER_GOLD:
        if ((this.voucherCounts?.[VoucherType.GOLDEN] ?? 0) < amount) {
          return false;
        }
        this.voucherCounts[VoucherType.GOLDEN] -= amount;
        return true;

      default:
        return false;
    }
  }

  public exchangeCurrencyToRoguePoints(
    source: ExchangeCurrencyType,
    amount: number,
    speciesId?: SpeciesId,
  ): ExchangePreviewResult {
    if (amount <= 0) {
      return {
        success: false,
        source,
        requestedAmount: amount,
        consumedAmount: 0,
        remainderAmount: amount,
        gainedRp: 0,
        speciesId,
        reason: "수량은 1 이상이어야 합니다.",
      };
    }

    if (source === ExchangeCurrencyType.CANDY && speciesId == null) {
      return {
        success: false,
        source,
        requestedAmount: amount,
        consumedAmount: 0,
        remainderAmount: amount,
        gainedRp: 0,
        speciesId,
        reason: "포켓몬사탕 환전에는 speciesId가 필요합니다.",
      };
    }

    const ownedAmount = this.getExchangeCurrencyAmount(source, speciesId);

    if (ownedAmount <= 0) {
      return {
        success: false,
        source,
        requestedAmount: amount,
        consumedAmount: 0,
        remainderAmount: amount,
        gainedRp: 0,
        speciesId,
        reason: "보유량이 부족합니다.",
      };
    }

    const actualAmount = Math.min(amount, ownedAmount);
    const preview = getExchangePreviewToRp(source, actualAmount, speciesId);

    if (!preview.success) {
      return preview;
    }

    const spent = this.spendExchangeCurrency(source, preview.consumedAmount, speciesId);

    if (!spent) {
      return {
        success: false,
        source,
        requestedAmount: amount,
        consumedAmount: 0,
        remainderAmount: amount,
        gainedRp: 0,
        speciesId,
        reason: "재화 차감에 실패했습니다.",
      };
    }

    this.addRoguePoints(preview.gainedRp);
    this.saveSystem();

    return preview;
  }

  /** Both Endless variants are isolated while a run is active, not in the title center. */
  public isEndlessRunActive(): boolean {
    return !!globalScene.currentBattle && !!globalScene.gameMode?.isEndless;
  }

  public canDepositBankCurrency(): boolean {
    return !this.isEndlessRunActive();
  }

  public canStoreRunHeldItems(): boolean {
    return !this.isEndlessRunActive();
  }

  /** A held item from an active run must go through this guarded storage path. */
  public storeRunHeldItem(itemId: string, amount: number): boolean {
    if (!this.canStoreRunHeldItems() || !Number.isSafeInteger(amount) || amount <= 0) {
      return false;
    }
    return this.addToStorage(itemId, amount);
  }

  public depositCurrency(type: BankCurrencyType, amount: number): boolean {
    if (!this.canDepositBankCurrency() || amount <= 0) {
      return false;
    }

    const bonus = Math.floor(amount / 100) * 10;
    const total = amount + bonus;

    switch (type) {
      case BankCurrencyType.MONEY:
        if (globalScene.money < amount) {
          return false;
        }

        globalScene.money -= amount;
        this.bankMoney = (this.bankMoney ?? 0) + total;
        globalScene.updateMoneyText();
        return true;

      case BankCurrencyType.ROGUE_POINTS:
        if ((this.roguePoints ?? 0) < amount) {
          return false;
        }

        this.roguePoints -= amount;
        this.bankRoguePoints = (this.bankRoguePoints ?? 0) + total;
        globalScene.updateroguePointText?.();
        return true;
    }

    return false;
  }

  public withdrawCurrency(type: BankCurrencyType, amount: number): boolean {
    if (amount <= 0) {
      return false;
    }

    switch (type) {
      case BankCurrencyType.MONEY:
        if ((this.bankMoney ?? 0) < amount) {
          return false;
        }

        this.bankMoney = (this.bankMoney ?? 0) - amount;
        globalScene.money += amount;
        globalScene.updateMoneyText();
        return true;

      case BankCurrencyType.ROGUE_POINTS:
        if ((this.bankRoguePoints ?? 0) < amount) {
          return false;
        }

        this.bankRoguePoints = (this.bankRoguePoints ?? 0) - amount;
        this.roguePoints += amount;
        globalScene.updateroguePointText?.();
        return true;
    }

    return false;
  }

  public getStorageItems(): StoredItemData[] {
    return [...(this.storageItems ?? [])];
  }

  public getRunStorageItems(): RunItemData[] {
    return [...(this.runStorageItems ?? [])];
  }

  public addToStorage(itemId: string, amount: number): boolean {
    // Fresh-Start Mochi must be used immediately, never stored for later.
    if (!itemId || itemId === "FRESH_START_MOCHI" || amount <= 0) {
      return false;
    }

    const qty = Math.floor(amount);
    const existing = this.storageItems.find(item => item.itemId === itemId);

    if (existing) {
      existing.quantity += qty;
    } else {
      this.storageItems.push({ itemId, quantity: qty });
    }

    return true;
  }

  public removeFromStorage(itemId: string, amount: number): boolean {
    if (!itemId || amount <= 0) {
      return false;
    }

    const qty = Math.floor(amount);
    const existing = this.storageItems.find(item => item.itemId === itemId);

    if (!existing || existing.quantity < qty) {
      return false;
    }

    existing.quantity -= qty;

    if (existing.quantity <= 0) {
      this.storageItems = this.storageItems.filter(item => item.itemId !== itemId);
    }

    return true;
  }

  public addRunStorageItem(itemId: string, amount: number): boolean {
    if (!itemId || amount <= 0) {
      return false;
    }

    const qty = Math.floor(amount);
    const existing = this.runStorageItems.find(item => item.itemId === itemId);

    if (existing) {
      existing.quantity += qty;
    } else {
      this.runStorageItems.push({ itemId, quantity: qty });
    }

    return true;
  }

  public removeRunStorageItem(itemId: string, amount: number): boolean {
    if (!itemId || amount <= 0) {
      return false;
    }

    const qty = Math.floor(amount);
    const existing = this.runStorageItems.find(item => item.itemId === itemId);

    if (!existing || existing.quantity < qty) {
      return false;
    }

    existing.quantity -= qty;

    if (existing.quantity <= 0) {
      this.runStorageItems = this.runStorageItems.filter(item => item.itemId !== itemId);
    }

    return true;
  }

  /** Reserve a trainer item in the system save, without duplicating it in the run-storage ledger.
   *  Once applied, the actual trainer modifier is recovered by the existing clear reward logic.
   */
  public reserveTrainerStorageItems(itemId: string, amount: number): boolean {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !this.removeFromStorage(itemId, amount)) {
      return false;
    }
    this.pendingRunItems ??= [];
    for (let i = 0; i < amount; i++) {
      this.pendingRunItems.push(itemId);
    }
    return true;
  }

  public moveStorageItemToRun(itemId: string, amount: number): boolean {
    if (!this.removeFromStorage(itemId, amount)) {
      return false;
    }

    this.addRunStorageItem(itemId, amount);
    return true;
  }

  public sendRunItemToStorage(itemId: string, amount: number): boolean {
    // The run ledger contains held items without source/owner metadata.
    // Check before removing anything, so a rejected transfer cannot lose items.
    if (!this.canStoreRunHeldItems() || !Number.isSafeInteger(amount) || amount <= 0
      || !this.removeRunStorageItem(itemId, amount)) {
      return false;
    }

    if (!this.storeRunHeldItem(itemId, amount)) {
      this.addRunStorageItem(itemId, amount);
      return false;
    }
    return true;
  }

  public depositRemainingRunItemsToStorage(hardClearBonus = false): void {
    const recoveredKeys = new Set<string>();
    const recoveredItemIds = new Set<string>();
    const canRecoverHeldItems = this.canStoreRunHeldItems();

    // 클리어 보상은 로그센터에서 실제로 판매하는 개별 도구만 보관할 수 있다.
    // BASE_STAT_BOOSTER / FORM_CHANGE_ITEM처럼 생성 인자가 빠진 공용 ID는
    // 개별 품목을 특정할 수 없으므로 절대로 창고에 등록하지 않는다.
    // 판매 목록을 한 번만 생성하여 아래의 모든 이관 경로에 같은 기준을 적용한다.
    const sellableItemIds = new Set<string>();
    const heldItemStorageIds = new Set<string>();
    for (const listing of buildRogueShopListings()) {
      // SELECT_POKEMON is the shop category for persistent held items.
      // Check the ledger's canonical and generated IDs as well as active modifiers.
      if (listing.purchaseMode === "SELECT_POKEMON") {
        if (listing.id) {
          heldItemStorageIds.add(listing.id);
        }
        if (listing.option?.type?.id) {
          heldItemStorageIds.add(listing.option.type.id);
        }
      }
      if (listing.id) {
        sellableItemIds.add(listing.id);
        const ballType = PokeballType[listing.id as keyof typeof PokeballType];
        if (typeof ballType === "number") {
          sellableItemIds.add(`BALL_${ballType}`);
        }
      }
      if (listing.option?.type?.id) {
        sellableItemIds.add(listing.option.type.id);
      }
    }

    const isClearStorageEligible = (itemId: string): boolean => sellableItemIds.has(itemId);

    const depositIfEligible = (itemId: string, quantity: number, source: string): boolean => {
      if (!canRecoverHeldItems && heldItemStorageIds.has(itemId)) {
        return false;
      }
      if (!isClearStorageEligible(itemId)) {
        console.info("[CLEAR_STORAGE_SKIP_NOT_FOR_SALE]", { itemId, quantity, source });
        return false;
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return false;
      }
      return this.addToStorage(itemId, quantity);
    };

    const getRecoverItemId = (modifier: any): string | null => {
      const className = modifier.constructor?.name;
      const typeId = modifier.type?.id;
      const iconImage = modifier.type?.iconImage;
      const localeKey = modifier.type?.localeKey;

      // 경험치부적 계열: EXP_CHARM / SUPER_EXP_CHARM / GOLDEN_EXP_CHARM
      if (className === "ExpBoosterModifier") {
        if (iconImage === "golden_exp_charm" || typeId === "GOLDEN_EXP_CHARM") {
          return "GOLDEN_EXP_CHARM";
        }

        if (iconImage === "super_exp_charm" || typeId === "SUPER_EXP_CHARM") {
          return "SUPER_EXP_CHARM";
        }

        if (iconImage === "exp_charm" || typeId === "EXP_CHARM") {
          return "EXP_CHARM";
        }

        console.log("[EXP_CHARM_UNKNOWN]", {
          className,
          typeId,
          iconImage,
          localeKey,
        });

        return typeId ?? iconImage ?? null;
      }

      // 행복의알 / 황금의알
      if (className === "PokemonExpBoosterModifier") {
        if (iconImage === "golden_egg" || typeId === "GOLDEN_EGG") {
          return "GOLDEN_EGG";
        }

        if (iconImage === "lucky_egg" || typeId === "LUCKY_EGG") {
          return "LUCKY_EGG";
        }

        console.log("[EGG_UNKNOWN]", {
          className,
          typeId,
          iconImage,
          localeKey,
        });

        return typeId ?? iconImage ?? null;
      }

      return typeId ?? null;
    };

    // 남은 몬스터볼류도 창고로 회수
    const pokeballTypes = Object.values(PokeballType).filter(
      (value): value is PokeballType => typeof value === "number",
    );

    for (const ballType of pokeballTypes) {
      const count = Math.max(0, Math.floor(globalScene.pokeballCounts?.[ballType] ?? 0));

      if (count <= 0) {
        continue;
      }

      const storageId = `BALL_${ballType}`;
      if (!depositIfEligible(storageId, count, "pokeball")) {
        continue;
      }
      recoveredItemIds.add(storageId);

      console.log("[DEPOSIT_POKEBALL]", {
        ballType,
        storageId,
        count,
      });
    }

    for (const item of this.runStorageItems ?? []) {
      if (item.quantity > 0 && depositIfEligible(item.itemId, item.quantity, "runStorageItems")) {
        recoveredKeys.add(`run:${item.itemId}`);
        recoveredItemIds.add(item.itemId);
      }
    }

    for (const modifier of globalScene.findModifiers(() => true)) {
      if (!canRecoverHeldItems && modifier instanceof Modifier.PokemonHeldItemModifier) {
        continue;
      }
      const type = modifier.type;
      const itemId = getRecoverItemId(modifier);

      if (!itemId) {
        console.warn("[DEPOSIT_SKIP_NO_ID]", {
          className: modifier.constructor?.name,
          typeName: type?.name,
          localeKey: type?.localeKey,
          iconImage: type?.iconImage,
        });
        continue;
      }

      const isRecoverable =
        type?.group === "trainer"
        || modifier instanceof Modifier.PokemonHeldItemModifier
        || modifier.constructor?.name === "ExpBoosterModifier"
        || modifier.constructor?.name === "PokemonExpBoosterModifier";

      if (!isRecoverable) {
        continue;
      }

      if (!isClearStorageEligible(itemId)) {
        console.info("[CLEAR_STORAGE_SKIP_NOT_FOR_SALE]", {
          itemId,
          source: "activeModifier",
          className: modifier.constructor?.name,
          iconImage: type?.iconImage,
        });
        continue;
      }

      const qty = Math.max(1, Math.floor((modifier as any).stackCount ?? 1));
      const key = `${itemId}:${(modifier as any).pokemonId ?? "trainer"}`;

      if (recoveredKeys.has(key)) {
        continue;
      }

      if (!depositIfEligible(itemId, qty, "activeModifier")) {
        continue;
      }
      recoveredKeys.add(key);
      recoveredItemIds.add(itemId);

      console.log("[DEPOSIT_RECOVERED_MODIFIER]", {
        itemId,
        qty,
        className: modifier.constructor?.name,
        originalTypeId: type?.id,
        iconImage: type?.iconImage,
        localeKey: type?.localeKey,
        group: type?.group,
        pokemonId: (modifier as any).pokemonId,
      });
    }
    if (hardClearBonus) {
      for (const itemId of recoveredItemIds) {
        if (!depositIfEligible(itemId, 1, "hardClearBonus")) {
          continue;
        }

        console.log("[HARD_CLEAR_ITEM_BONUS]", {
          itemId,
          bonus: 1,
        });
      }
    }
    this.runStorageItems = [];
  }

  public clearRunStorageItems(): void {
    this.runStorageItems = [];
  }

  public hasRunStorageItems(): boolean {
    return this.runStorageItems.some(item => item.quantity > 0);
  }

  public getSystemSaveData(): SystemSaveData {
    return {
      trainerId: this.trainerId,
      secretId: this.secretId,
      gender: this.gender,
      officialImportCompleted: this.officialImportCompleted || undefined,
      dexData: this.dexData,
      trapDex: normalizeTrapDex(this.trapDex),
      clearVoucherRewards: this.clearVoucherRewards,
      starterData: this.starterData,
      gameStats: this.gameStats,
      unlocks: this.unlocks,
      achvUnlocks: this.achvUnlocks,
      voucherUnlocks: this.voucherUnlocks,
      voucherCounts: this.voucherCounts,

      companionData: companionManager.exportSaveData(),
      // Trainer strategy and cards belong ONLY to the current run/session.

      roguePoints: this.roguePoints,
      lastAttendanceDate: this.lastAttendanceDate,
      attendanceCount: this.attendanceCount,
      achvPointsGranted: this.achvPointsGranted,
      bankMoney: this.bankMoney,
      bankRoguePoints: this.bankRoguePoints,
      questList: this.questList,
      storageItems: this.storageItems,
      eggs: this.eggs.map(e => new EggData(e)),
      gameVersion: globalScene.game.config.gameVersion,
      timestamp: Date.now(),
      eggPity: this.eggPity.slice(0),
      unlockPity: this.unlockPity.slice(0),
      sameSpeciesEggPity: Object.fromEntries(
        Object.entries(this.sameSpeciesEggPity).map(([id, pity]) => [id, { ...pity }]),
      ),
      practiceDummyConfig: this.practiceDummyConfig,
      practicePresets: this.practicePresets,
      pendingRunItems: this.pendingRunItems,
      usedCoupons: this.usedCoupons,
      berryPlanterSlots: this.berryPlanterSlots,
      resourceInventory: this.resourceInventory,
    };
  }

  /**
   * Checks if an `Unlockable` has been unlocked.
   * @param unlockable The Unlockable to check
   * @returns `true` if the player has unlocked this `Unlockable` or an override has enabled it
   */
  public isUnlocked(unlockable: Unlockables): boolean {
    if (Overrides.ITEM_UNLOCK_OVERRIDE.includes(unlockable)) {
      return true;
    }
    return this.unlocks[unlockable];
  }

  /** 디 아더(THEOTHER) 최종 클리어가 확정된 뒤에만 호출합니다. */
  public async unlockAnotherGateOnTheOtherClear(): Promise<boolean> {
    if (this.isUnlocked(Unlockables.ANOTHER_GATE_MODE)) {
      return true;
    }
    this.unlocks[Unlockables.ANOTHER_GATE_MODE] = true;
    const saved = await this.saveSystem();
    if (!saved) {
      this.unlocks[Unlockables.ANOTHER_GATE_MODE] = false;
      console.error("[ANOTHER_GATE_UNLOCK_SAVE_FAILED]");
    }
    return saved;
  }

  /** Only the normal Genesis final victory calls this method. */
  public async unlockGenesisFacilitiesOnClear(): Promise<boolean> {
    if (this.unlocks[Unlockables.GENESIS_CLEARED] === true) {
      return true;
    }
    if (globalScene.gameMode.modeId !== GameModes.GENESIS
      || globalScene.currentBattle?.waveIndex !== GENESIS_FINAL_WAVE) {
      return false;
    }
    this.unlocks[Unlockables.GENESIS_CLEARED] = true;
    try {
      if (await this.saveSystem()) {
        return true;
      }
    } catch (error) {
      console.error("[GENESIS_FACILITIES_UNLOCK_SAVE_FAILED]", error);
    }
    this.unlocks[Unlockables.GENESIS_CLEARED] = false;
    return false;
  }

  /** Older accounts: recover a verified final victory from retained local run history.
   * The next normal system save persists the account-wide flag. Never infer a
   * Genesis clear merely from unlocking the mode or from reaching its final wave.
   */
  private async restoreGenesisClearFromHistory(): Promise<void> {
    if (this.systemLoadBlocked || this.unlocks[Unlockables.GENESIS_CLEARED] === true) {
      return;
    }
    try {
      const history = await this.getRunHistoryData();
      const cleared = Object.values(history).some(run =>
        run?.isVictory === true
        && run.entry?.gameMode === GameModes.GENESIS
        && run.entry.waveIndex === GENESIS_FINAL_WAVE,
      );
      if (cleared) {
        this.unlocks[Unlockables.GENESIS_CLEARED] = true;
        console.info("[GENESIS_FACILITIES_MIGRATED_FROM_HISTORY]");
      }
    } catch (error) {
      console.warn("[GENESIS_FACILITIES_HISTORY_UNAVAILABLE]", error);
    }
  }

  /** 어나더 400층 최종 형태 격파 후에만 호출. 저장 실패 시 다음 재시도까지 런 보존. */
  public async unlockGenesisOnAnotherClear(): Promise<boolean> {
    if (this.unlocks[Unlockables.GENESIS_MODE] === true) {
      return true;
    }
    this.unlocks[Unlockables.GENESIS_MODE] = true;
    try {
      if (await this.saveSystem()) {
        return true;
      }
    } catch (error) {
      console.error("[GENESIS_UNLOCK_SAVE_FAILED]", error);
    }
    this.unlocks[Unlockables.GENESIS_MODE] = false;
    return false;
  }

  /**
   * Save the next Mystery Time rank only after the current rank's boss clear is confirmed.
   * null means no new rank is eligible; a failed write rolls the new unlock back.
   */
  public async unlockMysteryTimeRankOnBossClear(
    defeatedRank: number,
  ): Promise<{ rank: 2 | 3; saved: boolean } | null> {
    const next = defeatedRank === 1
      ? { rank: 2 as const, unlockable: Unlockables.MYSTERY_TIME_RANK_2 }
      : defeatedRank === 2 && this.unlocks[Unlockables.MYSTERY_TIME_RANK_2] === true
        ? { rank: 3 as const, unlockable: Unlockables.MYSTERY_TIME_RANK_3 }
        : null;

    if (!next || this.unlocks[next.unlockable] === true) {
      return null;
    }

    this.unlocks[next.unlockable] = true;
    try {
      if (await this.saveSystem()) {
        return { rank: next.rank, saved: true };
      }
    } catch (error) {
      console.error("[MYSTERY_TIME_RANK_UNLOCK_SAVE_FAILED]", error);
    }
    this.unlocks[next.unlockable] = false;
    return { rank: next.rank, saved: false };
  }

  public async unlockTutorialCompletion(): Promise<boolean> {
    const tutorialUnlocks = [
      Unlockables.CLASSIC_MODE,
      Unlockables.DAILY_MODE,
      Unlockables.WEEKLY_MODE,
      Unlockables.MONTHLY_MODE,
    ];

    for (const unlockable of tutorialUnlocks) {
      this.unlocks[unlockable] = true;
    }

    const saved = await this.saveSystem();

    if (saved) {
      console.log("[TUTORIAL_CLEAR] 4개 모드 해금 완료");
    } else {
      console.error("[TUTORIAL_CLEAR] 해금 데이터 저장 실패");
    }

    return saved;
  }

  /** Go's json.RawMessage renders absent legacy account fields as JSON null. */
  private static isUnsetLegacySystemField(data: Record<string, unknown>, key: string): boolean {
    return !Object.hasOwn(data, key) || data[key] === null;
  }

  /** Reject missing account-wide fields rather than treating an incomplete payload as a fresh account. */
  private static isValidSystemSnapshot(value: unknown): value is SystemSaveData {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return false;
    }
    const data = value as Record<string, unknown>;
    return (
      typeof data.trainerId === "number"
      && Number.isFinite(data.trainerId)
      && typeof data.secretId === "number"
      && Number.isFinite(data.secretId)
      && data.dexData != null
      && typeof data.dexData === "object"
      && data.starterData != null
      && typeof data.starterData === "object"
      && typeof data.roguePoints === "number"
      && Number.isFinite(data.roguePoints)
      && (data.roguePoints as number) >= 0
      && Array.isArray(data.storageItems)
      && Array.isArray(data.questList)
      && typeof data.bankMoney === "number"
      && Number.isFinite(data.bankMoney)
      && typeof data.bankRoguePoints === "number"
      && Number.isFinite(data.bankRoguePoints)
    );
  }

  /**
   * Read-only compatibility for a legacy save missing newly introduced economy fields.
   * Never treats malformed core progress as recoverable, and never invents past balances.
   * The caller MUST disable saving for this session until a verified recovery is applied.
   */
  private static prepareLegacySystemForRead(value: unknown): SystemSaveData | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }

    const data = value as Record<string, unknown>;
    if (
      typeof data.trainerId !== "number"
      || !Number.isFinite(data.trainerId)
      || typeof data.secretId !== "number"
      || !Number.isFinite(data.secretId)
      || !data.dexData
      || typeof data.dexData !== "object"
      || Array.isArray(data.dexData)
      || !data.starterData
      || typeof data.starterData !== "object"
      || Array.isArray(data.starterData)
      || !data.gameStats
      || typeof data.gameStats !== "object"
    ) {
      return null;
    }

    // Older snapshots omit these fields. Go json.RawMessage re-encodes absent
    // legacy fields as JSON null, which is equivalent to being absent here.
    // Do not replace any non-null invalid field: those indicate corruption.
    const defaults: Record<string, unknown> = {
      roguePoints: 0,
      bankMoney: 0,
      bankRoguePoints: 0,
      questList: [],
      storageItems: [],
    };
    const normalized: Record<string, unknown> = { ...data };
    let added = 0;
    for (const [key, fallback] of Object.entries(defaults)) {
      if (GameData.isUnsetLegacySystemField(data, key)) {
        normalized[key] = fallback;
        added++;
      }
    }

    if (added === 0 || !GameData.isValidSystemSnapshot(normalized)) {
      return null;
    }

    console.warn("[SYSTEM_LEGACY_READ_ONLY] Legacy data is viewable; saving remains blocked", {
      addedFields: Object.keys(defaults).filter(key => GameData.isUnsetLegacySystemField(data, key)),
      trainerId: data.trainerId,
    });
    return normalized;
  }

  /**
   * Explicit, one-time recovery for an account whose SERVER system record predates
   * the economy fields. This never runs during ordinary login/save, never rewrites
   * an unrecognized/malformed record and never invents account balances implicitly.
   *
   * Call only after backing up the server /savedata/system/get response. Supply
   * the exact balances and inventories the account owner has approved.
   */
  /** Read-only diagnostic; never updates server data, memory balances or local cache. */
  public async diagnoseLegacySystemRecovery(): Promise<void> {
    const identity = this.legacyRecoveryIdentity;
    try {
      const raw = await pokerogueApi.savedata.system.get({ clientSessionId });
      if (typeof raw !== "string" || !raw.trimStart().startsWith("{")) {
        console.warn("[SYSTEM_RECOVERY_DIAG] Non-JSON server response", { type: typeof raw });
        return;
      }
      const server: unknown = JSON.parse(raw);
      if (!server || typeof server !== "object" || Array.isArray(server)) {
        console.warn("[SYSTEM_RECOVERY_DIAG] Unexpected server data structure");
        return;
      }
      const value = server as Record<string, unknown>;
      const missing = ["roguePoints", "bankMoney", "bankRoguePoints", "questList", "storageItems"];
      console.table([
        {
          blocked: this.systemLoadBlocked,
          legacyIdentityPresent: !!identity,
          trainerMatches: identity ? value.trainerId === identity.trainerId : false,
          secretMatches: identity ? value.secretId === identity.secretId : false,
          serverTimestamp: value.timestamp,
          expectedTimestamp: identity?.timestamp,
          timestampMatches: identity ? value.timestamp === identity.timestamp : false,
          dexValid: !!value.dexData && typeof value.dexData === "object" && !Array.isArray(value.dexData),
          startersValid:
            !!value.starterData && typeof value.starterData === "object" && !Array.isArray(value.starterData),
          statsValid: !!value.gameStats && typeof value.gameStats === "object" && !Array.isArray(value.gameStats),
          missingFields: missing.filter(key => GameData.isUnsetLegacySystemField(value, key)).join(", "),
          currentRoguePoints: this.roguePoints,
          currentStorageCount: this.storageItems?.length ?? 0,
        },
      ]);
    } catch (error) {
      console.error("[SYSTEM_RECOVERY_DIAG_FAILED]", error);
    }
  }

  /**
   * Read-only confirmation before the owner approves a legacy server migration.
   * The output intentionally omits private account identifiers and full inventories.
   */
  public async previewLegacySystemRecovery(): Promise<boolean> {
    const identity = this.legacyRecoveryIdentity;
    if (!identity || !this.systemLoadBlocked || bypassLogin) {
      console.error("[SYSTEM_RECOVERY_PREVIEW_REJECTED] No blocked legacy account is loaded");
      return false;
    }

    try {
      const raw = await pokerogueApi.savedata.system.get({ clientSessionId });
      if (typeof raw !== "string" || !raw.trimStart().startsWith("{")) {
        console.error("[SYSTEM_RECOVERY_PREVIEW_FAILED] Server did not return a JSON save");
        return false;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return false;
      }
      const server = parsed as Record<string, unknown>;
      const missingFields = ["roguePoints", "bankMoney", "bankRoguePoints", "questList", "storageItems"].filter(key =>
        GameData.isUnsetLegacySystemField(server, key),
      );
      const validCore =
        server.trainerId === identity.trainerId
        && server.secretId === identity.secretId
        && server.timestamp === identity.timestamp
        && !!server.dexData
        && typeof server.dexData === "object"
        && !Array.isArray(server.dexData)
        && !!server.starterData
        && typeof server.starterData === "object"
        && !Array.isArray(server.starterData)
        && !!server.gameStats
        && typeof server.gameStats === "object"
        && !Array.isArray(server.gameStats);
      const canRecover = validCore && missingFields.length === 5;

      console.table([
        {
          canRecover,
          expectedTimestamp: identity.timestamp,
          serverTimestamp: server.timestamp,
          missingFields: missingFields.join(", "),
          currentRoguePoints: this.roguePoints,
          currentBankMoney: this.bankMoney,
          currentBankRoguePoints: this.bankRoguePoints,
          currentQuestCount: this.questList?.length ?? 0,
          currentStorageCount: this.storageItems?.length ?? 0,
        },
      ]);
      if (!canRecover) {
        console.warn("[SYSTEM_RECOVERY_PREVIEW_BLOCKED] The server no longer matches the loaded legacy snapshot");
      }
      return canRecover;
    } catch (error) {
      console.error("[SYSTEM_RECOVERY_PREVIEW_FAILED]", error);
      return false;
    }
  }

  public async recoverLegacySystemSave(
    expectedTimestamp: number,
    recovery: {
      roguePoints: number;
      bankMoney: number;
      bankRoguePoints: number;
      questList: QuestEntry[];
      storageItems: StoredItemData[];
    },
    confirmation: string,
  ): Promise<boolean> {
    const identity = this.legacyRecoveryIdentity;
    if (
      bypassLogin
      || confirmation !== "I_BACKED_UP_MY_SYSTEM_SAVE_AND_APPROVE_RECOVERY"
      || !this.systemLoadBlocked
      || !identity
      || expectedTimestamp !== identity.timestamp
    ) {
      console.error("[SYSTEM_RECOVERY_REJECTED] No matching legacy session or explicit approval");
      return false;
    }

    if (
      !Number.isSafeInteger(recovery.roguePoints)
      || recovery.roguePoints < 0
      || !Number.isSafeInteger(recovery.bankMoney)
      || recovery.bankMoney < 0
      || !Number.isSafeInteger(recovery.bankRoguePoints)
      || recovery.bankRoguePoints < 0
      || !Array.isArray(recovery.questList)
      || !Array.isArray(recovery.storageItems)
      || !recovery.storageItems.every(
        item => item && typeof item.itemId === "string" && Number.isSafeInteger(item.quantity) && item.quantity > 0,
      )
    ) {
      console.error("[SYSTEM_RECOVERY_REJECTED] Invalid explicitly supplied recovery values");
      return false;
    }

    // The run-end handler may have just deposited items in memory. A recovery
    // command copied from an earlier title screen must not silently discard them.
    // Never mutate any account/server data on this rejection path.
    if (this.storageItems?.length && JSON.stringify(this.storageItems) !== JSON.stringify(recovery.storageItems)) {
      console.error(
        "[SYSTEM_RECOVERY_REJECTED] Live storage differs from approved recovery storage; export and reconcile run rewards first",
        {
          liveCount: this.storageItems.length,
          approvedCount: recovery.storageItems.length,
        },
      );
      return false;
    }
    if (this.questList?.length && JSON.stringify(this.questList) !== JSON.stringify(recovery.questList)) {
      console.error("[SYSTEM_RECOVERY_REJECTED] Live quest list differs from approved recovery quests");
      return false;
    }

    try {
      const raw = await pokerogueApi.savedata.system.get({ clientSessionId });
      if (typeof raw !== "string" || !raw.trimStart().startsWith("{")) {
        console.error("[SYSTEM_RECOVERY_ABORTED] Server response is not JSON");
        return false;
      }

      // Do not deserialize/re-serialize the Pokemon data via migrations here:
      // this operation is restricted to appending absent top-level account fields.
      const original: unknown = JSON.parse(raw);
      if (!original || typeof original !== "object" || Array.isArray(original)) {
        return false;
      }
      const server = original as Record<string, any>;
      if (
        server.trainerId !== identity.trainerId
        || server.secretId !== identity.secretId
        || server.timestamp !== identity.timestamp
        || server.timestamp !== expectedTimestamp
        || !server.dexData
        || typeof server.dexData !== "object"
        || Array.isArray(server.dexData)
        || !server.starterData
        || typeof server.starterData !== "object"
        || Array.isArray(server.starterData)
        || !server.gameStats
        || typeof server.gameStats !== "object"
        || Array.isArray(server.gameStats)
      ) {
        console.error("[SYSTEM_RECOVERY_ABORTED] Server identity/timestamp changed or core data is invalid", {
          expectedTimestamp,
          serverTimestamp: server.timestamp,
          identityMatches: server.trainerId === identity.trainerId && server.secretId === identity.secretId,
        });
        return false;
      }

      const missing = ["roguePoints", "bankMoney", "bankRoguePoints", "questList", "storageItems"];
      if (!missing.every(key => GameData.isUnsetLegacySystemField(server, key))) {
        console.error("[SYSTEM_RECOVERY_ABORTED] Fields have changed since the legacy backup", missing);
        return false;
      }
      if (
        !GameData.isUnsetLegacySystemField(server, "achvPointsGranted")
        && typeof server.achvPointsGranted !== "boolean"
      ) {
        console.error("[SYSTEM_RECOVERY_ABORTED] Existing achievement settlement flag is invalid");
        return false;
      }

      const upgraded = {
        ...server,
        roguePoints: recovery.roguePoints,
        bankMoney: recovery.bankMoney,
        bankRoguePoints: recovery.bankRoguePoints,
        questList: recovery.questList,
        storageItems: recovery.storageItems,
        // A legacy account has its past achievements settled by initParsedSystem.
        // Persisting the explicitly approved points must not grant them twice.
        achvPointsGranted: server.achvPointsGranted ?? true,
        timestamp: Date.now(),
      };
      if (!GameData.isValidSystemSnapshot(upgraded)) {
        console.error("[SYSTEM_RECOVERY_ABORTED] Upgraded snapshot is invalid");
        return false;
      }

      const upgradedRaw = JSON.stringify(upgraded);
      const error = await pokerogueApi.savedata.system.update({ clientSessionId }, upgradedRaw);
      if (error) {
        console.error("[SYSTEM_RECOVERY_SERVER_FAILED]", error);
        return false;
      }
      // A successful HTTP response alone is insufficient: older server builds
      // previously accepted the write but dropped the new account fields.
      // Keep saving blocked until the persisted server representation is verified.
      const verifyRaw = await pokerogueApi.savedata.system.get({ clientSessionId });
      let persisted: Record<string, unknown> | null = null;
      if (typeof verifyRaw === "string" && verifyRaw.trimStart().startsWith("{")) {
        const decoded: unknown = JSON.parse(verifyRaw);
        if (decoded && typeof decoded === "object" && !Array.isArray(decoded)) {
          persisted = decoded as Record<string, unknown>;
        }
      }
      if (
        !persisted
        || !GameData.isValidSystemSnapshot(persisted)
        || persisted.trainerId !== identity.trainerId
        || persisted.secretId !== identity.secretId
        || persisted.timestamp !== upgraded.timestamp
        || persisted.roguePoints !== recovery.roguePoints
        || persisted.bankMoney !== recovery.bankMoney
        || persisted.bankRoguePoints !== recovery.bankRoguePoints
        || JSON.stringify(persisted.questList) !== JSON.stringify(recovery.questList)
        || JSON.stringify(persisted.storageItems) !== JSON.stringify(recovery.storageItems)
      ) {
        console.error(
          "[SYSTEM_RECOVERY_VERIFY_FAILED] Server did not retain the approved recovery fields; saving remains blocked",
        );
        return false;
      }
      localStorage.setItem(`data_${loggedInUser?.username}`, encrypt(upgradedRaw, bypassLogin));
      this.roguePoints = recovery.roguePoints;
      this.bankMoney = recovery.bankMoney;
      this.bankRoguePoints = recovery.bankRoguePoints;
      this.questList = recovery.questList;
      this.storageItems = recovery.storageItems;
      this.achvPointsGranted = upgraded.achvPointsGranted;
      this.legacyRecoveryIdentity = null;
      this.systemLoadBlocked = false;
      console.info("[SYSTEM_RECOVERY_SUCCESS] Server snapshot upgraded; reload before continuing gameplay");
      return true;
    } catch (error) {
      console.error("[SYSTEM_RECOVERY_EXCEPTION]", error);
      return false;
    }
  }

  public saveSystem(): Promise<boolean> {
    if (this.systemLoadBlocked) {
      console.error("[SYSTEM_SAVE_BLOCKED] Previous system load failed; refusing to overwrite account data");
      return Promise.resolve(false);
    }

    // Take the snapshot at invocation time. The queue governs transmission order.
    let systemData: string;
    try {
      const data = this.getSystemSaveData();
      if (!GameData.isValidSystemSnapshot(data)) {
        console.error("[SYSTEM_SAVE_BLOCKED] Incomplete system snapshot");
        return Promise.resolve(false);
      }
      const maxIntAttrValue = 0x80000000;
      systemData = JSON.stringify(data, (_k: any, v: any) =>
        typeof v === "bigint" ? (v <= maxIntAttrValue ? Number(v) : v.toString()) : v,
      );
    } catch (error) {
      console.error("[SYSTEM_SAVE_SERIALIZE_FAILED]", error);
      return Promise.resolve(false);
    }

    const write = async (): Promise<boolean> => {
      if (this.systemLoadBlocked) {
        return false;
      }
      globalScene.ui.savingIcon.show();
      try {
        if (!bypassLogin) {
          const error = await pokerogueApi.savedata.system.update({ clientSessionId }, systemData);
          if (error) {
            console.error("[SYSTEM_SAVE_SERVER_FAILED]", error);
            if (typeof error === "string" && error.startsWith("session out of date")) {
              this.systemLoadBlocked = true;
              globalScene.phaseManager.clearPhaseQueue();
              globalScene.phaseManager.unshiftNew("ReloadSessionPhase");
            }
            return false;
          }
        }
        // Keep the local cache only after the corresponding server write succeeds.
        localStorage.setItem(`data_${loggedInUser?.username}`, encrypt(systemData, bypassLogin));
        return true;
      } catch (error) {
        console.error("[SYSTEM_SAVE_EXCEPTION]", error);
        return false;
      } finally {
        globalScene.ui.savingIcon.hide();
      }
    };

    const pending = this.systemSaveQueue.then(write, write);
    // Continue draining the queue after a failed request, but report each failure to its caller.
    this.systemSaveQueue = pending;
    return pending;
  }

  public async loadSystem(): Promise<boolean> {
    console.log("Client Session:", clientSessionId);
    const cacheKey = `data_${loggedInUser?.username}`;
    const cachedSystem = localStorage.getItem(cacheKey);

    if (bypassLogin) {
      if (!cachedSystem) {
        return false;
      }
      try {
        return await this.initSystem(decrypt(cachedSystem, bypassLogin));
      } catch (error) {
        console.error("[SYSTEM_LOAD_OFFLINE_FAILED]", error);
        return false;
      }
    }

    try {
      const saveDataOrErr = await pokerogueApi.savedata.system.get({ clientSessionId });
      if (saveDataOrErr === 404) {
        // For a genuine first-time account, the server has no system record and there is no local cache.
        // If a cache exists, this could be a temporary server error affecting an existing account.
        if (cachedSystem) {
          this.systemLoadBlocked = true;
          console.error(
            "[SYSTEM_LOAD_404_EXISTING_CACHE] Account data missing; saves are blocked to protect previous data",
          );
          globalScene.phaseManager.queueMessage(
            "Account save data could not be found. Saving has been disabled to protect existing progress. Please try reconnecting.",
            null,
            true,
          );
          return false;
        }
        console.info("[SYSTEM_LOAD_NEW_ACCOUNT] No system data or prior local cache");
        return true;
      }

      if (typeof saveDataOrErr !== "string" || !saveDataOrErr.startsWith("{")) {
        this.systemLoadBlocked = true;
        console.error("[SYSTEM_LOAD_BAD_RESPONSE]", typeof saveDataOrErr, saveDataOrErr);
        return false;
      }

      const serverSnapshot: unknown = GameData.parseSystemData(saveDataOrErr);
      let serverDataForRead = saveDataOrErr;
      let legacyReadOnly = false;
      if (!GameData.isValidSystemSnapshot(serverSnapshot)) {
        const legacySnapshot = GameData.prepareLegacySystemForRead(serverSnapshot);
        if (!legacySnapshot) {
          this.systemLoadBlocked = true;
          console.error("[SYSTEM_LOAD_INVALID_SNAPSHOT] Critical fields missing; refusing to initialize");
          return false;
        }
        // The original server response stays untouched. This conversion exists
        // only in memory, for displaying the preserved progress.
        // Match saveSystem's BigInt serialization for legacy dex flags.
        // Do not persist this normalized snapshot: recovery remains read-only.
        const maxIntAttrValue = 0x80000000;
        serverDataForRead = JSON.stringify(legacySnapshot, (_key, value) =>
          typeof value === "bigint" ? (value <= BigInt(maxIntAttrValue) ? Number(value) : value.toString()) : value,
        );
        legacyReadOnly = true;
        this.systemLoadBlocked = true;
        this.legacyRecoveryIdentity = {
          trainerId: legacySnapshot.trainerId,
          secretId: legacySnapshot.secretId,
          timestamp: legacySnapshot.timestamp,
        };
      }

      let localSnapshot: string | undefined;
      if (cachedSystem) {
        try {
          const decoded = AES.decrypt(cachedSystem, saveKey).toString(enc.Utf8);
          if (GameData.isValidSystemSnapshot(GameData.parseSystemData(decoded))) {
            localSnapshot = decoded;
          } else {
            console.warn("[SYSTEM_CACHE_INVALID] Ignoring incomplete cache");
          }
        } catch (error) {
          console.warn("[SYSTEM_CACHE_DECODE_FAILED] Ignoring cache", error);
        }
      }

      // Never prefer an older local cache over the server during legacy recovery.
      // Never write recovered placeholder balances back to the server or cache.
      const loaded = await this.initSystem(serverDataForRead, legacyReadOnly ? undefined : localSnapshot);
      if (!loaded || legacyReadOnly) {
        this.systemLoadBlocked = true;
      }
      return loaded;
    } catch (error) {
      this.systemLoadBlocked = true;
      console.error("[SYSTEM_LOAD_EXCEPTION]", error);
      return false;
    }
  }

  /**
   *
   * @param dataStr - The raw JSON string of the `SystemSaveData`
   * @returns - A new `GameData` instance initialized with the parsed `SystemSaveData`
   */
  public static fromRawSystem(dataStr: string): GameData {
    const gameData = new GameData(true);
    const systemData = GameData.parseSystemData(dataStr);
    gameData.initParsedSystem(systemData);
    return gameData;
  }

  private grantExistingAchievementPointsOnce(): void {
    if (this.achvPointsGranted) {
      return;
    }

    let total = 0;

    for (const id of Object.keys(this.achvUnlocks)) {
      const achv = achvs[id];
      if (achv) {
        total += achv.score;
      }
    }

    if (total > 0) {
      this.addRoguePoints(total);
    }

    this.achvPointsGranted = true;
  }

  /**
   * Initialize system data _after_ it has been parsed from JSON.
   * @param systemData The parsed `SystemSaveData` to initialize from
   */
  private initParsedSystem(systemData: SystemSaveData): void {
    applySystemVersionMigration(systemData);
    this.officialImportCompleted = systemData.officialImportCompleted === true;
    this.trapDex = normalizeTrapDex(systemData.trapDex);

    companionManager.importSaveData(systemData.companionData);
    // Ignore legacy account-wide trainer-card/strategy fields.
    // Only the selected session may restore them.
    trainerStrategyManager.reset();
    trainerCardManager.resetRun();

    this.clearVoucherRewards =
      systemData.clearVoucherRewards && typeof systemData.clearVoucherRewards === "object"
        ? systemData.clearVoucherRewards
        : {};
    this.trainerId = systemData.trainerId;
    this.secretId = systemData.secretId;

    this.gender = systemData.gender;

    this.saveSetting(SettingKeys.Player_Gender, systemData.gender === PlayerGender.FEMALE ? 1 : 0);

    this.pendingRunItems = systemData.pendingRunItems ?? [];
    this.practiceDummyConfig = systemData.practiceDummyConfig ?? {
      dummy1: {},
      dummy2: {},
      battleType: "SINGLE",
      rentalModifiers: [],
    };

    // 구버전 시스템 저장 데이터는 대여 도구를 별도 필드에 보관할 수 있습니다.
    // 신버전에서는 practiceDummyConfig.rentalModifiers만 사용합니다.
    this.practiceDummyConfig.rentalModifiers ??= systemData.practiceRentalModifiers ?? [];

    this.berryPlanterSlots = Array.isArray(systemData.berryPlanterSlots)
      ? systemData.berryPlanterSlots
      : [
          { state: "EMPTY", growthStage: 0 },
          { state: "EMPTY", growthStage: 0 },
          { state: "EMPTY", growthStage: 0 },
        ];

    this.resourceInventory =
      systemData.resourceInventory && typeof systemData.resourceInventory === "object"
        ? systemData.resourceInventory
        : {};

    this.usedCoupons = Array.isArray(systemData.usedCoupons) ? systemData.usedCoupons : [];

    this.practicePresets = systemData.practicePresets ?? [];

    this.practiceDummyConfig.dummy1 ??= {};
    this.practiceDummyConfig.dummy2 ??= {};

    if (systemData.starterData) {
      const savedStarterData = systemData.starterData;

      this.initStarterData();

      for (const speciesIdStr of Object.keys(savedStarterData)) {
        const speciesId = Number(speciesIdStr) as SpeciesId;

        const savedEntry = savedStarterData[speciesId];

        this.starterData[speciesId] = {
          ...this.starterData[speciesId],
          ...savedEntry,
        };

        const entry = this.starterData[speciesId];

        if (savedEntry.passiveUnlocks === undefined) {
          entry.passiveUnlocks = entry.passiveAttr & PassiveAttr.UNLOCKED ? 1 : 0;
        }

        if (savedEntry.passiveIndex === undefined) {
          entry.passiveIndex = 0;
        }

        // 이 로그는 반드시 for문 안
        if ((savedEntry.passiveUnlocks ?? 0) > 1) {
          console.log("[PASSIVE_LOAD_ENTRY]", {
            speciesId,
            savedUnlocks: savedEntry.passiveUnlocks,
            loadedUnlocks: entry.passiveUnlocks,
            passiveIndex: entry.passiveIndex,
          });
        }
      }

      // 이 전체 요약 로그는 for문 밖
      console.log(
        "[SYSTEM_LOAD_PASSIVES]",
        Object.entries(this.starterData)
          .filter(([, entry]) => (entry.passiveUnlocks ?? 0) !== 0)
          .map(([speciesId, entry]) => ({
            speciesId,
            passiveUnlocks: entry.passiveUnlocks,
            passiveIndex: entry.passiveIndex,
            passiveAttr: entry.passiveAttr,
          })),
      );
    } else {
      this.initStarterData();

      if (systemData.starterData) {
        this.starterData = systemData.starterData;

        // ✅ 기존 세이브용 테라 타입 보정
        for (const speciesIdStr of Object.keys(this.starterData)) {
          const speciesId = Number(speciesIdStr) as SpeciesId;
          const species = getPokemonSpecies(speciesId);

          if (speciesId === SpeciesId.FROSLASS) {
            console.log(
              "[FROSLASS_FORMS]",
              species.forms?.map((f, i) => ({
                i,
                name: f.formName,
                key: f.formKey,
                isMega: f.formKey === SpeciesFormKey.MEGA,
              })),
            );
          }
          const entry = this.starterData[speciesId];

          if (!entry) {
            continue;
          }

          entry.teraTypeAttr = Number(entry.teraTypeAttr ?? 0);

          entry.teraTypeAttr |= 1 << (species.type1 + 1);

          if (species.type2 != null && species.type2 !== PokemonType.UNKNOWN) {
            entry.teraTypeAttr |= 1 << (species.type2 + 1);
          }
        }
      } else {
        this.initStarterData();

        if (systemData["starterMoveData"]) {
          const starterMoveData = systemData["starterMoveData"];
          for (const s of Object.keys(starterMoveData)) {
            this.starterData[s].moveset = starterMoveData[s];
          }
        }

        if (systemData["starterEggMoveData"]) {
          const starterEggMoveData = systemData["starterEggMoveData"];
          for (const s of Object.keys(starterEggMoveData)) {
            this.starterData[s].eggMoves = starterEggMoveData[s];
          }
        }

        this.migrateStarterAbilities(systemData, this.starterData);

        const starterIds = Object.keys(this.starterData).map(s => Number.parseInt(s) as SpeciesId);
        for (const s of starterIds) {
          this.starterData[s].candyCount += systemData.dexData[s].caughtCount;
          this.starterData[s].candyCount += systemData.dexData[s].hatchedCount * 2;
          if (systemData.dexData[s].caughtAttr & DexAttr.SHINY) {
            this.starterData[s].candyCount += 4;
          }
        }
      }
    }

    if (systemData.gameStats) {
      this.gameStats = systemData.gameStats;
    }

    if (systemData.unlocks) {
      for (const key of Object.keys(systemData.unlocks)) {
        if (this.unlocks.hasOwnProperty(key)) {
          this.unlocks[key] = systemData.unlocks[key];
        }
      }
    }

    // 기존 저장 데이터 호환성 처리
    const oldUnlocks = systemData.unlocks as Partial<Record<Unlockables, boolean>> | undefined;

    // New flags must start locked on older accounts; rank 3 always implies rank 2.
    this.unlocks[Unlockables.MYSTERY_TIME_RANK_3] = oldUnlocks?.[Unlockables.MYSTERY_TIME_RANK_3] === true;
    this.unlocks[Unlockables.MYSTERY_TIME_RANK_2] =
      oldUnlocks?.[Unlockables.MYSTERY_TIME_RANK_2] === true
      || this.unlocks[Unlockables.MYSTERY_TIME_RANK_3] === true;

    const hasOldProgress =
      (this.gameStats.classicSessionsPlayed ?? 0) > 0 || this.unlocks[Unlockables.ENDLESS_MODE] === true;

    // 튜토리얼 클리어 후 해금되는 4개 모드
    const tutorialUnlocks = [
      Unlockables.CLASSIC_MODE,
      Unlockables.DAILY_MODE,
      Unlockables.WEEKLY_MODE,
      Unlockables.MONTHLY_MODE,
    ];

    // 기존 플레이어의 해금 상태 보존
    if (hasOldProgress) {
      for (const unlockable of tutorialUnlocks) {
        // 이전 저장 데이터에 해당 항목이 없을 때만 해금
        if (oldUnlocks?.[unlockable] === undefined) {
          this.unlocks[unlockable] = true;
        }
      }
    }

    // 기존 플레이어의 클래식 클리어 기록으로 디 아더(ANOTHER_MODE)를 복구합니다.
    // 무한 모드 해금은 기존 호환 조건으로 유지하며, 단순 플레이 횟수는 인정하지 않습니다.
    if (this.unlocks[Unlockables.ENDLESS_MODE] === true || (this.gameStats.sessionsWon ?? 0) > 0) {
      this.unlocks[Unlockables.ANOTHER_MODE] = true;
    }

    if (systemData.achvUnlocks) {
      for (const a of Object.keys(systemData.achvUnlocks)) {
        if (achvs.hasOwnProperty(a)) {
          this.achvUnlocks[a] = systemData.achvUnlocks[a];
        }
      }
    }

    if (systemData.voucherUnlocks) {
      for (const v of Object.keys(systemData.voucherUnlocks)) {
        if (vouchers.hasOwnProperty(v)) {
          this.voucherUnlocks[v] = systemData.voucherUnlocks[v];
        }
      }
    }

    if (systemData.voucherCounts) {
      getEnumKeys(VoucherType).forEach(key => {
        const index = VoucherType[key];
        this.voucherCounts[index] = systemData.voucherCounts[index] || 0;
      });
    }

    if (typeof systemData.roguePoints === "number") {
      this.roguePoints = systemData.roguePoints;
    } else {
      this.roguePoints = 0;
    }

    this.lastAttendanceDate = typeof systemData.lastAttendanceDate === "string" ? systemData.lastAttendanceDate : "";

    this.attendanceCount = typeof systemData.attendanceCount === "number" ? systemData.attendanceCount : 0;

    if (typeof systemData.achvPointsGranted === "boolean") {
      this.achvPointsGranted = systemData.achvPointsGranted;
    } else {
      this.achvPointsGranted = false;
    }

    if (typeof systemData.bankMoney === "number") {
      this.bankMoney = systemData.bankMoney;
    } else {
      this.bankMoney = 0;
    }

    if (typeof systemData.bankRoguePoints === "number") {
      this.bankRoguePoints = systemData.bankRoguePoints;
    } else {
      this.bankRoguePoints = 0;
    }

    if (Array.isArray(systemData.questList)) {
      this.questList = systemData.questList;
    } else {
      this.questList = [];
    }

    if (Array.isArray(systemData.storageItems)) {
      this.storageItems = systemData.storageItems
        .filter(item => item && typeof item.itemId === "string" && typeof item.quantity === "number")
        .map(item => ({
          itemId: item.itemId,
          quantity: Math.max(0, Math.floor(item.quantity)),
        }))
        .filter(item => item.quantity > 0);
    } else {
      this.storageItems = [];
    }

    // Older Rogue Center purchases could be routed to the warehouse before
    // starters were selected. Convert only those existing voucher entries.
    // Balance and removal belong to the same system snapshot, so reloading a
    // pre-migration save does not credit an additional copy.
    this.storageItems = this.storageItems.filter(item => {
      const voucherType = getVoucherTypeFromItemId(item.itemId);
      if (voucherType === undefined) {
        return true;
      }
      const current = this.voucherCounts[voucherType] ?? 0;
      const next = current + item.quantity;
      if (!Number.isSafeInteger(current) || current < 0
        || !Number.isSafeInteger(item.quantity) || item.quantity <= 0
        || !Number.isSafeInteger(next)) {
        // Never delete an entry if it cannot be credited safely.
        console.warn("[VOUCHER_STORAGE_MIGRATION_SKIPPED]", item);
        return true;
      }
      this.voucherCounts[voucherType] = next;
      console.info("[VOUCHER_STORAGE_MIGRATED]", { itemId: item.itemId, quantity: item.quantity });
      return false;
    });

    // ✅ 기존 업적 점수 1회 정산
    this.grantExistingAchievementPointsOnce();

    this.eggs = systemData.eggs ? systemData.eggs.map(e => e.toEgg()) : [];

    this.eggPity = systemData.eggPity ? systemData.eggPity.slice(0) : [0, 0, 0, 0];
    this.unlockPity = systemData.unlockPity ? systemData.unlockPity.slice(0) : [0, 0, 0, 0];

    // Older saves have no species-specific pity data.
    this.sameSpeciesEggPity = {};
    const normalizePityCount = (value: number | undefined): number =>
      typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    for (const [id, pity] of Object.entries(systemData.sameSpeciesEggPity ?? {})) {
      const speciesId = Number(id);
      if (!Number.isInteger(speciesId) || speciesId <= 0 || !pity || typeof pity !== "object") {
        continue;
      }
      this.sameSpeciesEggPity[speciesId] = {
        shinyMisses: normalizePityCount(pity.shinyMisses),
        variantMisses: normalizePityCount(pity.variantMisses),
      };
    }

    this.dexData = Object.assign(this.dexData, systemData.dexData);
    this.consolidateDexData(this.dexData);
    this.defaultDexData = null;

    companionManager.updateGenerationUnlocks(this);
  }

  public registerFirstClearVoucher(modeId: GameModes, difficulty: GameDifficulty, speciesId: number): boolean {
    const key = `${modeId}:${difficulty}`;

    this.clearVoucherRewards[key] ??= [];

    if (this.clearVoucherRewards[key].includes(speciesId)) {
      return false;
    }

    this.clearVoucherRewards[key].push(speciesId);

    console.log("[FIRST_CLEAR_VOUCHER_REGISTERED]", {
      modeId,
      difficulty,
      speciesId,
    });

    return true;
  }

  public initSystem(systemDataStr: string, cachedSystemDataStr?: string): Promise<boolean> {
    const { promise, resolve } = Promise.withResolvers<boolean>();

    try {
      let systemData = GameData.parseSystemData(systemDataStr);

      if (!GameData.isValidSystemSnapshot(systemData)) {
        throw new Error("[SYSTEM_LOAD_INVALID_SNAPSHOT] Missing required fields");
      }

      if (cachedSystemDataStr) {
        const cachedSystemData = GameData.parseSystemData(cachedSystemDataStr);

        if (
          GameData.isValidSystemSnapshot(cachedSystemData)
          && Number.isFinite(cachedSystemData.timestamp)
          && cachedSystemData.timestamp >= systemData.timestamp
        ) {
          console.debug("Use cached system");
          systemData = cachedSystemData;
          systemDataStr = cachedSystemDataStr;
        } else {
          // A newer server snapshot is not evidence that local run/history backups are invalid.
          console.info("[SYSTEM_CACHE_OLDER] Keeping local backup; using server system data");
        }
      }

      if (isBeta || isDev) {
        try {
          console.debug(
            GameData.parseSystemData(
              JSON.stringify(systemData, (_, v: any) => (typeof v === "bigint" ? v.toString() : v)),
            ),
          );
        } catch (err) {
          console.debug("Attempt to log system data failed:", err);
        }
      }

      if (!this.systemLoadBlocked) {
        localStorage.setItem(`data_${loggedInUser?.username}`, encrypt(systemDataStr, bypassLogin));
      }

      const lsItemKey = `runHistoryData_${loggedInUser?.username}`;

      const lsItem = localStorage.getItem(lsItemKey);

      if (!lsItem) {
        localStorage.setItem(lsItemKey, "");
      }

      this.initParsedSystem(systemData);
      void this.restoreGenesisClearFromHistory().then(
        () => resolve(true),
        error => {
          console.warn("[GENESIS_FACILITIES_HISTORY_UNAVAILABLE]", error);
          resolve(true);
        },
      );
    } catch (err) {
      this.systemLoadBlocked = true;
      console.error(err);
      resolve(false);
    }

    return promise;
  }

  /**
   * Retrieves current run history data, organized by time stamp.
   * At the moment, only retrievable from locale cache
   */
  // TODO: save run history data to server?
  async getRunHistoryData(): Promise<RunHistoryData> {
    const lsItemKey = `runHistoryData_${loggedInUser?.username}`;
    const lsItem = localStorage.getItem(lsItemKey);
    if (lsItem) {
      const cachedResponse = lsItem;
      if (cachedResponse) {
        const runHistory: RunHistoryData = JSON.parse(decrypt(cachedResponse, bypassLogin));
        return runHistory;
      }
      return {};
    }
    localStorage.setItem(`runHistoryData_${loggedInUser?.username}`, "");
    return {};
  }

  /**
   * Saves a new entry to Run History
   * @param runEntry: most recent SessionSaveData of the run
   * @param isVictory: result of the run
   * Arbitrary limit of 25 runs per player - Will delete runs, starting with the oldest one, if needed
   */
  // TODO: save run history data to server?
  async saveRunHistory(runEntry: SessionSaveData, isVictory: boolean): Promise<boolean> {
    const runHistoryData = await this.getRunHistoryData();
    // runHistoryData should always return run history or {} empty object
    let timestamps = Object.keys(runHistoryData).map(Number);

    // Arbitrary limit of 25 entries per user --> Can increase or decrease
    while (timestamps.length >= RUN_HISTORY_LIMIT) {
      const oldestTimestamp = Math.min.apply(Math, timestamps).toString();
      delete runHistoryData[oldestTimestamp];
      timestamps = Object.keys(runHistoryData).map(Number);
    }

    const timestamp = runEntry.timestamp.toString();
    runHistoryData[timestamp] = {
      entry: runEntry,
      isVictory,
      isFavorite: false,
    };
    localStorage.setItem(
      `runHistoryData_${loggedInUser?.username}`,
      encrypt(JSON.stringify(runHistoryData), bypassLogin),
    );
    return true;
  }

  static parseSystemData(dataStr: string): SystemSaveData {
    return JSON.parse(dataStr, (k: string, v: any) => {
      if (k === "gameStats") {
        return new GameStats(v);
      }
      if (k === "eggs") {
        const ret: EggData[] = [];
        if (v === null) {
          v = [];
        }
        for (const e of v) {
          ret.push(new EggData(e));
        }
        return ret;
      }
      if (k === "ribbons") {
        return RibbonData.fromJSON(v);
      }

      return k.endsWith("Attr") && !["natureAttr", "abilityAttr", "passiveAttr"].includes(k) ? BigInt(v ?? 0) : v;
    }) as SystemSaveData;
  }

  convertSystemDataStr(dataStr: string, shorten = false): string {
    if (!shorten) {
      // Account for past key oversight
      dataStr = dataStr.replace(/\$pAttr/g, "$pa");
    }
    dataStr = dataStr.replace(/"trainerId":\d+/g, `"trainerId":${this.trainerId}`);
    dataStr = dataStr.replace(/"secretId":\d+/g, `"secretId":${this.secretId}`);
    const fromKeys = shorten ? Object.keys(systemShortKeys) : Object.values(systemShortKeys);
    const toKeys = shorten ? Object.values(systemShortKeys) : Object.keys(systemShortKeys);
    for (const k in fromKeys) {
      dataStr = dataStr.replace(new RegExp(`${fromKeys[k].replace("$", "\\$")}`, "g"), toKeys[k]);
    }

    return dataStr;
  }

  public async verify(): Promise<boolean> {
    if (bypassLogin) {
      return true;
    }

    const systemData = await pokerogueApi.savedata.system.verify({
      clientSessionId,
    });

    if (systemData) {
      globalScene.phaseManager.clearPhaseQueue();
      globalScene.phaseManager.unshiftNew("ReloadSessionPhase", JSON.stringify(systemData));
      this.clearLocalData();
      return false;
    }

    return true;
  }

  public clearLocalData(): void {
    if (bypassLogin) {
      return;
    }
    localStorage.removeItem(`data_${loggedInUser?.username}`);
    for (let s = 0; s < 5; s++) {
      localStorage.removeItem(`sessionData${s ? s : ""}_${loggedInUser?.username}`);
    }
  }

  /**
   * Saves a setting to localStorage
   * @param setting string ideally of SettingKeys
   * @param valueIndex index of the setting's option
   * @returns true
   */
  public saveSetting(setting: string, valueIndex: number): boolean {
    let settings: object = {};
    if (localStorage.hasOwnProperty("settings")) {
      settings = JSON.parse(localStorage.getItem("settings")!); // TODO: is this bang correct?
    }

    setSetting(setting, valueIndex);

    settings[setting] = valueIndex;
    settings["gameVersion"] = globalScene.game.config.gameVersion;

    localStorage.setItem("settings", JSON.stringify(settings));

    return true;
  }

  /**
   * Saves the mapping configurations for a specified device.
   *
   * @param deviceName - The name of the device for which the configurations are being saved.
   * @param config - The configuration object containing custom mapping details.
   * @returns `true` if the configurations are successfully saved.
   */
  public saveMappingConfigs(deviceName: string, config): boolean {
    const key = deviceName.toLowerCase(); // Convert the gamepad name to lowercase to use as a key
    let mappingConfigs: object = {}; // Initialize an empty object to hold the mapping configurations
    if (localStorage.hasOwnProperty("mappingConfigs")) {
      // Check if 'mappingConfigs' exists in localStorage
      mappingConfigs = JSON.parse(localStorage.getItem("mappingConfigs")!); // TODO: is this bang correct?
    } // Parse the existing 'mappingConfigs' from localStorage
    if (!mappingConfigs[key]) {
      mappingConfigs[key] = {};
    } // If there is no configuration for the given key, create an empty object for it
    mappingConfigs[key].custom = config.custom; // Assign the custom configuration to the mapping configuration for the given key
    localStorage.setItem("mappingConfigs", JSON.stringify(mappingConfigs)); // Save the updated mapping configurations back to localStorage
    return true; // Return true to indicate the operation was successful
  }

  /**
   * Loads the mapping configurations from localStorage and injects them into the input controller.
   *
   * @returns `true` if the configurations are successfully loaded and injected; `false` if no configurations are found in localStorage.
   *
   * @remarks
   * This method checks if the 'mappingConfigs' entry exists in localStorage. If it does not exist, the method returns `false`.
   * If 'mappingConfigs' exists, it parses the configurations and injects each configuration into the input controller
   * for the corresponding gamepad or device key. The method then returns `true` to indicate success.
   */
  public loadMappingConfigs(): boolean {
    if (!localStorage.hasOwnProperty("mappingConfigs")) {
      // Check if 'mappingConfigs' exists in localStorage
      return false;
    } // If 'mappingConfigs' does not exist, return false

    const mappingConfigs = JSON.parse(localStorage.getItem("mappingConfigs")!); // Parse the existing 'mappingConfigs' from localStorage // TODO: is this bang correct?

    for (const key of Object.keys(mappingConfigs)) {
      // Iterate over the keys of the mapping configurations
      globalScene.inputController.injectConfig(key, mappingConfigs[key]);
    } // Inject each configuration into the input controller for the corresponding key

    return true; // Return true to indicate the operation was successful
  }

  public resetMappingToFactory(): boolean {
    if (!localStorage.hasOwnProperty("mappingConfigs")) {
      // Check if 'mappingConfigs' exists in localStorage
      return false;
    } // If 'mappingConfigs' does not exist, return false
    localStorage.removeItem("mappingConfigs");
    globalScene.inputController.resetConfigs();
    return true; // TODO: is `true` the correct return value?
  }

  /**
   * Saves a gamepad setting to localStorage.
   *
   * @param setting - The gamepad setting to save.
   * @param valueIndex - The index of the value to set for the gamepad setting.
   * @returns `true` if the setting is successfully saved.
   *
   * @remarks
   * This method initializes an empty object for gamepad settings if none exist in localStorage.
   * It then updates the setting in the current scene and iterates over the default gamepad settings
   * to update the specified setting with the new value. Finally, it saves the updated settings back
   * to localStorage and returns `true` to indicate success.
   */
  public saveControlSetting(
    device: Device,
    localStoragePropertyName: string,
    setting: SettingGamepad | SettingKeyboard,
    settingDefaults,
    valueIndex: number,
  ): boolean {
    let settingsControls: object = {}; // Initialize an empty object to hold the gamepad settings

    if (localStorage.hasOwnProperty(localStoragePropertyName)) {
      // Check if 'settingsControls' exists in localStorage
      settingsControls = JSON.parse(localStorage.getItem(localStoragePropertyName)!); // Parse the existing 'settingsControls' from localStorage // TODO: is this bang correct?
    }

    if (device === Device.GAMEPAD) {
      setSettingGamepad(setting as SettingGamepad, valueIndex);
    } else if (device === Device.KEYBOARD) {
      setSettingKeyboard(setting as SettingKeyboard, valueIndex);
    }

    Object.keys(settingDefaults).forEach(s => {
      // Iterate over the default gamepad settings
      if (s === setting) {
        // If the current setting matches, update its value
        settingsControls[s] = valueIndex;
      }
    });

    localStorage.setItem(localStoragePropertyName, JSON.stringify(settingsControls)); // Save the updated gamepad settings back to localStorage

    return true; // Return true to indicate the operation was successful
  }

  /**
   * Loads Settings from local storage if available
   * @returns true if succesful, false if not
   */
  private loadSettings(): boolean {
    resetSettings();

    if (!localStorage.hasOwnProperty("settings")) {
      return false;
    }

    const settings = JSON.parse(localStorage.getItem("settings")!); // TODO: is this bang correct?

    applySettingsVersionMigration(settings);

    for (const setting of Object.keys(settings)) {
      setSetting(setting, settings[setting]);
    }

    return true; // TODO: is `true` the correct return value?
  }

  private loadGamepadSettings(): void {
    Object.values(SettingGamepad).forEach(setting => {
      setSettingGamepad(setting, settingGamepadDefaults[setting]);
    });

    if (!localStorage.hasOwnProperty("settingsGamepad")) {
      return;
    }
    const settingsGamepad = JSON.parse(localStorage.getItem("settingsGamepad")!); // TODO: is this bang correct?

    for (const setting of Object.keys(settingsGamepad)) {
      setSettingGamepad(setting as SettingGamepad, settingsGamepad[setting]);
    }
  }

  /**
   * Save the specified tutorial as having the specified completion status.
   * @param tutorial - The {@linkcode Tutorial} whose completion status is being saved
   * @param status - The completion status to set
   */
  public saveTutorialFlag(tutorial: Tutorial, status: boolean): void {
    // Grab the prior save data tutorial
    const saveDataKey = getDataTypeKey(GameDataType.TUTORIALS);
    const tutorials: TutorialFlags = localStorage.hasOwnProperty(saveDataKey)
      ? JSON.parse(localStorage.getItem(saveDataKey)!)
      : {};

    // TODO: We shouldn't be storing this like that
    for (const key of Object.values(Tutorial)) {
      if (key === tutorial) {
        tutorials[key] = status;
      } else {
        tutorials[key] ??= false;
      }
    }

    localStorage.setItem(saveDataKey, JSON.stringify(tutorials));
  }

  public getTutorialFlags(): TutorialFlags {
    const key = getDataTypeKey(GameDataType.TUTORIALS);

    const ret = {} as TutorialFlags;

    // 기존 및 히든에픽 튜토리얼 항목 초기화
    for (const tutorial of Object.values(Tutorial)) {
      ret[tutorial] = false;
    }

    if (!localStorage.hasOwnProperty(key)) {
      return ret;
    }

    const tutorials = JSON.parse(localStorage.getItem(key)!);

    // 저장된 완료 기록 복원
    for (const tutorial of Object.values(Tutorial)) {
      ret[tutorial] = tutorials[tutorial] ?? false;
    }

    return ret;
  }

  public saveSeenDialogue(dialogue: string): boolean {
    const key = getDataTypeKey(GameDataType.SEEN_DIALOGUES);
    const dialogues: object = this.getSeenDialogues();

    dialogues[dialogue] = true;
    localStorage.setItem(key, JSON.stringify(dialogues));
    console.log("Dialogue saved as seen:", dialogue);

    return true;
  }

  public getSeenDialogues(): SeenDialogues {
    const key = getDataTypeKey(GameDataType.SEEN_DIALOGUES);
    const ret: SeenDialogues = {};

    if (!localStorage.hasOwnProperty(key)) {
      return ret;
    }

    const dialogues = JSON.parse(localStorage.getItem(key)!); // TODO: is this bang correct?

    for (const dialogue of Object.keys(dialogues)) {
      ret[dialogue] = dialogues[dialogue];
    }

    return ret;
  }

  public getSessionSaveData(): SessionSaveData {
    const kecleonShopSaveData = kecleonShopManager.getSaveData();

    console.log("[SAVE_SESSION_KECLEON]", {
      wave: globalScene.currentBattle.waveIndex,
      kecleonShop: kecleonShopSaveData,
    });

    let saveBattleType = globalScene.currentBattle.battleType;

    const currentWave = globalScene.currentBattle.waveIndex;

    const isMysteryTimeBattle = mysteryTimeManager.isActive() && mysteryTimeManager.isMysteryTimeWave(currentWave);

    // 미스터리타임은 항상 야생전 형식으로 저장한다.
    // 원래 해당 층이 트레이너층/고정전투층이어도
    // 미스터리타임 전투가 우선한다.
    if (isMysteryTimeBattle) {
      if (saveBattleType !== BattleType.WILD) {
        console.warn("[SAVE_MYSTERY_TIME_BATTLE_TYPE_FIXED]", {
          wave: currentWave,
          before: saveBattleType,
          after: BattleType.WILD,
          trainer: !!globalScene.currentBattle.trainer,
          boss: mysteryTimeManager.shouldSpawnBoss(currentWave),
        });
      }

      saveBattleType = BattleType.WILD;
    }

    // 비정상 세이브 최종 방어
    if (saveBattleType === BattleType.TRAINER && !globalScene.currentBattle.trainer) {
      console.warn("[SAVE_INVALID_TRAINER_BATTLE_FIXED]", {
        wave: currentWave,
        battleType: saveBattleType,
        mysteryTime: mysteryTimeManager.isActive(),
      });

      saveBattleType = BattleType.WILD;
    }

    return {
      seed: globalScene.seed,
      playTime: globalScene.sessionPlayTime,
      gameMode: globalScene.gameMode.modeId,
      difficulty: globalScene.gameMode.difficulty,
      adaptiveStarterBst: globalScene.gameMode.adaptiveStarterBst,
      extremeRun:
        globalScene.gameMode.difficulty === GameDifficulty.EXTREME
          ? structuredClone(globalScene.gameMode.extremeRun ?? { choices: {}, badges: [] })
          : undefined,
      extremeRematchCount:
        globalScene.gameMode.difficulty === GameDifficulty.EXTREME
          ? globalScene.gameMode.extremeRematchCount
          : undefined,
      party: globalScene.getPlayerParty().map(p => new PokemonData(p)),
      enemyParty: globalScene.getEnemyParty().map(p => new PokemonData(p)),
      // 어나더 400층 연속전 전용: 적 포켓몬 데이터와 단계 번호를 함께 저장한다.
      another400Stage:
        globalScene.gameMode.modeId === GameModes.ANOTHER && globalScene.currentBattle.waveIndex === 400
          ? globalScene.another400Stage
          : undefined,
      modifiers: globalScene.findModifiers(() => true).map(m => new PersistentModifierData(m, true)),
      enemyModifiers: globalScene.findModifiers(() => true, false).map(m => new PersistentModifierData(m, false)),
      arena: new ArenaData(globalScene.arena),
      pokeballCounts: globalScene.pokeballCounts,
      money: Math.floor(globalScene.money),
      score: globalScene.score,
      waveIndex: globalScene.currentBattle.waveIndex,
      battleType: saveBattleType,

      trainer:
        saveBattleType === BattleType.TRAINER && globalScene.currentBattle.trainer
          ? new TrainerData(globalScene.currentBattle.trainer)
          : null,
      trainerStrategy: trainerStrategyManager.exportSaveData(),
      trainerCardData: trainerCardManager.exportSaveData(),
      gameVersion: globalScene.game.config.gameVersion,
      timestamp: Date.now(),
      challenges: globalScene.gameMode.challenges.map(c => new ChallengeData(c)),
      mysteryEncounterType: globalScene.currentBattle.mysteryEncounter?.encounterType ?? -1,
      mysteryEncounterSaveData: globalScene.mysteryEncounterSaveData,
      playerFaints: globalScene.arena.playerFaints,
      runStorageItems: this.runStorageItems,

      kecleonShop: kecleonShopManager.getSaveData(),

      monsterHouse: monsterHouseManager.isActive() ? monsterHouseManager.getSaveData() : undefined,
      mysteryTime: mysteryTimeManager.getSaveData(),
      trapSession: exportTrapSession(),
    } as SessionSaveData;
  }

  async getSession(slotId: number): Promise<SessionSaveData | null> {
    if (slotId < 0) {
      return null;
    }

    const cacheKey = `sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`;
    const cached = localStorage.getItem(cacheKey);

    // For online accounts, fetch the authoritative session first. A cached
    // session may predate progress made on another device.
    if (!bypassLogin) {
      try {
        const response = await pokerogueApi.savedata.session.get({ slot: slotId, clientSessionId });
        if (typeof response === "string" && response.startsWith("{")) {
          // Inspect the wire value before session migrations can default it.
          const rawRemoteDifficulty: unknown = JSON.parse(response).difficulty;
          const session = this.parseSessionData(response) as SessionSaveData & { adaptiveStarterBst?: unknown };

          // Some servers return a session without Hidden Epic's custom fields.
          // Only recover these fields from LOCAL storage when both records refer
          // to exactly the same run (seed + game mode). Never carry them into
          // a new run or a different saved slot.
          // A server-side save can occasionally omit the opponent party even
          // while a correct copy still exists in the local cache. Restore only
          // the SAME slot, run, mode and wave. Never substitute a random enemy
          // or pull an enemy from another encounter.
          if (
            cached
            && (!isSessionDifficulty(rawRemoteDifficulty)
              || rawRemoteDifficulty === GameDifficulty.NORMAL
              || !session.trainerStrategy
              || !session.trainerCardData
              || !session.kecleonShop
              || (session.kecleonShop.active && !session.kecleonShop.items?.length)
              || session.enemyParty?.length === 0
              || session.monsterHouse == null
              || session.adaptiveStarterBst == null)
          ) {
            try {
              const localPayload = decrypt(cached, bypassLogin);
              const rawLocalDifficulty: unknown = JSON.parse(localPayload).difficulty;
              const localSession = this.parseSessionData(localPayload) as SessionSaveData & { adaptiveStarterBst?: unknown };
              const recoveredDifficulty = recoverCheckpointDifficulty(
                session, localSession, rawRemoteDifficulty, rawLocalDifficulty,
              );
              if (recoveredDifficulty !== undefined) {
                session.difficulty = recoveredDifficulty;
                // Restore only missing EXTREME state from this exact checkpoint.
                if (recoveredDifficulty === GameDifficulty.EXTREME) {
                  session.extremeRun ??= localSession.extremeRun;
                  session.extremeRematchCount ??= localSession.extremeRematchCount;
                }
                console.warn("[SESSION_DIFFICULTY_RECOVERED_FROM_LOCAL]", {
                  slotId, wave: session.waveIndex,
                  remoteDifficulty: rawRemoteDifficulty,
                  difficulty: recoveredDifficulty,
                });
              }
              const sameRun =
                typeof session.seed === "string"
                && session.seed.length > 0
                && session.seed === localSession.seed
                && session.gameMode === localSession.gameMode;

              if (sameRun) {
                // Some online server versions may omit this optional field.
                // Restore only the same run and never override an explicit zero.
                if (session.adaptiveStarterBst == null
                  && typeof localSession.adaptiveStarterBst === "number"
                  && Number.isFinite(localSession.adaptiveStarterBst)
                  && session.difficulty === localSession.difficulty) {
                  session.adaptiveStarterBst = localSession.adaptiveStarterBst;
                }
                if (
                  Array.isArray(session.enemyParty)
                  && session.enemyParty.length === 0
                  && Array.isArray(localSession.enemyParty)
                  && localSession.enemyParty.length > 0
                  && localSession.waveIndex === session.waveIndex
                  && session.battleType === localSession.battleType
                ) {
                  session.enemyParty = localSession.enemyParty;
                  console.warn("[SESSION_WILD_ENEMY_RECOVERED_FROM_LOCAL]", {
                    slotId,
                    wave: session.waveIndex,
                    enemyCount: localSession.enemyParty.length,
                    species: localSession.enemyParty.map(p => p.species),
                  });
                }
                // Hidden Epic 소굴 정보가 서버에서 누락된 경우에만 같은 런/층의
                // 로컬 캐시로 복구한다. 명시적으로 비활성화된 소굴은 되살리지 않는다.
                // 적 목록의 개체 ID가 다르면 다른 전투일 수 있으므로 복구하지 않는다.
                if (
                  session.monsterHouse == null
                  && localSession.monsterHouse?.active === true
                  && localSession.monsterHouse.waveIndex === session.waveIndex
                  && localSession.waveIndex === session.waveIndex
                  && session.battleType === localSession.battleType
                  && Array.isArray(session.enemyParty)
                  && Array.isArray(localSession.enemyParty)
                  && session.enemyParty.length > 0
                  && session.enemyParty.length === localSession.enemyParty.length
                  && session.enemyParty.every(
                    (enemy, i) =>
                      enemy?.id != null
                      && enemy.id === localSession.enemyParty[i]?.id
                      && enemy.species === localSession.enemyParty[i]?.species,
                  )
                ) {
                  session.monsterHouse = localSession.monsterHouse;
                  console.warn("[MONSTER_HOUSE_SESSION_LOCAL_RECOVERY]", {
                    slotId,
                    wave: session.waveIndex,
                    enemyCount: session.enemyParty.length,
                  });
                }
                if (!session.trainerStrategy && localSession.trainerStrategy) {
                  session.trainerStrategy = localSession.trainerStrategy;
                }
                if (!session.trainerCardData && localSession.trainerCardData) {
                  session.trainerCardData = localSession.trainerCardData;
                }
                if (
                  (!session.kecleonShop || (session.kecleonShop.active && !session.kecleonShop.items?.length))
                  && localSession.kecleonShop
                  && localSession.kecleonShop.items?.length
                  && localSession.waveIndex === session.waveIndex
                ) {
                  session.kecleonShop = localSession.kecleonShop;
                  console.info("[KECLEON_SESSION_LOCAL_RECOVERY]", {
                    slotId,
                    wave: session.waveIndex,
                  });
                }
                if (session.trainerStrategy || session.trainerCardData || session.kecleonShop) {
                  console.info("[TRAINER_SESSION_LOCAL_RECOVERY]", {
                    slotId,
                    strategy: !!session.trainerStrategy,
                    cards: !!session.trainerCardData,
                  });
                }
              }
            } catch (error) {
              console.warn("[TRAINER_SESSION_LOCAL_RECOVERY_FAILED]", { slotId, error });
            }
          }

          if (!isSessionDifficulty(rawRemoteDifficulty)
            && (!isSessionDifficulty(session.difficulty) || session.difficulty === GameDifficulty.NORMAL)) {
            console.warn("[SESSION_DIFFICULTY_MISSING]", {
              slotId, wave: session.waveIndex, remoteDifficulty: rawRemoteDifficulty,
            });
          }
          // Cache the merged record, not the server's stripped version.
          localStorage.setItem(cacheKey, encrypt(JSON.stringify(session), bypassLogin));
          return session;
        }
        // If the server says this slot is genuinely empty, do not resurrect
        // an old local save. Unexpected failures retain the local fallback.
        if (String(response) === "404") {
          localStorage.removeItem(cacheKey);
          return null;
        }
        console.warn("[SESSION_REMOTE_FETCH_FAILED]", { slotId, response });
      } catch (error) {
        console.warn("[SESSION_REMOTE_FETCH_FAILED]", { slotId, error });
      }
    }

    if (!cached) {
      return null;
    }
    try {
      return this.parseSessionData(decrypt(cached, bypassLogin));
    } catch (error) {
      console.error("[SESSION_CACHE_PARSE_FAILED]", { slotId, error });
      return null;
    }
  }

  async renameSession(slotId: number, newName: string): Promise<boolean> {
    if (slotId < 0) {
      return false;
    }
    if (newName === "") {
      return true;
    }
    const sessionData: SessionSaveData | null = await this.getSession(slotId);

    if (!sessionData) {
      return false;
    }

    sessionData.name = newName;
    // update timestamp by 1 to ensure the session is saved
    sessionData.timestamp += 1;
    const updatedDataStr = JSON.stringify(sessionData);
    const encrypted = encrypt(updatedDataStr, bypassLogin);
    const secretId = this.secretId;
    const trainerId = this.trainerId;

    if (bypassLogin) {
      localStorage.setItem(
        `sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`,
        encrypt(updatedDataStr, bypassLogin),
      );
      return true;
    }

    const response = await pokerogueApi.savedata.session.update(
      { slot: slotId, trainerId, secretId, clientSessionId },
      updatedDataStr,
    );

    if (response) {
      return false;
    }
    localStorage.setItem(`sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`, encrypted);
    const success = await updateUserInfo();
    return !(success !== null && !success);
  }

  async loadSession(slotId: number, sessionData?: SessionSaveData): Promise<boolean> {
    const { promise, resolve, reject } = Promise.withResolvers<boolean>();
    try {
      const initSessionFromData = (fromSession: SessionSaveData) => {
        resetTrapRunState();
        if (isBeta || isDev) {
          try {
            console.debug(
              this.parseSessionData(
                JSON.stringify(fromSession, (_, v: any) => (typeof v === "bigint" ? v.toString() : v)),
              ),
            );
          } catch (err) {
            console.debug("Attempt to log session data failed:", err);
          }
        }

        // ========================================
        // 트레이닝 전략 세션 복구
        // ========================================
        trainerStrategyManager.importSaveData(
          fromSession.trainerStrategy,
          fromSession.waveIndex,
          fromSession.gameMode ?? GameModes.CLASSIC,
        );

        // Restore exactly this session's card ownership and equipment.
        // Never merge with cards from another run or an account-wide cache.
        trainerCardManager.importSaveData(fromSession.trainerCardData);
        console.log("[LOAD_TRAINER_CARDS]", trainerCardManager.exportSaveData());

        console.log("[LOAD_TRAINER_STRATEGY]", {
          wave: fromSession.waveIndex,
          strategy: fromSession.trainerStrategy,
        });

        this.runStorageItems = Array.isArray(fromSession.runStorageItems)
          ? fromSession.runStorageItems
              .filter(item => item && typeof item.itemId === "string" && typeof item.quantity === "number")
              .map(item => ({
                itemId: item.itemId,
                quantity: Math.max(0, Math.floor(item.quantity)),
              }))
              .filter(item => item.quantity > 0)
          : [];
        console.log("[LOAD_SESSION_KECLEON_RAW]", {
          wave: fromSession.waveIndex,
          kecleonShop: fromSession.kecleonShop,
        });
        globalScene.gameMode = getGameMode(fromSession.gameMode ?? GameModes.CLASSIC);
        // Legacy runs deliberately remain at the original difficulty. Never
        // recalculate from the current party, which may already have evolved.
        const adaptive = fromSession as SessionSaveData & { adaptiveStarterBst?: unknown };
        globalScene.gameMode.setAdaptiveStarterBst(adaptive.adaptiveStarterBst);
        const genesisParty =
          globalScene.gameMode.modeId === GameModes.GENESIS ? getGenesisBattleParty(fromSession.waveIndex) : undefined;
        // 저장된 난이도 복원
        // 구버전 세이브에는 난이도 정보가 없으므로
        // 기존 전투 밸런스인 NORMAL로 처리
        const savedDifficulty = isSessionDifficulty(fromSession.difficulty)
          ? fromSession.difficulty
          : GameDifficulty.NORMAL;

        globalScene.gameMode.setDifficulty(savedDifficulty);
        if (globalScene.gameMode.difficulty === GameDifficulty.EXTREME) {
          const saved = fromSession.extremeRun;
          globalScene.gameMode.extremeRun = {
            choices: saved?.choices && typeof saved.choices === "object" ? structuredClone(saved.choices) : {},
            badges: Array.isArray(saved?.badges) ? [...saved.badges] : [],
            kecleonMisses: saved?.kecleonMisses,
            kecleonRollWave: saved?.kecleonRollWave,
          };
          globalScene.gameMode.extremeRematchCount = Math.max(0, Math.floor(fromSession.extremeRematchCount ?? 0));
        }

        console.log("[DIFFICULTY_LOADED]", {
          gameMode: globalScene.gameMode.modeId,
          rawSavedDifficulty: fromSession.difficulty,
          requestedDifficulty: savedDifficulty,
          difficulty: globalScene.gameMode.difficulty,
          expMultiplier: globalScene.gameMode.getPlayerExpMultiplier(),
        });
        if (fromSession.challenges) {
          globalScene.gameMode.challenges = fromSession.challenges.map(c => c.toChallenge());
        }

        globalScene.setSeed(fromSession.seed || globalScene.game.config.seed[0]);
        globalScene.resetSeed();

        const savedWave = fromSession.waveIndex;
        const savedShop = fromSession.kecleonShop;
        const savedTime = fromSession.mysteryTime;
        const savedHouse = fromSession.monsterHouse;
        const savedRaidHere = !!savedShop?.theftBattleActive
          && savedWave >= (savedShop.theftStartWave ?? Infinity) && savedWave <= (savedShop.theftEndWave ?? -Infinity);
        const savedShopHere = !!savedShop?.active && savedShop.generatedWave === savedWave;
        const savedTimeHere = !!savedTime?.active && savedTime.startWave !== null && savedTime.endWave !== null
          && savedWave >= savedTime.startWave && savedWave <= savedTime.endWave;
        const savedHouseHere = !!savedHouse?.active && savedHouse.waveIndex === savedWave;

        kecleonShopManager.loadSaveData(genesisParty ? undefined : savedShop);
        kecleonShopManager.enforceProtectedWaves(savedWave);
        if (savedTime && !genesisParty) {
          mysteryTimeManager.restore(savedTime);
          mysteryTimeManager.enforceProtectedWaves(savedWave);
        } else {
          mysteryTimeManager.reset();
        }

        // An old save can contain a side-event enemy party instead of the protected
        // story battle. Keep the player state and rebuild only this invalid enemy
        // encounter, without granting victory, loot or advancing the wave.
        const rebuildProtectedSideEvent =
          (savedRaidHere && !kecleonShopManager.isTheftChaseWave(savedWave))
          || (savedTimeHere && !mysteryTimeManager.isMysteryTimeWave(savedWave))
          || ((savedShopHere || savedHouseHere) && isNewShopOrHouseBlocked(savedWave));
        if (rebuildProtectedSideEvent) {
          kecleonShopManager.finishTheftChase();
          kecleonShopManager.clearShop();
          mysteryTimeManager.reset();
          monsterHouseManager.reset();
          console.warn("[PROTECTED_SIDE_EVENT_REBUILD]", { wave: savedWave });
        }

        if (genesisParty && !rebuildProtectedSideEvent) {
          const expectedType = genesisParty.length === 1 ? BattleType.WILD : BattleType.TRAINER;
          if (
            fromSession.battleType !== expectedType
            || (expectedType === BattleType.TRAINER && !fromSession.trainer)
            || !matchesGenesisSavedParty(savedWave, fromSession.enemyParty.map(p => p.mysteryMonsterId))
          ) {
            throw new Error(`[GENESIS_INVALID_STORY_SAVE] ${savedWave}`);
          }
        }

        console.log("Seed:", globalScene.seed);

        globalScene.sessionPlayTime = fromSession.playTime || 0;
        globalScene.lastSavePlayTime = 0;

        const loadPokemonAssets: Promise<void>[] = [];

        const party = globalScene.getPlayerParty();
        party.splice(0, party.length);

        for (const p of fromSession.party) {
          const pokemon = p.toPokemon() as PlayerPokemon;

          const invalidMoves = pokemon.getMoveset().filter(m => MoveId[m.moveId] === undefined);

          if (invalidMoves.length > 0) {
            console.error("[INVALID_SAVED_PLAYER_MOVE]", {
              pokemon: pokemon.name,
              pokemonId: pokemon.id,
              moves: invalidMoves.map(m => m.moveId),
              fullMoveset: pokemon.getMoveset().map(m => ({
                id: m.moveId,
                name: MoveId[m.moveId],
              })),
            });
          }

          pokemon.setVisible(false);
          loadPokemonAssets.push(pokemon.loadAssets(false));
          party.push(pokemon);
        }

        Object.keys(globalScene.pokeballCounts).forEach((key: string) => {
          globalScene.pokeballCounts[key] = fromSession.pokeballCounts[key] || 0;
        });
        if (Overrides.POKEBALL_OVERRIDE.active) {
          globalScene.pokeballCounts = Overrides.POKEBALL_OVERRIDE.pokeballs;
        }

        globalScene.money = Math.floor(fromSession.money || 0);
        globalScene.updateMoneyText();

        if (globalScene.money > this.gameStats.highestMoney) {
          this.gameStats.highestMoney = globalScene.money;
        }

        globalScene.score = fromSession.score;
        globalScene.updateScoreText();

        globalScene.mysteryEncounterSaveData = new MysteryEncounterSaveData(fromSession.mysteryEncounterSaveData);

        // 저장된 층수를 사용한다. 이 시점에는 newBattle()이 아직 호출되지 않았다.
        globalScene.newArena(fromSession.arena.biome, fromSession.playerFaints, fromSession.waveIndex);

        let battleType = fromSession.battleType ?? BattleType.WILD;

        const savedMysteryTime = fromSession.mysteryTime;
        const isSavedMysteryTimeWave =
          !rebuildProtectedSideEvent && mysteryTimeManager.isMysteryTimeWave(fromSession.waveIndex);

        // ========================================
        // 미스터리타임 세이브 복구 보정
        // ========================================
        // 미스터리타임 진행 중에는
        // 저장된 원래 층이 트레이너층이었더라도
        // 반드시 야생전으로 복구한다.
        if (isSavedMysteryTimeWave && battleType !== BattleType.WILD) {
          console.warn("[LOAD_MYSTERY_TIME_BATTLE_TYPE_FIXED]", {
            wave: fromSession.waveIndex,
            before: battleType,
            after: BattleType.WILD,
            trainerSaved: !!fromSession.trainer,
            bossAwakened: savedMysteryTime?.bossAwakened ?? false,
          });

          battleType = BattleType.WILD;
        }

        // ========================================
        // 손상된 구버전 세이브 복구
        // ========================================
        // TRAINER인데 trainer 데이터가 없으면
        // newBattle() 내부의 null.toTrainer()가 발생한다.
        if (battleType === BattleType.TRAINER && !fromSession.trainer) {
          console.warn("[LOAD_INVALID_TRAINER_SAVE_FIXED]", {
            wave: fromSession.waveIndex,
            battleType,
            mysteryTime: savedMysteryTime,
          });

          battleType = BattleType.WILD;
        }

        console.log("[SAVED_TRAINER_CHECK]", {
          wave: fromSession.waveIndex,
          biome: fromSession.arena.biome,
          savedTrainerType: fromSession.trainer?.trainerType,
          savedTrainerVariant: fromSession.trainer?.variant,
          restoredConfigName: fromSession.trainer ? trainerConfigs[fromSession.trainer.trainerType]?.name : null,
        });

        const trainerConfig =
          battleType === BattleType.TRAINER && fromSession.trainer
            ? trainerConfigs[fromSession.trainer.trainerType]
            : null;

        const mysteryEncounterType =
          fromSession.mysteryEncounterType !== -1 ? fromSession.mysteryEncounterType : undefined;

        const isMonsterHouseLoad = !rebuildProtectedSideEvent && !genesisParty && !!fromSession.monsterHouse?.active;

        // 디 아더 300층의 레쿠쟈 전투에서 재접속한 경우에는
        // 저장된 레쿠쟈 1마리 대신 피아나의 원래 트레이너 파티를 다시 만든다.
        // 일반 300층 피아나 세이브와 다른 모드에는 영향을 주지 않는다.
        const restartTheOther300Zinnia =
          globalScene.gameMode.modeId === GameModes.THEOTHER
          && fromSession.waveIndex === 300
          && battleType === BattleType.WILD
          && !fromSession.trainer;

        if (restartTheOther300Zinnia) {
          battleType = BattleType.TRAINER;
          globalScene.theOther300Stage = 0;
          console.log("[THEOTHER_300_RESTORE_ZINNIA_PARTY]", {
            savedEnemies: fromSession.enemyParty.length,
            savedBattleType: fromSession.battleType,
          });
        }

        const isDoubleBattle = restartTheOther300Zinnia
          ? false
          : battleType === BattleType.TRAINER
            ? !!(trainerConfig?.doubleOnly || fromSession.trainer?.variant === TrainerVariant.DOUBLE)
            : !isMonsterHouseLoad && fromSession.enemyParty.length > 1;

        const battle = globalScene.newBattle(
          fromSession.waveIndex,
          rebuildProtectedSideEvent ? undefined : restartTheOther300Zinnia ? BattleType.TRAINER : battleType,
          rebuildProtectedSideEvent || restartTheOther300Zinnia ? undefined : (fromSession.trainer ?? undefined),
          rebuildProtectedSideEvent ? undefined : isDoubleBattle,
          rebuildProtectedSideEvent || restartTheOther300Zinnia ? undefined : mysteryEncounterType,
        );

        if (rebuildProtectedSideEvent) {
          (battle as typeof battle & { rebuildProtectedSideEvent?: boolean }).rebuildProtectedSideEvent = true;
        }

        // newBattle()은 어나더 400층 단계를 0으로 초기화한다.
        // 따라서 생성 직후 복원하여 저장된 폼과 기술배치가 다음 페이즈로 유지되게 한다.
        // 구버전 저장(단계 필드 누락)은 네크로즈마의 저장된 폼으로 보완한다.
        if (!rebuildProtectedSideEvent && globalScene.gameMode.modeId === GameModes.ANOTHER && fromSession.waveIndex === 400) {
          const savedEnemy = fromSession.enemyParty.find(p => p.species === SpeciesId.NECROZMA);
          const necrozmaForms = getPokemonSpecies(SpeciesId.NECROZMA).forms;
          const savedFormKey = savedEnemy ? necrozmaForms[savedEnemy.formIndex]?.formKey : undefined;
          const inferredStage: 0 | 1 | 2 =
            savedFormKey === "ultra" ? 2 : savedFormKey === "dusk-mane" || savedFormKey === "dawn-wings" ? 1 : 0;
          const storedStage = fromSession.another400Stage;
          const validStoredStage = storedStage === 0 || storedStage === 1 || storedStage === 2;
          // 저장된 적의 폼을 우선한다. 단계와 실제 적이 어긋나면 폼에 맞게 복원해야 한다.
          globalScene.another400Stage =
            savedEnemy && savedFormKey !== undefined ? inferredStage : validStoredStage ? storedStage : 0;
          console.log("[ANOTHER_400_STAGE_RESTORED]", {
            savedStage: storedStage,
            restoredStage: globalScene.another400Stage,
            savedFormKey,
            enemyCount: fromSession.enemyParty.length,
          });
        } else {
          // 기존 모드의 이전 런 단계가 새 런에 남지 않도록 정리한다.
          globalScene.another400Stage = 0;
        }

        // 레쿠쟈의 레벨 배열([1마리])로 피아나의 파티 레벨 배열을 덮어쓰지 않는다.
        // newBattle()에서 피아나 설정의 getPartyLevels()를 사용해 전원 생성됨.
        if (!restartTheOther300Zinnia && !rebuildProtectedSideEvent) {
          const savedEnemyLevels = fromSession.enemyParty.map(p => p.level);
          // When an older/incomplete save was written between waves, enemyParty can
          // be empty even though the newly constructed ordinary wild battle already
          // has valid enemy levels. Do not overwrite those levels with [].
          const canRecoverEmptyWildParty =
            savedEnemyLevels.length === 0
            && battleType === BattleType.WILD
            && !isMonsterHouseLoad
            && !battle.isBattleMysteryEncounter()
            && !mysteryTimeManager.isMysteryTimeWave(fromSession.waveIndex)
            && !kecleonShopManager.isTheftBattleActive()
            && !restartTheOther300Zinnia;

          if (canRecoverEmptyWildParty && (battle.enemyLevels?.length ?? 0) > 0) {
            console.warn("[LOAD_SESSION_REGENERATE_WILD_ENEMY_LEVELS]", {
              wave: fromSession.waveIndex,
              recoveredLevels: [...(battle.enemyLevels ?? [])],
            });
            // EncounterPhase handles enemy creation when loaded data has no enemy.
          } else {
            battle.enemyLevels = savedEnemyLevels;
            if (canRecoverEmptyWildParty) {
              console.error("[LOAD_SESSION_WILD_ENEMY_LEVELS_UNAVAILABLE]", {
                wave: fromSession.waveIndex,
              });
            }
          }
        }

        console.log("[LOAD_SESSION_BATTLE_MODE]", {
          wave: fromSession.waveIndex,
          battleType,
          enemyPartyLength: fromSession.enemyParty.length,
          monsterHouse: isMonsterHouseLoad,
          double: isDoubleBattle,
        });

        kecleonShopManager.regeneratePendingLegacyShop();

        globalScene.arena.init();

        if (rebuildProtectedSideEvent) {
          // EncounterPhase will generate a fresh protected enemy roster and its items.
        } else if (restartTheOther300Zinnia) {
          if (!battle.trainer || !battle.enemyLevels?.length) {
            throw new Error("[THEOTHER_300_RESTORE] 피아나 트레이너 또는 파티 레벨 생성 실패");
          }

          // EncounterPhase의 일반 트레이너 파티 생성 방식과 동일하게 생성한다.
          // 저장된 레쿠쟈 개체/기술/배리어는 가져오지 않는다.
          for (let e = 0; e < battle.enemyLevels.length; e++) {
            const enemyPokemon = battle.trainer.genPartyMember(e);
            battle.enemyParty[e] = enemyPokemon;
            loadPokemonAssets.push(enemyPokemon.loadAssets());
          }
          console.log("[THEOTHER_300_ZINNIA_PARTY_REGENERATED]", {
            expected: battle.enemyLevels.length,
            actual: battle.enemyParty.length,
            species: battle.enemyParty.map(p => p.species?.speciesId),
          });
        } else {
          fromSession.enemyParty.forEach((enemyData, e) => {
            const enemyPokemon = enemyData.toPokemon(
              battleType,
              e,
              fromSession.trainer?.variant === TrainerVariant.DOUBLE,
            ) as EnemyPokemon;

            const invalidMoves = enemyPokemon.getMoveset().filter(m => MoveId[m.moveId] === undefined);

            if (invalidMoves.length > 0) {
              console.error("[INVALID_SAVED_ENEMY_MOVE]", {
                index: e,
                pokemon: enemyPokemon.name,
                pokemonId: enemyPokemon.id,
                species: enemyPokemon.species?.speciesId,
                moves: invalidMoves.map(m => m.moveId),
                fullMoveset: enemyPokemon.getMoveset().map(m => ({
                  id: m.moveId,
                  name: MoveId[m.moveId],
                })),
              });
            }

            battle.enemyParty[e] = enemyPokemon;

            if (battleType === BattleType.WILD) {
              battle.seenEnemyPartyMemberIds.add(enemyPokemon.id);
            }

            loadPokemonAssets.push(enemyPokemon.loadAssets());
          });
        }

        const shouldRestoreMonsterHouse =
          !rebuildProtectedSideEvent
          && !genesisParty
          && !!fromSession.monsterHouse?.active
          && fromSession.monsterHouse.waveIndex === fromSession.waveIndex
          && globalScene.arena.biomeType !== BiomeId.END
          && (fromSession.monsterHouse.totalEnemies
            - fromSession.monsterHouse.defeatedEnemies
            - fromSession.monsterHouse.capturedEnemies
            - (fromSession.monsterHouse.dispersedEnemies ?? 0)
            > 0
            || battle.enemyParty.some(p => p && !p.isFainted()));

        if (shouldRestoreMonsterHouse && fromSession.monsterHouse) {
          monsterHouseManager.restore(fromSession.monsterHouse, battle.enemyParty);
        } else {
          monsterHouseManager.reset();

          console.log("[LOAD_SESSION_MONSTER_HOUSE_SKIP]", {
            currentWave: fromSession.waveIndex,
            savedWave: fromSession.monsterHouse?.waveIndex,
            biome: globalScene.arena.biomeType,
            remaining: fromSession.monsterHouse
              ? fromSession.monsterHouse.totalEnemies
                - fromSession.monsterHouse.defeatedEnemies
                - fromSession.monsterHouse.capturedEnemies
                - (fromSession.monsterHouse.dispersedEnemies ?? 0)
              : null,
          });
        }

        globalScene.arena.weather = fromSession.arena.weather;
        globalScene.arena.eventTarget.dispatchEvent(
          new WeatherChangedEvent(
            WeatherType.NONE,
            globalScene.arena.weather?.weatherType!,
            globalScene.arena.weather?.turnsLeft!,
          ),
        ); // TODO: is this bang correct?

        globalScene.arena.terrain = fromSession.arena.terrain;
        globalScene.arena.eventTarget.dispatchEvent(
          new TerrainChangedEvent(
            TerrainType.NONE,
            globalScene.arena.terrain?.terrainType!,
            globalScene.arena.terrain?.turnsLeft!,
          ),
        ); // TODO: is this bang correct?

        globalScene.arena.playerTerasUsed = fromSession.arena.playerTerasUsed;

        globalScene.arena.tags = fromSession.arena.tags;
        if (globalScene.arena.tags) {
          for (const tag of globalScene.arena.tags) {
            if (tag instanceof EntryHazardTag) {
              const { tagType, side, turnCount, maxDuration, layers, maxLayers } = tag as EntryHazardTag;
              globalScene.arena.eventTarget.dispatchEvent(
                new TagAddedEvent(tagType, side, turnCount, maxDuration, layers, maxLayers),
              );
            } else {
              globalScene.arena.eventTarget.dispatchEvent(
                new TagAddedEvent(tag.tagType, tag.side, tag.turnCount, tag.maxDuration),
              );
            }
          }
        }

        globalScene.arena.positionalTagManager.tags = fromSession.arena.positionalTags.map(tag =>
          loadPositionalTag(tag),
        );

        if (globalScene.modifiers.length > 0) {
          console.warn("Existing modifiers not cleared on session load, deleting...");
          globalScene.modifiers = [];
        }
        // Repair legacy Simple Band stacks without converting duplicates into reward items.
        // Keep one per Pokémon, independently for each side; storage inventory is untouched.
        const normalizeLoadedSimpleBand = (modifier: Modifier.PersistentModifier, player: boolean): boolean => {
          if (!(modifier instanceof Modifier.StatStageChangeBoostModifier)) {
            return true;
          }
          if (modifier.stackCount <= 0 || !Number.isFinite(modifier.stackCount)) {
            return false;
          }
          modifier.stackCount = 1;
          modifier.virtualStackCount = 0;
          return !globalScene.findModifier(existing => modifier.match(existing), player);
        };
        for (const modifierData of fromSession.modifiers) {
          if (
            !modifierData.typeId
            && (modifierData.className === "PokemonExpBoosterModifier"
              || modifierData.className === "ExpBoosterModifier")
          ) {
            const boostPercent =
              modifierData.className === "PokemonExpBoosterModifier"
                ? Number(modifierData.args?.[1])
                : Number(modifierData.args?.[0]);

            if (modifierData.className === "PokemonExpBoosterModifier") {
              modifierData.typeId = boostPercent >= 100 ? "GOLDEN_EGG" : "LUCKY_EGG";
            }

            if (modifierData.className === "ExpBoosterModifier") {
              modifierData.typeId = "GOLDEN_EXP_CHARM";
            }

            console.warn("[LOAD][RECOVER_EXP_MOD]", modifierData.className, modifierData.typeId, modifierData.args);
          }

          const ctor = ModifierClassMap?.[modifierData.className];

          const modifier = modifierData.toModifier(ctor);

          if (!ctor) {
            console.warn("[LOAD][DROP_NO_CTOR]", modifierData.className, modifierData.typeId, modifierData);
          }

          if (modifier && normalizeLoadedSimpleBand(modifier, true)) {
            globalScene.addModifier(modifier, true);
          }
        }
        globalScene.updateModifiers(true);

        // 레쿠쟈 전용 적 도구가 피아나 파티에 넘어가지 않도록 제외한다.
        for (const enemyModifierData of restartTheOther300Zinnia || rebuildProtectedSideEvent ? [] : fromSession.enemyModifiers) {
          const modifier = enemyModifierData.toModifier(Modifier[enemyModifierData.className]);
          if (modifier && normalizeLoadedSimpleBand(modifier, false)) {
            globalScene.addEnemyModifier(modifier, true);
          }
        }

        globalScene.updateModifiers(false);

        Promise.all(loadPokemonAssets)
          .then(async () => {
            if (restartTheOther300Zinnia || rebuildProtectedSideEvent) {
              resetTrapRunState();
            } else {
              await restoreTrapSession(fromSession.trapSession);
            }
            resolve(true);
          })
          .catch(reject);
      };
      if (sessionData) {
        initSessionFromData(sessionData);
      } else {
        this.getSession(slotId)
          .then(data => {
            return data && initSessionFromData(data);
          })
          .catch(err => {
            reject(err);
            return;
          });
      }
    } catch (err) {
      reject(err);
    }

    return promise;
  }

  public savePracticePreset(slot: number, data: PracticePresetData): boolean {
    this.practicePresets ??= [];

    this.practicePresets[slot] = data;

    this.saveSystem();

    return true;
  }

  public getPracticePreset(slot: number): PracticePresetData | null {
    return this.practicePresets?.[slot] ?? null;
  }

  public deletePracticePreset(slot: number): boolean {
    if (!this.practicePresets) {
      return false;
    }

    delete this.practicePresets[slot];

    this.saveSystem();

    return true;
  }

  /**
   * Delete the session data at the given slot when overwriting a save file
   * For deleting the session of a finished run, use {@linkcode tryClearSession}
   * @param slotId the slot to clear
   * @returns Promise with result `true` if the session was deleted successfully, `false` otherwise
   */
  deleteSession(slotId: number): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      if (bypassLogin) {
        localStorage.removeItem(`sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`);
        // 현재 플레이 중인 슬롯을 삭제할 때만 캘리몬 추격 상태를 초기화한다.
        if (globalScene.sessionSlotId === slotId) {
          kecleonShopManager.resetRunState();
        }
        return resolve(true);
      }

      updateUserInfo().then(success => {
        if (success !== null && !success) {
          return resolve(false);
        }
        pokerogueApi.savedata.session.delete({ slot: slotId, clientSessionId }).then(error => {
          if (error) {
            if (error.startsWith("session out of date")) {
              globalScene.phaseManager.clearPhaseQueue();
              globalScene.phaseManager.unshiftNew("ReloadSessionPhase");
            }
            console.error(error);
            resolve(false);
          } else {
            if (loggedInUser) {
              loggedInUser.lastSessionSlot = -1;
            }

            localStorage.removeItem(`sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`);
            if (globalScene.sessionSlotId === slotId) {
              kecleonShopManager.resetRunState();
            }
            resolve(true);
          }
        });
      });
    });
  }

  /* Defines a localStorage item 'daily' to check on clears, offline implementation of savedata/newclear API
  If a GameModes clear other than Daily is checked, newClear = true as usual
  If a Daily mode is cleared, checks if it was already cleared before, based on seed, and returns true only to new daily clear runs */
  offlineNewClear(): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      const sessionData = this.getSessionSaveData();
      const seed = sessionData.seed;
      let daily: string[] = [];

      if (sessionData.gameMode === GameModes.DAILY) {
        if (localStorage.hasOwnProperty("daily")) {
          daily = JSON.parse(atob(localStorage.getItem("daily")!)); // TODO: is this bang correct?
          if (daily.includes(seed)) {
            return resolve(false);
          }
          daily.push(seed);
          localStorage.setItem("daily", btoa(JSON.stringify(daily)));
          return resolve(true);
        }
        daily.push(seed);
        localStorage.setItem("daily", btoa(JSON.stringify(daily)));
        return resolve(true);
      }
      return resolve(true);
    });
  }

  /**
   * Attempt to clear session data after the end of a run
   * After session data is removed, attempt to update user info so the menu updates
   * To delete an unfinished run instead, use {@linkcode deleteSession}
   */
  async tryClearSession(slotId: number): Promise<[success: boolean, newClear: boolean]> {
    let result: [boolean, boolean] = [false, false];

    if (bypassLogin) {
      localStorage.removeItem(`sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`);
      if (globalScene.sessionSlotId === slotId) {
        kecleonShopManager.resetRunState();
      }
      result = [true, true];
    } else {
      const sessionData = this.getSessionSaveData();
      const { trainerId } = this;
      const jsonResponse = await pokerogueApi.savedata.session.clear(
        { slot: slotId, trainerId, clientSessionId },
        sessionData,
      );

      if (!jsonResponse?.error) {
        result = [true, jsonResponse?.success ?? false];
        if (loggedInUser) {
          loggedInUser!.lastSessionSlot = -1;
        }
        localStorage.removeItem(`sessionData${slotId ? slotId : ""}_${loggedInUser?.username}`);
        if (globalScene.sessionSlotId === slotId) {
          kecleonShopManager.resetRunState();
        }
      } else {
        if (jsonResponse?.error?.startsWith("session out of date")) {
          globalScene.phaseManager.clearPhaseQueue();
          globalScene.phaseManager.unshiftNew("ReloadSessionPhase");
        }

        console.error(jsonResponse);
        result = [false, false];
      }
    }

    await updateUserInfo();

    return result;
  }

  parseSessionData(dataStr: string): SessionSaveData {
    // TODO: Add `null`/`undefined` to the corresponding type signatures for this
    // (or prevent them from being null)
    // If the value is able to *not exist*, it should say so in the code
    const sessionData = JSON.parse(dataStr, (k: string, v: any) => {
      // TODO: Move this to occur _after_ migrate scripts (and refactor all non-assignment duties into migrate scripts)
      // This should ideally be just a giant assign block
      switch (k) {
        case "party":
        case "enemyParty": {
          const ret: PokemonData[] = [];
          for (const pd of v ?? []) {
            ret.push(new PokemonData(pd));
          }
          return ret;
        }

        case "trainer":
          return v ? new TrainerData(v) : null;

        case "modifiers":
        case "enemyModifiers": {
          const ret: PersistentModifierData[] = [];
          for (const md of v ?? []) {
            if (md?.className === "ExpBalanceModifier") {
              // Reworked balance share: preserve all five stacks when resuming a run.
              md.stackCount = Math.min(md.stackCount, 5);
            }

            if (
              md instanceof Modifier.EnemyAttackStatusEffectChanceModifier
              && (md.effect === StatusEffect.FREEZE || md.effect === StatusEffect.SLEEP)
            ) {
              // Discard any old "sleep/freeze chance tokens".
              // TODO: make this migrate script
              continue;
            }

            ret.push(new PersistentModifierData(md, k === "modifiers"));
          }
          return ret;
        }

        case "arena":
          return new ArenaData(v as SerializedArenaData);

        case "challenges": {
          const ret: ChallengeData[] = [];
          for (const c of v ?? []) {
            ret.push(new ChallengeData(c));
          }
          return ret;
        }

        case "mysteryEncounterType":
          return v as MysteryEncounterType;

        case "mysteryEncounterSaveData":
          return new MysteryEncounterSaveData(v);

        default:
          return v;
      }
    }) as SessionSaveData;

    // Preserve a valid explicit difficulty through legacy migrations.
    const rawDifficulty = sessionData.difficulty;
    applySessionVersionMigration(sessionData);
    if (isSessionDifficulty(rawDifficulty)) {
      sessionData.difficulty = rawDifficulty;
    }

    return sessionData;
  }

  saveAll(skipVerification = false, sync = false, useCachedSession = false, useCachedSystem = false): Promise<boolean> {
    if (this.systemLoadBlocked) {
      console.error("[SESSION_SAVE_BLOCKED] Account save data is read-only; reconnect before saving");
      return Promise.resolve(false);
    }

    // Both saveSystem and saveAll write account data. Capture independent snapshots
    // before entering their shared queue so neither a later wave nor a newer account
    // mutation can alter a request that is already waiting to be sent.
    const username = loggedInUser?.username;
    const slotId = globalScene.sessionSlotId;
    const systemKey = `data_${username}`;
    const sessionKey = `sessionData${slotId ? slotId : ""}_${username}`;
    const battle = globalScene.currentBattle;
    let systemJson: string;
    let sessionJson: string;
    let wave: number;
    try {
      const sessionData = useCachedSession
        ? this.parseSessionData(decrypt(localStorage.getItem(sessionKey)!, bypassLogin))
        : this.getSessionSaveData();
      const systemData = useCachedSystem
        ? GameData.parseSystemData(decrypt(localStorage.getItem(systemKey)!, bypassLogin))
        : this.getSystemSaveData();
      if (!GameData.isValidSystemSnapshot(systemData)) {
        console.error("[SESSION_SAVE_BLOCKED] Incomplete account snapshot");
        return Promise.resolve(false);
      }
      const maxIntAttrValue = 0x80000000;
      systemJson = JSON.stringify(systemData, (_k: string, v: any) =>
        typeof v === "bigint" ? (v <= maxIntAttrValue ? Number(v) : v.toString()) : v,
      );
      sessionJson = JSON.stringify(sessionData);
      wave = sessionData.waveIndex;
      console.info("[SESSION_DIFFICULTY_SAVED]", {
        slotId, wave, difficulty: sessionData.difficulty, timestamp: sessionData.timestamp,
      });
    } catch (error) {
      console.error("[SESSION_SAVE_SERIALIZE_FAILED]", { slotId, error });
      return Promise.resolve(false);
    }

    const stillCurrent = () =>
      globalScene.gameData === this
      && loggedInUser?.username === username
      && globalScene.sessionSlotId === slotId
      && globalScene.currentBattle === battle;

    const write = async (): Promise<boolean> => {
      if (this.systemLoadBlocked || !stillCurrent()) {
        console.warn("[SESSION_SAVE_STALE_OR_BLOCKED]", { slotId, wave });
        return false;
      }
      try {
        console.debug("[SESSION_SAVE_WRITE_BEGIN]", { slotId, wave, sync });
        const success = await executeIf(!skipVerification, updateUserInfo);
        if ((success !== null && !success) || !stillCurrent() || this.systemLoadBlocked) {
          return false;
        }
        if (sync) {
          globalScene.ui.savingIcon.show();
        }
        // Preserve the original local checkpoint and payload format. JSON values
        // are the same wire representation that updateAll already serializes.
        localStorage.setItem(systemKey, encrypt(systemJson, bypassLogin));
        localStorage.setItem(sessionKey, encrypt(sessionJson, bypassLogin));
        if (!bypassLogin && sync) {
          const request = {
            system: JSON.parse(systemJson) as SystemSaveData,
            session: JSON.parse(sessionJson) as SessionSaveData,
            sessionSlotId: slotId,
            clientSessionId,
          };
          console.debug("[SESSION_SAVE_REQUEST_BEGIN]", { slotId, wave });
          const error = await pokerogueApi.savedata.updateAll(request);
          if (error) {
            console.error("[SESSION_SAVE_SYNC_FAILED]", { slotId, wave, error });
            if (typeof error === "string" && error.startsWith("session out of date") && stillCurrent()) {
              this.systemLoadBlocked = true;
              globalScene.phaseManager.clearPhaseQueue();
              globalScene.phaseManager.unshiftNew("ReloadSessionPhase");
            }
            return false;
          }
          if (stillCurrent()) {
            globalScene.lastSavePlayTime = 0;
          }
          console.debug("[SESSION_SAVE_SYNC_OK]", { slotId, wave });
          return true;
        }
        const verified = await this.verify();
        if (!verified) {
          console.warn("[SESSION_SAVE_VERIFY_FAILED]", { slotId, wave });
        }
        return verified;
      } catch (error) {
        console.error("[SESSION_SAVE_EXCEPTION]", { slotId, wave, error });
        return false;
      } finally {
        if (stillCurrent()) {
          globalScene.ui.savingIcon.hide();
        }
      }
    };

    console.debug("[SESSION_SAVE_QUEUED]", { slotId, wave });
    const pending = this.systemSaveQueue.then(write, write);
    this.systemSaveQueue = pending;
    return pending;
  }

  public tryExportData(dataType: GameDataType, slotId = 0): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      const dataKey: string = `${getDataTypeKey(dataType, slotId)}_${loggedInUser?.username}`;
      const handleData = (dataStr: string) => {
        switch (dataType) {
          case GameDataType.SYSTEM:
            dataStr = this.convertSystemDataStr(dataStr, true);
            break;
        }
        const encryptedData = AES.encrypt(dataStr, saveKey);
        const blob = new Blob([encryptedData.toString()], {
          type: "text/json",
        });
        const link = document.createElement("a");
        link.href = window.URL.createObjectURL(blob);
        link.download = `${dataKey}.prsv`;
        link.click();
        link.remove();
      };
      if (!bypassLogin && dataType < GameDataType.SETTINGS) {
        let promise: Promise<string | null | number> = Promise.resolve(null);

        if (dataType === GameDataType.SYSTEM) {
          promise = pokerogueApi.savedata.system.get({ clientSessionId });
        } else if (dataType === GameDataType.SESSION) {
          promise = pokerogueApi.savedata.session.get({
            slot: slotId,
            clientSessionId,
          });
        }

        // TODO: this is a really shit way of checking JSON validity
        promise.then(response => {
          if (typeof response !== "string" || response.length === 0 || response.charAt(0) !== "{") {
            console.error(response);
            resolve(false);
            return;
          }

          handleData(response);
          resolve(true);
        });
      } else {
        const data = localStorage.getItem(dataKey);
        if (data) {
          handleData(decrypt(data, bypassLogin));
        }
        resolve(!!data);
      }
    });
  }

  /** Account migration is intentionally local-only and cannot run inside a battle. */
  private canImportOfficialAccount(): boolean {
    return isApp && bypassLogin && !this.systemLoadBlocked
      && globalScene.gameData === this && !globalScene.currentBattle;
  }

  private officialImportMessage(key: string, fallback: string): void {
    globalScene.ui.showText(i18next.t(`menuUiHandler:${key}`, {
      defaultValue: fallback,
    }), null, () => globalScene.ui.showText("", 0), fixedInt(2200));
  }

  public importOfficialAccount(): void {
    if (!this.canImportOfficialAccount()) {
      this.officialImportMessage("officialImportTitleOnly", "Use the offline title screen to import account data.");
      return;
    }
    if (this.officialImportCompleted) {
      this.officialImportMessage("officialImportAlready", "This offline profile has already imported an official account.");
      return;
    }
    if (this.officialImportInProgress) {
      return;
    }
    const username = loggedInUser?.username;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".prsv";
    input.style.display = "none";
    document.body.appendChild(input);
    input.addEventListener("cancel", () => input.remove(), { once: true });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file || this.officialImportInProgress) {
        return;
      }
      try {
        if (!this.canImportOfficialAccount() || loggedInUser?.username !== username
          || file.size === 0 || file.size > OFFICIAL_IMPORT_MAX_FILE) {
          throw new Error("Unavailable import or invalid file size");
        }
        const encrypted = (await file.text()).trim();
        // Public export-format passphrase of upstream v1.12.3.0 (not a login credential).
        // Use the upstream key even if the Hidden Epic project's own export key differs.
        const plaintext = AES.decrypt(encrypted, "x0i2O7WRiANTqPmZ").toString(enc.Utf8);
        const source = parseOfficialAccount(plaintext);
        if (!this.canImportOfficialAccount() || loggedInUser?.username !== username || this.officialImportCompleted) {
          throw new Error("Import context changed");
        }
        globalScene.ui.showText(i18next.t("menuUiHandler:officialImportConfirm", {
          defaultValue: "Merge official collection data once? A backup will be saved. Current runs will not be imported.",
        }), null, () => {
          globalScene.ui.setOverlayMode(
            UiMode.CONFIRM,
            () => { void this.commitOfficialAccount(source, username); },
            () => {
              globalScene.ui.revertMode();
              globalScene.ui.showText("", 0);
            },
            false,
            -98,
          );
        });
      } catch {
        this.officialImportMessage("officialImportInvalid", "Invalid or unsupported official account PRSV. Nothing was changed.");
      }
    }, { once: true });
    input.click();
  }

  private async commitOfficialAccount(source: OfficialAccount, username: string | undefined): Promise<void> {
    if (this.officialImportInProgress) {
      return;
    }
    this.officialImportInProgress = true;
    let committed = false;
    try {
      // Drain the shared save queue before touching the local account key.
      await this.systemSaveQueue;
      if (!this.canImportOfficialAccount() || loggedInUser?.username !== username || this.officialImportCompleted) {
        throw new Error("Import context changed");
      }
      const dataKey = `data_${username}`;
      const backupKey = `hiddenEpic:officialImportBackup:${username}`;
      const stored = localStorage.getItem(dataKey);
      const live = this.getSystemSaveData();
      if (!GameData.isValidSystemSnapshot(live)) {
        throw new Error("Target account is not loaded");
      }
      const serialize = (value: unknown) => JSON.stringify(value, (_key, v) =>
        typeof v === "bigint" ? (v <= 0x80000000n ? Number(v) : v.toString()) : v,
      );
      // Keep unrecognized existing account fields and use the latest loaded account state.
      const prior = stored ? JSON.parse(decrypt(stored, bypassLogin)) : {};
      if (stored && (!GameData.isValidSystemSnapshot(GameData.parseSystemData(decrypt(stored, bypassLogin)))
        || prior.trainerId !== live.trainerId || prior.secretId !== live.secretId)) {
        throw new Error("Existing local account is invalid or changed");
      }
      if (prior.officialImportCompleted === true) {
        throw new Error("Already imported");
      }
      const beforeJson = serialize({ ...prior, ...live });
      const speciesById = new Map(allSpecies.map(species => [species.speciesId, species]));
      const result = mergeOfficialAccount(beforeJson, source, {
        dexMask: id => speciesById.get(id as SpeciesId)?.getFullUnlocksData(),
        abilityMask: id => {
          const species = speciesById.get(id as SpeciesId);
          return species ? AbilityAttr.ABILITY_1
            | (species.ability2 ? AbilityAttr.ABILITY_2 : 0)
            | (species.abilityHidden ? AbilityAttr.ABILITY_HIDDEN : 0) : 0;
        },
        // In the supplied passive catalog all official starters except Pikachu have
        // their own passive entry. Pikachu is skipped rather than inventing one.
        passiveAvailable: id => id !== SpeciesId.PIKACHU && Object.hasOwn(speciesStarterCosts, id),
        eggOwner: id => getEggMoveOwner(id as SpeciesId),
        normalEggSlots: (id, entry) => {
          const pool = getEggMovePool(id as SpeciesId, entry as unknown as StarterData[number]);
          const slots = pool.map((move, slot) => ({ slot, move }));
          return getHatchableEggMoveIndices(slots).map(index => slots[index].slot);
        },
        voucherKeys: [VoucherType.REGULAR, VoucherType.PLUS, VoucherType.PREMIUM, VoucherType.GOLDEN].map(String),
      });
      const parsed = GameData.parseSystemData(result.json);
      if (!GameData.isValidSystemSnapshot(parsed) || parsed.officialImportCompleted !== true) {
        throw new Error("Merged snapshot is invalid");
      }
      // Backup first; if quota or storage fails, the account is untouched.
      // Encrypt as a normal portable PRSV so the prior account is exportable.
      const backup = AES.encrypt(stored ? decrypt(stored, bypassLogin) : beforeJson, saveKey).toString();
      localStorage.setItem(backupKey, backup);
      if (localStorage.getItem(backupKey) !== backup || localStorage.getItem(dataKey) !== stored) {
        throw new Error("Backup or account changed");
      }
      const merged = encrypt(result.json, bypassLogin);
      // Account fields + one-time marker are committed atomically in one key.
      localStorage.setItem(dataKey, merged);
      committed = true;
      this.officialImportCompleted = true;
      // Block any stale queued/automatic save until the reload initializes the merged account.
      this.systemLoadBlocked = true;
      console.info("[OFFICIAL_IMPORT_OK]", result.report);
      window.location.reload();
    } catch {
      if (!committed) {
        globalScene.ui.revertMode();
        this.officialImportMessage("officialImportFailed", "Import failed. Your account was not overwritten.");
      } else {
        this.officialImportMessage("officialImportReload", "Import saved. Restart the game to finish loading.");
      }
    } finally {
      this.officialImportInProgress = false;
    }
  }

  /** Download the pre-migration snapshot for the ordinary offline import menu. */
  public exportOfficialImportBackup(): void {
    if (!isApp || !bypassLogin || globalScene.currentBattle) {
      this.officialImportMessage("officialImportTitleOnly", "Use the offline title screen to import account data.");
      return;
    }
    let backup: string | null;
    try {
      backup = localStorage.getItem(`hiddenEpic:officialImportBackup:${loggedInUser?.username}`);
    } catch {
      this.officialImportMessage("officialImportFailed", "Unable to read the local backup.");
      return;
    }
    if (!backup) {
      this.officialImportMessage("officialImportNoBackup", "No official import backup exists.");
      return;
    }
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([backup], { type: "text/plain" }));
    link.href = url;
    link.download = "hidden-epic-before-official-import.prsv";
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  public importData(dataType: GameDataType, slotId = 0): void {
    const dataKey = `${getDataTypeKey(dataType, slotId)}_${loggedInUser?.username}`;

    let saveFile: any = document.getElementById("saveFile");
    if (saveFile) {
      saveFile.remove();
    }

    saveFile = document.createElement("input");
    saveFile.id = "saveFile";
    saveFile.type = "file";
    saveFile.accept = ".prsv";
    saveFile.style.display = "none";
    saveFile.addEventListener("change", e => {
      const reader = new FileReader();

      reader.onload = (_ => {
        return e => {
          const dataName = i18next.t(`gameData:${toCamelCase(GameDataType[dataType])}`);
          let dataStr = AES.decrypt(e.target?.result?.toString()!, saveKey).toString(enc.Utf8); // TODO: is this bang correct?
          let valid = false;
          try {
            switch (dataType) {
              case GameDataType.SYSTEM: {
                dataStr = this.convertSystemDataStr(dataStr);
                dataStr = dataStr.replace(/"playTime":\d+/, `"playTime":${this.gameStats.playTime + 60}`);
                const systemData = GameData.parseSystemData(dataStr);
                valid = !!systemData.dexData && !!systemData.timestamp;
                break;
              }
              case GameDataType.SESSION: {
                const sessionData = this.parseSessionData(dataStr);
                valid = !!sessionData.party && !!sessionData.enemyParty && !!sessionData.timestamp;
                break;
              }
              case GameDataType.RUN_HISTORY: {
                const data = JSON.parse(dataStr);
                const keys = Object.keys(data);
                keys.forEach(key => {
                  const entryKeys = Object.keys(data[key]);
                  valid =
                    ["isFavorite", "isVictory", "entry"].every(v => entryKeys.includes(v)) && entryKeys.length === 3;
                });
                break;
              }
              case GameDataType.SETTINGS:
              case GameDataType.TUTORIALS:
                valid = true;
                break;
            }
          } catch (ex) {
            console.error(ex);
          }

          const displayError = (error: string) =>
            globalScene.ui.showText(error, null, () => globalScene.ui.showText("", 0), fixedInt(1500));

          if (!valid) {
            return displayError(i18next.t("menuUiHandler:importCorrupt", { dataName }));
          }

          globalScene.ui.showText(i18next.t("menuUiHandler:confirmImport", { dataName }), null, () => {
            globalScene.ui.setOverlayMode(
              UiMode.CONFIRM,
              () => {
                localStorage.setItem(dataKey, encrypt(dataStr, bypassLogin));

                if (!bypassLogin && dataType < GameDataType.SETTINGS) {
                  updateUserInfo().then(success => {
                    if (!success[0]) {
                      return displayError(i18next.t("menuUiHandler:importNoServer", { dataName }));
                    }
                    const { trainerId, secretId } = this;
                    let updatePromise: Promise<string | null>;
                    if (dataType === GameDataType.SESSION) {
                      updatePromise = pokerogueApi.savedata.session.update(
                        {
                          slot: slotId,
                          trainerId,
                          secretId,
                          clientSessionId,
                        },
                        dataStr,
                      );
                    } else {
                      updatePromise = pokerogueApi.savedata.system.update(
                        { trainerId, secretId, clientSessionId },
                        dataStr,
                      );
                    }
                    updatePromise.then(error => {
                      if (error) {
                        console.error(error);
                        return displayError(i18next.t("menuUiHandler:importError", { dataName }));
                      }
                      window.location.reload();
                    });
                  });
                } else {
                  window.location.reload();
                }
              },
              () => {
                globalScene.ui.revertMode();
                globalScene.ui.showText("", 0);
              },
              false,
              -98,
            );
          });
        };
      })((e.target as any).files[0]);

      reader.readAsText((e.target as any).files[0]);
    });
    saveFile.click();
  }

  private initDexData(): void {
    const data: DexData = {};

    for (const species of allSpecies) {
      data[species.speciesId] = {
        seenAttr: 0n,
        caughtAttr: 0n,
        natureAttr: 0,
        abilityAttr: 0,
        passiveAttr: 0,
        seenCount: 0,
        caughtCount: 0,
        hatchedCount: 0,
        ivs: [0, 0, 0, 0, 0, 0],
        ribbons: new RibbonData(0),
      };
    }

    const defaultStarterAttr =
      DexAttr.NON_SHINY | DexAttr.MALE | DexAttr.FEMALE | DexAttr.DEFAULT_VARIANT | DexAttr.DEFAULT_FORM;

    const defaultStarterNatures: Nature[] = [];

    globalScene.executeWithSeedOffset(
      () => {
        const neutralNatures = [Nature.HARDY, Nature.DOCILE, Nature.SERIOUS, Nature.BASHFUL, Nature.QUIRKY];
        for (const _ of defaultStarterSpecies) {
          defaultStarterNatures.push(randSeedItem(neutralNatures));
        }
      },
      0,
      "default",
    );

    for (let ds = 0; ds < defaultStarterSpecies.length; ds++) {
      const entry = data[defaultStarterSpecies[ds]] as DexEntry;
      entry.seenAttr = defaultStarterAttr;
      entry.caughtAttr = defaultStarterAttr;
      entry.natureAttr = 1 << (defaultStarterNatures[ds] + 1);
      for (const i in entry.ivs) {
        entry.ivs[i] = 15;
      }
    }

    this.defaultDexData = { ...data };
    this.dexData = data;
  }

  private initStarterData(): void {
    const starterData: StarterData = {};

    const starterSpeciesIds = Object.keys(speciesStarterCosts).map(k => Number.parseInt(k) as SpeciesId);

    for (const speciesId of starterSpeciesIds) {
      const species = getPokemonSpecies(speciesId);

      let teraTypeAttr = 0;
      teraTypeAttr |= 1 << (species.type1 + 1);

      if (species.type2 != null && species.type2 !== PokemonType.UNKNOWN) {
        teraTypeAttr |= 1 << (species.type2 + 1);
      }

      starterData[speciesId] = {
        moveset: null,
        eggMoves: 0,
        candyCount: 0,
        friendship: 0,
        abilityAttr: defaultStarterSpecies.includes(speciesId) ? AbilityAttr.ABILITY_1 : 0,

        passiveAttr: 0,
        passiveUnlocks: 0,
        passiveIndex: 0,

        valueReduction: 0,
        classicWinCount: 0,
        teraTypeAttr,
        marks: [],
      };
    }

    this.starterData = starterData;
  }

  setPokemonSeen(pokemon: Pokemon, incrementCount = true, trainer = false): void {
    // Some Mystery Encounters block updates to these stats
    if (
      globalScene.currentBattle?.isBattleMysteryEncounter()
      && globalScene.currentBattle.mysteryEncounter?.preventGameStatsUpdates
    ) {
      return;
    }
    const dexEntry = this.dexData[pokemon.species.speciesId];
    dexEntry.seenAttr |= pokemon.getDexAttr();
    if (incrementCount) {
      dexEntry.seenCount++;
      this.gameStats.pokemonSeen++;
      if (!trainer && pokemon.species.subLegendary) {
        this.gameStats.subLegendaryPokemonSeen++;
      } else if (!trainer && pokemon.species.legendary) {
        this.gameStats.legendaryPokemonSeen++;
      } else if (!trainer && pokemon.species.mythical) {
        this.gameStats.mythicalPokemonSeen++;
      }
      if (!trainer && pokemon.isShiny()) {
        this.gameStats.shinyPokemonSeen++;
      }
    }
  }

  /**
   *
   * @param pokemon
   * @param incrementCount
   * @param fromEgg
   * @param showMessage
   * @returns `true` if Pokemon catch unlocked a new starter, `false` if Pokemon catch did not unlock a starter
   */
  setPokemonCaught(pokemon: Pokemon, incrementCount = true, fromEgg = false, showMessage = true): Promise<boolean> {
    console.log("[SET_POKEMON_CAUGHT]", {
      species: pokemon.species.name,
      mark: pokemon.mark,
      incrementCount,
      fromEgg,
    });

    const speciesRootForm = pokemon.species.getRootSpeciesId();

    if (!incrementCount && !globalScene.gameData.dexData[speciesRootForm].caughtAttr) {
      return Promise.resolve(false);
    }

    return this.setPokemonSpeciesCaught(pokemon, pokemon.species, incrementCount, fromEgg, showMessage);
  }

  /**
   *
   * @param pokemon
   * @param species
   * @param incrementCount
   * @param fromEgg
   * @param showMessage
   * @returns `true` if Pokemon catch unlocked a new starter, `false` if Pokemon catch did not unlock a starter
   */
  setPokemonSpeciesCaught(
    pokemon: Pokemon,
    species: PokemonSpecies,
    incrementCount = true,
    fromEgg = false,
    showMessage = true,
  ): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      const dexEntry = this.dexData[species.speciesId];
      const caughtAttr = dexEntry.caughtAttr;
      const formIndex = pokemon.formIndex;

      // This makes sure that we do not try to unlock data which cannot be unlocked
      const dexAttr = pokemon.getDexAttr() & species.getFullUnlocksData();

      // Mark as caught
      dexEntry.caughtAttr |= dexAttr;

      companionManager.updateGenerationUnlocks(this);
      // If the caught form is a battleform, we want to also mark the base form as caught.
      // This snippet assumes that the base form has formIndex equal to 0, which should be
      // always true except for the case of Urshifu.
      const formKey = pokemon.getFormKey();
      if (formIndex > 0) {
        // In case a Pikachu with formIndex > 0 was unlocked, base form Pichu is also unlocked
        if (pokemon.species.speciesId === SpeciesId.PIKACHU && species.speciesId === SpeciesId.PICHU) {
          dexEntry.caughtAttr |= globalScene.gameData.getFormAttr(0);
        }
        if (pokemon.species.speciesId === SpeciesId.URSHIFU) {
          if (formIndex === 2) {
            dexEntry.caughtAttr |= globalScene.gameData.getFormAttr(0);
          } else if (formIndex === 3) {
            dexEntry.caughtAttr |= globalScene.gameData.getFormAttr(1);
          }
        } else if (pokemon.species.speciesId === SpeciesId.ZYGARDE) {
          if (formIndex === 4) {
            dexEntry.caughtAttr |= globalScene.gameData.getFormAttr(2);
          } else if (formIndex === 5) {
            dexEntry.caughtAttr |= globalScene.gameData.getFormAttr(3);
          }
        } else {
          const allFormChanges = pokemonFormChanges.hasOwnProperty(species.speciesId)
            ? pokemonFormChanges[species.speciesId]
            : [];
          const toCurrentFormChanges = allFormChanges.filter(f => f.formKey === formKey);
          if (toCurrentFormChanges.length > 0) {
            // Needs to do this or Castform can unlock the wrong form, etc.
            dexEntry.caughtAttr |= globalScene.gameData.getFormAttr(0);
          }
        }
      }

      // Unlock ability
      // Unlock ability
      if (speciesStarterCosts.hasOwnProperty(species.speciesId)) {
        this.starterData[species.speciesId].abilityAttr |=
          pokemon.abilityIndex !== 1 || pokemon.species.ability2
            ? 1 << pokemon.abilityIndex
            : AbilityAttr.ABILITY_HIDDEN;
      }

      // ✅ 여기
      // Unlock mark
      console.log("[MARK_REGISTER_CHECK]", {
        species: species.name,
        speciesId: species.speciesId,
        pokemonMark: pokemon.mark,
        none: MarkId.NONE,
        currentMarks: this.starterData[species.speciesId]?.marks,
      });

      if (speciesStarterCosts.hasOwnProperty(species.speciesId) && pokemon.mark !== MarkId.NONE) {
        const starterEntry = this.starterData[species.speciesId];

        starterEntry.marks ??= [];

        if (!starterEntry.marks.includes(pokemon.mark)) {
          starterEntry.marks.push(pokemon.mark);

          console.log("[MARK_UNLOCKED]", {
            species: species.name,
            mark: pokemon.mark,
            marks: starterEntry.marks,
          });
        }
      }
      // Unlock nature
      dexEntry.natureAttr |= 1 << (pokemon.nature + 1);

      const hasPrevolution = pokemonPrevolutions.hasOwnProperty(species.speciesId);
      const newCatch = !caughtAttr;
      const hasNewAttr = (caughtAttr & dexAttr) !== dexAttr;

      if (incrementCount) {
        if (!fromEgg) {
          dexEntry.caughtCount++;
          this.gameStats.pokemonCaught++;
          if (pokemon.species.subLegendary) {
            this.gameStats.subLegendaryPokemonCaught++;
          } else if (pokemon.species.legendary) {
            this.gameStats.legendaryPokemonCaught++;
          } else if (pokemon.species.mythical) {
            this.gameStats.mythicalPokemonCaught++;
          }
          if (pokemon.isShiny()) {
            this.gameStats.shinyPokemonCaught++;
          }
        } else {
          dexEntry.hatchedCount++;
          this.gameStats.pokemonHatched++;
          if (pokemon.species.subLegendary) {
            this.gameStats.subLegendaryPokemonHatched++;
          } else if (pokemon.species.legendary) {
            this.gameStats.legendaryPokemonHatched++;
          } else if (pokemon.species.mythical) {
            this.gameStats.mythicalPokemonHatched++;
          }
          if (pokemon.isShiny()) {
            this.gameStats.shinyPokemonHatched++;
          }
        }

        if (!hasPrevolution && (!globalScene.gameMode.isDaily || hasNewAttr || fromEgg)) {
          // 기존 이로치(5/10/20개) 및 알/보스(2배) 보상은 유지한다.
          const baseCandy =
            (pokemon.isShiny() ? 5 * (1 << (pokemon.variant ?? 0)) : 1) * (fromEgg || pokemon.isBoss() ? 2 : 1);
          // 증표 포획/부화 알사탕: COMMON 3개부터 등급별 차등 지급.
          // SPECIAL 및 MYSTERY는 보상 계산에서 ROGUE와 동일하게 취급한다.
          // 기존 증표 등급(enum)과 증표 정의 자체는 변경하지 않는다.
          // 포획 및 부화 모두 기존 이로치/보스/부화 배율과 별도로 더한다.
          const markTier =
            pokemon.mark != null && pokemon.mark !== MarkId.NONE ? markData[pokemon.mark]?.tier : undefined;
          const markBonusCandyByTier: Partial<Record<MarkTier, number>> = {
            [MarkTier.COMMON]: 3,
            [MarkTier.RARE]: 5,
            [MarkTier.ROGUE]: 7,
            [MarkTier.EPIC]: 10,
            [MarkTier.LEGENDARY]: 15,
            [MarkTier.MYSTERY]: 7,
            [MarkTier.SPECIAL]: 7,
          };
          const markBonusCandy = markTier === undefined ? 0 : (markBonusCandyByTier[markTier] ?? 0);
          this.addStarterCandy(species, baseCandy + markBonusCandy);

          if (markBonusCandy > 0) {
            console.log(fromEgg ? "[MARK_HATCH_BONUS_CANDY]" : "[MARK_CAPTURE_BONUS_CANDY]", {
              pokemon: pokemon.getName(),
              mark: pokemon.mark,
              markTier: MarkTier[markTier!],
              speciesId: species.speciesId,
              baseCandy,
              markBonusCandy,
              totalCandy: baseCandy + markBonusCandy,
            });
          }
        }
      }

      const checkPrevolution = (newStarter: boolean) => {
        if (hasPrevolution) {
          const prevolutionSpecies = pokemonPrevolutions[species.speciesId];
          this.setPokemonSpeciesCaught(
            pokemon,
            getPokemonSpecies(prevolutionSpecies),
            incrementCount,
            fromEgg,
            showMessage,
          ).then(result => resolve(result));
        } else {
          resolve(newStarter);
        }
      };

      if (newCatch && speciesStarterCosts.hasOwnProperty(species.speciesId)) {
        if (!showMessage) {
          resolve(true);
          return;
        }
        globalScene.playSound("level_up_fanfare");
        globalScene.ui.showText(
          i18next.t("battle:addedAsAStarter", { pokemonName: species.name }),
          null,
          () => checkPrevolution(true),
          null,
          true,
        );
      } else {
        checkPrevolution(false);
      }
    });
  }

  /**
   * Increase the number of classic ribbons won with this species.
   * @param species - The species to increment the ribbon count for
   * @param forStarter - If true, will increment the ribbon count for the root species of the given species
   * @returns The number of classic wins after incrementing.
   */
  incrementRibbonCount(species: PokemonSpecies, forStarter = false): number {
    const speciesIdToIncrement: SpeciesId = species.getRootSpeciesId(forStarter);

    if (!this.starterData[speciesIdToIncrement].classicWinCount) {
      this.starterData[speciesIdToIncrement].classicWinCount = 0;
    }

    if (!this.starterData[speciesIdToIncrement].classicWinCount) {
      globalScene.gameData.gameStats.ribbonsOwned++;
    }

    const ribbonsInStats: number = globalScene.gameData.gameStats.ribbonsOwned;

    if (ribbonsInStats >= 100) {
      globalScene.validateAchv(achvs._100_RIBBONS);
    }
    if (ribbonsInStats >= 75) {
      globalScene.validateAchv(achvs._75_RIBBONS);
    }
    if (ribbonsInStats >= 50) {
      globalScene.validateAchv(achvs._50_RIBBONS);
    }
    if (ribbonsInStats >= 25) {
      globalScene.validateAchv(achvs._25_RIBBONS);
    }
    if (ribbonsInStats >= 10) {
      globalScene.validateAchv(achvs._10_RIBBONS);
    }

    return ++this.starterData[speciesIdToIncrement].classicWinCount;
  }

  /**
   * Adds a candy to the player's game data for a given {@linkcode PokemonSpecies}.
   * @param species
   * @param count
   */
  addStarterCandy(species: PokemonSpecies, count: number): void {
    globalScene.candyBar.showStarterSpeciesCandy(species.speciesId, count);
    this.starterData[species.speciesId].candyCount += count;
  }

  /**
   *
   * @param species
   * @param eggMoveIndex
   * @param showMessage Default true. If true, will display message for unlocked egg move
   * @param prependSpeciesToMessage Default false. If true, will change message from "X Egg Move Unlocked!" to "Bulbasaur X Egg Move Unlocked!"
   */
  setEggMoveUnlocked(
    species: PokemonSpecies,
    eggMoveIndex: number,
    showMessage = true,
    prependSpeciesToMessage = false,
  ): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      const speciesId = species.speciesId;
      const owner = getEggMoveOwner(speciesId);
      const entry = this.starterData[owner];
      // Existing Egg.rollEggMoveIndex() supplies an index in the default-form
      // list, not necessarily the stable save slot (e.g. Indeedee).
      const eggMove = getSpeciesEggMoveSlots(speciesId, 0, entry)[eggMoveIndex];
      if (!entry || !eggMove || !allMoves[eggMove.move]) {
        resolve(false);
        return;
      }

      if (!unlockEggMoveSlot(entry, eggMove.slot)) {
        resolve(false);
        return;
      }
      if (!showMessage) {
        resolve(true);
        return;
      }
      globalScene.playSound("level_up_fanfare");
      const moveName = allMoves[eggMove.move].name;
      let message = prependSpeciesToMessage ? species.getName() + " " : "";

      message += i18next.t("egg:eggMoveUnlock", { moveName });

      globalScene.ui.showText(message, null, () => resolve(true), null, true);
    });
  }

  /** Return whether the root species of a given `PokemonSpecies` has been unlocked in the dex */
  isRootSpeciesUnlocked(species: PokemonSpecies): boolean {
    return !!this.dexData[species.getRootSpeciesId()]?.caughtAttr;
  }

  /**
   * Unlocks the given {@linkcode Nature} for a {@linkcode PokemonSpecies} and its prevolutions.
   * Will fail silently if root species has not been unlocked
   */
  unlockSpeciesNature(species: PokemonSpecies, nature: Nature): void {
    if (!this.isRootSpeciesUnlocked(species)) {
      return;
    }

    //recursively unlock nature for species and prevolutions
    const _unlockSpeciesNature = (speciesId: SpeciesId) => {
      this.dexData[speciesId].natureAttr |= 1 << (nature + 1);
      if (pokemonPrevolutions.hasOwnProperty(speciesId)) {
        _unlockSpeciesNature(pokemonPrevolutions[speciesId]);
      }
    };
    _unlockSpeciesNature(species.speciesId);
  }

  updateSpeciesDexIvs(speciesId: SpeciesId, ivs: number[]): void {
    let dexEntry: DexEntry;
    do {
      dexEntry = globalScene.gameData.dexData[speciesId];
      const dexIvs = dexEntry.ivs;
      for (let i = 0; i < dexIvs.length; i++) {
        if (dexIvs[i] < ivs[i]) {
          dexIvs[i] = ivs[i];
        }
      }
      if (dexIvs.filter(iv => iv === 31).length === 6) {
        globalScene.validateAchv(achvs.PERFECT_IVS);
      }
    } while (pokemonPrevolutions.hasOwnProperty(speciesId) && (speciesId = pokemonPrevolutions[speciesId]));
  }

  unlockSpeciesTeraType(species: PokemonSpecies, teraType: PokemonType): boolean {
    if (!this.isRootSpeciesUnlocked(species)) {
      return false;
    }

    const value = 1 << (teraType + 1);
    let unlocked = false;

    let rootSpeciesId = species.speciesId as SpeciesId;

    while (pokemonPrevolutions.hasOwnProperty(rootSpeciesId)) {
      rootSpeciesId = pokemonPrevolutions[rootSpeciesId] as SpeciesId;
    }

    for (const speciesIdStr of Object.keys(this.starterData)) {
      const speciesId = Number(speciesIdStr) as SpeciesId;
      let currentRootSpeciesId = speciesId;

      while (pokemonPrevolutions.hasOwnProperty(currentRootSpeciesId)) {
        currentRootSpeciesId = pokemonPrevolutions[currentRootSpeciesId] as SpeciesId;
      }

      if (currentRootSpeciesId !== rootSpeciesId) {
        continue;
      }

      const starterEntry = this.starterData[speciesId];
      if (!starterEntry) {
        continue;
      }

      starterEntry.teraTypeAttr = Number(starterEntry.teraTypeAttr ?? 0);

      if (!(starterEntry.teraTypeAttr & value)) {
        starterEntry.teraTypeAttr |= value;
        unlocked = true;
      }
    }

    return unlocked;
  }

  getSpeciesCount(dexEntryPredicate: (entry: DexEntry) => boolean): number {
    const dexKeys = Object.keys(this.dexData);
    let speciesCount = 0;
    for (const s of dexKeys) {
      if (dexEntryPredicate(this.dexData[s])) {
        speciesCount++;
      }
    }
    return speciesCount;
  }

  getStarterCount(dexEntryPredicate: (entry: DexEntry) => boolean): number {
    const starterKeys = Object.keys(speciesStarterCosts);
    let starterCount = 0;
    for (const s of starterKeys) {
      const starterDexEntry = this.dexData[s];
      if (dexEntryPredicate(starterDexEntry)) {
        starterCount++;
      }
    }
    return starterCount;
  }

  getSpeciesDefaultDexAttr(species: PokemonSpecies, _forSeen = false, optimistic = false): bigint {
    let ret = 0n;
    const dexEntry = this.dexData[species.speciesId];
    const attr = dexEntry.caughtAttr;
    if (optimistic) {
      if (attr & DexAttr.SHINY) {
        ret |= DexAttr.SHINY;

        if (attr & DexAttr.VARIANT_3) {
          ret |= DexAttr.VARIANT_3;
        } else if (attr & DexAttr.VARIANT_2) {
          ret |= DexAttr.VARIANT_2;
        } else {
          ret |= DexAttr.DEFAULT_VARIANT;
        }
      } else {
        ret |= DexAttr.NON_SHINY;
        ret |= DexAttr.DEFAULT_VARIANT;
      }
    } else {
      // Default to non shiny. Fallback to shiny if it's the only thing that's unlocked
      ret |= attr & DexAttr.NON_SHINY || !(attr & DexAttr.SHINY) ? DexAttr.NON_SHINY : DexAttr.SHINY;

      if (attr & DexAttr.DEFAULT_VARIANT) {
        ret |= DexAttr.DEFAULT_VARIANT;
      } else if (attr & DexAttr.VARIANT_2) {
        ret |= DexAttr.VARIANT_2;
      } else if (attr & DexAttr.VARIANT_3) {
        ret |= DexAttr.VARIANT_3;
      } else {
        ret |= DexAttr.DEFAULT_VARIANT;
      }
    }
    ret |= attr & DexAttr.MALE || !(attr & DexAttr.FEMALE) ? DexAttr.MALE : DexAttr.FEMALE;
    ret |= this.getFormAttr(this.getFormIndex(attr));
    return ret;
  }

  getSpeciesDexAttrProps(_species: PokemonSpecies, dexAttr: bigint): DexAttrProps {
    const shiny = !(dexAttr & DexAttr.NON_SHINY);
    const female = !(dexAttr & DexAttr.MALE);
    let variant: Variant = 0;
    if (dexAttr & DexAttr.DEFAULT_VARIANT) {
      variant = 0;
    } else if (dexAttr & DexAttr.VARIANT_2) {
      variant = 1;
    } else if (dexAttr & DexAttr.VARIANT_3) {
      variant = 2;
    }
    const formIndex = this.getFormIndex(dexAttr);

    return {
      shiny,
      female,
      variant,
      formIndex,
    };
  }

  getStarterSpeciesDefaultAbilityIndex(species: PokemonSpecies, abilityAttr?: number): number {
    abilityAttr ??= this.starterData[species.speciesId].abilityAttr;
    return abilityAttr & AbilityAttr.ABILITY_1 ? 0 : !species.ability2 || abilityAttr & AbilityAttr.ABILITY_2 ? 1 : 2;
  }

  getSpeciesDefaultNature(species: PokemonSpecies, dexEntry?: DexEntry): Nature {
    dexEntry ??= this.dexData[species.speciesId];
    for (let n = 0; n < 25; n++) {
      if (dexEntry.natureAttr & (1 << (n + 1))) {
        return n as Nature;
      }
    }
    return 0 as Nature;
  }

  getSpeciesDefaultNatureAttr(species: PokemonSpecies): number {
    return 1 << this.getSpeciesDefaultNature(species);
  }

  /** Like shiny dex luck, use the highest unlocked mark score of the selected starter. */
  getStarterMarkLuck(speciesId: SpeciesId): number {
    return getMaxMarkLuck(this.starterData?.[speciesId]?.marks);
  }

  getDexAttrLuck(dexAttr: bigint): number {
    return dexAttr & DexAttr.SHINY ? (dexAttr & DexAttr.VARIANT_3 ? 3 : dexAttr & DexAttr.VARIANT_2 ? 2 : 1) : 0;
  }

  getNaturesForAttr(natureAttr = 0): Nature[] {
    const ret: Nature[] = [];
    for (let n = 0; n < 25; n++) {
      if (natureAttr & (1 << (n + 1))) {
        ret.push(n);
      }
    }
    return ret;
  }

  getSpeciesStarterValue(speciesId: SpeciesId): number {
    // THEOTHER only: selection cost is fixed to 1; permanent reductions stay untouched.
    if (globalScene.gameMode?.modeId === GameModes.THEOTHER) {
      return 1;
    }

    const baseValue = speciesStarterCosts[speciesId];
    let value = baseValue;

    const decrementValue = (value: number) => {
      if (value > 1) {
        value--;
      } else {
        value /= 2;
      }
      return value;
    };

    for (let v = 0; v < this.starterData[speciesId].valueReduction; v++) {
      value = decrementValue(value);
    }

    const cost = new NumberHolder(value);
    applyChallenges(ChallengeType.STARTER_COST, speciesId, cost);

    return cost.value;
  }

  getFormIndex(attr: bigint): number {
    if (!attr || attr < DexAttr.DEFAULT_FORM) {
      return 0;
    }
    let f = 0;
    while (!(attr & this.getFormAttr(f))) {
      f++;
    }
    return f;
  }

  getFormAttr(formIndex: number): bigint {
    return BigInt(1) << BigInt(7 + formIndex);
  }

  consolidateDexData(dexData: DexData): void {
    for (const k of Object.keys(dexData)) {
      const entry = dexData[k] as DexEntry;
      if (!entry.hasOwnProperty("hatchedCount")) {
        entry.hatchedCount = 0;
      }
      if (!entry.hasOwnProperty("natureAttr") || (entry.caughtAttr && !entry.natureAttr)) {
        entry.natureAttr = this.defaultDexData?.[k].natureAttr || 1 << randInt(25, 1);
      }
      if (!entry.hasOwnProperty("ribbons")) {
        entry.ribbons = new RibbonData(0);
      }
    }
  }

  migrateStarterAbilities(systemData: SystemSaveData, initialStarterData?: StarterData): void {
    const starterIds = Object.keys(this.starterData).map(s => Number.parseInt(s) as SpeciesId);
    const starterData = initialStarterData || systemData.starterData;
    const dexData = systemData.dexData;
    for (const s of starterIds) {
      const dexAttr = dexData[s].caughtAttr;
      starterData[s].abilityAttr =
        (dexAttr & DexAttr.DEFAULT_VARIANT ? AbilityAttr.ABILITY_1 : 0)
        | (dexAttr & DexAttr.VARIANT_2 ? AbilityAttr.ABILITY_2 : 0)
        | (dexAttr & DexAttr.VARIANT_3 ? AbilityAttr.ABILITY_HIDDEN : 0);
      if (dexAttr) {
        if (!(dexAttr & DexAttr.DEFAULT_VARIANT)) {
          dexData[s].caughtAttr ^= DexAttr.DEFAULT_VARIANT;
        }
        if (dexAttr & DexAttr.VARIANT_2) {
          dexData[s].caughtAttr ^= DexAttr.VARIANT_2;
        }
        if (dexAttr & DexAttr.VARIANT_3) {
          dexData[s].caughtAttr ^= DexAttr.VARIANT_3;
        }
      }
    }
  }
}
