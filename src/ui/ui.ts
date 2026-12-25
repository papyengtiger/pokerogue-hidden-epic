import { globalScene } from "#app/global-scene";
import type { Button } from "#enums/buttons";
import { Device } from "#enums/devices";
import { PlayerGender } from "#enums/player-gender";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { AchvBar } from "#ui/achv-bar";
import { AchvsUiHandler } from "#ui/achvs-ui-handler";
import { AttendanceUiHandler } from "#ui/attendance-ui-handler";
import { AutoCompleteUiHandler } from "#ui/autocomplete-ui-handler";
import { AwaitableUiHandler } from "#ui/awaitable-ui-handler";
import { BallUiHandler } from "#ui/ball-ui-handler";
import { BankAmountFormUiHandler } from "#ui/bank-amount-form-ui-handler";
import { BattleMessageUiHandler } from "#ui/battle-message-ui-handler";
import { BerryPlanterUiHandler } from "#ui/berry-planter-ui-handler";
import type { BgmBar } from "#ui/bgm-bar";
import { GameChallengesUiHandler } from "#ui/challenges-select-ui-handler";
import { ChangePasswordFormUiHandler } from "#ui/change-password-form-ui-handler";
import { CommandUiHandler } from "#ui/command-ui-handler";
import { ConfirmUiHandler } from "#ui/confirm-ui-handler";
import { CouponUiHandler } from "#ui/coupon-ui-handler";
import { CraftingUiHandler } from "#ui/crafting-ui-handler";
import { EggGachaUiHandler } from "#ui/egg-gacha-ui-handler";
import { EggHatchSceneUiHandler } from "#ui/egg-hatch-scene-ui-handler";
import { EggListUiHandler } from "#ui/egg-list-ui-handler";
import { EggSummaryUiHandler } from "#ui/egg-summary-ui-handler";
import { EvolutionSceneUiHandler } from "#ui/evolution-scene-ui-handler";
import { FieldStatusPanel } from "#ui/field-status-panel";
import { FightUiHandler } from "#ui/fight-ui-handler";
import { GameStatsUiHandler } from "#ui/game-stats-ui-handler";
import { GamepadBindingUiHandler } from "#ui/gamepad-binding-ui-handler";
import { KecleonShopUiHandler } from "#ui/kecleon-shop-ui-handler";
import { KeyboardBindingUiHandler } from "#ui/keyboard-binding-ui-handler";
import { LoadingModalUiHandler } from "#ui/loading-modal-ui-handler";
import { LoginFormUiHandler } from "#ui/login-form-ui-handler";
import { LoginOrRegisterUiHandler } from "#ui/login-or-register-ui-handler";
import { MenuUiHandler } from "#ui/menu-ui-handler";
import { MessageUiHandler } from "#ui/message-ui-handler";
import { ModifierSelectUiHandler } from "#ui/modifier-select-ui-handler";
import { MysteryEncounterUiHandler } from "#ui/mystery-encounter-ui-handler";
import { NavigationManager } from "#ui/navigation-menu";
import { OptionSelectUiHandler } from "#ui/option-select-ui-handler";
import { PartyUiHandler } from "#ui/party-ui-handler";
import { PokedexPageUiHandler } from "#ui/pokedex-page-ui-handler";
import { PokedexScanUiHandler } from "#ui/pokedex-scan-ui-handler";
import { PokedexUiHandler } from "#ui/pokedex-ui-handler";
import { PracticeAbilityFormUiHandler } from "#ui/practice-ability-form-ui-handler";
import { PracticeLevelFormUiHandler } from "#ui/practice-level-form-ui-handler";
import { PracticeMoveFormUiHandler } from "#ui/practice-move-form-ui-handler";
import { PracticePresetSlotSelectUiHandler } from "#ui/practice-preset-slot-select-ui-handler";
import { PracticeRentalModifierSelectUiHandler } from "#ui/practice-rental-modifier-select-ui-handler";
import { PracticeStatFormUiHandler } from "#ui/practice-stat-form-ui-handler";
import { PracticeTypeFormUiHandler } from "#ui/practice-type-form-ui-handler";
import { RegistrationFormUiHandler } from "#ui/registration-form-ui-handler";
import { RenameFormUiHandler } from "#ui/rename-form-ui-handler";
import { RogueMineUiHandler } from "#ui/rogue-mine-ui-handler";
import { RogueShopUiHandler } from "#ui/rogue-shop-ui-handler";
import { RotomDexUiHandler } from "#ui/rotom-dex-ui-handler";
import { RunHistoryUiHandler } from "#ui/run-history-ui-handler";
import { RunInfoUiHandler } from "#ui/run-info-ui-handler";
import { SaveSlotSelectUiHandler } from "#ui/save-slot-select-ui-handler";
import { SavingIconContainer } from "#ui/saving-icon-handler";
import { SessionReloadModalUiHandler } from "#ui/session-reload-modal-ui-handler";
import { SettingsAudioUiHandler } from "#ui/settings-audio-ui-handler";
import { SettingsDisplayUiHandler } from "#ui/settings-display-ui-handler";
import { SettingsGamepadUiHandler } from "#ui/settings-gamepad-ui-handler";
import { SettingsKeyboardUiHandler } from "#ui/settings-keyboard-ui-handler";
import { SettingsUiHandler } from "#ui/settings-ui-handler";
import { StarterPracticeMoveFormUiHandler } from "#ui/starter-practice-move-form-ui-handler";
import { StarterSelectUiHandler } from "#ui/starter-select-ui-handler";
import { SummaryUiHandler } from "#ui/summary-ui-handler";
import { TargetSelectUiHandler } from "#ui/target-select-ui-handler";
import { TestDialogueUiHandler } from "#ui/test-dialogue-ui-handler";
import { addTextObject } from "#ui/text";
import { TitleUiHandler } from "#ui/title-ui-handler";
import { TrainerCardUiHandler } from "#ui/trainer-card-ui-handler";
import type { UiHandler } from "#ui/ui-handler";
import { addWindow } from "#ui/ui-theme";
import { UnavailableModalUiHandler } from "#ui/unavailable-modal-ui-handler";
import { executeIf } from "#utils/common";
import i18next from "i18next";
import { AdminUiHandler } from "./handlers/admin-ui-handler";
import { RenameRunFormUiHandler } from "./handlers/rename-run-ui-handler";

const transitionModes = [
  UiMode.SAVE_SLOT,
  UiMode.PARTY,
  UiMode.SUMMARY,
  UiMode.STARTER_SELECT,
  UiMode.EVOLUTION_SCENE,
  UiMode.EGG_HATCH_SCENE,
  UiMode.EGG_LIST,
  UiMode.EGG_GACHA,
  UiMode.POKEDEX,
  UiMode.POKEDEX_PAGE,
  UiMode.CHALLENGE_SELECT,
  UiMode.RUN_HISTORY,
  UiMode.ROGUE_SHOP,
];

const noTransitionModes = [
  UiMode.TITLE,
  UiMode.CONFIRM,
  UiMode.OPTION_SELECT,
  UiMode.MENU,
  UiMode.MENU_OPTION_SELECT,
  UiMode.GAMEPAD_BINDING,
  UiMode.KECLEON_SHOP,
  UiMode.KEYBOARD_BINDING,
  UiMode.SETTINGS,
  UiMode.SETTINGS_AUDIO,
  UiMode.SETTINGS_DISPLAY,
  UiMode.SETTINGS_GAMEPAD,
  UiMode.SETTINGS_KEYBOARD,
  UiMode.ACHIEVEMENTS,
  UiMode.GAME_STATS,
  UiMode.POKEDEX_SCAN,
  UiMode.LOGIN_FORM,
  UiMode.REGISTRATION_FORM,
  UiMode.LOADING,
  UiMode.SESSION_RELOAD,
  UiMode.UNAVAILABLE,
  UiMode.RENAME_POKEMON,
  UiMode.RENAME_RUN,
  UiMode.TEST_DIALOGUE,
  UiMode.AUTO_COMPLETE,
  UiMode.ADMIN,
  UiMode.MYSTERY_ENCOUNTER,
  UiMode.RUN_INFO,
  UiMode.CHANGE_PASSWORD_FORM,
  UiMode.ROGUE_SHOP,
  UiMode.BANK_AMOUNT_FORM,
  UiMode.PRACTICE_LEVEL_FORM,
  UiMode.PRACTICE_STAT_FORM,
  UiMode.PRACTICE_TYPE_FORM,
  UiMode.PRACTICE_ABILITY_FORM,
  UiMode.PRACTICE_MOVE_FORM,
  UiMode.PRACTICE_RENTAL_MODIFIER_SELECT,
  UiMode.STARTER_PRACTICE_MOVE_FORM,
  UiMode.PRACTICE_PRESET_SLOT,
  UiMode.ROTOM_DEX,
  UiMode.COUPON,
  UiMode.BERRY_PLANTER,
  UiMode.CRAFTING,
  UiMode.TRAINER_CARD,
];

export class UI extends Phaser.GameObjects.Container {
  private fieldStatusPanel?: FieldStatusPanel;
  private fieldStatusInfoHeld = false;
  private mode: UiMode;
  private modeChain: UiMode[];
  public handlers: UiHandler[];
  private overlay: Phaser.GameObjects.Rectangle;
  public achvBar: AchvBar;
  public bgmBar: BgmBar;
  public savingIcon: SavingIconContainer;

  private tooltipContainer: Phaser.GameObjects.Container;
  private tooltipBg: Phaser.GameObjects.NineSlice;
  private tooltipTitle: Phaser.GameObjects.Text;
  private tooltipContent: Phaser.GameObjects.Text;

  private overlayActive: boolean;
  private overlayFade?: {
    direction: "in" | "out";
    promise: Promise<void>;
    resolve: () => void;
  };
  private modeChangeVersion = 0;
  private pendingModeChange = false;
  private modeOwnsFade = false;

  constructor() {
    super(globalScene, 0, globalScene.scaledCanvas.height);

    this.mode = UiMode.MESSAGE;
    this.modeChain = [];
    this.handlers = [
      new BattleMessageUiHandler(),
      new TitleUiHandler(),
      new CommandUiHandler(),
      new FightUiHandler(),
      new BallUiHandler(),
      new TargetSelectUiHandler(),
      new ModifierSelectUiHandler(),
      new SaveSlotSelectUiHandler(),
      new PartyUiHandler(),
      new SummaryUiHandler(),
      new StarterSelectUiHandler(),
      new EvolutionSceneUiHandler(),
      new EggHatchSceneUiHandler(),
      new EggSummaryUiHandler(),
      new ConfirmUiHandler(),
      new OptionSelectUiHandler(),
      new MenuUiHandler(),
      new OptionSelectUiHandler(UiMode.MENU_OPTION_SELECT),
      // settings
      new SettingsUiHandler(),
      new SettingsDisplayUiHandler(),
      new SettingsAudioUiHandler(),
      new SettingsGamepadUiHandler(),
      new GamepadBindingUiHandler(),
      new SettingsKeyboardUiHandler(),
      new KeyboardBindingUiHandler(),
      new AchvsUiHandler(),
      new GameStatsUiHandler(),
      new EggListUiHandler(),
      new EggGachaUiHandler(),
      new PokedexUiHandler(),
      new PokedexScanUiHandler(UiMode.TEST_DIALOGUE),
      new PokedexPageUiHandler(),
      new LoginOrRegisterUiHandler(),
      new LoginFormUiHandler(),
      new RegistrationFormUiHandler(),
      new LoadingModalUiHandler(),
      new SessionReloadModalUiHandler(),
      new UnavailableModalUiHandler(),
      new GameChallengesUiHandler(),
      new RenameFormUiHandler(),
      new RenameRunFormUiHandler(),
      new RunHistoryUiHandler(),
      new RunInfoUiHandler(),
      new TestDialogueUiHandler(UiMode.TEST_DIALOGUE),
      new AutoCompleteUiHandler(),
      new AdminUiHandler(),
      new MysteryEncounterUiHandler(),
      new ChangePasswordFormUiHandler(),
      new RogueShopUiHandler(),
      new BankAmountFormUiHandler(),
      new PracticeLevelFormUiHandler(),
      new PracticeStatFormUiHandler(),
      new PracticeTypeFormUiHandler(),
      new PracticeAbilityFormUiHandler(),
      new PracticeMoveFormUiHandler(),
      new PracticeRentalModifierSelectUiHandler(),
      new StarterPracticeMoveFormUiHandler(),
    ];

    this.handlers[UiMode.PRACTICE_PRESET_SLOT] = new PracticePresetSlotSelectUiHandler();

    this.handlers[UiMode.ROTOM_DEX] = new RotomDexUiHandler();

    this.handlers[UiMode.ATTENDANCE] = new AttendanceUiHandler();

    this.handlers[UiMode.KECLEON_SHOP] = new KecleonShopUiHandler();

    this.handlers[UiMode.COUPON] = new CouponUiHandler();

    this.handlers[UiMode.BERRY_PLANTER] = new BerryPlanterUiHandler();

    this.handlers[UiMode.CRAFTING] = new CraftingUiHandler();

    this.handlers[UiMode.ROGUE_MINE] = new RogueMineUiHandler();

    this.handlers[UiMode.TRAINER_CARD] = new TrainerCardUiHandler();
  }

  setup(): void {
    this.setName(`ui-${UiMode[this.mode]}`);
    for (const handler of this.handlers) {
      handler.setup();
    }
    this.fieldStatusPanel = new FieldStatusPanel();
    this.add(this.fieldStatusPanel);

    this.overlay = globalScene.add.rectangle(0, 0, globalScene.scaledCanvas.width, globalScene.scaledCanvas.height, 0);
    this.overlay.setName("rect-ui-overlay");
    this.overlay.setOrigin(0, 0);
    globalScene.uiContainer.add(this.overlay);
    this.overlay.setVisible(false);
    this.setupTooltip();

    this.achvBar = new AchvBar();
    this.achvBar.setup();

    globalScene.uiContainer.add(this.achvBar);

    this.savingIcon = new SavingIconContainer();
    this.savingIcon.setup();

    globalScene.uiContainer.add(this.savingIcon);
  }

  private setupTooltip() {
    this.tooltipContainer = globalScene.add.container(0, 0);
    this.tooltipContainer.setName("tooltip");
    this.tooltipContainer.setVisible(false);

    this.tooltipBg = addWindow(0, 0, 128, 31);
    this.tooltipBg.setName("window-tooltip-bg");
    this.tooltipBg.setOrigin(0, 0);

    this.tooltipTitle = addTextObject(64, 4, "", TextStyle.TOOLTIP_TITLE);
    this.tooltipTitle.setName("text-tooltip-title");
    this.tooltipTitle.setOrigin(0.5, 0);

    this.tooltipContent = addTextObject(6, 16, "", TextStyle.TOOLTIP_CONTENT);
    this.tooltipContent.setName("text-tooltip-content");
    this.tooltipContent.setWordWrapWidth(850);

    this.tooltipContainer.add(this.tooltipBg);
    this.tooltipContainer.add(this.tooltipTitle);
    this.tooltipContainer.add(this.tooltipContent);

    globalScene.uiContainer.add(this.tooltipContainer);
  }

  getHandler<H extends UiHandler = UiHandler>(): H {
    return this.handlers[this.mode] as H;
  }

  getMessageHandler(): BattleMessageUiHandler {
    return this.handlers[UiMode.MESSAGE] as BattleMessageUiHandler;
  }

  processInfoButton(pressed: boolean) {
    // The expanded arena flyout keeps its original behavior. Hide the compact
    // readout while the info key is held so the two displays do not overlap.
    if (!pressed) {
      this.fieldStatusInfoHeld = false;
    }
    if (this.overlayActive || this.pendingModeChange) {
      return false;
    }

    if ([UiMode.CONFIRM, UiMode.COMMAND, UiMode.FIGHT, UiMode.MESSAGE, UiMode.TARGET_SELECT].includes(this.mode)) {
      this.fieldStatusInfoHeld = pressed;
      globalScene?.processInfoButton(pressed);
      return true;
    }
    this.fieldStatusInfoHeld = false;
    globalScene?.processInfoButton(false);
    return true;
  }

  /**
   * Process a player input of a button (delivering it to the current UI handler for processing)
   * @param button The {@linkcode Button} being inputted
   * @returns true if the input attempt succeeds
   */
  processInput(button: Button): boolean {
    if (this.overlayActive || this.pendingModeChange) {
      return false;
    }

    const handler = this.getHandler();

    if (handler instanceof AwaitableUiHandler && handler.tutorialActive) {
      return handler.processTutorialInput(button);
    }

    return handler.processInput(button);
  }

  showTextPromise(text: string, callbackDelay = 0, prompt = true, promptDelay?: number | null): Promise<void> {
    return new Promise<void>(resolve => {
      this.showText(text ?? "", null, () => resolve(), callbackDelay, prompt, promptDelay);
    });
  }

  showText(
    text: string,
    delay?: number | null,
    callback?: (() => void) | null,
    callbackDelay?: number | null,
    prompt?: boolean | null,
    promptDelay?: number | null,
  ): void {
    const pokename: string[] = [];
    const repname = ["#POKEMON1", "#POKEMON2"];
    for (let p = 0; p < globalScene.getPlayerField().length; p++) {
      pokename.push(globalScene.getPlayerField()[p].getNameToRender());
      text = text.split(pokename[p]).join(repname[p]);
    }
    if (prompt && text.indexOf("$") > -1) {
      const messagePages = text.split(/\$/g).map(m => m.trim());
      // biome-ignore lint/complexity/useOptionalChain: optional chain would change this to be null instead of undefined.
      let showMessageAndCallback = () => callback && callback();
      for (let p = messagePages.length - 1; p >= 0; p--) {
        const originalFunc = showMessageAndCallback;
        messagePages[p] = messagePages[p].split(repname[0]).join(pokename[0]);
        messagePages[p] = messagePages[p].split(repname[1]).join(pokename[1]);
        showMessageAndCallback = () => this.showText(messagePages[p], null, originalFunc, null, true);
      }
      showMessageAndCallback();
    } else {
      const handler = this.getHandler();
      for (let p = 0; p < globalScene.getPlayerField().length; p++) {
        text = text.split(repname[p]).join(pokename[p]);
      }
      if (handler instanceof MessageUiHandler) {
        (handler as MessageUiHandler).showText(text, delay, callback, callbackDelay, prompt, promptDelay);
      } else {
        this.getMessageHandler().showText(text, delay, callback, callbackDelay, prompt, promptDelay);
      }
    }
  }

  showDialogue(
    keyOrText: string,
    name: string | undefined,
    delay: number | null = 0,
    callback: () => void,
    callbackDelay?: number,
    promptDelay?: number,
  ): void {
    // Get localized dialogue (if available)
    let hasi18n = false;
    let text = keyOrText;
    const genderIndex = globalScene.gameData.gender ?? PlayerGender.UNSET;
    const genderStr = PlayerGender[genderIndex].toLowerCase();

    if (i18next.exists(keyOrText)) {
      const i18nKey = keyOrText;
      hasi18n = true;

      text = i18next.t(i18nKey, { context: genderStr }); // override text with translation

      // Skip dialogue if the player has enabled the option and the dialogue has been already seen
      if (this.shouldSkipDialogue(i18nKey)) {
        console.log(`Dialogue ${i18nKey} skipped`);
        callback();
        return;
      }
    }
    let showMessageAndCallback = () => {
      hasi18n && globalScene.gameData.saveSeenDialogue(keyOrText);
      callback();
    };
    if (text.indexOf("$") > -1) {
      const messagePages = text.split(/\$/g).map(m => m.trim());
      for (let p = messagePages.length - 1; p >= 0; p--) {
        const originalFunc = showMessageAndCallback;
        showMessageAndCallback = () => this.showDialogue(messagePages[p], name, null, originalFunc);
      }
      showMessageAndCallback();
    } else {
      const handler = this.getHandler();
      if (handler instanceof MessageUiHandler) {
        (handler as MessageUiHandler).showDialogue(
          text,
          name,
          delay,
          showMessageAndCallback,
          callbackDelay,
          true,
          promptDelay,
        );
      } else {
        this.getMessageHandler().showDialogue(
          text,
          name,
          delay,
          showMessageAndCallback,
          callbackDelay,
          true,
          promptDelay,
        );
      }
    }
  }

  shouldSkipDialogue(i18nKey: string): boolean {
    if (
      i18next.exists(i18nKey)
      && globalScene.skipSeenDialogues
      && globalScene.gameData.getSeenDialogues()[i18nKey] === true
    ) {
      return true;
    }
    return false;
  }

  getTooltip(): { visible: boolean; title: string; content: string } {
    return {
      visible: this.tooltipContainer.visible,
      title: this.tooltipTitle.text,
      content: this.tooltipContent.text,
    };
  }

  showTooltip(title: string, content: string, overlap?: boolean): void {
    this.tooltipContainer.setVisible(true);
    this.editTooltip(title, content);
    if (overlap) {
      globalScene.uiContainer.moveAbove(this.tooltipContainer, this);
    } else {
      globalScene.uiContainer.moveBelow(this.tooltipContainer, this);
    }
  }

  editTooltip(title: string, content: string): void {
    this.tooltipTitle.setText(title || "");
    const wrappedContent = this.tooltipContent.runWordWrap(content);
    this.tooltipContent.setText(wrappedContent);
    this.tooltipContent.y = title ? 16 : 4;
    this.tooltipBg.width = Math.min(
      Math.max(this.tooltipTitle.displayWidth, this.tooltipContent.displayWidth) + 12,
      838,
    );
    this.tooltipBg.height = (title ? 31 : 19) + 10.5 * (wrappedContent.split("\n").length - 1);
    this.tooltipTitle.x = this.tooltipBg.width / 2;
  }

  hideTooltip(): void {
    this.tooltipContainer.setVisible(false);
    this.tooltipTitle.clearTint();
  }

  update(): void {
    const fieldStatusMode = [UiMode.COMMAND, UiMode.FIGHT, UiMode.TARGET_SELECT, UiMode.MESSAGE].includes(this.mode);
    if (!fieldStatusMode) {
      this.fieldStatusInfoHeld = false;
    }
    this.fieldStatusPanel?.refresh(
      fieldStatusMode
        && !this.overlayActive
        && !this.pendingModeChange
        && !this.fieldStatusInfoHeld
        && globalScene.showArenaFlyout
        && !!globalScene.currentBattle
        && !!globalScene.field?.visible
        && globalScene.getPlayerField().some(pokemon => pokemon?.isOnField())
        && globalScene.getEnemyField().some(pokemon => pokemon?.isOnField()),
    );

    if (this.tooltipContainer.visible) {
      const isTouch = globalScene.inputMethod === "touch";
      const pointerX = globalScene.game.input.activePointer.x;
      const pointerY = globalScene.game.input.activePointer.y;
      const tooltipWidth = this.tooltipBg.width;
      const tooltipHeight = this.tooltipBg.height;
      const padding = 2;

      // Default placement is top left corner of the screen on mobile. Otherwise below the cursor, to the right
      let x = isTouch ? padding : pointerX / 6 + padding;
      let y = isTouch ? padding : pointerY / 6 + padding;

      if (isTouch) {
        // If we are in the top left quadrant on mobile, move the tooltip to the top right corner
        if (pointerX <= globalScene.game.canvas.width / 2 && pointerY <= globalScene.game.canvas.height / 2) {
          x = globalScene.scaledCanvas.width - tooltipWidth - padding;
        }
      } else {
        // If the tooltip would go offscreen on the right, or is close to it, move to the left of the cursor
        if (x + tooltipWidth + padding > globalScene.scaledCanvas.width) {
          x = Math.max(padding, pointerX / 6 - tooltipWidth - padding);
        }
        // If the tooltip would go offscreen at the bottom, or is close to it, move above the cursor
        if (y + tooltipHeight + padding > globalScene.scaledCanvas.height) {
          y = Math.max(padding, pointerY / 6 - tooltipHeight - padding);
        }
      }

      this.tooltipContainer.setPosition(x, y);
    }
  }

  clearText(): void {
    const handler = this.getHandler();
    if (handler instanceof MessageUiHandler) {
      (handler as MessageUiHandler).clearText();
    } else {
      this.getMessageHandler().clearText();
    }
  }

  setCursor(cursor: number): boolean {
    const changed = this.getHandler().setCursor(cursor);
    if (changed) {
      this.playSelect();
    }

    return changed;
  }

  playSelect(): void {
    globalScene.playSound("ui/select");
  }

  playError(): void {
    globalScene.playSound("ui/error");
  }

  fadeOut(duration: number): Promise<void> {
    return this.fadeOverlay("out", duration);
  }

  fadeIn(duration: number): Promise<void> {
    return this.fadeOverlay("in", duration);
  }

  private fadeOverlay(direction: "in" | "out", duration: number): Promise<void> {
    const previous = this.overlayFade;
    if (previous?.direction === direction) {
      return previous.promise;
    }
    if (!previous && (direction === "out" ? this.overlayActive : !this.overlayActive)) {
      return Promise.resolve();
    }

    // A newer fade owns the rectangle. A stopped tween must never hide it
    // or unblock input from a newer transition.
    this.overlayFade = undefined;
    if (previous) {
      globalScene.tweens.killTweensOf(this.overlay);
      previous.resolve();
    }
    if (!this.overlayActive && direction === "out") {
      this.overlay.setAlpha(0);
    }
    this.overlayActive = true;
    this.overlay.setVisible(true);

    let resolveFade!: () => void;
    const promise = new Promise<void>(resolve => {
      resolveFade = resolve;
    });
    const fade = { direction, promise, resolve: resolveFade };
    this.overlayFade = fade;
    globalScene.tweens.add({
      targets: this.overlay,
      alpha: direction === "out" ? 1 : 0,
      duration,
      ease: direction === "out" ? "Sine.easeOut" : "Sine.easeIn",
      onComplete: () => {
        if (this.overlayFade !== fade) {
          return;
        }
        this.overlayFade = undefined;
        if (direction === "in") {
          this.overlayActive = false;
          this.overlay.setVisible(false);
        }
        resolveFade();
      },
    });
    return promise;
  }

  /** Lets an option handler detect a transition requested by its callback,
   * even if the destination will not be displayed until after a fade. */
  getModeChangeVersion(): number {
    return this.modeChangeVersion;
  }

  private runModeChange<T>(animate: boolean, apply: () => T, cancelled: T): Promise<T> {
    const version = ++this.modeChangeVersion;
    this.pendingModeChange = animate;
    if (animate) {
      this.modeOwnsFade = true;
    }
    const isCurrent = () => this.modeChangeVersion === version;
    return new Promise<T>((resolve, reject) => {
      const commit = () => {
        if (!isCurrent()) {
          resolve(cancelled);
          return;
        }
        try {
          const result = apply();
          resolve(result);
        } catch (error) {
          reject(error);
        } finally {
          // show()/clear() can request another transition synchronously.
          // Do not hide that transition's overlay from an older callback.
          if (isCurrent()) {
            this.pendingModeChange = false;
            if (this.modeOwnsFade) {
              this.modeOwnsFade = false;
              void this.fadeIn(250);
            }
          }
        }
      };
      if (!animate) {
        commit();
        return;
      }
      void this.fadeOut(250).then(() => {
        if (!isCurrent()) {
          resolve(cancelled);
          return;
        }
        globalScene.time.delayedCall(100, commit);
      });
    });
  }

  private setModeInternal(
    mode: UiMode,
    clear: boolean,
    forceTransition: boolean,
    chainMode: boolean,
    args: any[],
  ): Promise<void> {
    if (this.mode === mode && !forceTransition && !this.pendingModeChange) {
      return Promise.resolve();
    }
    const animate = (this.mode !== mode || forceTransition) && (
      (!chainMode
        && (transitionModes.includes(this.mode) || transitionModes.includes(mode))
        && !noTransitionModes.includes(this.mode)
        && !noTransitionModes.includes(mode))
      || (chainMode && !noTransitionModes.includes(mode))
    );

    return this.runModeChange(animate, () => {
      if (this.mode === mode) {
        return;
      }
      if (clear) {
        this.getHandler().clear();
      }
      if (chainMode && !clear) {
        // UiMode.MESSAGE is 0 and is a valid overlay parent.
        this.modeChain.push(this.mode);
        globalScene.updateGameInfo();
      }
      this.mode = mode;
      const touchControls = document?.getElementById("touchControls");
      if (touchControls) {
        touchControls.dataset.uiMode = UiMode[mode];
      }
      this.getHandler().show(args);
    }, undefined);
  }

  getMode(): UiMode {
    return this.mode;
  }

  setMode(mode: UiMode, ...args: any[]): Promise<void> {
    return this.setModeInternal(mode, true, false, false, args);
  }

  setModeForceTransition(mode: UiMode, ...args: any[]): Promise<void> {
    return this.setModeInternal(mode, true, true, false, args);
  }

  setModeWithoutClear(mode: UiMode, ...args: any[]): Promise<void> {
    return this.setModeInternal(mode, false, false, false, args);
  }

  setOverlayMode(mode: UiMode, ...args: any[]): Promise<void> {
    return this.setModeInternal(mode, false, false, true, args);
  }

  resetModeChain(): void {
    this.modeChain = [];
    globalScene.updateGameInfo();
  }

  revertMode(): Promise<boolean> {
    // An option's callback may already have requested a new mode or a
    // revert. Never let a second delayed pop close that incoming screen.
    if (!this.modeChain.length || this.pendingModeChange) {
      return Promise.resolve(false);
    }

    const lastMode = this.mode;
    const parentMode = this.modeChain.at(-1);
    if (parentMode === undefined) {
      return Promise.resolve(false);
    }
    const chain = this.modeChain;
    const depth = chain.length;
    return this.runModeChange(!noTransitionModes.includes(lastMode), () => {
      if (this.mode !== lastMode || this.modeChain !== chain || chain.length !== depth || chain.at(-1) !== parentMode) {
        return false;
      }
      this.getHandler().clear();
      chain.pop();
      this.mode = parentMode;
      globalScene.updateGameInfo();
      const touchControls = document.getElementById("touchControls");
      if (touchControls) {
        touchControls.dataset.uiMode = UiMode[this.mode];
      }
      return true;
    }, false);
  }

  revertModes(): Promise<void> {
    return new Promise<void>(resolve => {
      if (this?.modeChain?.length === 0) {
        return resolve();
      }

      this.revertMode().then(success => executeIf(success, () => this.revertModes()).then(() => resolve()));
    });
  }

  public getModeChain(): UiMode[] {
    return this.modeChain;
  }

  /**
   * getGamepadType - returns the type of gamepad being used
   * inputMethod could be "keyboard" or "touch" or "gamepad"
   * if inputMethod is "keyboard" or "touch", then the inputMethod is returned
   * if inputMethod is "gamepad", then the gamepad type is returned it could be "xbox" or "dualshock"
   * @returns gamepad type
   */
  public getGamepadType(): string {
    if (globalScene.inputMethod === "gamepad") {
      return globalScene.inputController.getConfig(globalScene.inputController.selectedDevice[Device.GAMEPAD]).padType;
    }
    return globalScene.inputMethod;
  }

  /**
   * Attempts to free memory held by UI handlers
   * and clears menus from {@linkcode NavigationManager} to prepare for reset
   */
  public freeUIData(): void {
    this.fieldStatusPanel?.destroy();
    this.fieldStatusPanel = undefined;
    this.handlers.forEach(h => h.destroy());
    this.handlers = [];
    NavigationManager.getInstance().clearNavigationMenus();
  }
}
