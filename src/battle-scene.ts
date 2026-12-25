import { canUseTrainerGimmick, normalizeTrainerGimmickMember, trainerGimmickForForm } from "#app/ai/trainer-gimmick-limit";
import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import type { FixedBattleConfig } from "#app/battle";
import { Battle } from "#app/battle";
import {
  ANTI_VARIANCE_WEIGHT_MODIFIER,
  AVERAGE_ENCOUNTERS_PER_RUN_TARGET,
  BASE_MYSTERY_ENCOUNTER_SPAWN_WEIGHT,
  MYSTERY_ENCOUNTER_SPAWN_MAX_WEIGHT,
} from "#app/constants";
import type { GameMode } from "#app/game-mode";
import { getGameMode } from "#app/game-mode";
import { timedEventManager } from "#app/global-event-manager";
import { initGlobalScene } from "#app/global-scene";
import { starterColors } from "#app/global-vars/starter-colors";
import { InputsController } from "#app/inputs-controller";
import { LoadingScene } from "#app/loading-scene";
import Overrides from "#app/overrides";
import type { Phase } from "#app/phase";
import { PhaseManager } from "#app/phase-manager";
import { FieldSpritePipeline } from "#app/pipelines/field-sprite";
import { GrayscalePostFX } from "#app/pipelines/grayscale";
import { InvertPostFX } from "#app/pipelines/invert";
import { SpritePipeline } from "#app/pipelines/sprite";
import { SceneBase } from "#app/scene-base";
import { startingWave } from "#app/starting-wave";
import { updateTheOtherDiagnostics } from "#app/the-other-diagnostics";
import { TimedEventManager } from "#app/timed-event-manager";
import { UiInputs } from "#app/ui-inputs";
import { pokemonPrevolutions } from "#balance/pokemon-evolutions";
import { FRIENDSHIP_GAIN_FROM_BATTLE } from "#balance/starters";
import { initCommonAnims, initMoveAnim, loadCommonAnimAssets, loadMoveAnimAssets } from "#data/battle-anims";
import { allMoves, allSpecies, biomeDepths, modifierTypes } from "#data/data-lists";
import { battleSpecDialogue } from "#data/dialogue";
import type { SpeciesFormChangeTrigger } from "#data/form-change-triggers";
import { SpeciesFormChangeManualTrigger, SpeciesFormChangeTimeOfDayTrigger } from "#data/form-change-triggers";
import { Gender } from "#data/gender";
import { isGenesisClassicTrainerWave, isGenesisStoryWave } from "#data/genesis/genesis-battles";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import type { MysteryMonsterSpecies } from "#data/mystery-monster-species";
import { isProtectedSideEventWave } from "#data/side-event-wave-protection";
import { mysteryTimeManager } from "#data/mystery-time/mystery-time-manager";
import type { SpeciesFormChange } from "#data/pokemon-forms";
import { pokemonFormChanges } from "#data/pokemon-forms";
import type { PokemonSpecies, PokemonSpeciesFilter } from "#data/pokemon-species";
import { isTheOtherLeagueWave } from "#data/theother/theother-league-waves";
import { isTrapItemBanned, isTrapItemSealed } from "#data/trap/trap-seal-state";
import { getTrapWarpDestination } from "#data/trap/trap-warp-state";
import { getTypeRgb } from "#data/type";
import { BattleSpec } from "#enums/battle-spec";
import { BattleStyle } from "#enums/battle-style";
import { BattleType } from "#enums/battle-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import { BiomeId } from "#enums/biome-id";
import { EaseType } from "#enums/ease-type";
import { ExpGainsSpeed } from "#enums/exp-gains-speed";
import { ExpNotification } from "#enums/exp-notification";
import { FieldPosition } from "#enums/field-position";
import { FormChangeItem } from "#enums/form-change-item";
import { GameModes } from "#enums/game-modes";
import { ModifierPoolType } from "#enums/modifier-pool-type";
import { MoneyFormat } from "#enums/money-format";
import { MoveId } from "#enums/move-id";
import { MysteryEncounterMode } from "#enums/mystery-encounter-mode";
import { MysteryEncounterTier } from "#enums/mystery-encounter-tier";
import { MysteryEncounterType } from "#enums/mystery-encounter-type";
import { Nature } from "#enums/nature";
import { PlayerGender } from "#enums/player-gender";
import { PokeballType } from "#enums/pokeball";
import type { PokemonAnimType } from "#enums/pokemon-anim-type";
import { PokemonType } from "#enums/pokemon-type";
import { ShopCursorTarget } from "#enums/shop-cursor-target";
import { SpeciesId } from "#enums/species-id";
import { StatusEffect } from "#enums/status-effect";
import { TextStyle } from "#enums/text-style";
import { TrainerKnowhowId } from "#enums/trainer-knowhow-id";
import type { TrainerSlot } from "#enums/trainer-slot";
import { TrainerType } from "#enums/trainer-type";
import { TrainerVariant } from "#enums/trainer-variant";
import { UiTheme } from "#enums/ui-theme";
import { NewArenaEvent } from "#events/battle-scene";
import { Arena, ArenaBase } from "#field/arena";
import { DamageNumberHandler } from "#field/damage-number-handler";
import type { Pokemon } from "#field/pokemon";
import { EnemyPokemon, MysteryMonster, PlayerPokemon, PracticeDummyEnemy } from "#field/pokemon";
import { PokemonSpriteSparkleHandler } from "#field/pokemon-sprite-sparkle-handler";
import { Trainer } from "#field/trainer";
import type { Modifier, ModifierPredicate, TurnHeldItemTransferModifier } from "#modifiers/modifier";
import {
  AtkStatModifier,
  BaseStatModifier,
  ConsumableModifier,
  ConsumablePokemonModifier,
  DoubleBattleChanceBoosterModifier,
  ExpBalanceModifier,
  ExpShareModifier,
  FreshStartMochiModifier,
  FusePokemonModifier,
  GigantamaxAccessModifier,
  HealingBoosterModifier,
  MegaEvolutionAccessModifier,
  ModifierBar,
  PersistentModifier,
  PokemonDefensiveStatModifier,
  PokemonEvBoostModifier,
  PokemonExpBoosterModifier,
  PokemonFormChangeItemModifier,
  PokemonHeldItemModifier,
  PokemonHpRestoreModifier,
  PokemonIncrementingStatModifier,
  RememberMoveModifier,
  SpAtkStatModifier,
  SpeedStatModifier,
  StackingPowerBoosterModifier,
} from "#modifiers/modifier";
import {
  getDefaultModifierTypeForTier,
  getEnemyModifierTypesForWave,
  getLuckString,
  getLuckTextTint,
  getMarkLuckDisplayValue,
  getPartyLuckValue,
  getPartyMarkLuckValue,
  type ModifierType,
  PokemonHeldItemModifierType,
} from "#modifiers/modifier-type";
import { MysteryEncounter } from "#mystery-encounters/mystery-encounter";
import { MysteryEncounterSaveData } from "#mystery-encounters/mystery-encounter-save-data";
import { allMysteryEncounters, mysteryEncountersByBiome } from "#mystery-encounters/mystery-encounters";
import { expSpriteKeys } from "#sprites/sprite-keys";
import { hasExpSprite } from "#sprites/sprite-utils";
import type { Variant } from "#sprites/variant";
import { clearVariantData, variantData } from "#sprites/variant";
import type { Achv } from "#system/achv";
import { achvs, ModifierAchv, MoneyAchv } from "#system/achv";
import { companionManager } from "#system/companion-manager";
import { GameData } from "#system/game-data";
import { initGameSpeed } from "#system/game-speed";
import type { PokemonData } from "#system/pokemon-data";
import { questManager } from "#system/quest-manager";
import { MusicPreference } from "#system/settings";
import { trainerCardManager } from "#system/trainer-card-manager";
import type { TrainerData } from "#system/trainer-data";
import { trainerStrategyManager } from "#system/trainer-strategy-manager";
import type { Voucher } from "#system/voucher";
import { vouchers } from "#system/voucher";
import { trainerConfigs } from "#trainers/trainer-config";
import type { HeldModifierConfig } from "#types/held-modifier-config";
import type { Localizable } from "#types/locales";
import type { ModifierTypeFunc } from "#types/modifier-types";
import { AbilityBar } from "#ui/ability-bar";
import { ArenaFlyout } from "#ui/arena-flyout";
import { CandyBar } from "#ui/candy-bar";
import { CharSprite } from "#ui/char-sprite";
import { PartyExpBar } from "#ui/party-exp-bar";
import { PokeballTray } from "#ui/pokeball-tray";
import { PokemonInfoContainer } from "#ui/pokemon-info-container";
import { addTextObject, getTextColor } from "#ui/text";
import { UI } from "#ui/ui";
import { addUiThemeOverrides } from "#ui/ui-theme";
import {
  BooleanHolder,
  fixedInt,
  formatMoney,
  getBiomeName,
  getIvsFromId,
  isBetween,
  NumberHolder,
  randomString,
  randSeedInt,
  shiftCharCodes,
} from "#utils/common";
import { deepMergeSpriteData } from "#utils/data";
import { getEnumValues } from "#utils/enums";
import { getModifierPoolForType, getModifierType } from "#utils/modifier-utils";
import { getPokemonSpecies } from "#utils/pokemon-utils";
import i18next from "i18next";
import Phaser from "phaser";
import SoundFade from "phaser3-rex-plugins/plugins/soundfade";
import type UIPlugin from "phaser3-rex-plugins/templates/ui/ui-plugin";

const DEBUG_RNG = false;

export interface PokeballCounts {
  [pb: string]: number;
}

export type AnySound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound | Phaser.Sound.NoAudioSound;

export interface InfoToggle {
  toggleInfo(force?: boolean): void;
  isActive(): boolean;
}

export class BattleScene extends SceneBase {
  public rexUI: UIPlugin;
  public inputController: InputsController;
  public uiInputs: UiInputs;

  public sessionPlayTime: number | null = null;
  public lastSavePlayTime: number | null = null;
  public masterVolume = 0.5;
  public bgmVolume = 1;
  public fieldVolume = 1;
  public seVolume = 1;
  public uiVolume = 1;
  public gameSpeed = 1;
  public damageNumbersMode = 0;
  public reroll = false;
  public shopCursorTarget: number = ShopCursorTarget.REWARDS;
  public commandCursorMemory = false;
  public dexForDevs = false;
  public showMovesetFlyout = true;
  public showArenaFlyout = true;
  public showTimeOfDayWidget = true;
  public timeOfDayAnimation: EaseType = EaseType.NONE;
  public showLevelUpStats = true;
  public enableTutorials: boolean = import.meta.env.VITE_BYPASS_TUTORIAL === "1";
  public enableMoveInfo = true;
  public enableRetries = false;
  public hideIvs = false;
  // TODO: Remove all plain numbers in place of enums or `const object` equivalents for clarity
  /**
   * Determines the condition for a notification should be shown for Candy Upgrades
   * - 0 = 'Off'
   * - 1 = 'Passives Only'
   * - 2 = 'On'
   */
  public candyUpgradeNotification = 0;
  /**
   * Determines what type of notification is used for Candy Upgrades
   * - 0 = 'Icon'
   * - 1 = 'Animation'
   */
  public candyUpgradeDisplay = 0;
  public moneyFormat: MoneyFormat = MoneyFormat.NORMAL;
  public uiTheme: UiTheme = UiTheme.DEFAULT;
  public windowType = 0;
  public experimentalSprites = false;
  public musicPreference: MusicPreference = MusicPreference.ALLGENS;
  public moveAnimations = true;
  public expGainsSpeed: ExpGainsSpeed = ExpGainsSpeed.DEFAULT;
  public skipSeenDialogues = false;
  /**
   * Determines if the egg hatching animation should be skipped
   * - 0 = Never (never skip animation)
   * - 1 = Ask (ask to skip animation when hatching 2 or more eggs)
   * - 2 = Always (automatically skip animation when hatching 2 or more eggs)
   */
  public eggSkipPreference = 0;
  /**
   * Defines the {@linkcode ExpNotification | Experience gain display mode}.
   * @defaultValue {@linkcode ExpNotification.DEFAULT}
   */
  public expParty: ExpNotification = ExpNotification.DEFAULT;
  public hpBarSpeed = 0;
  public fusionPaletteSwaps = true;
  public enableTouchControls = false;
  public enableVibration = false;
  public showBgmBar = true;
  public hideUsername = false;
  /** Determines the selected battle style. */
  public battleStyle: BattleStyle = BattleStyle.SWITCH;
  /**
   * Defines whether or not to show type effectiveness hints
   * - true: Show hints for moves
   * - false: No hints
   */
  public typeHints = false;
  /** Selected type effectiveness chart; defaults to the pre-existing Hidden Epic rules. */
  public typeMatchupVersion: "original" | "hidden_epic" = "hidden_epic";

  public disableMenu = false;

  public gameData: GameData;
  public sessionSlotId: number;

  /** Manager for the phases active in the battle scene */
  public readonly phaseManager: PhaseManager;
  public field: Phaser.GameObjects.Container;
  public fieldUI: Phaser.GameObjects.Container;
  public charSprite: CharSprite;
  public pbTray: PokeballTray;
  public pbTrayEnemy: PokeballTray;
  public abilityBar: AbilityBar;
  public partyExpBar: PartyExpBar;
  public candyBar: CandyBar;
  public arenaBg: Phaser.GameObjects.Sprite;
  public arenaBgTransition: Phaser.GameObjects.Sprite;
  public arenaPlayer: ArenaBase;
  public arenaPlayerTransition: ArenaBase;
  public arenaEnemy: ArenaBase;
  public arenaNextEnemy: ArenaBase;
  public arena: Arena;
  public gameMode: GameMode;
  public score: number;
  public lockModifierTiers: boolean;
  public trainer: Phaser.GameObjects.Sprite;
  public companionTrainerSprite: Phaser.GameObjects.Sprite | null = null;
  public lastEnemyTrainer: Trainer | null;
  public currentBattle: Battle;
  /** 디 아더 300층: 0=피아나, 1=레쿠쟈 첫 대결, 2=레쿠쟈 최종 대결. */
  public theOther300Stage: 0 | 1 | 2 = 0;
  /** 어나더 400층: 0=일반, 1=일식/월식, 2=울트라. */
  public another400Stage: 0 | 1 | 2 = 0;
  public pokeballCounts: PokeballCounts;
  public money: number;
  public pokemonInfoContainer: PokemonInfoContainer;
  private party: PlayerPokemon[];
  private companionParty: PlayerPokemon[] = [];
  /** Session save data that pertains to Mystery Encounters */
  public mysteryEncounterSaveData: MysteryEncounterSaveData = new MysteryEncounterSaveData();
  /** If the previous wave was a MysteryEncounter, tracks the object with this variable. Mostly used for visual object cleanup */
  public lastMysteryEncounter?: MysteryEncounter;
  /** Combined Biome and Wave count text */
  private biomeWaveText: Phaser.GameObjects.Text;
  private moneyText: Phaser.GameObjects.Text;
  private scoreText: Phaser.GameObjects.Text;
  private roguePointText: Phaser.GameObjects.Text;
  private luckLabelText: Phaser.GameObjects.Text;
  private luckText: Phaser.GameObjects.Text;
  private markLuckText: Phaser.GameObjects.Text;
  private markLuckLabelText: Phaser.GameObjects.Text;
  private modifierBar: ModifierBar;
  private enemyModifierBar: ModifierBar;
  public arenaFlyout: ArenaFlyout;

  private fieldOverlay: Phaser.GameObjects.Rectangle;
  private shopOverlay: Phaser.GameObjects.Rectangle;
  private shopOverlayShown = false;
  private shopOverlayOpacity = 0.8;

  public modifiers: PersistentModifier[];
  private enemyModifiers: PersistentModifier[];
  public uiContainer: Phaser.GameObjects.Container;
  public ui: UI;

  public seed: string;
  public waveSeed: string;
  public waveCycleOffset: number;
  public offsetGym: boolean;

  public damageNumberHandler: DamageNumberHandler;
  private spriteSparkleHandler: PokemonSpriteSparkleHandler;

  public fieldSpritePipeline: FieldSpritePipeline;
  public spritePipeline: SpritePipeline;

  private bgm: AnySound;
  private bgmResumeTimer: Phaser.Time.TimerEvent | null;
  private bgmCache: Set<string> = new Set();
  private playTimeTimer: Phaser.Time.TimerEvent;

  public rngCounter = 0;
  public rngSeedOverride = "";
  public rngOffset = 0;

  public inputMethod: string;
  private infoToggles: InfoToggle[] = [];

  public eventManager: TimedEventManager;

  /**
   * Allows subscribers to listen for events
   *
   * Current Events:
   * - {@linkcode BattleSceneEventType.MOVE_USED} {@linkcode MoveUsedEvent}
   * - {@linkcode BattleSceneEventType.TURN_INIT} {@linkcode TurnInitEvent}
   * - {@linkcode BattleSceneEventType.TURN_END} {@linkcode TurnEndEvent}
   * - {@linkcode BattleSceneEventType.NEW_ARENA} {@linkcode NewArenaEvent}
   */
  public readonly eventTarget: EventTarget = new EventTarget();

  constructor() {
    super("battle");
    this.phaseManager = new PhaseManager();
    this.eventManager = new TimedEventManager();
    this.updateGameInfo();
    initGlobalScene(this);
  }

  loadPokemonAtlas(key: string, atlasPath: string, experimental?: boolean) {
    if (experimental === undefined) {
      experimental = this.experimentalSprites;
    }
    const variant = atlasPath.includes("variant/") || /_[0-3]$/.test(atlasPath);
    if (experimental) {
      experimental = hasExpSprite(key);
    }
    if (variant) {
      atlasPath = atlasPath.replace("variant/", "");
    }
    this.load.atlas(
      key,
      `images/pokemon/${variant ? "variant/" : ""}${experimental ? "exp/" : ""}${atlasPath}.png`,
      `images/pokemon/${variant ? "variant/" : ""}${experimental ? "exp/" : ""}${atlasPath}.json`,
    );
  }

  async preload() {
    if (DEBUG_RNG) {
      const originalRealInRange = Phaser.Math.RND.realInRange;
      Phaser.Math.RND.realInRange = function (min: number, max: number): number {
        const ret = originalRealInRange.apply(this, [min, max]);
        const args = ["RNG", ++this.rngCounter, ret / (max - min), `min: ${min} / max: ${max}`];
        args.push(`seed: ${this.rngSeedOverride || this.waveSeed || this.seed}`);
        if (this.rngOffset) {
          args.push(`offset: ${this.rngOffset}`);
        }
        console.log(...args);
        return ret;
      };
    }

    /**
     * These moves serve as fallback animations for other moves without loaded animations, and
     * must be loaded prior to game start.
     */
    const defaultMoves = [MoveId.TACKLE, MoveId.TAIL_WHIP, MoveId.FOCUS_ENERGY, MoveId.STRUGGLE];

    await Promise.all([
      this.initVariantData(),
      initCommonAnims().then(() => loadCommonAnimAssets(true)),
      Promise.all(defaultMoves.map(m => initMoveAnim(m))).then(() => loadMoveAnimAssets(defaultMoves, true)),
      this.initStarterColors(),
    ]).catch(reason => {
      throw new Error(`Unexpected error during BattleScene preLoad!\nReason: ${reason}`);
    });
  }

  create() {
    this.scene.remove(LoadingScene.KEY);
    initGameSpeed.apply(this);
    this.inputController = new InputsController();
    this.uiInputs = new UiInputs(this.inputController);

    this.gameData = new GameData();

    addUiThemeOverrides();

    this.load.setBaseURL();

    this.spritePipeline = new SpritePipeline(this.game);
    (this.renderer as Phaser.Renderer.WebGL.WebGLRenderer).pipelines.add("Sprite", this.spritePipeline);

    this.fieldSpritePipeline = new FieldSpritePipeline(this.game);
    (this.renderer as Phaser.Renderer.WebGL.WebGLRenderer).pipelines.add("FieldSprite", this.fieldSpritePipeline);

    this.launchBattle();

    // ✅ 콘솔 디버깅용 전역 노출
    (globalThis as any).globalScene = this;
    (globalThis as any).phaserGame = this.game; // (옵션) 있으면 더 편함
  }

  update() {
    this.ui?.update();
    updateTheOtherDiagnostics(this);

    // 디 아더 최종전: 피아나가 퇴장한 뒤 레쿠쟈 1·2페이즈가
    // 끝날 때까지 OTHER 바이옴의 적 발판을 화면에 유지한다.
    // 일반 전투나 300층 피아나 트레이너전(stage 0)에는 적용하지 않는다.
    const keepTheOtherRayquazaPlatform =
      this.gameMode?.modeId === GameModes.THEOTHER
      && this.currentBattle?.waveIndex === 300
      && this.theOther300Stage > 0
      && this.currentBattle.battleType === BattleType.WILD;

    // 피아나 격파 후 레쿠쟈 최종 격파까지 플레이어 측 OTHER 발판도 유지한다.
    // 기존 소환 연출에서 밀려난 경우에만 정위치로 복원한다.
    if (keepTheOtherRayquazaPlatform && this.arenaPlayer) {
      if (!this.arenaPlayer.visible) {
        this.arenaPlayer.setVisible(true);
      }
      if (this.arenaPlayer.x !== 0) {
        this.arenaPlayer.setX(0);
      }
    }

    if (keepTheOtherRayquazaPlatform && this.arenaEnemy) {
      if (!this.arenaEnemy.visible) {
        this.arenaEnemy.setVisible(true);
      }
      // 일반 조우 연출 완료 지점: 시작 위치 -280에서 +300 이동한 좌표.
      // 연속 전투 전환 과정에서 발판이 화면 밖으로 밀리는 현상을 방지한다.
      if (this.arenaEnemy.x !== 20) {
        this.arenaEnemy.setX(20);
      }
    }
  }

  launchBattle() {
    this.arenaBg = this.add.sprite(0, 0, "plains_bg");
    this.arenaBg.setName("sprite-arena-bg");
    this.arenaBgTransition = this.add.sprite(0, 0, "plains_bg");
    this.arenaBgTransition.setName("sprite-arena-bg-transition");

    for (const a of [this.arenaBgTransition, this.arenaBg]) {
      a.setPipeline(this.fieldSpritePipeline);
      a.setScale(6);
      a.setOrigin(0);
      a.setSize(320, 240);
    }

    const field = this.add.container(0, 0);
    field.setName("field");
    field.setScale(6);

    this.field = field;

    const fieldUI = this.add.container(0, this.game.canvas.height);
    fieldUI.setName("field-ui");
    fieldUI.setDepth(1);
    fieldUI.setScale(6);

    this.fieldUI = fieldUI;

    const transition = this.make.rexTransitionImagePack(
      {
        x: 0,
        y: 0,
        scale: 6,
        key: "loading_bg",
        origin: { x: 0, y: 0 },
      },
      true,
    );

    //@ts-expect-error (the defined types in the package are incromplete...)
    transition.transit({
      mode: "blinds",
      ease: "Cubic.easeInOut",
      duration: 1250,
    });
    transition.once("complete", () => {
      transition.destroy();
    });

    this.add.existing(transition);

    const uiContainer = this.add.container(0, 0);
    uiContainer.setName("ui");
    uiContainer.setDepth(2);
    uiContainer.setScale(6);

    this.uiContainer = uiContainer;

    const overlayWidth = this.scaledCanvas.width;
    const overlayHeight = this.scaledCanvas.height - 48;
    this.fieldOverlay = this.add.rectangle(0, overlayHeight * -1 - 48, overlayWidth, overlayHeight, 0x424242);
    this.fieldOverlay.setName("rect-field-overlay");
    this.fieldOverlay.setOrigin(0, 0);
    this.fieldOverlay.setAlpha(0);
    this.fieldUI.add(this.fieldOverlay);

    this.shopOverlay = this.add.rectangle(0, overlayHeight * -1 - 48, overlayWidth, overlayHeight, 0x070707);
    this.shopOverlay.setName("rect-shop-overlay");
    this.shopOverlay.setOrigin(0, 0);
    this.shopOverlay.setAlpha(0);
    this.fieldUI.add(this.shopOverlay);

    this.modifiers = [];
    this.enemyModifiers = [];

    this.modifierBar = new ModifierBar();
    this.modifierBar.setName("modifier-bar");
    this.add.existing(this.modifierBar);
    uiContainer.add(this.modifierBar);

    this.enemyModifierBar = new ModifierBar(true);
    this.enemyModifierBar.setName("enemy-modifier-bar");
    this.add.existing(this.enemyModifierBar);
    uiContainer.add(this.enemyModifierBar);

    this.charSprite = new CharSprite();
    this.charSprite.setName("sprite-char");
    this.charSprite.setup();

    this.fieldUI.add(this.charSprite);

    this.pbTray = new PokeballTray(true);
    this.pbTray.setName("pb-tray");
    this.pbTray.setup();

    this.pbTrayEnemy = new PokeballTray(false);
    this.pbTrayEnemy.setName("enemy-pb-tray");
    this.pbTrayEnemy.setup();

    this.fieldUI.add(this.pbTray);
    this.fieldUI.add(this.pbTrayEnemy);

    this.abilityBar = new AbilityBar();
    this.abilityBar.setName("ability-bar");
    this.abilityBar.setup();
    this.fieldUI.add(this.abilityBar);

    this.partyExpBar = new PartyExpBar();
    this.partyExpBar.setName("party-exp-bar");
    this.partyExpBar.setup();
    this.fieldUI.add(this.partyExpBar);

    this.candyBar = new CandyBar();
    this.candyBar.setName("candy-bar");
    this.candyBar.setup();
    this.fieldUI.add(this.candyBar);

    this.biomeWaveText = addTextObject(this.scaledCanvas.width - 2, 0, startingWave.toString(), TextStyle.BATTLE_INFO);
    this.biomeWaveText.setName("text-biome-wave");
    this.biomeWaveText.setOrigin(1, 0.5);
    this.fieldUI.add(this.biomeWaveText);

    this.moneyText = addTextObject(this.scaledCanvas.width - 2, 0, "", TextStyle.MONEY);
    this.moneyText.setName("text-money");
    this.moneyText.setOrigin(1, 0.5);
    this.fieldUI.add(this.moneyText);

    this.scoreText = addTextObject(this.scaledCanvas.width - 2, 0, "", TextStyle.PARTY, { fontSize: "54px" });
    this.scoreText.setName("text-score");
    this.scoreText.setOrigin(1, 0.5);
    this.fieldUI.add(this.scoreText);

    this.roguePointText = addTextObject(this.scaledCanvas.width - 2, 0, "", TextStyle.PARTY, { fontSize: "54px" });
    this.roguePointText.setName("text-log-points");
    this.roguePointText.setOrigin(1, 0.5);
    this.fieldUI.add(this.roguePointText);

    this.luckText = addTextObject(this.scaledCanvas.width - 2, 0, "", TextStyle.PARTY, { fontSize: "54px" });
    this.luckText.setName("text-luck");
    this.luckText.setOrigin(1, 0.5);
    this.luckText.setVisible(false);
    this.fieldUI.add(this.luckText);

    this.luckLabelText = addTextObject(
      this.scaledCanvas.width - 2,
      0,
      i18next.t("common:luckIndicator"),
      TextStyle.PARTY,
      { fontSize: "54px" },
    );
    this.luckLabelText.setName("text-luck-label");
    this.luckLabelText.setOrigin(1, 0.5);
    this.luckLabelText.setVisible(false);
    this.fieldUI.add(this.luckLabelText);

    this.markLuckText = addTextObject(this.scaledCanvas.width - 2, 0, "", TextStyle.PARTY, { fontSize: "54px" });
    this.markLuckText.setName("text-mark-luck");
    this.markLuckText.setOrigin(1, 0.5);
    this.markLuckText.setVisible(false);
    this.fieldUI.add(this.markLuckText);

    this.markLuckLabelText = addTextObject(this.scaledCanvas.width - 2, 0, "증표 행운", TextStyle.PARTY, {
      fontSize: "54px",
    });
    this.markLuckLabelText.setName("text-mark-luck-label");
    this.markLuckLabelText.setOrigin(1, 0.5);
    this.markLuckLabelText.setVisible(false);
    this.fieldUI.add(this.markLuckLabelText);

    this.arenaFlyout = new ArenaFlyout();
    this.fieldUI.add(this.arenaFlyout);
    this.fieldUI.moveBelow<Phaser.GameObjects.GameObject>(this.arenaFlyout, this.fieldOverlay);

    this.updateUIPositions();

    this.damageNumberHandler = new DamageNumberHandler();

    this.spriteSparkleHandler = new PokemonSpriteSparkleHandler();
    this.spriteSparkleHandler.setup();

    this.pokemonInfoContainer = new PokemonInfoContainer(this.scaledCanvas.width + 52, -this.scaledCanvas.height + 66);
    this.pokemonInfoContainer.setup();

    this.fieldUI.add(this.pokemonInfoContainer);

    this.party = [];
    this.companionParty = [];

    this.arenaPlayer = new ArenaBase(true);
    this.arenaPlayer.setName("arena-player");
    this.arenaPlayerTransition = new ArenaBase(true);
    this.arenaPlayerTransition.setName("arena-player-transition");
    this.arenaEnemy = new ArenaBase(false);
    this.arenaEnemy.setName("arena-enemy");
    this.arenaNextEnemy = new ArenaBase(false);
    this.arenaNextEnemy.setName("arena-next-enemy");

    this.arenaBgTransition.setVisible(false);
    this.arenaPlayerTransition.setVisible(false);
    this.arenaNextEnemy.setVisible(false);

    for (const a of [this.arenaPlayer, this.arenaPlayerTransition, this.arenaEnemy, this.arenaNextEnemy]) {
      if (a instanceof Phaser.GameObjects.Sprite) {
        a.setOrigin(0, 0);
      }
      field.add(a);
    }

    const trainer = this.addFieldSprite(
      0,
      0,
      `trainer_${this.gameData.gender === PlayerGender.FEMALE ? "f" : "m"}_back`,
    );

    trainer.setOrigin(0.5, 1);
    trainer.setName("sprite-trainer");

    field.add(trainer);

    this.trainer = trainer;

    // ========================================
    // 동료 트레이너 스프라이트
    // ========================================
    const companionSpriteKey = this.gameData.gender === PlayerGender.FEMALE ? "trainer_m_back_pb" : "trainer_f_back_pb";

    const companionTrainerSprite = this.addFieldSprite(0, 0, companionSpriteKey);

    companionTrainerSprite.setOrigin(0.5, 1);
    companionTrainerSprite.setName("sprite-companion-trainer");
    companionTrainerSprite.setVisible(false);

    field.add(companionTrainerSprite);

    this.companionTrainerSprite = companionTrainerSprite;

    this.anims.create({
      key: "prompt",
      frames: this.anims.generateFrameNumbers("prompt", { start: 1, end: 4 }),
      frameRate: 6,
      repeat: -1,
      showOnStart: true,
    });

    this.anims.create({
      key: "tera_sparkle",
      frames: this.anims.generateFrameNumbers("tera_sparkle", {
        start: 0,
        end: 12,
      }),
      frameRate: 18,
      repeat: 0,
      showOnStart: true,
      hideOnComplete: true,
    });

    this.reset(false, false, true);

    // Initialize UI-related aspects and then start the login phase.
    const ui = new UI();
    this.uiContainer.add(ui);
    this.ui = ui;
    ui.setup();

    this.phaseManager.toTitleScreen(true);
    this.phaseManager.shiftPhase();
  }

  initSession(): void {
    if (this.sessionPlayTime === null) {
      this.sessionPlayTime = 0;
    }
    if (this.lastSavePlayTime === null) {
      this.lastSavePlayTime = 0;
    }

    if (this.playTimeTimer) {
      this.playTimeTimer.destroy();
    }

    this.playTimeTimer = this.time.addEvent({
      delay: fixedInt(1000),
      repeat: -1,
      callback: () => {
        if (this.gameData) {
          this.gameData.gameStats.playTime++;
        }
        if (this.sessionPlayTime !== null) {
          this.sessionPlayTime++;
        }
        if (this.lastSavePlayTime !== null) {
          this.lastSavePlayTime++;
        }
      },
    });

    this.updateBiomeWaveText();
    this.updateMoneyText();
    this.updateScoreText();
    this.updateroguePointText();
  }

  async initExpSprites(): Promise<void> {
    if (expSpriteKeys.size > 0) {
      return;
    }
    const res = await this.cachedFetch("./exp-sprites.json");
    const keys = await res.json();
    if (!Array.isArray(keys)) {
      throw new Error("EXP Sprites were not array when fetched!");
    }

    // TODO: Optimize this
    for (const k of keys) {
      expSpriteKeys.add(k);
    }
  }

  /**
   * Initialize the variant data.
   * If experimental sprites are enabled, their entries are replaced via this method.
   */
  async initVariantData(): Promise<void> {
    clearVariantData();
    const otherVariantData = await this.cachedFetch("./images/pokemon/variant/_masterlist.json").then(r => r.json());
    for (const k of Object.keys(otherVariantData)) {
      variantData[k] = otherVariantData[k];
    }
    if (!this.experimentalSprites) {
      return;
    }
    const expVariantData = await this.cachedFetch("./images/pokemon/variant/_exp_masterlist.json").then(r => r.json());
    deepMergeSpriteData(variantData, expVariantData);
  }

  cachedFetch(url: string, init?: RequestInit): Promise<Response> {
    const manifest = this.game["manifest"];
    if (manifest) {
      const timestamp = manifest[`/${url.replace("./", "")}`];
      if (timestamp) {
        url += `?t=${timestamp}`;
      }
    }
    return fetch(url, init);
  }

  async initStarterColors(): Promise<void> {
    if (Object.keys(starterColors).length > 0) {
      // already initialized
      return;
    }
    const sc = await this.cachedFetch("./starter-colors.json").then(res => res.json());
    for (const key of Object.keys(sc)) {
      starterColors[key] = sc[key];
    }
  }

  public getCompanionParty(): PlayerPokemon[] {
    return this.companionParty;
  }

  // TODO: Add a `getPartyOnSide` function for getting the party of a pokemon
  public getPlayerParty(): PlayerPokemon[] {
    return this.party;
  }

  /**
   * @returns An array of {@linkcode PlayerPokemon} filtered from the player's party
   * that are {@linkcode Pokemon.isAllowedInBattle | allowed in battle}.
   */
  public getPokemonAllowedInBattle(): PlayerPokemon[] {
    return this.getPlayerParty().filter(p => p.isAllowedInBattle());
  }

  /**
   * @returns The first {@linkcode PlayerPokemon} that is {@linkcode getPlayerField on the field}
   * and {@linkcode PlayerPokemon.isActive is active}
   * (aka {@linkcode PlayerPokemon.isAllowedInBattle is allowed in battle}),
   * or `undefined` if there are no valid pokemon
   * @param includeSwitching Whether a pokemon that is currently switching out is valid, default `true`
   */
  public getPlayerPokemon(includeSwitching = true): PlayerPokemon | undefined {
    return this.getPlayerField().find(p => p.isActive() && (includeSwitching || p.switchOutStatus === false));
  }

  // TODO: Add `undefined` to return type
  /**
   * Returns an array of PlayerPokemon of length 1 or 2 depending on if in a double battle or not.
   * @param active - (Default `false`) Whether to consider only {@linkcode Pokemon.isActive | active} on-field pokemon
   * @returns array of {@linkcode PlayerPokemon}
   */
  public getPlayerField(active = false): PlayerPokemon[] {
    const playerPokemon = this.getPlayerParty()[0];

    const companionPokemon = this.currentBattle?.companionTrainer ? this.getCompanionParty()[0] : undefined;

    const field: PlayerPokemon[] = [];

    if (playerPokemon) {
      field.push(playerPokemon);
    }

    if (
      this.currentBattle?.double
      && companionPokemon
      && (companionPokemon.isAllowedInBattle() || companionPokemon.isOnField())
    ) {
      field.push(companionPokemon);
    } else if (this.currentBattle?.double && !companionManager.hasActive() && this.getPlayerParty()[1]) {
      field.push(this.getPlayerParty()[1]);
    }

    return field.filter(p => !active || p.isActive());
  }

  public canCompanionUseMega(): boolean {
    return this.getActiveModifiers(MegaEvolutionAccessModifier).length > 0;
  }

  public canCompanionUseGigantamax(): boolean {
    return this.getActiveModifiers(GigantamaxAccessModifier).length > 0;
  }

  public refreshActiveFieldPositions(): void {
    const double = this.currentBattle?.double;

    if (!double) {
      return;
    }

    // 플레이어측 실제 필드
    // [0] = 플레이어 포켓몬
    // [1] = 동료 포켓몬 또는 일반 더블의 두 번째 포켓몬
    const playerField = this.getPlayerField();

    const p0 = playerField[0];
    const p1 = playerField[1];

    if (p0?.isOnField?.()) {
      p0.setFieldPosition(p1?.isOnField?.() ? FieldPosition.LEFT : FieldPosition.CENTER, 0);

      p0.playAnim?.();
      p0.showInfo?.();
    }

    if (p1?.isOnField?.()) {
      p1.setFieldPosition(FieldPosition.RIGHT, 0);

      p1.playAnim?.();
      p1.showInfo?.();
    }

    // 적 필드
    const enemyField = this.getEnemyField();

    const e0 = enemyField[0];
    const e1 = enemyField[1];

    if (e0?.isOnField?.()) {
      e0.setFieldPosition(e1?.isOnField?.() ? FieldPosition.LEFT : FieldPosition.CENTER, 0);

      e0.playAnim?.();
      e0.showInfo?.();
    }

    if (e1?.isOnField?.()) {
      e1.setFieldPosition(FieldPosition.RIGHT, 0);

      e1.playAnim?.();
      e1.showInfo?.();
    }

    this.updateFieldScale?.();
  }

  public getEnemyParty(): EnemyPokemon[] {
    return this.currentBattle?.enemyParty ?? [];
  }

  public getPracticeDummy(): PracticeDummyEnemy | null {
    return (this.currentBattle as any)?.practiceDummy ?? null;
  }

  public refreshPracticeDummy(): void {
    const dummy = this.getPracticeDummy();
    if (!dummy) {
      return;
    }

    if (dummy.hp <= 0) {
      dummy.hp = dummy.maxHp;

      dummy.doSetStatus?.(StatusEffect.NONE);
      dummy.status = null;

      dummy.resetTurnData?.();
      dummy.resetSummonData?.();

      // ✅ 연습 인형 플래그 복구
      (dummy as any).isPracticeDummy = true;

      // battle 쪽 참조도 유지
      const battle = this.currentBattle as any;
      if (battle?.isPracticeBattle) {
        battle.practiceDummy = dummy;
      }

      console.log("[PRACTICE_DUMMY_REFRESH]", {
        name: dummy.getName?.(),
        hp: dummy.hp,
        maxHp: dummy.maxHp,
        isPracticeDummy: (dummy as any).isPracticeDummy,
      });
    }

    dummy.setVisible(true);
    dummy.setAlpha(1);

    dummy.showInfo?.();
    dummy.updateInfo?.();
    dummy.updateHpBar?.();
  }
  /**
   * @returns The first {@linkcode EnemyPokemon} that is {@linkcode getEnemyField | on the field}
   * and {@linkcode EnemyPokemon.isActive | is active}
   * (aka {@linkcode EnemyPokemon.isAllowedInBattle | is allowed in battle}),
   * or `undefined` if there are no valid pokemon
   * @param includeSwitching Whether a pokemon that is currently switching out is valid, default `true`
   */
  public getEnemyPokemon(includeSwitching = true): EnemyPokemon | undefined {
    if ((this.currentBattle as any)?.isPracticeBattle) {
      const dummy = (this.currentBattle as any).practiceDummy as EnemyPokemon | undefined;
      return dummy && dummy.isActive?.() ? dummy : undefined;
    }

    return this.getEnemyField().find(p => p.isActive() && (includeSwitching || p.switchOutStatus === false));
  }

  /**
   * Returns an array of EnemyPokemon of length 1 or 2 depending on if in a double battle or not.
   * Does not actually check if the pokemon are on the field or not.
   * @returns array of {@linkcode EnemyPokemon}
   */
  public getEnemyField(): EnemyPokemon[] {
    if ((this.currentBattle as any)?.isPracticeBattle) {
      const battle = this.currentBattle as any;

      return [battle.practiceDummy, battle.practiceDummy2].filter(Boolean) as EnemyPokemon[];
    }

    const party = this.getEnemyParty();

    // ✅ 몬스터소굴에서는 실제 Phaser field에 올라온 적을
    // 현재 전투 필드의 적으로 취급한다.
    if (monsterHouseManager.isActive()) {
      const actualFieldEnemies = party.filter(
        pokemon => this.field?.getIndex(pokemon) >= 0 && !pokemon.switchOutStatus,
      );

      if (actualFieldEnemies.length > 0) {
        return actualFieldEnemies.slice(0, this.currentBattle?.double ? 2 : 1);
      }
    }

    // 기존 일반 전투 동작
    // 동료 때문에 원래 싱글 전투를 강제로 더블로 만든 경우,
    // 적은 원래대로 1마리만 필드에 둔다.
    if ((this.currentBattle as any)?.companionForcedDouble) {
      return party.slice(0, 1);
    }

    // 원래부터 더블 전투였던 경우는 기존대로 2마리
    return party.slice(0, Math.min(party.length, this.currentBattle?.double ? 2 : 1));
  }

  /**
   * Returns an array of Pokemon on both sides of the battle - player first, then enemy.
   * Does not actually check if the pokemon are on the field or not, and always has length 4 regardless of battle type.
   * @param activeOnly - Whether to consider only active pokemon (as described by {@linkcode Pokemon.isActive()}); default `false`.
   * If `true`, will also remove all `null` values from the array.
   * @returns An array of {@linkcode Pokemon}, as described above.
   */
  public getField(activeOnly = false): Pokemon[] {
    const ret = new Array(4).fill(null);
    const playerField = this.getPlayerField();
    const enemyField = this.getEnemyField();
    ret.splice(0, playerField.length, ...playerField);
    ret.splice(2, enemyField.length, ...enemyField);
    return activeOnly ? ret.filter(p => p?.isActive()) : ret;
  }

  /**
   * Attempt to redirect a move in double battles from a fainted/removed Pokemon to its ally.
   * @param removedPokemon - The {@linkcode Pokemon} having been removed from the field.
   * @param allyPokemon - The {@linkcode Pokemon} allied with the removed Pokemon; will have moves redirected to it
   */
  redirectPokemonMoves(removedPokemon: Pokemon, allyPokemon: Pokemon): void {
    this.phaseManager.redirectMoves(removedPokemon, allyPokemon);
  }

  /**
   * Returns the ModifierBar of this scene, which is declared private and therefore not accessible elsewhere
   * @param isEnemy - Whether to return the enemy modifier bar instead of the player bar; default `false`
   * @returns The {@linkcode ModifierBar} for the given side of the field
   */
  getModifierBar(isEnemy = false): ModifierBar {
    return isEnemy ? this.enemyModifierBar : this.modifierBar;
  }

  public givePracticeRentalModifier(pokemon: Pokemon, modifierTypeFunc: ModifierTypeFunc, stackCount = 1): void {
    const modifierType = getModifierType(modifierTypeFunc);

    // 지닌도구 타입만 허용
    if (!(modifierType instanceof PokemonHeldItemModifierType)) {
      console.warn("[PRACTICE_RENTAL_INVALID]", modifierType?.id);
      return;
    }

    // 실제 Modifier 생성
    const modifier = modifierType.newModifier(pokemon.id, stackCount) as PokemonHeldItemModifier;

    modifier.pokemonId = pokemon.id;
    modifier.isPracticeRental = true;

    // 적용
    this.modifiers.push(modifier);

    // UI 갱신
    this.updateModifiers(true);

    console.log("[PRACTICE_RENTAL_GRANTED]", pokemon.name, modifier.type?.id, stackCount);
  }

  public applyPracticeStackGrowth(pokemon: Pokemon): void {
    if (!(this.currentBattle as any)?.isPracticeBattle) {
      return;
    }

    if (!pokemon?.isPlayer?.()) {
      return;
    }

    const result = (globalScene as any).practiceTurnResult;

    if (!result) {
      return;
    }

    result.playerDamageFactors ??= [];

    const arr = result.playerDamageFactors;

    const incStack = (mod: any, label: string) => {
      if (!mod) {
        return;
      }

      const max = mod.getMaxHeldItemCount?.(pokemon) ?? mod.getMaxHeldItemCount?.() ?? 1;

      const before = mod.stackCount ?? mod.getStackCount?.() ?? 1;

      if (before >= max) {
        return;
      }

      if (typeof mod.incrementStackCount === "function") {
        mod.incrementStackCount();
      } else {
        mod.stackCount = before + 1;
      }

      const after = mod.stackCount ?? mod.getStackCount?.() ?? before + 1;

      arr.push(`${label} 스택 ${before}→${after}`);

      console.log("[PRACTICE_STACK_GROWTH]", {
        pokemon: pokemon.name,
        label,
        before,
        after,
        max,
      });
    };

    const held = pokemon.getHeldItems();

    incStack(
      held.find(m => m instanceof StackingPowerBoosterModifier),
      "누적위력",
    );

    incStack(
      held.find(m => m instanceof PokemonDefensiveStatModifier),
      "돌격조끼",
    );

    incStack(
      held.find(m => m instanceof SpeedStatModifier),
      "구애스카프",
    );

    incStack(
      held.find(m => m instanceof SpAtkStatModifier),
      "구애안경",
    );

    incStack(
      held.find(m => m instanceof AtkStatModifier),
      "구애머리띠",
    );

    this.updateModifiers(pokemon.isPlayer(), true);

    pokemon.updateInfo?.();
  }

  public givePracticeRentalModifierType(
    pokemon: Pokemon,
    modifierType: PokemonHeldItemModifierType,
    stackCount = 1,
  ): void {
    if (!pokemon || typeof pokemon.id !== "number") {
      console.warn("[PRACTICE_RENTAL_INVALID_POKEMON]", pokemon);
      return;
    }

    const modifier = modifierType.newModifier(pokemon.id, stackCount) as PokemonHeldItemModifier;

    modifier.pokemonId = pokemon.id;
    modifier.isPracticeRental = true;

    // 대타출동 인형은 enemy side라 enemyModifiers에 넣어야 함
    if ((pokemon as any).isPracticeDummy) {
      modifier.isPracticeRental = true;

      // 실제 전투 계산용
      this.enemyModifiers.push(modifier);

      // 연습모드 전용 추적용
      (this as any).practiceRentalModifiers ??= [];
      (this as any).practiceRentalModifiers.push(modifier);

      console.log("[PRACTICE_RENTAL_DUMMY_DIRECT_ADDED]", {
        pokemon: pokemon.name,
        pokemonId: pokemon.id,
        modifier: modifier.type?.id,
        count: (this as any).practiceRentalModifiers.length,
        enemyCount: this.enemyModifiers.length,
      });

      // 중요
      this.updateModifiers(false, true);

      return;
    }

    // 일반 플레이어 포켓몬
    const added = this.addModifier(modifier, false, false, false, true);

    console.log("[PRACTICE_RENTAL_PLAYER_ADDED]", {
      pokemon: pokemon.name,
      pokemonId: pokemon.id,
      modifier: modifier.type?.id,
      added,
    });
  }

  // store info toggles to be accessible by the ui
  addInfoToggle(...infoToggles: InfoToggle[]): void {
    this.infoToggles.push(...infoToggles);
  }

  // return the stored info toggles; used by ui-inputs
  getInfoToggles(activeOnly = false): InfoToggle[] {
    return activeOnly ? this.infoToggles.filter(t => t?.isActive()) : this.infoToggles;
  }

  /**
   * Return the {@linkcode Pokemon} associated with a given ID.
   * @param pokemonId - The ID whose Pokemon will be retrieved.
   * @returns The {@linkcode Pokemon} associated with the given id.
   * Returns `null` if the ID is `undefined` or not present in either party.
   */
  getPokemonById(pokemonId: number | undefined): Pokemon | null {
    if (pokemonId == null) {
      return null;
    }

    const party = (this.getPlayerParty() as Pokemon[]).concat(this.getCompanionParty(), this.getEnemyParty());

    return party.find(p => p.id === pokemonId) ?? null;
  }

  addPlayerPokemon(
    species: PokemonSpecies,
    level: number,
    abilityIndex?: number,
    formIndex?: number,
    gender?: Gender,
    shiny?: boolean,
    variant?: Variant,
    ivs?: number[],
    nature?: Nature,
    dataSource?: Pokemon | PokemonData,
    postProcess?: (playerPokemon: PlayerPokemon) => void,
  ): PlayerPokemon {
    const pokemon = new PlayerPokemon(
      species,
      level,
      abilityIndex,
      formIndex,
      gender,
      shiny,
      variant,
      ivs,
      nature,
      dataSource,
    );

    // ✅ 여기서 "dataSource -> runtime pokemon" 복원 (init 전에!)
    if (dataSource) {
      const ds: any = dataSource;

      // PokemonData든 Pokemon이든 둘 다 커버
      const usedTMs = ds.usedTMs ?? ds.data?.usedTMs ?? [];
      const usedTRs = ds.usedTRs ?? ds.data?.usedTRs ?? [];
      const usedZMoves = ds.usedZMoves ?? ds.data?.usedZMoves ?? [];

      // ✅ 참조 공유 방지(중요): clone
      pokemon.usedTMs = [...usedTMs];
      pokemon.usedTRs = [...usedTRs];
      pokemon.usedZMoves = [...usedZMoves];

      // (선택) 프로젝트에서 pokemon.data를 실제로 쓰는 구조면 같이 맞춰주기
      const anyP: any = pokemon as any;
      if (anyP.data) {
        anyP.data.usedTMs = [...pokemon.usedTMs];
        anyP.data.usedTRs = [...pokemon.usedTRs];
        anyP.data.usedZMoves = [...pokemon.usedZMoves];
      }
    }

    if (postProcess) {
      postProcess(pokemon);
    }

    if (Overrides.IVS_OVERRIDE === null) {
      // do nothing
    } else if (Array.isArray(Overrides.IVS_OVERRIDE)) {
      if (Overrides.IVS_OVERRIDE.length !== 6) {
        throw new Error("The Player IVs override must be an array of length 6 or a number!");
      }
      if (Overrides.IVS_OVERRIDE.some(value => !isBetween(value, 0, 31))) {
        throw new Error("All IVs in the player IV override must be between 0 and 31!");
      }
      pokemon.ivs = Overrides.IVS_OVERRIDE;
    } else {
      if (!isBetween(Overrides.IVS_OVERRIDE, 0, 31)) {
        throw new Error("The Player IV override must be a value between 0 and 31!");
      }
      pokemon.ivs = new Array(6).fill(Overrides.IVS_OVERRIDE);
    }

    if (Overrides.NATURE_OVERRIDE !== null) {
      pokemon.nature = Overrides.NATURE_OVERRIDE;
    }

    pokemon.init();
    return pokemon;
  }

  addPracticeDummyEnemy(): PracticeDummyEnemy {
    const dummy = new PracticeDummyEnemy(220, 75);

    this.add.existing(dummy);
    this.field.add(dummy);

    return dummy;
  }

  addMysteryMonster(
    mysterySpecies: MysteryMonsterSpecies,
    level: number,
    trainerSlot: TrainerSlot,
    boss = false,
    dataSource?: PokemonData,
  ): MysteryMonster {
    const monster = new MysteryMonster(mysterySpecies, level, trainerSlot, boss, dataSource);

    monster.init();

    console.log("[MYSTERY_MONSTER_SPAWN]", {
      name: monster.name,
      level: monster.level,
      mysterySpeciesId: mysterySpecies.id,
      spriteKey: mysterySpecies.spriteKey,
      types: monster.getTypes(),
      ability: monster.getAbility()?.name,
      stats: monster.stats,
      loaded: !!dataSource,
    });

    return monster;
  }

  addEnemyPokemon(
    species: PokemonSpecies,
    level: number,
    trainerSlot: TrainerSlot,
    boss = false,
    shinyLock = false,
    dataSource?: PokemonData,
    postProcess?: (enemyPokemon: EnemyPokemon) => void,
  ): EnemyPokemon {
    if (Overrides.ENEMY_LEVEL_OVERRIDE > 0) {
      level = Overrides.ENEMY_LEVEL_OVERRIDE;
    }
    if (Overrides.ENEMY_SPECIES_OVERRIDE) {
      species = getPokemonSpecies(Overrides.ENEMY_SPECIES_OVERRIDE);
      // The fact that a Pokemon is a boss or not can change based on its Species and level
      boss = this.getEncounterBossSegments(this.currentBattle.waveIndex, level, species) > 1;
    }

    const pokemon = new EnemyPokemon(species, level, trainerSlot, boss, shinyLock, dataSource);
    function watchHp(p: any, label: string) {
      let _hp = p.hp;

      Object.defineProperty(p, "hp", {
        get() {
          return _hp;
        },
        set(v: number) {
          if (v !== _hp) {
            const max = p.getMaxHp?.() ?? p.getStat?.(0) ?? "?";
            console.log(`[HP_SET][${label}] ${p.getName?.() ?? "??"} ${_hp} -> ${v} (max=${max})`);
            console.trace(`[HP_SET_TRACE][${label}]`);
          }
          _hp = v;
        },
        configurable: true,
      });
    }

    // ✅ “무조건” 여기서 감시 시작 (원인 추적 끝날 때까지)
    watchHp(pokemon as any, "ENEMY_SPAWN");

    // 기존 로직
    if (Overrides.ENEMY_FUSION_OVERRIDE) {
      pokemon.generateFusionSpecies();
    }

    if (boss && !dataSource) {
      const secondaryIvs = getIvsFromId(randSeedInt(4294967296));

      for (let s = 0; s < pokemon.ivs.length; s++) {
        pokemon.ivs[s] = Math.round(
          Phaser.Math.Linear(
            Math.min(pokemon.ivs[s], secondaryIvs[s]),
            Math.max(pokemon.ivs[s], secondaryIvs[s]),
            0.75,
          ),
        );
      }
    }
    if (postProcess) {
      postProcess(pokemon);
    }

    if (Overrides.ENEMY_IVS_OVERRIDE === null) {
      // do nothing
    } else if (Array.isArray(Overrides.ENEMY_IVS_OVERRIDE)) {
      if (Overrides.ENEMY_IVS_OVERRIDE.length !== 6) {
        throw new Error("The Enemy IVs override must be an array of length 6 or a number!");
      }
      if (Overrides.ENEMY_IVS_OVERRIDE.some(value => !isBetween(value, 0, 31))) {
        throw new Error("All IVs in the enemy IV override must be between 0 and 31!");
      }
      pokemon.ivs = Overrides.ENEMY_IVS_OVERRIDE;
    } else {
      if (!isBetween(Overrides.ENEMY_IVS_OVERRIDE, 0, 31)) {
        throw new Error("The Enemy IV override must be a value between 0 and 31!");
      }
      pokemon.ivs = new Array(6).fill(Overrides.ENEMY_IVS_OVERRIDE);
    }

    if (Overrides.ENEMY_NATURE_OVERRIDE !== null) {
      pokemon.nature = Overrides.ENEMY_NATURE_OVERRIDE;
    }

    pokemon.init();
    if (!dataSource) normalizeTrainerGimmickMember(pokemon, this.getEnemyParty());
    (pokemon as any).debugHp?.("AFTER_ENEMY_INIT");
    return pokemon;
  }

  /**
   * Removes a {@linkcode PlayerPokemon} from the party, and clears modifiers for that Pokemon's id
   * Useful for MEs/Challenges that remove Pokemon from the player party temporarily or permanently
   * @param pokemon
   * @param destroy Default true. If true, will destroy the {@linkcode PlayerPokemon} after removing
   */
  removePokemonFromPlayerParty(pokemon: PlayerPokemon, destroy = true) {
    if (!pokemon) {
      return;
    }

    const partyIndex = this.party.indexOf(pokemon);
    this.party.splice(partyIndex, 1);
    if (destroy) {
      this.field.remove(pokemon, true);
      pokemon.destroy();
    }
    this.updateModifiers(true);
  }

  addPokemonIcon(
    pokemon: Pokemon,
    x: number,
    y: number,
    originX = 0.5,
    originY = 0.5,
    ignoreOverride = true,
    useIllusion = false,
  ): Phaser.GameObjects.Container {
    const container = this.add //
      .container(x, y)
      .setName(`${pokemon.name}-icon`);

    const icon = this.add
      .sprite(0, 0, pokemon.getIconAtlasKey(ignoreOverride, useIllusion))
      .setName(`sprite-${pokemon.name}-icon`)
      .setFrame(pokemon.getIconId(ignoreOverride, useIllusion))
      .setOrigin(0.5, 0);
    // Temporary fix to show pokemon's default icon if variant icon doesn't exist
    if (icon.frame.name !== pokemon.getIconId(ignoreOverride, useIllusion)) {
      console.log(`${pokemon.name}'s variant icon does not exist. Replacing with default.`);
      const temp = pokemon.shiny;
      pokemon.shiny = false;
      icon.setTexture(pokemon.getIconAtlasKey(ignoreOverride, useIllusion));
      icon.setFrame(pokemon.getIconId(true, useIllusion));
      pokemon.shiny = temp;
    }
    icon.setOrigin(0.5, 0);

    container.add(icon);

    if (pokemon.isFusion(useIllusion)) {
      const fusionIcon = this.add
        .sprite(0, 0, pokemon.getFusionIconAtlasKey(ignoreOverride, useIllusion))
        .setName("sprite-fusion-icon")
        .setOrigin(0.5, 0)
        .setFrame(pokemon.getFusionIconId(ignoreOverride, useIllusion));

      const originalWidth = icon.width;
      const originalHeight = icon.height;
      const originalFrame = icon.frame;

      const iconHeight = (icon.frame.cutHeight <= fusionIcon.frame.cutHeight ? Math.ceil : Math.floor)(
        (icon.frame.cutHeight + fusionIcon.frame.cutHeight) / 4,
      );

      // Inefficient, but for some reason didn't work with only the unique properties as part of the name
      const iconFrameId = `${icon.frame.name}f${fusionIcon.frame.name}`;

      if (!icon.frame.texture.has(iconFrameId)) {
        icon.frame.texture.add(
          iconFrameId,
          icon.frame.sourceIndex,
          icon.frame.cutX,
          icon.frame.cutY,
          icon.frame.cutWidth,
          iconHeight,
        );
      }

      icon.setFrame(iconFrameId);

      fusionIcon.y = icon.frame.cutHeight;

      const originalFusionFrame = fusionIcon.frame;

      const fusionIconY = fusionIcon.frame.cutY + icon.frame.cutHeight;
      const fusionIconHeight = fusionIcon.frame.cutHeight - icon.frame.cutHeight;

      // Inefficient, but for some reason didn't work with only the unique properties as part of the name
      const fusionIconFrameId = `${fusionIcon.frame.name}f${icon.frame.name}`;

      if (!fusionIcon.frame.texture.has(fusionIconFrameId)) {
        fusionIcon.frame.texture.add(
          fusionIconFrameId,
          fusionIcon.frame.sourceIndex,
          fusionIcon.frame.cutX,
          fusionIconY,
          fusionIcon.frame.cutWidth,
          fusionIconHeight,
        );
      }
      fusionIcon.setFrame(fusionIconFrameId);

      const frameY = (originalFrame.y + originalFusionFrame.y) / 2;
      icon.frame.y = frameY;
      fusionIcon.frame.y = frameY;

      container.add(fusionIcon);

      if (originX !== 0.5) {
        container.x -= originalWidth * (originX - 0.5);
      }
      if (originY !== 0) {
        container.y -= originalHeight * originY;
      }
    } else {
      if (originX !== 0.5) {
        container.x -= icon.width * (originX - 0.5);
      }
      if (originY !== 0) {
        container.y -= icon.height * originY;
      }
    }

    return container;
  }

  setSeed(seed: string): void {
    this.seed = seed;
    this.rngCounter = 0;
    this.waveCycleOffset = this.getGeneratedWaveCycleOffset();
    this.offsetGym = this.gameMode.isClassic && this.getGeneratedOffsetGym();
  }

  /**
   * Generates a random number using the current battle's seed
   *
   * This calls {@linkcode Battle.randSeedInt}({@linkcode range}, {@linkcode min}) in `src/battle.ts`
   * which calls {@linkcode randSeedInt randSeedInt}({@linkcode range}, {@linkcode min}) in `src/utils.ts`
   *
   * @param range How large of a range of random numbers to choose from. If {@linkcode range} <= 1, returns {@linkcode min}
   * @param min The minimum integer to pick, default `0`
   * @returns A random integer between {@linkcode min} and ({@linkcode min} + {@linkcode range} - 1)
   */
  randBattleSeedInt(range: number, min = 0): number {
    return this.currentBattle?.randSeedInt(range, min);
  }

  // TODO: Break up function - this does far too much in 1 sitting
  reset(clearScene = false, clearData = false, reloadI18n = false): void {
    // 새로운 플레이로 전환할 때 이전 캘리몬 분노/추격 상태를 제거한다.
    // 저장판 이어하기는 game-data.ts의 loadSaveData()에서 다시 복원한다.
    kecleonShopManager.resetRunState();
    mysteryTimeManager.resetRunState();

    if (clearData) {
      this.gameData = new GameData();
    }

    // ========================================
    // 트레이닝 전략 초기화
    // ========================================
    trainerStrategyManager.reset();
    trainerCardManager.resetRun();

    console.log("[TRAINER_RUN_RESET]", {
      strategy: trainerStrategyManager.currentId,
      slots: trainerCardManager.getSlotTypes().length,
      cards: trainerCardManager.exportSaveData().owned.length,
    });

    this.gameMode = getGameMode(GameModes.CLASSIC);

    this.disableMenu = false;

    this.score = 0;
    this.money = 0;

    this.lockModifierTiers = false;

    this.pokeballCounts = Object.fromEntries(getEnumValues(PokeballType).map(t => [t, 0]));
    this.pokeballCounts[PokeballType.POKEBALL] += 5;
    if (Overrides.POKEBALL_OVERRIDE.active) {
      this.pokeballCounts = Overrides.POKEBALL_OVERRIDE.pokeballs;
    }

    this.modifiers = [];
    this.enemyModifiers = [];
    this.modifierBar.removeAll(true);
    this.enemyModifierBar.removeAll(true);

    for (const p of this.getPlayerParty()) {
      p.destroy();
    }
    this.party = [];

    for (const p of this.getCompanionParty()) {
      p.destroy();
    }
    this.companionParty = [];

    for (const p of this.getEnemyParty()) {
      p.destroy();
    }

    // If this is a ME, clear any residual visual sprites before reloading
    if (this.currentBattle?.mysteryEncounter?.introVisuals) {
      this.field.remove(this.currentBattle.mysteryEncounter?.introVisuals, true);
    }

    //@ts-expect-error  - allowing `null` for currentBattle causes a lot of trouble
    this.currentBattle = null; // TODO: resolve ts-ignore

    // Reset RNG after end of game or save & quit.
    // This needs to happen after clearing this.currentBattle or the seed will be affected by the last wave played
    this.setSeed(Overrides.SEED_OVERRIDE || randomString(24));
    console.log("Seed:", this.seed);
    this.resetSeed();

    this.biomeWaveText.setText(startingWave.toString());
    this.biomeWaveText.setVisible(false);

    this.updateMoneyText();
    this.moneyText.setVisible(false);

    this.updateScoreText();
    this.scoreText.setVisible(false);

    this.updateroguePointText();
    this.roguePointText.setVisible(false);

    [this.luckLabelText, this.luckText, this.markLuckLabelText, this.markLuckText].forEach(t => {
      t.setVisible(false);
    });

    const startingBiome = Overrides.STARTING_BIOME_OVERRIDE ?? this.gameMode.getStartingBiome();

    console.log("[RESET_STARTING_BIOME]", {
      override: Overrides.STARTING_BIOME_OVERRIDE,
      gameModeBiome: this.gameMode.getStartingBiome(),
      startingBiome,
      biomeName: BiomeId[startingBiome],
      biomeNameType: typeof BiomeId[startingBiome],
    });

    this.newArena(startingBiome);

    this.field.setVisible(true);

    this.arenaBgTransition.setPosition(0, 0);
    this.arenaPlayer.setPosition(300, 0);
    this.arenaPlayerTransition.setPosition(0, 0);
    this.arenaEnemy.setPosition(-280, 0);
    this.arenaNextEnemy.setPosition(-280, 0);
    this.arenaNextEnemy.setVisible(false);

    this.arena.init();

    this.trainer.setTexture(`trainer_${this.gameData.gender === PlayerGender.FEMALE ? "f" : "m"}_back`);
    this.trainer.setPosition(406, 186);
    this.trainer.setVisible(true);

    if (this.companionTrainerSprite) {
      this.companionTrainerSprite.setTexture("trainer_m_back");
      this.companionTrainerSprite.setPosition(406, 186);
      this.companionTrainerSprite.setVisible(false);
    }
    this.mysteryEncounterSaveData = new MysteryEncounterSaveData();

    this.updateGameInfo();

    if (reloadI18n) {
      const localizable: Localizable[] = [
        ...allSpecies,
        ...allMoves,
        ...getEnumValues(ModifierPoolType)
          .map(mpt => getModifierPoolForType(mpt))
          .flatMap(mp =>
            Object.values(mp)
              .flat()
              .map(mt => mt.modifierType)
              .filter((mt): mt is ModifierType & Localizable => "localize" in mt && typeof mt.localize === "function"),
          ),
      ];
      for (const item of localizable) {
        item.localize();
      }
    }

    if (clearScene) {
      // Reload variant data in case sprite set has changed
      this.initVariantData();

      this.fadeOutBgm(250, false);
      this.tweens.add({
        targets: [this.uiContainer],
        alpha: 0,
        duration: 250,
        ease: "Sine.easeInOut",
        onComplete: () => {
          this.ui.freeUIData();
          this.uiContainer.remove(this.ui, true);
          this.uiContainer.destroy();
          this.children.removeAll(true);
          // TODO: Do we even need this?
          this.game.domContainer.innerHTML = "";
          // TODO: `launchBattle` calls `reset(false, false, true)`
          this.launchBattle();
        },
      });
    }
  }

  getDoubleBattleChance(newWaveIndex: number, playerField: PlayerPokemon[]) {
    const doubleChance = new NumberHolder(newWaveIndex % 10 === 0 ? 32 : 8);
    this.applyModifiers(DoubleBattleChanceBoosterModifier, true, doubleChance);
    for (const p of playerField) {
      applyAbAttrs("DoubleBattleChanceAbAttr", { pokemon: p, chance: doubleChance });
    }
    return Math.max(doubleChance.value, 1);
  }

  isNewBiome(currentBattle = this.currentBattle) {
    // 워프는 기존 바이옴 전환 페이즈를 사용하며 웨이브 증가 규칙은 유지합니다.
    if (getTrapWarpDestination(currentBattle) !== undefined) {
      return true;
    }
    const isWaveIndexMultipleOfTen = !(currentBattle.waveIndex % 10);

    const isEndlessOrDaily = this.gameMode.hasShortBiomes || this.gameMode.isDaily;

    const isEndlessFifthWave = this.gameMode.hasShortBiomes && currentBattle.waveIndex % 5 === 0;

    const isWaveIndexMultipleOfFiftyMinusOne = currentBattle.waveIndex % 50 === 49;

    const isWeeklyOrMonthlyFinalApproach =
      (this.gameMode.modeId === GameModes.WEEKLY || this.gameMode.modeId === GameModes.MONTHLY)
      && this.gameMode.isWaveFinal(currentBattle.waveIndex + 1);

    const isNewBiome =
      isWaveIndexMultipleOfTen
      || isEndlessFifthWave
      || (isEndlessOrDaily && isWaveIndexMultipleOfFiftyMinusOne)
      || isWeeklyOrMonthlyFinalApproach;

    return isNewBiome;
  }

  newBattle(
    waveIndex?: number,
    battleType?: BattleType,
    trainerData?: TrainerData,
    double?: boolean,
    mysteryEncounterType?: MysteryEncounterType,
  ): Battle {
    const _startingWave = startingWave.toString();
    // 디 아더 최종전은 300층에서 피아나 → 레쿠쟈 1차 → 레쿠쟈 2차로 연속 진행합니다.
    // NewBattlePhase가 인수 없이 newBattle()을 호출해도 301층으로 넘어가지 않게 합니다.
    const continueTheOther300 =
      this.gameMode.modeId === GameModes.THEOTHER && this.currentBattle?.waveIndex === 300 && this.theOther300Stage > 0;
    const newWaveIndex = continueTheOther300
      ? 300
      : (waveIndex ?? (this.currentBattle?.waveIndex ?? Number(_startingWave) - 1) + 1);

    // 400층은 항상 네크로즈마 야생 보스전으로 고정합니다.
    // 전투 도중 폼을 바꾸므로 다음 층을 만들거나 플레이어를 회복하지 않습니다.
    if (this.gameMode.modeId === GameModes.ANOTHER && newWaveIndex === 400) {
      this.another400Stage = 0;
      battleType = BattleType.WILD;
      trainerData = undefined;
      double = false;
    }

    // 디 아더 최종전: 재접속/로드로 300층을 명시적으로 다시 시작하는 경우
    // 메모리의 stage는 초기값 0이므로 저장된 야생전 설정 대신 피아나 고정전을 재생성한다.
    // 현재 실행 중인 300층 연속 전투(stage 1/2)는 건드리지 않는다.
    if (
      this.gameMode.modeId === GameModes.THEOTHER
      && newWaveIndex === 300
      && waveIndex === 300
      && this.theOther300Stage === 0
    ) {
      trainerData = undefined;
      battleType = BattleType.TRAINER;
      console.log("[THEOTHER_300_RESTART_FROM_ZINNIA]", { wave: newWaveIndex });
    }

    if (isProtectedSideEventWave(newWaveIndex)) {
      if (kecleonShopManager.isTheftBattleActive()) kecleonShopManager.finishTheftChase();
      if (kecleonShopManager.hasShop()) kecleonShopManager.clearShop();
      if (monsterHouseManager.isActive()) monsterHouseManager.reset();
      if (mysteryTimeManager.isActive()) {
        mysteryTimeManager.reset();
        this.toggleMysteryTimeGrayscale(false);
      }
    }

    let newDouble: boolean | undefined;
    let newBattleType: BattleType;
    let newTrainer: Trainer | undefined;

    // ★ 여기
    const catchQuest = questManager
      .getQuests()
      .find(
        quest =>
          quest.accepted
          && !quest.completed
          && quest.objectiveType === "CATCH_POKEMON"
          && quest.targetSpeciesId !== undefined
          && quest.targetCatchWave === newWaveIndex,
      );

    let battleConfig: FixedBattleConfig | null = null;

    // 300층 피아나 승리 후에는 같은 층에서 레쿠쟈 야생 보스전으로 전환.
    const isTheOtherRayquaza =
      this.gameMode.modeId === GameModes.THEOTHER && newWaveIndex === 300 && this.theOther300Stage > 0;

    // 디 아더 스토리 몬스터전. 피아나 고정 트레이너전(245, 295, 300)은 제외.
    const isTheOtherMonsterWave =
      this.gameMode.modeId === GameModes.THEOTHER && [8, 95, 145, 195].includes(newWaveIndex);

    const isGenesisFixed = this.gameMode.modeId === GameModes.GENESIS && isGenesisStoryWave(newWaveIndex);
    if (this.gameMode.modeId === GameModes.THEOTHER && isTheOtherLeagueWave(newWaveIndex)) {
      if (kecleonShopManager.isTheftBattleActive()) {
        kecleonShopManager.finishTheftChase();
      }
      kecleonShopManager.clearShop();
      if (mysteryTimeManager.isActive()) {
        mysteryTimeManager.reset();
      }
      if (monsterHouseManager.isActive()) {
        monsterHouseManager.reset();
      }
    }
    this.resetSeed(newWaveIndex);

    const playerField = this.getPlayerField();

    if (isGenesisFixed) {
      // A restored legacy event must never override a scripted legion battle.
      if (kecleonShopManager.isTheftBattleActive()) {
        kecleonShopManager.finishTheftChase();
      }
      kecleonShopManager.clearShop();
      if (mysteryTimeManager.isActive()) {
        mysteryTimeManager.reset();
      }
      if (monsterHouseManager.isActive()) {
        monsterHouseManager.reset();
      }
      battleConfig = this.gameMode.getFixedBattle(newWaveIndex);
      newBattleType = battleConfig.battleType;
      newDouble = false;
      if (newBattleType === BattleType.TRAINER) {
        this.executeWithSeedOffset(
          () => (newTrainer = trainerData?.toTrainer() ?? battleConfig!.getTrainer()),
          (battleConfig.seedOffsetWaveIndex || newWaveIndex) << 8,
        );
        if (newTrainer) {
          this.field.add(newTrainer);
        }
      }
    } else if (this.gameMode.modeId === GameModes.ANOTHER && newWaveIndex === 400) {
      newBattleType = BattleType.WILD;
      newDouble = false;
    } else if (isTheOtherRayquaza) {
      newBattleType = BattleType.WILD;
      newDouble = false;
    } else if (isTheOtherMonsterWave) {
      // 로보키드는 직접 싸우는 미스터리몬스터
      newBattleType = BattleType.WILD;
      newDouble = false;

      console.log("[THEOTHER_MONSTER_BATTLE_SELECTED]", {
        wave: newWaveIndex,
      });
    } else if (kecleonShopManager.isTheftChaseWave(newWaveIndex)) {
      // Established raid takes priority before any random trainer or ME roll.
      if (mysteryTimeManager.isActive()) {
        mysteryTimeManager.finish();
        this.toggleMysteryTimeGrayscale(false);
      }
      newBattleType = BattleType.WILD;
      newDouble = false;
    } else if (mysteryTimeManager.isMysteryTimeWave(newWaveIndex)) {
      // Select the Mystery Time wild battle before random trainer/ME selection.
      newBattleType = BattleType.WILD;
      if (mysteryTimeManager.shouldSpawnBoss(newWaveIndex)) newDouble = false;
    } else if (
      !isProtectedSideEventWave(newWaveIndex)
      && ((kecleonShopManager.hasShop() && kecleonShopManager.getGeneratedWave() === newWaveIndex)
        || (monsterHouseManager.isActive() && monsterHouseManager.getWaveIndex() === newWaveIndex))
    ) {
      // Already generated/restored event: no ME or trainer RNG on its own floor.
      newBattleType = BattleType.WILD;
      newDouble = false;
    } else if (this.gameMode.isFixedBattle(newWaveIndex) && trainerData === undefined) {
      battleConfig = this.gameMode.getFixedBattle(newWaveIndex);
      newDouble = battleConfig.double;
      newBattleType = battleConfig.battleType;
      this.executeWithSeedOffset(
        () => (newTrainer = battleConfig?.getTrainer()),
        (battleConfig.seedOffsetWaveIndex || newWaveIndex) << 8,
      );
      if (newTrainer) {
        this.field.add(newTrainer);
      }
    } else {
      const trainerRescueQuest = questManager.getActiveTrainerRescueQuest(newWaveIndex);

      const weeklyGymWaves = [10, 30, 50, 70, 90, 110, 130, 149];

      const isWeeklyGymWave = this.gameMode.modeId === GameModes.WEEKLY && weeklyGymWaves.includes(newWaveIndex);

      // ★ 1순위: 구조 의뢰
      // hasTrainers 여부와 관계없이 강제 트레이너 등장
      if (trainerRescueQuest && this.gameMode.modeId !== GameModes.TUTORIAL) {
        newBattleType = BattleType.TRAINER;

        console.log("[QUEST_RESCUE_WAVE_OVERRIDE]", {
          questId: trainerRescueQuest.id,
          wave: newWaveIndex,
          targetTrainerType: trainerRescueQuest.targetTrainerType,
          targetTrainerName: TrainerType[trainerRescueQuest.targetTrainerType!],
          mode: GameModes[this.gameMode.modeId],
          hasTrainers: this.gameMode.hasTrainers,
        });
      }

      // ★ 2순위: 포획 의뢰
      else if (catchQuest) {
        newBattleType = BattleType.WILD;
        newDouble = false;

        console.log("[QUEST_CATCH_WAVE_OVERRIDE]", {
          questId: catchQuest.id,
          wave: newWaveIndex,
          targetSpeciesId: catchQuest.targetSpeciesId,
          forcedWild: true,
          forcedSingle: true,
        });
      }

      // 주간 관장
      else if (isWeeklyGymWave) {
        newBattleType = BattleType.TRAINER;
      }

      // 일반적으로 트레이너가 없는 모드
      else if (
        !this.gameMode.hasTrainers
        || Overrides.BATTLE_TYPE_OVERRIDE === BattleType.WILD
        || (Overrides.DISABLE_STANDARD_TRAINERS_OVERRIDE && trainerData == null)
      ) {
        newBattleType = BattleType.WILD;
      }

      // 일반 트레이너 판정
      else {
        newBattleType =
          Overrides.BATTLE_TYPE_OVERRIDE
          ?? battleType
          ?? (this.gameMode.isWaveTrainer(newWaveIndex, this.arena) ? BattleType.TRAINER : BattleType.WILD);
      }

      if (newBattleType === BattleType.TRAINER) {
        let trainerType = Overrides.RANDOM_TRAINER_OVERRIDE?.trainerType ?? this.arena.randomTrainerType(newWaveIndex);

        if (trainerRescueQuest?.targetTrainerType !== undefined) {
          trainerType = trainerRescueQuest.targetTrainerType;

          console.log("[QUEST_RESCUE_TRAINER_SPAWN]", {
            questId: trainerRescueQuest.id,
            wave: newWaveIndex,
            trainerType,
            trainerTypeName: TrainerType[trainerType],
          });
        }

        let doubleTrainer = false;

        if (trainerConfigs[trainerType].doubleOnly) {
          doubleTrainer = true;
        } else if (trainerConfigs[trainerType].hasDouble) {
          doubleTrainer =
            Overrides.RANDOM_TRAINER_OVERRIDE?.alwaysDouble
            || !randSeedInt(this.getDoubleBattleChance(newWaveIndex, playerField));

          if (
            trainerConfigs[trainerType].trainerTypeDouble
            && ![TrainerType.TATE, TrainerType.LIZA].includes(trainerType)
          ) {
            doubleTrainer = false;
          }
        }

        const variant =
          trainerRescueQuest?.targetTrainerVariant !== undefined
            ? trainerRescueQuest.targetTrainerVariant
            : doubleTrainer
              ? TrainerVariant.DOUBLE
              : randSeedInt(2)
                ? TrainerVariant.FEMALE
                : TrainerVariant.DEFAULT;

        newTrainer = trainerData != null ? trainerData.toTrainer() : new Trainer(trainerType, variant);

        this.field.add(newTrainer);
      }

      // Check for mystery encounter
      // Can only occur in place of a standard (non-boss) wild battle, waves 10-180
      if (
        !isTheOtherMonsterWave
        && !this.hasExclusiveSideEvent(newWaveIndex)
        && !Overrides.BATTLE_TYPE_OVERRIDE
        && (this.isWaveMysteryEncounter(newBattleType, newWaveIndex) || newBattleType === BattleType.MYSTERY_ENCOUNTER)
      ) {
        newBattleType = BattleType.MYSTERY_ENCOUNTER;

        // 미스터리 조우 확정 시 남아 있는 소굴 상태 제거
        if (monsterHouseManager.isActive()) {
          console.warn("[ENCOUNTER_CONFLICT_RESET]", {
            wave: newWaveIndex,
            selected: "MYSTERY_ENCOUNTER",
          });

          monsterHouseManager.reset();
        }

        this.mysteryEncounterSaveData.encounterSpawnChance = BASE_MYSTERY_ENCOUNTER_SPAWN_WEIGHT;
      }
    }

    if (double === undefined && newWaveIndex > 1) {
      if (catchQuest || kecleonShopManager.isTheftChaseWave(newWaveIndex)) {
        // 포획 의뢰 / 캘리몬 추격전은 항상 싱글
        newDouble = false;
      } else if (newBattleType === BattleType.WILD && !this.gameMode.isWaveFinal(newWaveIndex)) {
        newDouble = !randSeedInt(this.getDoubleBattleChance(newWaveIndex, playerField));
      } else if (newBattleType === BattleType.TRAINER) {
        newDouble = newTrainer?.variant === TrainerVariant.DOUBLE;
      }
    } else if (!battleConfig) {
      newDouble = !!double;
    }

    if (
      kecleonShopManager.isTheftChaseWave(newWaveIndex)
      || (this.gameMode.modeId === GameModes.ANOTHER && newWaveIndex === 400)
    ) {
      newDouble = false;
    }

    // Disable double battles on Endless/Endless Spliced Wave 50x boss battles (Introduced 1.2.0)
    if (this.gameMode.isEndlessBoss(newWaveIndex)) {
      newDouble = false;
    }

    if (Overrides.BATTLE_STYLE_OVERRIDE != null) {
      let doubleOverrideForWave: "single" | "double" | null = null;

      switch (Overrides.BATTLE_STYLE_OVERRIDE) {
        case "double":
          doubleOverrideForWave = "double";
          break;
        case "single":
          doubleOverrideForWave = "single";
          break;
        case "even-doubles":
          doubleOverrideForWave = newWaveIndex % 2 ? "single" : "double";
          break;
        case "odd-doubles":
          doubleOverrideForWave = newWaveIndex % 2 ? "double" : "single";
          break;
      }

      if (doubleOverrideForWave === "double") {
        newDouble = true;
      }
      /**
       * Override battles into single only if not fighting with trainers.
       * @see {@link https://github.com/pagefaultgames/pokerogue/issues/1948 GitHub Issue #1948}
       */
      if (newBattleType !== BattleType.TRAINER && doubleOverrideForWave === "single") {
        newDouble = false;
      }
    }

    if (isGenesisFixed) {
      newDouble = isGenesisClassicTrainerWave(newWaveIndex) && newTrainer?.variant === TrainerVariant.DOUBLE;
    }

    const lastBattle = this.currentBattle;

    const maxExpLevel = this.getMaxExpLevel();

    this.lastEnemyTrainer = lastBattle?.trainer ?? null;
    this.lastMysteryEncounter = lastBattle?.mysteryEncounter;

    if (newBattleType === BattleType.MYSTERY_ENCOUNTER) {
      // Disable double battle on mystery encounters (it may be re-enabled as part of encounter)
      newDouble = false;
    }

    if (lastBattle?.double && !newDouble) {
      this.phaseManager.tryRemovePhase((p: Phase) => p.is("SwitchPhase"));
      for (const p of this.getPlayerField()) {
        p.lapseTag(BattlerTagType.COMMANDED);
      }
    }

    // =======================================
    // 동료 활성 상태면 전투 생성 전부터 더블
    // =======================================
    const companionPokemon = this.getCompanionParty()[0];

    const companionCanBattle = !companionPokemon || companionPokemon.isAllowedInBattle();

    if (this.gameMode.modeId !== GameModes.TUTORIAL && companionManager.hasActive() && companionCanBattle) {
      newDouble = true;
    }

    if (kecleonShopManager.isTheftChaseWave(newWaveIndex) || mysteryTimeManager.shouldSpawnBoss(newWaveIndex)) {
      newDouble = false;
    }

    this.executeWithSeedOffset(
      () => {
        // Battle 생성자에서 트레이너 파티 템플릿을 평가할 때 currentBattle은
        // 아직 새 객체가 아닙니다. 새 층수를 임시 전달하고 반드시 복구합니다.
        const battleSceneWithPendingWave = this as this & { anotherPendingBattleWave?: number };
        const previousPendingWave = battleSceneWithPendingWave.anotherPendingBattleWave;
        battleSceneWithPendingWave.anotherPendingBattleWave = newWaveIndex;
        try {
          this.currentBattle = new Battle(this.gameMode, newWaveIndex, newBattleType, newTrainer, newDouble);
        } finally {
          if (previousPendingWave === undefined) {
            delete battleSceneWithPendingWave.anotherPendingBattleWave;
          } else {
            battleSceneWithPendingWave.anotherPendingBattleWave = previousPendingWave;
          }
        }
        console.log("[NEW_BATTLE_DOUBLE_DEBUG]", {
          wave: newWaveIndex,
          battleType: newBattleType,
          requestedDouble: double,
          calculatedDouble: newDouble,
          actualDouble: this.currentBattle.double,
          trainerVariant: newTrainer?.variant,
        });
      },
      newWaveIndex << 3,
      this.waveSeed,
    );

    this.currentBattle.companionTrainer =
      this.gameMode.modeId !== GameModes.TUTORIAL && companionManager.hasActive() && companionCanBattle
        ? companionManager.createActiveTrainer()
        : null;

    if (this.currentBattle.companionTrainer && this.companionTrainerSprite) {
      const companionSpriteKey = this.gameData.gender === PlayerGender.FEMALE ? "trainer_m_back" : "trainer_f_back";

      this.companionTrainerSprite.setTexture(companionSpriteKey);

      if (this.trainer.visible) {
        this.companionTrainerSprite.setPosition(this.trainer.x + 48, this.trainer.y);

        this.companionTrainerSprite.setVisible(true);

        console.log("[COMPANION_IDLE_VISIBLE]", {
          playerX: this.trainer.x,
          playerY: this.trainer.y,
          companionX: this.companionTrainerSprite.x,
          companionY: this.companionTrainerSprite.y,
          texture: this.companionTrainerSprite.texture.key,
        });
      } else {
        this.companionTrainerSprite.setVisible(false);
      }
    }

    // 동료가 있으면 강제로 더블 전투
    if (this.currentBattle.companionTrainer) {
      (this.currentBattle as any).companionForcedDouble = !this.currentBattle.double;

      this.currentBattle.double = true;

      if (this.companionParty.length === 0) {
        const definition = companionManager.getActiveDefinition();

        const team = definition?.pokemonTeam ?? [];

        const orderedTeam = [...team.filter(member => member.ace), ...team.filter(member => !member.ace)];

        const companionLevel = Math.max(1, this.getPlayerParty()[0]?.level ?? 5);

        for (const member of orderedTeam) {
          // ========================================
          // 동료 포켓몬의 진화계통 시작점 찾기
          // member.speciesId는 최종적으로 도달해야 할 종
          // ========================================
          let baseSpeciesId = member.speciesId;

          while (pokemonPrevolutions.hasOwnProperty(baseSpeciesId)) {
            baseSpeciesId = pokemonPrevolutions[baseSpeciesId] as SpeciesId;
          }

          // ========================================
          // 현재 레벨에 맞춰 자연 진화 단계 결정
          // ========================================
          let resolvedSpeciesId = getPokemonSpecies(baseSpeciesId).getTrainerSpeciesForLevel(companionLevel, true);

          // ========================================
          // 목표 최종진화 계통을 벗어나는
          // 분기 진화 방지
          // ========================================
          const targetEvolutionLine = new Set<SpeciesId>();

          let targetCursor = member.speciesId;

          targetEvolutionLine.add(targetCursor);

          while (pokemonPrevolutions.hasOwnProperty(targetCursor)) {
            targetCursor = pokemonPrevolutions[targetCursor] as SpeciesId;

            targetEvolutionLine.add(targetCursor);
          }

          if (!targetEvolutionLine.has(resolvedSpeciesId)) {
            // 다른 분기로 샜다면 일단
            // 목표 계통의 기본형 유지
            resolvedSpeciesId = baseSpeciesId;
          }

          const species = getPokemonSpecies(resolvedSpeciesId);

          const companionPokemon = this.addPlayerPokemon(species, companionLevel);

          (companionPokemon as any).isCompanionPokemon = true;

          companionPokemon.calculateStats();

          if (member.forcedGender != null) {
            companionPokemon.gender = member.forcedGender;
          }

          if (member.friendshipFloor != null && companionPokemon.friendship < member.friendshipFloor) {
            companionPokemon.friendship = member.friendshipFloor;
          }

          companionPokemon.generateAndPopulateMoveset();

          // 나중에 레벨업 시에도
          // 어느 최종 종을 목표로 하는지 추적
          (companionPokemon as any).companionTargetSpeciesId = member.speciesId;

          (companionPokemon as any).companionTargetEvolutionSpeciesId = member.evolutionTarget;

          (companionPokemon as any).companionTargetEvolutionFormKey = member.evolutionTargetFormKey;

          (companionPokemon as any).companionPreferredEvolutionTime = member.preferredEvolutionTime;

          (companionPokemon as any).companionFriendshipFloor = member.friendshipFloor;

          (companionPokemon as any).companionTransformPolicy = member.transformPolicy ?? "NONE";

          (companionPokemon as any).companionForcedTransformKey = member.forcedTransformKey;

          (companionPokemon as any).companionFormKey = member.formKey;

          this.companionParty.push(companionPokemon);
        }

        console.log("[COMPANION_PARTY_CREATED]", {
          trainer: this.currentBattle.companionTrainer.getName(),
          count: this.companionParty.length,
          party: this.companionParty.map((p, index) => ({
            index,
            name: p.getName(),
            companion: (p as any).isCompanionPokemon === true,
          })),
        });
      }
    }

    this.currentBattle.incrementTurn();

    if (newBattleType === BattleType.MYSTERY_ENCOUNTER) {
      // Will generate the actual Mystery Encounter during NextEncounterPhase, to ensure it uses proper biome
      this.currentBattle.mysteryEncounterType = mysteryEncounterType;
    }

    if (!waveIndex && lastBattle) {
      // One completed floor, regardless of how many battle turns were used.
      // Same-floor multi-stage bosses and explicit load/restart calls grant nothing.
      if (
        newWaveIndex > lastBattle.waveIndex
        && trainerStrategyManager.isEnabled()
        && !(lastBattle as { isPracticeBattle?: boolean }).isPracticeBattle
      ) {
        trainerStrategyManager.creditFloor(lastBattle.waveIndex, getPartyMarkLuckValue(this.getPlayerParty()));
      }
      const isNewBiome = this.isNewBiome(lastBattle);
      /** Whether to reset and recall pokemon */
      const resetArenaState =
        isNewBiome
        || [BattleType.TRAINER, BattleType.MYSTERY_ENCOUNTER].includes(this.currentBattle.battleType)
        || this.currentBattle.battleSpec === BattleSpec.FINAL_BOSS;

      for (const enemyPokemon of this.getEnemyParty()) {
        enemyPokemon.destroy();
      }
      this.trySpreadPokerus();
      if (!isNewBiome && newWaveIndex % 10 === 5) {
        this.arena.updatePoolsForTimeOfDay();
      }
      if (resetArenaState) {
        this.arena.resetArenaEffects();

        for (const pokemon of playerField) {
          pokemon.lapseTag(BattlerTagType.COMMANDED);
        }

        playerField.forEach((pokemon, p) => {
          if (pokemon.isOnField()) {
            this.phaseManager.pushNew("ReturnPhase", p);
          }
        });

        for (const pokemon of this.getPlayerParty()) {
          pokemon.resetBattleAndWaveData();
          pokemon.resetTera();
          applyAbAttrs("PostBattleInitAbAttr", { pokemon });
          if (
            pokemon.hasSpecies(SpeciesId.TERAPAGOS)
            || (this.gameMode.isClassic && this.currentBattle.waveIndex > 180 && this.currentBattle.waveIndex <= 190)
          ) {
            this.arena.playerTerasUsed = 0;
          }
        }

        if (!this.trainer.visible) {
          this.phaseManager.pushNew("ShowTrainerPhase");
        }
      }

      for (const pokemon of this.getPlayerParty()) {
        this.triggerPokemonFormChange(pokemon, SpeciesFormChangeTimeOfDayTrigger);
      }

      if (!this.gameMode.hasRandomBiomes && !isNewBiome) {
        this.phaseManager.pushNew("NextEncounterPhase");
      } else {
        this.phaseManager.pushNew("NewBiomeEncounterPhase");

        const newMaxExpLevel = this.getMaxExpLevel();
        if (newMaxExpLevel > maxExpLevel) {
          this.phaseManager.pushNew("LevelCapPhase");
        }
      }
    }

    return this.currentBattle;
    console.log(
      "[NEW_BATTLE] phase queue after newBattle",
      (this.phaseManager as any).phaseQueue?.map((p: any) => p.phaseName ?? p.constructor?.name),
    );
  }

  newArena(biome: BiomeId, playerFaints = 0, waveIndex = this.currentBattle?.waveIndex ?? 0): Arena {
    console.log("[NEW_ARENA_INPUT]", {
      biome,
      biomeType: typeof biome,
      biomeEnumValue: BiomeId[biome],
      biomeEnumValueType: typeof BiomeId[biome],
    });

    const fallbackBiome = Overrides.STARTING_BIOME_OVERRIDE ?? this.gameMode.getStartingBiome();

    const currentWave = waveIndex;
    // 어나더와 제네시스의 최종 구간은 아더 바이옴으로 고정한다.
    // 세이브 로드 시에는 아직 Battle이 생성되지 않았으므로 저장 층수를 직접 전달받는다.
    const isAnotherOtherZone = this.gameMode.modeId === GameModes.ANOTHER && currentWave >= 391 && currentWave <= 400;
    const isGenesisOtherZone = this.gameMode.modeId === GameModes.GENESIS && currentWave >= 391 && currentWave <= 400;
    const selectedBiome = isAnotherOtherZone || isGenesisOtherZone ? BiomeId.OTHER : biome;
    const safeBiome =
      typeof selectedBiome === "number" && typeof BiomeId[selectedBiome] === "string" ? selectedBiome : fallbackBiome;

    if (isAnotherOtherZone && biome !== BiomeId.OTHER) {
      console.log("[ANOTHER_OTHER_BIOME_FORCED]", { wave: currentWave, requested: BiomeId[biome] });
    }
    if (isGenesisOtherZone && biome !== BiomeId.OTHER) {
      console.log("[GENESIS_OTHER_BIOME_FORCED]", { wave: currentWave, requested: BiomeId[biome] });
    }

    console.log("[NEW_ARENA_SAFE]", {
      original: biome,
      safeBiome,
      safeBiomeName: BiomeId[safeBiome],
    });

    this.arena = new Arena(safeBiome, playerFaints);
    this.eventTarget.dispatchEvent(new NewArenaEvent());

    this.arenaBg.pipelineData = {
      terrainColorRatio: this.arena.getBgTerrainColorRatioForBiome(),
    };

    return this.arena;
  }

  updateFieldScale(): Promise<void> {
    return new Promise(resolve => {
      if ((this.currentBattle as any)?.isPracticeBattle) {
        const playerField = this.getPlayerField();
        const dummy = this.getPracticeDummy();

        const fieldObjects = [...playerField, ...(dummy ? [dummy as any] : [])];

        const highestScale = fieldObjects
          .map(p => p.getSpriteScale())
          .reduce((max: number, scale: number) => Math.max(max, scale), 0);

        const fieldScale = Math.floor(Math.pow(1 / highestScale, 0.7) * 40) / 40;

        this.setFieldScale(fieldScale).then(() => resolve());
        return;
      }

      // 기존 로직
      const fieldScale =
        Math.floor(
          Math.pow(
            1
              / this.getField(true)
                .map(p => p.getSpriteScale())
                .reduce((highestScale: number, scale: number) => Math.max(scale, highestScale), 0),
            0.7,
          ) * 40,
        ) / 40;

      this.setFieldScale(fieldScale).then(() => resolve());
    });
  }

  setFieldScale(scale: number, instant = false): Promise<void> {
    return new Promise(resolve => {
      scale *= 6;
      if (this.field.scale === scale) {
        return resolve();
      }

      const defaultWidth = this.arenaBg.width * 6;
      const defaultHeight = 132 * 6;
      const scaledWidth = this.arenaBg.width * scale;
      const scaledHeight = 132 * scale;

      this.tweens.add({
        targets: this.field,
        scale,
        x: (defaultWidth - scaledWidth) / 2,
        y: defaultHeight - scaledHeight,
        duration: !instant ? fixedInt(Math.abs(this.field.scale - scale) * 200) : 0,
        ease: "Sine.easeInOut",
        onComplete: () => resolve(),
      });
    });
  }

  getSpeciesFormIndex(species: PokemonSpecies, gender?: Gender, nature?: Nature, ignoreArena?: boolean): number {
    if (species.forms?.length === 0) {
      return 0;
    }

    const isEggPhase =
      this.phaseManager.getCurrentPhase().is("EggLapsePhase")
      || this.phaseManager.getCurrentPhase().is("EggHatchPhase");

    if (
      // Give trainers with specialty types an appropriately-typed form for Wormadam, Rotom, Arceus, Oricorio, Silvally, or Paldean Tauros.
      !isEggPhase
      && this.currentBattle?.battleType === BattleType.TRAINER
      && this.currentBattle.trainer != null
      && this.currentBattle.trainer.config.hasSpecialtyType()
    ) {
      if (species.speciesId === SpeciesId.WORMADAM) {
        switch (this.currentBattle.trainer.config.specialtyType) {
          case PokemonType.GROUND:
            return 1; // Sandy Cloak
          case PokemonType.STEEL:
            return 2; // Trash Cloak
          case PokemonType.GRASS:
            return 0; // Plant Cloak
        }
      }
      if (species.speciesId === SpeciesId.ROTOM) {
        switch (this.currentBattle.trainer.config.specialtyType) {
          case PokemonType.FLYING:
            return 4; // Fan Rotom
          case PokemonType.GHOST:
            return 0; // Lightbulb Rotom
          case PokemonType.FIRE:
            return 1; // Heat Rotom
          case PokemonType.GRASS:
            return 5; // Mow Rotom
          case PokemonType.WATER:
            return 2; // Wash Rotom
          case PokemonType.ICE:
            return 3; // Frost Rotom
        }
      }
      if (species.speciesId === SpeciesId.ORICORIO) {
        switch (this.currentBattle.trainer.config.specialtyType) {
          case PokemonType.GHOST:
            return 3; // Sensu Style
          case PokemonType.FIRE:
            return 0; // Baile Style
          case PokemonType.ELECTRIC:
            return 1; // Pom-Pom Style
          case PokemonType.PSYCHIC:
            return 2; // Pa'u Style
        }
      }
      if (species.speciesId === SpeciesId.PALDEA_TAUROS) {
        switch (this.currentBattle.trainer.config.specialtyType) {
          case PokemonType.FIRE:
            return 1; // Blaze Breed
          case PokemonType.WATER:
            return 2; // Aqua Breed
        }
      }
      if (species.speciesId === SpeciesId.SILVALLY || species.speciesId === SpeciesId.ARCEUS) {
        // Would probably never happen, but might as well
        return this.currentBattle.trainer.config.specialtyType;
      }
    }

    switch (species.speciesId) {
      case SpeciesId.UNOWN:
      case SpeciesId.SHELLOS:
      case SpeciesId.GASTRODON:
      case SpeciesId.BASCULIN:
      case SpeciesId.DEERLING:
      case SpeciesId.SAWSBUCK:
      case SpeciesId.SCATTERBUG:
      case SpeciesId.SPEWPA:
      case SpeciesId.VIVILLON:
      case SpeciesId.FLABEBE:
      case SpeciesId.FLOETTE:
      case SpeciesId.FLORGES:
      case SpeciesId.FURFROU:
      case SpeciesId.PUMPKABOO:
      case SpeciesId.GOURGEIST:
      case SpeciesId.ORICORIO:
      case SpeciesId.MAGEARNA:
        return randSeedInt(2);
      case SpeciesId.ZARUDE:
      case SpeciesId.SQUAWKABILLY:
      case SpeciesId.PALDEA_TAUROS:
        return randSeedInt(species.forms.length);
      case SpeciesId.TATSUGIRI:
        return randSeedInt(3);
      case SpeciesId.MAUSHOLD:
      case SpeciesId.DUDUNSPARCE:
        return !randSeedInt(4) ? 1 : 0;
      case SpeciesId.SINISTEA:
      case SpeciesId.POLTEAGEIST:
      case SpeciesId.POLTCHAGEIST:
      case SpeciesId.SINISTCHA:
        return !randSeedInt(16) ? 1 : 0;
      case SpeciesId.PIKACHU:
        if (this.currentBattle?.battleType === BattleType.TRAINER && this.currentBattle?.waveIndex < 30) {
          return 0; // Ban Cosplay and Partner Pika from Trainers before wave 30
        }
        return randSeedInt(8);
      case SpeciesId.EEVEE:
        if (
          this.currentBattle?.battleType === BattleType.TRAINER
          && this.currentBattle?.waveIndex < 30
          && !isEggPhase
        ) {
          return 0; // No Partner Eevee for Wave 12 Preschoolers
        }
        return randSeedInt(2);
      case SpeciesId.URSHIFU:
        return randSeedInt(2);
      case SpeciesId.ZYGARDE:
        return randSeedInt(4);
      case SpeciesId.MINIOR:
        return randSeedInt(7);
      case SpeciesId.ALCREMIE:
        return randSeedInt(9);
      case SpeciesId.MEOWSTIC:
      case SpeciesId.INDEEDEE:
      case SpeciesId.BASCULEGION:
      case SpeciesId.OINKOLOGNE:
        return gender === Gender.FEMALE ? 1 : 0;
      case SpeciesId.TOXTRICITY: {
        const lowkeyNatures = [
          Nature.LONELY,
          Nature.BOLD,
          Nature.RELAXED,
          Nature.TIMID,
          Nature.SERIOUS,
          Nature.MODEST,
          Nature.MILD,
          Nature.QUIET,
          Nature.BASHFUL,
          Nature.CALM,
          Nature.GENTLE,
          Nature.CAREFUL,
        ];
        if (nature !== undefined && lowkeyNatures.indexOf(nature) > -1) {
          return 1;
        }
        return 0;
      }
      case SpeciesId.GIMMIGHOUL:
        // Chest form can only be found in Mysterious Chest Encounter, if this is a game mode with MEs
        if (this.gameMode.hasMysteryEncounters && !isEggPhase) {
          return 1; // Wandering form
        }
        return randSeedInt(species.forms.length);
    }

    if (ignoreArena) {
      switch (species.speciesId) {
        case SpeciesId.BURMY:
        case SpeciesId.WORMADAM:
        case SpeciesId.ROTOM:
        case SpeciesId.LYCANROC:
          return randSeedInt(species.forms.length);
      }
      return 0;
    }

    return this.arena.getSpeciesFormIndex(species);
  }

  private getGeneratedOffsetGym(): boolean {
    let ret = false;
    this.executeWithSeedOffset(
      () => {
        ret = !randSeedInt(2);
      },
      0,
      this.seed.toString(),
    );
    return ret;
  }

  private getGeneratedWaveCycleOffset(): number {
    let ret = 0;
    this.executeWithSeedOffset(
      () => {
        ret = randSeedInt(8) * 5;
      },
      0,
      this.seed.toString(),
    );
    return ret;
  }

  getEncounterBossSegments(waveIndex: number, level: number, species?: PokemonSpecies, forceBoss = false): number {
    if (Overrides.ENEMY_HEALTH_SEGMENTS_OVERRIDE > 1) {
      return Overrides.ENEMY_HEALTH_SEGMENTS_OVERRIDE;
    }
    if (Overrides.ENEMY_HEALTH_SEGMENTS_OVERRIDE === 1) {
      // The rest of the code expects to be returned 0 and not 1 if the enemy is not a boss
      return 0;
    }

    if (this.gameMode.isDaily && this.gameMode.isWaveFinal(waveIndex)) {
      return 5;
    }

    let isBoss: boolean | undefined;
    if (forceBoss || (species && (species.subLegendary || species.legendary || species.mythical))) {
      isBoss = true;
    } else {
      this.executeWithSeedOffset(() => {
        isBoss =
          waveIndex % 10 === 0
          || (this.gameMode.hasRandomBosses
            && randSeedInt(100) < Math.min(Math.max(Math.ceil((waveIndex - 250) / 50), 0) * 2, 30));
      }, waveIndex << 2);
    }
    if (!isBoss) {
      return 0;
    }

    let ret = 2;

    if (level >= 100) {
      ret++;
    }
    if (species && species.baseTotal >= 670) {
      ret++;
    }
    ret += Math.floor(waveIndex / 250);

    return ret;
  }

  trySpreadPokerus(): void {
    const party = this.getPlayerParty();
    const infectedIndexes: number[] = [];
    const spread = (index: number, spreadTo: number) => {
      const partyMember = party[index + spreadTo];
      if (!partyMember.pokerus && !randSeedInt(10)) {
        partyMember.pokerus = true;
        infectedIndexes.push(index + spreadTo);
      }
    };
    party.forEach((pokemon, p) => {
      if (!pokemon.pokerus || infectedIndexes.indexOf(p) > -1) {
        return;
      }

      this.executeWithSeedOffset(
        () => {
          if (p) {
            spread(p, -1);
          }
          if (p < party.length - 1) {
            spread(p, 1);
          }
        },
        this.currentBattle.waveIndex + (p << 8),
      );
    });
  }

  resetSeed(waveIndex?: number): void {
    const wave = waveIndex ?? this.currentBattle?.waveIndex ?? 0;
    this.waveSeed = shiftCharCodes(this.seed, wave);
    Phaser.Math.RND.sow([this.waveSeed]);
    console.log("Wave Seed:", this.waveSeed, wave);
    this.rngCounter = 0;
  }

  executeWithSeedOffset(
    // biome-ignore lint/complexity/noBannedTypes: Refactor to not use Function
    func: Function,
    offset: number,
    seedOverride?: string,
  ): void {
    if (!func) {
      return;
    }
    const tempRngCounter = this.rngCounter;
    const tempRngOffset = this.rngOffset;
    const tempRngSeedOverride = this.rngSeedOverride;
    const state = Phaser.Math.RND.state();
    Phaser.Math.RND.sow([shiftCharCodes(seedOverride || this.seed, offset)]);
    this.rngCounter = 0;
    this.rngOffset = offset;
    this.rngSeedOverride = seedOverride || "";
    func();
    Phaser.Math.RND.state(state);
    this.rngCounter = tempRngCounter;
    this.rngOffset = tempRngOffset;
    this.rngSeedOverride = tempRngSeedOverride;
  }

  addFieldSprite(
    x: number,
    y: number,
    texture: string | Phaser.Textures.Texture,
    frame?: string | number,
    terrainColorRatio = 0,
  ): Phaser.GameObjects.Sprite {
    const ret = this.add.sprite(x, y, texture, frame);
    ret.setPipeline(this.fieldSpritePipeline);
    if (terrainColorRatio) {
      ret.pipelineData["terrainColorRatio"] = terrainColorRatio;
    }

    return ret;
  }

  addPokemonSprite(
    pokemon: Pokemon,
    x: number,
    y: number,
    texture: string | Phaser.Textures.Texture,
    frame?: string | number,
    hasShadow = false,
    ignoreOverride = false,
  ): Phaser.GameObjects.Sprite {
    const ret = this.addFieldSprite(x, y, texture, frame);
    this.initPokemonSprite(ret, pokemon, hasShadow, ignoreOverride);
    return ret;
  }

  initPokemonSprite(
    sprite: Phaser.GameObjects.Sprite,
    pokemon?: Pokemon,
    hasShadow = false,
    ignoreOverride = false,
  ): Phaser.GameObjects.Sprite {
    sprite.setPipeline(this.spritePipeline, {
      tone: [0.0, 0.0, 0.0, 0.0],
      hasShadow,
      ignoreOverride,
      teraColor: pokemon ? getTypeRgb(pokemon.getTeraType()) : undefined,
      isTerastallized: pokemon ? pokemon.isTerastallized : false,
    });
    this.spriteSparkleHandler.add(sprite);
    return sprite;
  }

  moveBelowOverlay<T extends Phaser.GameObjects.GameObject>(gameObject: T) {
    this.fieldUI.moveBelow<any>(gameObject, this.fieldOverlay);
  }
  processInfoButton(pressed: boolean): void {
    this.arenaFlyout.toggleFlyout(pressed);
  }

  showFieldOverlay(duration: number): Promise<void> {
    return new Promise(resolve => {
      this.tweens.add({
        targets: this.fieldOverlay,
        alpha: 0.5,
        ease: "Sine.easeOut",
        duration,
        onComplete: () => resolve(),
      });
    });
  }

  hideFieldOverlay(duration: number): Promise<void> {
    return new Promise(resolve => {
      this.tweens.add({
        targets: this.fieldOverlay,
        alpha: 0,
        duration,
        ease: "Cubic.easeIn",
        onComplete: () => resolve(),
      });
    });
  }

  updateShopOverlayOpacity(value: number): void {
    this.shopOverlayOpacity = value;

    if (this.shopOverlayShown) {
      this.shopOverlay.setAlpha(this.shopOverlayOpacity);
    }
  }

  showShopOverlay(duration: number): Promise<void> {
    this.shopOverlayShown = true;
    return new Promise(resolve => {
      this.tweens.add({
        targets: this.shopOverlay,
        alpha: this.shopOverlayOpacity,
        ease: "Sine.easeOut",
        duration,
        onComplete: () => resolve(),
      });
    });
  }

  hideShopOverlay(duration: number): Promise<void> {
    this.shopOverlayShown = false;
    return new Promise(resolve => {
      this.tweens.add({
        targets: this.shopOverlay,
        alpha: 0,
        duration,
        ease: "Cubic.easeIn",
        onComplete: () => resolve(),
      });
    });
  }

  showEnemyModifierBar(): void {
    this.enemyModifierBar.setVisible(true);
  }

  hideEnemyModifierBar(): void {
    this.enemyModifierBar.setVisible(false);
  }

  updateBiomeWaveText(): void {
    const isBoss = !(this.currentBattle.waveIndex % 10);
    const biomeString: string = getBiomeName(this.arena.biomeType);
    this.fieldUI.moveAbove(this.biomeWaveText, this.luckText);
    this.biomeWaveText.setText(biomeString + " - " + this.currentBattle.waveIndex.toString());
    this.biomeWaveText.setColor(!isBoss ? "#ffffff" : "#f89890");
    this.biomeWaveText.setShadowColor(!isBoss ? "#636363" : "#984038");
    this.biomeWaveText.setVisible(true);
  }

  updateMoneyText(forceVisible = true): void {
    if (this.money === undefined) {
      return;
    }
    const formattedMoney = formatMoney(this.moneyFormat, this.money);
    this.moneyText.setText(i18next.t("battleScene:moneyOwned", { formattedMoney }));
    this.fieldUI.moveAbove(this.moneyText, this.luckText);
    if (forceVisible) {
      this.moneyText.setVisible(true);
    }
  }

  animateMoneyChanged(positiveChange: boolean): void {
    if (this.tweens.getTweensOf(this.moneyText).length > 0) {
      return;
    }
    const deltaScale = this.moneyText.scale * 0.14 * (positiveChange ? 1 : -1);
    this.moneyText.setShadowColor(positiveChange ? "#008000" : "#FF0000");
    this.tweens.add({
      targets: this.moneyText,
      duration: 250,
      scale: this.moneyText.scale + deltaScale,
      loop: 0,
      yoyo: true,
      onComplete: _ => this.moneyText.setShadowColor(getTextColor(TextStyle.MONEY, true)),
    });
  }

  updateScoreText(): void {
    this.scoreText.setText(`Score: ${this.score.toString()}`);
    this.scoreText.setVisible(this.gameMode.isDaily);
  }

  updateroguePointText(): void {
    const roguePoints = this.gameData?.roguePoints ?? 0;
    this.roguePointText.setText(`RP: ${Math.trunc(Number(roguePoints) || 0).toLocaleString("en-US")}`);
    this.roguePointText.setVisible(true);
  }

  /** Wild shiny/mark quality scales continuously with raw party mark luck (0–30). */
  public getMarkQualityBonus(): number {
    const markLuck = getPartyMarkLuckValue(this.getPlayerParty());
    return Math.max(0, Math.min(30, markLuck)) / 30;
  }

  /**
   * Displays the current luck value.
   * @param duration The time for this label to fade in, if it is not already visible.
   */
  updateAndShowText(duration: number): void {
    const labels = [this.luckLabelText, this.luckText, this.markLuckLabelText, this.markLuckText];
    for (const label of labels) {
      label.setAlpha(0);
    }
    const luckValue = getPartyLuckValue(this.getPlayerParty());
    this.luckText.setText(getLuckString(luckValue));
    if (luckValue < 14) {
      this.luckText.setTint(getLuckTextTint(luckValue));
    } else {
      this.luckText.setTint(0xffef5c, 0x47ff69, 0x6b6bff, 0xff6969);
    }
    this.luckLabelText.setX(this.scaledCanvas.width - 2 - (this.luckText.displayWidth + 2));
    const rawMarkLuck = getPartyMarkLuckValue(this.getPlayerParty());
    const markDisplayLuck = getMarkLuckDisplayValue(rawMarkLuck);
    this.markLuckText.setText(getLuckString(markDisplayLuck));
    if (markDisplayLuck < 14) {
      this.markLuckText.setTint(getLuckTextTint(markDisplayLuck));
    } else {
      this.markLuckText.setTint(0xffef5c, 0x47ff69, 0x6b6bff, 0xff6969);
    }
    // Separate row to avoid overlapping the existing shiny-luck indicator.
    this.markLuckText.setX(this.scaledCanvas.width - 2);
    this.markLuckLabelText.setX(this.scaledCanvas.width - 2 - (this.markLuckText.displayWidth + 2));

    this.tweens.add({
      targets: labels,
      duration,
      alpha: 1,
      onComplete: () => {
        for (const label of labels) {
          label.setVisible(true);
        }
      },
    });
  }

  hideLuckText(duration: number): void {
    if (this.reroll) {
      return;
    }
    const labels = [this.luckLabelText, this.luckText, this.markLuckLabelText, this.markLuckText];
    this.tweens.add({
      targets: labels,
      duration,
      alpha: 0,
      onComplete: () => {
        for (const label of labels) {
          label.setVisible(false);
        }
      },
    });
  }

  updateUIPositions(): void {
    const enemyModifierCount = this.enemyModifiers.filter(m => m.isIconVisible()).length;
    const biomeWaveTextHeight = this.biomeWaveText.getBottomLeft().y - this.biomeWaveText.getTopLeft().y;

    this.biomeWaveText.setY(
      -this.scaledCanvas.height
        + (enemyModifierCount ? (enemyModifierCount <= 12 ? 15 : 24) : 0)
        + biomeWaveTextHeight / 2,
    );

    this.moneyText.setY(this.biomeWaveText.y + 10);
    this.scoreText.setY(this.moneyText.y + 10);
    this.roguePointText.setY((this.scoreText.visible ? this.scoreText : this.moneyText).y + 10);

    const bottomInfoText = this.roguePointText.visible
      ? this.roguePointText
      : this.scoreText.visible
        ? this.scoreText
        : this.moneyText;

    [this.luckLabelText, this.luckText].forEach(l => l.setY(bottomInfoText.y + 10));
    [this.markLuckLabelText, this.markLuckText].forEach(l => l.setY(bottomInfoText.y + 20));

    const offsetY = bottomInfoText.y + 15;

    this.partyExpBar.setY(offsetY);
    this.candyBar.setY(offsetY + 15);
    this.ui?.achvBar.setY(this.scaledCanvas.height + offsetY);
  }

  /**
   * Pushes all {@linkcode Phaser.GameObjects.Text} objects in the top right to the bottom of the canvas
   */
  sendTextToBack(): void {
    this.fieldUI.sendToBack(this.biomeWaveText);
    this.fieldUI.sendToBack(this.moneyText);
    this.fieldUI.sendToBack(this.scoreText);
    this.fieldUI.sendToBack(this.roguePointText);
  }

  addFaintedEnemyScore(enemy: EnemyPokemon): void {
    let scoreIncrease =
      enemy.getSpeciesForm().getBaseExp()
      * (enemy.level / this.getMaxExpLevel())
      * ((enemy.ivs.reduce((iv: number, total: number) => (total += iv), 0) / 93) * 0.2 + 0.8);
    this.findModifiers(m => m instanceof PokemonHeldItemModifier && m.pokemonId === enemy.id, false).map(
      m => (scoreIncrease *= (m as PokemonHeldItemModifier).getScoreMultiplier()),
    );
    if (enemy.isBoss()) {
      scoreIncrease *= Math.sqrt(enemy.bossSegments);
    }
    this.currentBattle.battleScore += Math.ceil(scoreIncrease);
  }

  getMaxExpLevel(ignoreLevelCap = false, forWaveIndex?: number): number {
    const capOverride = Overrides.LEVEL_CAP_OVERRIDE ?? 0;

    if (capOverride > 0) {
      return capOverride;
    }

    if (ignoreLevelCap || capOverride < 0) {
      return Number.MAX_SAFE_INTEGER;
    }

    const waveIndex = Math.ceil((forWaveIndex ?? (this.currentBattle?.waveIndex || 1)) / 10) * 10;

    const difficultyWaveIndex = this.gameMode.getWaveForDifficulty(waveIndex);

    const baseLevel = (1 + difficultyWaveIndex / 2 + Math.pow(difficultyWaveIndex / 25, 2)) * 1.2;

    let modeLevelOffset = 0;

    switch (this.gameMode.modeId) {
      case GameModes.WEEKLY:
      case GameModes.MONTHLY:
        modeLevelOffset = this.gameMode.getStartingLevel();
        break;
    }

    return Math.ceil(baseLevel / 2) * 2 + 2 + modeLevelOffset;
  }

  randomSpecies(
    waveIndex: number,
    level: number,
    fromArenaPool?: boolean,
    speciesFilter?: PokemonSpeciesFilter,
    filterAllEvolutions?: boolean,
  ): PokemonSpecies {
    const catchQuest = questManager
      .getQuests()
      .find(
        quest =>
          quest.accepted
          && !quest.completed
          && quest.objectiveType === "CATCH_POKEMON"
          && quest.targetSpeciesId !== undefined
          && quest.targetCatchWave === waveIndex,
      );

    if (catchQuest?.targetSpeciesId !== undefined) {
      const targetSpecies = getPokemonSpecies(catchQuest.targetSpeciesId);

      console.log("[QUEST_CATCH_SPECIES_OVERRIDE]", {
        questId: catchQuest.id,
        wave: waveIndex,
        targetSpeciesId: catchQuest.targetSpeciesId,
        targetSpeciesName: targetSpecies.name,
      });

      return targetSpecies;
    }

    // 기존 코드
    if (fromArenaPool) {
      return this.arena.randomSpecies(waveIndex, level, undefined, getPartyLuckValue(this.party));
    }

    const filteredSpecies = speciesFilter
      ? [
          ...new Set(
            allSpecies
              .filter(s => s.isCatchable())
              .filter(speciesFilter)
              .map(s => {
                if (!filterAllEvolutions) {
                  while (pokemonPrevolutions.hasOwnProperty(s.speciesId)) {
                    s = getPokemonSpecies(pokemonPrevolutions[s.speciesId]);
                  }
                }

                return s;
              }),
          ),
        ]
      : allSpecies.filter(s => s.isCatchable());

    return filteredSpecies[randSeedInt(filteredSpecies.length)];
  }

  generateRandomBiome(waveIndex: number): BiomeId {
    const relWave = waveIndex % 250;

    const biomes = getEnumValues(BiomeId).filter(
      b => b !== BiomeId.TOWN && b !== BiomeId.END && b !== BiomeId.TUTORIAL_ROOM && biomeDepths[b] !== undefined,
    );

    const maxDepth = biomeDepths[BiomeId.END][0] - 2;

    const depthWeights = new Array(maxDepth + 1)
      .fill(null)
      .map((_, i: number) => ((1 - Math.min(Math.abs(i / (maxDepth - 1) - relWave / 250) + 0.25, 1)) / 0.75) * 250);

    const biomeThresholds: number[] = [];
    let totalWeight = 0;

    for (const biome of biomes) {
      totalWeight += Math.ceil(depthWeights[biomeDepths[biome][0] - 1] / biomeDepths[biome][1]);
      biomeThresholds.push(totalWeight);
    }

    const randInt = randSeedInt(totalWeight);

    for (let i = 0; i < biomes.length; i++) {
      if (randInt < biomeThresholds[i]) {
        return biomes[i];
      }
    }

    return biomes[randSeedInt(biomes.length)];
  }

  isBgmPlaying(): boolean {
    return this.bgm?.isPlaying ?? false;
  }

  playBgm(bgmName?: string, fadeOut?: boolean): void {
    const requestedBgm = bgmName;

    if (bgmName === undefined) {
      const wave = this.currentBattle?.waveIndex;

      const mysteryTimeActive =
        wave != null && mysteryTimeManager.isActive() && mysteryTimeManager.isMysteryTimeWave(wave);

      /*
       * 먼저 현재 실제 적 파티를 보고
       * 전투 전용 BGM을 구한다.
       *
       * Demonstery가 실제 생성되어 있다면
       * battle.ts가 battle_weird_monster를 반환한다.
       */
      const overrideBgm = this.currentBattle?.getBgmOverride();

      if (mysteryTimeActive && overrideBgm === "battle_weird_monster") {
        // Demonstery 실제 등장
        bgmName = "battle_weird_monster";
      } else if (mysteryTimeActive && mysteryTimeManager.isBossAwakened()) {
        /*
         * 특수 Mysterian 격파 후부터
         * Demonstery가 실제 등장하기 전까지
         * 계속 유지.
         */
        bgmName = "something_is_comming!";
      } else if (mysteryTimeActive) {
        // 일반 미스터리타임
        bgmName = overrideBgm || "mystery_time";
      } else {
        bgmName = overrideBgm || this.arena?.bgm;
      }
    }

    console.log("[BGM_REQUEST]", {
      wave: this.currentBattle?.waveIndex,
      requestedBgm,
      resolvedBgm: bgmName,
      currentBgm: this.bgm?.key,
      monsterHouse: monsterHouseManager.isActive(),
      fadeOut,
    });

    bgmName = timedEventManager.getEventBgmReplacement(bgmName);

    if (this.bgm && bgmName === this.bgm.key) {
      if (!this.bgm.isPlaying) {
        this.bgm.play({
          volume: this.masterVolume * this.bgmVolume,
        });
      }
      return;
    }
    if (fadeOut && !this.bgm) {
      fadeOut = false;
    }
    this.bgmCache.add(bgmName);
    this.loadBgm(bgmName);
    let loopPoint = 0;
    loopPoint = bgmName === this.arena.bgm ? this.arena.getBgmLoopPoint() : this.getBgmLoopPoint(bgmName);
    let loaded = false;
    const playNewBgm = () => {
      this.ui.bgmBar.setBgmToBgmBar(bgmName);
      if (bgmName === null && this.bgm && !this.bgm.pendingRemove) {
        this.bgm.play({
          volume: this.masterVolume * this.bgmVolume,
        });
        return;
      }
      if (this.bgm && !this.bgm.pendingRemove && this.bgm.isPlaying) {
        this.bgm.stop();
      }
      this.bgm = this.sound.add(bgmName, { loop: true });
      this.bgm.play({
        volume: this.masterVolume * this.bgmVolume,
      });
      if (loopPoint) {
        this.bgm.on("looped", () => this.bgm.play({ seek: loopPoint }));
      }
    };
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      loaded = true;
      if (!fadeOut || !this.bgm.isPlaying) {
        playNewBgm();
      }
    });
    if (fadeOut) {
      const onBgmFaded = () => {
        if (loaded && (!this.bgm.isPlaying || this.bgm.pendingRemove)) {
          playNewBgm();
        }
      };
      this.time.delayedCall(this.fadeOutBgm(500, true) ? 750 : 250, onBgmFaded);
    }
    if (!this.load.isLoading()) {
      this.load.start();
    }
  }

  pauseBgm(): boolean {
    if (this.bgm && !this.bgm.pendingRemove && this.bgm.isPlaying) {
      this.bgm.pause();
      return true;
    }
    return false;
  }

  resumeBgm(): boolean {
    if (this.bgm && !this.bgm.pendingRemove && this.bgm.isPaused) {
      this.bgm.resume();
      return true;
    }
    return false;
  }

  updateSoundVolume(): void {
    if (this.sound) {
      for (const sound of this.sound.getAllPlaying() as AnySound[]) {
        if (this.bgmCache.has(sound.key)) {
          sound.setVolume(this.masterVolume * this.bgmVolume);
        } else {
          const soundDetails = sound.key.split("/");
          switch (soundDetails[0]) {
            case "battle_anims":
            case "cry":
              if (soundDetails[1].startsWith("PRSFX- ")) {
                sound.setVolume(this.masterVolume * this.fieldVolume * 0.5);
              } else {
                sound.setVolume(this.masterVolume * this.fieldVolume);
              }
              break;
            case "se":
            case "ui":
              sound.setVolume(this.masterVolume * this.seVolume);
          }
        }
      }
    }
  }

  fadeOutBgm(duration = 500, destroy = true): boolean {
    if (!this.bgm) {
      return false;
    }
    const bgm = this.sound.getAllPlaying().find(bgm => bgm.key === this.bgm.key);
    if (bgm) {
      SoundFade.fadeOut(this, this.bgm, duration, destroy);
      return true;
    }

    return false;
  }

  /**
   * Fades out current track for `delay` ms, then fades in new track.
   * @param newBgmKey
   * @param destroy
   * @param delay
   */
  fadeAndSwitchBgm(newBgmKey: string, destroy = false, delay = 2000) {
    this.fadeOutBgm(delay, destroy);
    this.time.delayedCall(delay, () => {
      this.playBgm(newBgmKey);
    });
  }

  playSound(sound: string | AnySound, config?: object): AnySound {
    const key = typeof sound === "string" ? sound : sound.key;
    config = config ?? {};
    try {
      const keyDetails = key.split("/");
      config["volume"] = config["volume"] ?? 1;
      switch (keyDetails[0]) {
        case "level_up_fanfare":
        case "item_fanfare":
        case "minor_fanfare":
        case "heal":
        case "evolution":
        case "evolution_fanfare":
          // These sounds are loaded in as BGM, but played as sound effects
          // When these sounds are updated in updateVolume(), they are treated as BGM however because they are placed in the BGM Cache through being called by playSoundWithoutBGM()
          config["volume"] *= this.masterVolume * this.bgmVolume;
          break;
        case "battle_anims":
        case "cry":
          config["volume"] *= this.masterVolume * this.fieldVolume;
          //PRSFX sound files are unusually loud
          if (keyDetails[1].startsWith("PRSFX- ")) {
            config["volume"] *= 0.5;
          }
          break;
        case "ui":
          //As of, right now this applies to the "select", "menu_open", "error" sound effects
          config["volume"] *= this.masterVolume * this.uiVolume;
          break;
        case "se":
          config["volume"] *= this.masterVolume * this.seVolume;
          break;
      }
      this.sound.play(key, config);
      return this.sound.get(key) as AnySound;
    } catch {
      console.log(`${key} not found`);
      return sound as AnySound;
    }
  }

  playSoundWithoutBgm(soundName: string, pauseDuration?: number): AnySound {
    this.bgmCache.add(soundName);
    const resumeBgm = this.pauseBgm();
    this.playSound(soundName);
    const sound = this.sound.get(soundName) as AnySound;
    if (this.bgmResumeTimer) {
      this.bgmResumeTimer.destroy();
    }
    if (resumeBgm) {
      this.bgmResumeTimer = this.time.delayedCall(pauseDuration || fixedInt(sound.totalDuration * 1000), () => {
        this.resumeBgm();
        this.bgmResumeTimer = null;
      });
    }
    return sound;
  }

  /** The loop point of any given battle, mystery encounter, or title track, read as seconds and milliseconds. */
  getBgmLoopPoint(bgmName: string): number {
    switch (bgmName) {
      case "title": //Firel PokéRogue Title
        return 46.5;
      case "battle_kanto_champion": //B2W2 Kanto Champion Battle
        return 13.95;
      case "battle_johto_champion": //B2W2 Johto Champion Battle
        return 23.498;
      case "battle_hoenn_champion_g5": //B2W2 Hoenn Champion Battle
        return 11.328;
      case "battle_hoenn_champion_g6": //ORAS Hoenn Champion Battle
        return 11.762;
      case "battle_sinnoh_champion": //B2W2 Sinnoh Champion Battle
        return 12.235;
      case "battle_champion_alder": //BW Unova Champion Battle
        return 27.653;
      case "battle_champion_iris": //B2W2 Unova Champion Battle
        return 10.145;
      case "battle_kalos_champion": //XY Kalos Champion Battle
        return 10.38;
      case "battle_champion_kukui": //SM Kukui Battle
        return 15.784;
      case "battle_alola_champion": //USUM Alola Champion Battle
        return 13.025;
      case "battle_galar_champion": //SWSH Galar Champion Battle
        return 61.635;
      case "battle_mustard": //SWSH Mustard Battle
        return 22.442;
      case "battle_champion_geeta": //SV Champion Geeta Battle
        return 37.447;
      case "battle_champion_nemona": //SV Champion Nemona Battle
        return 14.914;
      case "battle_champion_kieran": //SV Champion Kieran Battle
        return 7.206;
      case "battle_hoenn_elite": //ORAS Elite Four Battle
        return 11.35;
      case "battle_unova_elite": //BW Elite Four Battle
        return 17.73;
      case "battle_kalos_elite": //XY Elite Four Battle
        return 12.34;
      case "battle_alola_elite": //SM Elite Four Battle
        return 19.212;
      case "battle_galar_elite": //SWSH League Tournament Battle
        return 164.069;
      case "battle_paldea_elite": //SV Elite Four Battle
        return 12.77;
      case "battle_bb_elite": //SV BB League Elite Four Battle
        return 19.434;
      case "battle_final_encounter": //PMD RTDX Rayquaza's Domain
        return 19.159;
      case "battle_final": //BW Ghetsis Battle
        return 16.453;
      case "battle_kanto_gym": //B2W2 Kanto Gym Battle
        return 13.857;
      case "battle_johto_gym": //B2W2 Johto Gym Battle
        return 12.911;
      case "battle_hoenn_gym": //B2W2 Hoenn Gym Battle
        return 12.379;
      case "battle_sinnoh_gym": //B2W2 Sinnoh Gym Battle
        return 13.122;
      case "battle_unova_gym": //BW Unova Gym Battle
        return 19.145;
      case "battle_kalos_gym": //XY Kalos Gym Battle
        return 44.81;
      case "battle_kalos_za_royale_trainer": //XY Kalos Gym Battle
        return 0;
      case "battle_canari": //XY Kalos Gym Battle
        return 0;
      case "battle_ivor": //XY Kalos Gym Battle
        return 0;
      case "battle_corbeau": //XY Kalos Gym Battle
        return 0;
      case "battle_jacinthe": //XY Kalos Gym Battle
        return 0;
      case "battle_grisharm_griselle": //XY Kalos Gym Battle
        return 0;
      case "battle_alola_trial_captain": //XY Kalos Gym Battle
        return 0;
      case "battle_alola_kahuna": //XY Kalos Gym Battle
        return 0;
      case "battle_galar_gym": //SWSH Galar Gym Battle
        return 171.262;
      case "battle_paldea_gym": //SV Paldea Gym Battle
        return 127.489;
      case "battle_legendary_kanto": //XY Kanto Legendary Battle
        return 32.966;
      case "battle_legendary_raikou": //HGSS Raikou Battle
        return 12.632;
      case "battle_legendary_entei": //HGSS Entei Battle
        return 2.905;
      case "battle_legendary_suicune": //HGSS Suicune Battle
        return 12.636;
      case "battle_legendary_lugia": //HGSS Lugia Battle
        return 19.77;
      case "battle_legendary_ho_oh": //HGSS Ho-oh Battle
        return 17.668;
      case "battle_legendary_regis_g5": //B2W2 Legendary Titan Battle
        return 49.5;
      case "battle_legendary_regis_g6": //ORAS Legendary Titan Battle
        return 21.13;
      case "battle_legendary_gro_kyo": //ORAS Groudon & Kyogre Battle
        return 10.547;
      case "battle_legendary_rayquaza": //ORAS Rayquaza Battle
        return 10.495;
      case "battle_legendary_deoxys": //ORAS Deoxys Battle
        return 13.333;
      case "battle_legendary_lake_trio": //ORAS Lake Guardians Battle
        return 16.887;
      case "battle_legendary_sinnoh": //ORAS Sinnoh Legendary Battle
        return 22.77;
      case "battle_legendary_dia_pal": //ORAS Dialga & Palkia Battle
        return 16.009;
      case "battle_legendary_origin_forme": //LA Origin Dialga & Palkia Battle
        return 18.961;
      case "battle_legendary_giratina": //ORAS Giratina Battle
        return 10.451;
      case "battle_legendary_arceus": //HGSS Arceus Battle
        return 9.595;
      case "battle_legendary_unova": //BW Unova Legendary Battle
        return 13.855;
      case "battle_legendary_kyurem": //BW Kyurem Battle
        return 18.314;
      case "battle_legendary_res_zek": //BW Reshiram & Zekrom Battle
        return 18.329;
      case "battle_legendary_xern_yvel": //XY Xerneas & Yveltal Battle
        return 26.468;
      case "battle_legendary_tapu": //SM Tapu Battle
        return 0.0;
      case "battle_legendary_sol_lun": //SM Solgaleo & Lunala Battle
        return 6.525;
      case "battle_legendary_ub": //SM Ultra Beast Battle
        return 9.818;
      case "battle_legendary_dusk_dawn": //USUM Dusk Mane & Dawn Wings Necrozma Battle
        return 5.211;
      case "battle_legendary_ultra_nec": //USUM Ultra Necrozma Battle
        return 10.344;
      case "battle_legendary_zac_zam": //SWSH Zacian & Zamazenta Battle
        return 11.424;
      case "battle_legendary_glas_spec": //SWSH Glastrier & Spectrier Battle
        return 12.503;
      case "battle_legendary_calyrex": //SWSH Calyrex Battle
        return 50.641;
      case "battle_legendary_riders": //SWSH Ice & Shadow Rider Calyrex Battle
        return 18.155;
      case "battle_legendary_birds_galar": //SWSH Galarian Legendary Birds Battle
        return 0.175;
      case "battle_legendary_paradox": //SV Depths of Area Zero Battle
        return 6.442;
      case "battle_legendary_ruinous": //SV Treasures of Ruin Battle
        return 6.333;
      case "battle_legendary_kor_mir": //SV Koraidon & Miraidon Battle
        return 26.05;
      case "battle_legendary_loyal_three": //SV Loyal Three Battle
        return 6.5;
      case "battle_legendary_ogerpon": //SV Ogerpon Battle
        return 14.335;
      case "battle_legendary_terapagos": //SV Terapagos Battle
        return 24.377;
      case "battle_legendary_pecharunt": //SV Pecharunt Battle
        return 6.508;
      case "battle_rival": //BW Rival Battle
        return 14.11;
      case "battle_rival_2": //BW N Battle
        return 17.714;
      case "battle_rival_3": //BW Final N Battle
        return 17.586;
      case "battle_trainer": //BW Trainer Battle
        return 13.686;
      case "battle_wild": //BW Wild Battle
        return 12.703;
      case "battle_wild_strong": //BW Strong Wild Battle
        return 13.94;
      case "end_summit": //PMD RTDX Sky Tower Summit
        return 30.025;
      case "battle_rocket_grunt": //HGSS Team Rocket Battle
        return 12.707;
      case "battle_aqua_magma_grunt": //ORAS Team Aqua & Magma Battle
        return 12.062;
      case "battle_galactic_grunt": //BDSP Team Galactic Battle
        return 13.043;
      case "battle_plasma_grunt": //B2W2 Team Plasma Battle
        return 14.758;
      case "battle_flare_grunt": //XY Team Flare Battle
        return 4.228;
      case "battle_aether_grunt": // SM Aether Foundation Battle
        return 16.0;
      case "battle_skull_grunt": // SM Team Skull Battle
        return 20.87;
      case "battle_macro_grunt": // SWSH Trainer Battle
        return 11.56;
      case "battle_star_grunt": //SV Team Star Battle
        return 133.362;
      case "battle_galactic_admin": //BDSP Team Galactic Admin Battle
        return 11.997;
      case "battle_colress": //B2W2 Colress Battle
        return 12.234;
      case "battle_skull_admin": //SM Team Skull Admin Battle
        return 15.463;
      case "battle_oleana": //SWSH Oleana Battle
        return 14.11;
      case "battle_star_admin": //SV Team Star Boss Battle
        return 9.493;
      case "battle_rocket_boss": //USUM Giovanni Battle
        return 9.115;
      case "battle_aqua_magma_boss": //ORAS Archie & Maxie Battle
        return 14.847;
      case "battle_galactic_boss": //BDSP Cyrus Battle
        return 106.962;
      case "battle_plasma_boss": //B2W2 Ghetsis Battle
        return 25.624;
      case "battle_flare_boss": //XY Lysandre Battle
        return 8.085;
      case "battle_aether_boss": //SM Lusamine Battle
        return 11.33;
      case "battle_skull_boss": //SM Guzma Battle
        return 13.13;
      case "battle_macro_boss": //SWSH Rose Battle
        return 11.42;
      case "battle_star_boss": //SV Cassiopeia Battle
        return 25.764;
      case "mystery_encounter_gen_5_gts": // BW GTS
        return 8.52;
      case "mystery_encounter_gen_6_gts": // XY GTS
        return 9.24;
      case "mystery_encounter_fun_and_games": // EoS Guildmaster Wigglytuff
        return 4.78;
      case "mystery_quiz_time": // EoS Guildmaster Wigglytuff
        return 4.78;
      case "Battle_Mystery_Monster": // PMD Boss Battle
        return 0.01;
      case "Battle_against_demonstery": //  EoS Battle against Dusknoir
        return 0.01;
      case "Battle_against_M.N.O_248 & M.N.O_248_2.0": // EoS Palkia's Onslaught!
        return 0.01;
      case "Kecleon_Shop": // EoS Kecleon Shop
        return 0.01;
      case "Stop!_Thief!": // EoS Stop! Thief!
        return 0.01;
      case "monster_house": // EoS MonsterHouse
        return 0.01;
      case "mystery_encounter_weird_dream": // EoS Temporal Spire
        return 41.42;
      case "mystery_encounter_delibirdy": // Firel Delibirdy
        return 82.28;
      case "title_afd": // Andr06 - PokéRogue Title Remix (AFD)
        return 47.66;
      case "battle_rival_3_afd": // Andr06 - Final N Battle Remix (AFD)
        return 49.147;
    }

    return 0;
  }

  toggleMysteryTimeGrayscale(enabled: boolean): void {
    const terrainSprites: Phaser.GameObjects.Sprite[] = [
      // 바이옴 뒤쪽 배경
      this.arenaBg,
      this.arenaBgTransition,

      // 플레이어측 지형
      this.arenaPlayer?.base,
      ...(this.arenaPlayer?.props ?? []),

      // 바이옴 전환용 플레이어 지형
      this.arenaPlayerTransition?.base,
      ...(this.arenaPlayerTransition?.props ?? []),

      // 적측 지형
      this.arenaEnemy?.base,
      ...(this.arenaEnemy?.props ?? []),

      // 다음 웨이브 적측 지형
      this.arenaNextEnemy?.base,
      ...(this.arenaNextEnemy?.props ?? []),
    ].filter((sprite): sprite is Phaser.GameObjects.Sprite => !!sprite);

    for (const sprite of terrainSprites) {
      if (enabled) {
        // 중복 방지
        sprite.removePostPipeline("GrayscalePostFX");

        sprite.setPostPipeline(GrayscalePostFX);
      } else {
        sprite.removePostPipeline("GrayscalePostFX");
      }
    }

    console.log(enabled ? "[MYSTERY_TIME_TERRAIN_GRAYSCALE_ON]" : "[MYSTERY_TIME_TERRAIN_GRAYSCALE_OFF]", {
      wave: this.currentBattle?.waveIndex,
      targets: terrainSprites.length,
    });
  }

  public restoreMysteryTimePresentation(): void {
    const wave = this.currentBattle?.waveIndex;

    if (wave == null) {
      return;
    }

    const shouldRestore = mysteryTimeManager.isActive() && mysteryTimeManager.isMysteryTimeWave(wave);

    if (!shouldRestore) {
      return;
    }

    console.log("[MYSTERY_TIME_PRESENTATION_RESTORE]", {
      wave,
      startWave: mysteryTimeManager.getStartWave(),
      endWave: mysteryTimeManager.getEndWave(),
      bossAwakened: mysteryTimeManager.isBossAwakened(),
      bossBattle: mysteryTimeManager.shouldSpawnBoss(wave),
    });

    // 바이옴 지형 흑백 복원
    this.toggleMysteryTimeGrayscale(true);

    /*
     * BGM 상태는 직접 곡을 고르지 않고
     * playBgm() → getBgmOverride() 흐름에 맡긴다.
     */
    this.playBgm(undefined, true);
  }

  toggleInvert(invert: boolean): void {
    if (invert) {
      this.cameras.main.setPostPipeline(InvertPostFX);
    } else {
      this.cameras.main.removePostPipeline("InvertPostFX");
    }
  }

  addMoney(amount: number): void {
    if ((this.currentBattle as any)?.isPracticeBattle) {
      const result = (globalScene as any).practiceTurnResult;

      if (result) {
        const safeNumber = (value: any, fallback = 0): number => {
          const n = Number(value);
          return Number.isFinite(n) ? n : fallback;
        };

        const safeAmount = safeNumber(amount, 0);

        result.moneyGained = safeNumber(result.moneyGained, 0);

        result.moneyFactors ??= [];

        result.moneyGained += safeAmount;

        if (safeAmount !== 0) {
          result.moneyFactors.push(`골드 +${safeAmount}`);
        }
      }

      if (!this.gameData.practiceDummyConfig?.rewardFlags?.money) {
        return;
      }
    }

    if (!Number.isFinite(amount)) {
      console.error("[ADD_MONEY_INVALID_AMOUNT]", {
        amount,
        moneyBefore: this.money,
        wave: this.currentBattle?.waveIndex,
      });
      return;
    }
    if (!Number.isFinite(this.money)) {
      console.error("[ADD_MONEY_INVALID_BALANCE]", { moneyBefore: this.money, amount });
      return;
    }

    const beforeMoney = this.money;
    this.money = Math.max(0, Math.min(beforeMoney + amount, Number.MAX_SAFE_INTEGER));
    if (amount > 0 && this.money < beforeMoney) {
      console.error("[ADD_MONEY_UNEXPECTED_DECREASE]", { amount, beforeMoney, afterMoney: this.money });
      this.money = beforeMoney;
    }
    this.updateMoneyText();
    this.animateMoneyChanged(amount >= 0);
    this.validateAchvs(MoneyAchv);
  }

  getWaveMoneyAmount(moneyMultiplier: number): number {
    const waveIndex = this.currentBattle?.waveIndex ?? 1;
    const waveSetIndex = Math.ceil(waveIndex / 10) - 1;

    const moneyValue =
      Math.pow((waveSetIndex + 1 + (0.75 + (((waveIndex - 1) % 10) + 1) / 10)) * 100, 1 + 0.005 * waveSetIndex)
      * moneyMultiplier;

    const difficultyMultiplier = this.gameMode.getGoldMultiplier();

    const rawFinalMoney = Math.floor((moneyValue * difficultyMultiplier) / 10) * 10;
    // Invalid/negative reward calculations must not turn a Nugget into a gold penalty.
    const finalMoney =
      !Number.isNaN(rawFinalMoney) && rawFinalMoney > 0 ? Math.min(rawFinalMoney, Number.MAX_SAFE_INTEGER) : 0;
    if (!Number.isFinite(rawFinalMoney) || rawFinalMoney < 0) {
      console.error("[WAVE_MONEY_INVALID]", {
        waveIndex,
        moneyMultiplier,
        moneyValue,
        difficultyMultiplier,
        rawFinalMoney,
        finalMoney,
      });
    }

    console.log("[DIFFICULTY_WAVE_MONEY]", {
      difficulty: this.gameMode.difficulty,
      beforeMoney: Math.floor(moneyValue / 10) * 10,
      multiplier: difficultyMultiplier,
      afterMoney: finalMoney,
    });

    return finalMoney;
  }

  addModifier(
    modifier: Modifier | null,
    ignoreUpdate?: boolean,
    playSound?: boolean,
    virtual?: boolean,
    instant?: boolean,
    cost?: number,
  ): boolean {
    if (
      !modifier
      || !modifier.type
      || (modifier instanceof PokemonHeldItemModifier && modifier.isParasiticEffectCopy)
    ) {
      return false;
    }

    if (virtual && (modifier instanceof FreshStartMochiModifier || modifier instanceof PokemonEvBoostModifier)) {
      return this.party.some(pokemon => modifier.shouldApply(pokemon));
    }

    if (modifier instanceof BaseStatModifier) {
      const target = this.getPokemonById(modifier.pokemonId);
      if (!target || !target.isPlayer()) {
        return false;
      }
      // Remove the old bookkeeping entry too, even when the EV was already capped.
      if (!virtual && modifier.loadedVitaminId && !(this.currentBattle as any)?.isPracticeBattle) {
        const item = this.gameData.runStorageItems.find(entry => entry.itemId === modifier.loadedVitaminId);
        if (item) {
          this.gameData.removeRunStorageItem(item.itemId, Math.min(item.quantity, modifier.stackCount));
        }
        modifier.loadedVitaminId = undefined;
      }
      if (!modifier.add(this.modifiers, !!virtual)) {
        return false;
      }
      if (!virtual) {
        this.validateAchvs(ModifierAchv, modifier);
        if (playSound && !this.sound.get(modifier.type.soundName)) {
          this.playSound(modifier.type.soundName);
        }
        if (!ignoreUpdate) {
          this.updateModifiers(true, instant);
        }
      }
      return true;
    }

    let success = false;
    const soundName = modifier.type.soundName;
    this.validateAchvs(ModifierAchv, modifier);
    const modifiersToRemove: PersistentModifier[] = [];

    if (modifier instanceof PersistentModifier) {
      if ((modifier as PersistentModifier).add(this.modifiers, !!virtual)) {
        success = true; // ← 이 줄 추가

        if (modifier instanceof PokemonFormChangeItemModifier) {
          const pokemon = this.getPokemonById(modifier.pokemonId);
          if (pokemon) {
            success = modifier.apply(pokemon, true);
          }
        }

        if (playSound && !this.sound.get(soundName)) {
          this.playSound(soundName);
        }
      } else if (!virtual) {
        const defaultModifierType = getDefaultModifierTypeForTier(modifier.type.tier);
        this.phaseManager.queueMessage(
          i18next.t("battle:itemStackFull", {
            fullItemName: modifier.type.name,
            itemName: defaultModifierType.name,
          }),
          undefined,
          false,
          3000,
        );
        return this.addModifier(defaultModifierType.newModifier(), ignoreUpdate, playSound, false, instant);
      }

      for (const rm of modifiersToRemove) {
        this.removeModifier(rm);
      }

      if (!ignoreUpdate && !virtual) {
        this.updateModifiers(true, instant);
      }
    } else if (modifier instanceof ConsumableModifier) {
      if (playSound && !this.sound.get(soundName)) {
        this.playSound(soundName);
      }

      if (modifier instanceof ConsumablePokemonModifier) {
        for (const p in this.party) {
          const pokemon = this.party[p];

          const args: unknown[] = [];
          if (modifier instanceof PokemonHpRestoreModifier) {
            if (!(modifier as PokemonHpRestoreModifier).fainted) {
              const hpRestoreMultiplier = new NumberHolder(1);
              this.applyModifiers(HealingBoosterModifier, true, hpRestoreMultiplier);
              args.push(hpRestoreMultiplier.value);
            } else {
              args.push(1);
            }
          } else if (modifier instanceof FusePokemonModifier) {
            args.push(this.getPokemonById(modifier.fusePokemonId) as PlayerPokemon);
          } else if (modifier instanceof RememberMoveModifier && cost != null) {
            args.push(cost);
          }

          if (modifier.shouldApply(pokemon, ...args)) {
            const result = modifier.apply(pokemon, ...args);
            success ||= result;
          }
        }

        this.party.forEach(p => {
          p.updateInfo(instant);
        });
      } else {
        const args = [this];
        if (modifier.shouldApply(...args)) {
          const result = modifier.apply(...args);
          success ||= result;
        }
      }
    }

    return success;
  }

  addModifierToSide(
    modifier: Modifier | null,
    enemy = false,
    ignoreUpdate?: boolean,
    playSound?: boolean,
    virtual?: boolean,
    instant?: boolean,
    cost?: number,
  ): boolean {
    if (!modifier || !modifier.type) {
      return false;
    }

    if (modifier instanceof BaseStatModifier) {
      if (!enemy) {
        return this.addModifier(modifier, ignoreUpdate, playSound, virtual, instant, cost);
      }
      const target = this.getPokemonById(modifier.pokemonId);
      if (!target || target.isPlayer() || !modifier.add(this.enemyModifiers, !!virtual)) {
        return false;
      }
      if (!virtual && !ignoreUpdate) {
        this.updateModifiers(false, instant);
      }
      return true;
    }

    let success = false;
    const soundName = modifier.type.soundName;

    this.validateAchvs(ModifierAchv, modifier);

    const pool = enemy ? this.enemyModifiers : this.modifiers;
    const modifiersToRemove: PersistentModifier[] = [];

    if (modifier instanceof PersistentModifier) {
      if ((modifier as PersistentModifier).add(pool, !!virtual)) {
        if (modifier instanceof PokemonFormChangeItemModifier) {
          const pokemon = this.getPokemonById(modifier.pokemonId);
          if (pokemon) {
            success = modifier.apply(pokemon, true);
          }
        }
        if (playSound && !this.sound.get(soundName)) {
          this.playSound(soundName);
        }
      } else if (!virtual) {
        const defaultModifierType = getDefaultModifierTypeForTier(modifier.type.tier);
        this.phaseManager.queueMessage(
          i18next.t("battle:itemStackFull", {
            fullItemName: modifier.type.name,
            itemName: defaultModifierType.name,
          }),
          undefined,
          false,
          3000,
        );
        return this.addModifierToSide(
          defaultModifierType.newModifier(),
          enemy,
          ignoreUpdate,
          playSound,
          false,
          instant,
          cost,
        );
      }

      for (const rm of modifiersToRemove) {
        this.removeModifier(rm, enemy); // ✅ 여기 enemy 유지
      }

      if (!ignoreUpdate && !virtual) {
        this.updateModifiers(true, instant);
      }
      return true;
    }

    if (enemy && (modifier instanceof PokemonEvBoostModifier || modifier instanceof FreshStartMochiModifier)) {
      return false;
    }

    // ConsumableModifier는 “적 풀” 개념이 애매해서(파티 전체 적용 등),
    // TRICK 교환 대상은 PersistentModifier(지닌도구)만 다루는게 안전.
    // 필요하면 여기까지도 enemy 분기 확장 가능.
    return this.addModifier(modifier, ignoreUpdate, playSound, virtual, instant, cost);
  }

  addEnemyModifier(modifier?: PersistentModifier, ignoreUpdate?: boolean, instant?: boolean): Promise<void> {
    return new Promise(resolve => {
      if (
        !(modifier instanceof PersistentModifier)
        || (modifier instanceof PokemonHeldItemModifier && modifier.isParasiticEffectCopy)
      ) {
        // ✅ null/undefined면 그냥 아무 것도 안 하고 종료
        return resolve();
      }

      const modifiersToRemove: PersistentModifier[] = [];
      if (modifier.add(this.enemyModifiers, false)) {
        if (modifier instanceof PokemonFormChangeItemModifier) {
          const pokemon = this.getPokemonById(modifier.pokemonId);
          if (pokemon) {
            modifier.apply(pokemon, true);
          }
        }
        for (const rm of modifiersToRemove) {
          this.removeModifier(rm, true);
        }
      }

      if (!ignoreUpdate) {
        this.updateModifiers(false, instant);
        resolve();
      } else {
        resolve();
      }
    });
  }

  /**
   * Try to transfer a held item to another pokemon.
   * If the recepient already has the maximum amount allowed for this item, the transfer is cancelled.
   * The quantity to transfer is automatically capped at how much the recepient can take before reaching the maximum stack size for the item.
   * A transfer that moves a quantity smaller than what is specified in the transferQuantity parameter is still considered successful.
   * @param itemModifier {@linkcode PokemonHeldItemModifier} item to transfer (represents the whole stack)
   * @param target {@linkcode Pokemon} recepient in this transfer
   * @param playSound `true` to play a sound when transferring the item
   * @param transferQuantity How many items of the stack to transfer. Optional, defaults to `1`
   * @param instant ??? (Optional)
   * @param ignoreUpdate ??? (Optional)
   * @param itemLost If `true`, treat the item's current holder as losing the item (for now, this simply enables Unburden). Default is `true`.
   * @returns `true` if the transfer was successful
   */
  tryTransferHeldItemModifier(
    itemModifier: PokemonHeldItemModifier,
    target: Pokemon,
    playSound: boolean,
    transferQuantity = 1,
    instant?: boolean,
    ignoreUpdate?: boolean,
    itemLost = true,
  ): boolean {
    if (itemModifier.isParasiticEffectCopy) {
      return false;
    }
    const source = itemModifier.pokemonId ? itemModifier.getPokemon() : null;
    const cancelled = new BooleanHolder(false);

    if (source && source.isPlayer() !== target.isPlayer()) {
      applyAbAttrs("BlockItemTheftAbAttr", { pokemon: source, cancelled });
    }

    if (cancelled.value) {
      return false;
    }

    const newItemModifier = itemModifier.clone() as PokemonHeldItemModifier;
    newItemModifier.pokemonId = target.id;
    const matchingModifier = this.findModifier(
      m => m instanceof PokemonHeldItemModifier && m.matchType(itemModifier) && m.pokemonId === target.id,
      target.isPlayer(),
    ) as PokemonHeldItemModifier;

    if (matchingModifier) {
      const maxStackCount = matchingModifier.getMaxStackCount();
      if (matchingModifier.stackCount >= maxStackCount) {
        return false;
      }
      const countTaken = Math.min(
        transferQuantity,
        itemModifier.stackCount,
        maxStackCount - matchingModifier.stackCount,
      );
      if (countTaken <= 0) {
        return false;
      }
      itemModifier.stackCount -= countTaken;
      newItemModifier.stackCount = matchingModifier.stackCount + countTaken;
    } else {
      const countTaken = Math.min(
        transferQuantity,
        itemModifier.stackCount,
        newItemModifier.getMaxHeldItemCount(target),
      );
      if (countTaken <= 0) {
        return false;
      }
      itemModifier.stackCount -= countTaken;
      newItemModifier.stackCount = countTaken;
    }

    const removeOld = itemModifier.stackCount === 0;

    if (!removeOld || !source || this.removeModifier(itemModifier, source.isEnemy())) {
      const addModifier = () => {
        if (!matchingModifier || this.removeModifier(matchingModifier, target.isEnemy())) {
          if (target.isPlayer()) {
            this.addModifier(newItemModifier, ignoreUpdate, playSound, false, instant);
            if (source && itemLost) {
              applyAbAttrs("PostItemLostAbAttr", { pokemon: source });
            }
            return true;
          }
          this.addEnemyModifier(newItemModifier, ignoreUpdate, instant);
          if (source && itemLost) {
            applyAbAttrs("PostItemLostAbAttr", { pokemon: source });
          }
          return true;
        }
        return false;
      };
      if (source && source.isPlayer() !== target.isPlayer() && !ignoreUpdate) {
        this.updateModifiers(source.isPlayer(), instant);
        addModifier();
      } else {
        addModifier();
      }
      return true;
    }
    return false;
  }

  //트릭&바꿔치기 로직//
  trySwapHeldItemModifiers(
    aItem: PokemonHeldItemModifier,
    aTarget: Pokemon,
    bItem: PokemonHeldItemModifier,
    bTarget: Pokemon,
    playSound: boolean,
    transferQuantity = 1,
    instant?: boolean,
    ignoreUpdate?: boolean,
    itemLost = true,
  ): boolean {
    if (aItem.isParasiticEffectCopy || bItem.isParasiticEffectCopy) {
      return false;
    }
    const aSource = aItem.pokemonId ? aItem.getPokemon() : null;
    const bSource = bItem.pokemonId ? bItem.getPokemon() : null;

    // 1) 양방향 BlockItemTheftAbAttr 체크 (진영 다르면 "강탈 방지" 적용)
    const cancelledA = new BooleanHolder(false);
    const cancelledB = new BooleanHolder(false);

    if (aSource && aSource.isPlayer() !== aTarget.isPlayer()) {
      applyAbAttrs("BlockItemTheftAbAttr", { pokemon: aSource, cancelled: cancelledA });
    }
    if (bSource && bSource.isPlayer() !== bTarget.isPlayer()) {
      applyAbAttrs("BlockItemTheftAbAttr", { pokemon: bSource, cancelled: cancelledB });
    }
    if (cancelledA.value || cancelledB.value) {
      return false;
    }

    // 2) 수용 가능(스택/최대치) 사전 체크
    const canReceive = (incoming: PokemonHeldItemModifier, receiver: Pokemon): boolean => {
      const poolType = receiver.isPlayer()
        ? ModifierPoolType.PLAYER
        : receiver.hasTrainer()
          ? ModifierPoolType.TRAINER
          : ModifierPoolType.WILD;

      const matching = this.findModifier(
        m =>
          m instanceof PokemonHeldItemModifier
          && (m as PokemonHeldItemModifier).matchType(incoming)
          && (m as PokemonHeldItemModifier).pokemonId === receiver.id,
        receiver.isPlayer(),
      ) as PokemonHeldItemModifier;

      if (!matching) {
        return Math.min(transferQuantity, incoming.stackCount, incoming.getMaxHeldItemCount(receiver)) > 0;
      }

      const max = matching.getMaxStackCount();
      if (matching.stackCount >= max) {
        return false;
      }

      // 실제로 트릭은 1개씩 교환하지만, 안전하게 계산
      const countTaken = Math.min(transferQuantity, incoming.stackCount, max - matching.stackCount);
      return countTaken > 0;
    };

    if (!canReceive(aItem, aTarget)) {
      return false;
    }
    if (!canReceive(bItem, bTarget)) {
      return false;
    }

    // 3) 여기부터 "원자적" 실행: 둘 다 옮길 수 있을 때만 진행
    //    - clone 생성
    const aNew = aItem.clone() as PokemonHeldItemModifier;
    aNew.pokemonId = aTarget.id;

    const bNew = bItem.clone() as PokemonHeldItemModifier;
    bNew.pokemonId = bTarget.id;

    // 4) 스택 계산(tryTransfer 로직을 그대로 복제)
    const calcTake = (
      itemModifier: PokemonHeldItemModifier,
      newItem: PokemonHeldItemModifier,
      receiver: Pokemon,
    ): { removeOld: boolean; matchingModifier?: PokemonHeldItemModifier } | null => {
      const matching = this.findModifier(
        m =>
          m instanceof PokemonHeldItemModifier
          && (m as PokemonHeldItemModifier).matchType(itemModifier)
          && (m as PokemonHeldItemModifier).pokemonId === receiver.id,
        receiver.isPlayer(),
      ) as PokemonHeldItemModifier;

      if (matching) {
        const maxStackCount = matching.getMaxStackCount();
        if (matching.stackCount >= maxStackCount) {
          return null;
        }

        const countTaken = Math.min(transferQuantity, itemModifier.stackCount, maxStackCount - matching.stackCount);
        if (countTaken <= 0) {
          return null;
        }

        itemModifier.stackCount -= countTaken;
        newItem.stackCount = matching.stackCount + countTaken;
        return { removeOld: itemModifier.stackCount === 0, matchingModifier: matching };
      }
      const countTaken = Math.min(transferQuantity, itemModifier.stackCount, newItem.getMaxHeldItemCount(receiver));
      if (countTaken <= 0) {
        return null;
      }

      itemModifier.stackCount -= countTaken;
      newItem.stackCount = countTaken;
      return { removeOld: itemModifier.stackCount === 0 };
    };

    const aCalc = calcTake(aItem, aNew, aTarget);
    if (!aCalc) {
      return false;
    }
    const bCalc = calcTake(bItem, bNew, bTarget);
    if (!bCalc) {
      return false;
    }

    const removeOldA = aCalc.removeOld;
    const removeOldB = bCalc.removeOld;

    // 5) 원본 제거 (둘 다 제거가 가능해야 함)
    const removedA = !removeOldA || !aSource || this.removeModifier(aItem, aSource.isEnemy());
    if (!removedA) {
      return false;
    }

    const removedB = !removeOldB || !bSource || this.removeModifier(bItem, bSource.isEnemy());
    if (!removedB) {
      return false;
    }

    // 6) 받는 쪽에서 matchingModifier가 있으면 기존 제거 후 새로 붙이기 (tryTransfer와 동일)
    const addTo = (
      receiver: Pokemon,
      newItem: PokemonHeldItemModifier,
      matchingModifier?: PokemonHeldItemModifier,
      source?: Pokemon | null,
    ): boolean => {
      const doAdd = () => {
        if (!matchingModifier || this.removeModifier(matchingModifier, receiver.isEnemy())) {
          if (receiver.isPlayer()) {
            this.addModifier(newItem, ignoreUpdate, playSound, false, instant);
          } else {
            this.addEnemyModifier(newItem, ignoreUpdate, instant);
          }
          if (source && itemLost) {
            applyAbAttrs("PostItemLostAbAttr", { pokemon: source });
          }
          return true;
        }
        return false;
      };

      // 원본 함수와 동일: 진영 바뀌고 ignoreUpdate 아니면 updateModifiers 후 add
      if (source && source.isPlayer() !== receiver.isPlayer() && !ignoreUpdate) {
        this.updateModifiers(source.isPlayer(), instant);
        return doAdd();
      }
      return doAdd();
    };

    const okA = addTo(aTarget, aNew, aCalc.matchingModifier, aSource);
    if (!okA) {
      return false;
    }

    const okB = addTo(bTarget, bNew, bCalc.matchingModifier, bSource);
    if (!okB) {
      return false;
    }

    return true;
  }

  /**
   * Attempt to discard one or more copies of a held item.
   * @param itemModifier - The {@linkcode PokemonHeldItemModifier} being discarded
   * @param discardQuantity - The number of copies to remove (up to the amount currently held); default `1`
   * @returns Whether the item was successfully discarded.
   * Removing fewer items than requested is still considered a success.
   */
  tryDiscardHeldItemModifier(itemModifier: PokemonHeldItemModifier, discardQuantity = 1): boolean {
    const countTaken = Math.min(discardQuantity, itemModifier.stackCount);
    itemModifier.stackCount -= countTaken;

    if (itemModifier.stackCount > 0) {
      return true;
    }

    return this.removeModifier(itemModifier);
  }

  canTransferHeldItemModifier(itemModifier: PokemonHeldItemModifier, target: Pokemon, transferQuantity = 1): boolean {
    const mod = itemModifier.clone() as PokemonHeldItemModifier;
    const source = mod.pokemonId ? mod.getPokemon() : null;
    const cancelled = new BooleanHolder(false);

    if (source && source.isPlayer() !== target.isPlayer()) {
      applyAbAttrs("BlockItemTheftAbAttr", { pokemon: source, cancelled });
    }

    if (cancelled.value) {
      return false;
    }

    const matchingModifier = this.findModifier(
      m => m instanceof PokemonHeldItemModifier && m.matchType(mod) && m.pokemonId === target.id,
      target.isPlayer(),
    ) as PokemonHeldItemModifier;

    if (matchingModifier) {
      const maxStackCount = matchingModifier.getMaxStackCount();
      if (matchingModifier.stackCount >= maxStackCount) {
        return false;
      }
      const countTaken = Math.min(transferQuantity, mod.stackCount, maxStackCount - matchingModifier.stackCount);
      if (countTaken <= 0) {
        return false;
      }
      mod.stackCount -= countTaken;
    } else {
      const countTaken = Math.min(transferQuantity, mod.stackCount, mod.getMaxHeldItemCount(target));
      if (countTaken <= 0) {
        return false;
      }
      mod.stackCount -= countTaken;
    }

    const removeOld = mod.stackCount === 0;

    return !removeOld || !source || this.hasModifier(itemModifier, !source.isPlayer());
  }

  removePartyMemberModifiers(partyMemberIndex: number): Promise<void> {
    return new Promise(resolve => {
      const pokemonId = this.getPlayerParty()[partyMemberIndex].id;
      const modifiersToRemove = this.modifiers.filter(
        m => m instanceof PokemonHeldItemModifier && (m as PokemonHeldItemModifier).pokemonId === pokemonId,
      );
      for (const m of modifiersToRemove) {
        this.modifiers.splice(this.modifiers.indexOf(m), 1);
      }
      this.updateModifiers();
      resolve();
    });
  }

  generateEnemyModifiers(heldModifiersConfigs?: HeldModifierConfig[][]): Promise<void> {
    return new Promise(resolve => {
      if (this.currentBattle.battleSpec === BattleSpec.FINAL_BOSS) {
        return resolve();
      }
      const difficultyWaveIndex = this.gameMode.getWaveForDifficulty(this.currentBattle.waveIndex);
      const isFinalBoss = this.gameMode.isWaveFinal(this.currentBattle.waveIndex);
      let chances = Math.ceil(difficultyWaveIndex / 10);
      if (isFinalBoss) {
        chances = Math.ceil(chances * 2.5);
      }

      const party = this.getEnemyParty();

      if (this.currentBattle.trainer) {
        const modifiers = this.currentBattle.trainer.genModifiers(party);
        for (const modifier of modifiers) {
          this.addEnemyModifier(modifier, true, true);
        }
      }

      party.forEach((enemyPokemon: EnemyPokemon, i: number) => {
        if (heldModifiersConfigs && i < heldModifiersConfigs.length && heldModifiersConfigs[i]) {
          for (const mt of heldModifiersConfigs[i]) {
            let modifier: PokemonHeldItemModifier;
            if (mt.modifier instanceof PokemonHeldItemModifierType) {
              modifier = mt.modifier.newModifier(enemyPokemon);
            } else {
              if (!(mt.modifier instanceof PokemonHeldItemModifier)) {
                // Configured training consumables are not enemy held items.
                continue;
              }
              modifier = mt.modifier;
              modifier.pokemonId = enemyPokemon.id;
            }
            modifier.stackCount = mt.stackCount ?? 1;
            modifier.isTransferable = mt.isTransferable ?? modifier.isTransferable;
            this.addEnemyModifier(modifier, true);
          }
        } else {
          const isBoss =
            enemyPokemon.isBoss()
            || (this.currentBattle.battleType === BattleType.TRAINER && !!this.currentBattle.trainer?.config.isBoss);
          let upgradeChance = 32;
          if (isBoss) {
            upgradeChance /= 2;
          }
          if (isFinalBoss) {
            upgradeChance /= 8;
          }
          let count = 0;
          for (let c = 0; c < chances; c++) {
            if (!randSeedInt(this.gameMode.getEnemyModifierChance(isBoss))) {
              count++;
            }
          }
          if (isBoss) {
            count = Math.max(count, Math.floor(chances / 2));
          }
          getEnemyModifierTypesForWave(
            difficultyWaveIndex,
            count,
            [enemyPokemon],
            this.currentBattle.battleType === BattleType.TRAINER ? ModifierPoolType.TRAINER : ModifierPoolType.WILD,
            upgradeChance,
          ).map(mt => mt.newModifier(enemyPokemon).add(this.enemyModifiers, false));
        }
        return true;
      });
      this.updateModifiers(false);
      resolve();
    });
  }

  /**
   * Removes all modifiers from enemy pokemon of {@linkcode PersistentModifier} type
   */
  clearEnemyModifiers(): void {
    const modifiersToRemove = this.enemyModifiers.filter(m => m instanceof PersistentModifier);
    for (const m of modifiersToRemove) {
      this.enemyModifiers.splice(this.enemyModifiers.indexOf(m), 1);
    }
    this.updateModifiers(false);
    this.updateUIPositions();
  }

  /**
   * Removes all modifiers from enemy pokemon of {@linkcode PokemonHeldItemModifier} type
   * @param pokemon - If specified, only removes held items from that {@linkcode Pokemon}
   */
  clearEnemyHeldItemModifiers(pokemon?: Pokemon): void {
    const modifiersToRemove = this.enemyModifiers.filter(
      m => m instanceof PokemonHeldItemModifier && (!pokemon || m.pokemonId === pokemon.id),
    );
    for (const m of modifiersToRemove) {
      this.enemyModifiers.splice(this.enemyModifiers.indexOf(m), 1);
    }
    this.updateModifiers(false);
    this.updateUIPositions();
  }

  setModifiersVisible(visible: boolean) {
    [this.modifierBar, this.enemyModifierBar].map(m => m.setVisible(visible));
  }

  // TODO: Document this
  async updateModifiers(player = true, instant?: boolean): Promise<void> {
    const modifiers = player ? this.modifiers : (this.enemyModifiers as PersistentModifier[]);
    for (let m = 0; m < modifiers.length; m++) {
      const modifier = modifiers[m];
      // Legacy direct insertions must be converted and removed exactly once.
      if (modifier instanceof BaseStatModifier) {
        if (!(this.currentBattle as any)?.isPracticeBattle || modifier.isPracticeRental) {
          modifiers.splice(m--, 1);
          if (player && modifier.loadedVitaminId && !modifier.isPracticeRental) {
            const item = this.gameData.runStorageItems.find(entry => entry.itemId === modifier.loadedVitaminId);
            if (item) {
              this.gameData.removeRunStorageItem(item.itemId, Math.min(item.quantity, modifier.stackCount));
            }
            modifier.loadedVitaminId = undefined;
          }
          modifier.add(modifiers, false);
        }
        continue;
      }
      if (
        modifier instanceof PokemonHeldItemModifier
        && !(modifier as any).isPracticeRental
        && !this.getPokemonById((modifier as PokemonHeldItemModifier).pokemonId)
      ) {
        modifiers.splice(m--, 1);
      }
      if (
        modifier instanceof PokemonHeldItemModifier
        && !(modifier as any).isPracticeRental
        && modifier.getSpecies() != null
        && !this.getPokemonById(modifier.pokemonId)?.hasSpecies(modifier.getSpecies()!)
      ) {
        modifiers.splice(m--, 1);
      }
    }
    for (const modifier of modifiers) {
      if (modifier instanceof PersistentModifier) {
        (modifier as PersistentModifier).virtualStackCount = 0;
      }
    }

    const modifiersClone = modifiers.slice(0);
    for (const modifier of modifiersClone) {
      if (!modifier.getStackCount()) {
        modifiers.splice(modifiers.indexOf(modifier), 1);
      }
    }

    // ✅ 여기 핵심: 파티 스탯/UI 갱신이 끝날 때까지 기다림
    await this.updatePartyForModifiers(player ? this.getPlayerParty() : this.getEnemyParty(), instant);
    (player ? this.modifierBar : this.enemyModifierBar).updateModifiers(modifiers);
    if (!player) {
      this.updateUIPositions();
    }
  }

  private partyUpdateToken = 0;

  updatePartyForModifiers(party: Pokemon[], instant?: boolean): Promise<void> {
    const token = ++this.partyUpdateToken;

    return Promise.allSettled(
      party.map(async p => {
        // ✅ 이미 더 최신 updatePartyForModifiers가 시작됐으면 이 작업은 폐기
        if (token !== this.partyUpdateToken) {
          return;
        }

        p.calculateStats();

        if (token !== this.partyUpdateToken) {
          return;
        }

        await p.updateInfo(instant);
      }),
    ).then(() => {});
  }

  hasModifier(modifier: PersistentModifier, enemy = false): boolean {
    const modifiers = !enemy ? this.modifiers : this.enemyModifiers;
    return modifiers.indexOf(modifier) > -1;
  }

  /**
   * Removes a currently owned item. If the item is stacked, the entire item stack
   * gets removed. This function does NOT apply in-battle effects, such as Unburden.
   * If in-battle effects are needed, use {@linkcode Pokemon.loseHeldItem} instead.
   * @param modifier The item to be removed.
   * @param enemy `true` to remove an item owned by the enemy rather than the player; default `false`.
   * @returns `true` if the item exists and was successfully removed, `false` otherwise
   */
  removeModifier(modifier: PersistentModifier, enemy = false): boolean {
    if (modifier instanceof PokemonHeldItemModifier && modifier.isParasiticEffectCopy) {
      modifier.stackCount = 0;
      return true;
    }
    const modifiers = !enemy ? this.modifiers : this.enemyModifiers;
    const modifierIndex = modifiers.indexOf(modifier);
    if (modifierIndex > -1) {
      modifiers.splice(modifierIndex, 1);
      globalScene.ui?.refreshModifierIcons?.();
      if (modifier instanceof PokemonFormChangeItemModifier) {
        const pokemon = this.getPokemonById(modifier.pokemonId);
        if (pokemon) {
          modifier.apply(pokemon, false);
        }
      }
      return true;
    }

    return false;
  }

  /**
   * Get all of the modifiers that match `modifierType`
   * @param modifierType The type of modifier to apply; must extend {@linkcode PersistentModifier}
   * @param player Whether to search the player (`true`) or the enemy (`false`); Defaults to `true`
   * @returns the list of all modifiers that matched `modifierType`.
   */
  getModifiers<T extends PersistentModifier>(modifierType: Constructor<T>, player = true): T[] {
    return (player ? this.modifiers : this.enemyModifiers).filter((m): m is T => m instanceof modifierType);
  }

  /**
   * Get all of the modifiers that pass the `modifierFilter` function
   * @param modifierFilter The function used to filter a target's modifiers
   * @param isPlayer Whether to search the player (`true`) or the enemy (`false`); Defaults to `true`
   * @returns the list of all modifiers that passed the `modifierFilter` function
   */
  findModifiers(modifierFilter: ModifierPredicate, isPlayer = true): PersistentModifier[] {
    return (isPlayer ? this.modifiers : this.enemyModifiers).filter(modifierFilter);
  }

  /**
   * Find the first modifier that pass the `modifierFilter` function
   * @param modifierFilter The function used to filter a target's modifiers
   * @param player Whether to search the player (`true`) or the enemy (`false`); Defaults to `true`
   * @returns the first modifier that passed the `modifierFilter` function; `undefined` if none passed
   */
  findModifier(modifierFilter: ModifierPredicate, player = true): PersistentModifier | undefined {
    return (player ? this.modifiers : this.enemyModifiers).find(modifierFilter);
  }

  /** Detached Parasitic effects are visible only to battle-effect queries. */
  private getEffectModifierCandidates(player: boolean): PersistentModifier[] {
    const owned = player ? this.modifiers : this.enemyModifiers;
    if (isTrapItemBanned(player)) {
      return [];
    }
    const usable = owned.filter(m => !isTrapItemSealed(m));
    if (!this.currentBattle || !this.field) {
      return usable;
    }
    const borrowers = player ? this.getPlayerField() : this.getEnemyField();
    return [...usable, ...borrowers.flatMap(p => p?.getParasiticHeldItems?.() ?? [])];
  }

  /** Effect-only lookup: keep the normal inventory methods unfiltered. */
  getActiveModifiers<T extends PersistentModifier>(modifierType: Constructor<T>, player = true): T[] {
    return this.getEffectModifierCandidates(player).filter(
      (m): m is T =>
        m instanceof modifierType
        && (!(m instanceof PokemonHeldItemModifier) || (!m.isSuppressedByCoercive() && m.isParasiticEffectAvailable())),
    );
  }

  findActiveModifiers(modifierFilter: ModifierPredicate, player = true): PersistentModifier[] {
    return this.getEffectModifierCandidates(player).filter(
      m =>
        modifierFilter(m)
        && (!(m instanceof PokemonHeldItemModifier) || (!m.isSuppressedByCoercive() && m.isParasiticEffectAvailable())),
    );
  }

  findActiveModifier(modifierFilter: ModifierPredicate, player = true): PersistentModifier | undefined {
    return this.findActiveModifiers(modifierFilter, player)[0];
  }

  /**
   * Apply all modifiers that match `modifierType` in a random order
   * @param modifierType The type of modifier to apply; must extend {@linkcode PersistentModifier}
   * @param player Whether to search the player (`true`) or the enemy (`false`); Defaults to `true`
   * @param ...args The list of arguments needed to invoke `modifierType.apply`
   * @returns the list of all modifiers that matched `modifierType` and were applied.
   */
  applyShuffledModifiers<T extends PersistentModifier>(
    modifierType: Constructor<T>,
    player = true,
    ...args: Parameters<T["apply"]>
  ): T[] {
    let modifiers = this.getEffectModifierCandidates(player).filter(
      (m): m is T =>
        m instanceof modifierType
        && (!(m instanceof PokemonHeldItemModifier)
          || (!m.isSuppressedByCoercive()
            && m.isParasiticEffectAvailable()
            && (!m.isParasiticEffectCopy || PokemonHeldItemModifier.prototype.shouldApply.call(m, ...(args as any[])))))
        && m.shouldApply(...args),
    );
    this.executeWithSeedOffset(
      () => {
        const shuffleModifiers = mods => {
          if (mods.length === 0) {
            return mods;
          }
          const rand = randSeedInt(mods.length);
          return [mods[rand], ...shuffleModifiers(mods.filter((_, i) => i !== rand))];
        };
        modifiers = shuffleModifiers(modifiers);
      },
      this.currentBattle.turn << 4,
      this.waveSeed,
    );
    return this.applyModifiersInternal(modifiers, player, args);
  }

  /**
   * Apply all modifiers that match `modifierType`
   * @param modifierType The type of modifier to apply; must extend {@linkcode PersistentModifier}
   * @param player Whether to search the player (`true`) or the enemy (`false`); Defaults to `true`
   * @param ...args The list of arguments needed to invoke `modifierType.apply`
   * @returns the list of all modifiers that matched `modifierType` and were applied.
   */
  applyModifiers<T extends PersistentModifier>(
    modifierType: Constructor<T>,
    player = true,
    ...args: Parameters<T["apply"]>
  ): T[] {
    const modifiers = this.getEffectModifierCandidates(player).filter((m): m is T => {
      if (!(m instanceof modifierType)) {
        return false;
      }

      // ✅ 1) held item이면 "베이스 shouldApply"를 무조건 먼저 태움 (KLUTZ 등 공통 통제)
      if (m instanceof PokemonHeldItemModifier) {
        const baseOk = PokemonHeldItemModifier.prototype.shouldApply.call(m, ...(args as any[]));
        if (!baseOk) {
          return false;
        }
      }

      // ✅ 2) 그 다음 기존(오버라이드된) shouldApply도 체크해서 개별 조건은 유지
      return m.shouldApply(...(args as any[]));
    });

    return this.applyModifiersInternal(modifiers, player, args);
  }

  applyModifiersInternal<T extends PersistentModifier>(
    modifiers: T[],
    player: boolean,
    args: Parameters<T["apply"]>,
  ): T[] {
    const appliedModifiers: T[] = [];
    if (isTrapItemBanned(player)) {
      return appliedModifiers;
    }

    for (const modifier of modifiers) {
      if (isTrapItemSealed(modifier)) {
        continue;
      }
      // Re-check immediately before applying; a previous effect could change the field.
      if (
        modifier instanceof PokemonHeldItemModifier
        && (modifier.isSuppressedByCoercive() || !modifier.isParasiticEffectAvailable())
      ) {
        continue;
      }
      if (typeof (modifier as any)?.apply !== "function") {
        console.error("[BAD_MODIFIER] no apply():", modifier, "ctor=", (modifier as any)?.constructor?.name);
        continue;
      }

      const beforeArgs = args.map(arg => (arg instanceof NumberHolder ? arg.value : undefined));

      const applied = (modifier as any).apply(...args);

      if (applied) {
        console.log("Applied", modifier.type.name, !player ? "(enemy)" : "");
        appliedModifiers.push(modifier);

        if ((this.currentBattle as any)?.isPracticeBattle) {
          const result = (this as any).practiceTurnResult;

          const changed = args.some((arg, i) => arg instanceof NumberHolder && beforeArgs[i] !== arg.value);

          if (changed && result) {
            const name = (modifier as any).getPracticeLogName?.() ?? modifier.type?.name ?? modifier.constructor.name;

            const text = `${name} 적용`;

            if (player) {
              result.playerDamageFactors ??= [];
              result.playerDamageFactors.push(text);
            } else {
              result.enemyDamageFactors ??= [];
              result.enemyDamageFactors.push(text);
            }
          }
        }
      }
    }

    return appliedModifiers;
  }

  /**
   * Apply the first modifier that matches `modifierType`
   * @param modifierType The type of modifier to apply; must extend {@linkcode PersistentModifier}
   * @param player Whether to search the player (`true`) or the enemy (`false`); Defaults to `true`
   * @param ...args The list of arguments needed to invoke `modifierType.apply`
   * @returns the first modifier that matches `modifierType` and was applied; return `null` if none matched
   */
  applyModifier<T extends PersistentModifier>(
    modifierType: Constructor<T>,
    player = true,
    ...args: Parameters<T["apply"]>
  ): T | null {
    const modifiers = this.getEffectModifierCandidates(player).filter((m): m is T => {
      if (!(m instanceof modifierType)) {
        return false;
      }

      if (m instanceof PokemonHeldItemModifier) {
        const baseOk = PokemonHeldItemModifier.prototype.shouldApply.call(m, ...(args as any[]));
        if (!baseOk) {
          return false;
        }
      }

      return m.shouldApply(...(args as any[]));
    });

    for (const modifier of modifiers) {
      if (modifier instanceof PokemonHeldItemModifier && !modifier.isParasiticEffectAvailable()) {
        continue;
      }
      if (modifier.apply(...args)) {
        console.log("Applied", modifier.type.name, !player ? "(enemy)" : "");
        return modifier;
      }
    }

    return null;
  }

  triggerPokemonFormChange(
    pokemon: Pokemon,
    formChangeTriggerType: Constructor<SpeciesFormChangeTrigger>,
    delayed = false,
    modal = false,
  ): boolean {
    if (pokemonFormChanges.hasOwnProperty(pokemon.species.speciesId)) {
      // in case this is NECROZMA, determine which forms this
      const matchingFormChangeOpts = pokemonFormChanges[pokemon.species.speciesId].filter(
        fc => fc.findTrigger(formChangeTriggerType) && fc.canChange(pokemon),
      );
      let matchingFormChange: SpeciesFormChange | null;
      if (pokemon.species.speciesId === SpeciesId.NECROZMA && matchingFormChangeOpts.length > 1) {
        // Ultra Necrozma is changing its form back, so we need to figure out into which form it devolves.
        const formChangeItemModifiers = (
          this.findModifiers(
            m => m instanceof PokemonFormChangeItemModifier && m.pokemonId === pokemon.id,
          ) as PokemonFormChangeItemModifier[]
        )
          .filter(m => m.active)
          .map(m => m.formChangeItem);

        matchingFormChange = formChangeItemModifiers.includes(FormChangeItem.N_LUNARIZER)
          ? matchingFormChangeOpts[0]
          : formChangeItemModifiers.includes(FormChangeItem.N_SOLARIZER)
            ? matchingFormChangeOpts[1]
            : null;
      } else {
        matchingFormChange = matchingFormChangeOpts[0];
      }
      if (matchingFormChange) {
        const gimmick = trainerGimmickForForm(matchingFormChange.formKey);
        if (gimmick && !canUseTrainerGimmick(pokemon, gimmick)) return false;
        let phase: Phase;
        if (pokemon.isPlayer() && !matchingFormChange.quiet) {
          phase = this.phaseManager.create("FormChangePhase", pokemon, matchingFormChange, modal);
        } else {
          phase = this.phaseManager.create("QuietFormChangePhase", pokemon, matchingFormChange);
        }
        if (pokemon.isPlayer() && !matchingFormChange.quiet && modal) {
          this.phaseManager.overridePhase(phase);
        } else if (delayed) {
          this.phaseManager.pushPhase(phase);
        } else {
          this.phaseManager.unshiftPhase(phase);
        }
        return true;
      }
    }

    return false;
  }

  triggerPokemonBattleAnim(
    pokemon: Pokemon,
    battleAnimType: PokemonAnimType,
    fieldAssets?: Phaser.GameObjects.Sprite[],
    delayed = false,
  ): boolean {
    const phaseManager = this.phaseManager;
    const phase: Phase = phaseManager.create("PokemonAnimPhase", battleAnimType, pokemon, fieldAssets);
    if (delayed) {
      phaseManager.pushPhase(phase);
    } else {
      phaseManager.unshiftPhase(phase);
    }
    return true;
  }

  validateAchvs(achvType: Constructor<Achv>, ...args: unknown[]): void {
    const filteredAchvs = Object.values(achvs).filter(a => a instanceof achvType);
    for (const achv of filteredAchvs) {
      this.validateAchv(achv, args);
    }
  }

  validateAchv(achv: Achv, args?: unknown[]): boolean {
    if (
      (!this.gameData.achvUnlocks.hasOwnProperty(achv.id) || Overrides.ACHIEVEMENTS_REUNLOCK_OVERRIDE)
      && achv.validate(args)
    ) {
      this.gameData.achvUnlocks[achv.id] = Date.now();

      // ⭐ 여기 추가
      this.gameData.addRoguePoints(achv.score);

      this.ui.achvBar.showAchv(achv);
      this.ui.showText(`+${achv.score} RP`);

      if (vouchers.hasOwnProperty(achv.id)) {
        this.validateVoucher(vouchers[achv.id]);
      }
      return true;
    }

    return false;
  }

  validateVoucher(voucher: Voucher, args?: unknown[]): boolean {
    if (!this.gameData.voucherUnlocks.hasOwnProperty(voucher.id) && voucher.validate(args)) {
      this.gameData.voucherUnlocks[voucher.id] = Date.now();
      this.ui.achvBar.showAchv(voucher);
      this.gameData.voucherCounts[voucher.voucherType]++;
      return true;
    }

    return false;
  }

  updateGameInfo(): void {
    const gameInfo = {
      playTime: this.sessionPlayTime ?? 0,
      gameMode: this.currentBattle ? this.gameMode.getName() : "Title",
      biome: this.currentBattle ? getBiomeName(this.arena.biomeType) : "",
      wave: this.currentBattle?.waveIndex ?? 0,
      party:
        this.party?.map(p => ({
          name: p.name,
          form: p.getFormKey(),
          types: p.getTypes().map(type => PokemonType[type]),
          teraType: PokemonType[p.getTeraType()],
          isTerastallized: p.isTerastallized,
          level: p.level,
          currentHP: p.hp,
          maxHP: p.getMaxHp(),
          status: p.status?.effect ? StatusEffect[p.status.effect] : "",
        })) ?? [], // TODO: review if this can be nullish
      modeChain: this.ui?.getModeChain() ?? [],
    };
    (window as any).gameInfo = gameInfo;
  }

  /**
   * This function retrieves the sprite and audio keys for active Pokemon.
   * Active Pokemon include both enemy and player Pokemon of the current wave.
   * Note: Questions on garbage collection go to @frutescens
   * @returns a string array of active sprite and audio keys that should not be deleted
   */
  getActiveKeys(): string[] {
    const keys: string[] = [];
    let activePokemon: (PlayerPokemon | EnemyPokemon)[] = this.getPlayerParty();
    activePokemon = activePokemon.concat(this.getEnemyParty());
    for (const p of activePokemon) {
      keys.push(p.getSpriteKey(true));
      if (p.isPlayer()) {
        keys.push(p.getBattleSpriteKey(true, true));
      }
      keys.push(p.species.getCryKey(p.formIndex));
      if (p.fusionSpecies) {
        keys.push(p.fusionSpecies.getCryKey(p.fusionFormIndex));
      }
    }
    return keys;
  }

  /**
   * Initialized the 2nd phase of the final boss (e.g. form-change for Eternatus)
   * @param pokemon The (enemy) pokemon
   */
  initFinalBossPhaseTwo(pokemon: Pokemon): void {
    if (pokemon.isEnemy() && pokemon.isBoss() && !pokemon.formIndex && pokemon.bossSegmentIndex < 1) {
      this.fadeOutBgm(fixedInt(2000), false);
      this.ui.showDialogue(
        battleSpecDialogue[BattleSpec.FINAL_BOSS].firstStageWin,
        pokemon.species.name,
        undefined,
        () => {
          const finalBossMBH = getModifierType(modifierTypes.MINI_BLACK_HOLE).newModifier(
            pokemon,
          ) as TurnHeldItemTransferModifier;
          finalBossMBH.setTransferrableFalse();
          this.addEnemyModifier(finalBossMBH, false, true);
          pokemon.generateAndPopulateMoveset(1);
          this.setFieldScale(0.75);
          this.triggerPokemonFormChange(pokemon, SpeciesFormChangeManualTrigger, false);
          this.currentBattle.double = true;
          const availablePartyMembers = this.getPlayerParty().filter(p => p.isAllowedInBattle());
          if (availablePartyMembers.length > 1) {
            this.phaseManager.pushNew("ToggleDoublePositionPhase", true);
            if (!availablePartyMembers[1].isOnField()) {
              this.phaseManager.pushNew("SummonPhase", 1);
            }
          }

          this.phaseManager.shiftPhase();
        },
      );
      return;
    }

    this.phaseManager.shiftPhase();
  }

  /**
   * Updates Exp and level values for Player's party, adding new level up phases as required
   * @param expValue raw value of exp to split among participants, OR the base multiplier to use with waveIndex
   * @param pokemonDefeated If true, will increment Macho Brace stacks and give the party Pokemon friendship increases
   * @param useWaveIndexMultiplier Default false. If true, will multiply expValue by a scaling waveIndex multiplier. Not needed if expValue is already scaled by level/wave
   * @param pokemonParticipantIds Participants. If none are defined, no exp will be given. To spread evenly among the party, should pass all ids of party members.
   */
  applyPartyExp(
    expValue: number,
    pokemonDefeated: boolean,
    useWaveIndexMultiplier?: boolean,
    pokemonParticipantIds?: Set<number>,
  ): void {
    const participantIds = pokemonParticipantIds ?? this.currentBattle.playerParticipantIds;

    const playerParty = this.getPlayerParty();
    const companionParty = this.getCompanionParty();

    const hasCompanion = !!this.currentBattle.companionTrainer && companionParty.length > 0;

    const party = hasCompanion ? [...playerParty, ...companionParty] : playerParty;

    // 균형학습장치: 전투 미참여 포켓몬에게 친밀도/전투 EV를
    // 스택당 20% 공유한다. 실제 전투 참여자는 항상 100%를 받는다.
    const expBalanceModifier = this.findActiveModifier(m => m instanceof ExpBalanceModifier) as ExpBalanceModifier;
    const growthShareRate = Math.max(0, Math.min(5, expBalanceModifier?.getStackCount() ?? 0)) / 5;
    const isPracticeBattle = !!(this.currentBattle as any)?.isPracticeBattle;

    if (pokemonDefeated && !isPracticeBattle && participantIds.size > 0) {
      // 동료/플레이어 파티 중복 등록 방지
      const evRecipients = new Map(
        party.filter(pokemon => pokemon && pokemon.hp > 0).map(pokemon => [pokemon.id, pokemon] as const),
      );

      for (const pokemon of evRecipients.values()) {
        const evRate = participantIds.has(pokemon.id) ? 1 : growthShareRate;
        if (evRate <= 0) {
          continue;
        }

        const beforeEvs = [...pokemon.evs];
        const beforeIvs = [...pokemon.ivs];

        // 근면성실은 Pokemon.addEvs()에서 적용하므로 여기서 재곱하지 않는다.
        const diligentMultiplier = pokemon.isPlayer() ? trainerCardManager.getMultiplier("EV_GAIN") : 1;
        console.log("[TRAINER_CARD_DILIGENT_CHECK]", {
          pokemon: pokemon.name,
          pokemonId: pokemon.id,
          diligentMultiplier,
          isPlayer: pokemon.isPlayer(),
          expectedBonusActive: diligentMultiplier !== 1,
        });

        // addEvs handles seeded fractional rounding and the diligent card bonus.
        // EV training consumables use their own path and are not shared.
        pokemon.addEvs(evRate);

        console.log("[HIDDEN_EPIC_EV_GAIN]", {
          pokemon: pokemon.name,
          pokemonId: pokemon.id,
          beforeEvs,
          afterEvs: [...pokemon.evs],
          beforeIvs,
          afterIvs: [...pokemon.ivs],
        });

        void pokemon.updateInfo();
      }
    }

    const expShareModifier = this.findActiveModifier(m => m instanceof ExpShareModifier) as ExpShareModifier;
    const nonFaintedPartyMembers = party.filter(p => p.hp);
    const expPartyMembers = nonFaintedPartyMembers.filter(p => p.level < this.getMaxExpLevel());
    const partyMemberExp: number[] = [];
    // EXP value calculation is based off Pokemon.getExpValue
    if (useWaveIndexMultiplier) {
      expValue = Math.floor((expValue * this.currentBattle.waveIndex) / 5 + 1);
    }

    if (hasCompanion) {
      expValue = Math.floor(expValue * 1.25);
    }
    if ((globalScene.currentBattle as any)?.isPracticeBattle) {
      const result = (globalScene as any).practiceTurnResult;

      if (result) {
        result.expGained += expValue;

        result.expFactors ??= [];

        result.expFactors.push(`기본 경험치 +${expValue}`);

        console.log("[PRACTICE_EXP]", expValue);
      }
    }

    if (participantIds.size > 0) {
      if (
        this.currentBattle.battleType === BattleType.TRAINER
        || this.currentBattle.mysteryEncounter?.encounterMode === MysteryEncounterMode.TRAINER_BATTLE
      ) {
        expValue = Math.floor(expValue * 1.5);
      } else if (this.currentBattle.isBattleMysteryEncounter() && this.currentBattle.mysteryEncounter) {
        expValue = Math.floor(expValue * this.currentBattle.mysteryEncounter.expMultiplier);
      }
      for (const partyMember of nonFaintedPartyMembers) {
        const pId = partyMember.id;
        const participated = participantIds.has(pId);
        if (!participated && pokemonDefeated && !isPracticeBattle && growthShareRate > 0) {
          partyMember.addFriendship(FRIENDSHIP_GAIN_FROM_BATTLE, false, growthShareRate);
        }
        if (participated && pokemonDefeated) {
          partyMember.addFriendship(FRIENDSHIP_GAIN_FROM_BATTLE);
          const machoBraceModifier = partyMember.getHeldItems().find(m => m instanceof PokemonIncrementingStatModifier);
          if (machoBraceModifier && machoBraceModifier.stackCount < machoBraceModifier.getMaxStackCount()) {
            machoBraceModifier.stackCount++;
            this.updateModifiers(true, true);
            partyMember.updateInfo();
          }

          // 2. StackingPowerBoosterModifier 처리
          const powerBoosterModifier = partyMember.getHeldItems().find(m => m instanceof StackingPowerBoosterModifier);
          if (
            powerBoosterModifier
            && powerBoosterModifier.getStackCount() < powerBoosterModifier.getMaxHeldItemCount()
          ) {
            // 스택 수 증가
            powerBoosterModifier.incrementStackCount();

            // battleContext 및 lastUsedMove를 안전하게 확인 후 기술 위력 증가 적용
            if (typeof battleContext !== "undefined" && typeof lastUsedMove !== "undefined" && lastUsedMove) {
              const boostedPower = powerBoosterModifier.applyMovePowerBoost(
                lastUsedMove,
                partyMember,
                lastOpponent || null, // 상대 포켓몬이 없을 경우 null 전달
                lastUsedMove.getBasePower(), // 원래 기술 위력
                battleContext,
              );
              console.log(
                `Power boosted from ${lastUsedMove.getBasePower()} to ${boostedPower} due to ${powerBoosterModifier.getStackCount()} stack(s).`,
              );
            }
          }

          // 1. 돌격조끼 스택 증가 (구애시리즈 아이템에 영향을 주지 않음)
          const assaultVestModifier = partyMember.getHeldItems().find(m => m instanceof PokemonDefensiveStatModifier);
          if (assaultVestModifier && assaultVestModifier.stackCount < assaultVestModifier.getMaxHeldItemCount()) {
            assaultVestModifier.stackCount++;
            console.log(`Assault Vest stack increased to ${assaultVestModifier.stackCount}`);

            // battleContext 및 상대 포켓몬을 안전하게 확인 후 방어력과 특수방어력 증가 적용
            if (typeof battleContext !== "undefined" && typeof lastOpponent !== "undefined" && lastOpponent) {
              // 방어력과 특수방어력 증가
              const affectedStats = [Stat.DEF, Stat.SPDEF];
              affectedStats.forEach(stat => {
                const statHolder = partyMember.getStatHolder(stat);
                if (statHolder) {
                  assaultVestModifier.apply(partyMember, stat, statHolder);
                  console.log(
                    `${stat} boosted by Assault Vest to ${statHolder.value} due to ${assaultVestModifier.stackCount} stack(s).`,
                  );
                }
              });
            }
          }

          // 2. 구애시리즈 아이템들의 스택 독립적으로 증가

          // 구애스카프
          const speedStatModifier = partyMember.getHeldItems().find(m => m instanceof SpeedStatModifier);
          if (speedStatModifier && speedStatModifier.stackCount < speedStatModifier.getMaxHeldItemCount()) {
            speedStatModifier.stackCount++;
            console.log(`Speed stat modifier stack increased to ${speedStatModifier.stackCount}`);
          }

          // 구애안경
          const specialGlassesModifier = partyMember.getHeldItems().find(m => m instanceof SpAtkStatModifier);
          if (
            specialGlassesModifier
            && specialGlassesModifier.stackCount < specialGlassesModifier.getMaxHeldItemCount()
          ) {
            specialGlassesModifier.stackCount++;
            console.log(`Special attack stat modifier stack increased to ${specialGlassesModifier.stackCount}`);
          }

          // 구애머리띠
          const atkStatModifier = partyMember.getHeldItems().find(m => m instanceof AtkStatModifier);
          if (atkStatModifier && atkStatModifier.stackCount < atkStatModifier.getMaxHeldItemCount()) {
            atkStatModifier.stackCount++;
            console.log(`Attack stat modifier stack increased to ${atkStatModifier.stackCount}`);
          }

          // 3. 변경 사항 최종 반영
          this.updateModifiers(true, true);
          partyMember.updateInfo();
        }
        if (!expPartyMembers.includes(partyMember)) {
          continue;
        }
        if (!participated && !expShareModifier) {
          partyMemberExp.push(0);
          continue;
        }
        let expMultiplier = 0;
        if (participated) {
          expMultiplier += 1 / participantIds.size;
        } else if (expShareModifier) {
          expMultiplier += (expShareModifier.getStackCount() * 0.2) / participantIds.size;
        }
        if (partyMember.pokerus) {
          expMultiplier *= 1.5;
        }
        if (Overrides.XP_MULTIPLIER_OVERRIDE !== null) {
          expMultiplier = Overrides.XP_MULTIPLIER_OVERRIDE;
        }
        const beforeExp = Math.floor(expValue * expMultiplier);

        const pokemonExp = new NumberHolder(beforeExp);

        this.applyModifiers(PokemonExpBoosterModifier, true, partyMember, pokemonExp);

        // ========================================
        // 트레이너 노하우 - 육성 전문가
        // 공명 / 명희가 동료라면 아군 전체 EXP 1.3배
        // ========================================
        const activeKnowhowId = companionManager.getActiveKnowhowId();

        if (activeKnowhowId === TrainerKnowhowId.TRAINING_EXPERT) {
          const beforeKnowhowExp = pokemonExp.value;

          pokemonExp.value = Math.floor(pokemonExp.value * 1.3);

          console.log("[TRAINER_KNOWHOW_EXP]", {
            pokemon: partyMember.name,
            knowhowId: activeKnowhowId,
            before: beforeKnowhowExp,
            after: pokemonExp.value,
          });
        }

        const finalExp = Math.floor(pokemonExp.value);

        // ========================================
        // 트레이너 노하우 - 육성 전문가
        // 공명 / 명희의 동료 포켓몬만 경험치 1.3배
        // ========================================

        if ((globalScene.currentBattle as any)?.isPracticeBattle) {
          const result = (globalScene as any).practiceTurnResult;
          if (result) {
            result.expGained += finalExp;
            result.expFactors ??= [];

            result.expFactors.push(
              `${partyMember.getNameToRender?.() ?? partyMember.name} 경험치 ${beforeExp}→${finalExp}`,
            );
          }
        }

        partyMemberExp.push(finalExp);
      }

      for (let pm = 0; pm < expPartyMembers.length; pm++) {
        const exp = partyMemberExp[pm];

        if (exp) {
          const expPokemon = expPartyMembers[pm];

          const companionIndex = companionParty.indexOf(expPokemon);

          const isCompanion = companionIndex >= 0;

          const partyMemberIndex = isCompanion ? companionIndex : playerParty.indexOf(expPokemon);

          this.phaseManager.unshiftPhase(
            expPokemon.isOnField()
              ? this.phaseManager.create("ExpPhase", partyMemberIndex, exp, isCompanion)
              : this.phaseManager.create("ShowPartyExpBarPhase", partyMemberIndex, exp, isCompanion),
          );
        }
      }
    }
  }

  private hasExclusiveSideEvent(waveIndex: number): boolean {
    return mysteryTimeManager.blocksOtherEvents(waveIndex)
      || kecleonShopManager.isTheftChaseWave(waveIndex)
      || (kecleonShopManager.hasShop() && kecleonShopManager.getGeneratedWave() === waveIndex)
      || (monsterHouseManager.isActive() && monsterHouseManager.getWaveIndex() === waveIndex);
  }

  /**
   * Returns if a wave COULD spawn a {@linkcode MysteryEncounter}.
   * Even if returns `true`, does not guarantee that a wave will actually be a ME.
   * That check is made in {@linkcode BattleScene.isWaveMysteryEncounter} instead.
   */
  isMysteryEncounterValidForWave(battleType: BattleType, waveIndex: number): boolean {
    const [lowestMysteryEncounterWave, highestMysteryEncounterWave] = this.gameMode.getMysteryEncounterLegalWaves();
    return (
      this.gameMode.hasMysteryEncounters
      && !this.hasExclusiveSideEvent(waveIndex)
      && battleType === BattleType.WILD
      && !this.gameMode.isBoss(waveIndex)
      && waveIndex % 10 !== 1
      && waveIndex < highestMysteryEncounterWave
      && waveIndex > lowestMysteryEncounterWave
    );
  }

  /**
   * Determines whether a wave should randomly generate a {@linkcode MysteryEncounter}.
   * Currently, the only modes that MEs are allowed in are Classic and Challenge.
   * Additionally, MEs cannot spawn outside of waves 10-180 in those modes
   * @param newBattleType
   * @param waveIndex
   */
  private isWaveMysteryEncounter(newBattleType: BattleType, waveIndex: number): boolean {
    const [lowestMysteryEncounterWave, highestMysteryEncounterWave] = this.gameMode.getMysteryEncounterLegalWaves();
    if (this.isMysteryEncounterValidForWave(newBattleType, waveIndex)) {
      // Base spawn weight is BASE_MYSTERY_ENCOUNTER_SPAWN_WEIGHT/256, and increases by WEIGHT_INCREMENT_ON_SPAWN_MISS/256 for each missed attempt at spawning an encounter on a valid floor
      const sessionEncounterRate = this.mysteryEncounterSaveData.encounterSpawnChance;
      const encounteredEvents = this.mysteryEncounterSaveData.encounteredEvents;

      // If total number of encounters is lower than expected for the run, slightly favor a new encounter spawn (reverse as well)
      // Reduces occurrence of runs with total encounters significantly different from AVERAGE_ENCOUNTERS_PER_RUN_TARGET
      // Favored rate changes can never exceed 50%. So if base rate is 15/256 and favored rate would add 200/256, result will be (15 + 128)/256
      const expectedEncountersByFloor =
        (AVERAGE_ENCOUNTERS_PER_RUN_TARGET / (highestMysteryEncounterWave - lowestMysteryEncounterWave))
        * (waveIndex - lowestMysteryEncounterWave);
      const currentRunDiffFromAvg = expectedEncountersByFloor - encounteredEvents.length;
      const favoredEncounterRate =
        sessionEncounterRate
        + Math.min(currentRunDiffFromAvg * ANTI_VARIANCE_WEIGHT_MODIFIER, MYSTERY_ENCOUNTER_SPAWN_MAX_WEIGHT / 2);

      const successRate = Overrides.MYSTERY_ENCOUNTER_RATE_OVERRIDE ?? favoredEncounterRate;

      // MEs can only spawn 3 or more waves after the previous ME, barring overrides
      const canSpawn =
        encounteredEvents.length === 0 || waveIndex - encounteredEvents[encounteredEvents.length - 1].waveIndex > 3;

      if (canSpawn || Overrides.MYSTERY_ENCOUNTER_RATE_OVERRIDE !== null) {
        let roll = MYSTERY_ENCOUNTER_SPAWN_MAX_WEIGHT;
        // Always rolls the check on the same offset to ensure no RNG changes from reloading session
        this.executeWithSeedOffset(
          () => {
            roll = randSeedInt(MYSTERY_ENCOUNTER_SPAWN_MAX_WEIGHT);
          },
          waveIndex * 3 * 1000,
        );
        return roll < successRate;
      }
    }

    return false;
  }

  /**
   * Loads or generates a mystery encounter
   * @param encounterType used to load session encounter when restarting game, etc.
   * @param canBypass optional boolean to indicate that the request is coming from a function that needs to access a Mystery Encounter outside of gameplay requirements
   * @returns
   */
  getMysteryEncounter(encounterType?: MysteryEncounterType, canBypass?: boolean): MysteryEncounter {
    // Loading override or session encounter
    let encounter: MysteryEncounter | null;
    if (
      Overrides.MYSTERY_ENCOUNTER_OVERRIDE != null
      && allMysteryEncounters.hasOwnProperty(Overrides.MYSTERY_ENCOUNTER_OVERRIDE)
    ) {
      encounter = allMysteryEncounters[Overrides.MYSTERY_ENCOUNTER_OVERRIDE];
      if (canBypass) {
        return encounter;
      }
    } else if (canBypass) {
      encounter = allMysteryEncounters[encounterType ?? -1];
      return encounter;
    } else {
      encounter = encounterType != null ? allMysteryEncounters[encounterType] : null;
    }

    // Check for queued encounters first
    if (
      !encounter
      && this.mysteryEncounterSaveData?.queuedEncounters
      && this.mysteryEncounterSaveData.queuedEncounters.length > 0
    ) {
      let i = 0;
      while (i < this.mysteryEncounterSaveData.queuedEncounters.length && encounter) {
        const candidate = this.mysteryEncounterSaveData.queuedEncounters[i];
        const forcedChance = candidate.spawnPercent;
        if (randSeedInt(100) < forcedChance) {
          encounter = allMysteryEncounters[candidate.type];
        }

        i++;
      }
    }

    if (encounter) {
      encounter = new MysteryEncounter(encounter);
      encounter.populateDialogueTokensFromRequirements();
      return encounter;
    }

    // See Enum values for base tier weights
    const tierWeights = [
      MysteryEncounterTier.COMMON,
      MysteryEncounterTier.GREAT,
      MysteryEncounterTier.ULTRA,
      MysteryEncounterTier.ROGUE,
    ];

    // Adjust tier weights by previously encountered events to lower odds of only Common/Great in run
    // biome-ignore format: biome sucks at formatting this line
    for (const seenEncounterData of this.mysteryEncounterSaveData.encounteredEvents) {
      if (seenEncounterData.tier === MysteryEncounterTier.COMMON) {
        tierWeights[0] = Math.max(0, tierWeights[0] - 6);
      } else if (seenEncounterData.tier === MysteryEncounterTier.GREAT) {
        tierWeights[1] = Math.max(0, tierWeights[1] - 4);
      }
    }

    const totalWeight = tierWeights.reduce((a, b) => a + b);
    const tierValue = randSeedInt(totalWeight);
    const commonThreshold = totalWeight - tierWeights[0];
    const greatThreshold = totalWeight - tierWeights[0] - tierWeights[1];
    const ultraThreshold = totalWeight - tierWeights[0] - tierWeights[1] - tierWeights[2];
    let tier: MysteryEncounterTier | null =
      tierValue >= commonThreshold
        ? MysteryEncounterTier.COMMON
        : tierValue >= greatThreshold
          ? MysteryEncounterTier.GREAT
          : tierValue >= ultraThreshold
            ? MysteryEncounterTier.ULTRA
            : MysteryEncounterTier.ROGUE;

    if (Overrides.MYSTERY_ENCOUNTER_TIER_OVERRIDE != null) {
      tier = Overrides.MYSTERY_ENCOUNTER_TIER_OVERRIDE;
    }

    let availableEncounters: MysteryEncounter[] = [];
    const previousEncounter =
      this.mysteryEncounterSaveData.encounteredEvents.length > 0
        ? this.mysteryEncounterSaveData.encounteredEvents[this.mysteryEncounterSaveData.encounteredEvents.length - 1]
            .type
        : null;
    const disabledEncounters = this.eventManager.getEventMysteryEncountersDisabled();
    const biomeMysteryEncounters =
      mysteryEncountersByBiome.get(this.arena.biomeType)?.filter(enc => !disabledEncounters.includes(enc)) ?? [];
    // Prefer the rolled tier and lower tiers as before. If those are exhausted,
    // consider eligible higher tiers before falling back to the generic encounter.
    const tiers = [
      MysteryEncounterTier.COMMON,
      MysteryEncounterTier.GREAT,
      MysteryEncounterTier.ULTRA,
      MysteryEncounterTier.ROGUE,
    ];
    const tierIndex = tiers.indexOf(tier);
    const searchTiers =
      tierIndex < 0 ? [tier, ...tiers] : [...tiers.slice(0, tierIndex + 1).reverse(), ...tiers.slice(tierIndex + 1)];
    for (const searchTier of searchTiers) {
      availableEncounters = [];
      for (const encounterType of biomeMysteryEncounters) {
        const template = allMysteryEncounters[encounterType];
        if (
          !template
          || this.eventManager.getMysteryEncounterTierForEvent(encounterType, template.encounterTier) !== searchTier
        ) {
          continue;
        }
        if (template.disallowedGameModes?.includes(this.gameMode.modeId)) {
          continue;
        }
        if (template.disallowedChallenges?.some(challenge => this.gameMode.hasChallenge(challenge))) {
          continue;
        }
        // Requirement checks assign Pokemon to the encounter, so never run on the shared template.
        const candidate = new MysteryEncounter(template);
        if (!candidate.meetsRequirements()) {
          continue;
        }
        if (encounterType === previousEncounter) {
          continue;
        }
        if (
          candidate.maxAllowedEncounters > 0
          && this.mysteryEncounterSaveData.encounteredEvents.filter(e => e.type === encounterType).length
            >= candidate.maxAllowedEncounters
        ) {
          continue;
        }
        availableEncounters.push(candidate);
      }
      if (availableEncounters.length > 0) {
        break;
      }
    }

    // Retain the original last-resort encounter, but never hand the shared template to gameplay.
    if (availableEncounters.length === 0) {
      console.log("No Mystery Encounters found, falling back to Mysterious Challengers.", {
        biome: this.arena.biomeType,
        candidates: biomeMysteryEncounters.length,
      });
      const fallback = new MysteryEncounter(allMysteryEncounters[MysteryEncounterType.MYSTERIOUS_CHALLENGERS]);
      fallback.populateDialogueTokensFromRequirements();
      return fallback;
    }
    // TODO: should this use `randSeedItem`?
    encounter = availableEncounters[randSeedInt(availableEncounters.length)];
    // Candidate is already an isolated runtime instance.
    encounter.populateDialogueTokensFromRequirements();
    return encounter;
  }
}
