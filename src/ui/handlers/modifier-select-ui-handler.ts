import { globalScene } from "#app/global-scene";
import Overrides from "#app/overrides";
import { handleTutorial, Tutorial } from "#app/tutorial";
import { allMoves } from "#data/data-lists";
import { getPokeballAtlasKey } from "#data/pokeball";
import { isTrapShopBanned } from "#data/trap/trap-seal-state";
import { Button } from "#enums/buttons";
import type { PokeballType } from "#enums/pokeball";
import { ShopCursorTarget } from "#enums/shop-cursor-target";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { HealShopCostModifier, LockModifierTiersModifier, PokemonHeldItemModifier } from "#modifiers/modifier";
import type { ModifierType, ModifierTypeOption } from "#modifiers/modifier-type";
import { getPlayerShopModifierTypeOptionsForWave, TmModifierType } from "#modifiers/modifier-type";
import type { ModifierSelectCallback, SelectModifierPhase } from "#phases/select-modifier-phase";
import { registerEndlessAutoAction } from "#system/endless-auto-play";
import { AwaitableUiHandler } from "#ui/awaitable-ui-handler";
import { MoveInfoOverlay } from "#ui/move-info-overlay";
import { addTextObject, getModifierTierTextTint, getTextColor, getTextStyleOptions } from "#ui/text";
import { addWindow } from "#ui/ui-theme";
import { formatMoney, NumberHolder } from "#utils/common";
import i18next from "i18next";
import Phaser from "phaser";

export const SHOP_OPTIONS_ROW_LIMIT = 7;
const SINGLE_SHOP_ROW_YOFFSET = 12;
const DOUBLE_SHOP_ROW_YOFFSET = 24;
const OPTION_BUTTON_YPOSITION = -62;

export class ModifierSelectUiHandler extends AwaitableUiHandler {
  private modifierContainer: Phaser.GameObjects.Container;
  private rerollButtonContainer: Phaser.GameObjects.Container;
  private lockRarityButtonContainer: Phaser.GameObjects.Container;
  private transferButtonContainer: Phaser.GameObjects.Container;
  private checkButtonContainer: Phaser.GameObjects.Container;
  private continueButtonContainer: Phaser.GameObjects.Container;
  private rerollCostText: Phaser.GameObjects.Text;
  private lockRarityButtonText: Phaser.GameObjects.Text;
  private moveInfoOverlay: MoveInfoOverlay;
  private moveInfoOverlayActive = false;
  declare protected onActionInput: ModifierSelectCallback | null;

  private rowCursor = 0;
  private player: boolean;
  /**
   * If reroll cost is negative, it is assumed there are 0 items in the shop.
   * It will cause reroll button to be disabled, and a "Continue" button to show in the place of shop items
   */
  private rerollCost: number;
  private transferButtonWidth: number;
  private checkButtonWidth: number;
  private bankButtonWidth: number;

  public options: ModifierOption[];
  public shopOptionsRows: ModifierOption[][];

  private cursorObj: Phaser.GameObjects.Image | null;
  private bankButtonContainer: Phaser.GameObjects.Container;

  private storeButtonContainer: Phaser.GameObjects.Container;
  private storeButtonWidth: number;
  private lastRewardCursor = 0;
  private presentationId = 0;
  private presentationReady = false;
  private presentationCallback: ModifierSelectCallback | null = null;

  /** Separate item label above the battle message window, not the dialogue speaker label. */
  private selectedItemHeader: Phaser.GameObjects.Container;
  private selectedItemHeaderBg: Phaser.GameObjects.NineSlice;
  private selectedItemHeaderIcon: Phaser.GameObjects.Sprite;
  private selectedItemHeaderText: Phaser.GameObjects.Text;
  private selectedItemHeaderScaleX = 1;
  private selectedItemHeaderScaleY = 1;
  private hasSelectedItemHeader = false;

  private syncSelectedItemHeader = (): void => {
    const visible =
      this.hasSelectedItemHeader
      && this.active
      && this.awaitingActionInput
      && this.getUi().getMode() === UiMode.MODIFIER_SELECT;
    if (this.selectedItemHeader.visible !== visible) {
      this.selectedItemHeader.setVisible(visible);
    }
  };

  constructor() {
    super(UiMode.MODIFIER_SELECT);

    this.options = [];
    this.shopOptionsRows = [];
  }

  setup() {
    const ui = this.getUi();

    this.modifierContainer = globalScene.add.container(0, 0);
    ui.add(this.modifierContainer);

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const styleOptions = getTextStyleOptions(TextStyle.PARTY).styleOptions;

    if (context) {
      context.font = styleOptions.fontSize + "px " + styleOptions.fontFamily;
      this.transferButtonWidth = context.measureText(i18next.t("modifierSelectUiHandler:manageItems")).width;
      this.bankButtonWidth = context.measureText(i18next.t("modifierSelectUiHandler:bank")).width;
      this.checkButtonWidth = context.measureText(i18next.t("modifierSelectUiHandler:checkTeam")).width;
      this.storeButtonWidth = context.measureText("modifierSelectUiHandler:store").width;
    }

    this.transferButtonContainer = globalScene.add.container(
      (globalScene.game.canvas.width - this.checkButtonWidth) / 6 - 150,
      OPTION_BUTTON_YPOSITION,
    );

    this.transferButtonContainer.setName("transfer-btn");
    this.transferButtonContainer.setVisible(false);
    ui.add(this.transferButtonContainer);

    this.bankButtonContainer = globalScene.add.container(
      (globalScene.game.canvas.width - this.checkButtonWidth) / 6 - 100,
      OPTION_BUTTON_YPOSITION,
    );
    this.bankButtonContainer.setName("bank-btn");
    this.bankButtonContainer.setVisible(false);
    ui.add(this.bankButtonContainer);

    const bankButtonText = addTextObject(-4, -2, i18next.t("modifierSelectUiHandler:bank"), TextStyle.PARTY);
    bankButtonText.setName("text-bank-btn");
    bankButtonText.setOrigin(1, 0);
    this.bankButtonContainer.add(bankButtonText);

    this.storeButtonContainer = globalScene.add.container(globalScene.scaledCanvas.width - 80, OPTION_BUTTON_YPOSITION);
    this.storeButtonContainer.setName("store-btn");
    this.storeButtonContainer.setVisible(false);
    ui.add(this.storeButtonContainer);

    const storeButtonText = addTextObject(-4, -2, i18next.t("modifierSelectUiHandler:store"), TextStyle.PARTY);
    storeButtonText.setName("text-store-btn");
    storeButtonText.setOrigin(1, 0);
    this.storeButtonContainer.add(storeButtonText);

    const transferButtonText = addTextObject(-4, -2, i18next.t("modifierSelectUiHandler:manageItems"), TextStyle.PARTY);
    transferButtonText.setName("text-transfer-btn");
    transferButtonText.setOrigin(1, 0);
    this.transferButtonContainer.add(transferButtonText);

    this.checkButtonContainer = globalScene.add.container(globalScene.scaledCanvas.width - 20, OPTION_BUTTON_YPOSITION);
    this.checkButtonContainer.setName("use-btn");
    this.checkButtonContainer.setVisible(false);
    ui.add(this.checkButtonContainer);

    const checkButtonText = addTextObject(-4, -2, i18next.t("modifierSelectUiHandler:checkTeam"), TextStyle.PARTY);
    checkButtonText.setName("text-use-btn");
    checkButtonText.setOrigin(1, 0);
    this.checkButtonContainer.add(checkButtonText);

    this.rerollButtonContainer = globalScene.add.container(16, OPTION_BUTTON_YPOSITION);
    this.rerollButtonContainer.setName("reroll-brn");
    this.rerollButtonContainer.setVisible(false);
    ui.add(this.rerollButtonContainer);

    const rerollButtonText = addTextObject(-4, -2, i18next.t("modifierSelectUiHandler:reroll"), TextStyle.PARTY);
    rerollButtonText.setName("text-reroll-btn");
    rerollButtonText.setOrigin(0, 0);
    this.rerollButtonContainer.add(rerollButtonText);

    this.rerollCostText = addTextObject(0, 0, "", TextStyle.MONEY);
    this.rerollCostText.setName("text-reroll-cost");
    this.rerollCostText.setOrigin(0, 0);
    this.rerollCostText.setPositionRelative(rerollButtonText, rerollButtonText.displayWidth + 5, 1);
    this.rerollButtonContainer.add(this.rerollCostText);

    this.lockRarityButtonContainer = globalScene.add.container(16, OPTION_BUTTON_YPOSITION);
    this.lockRarityButtonContainer.setVisible(false);
    ui.add(this.lockRarityButtonContainer);

    this.lockRarityButtonText = addTextObject(
      -4,
      -2,
      i18next.t("modifierSelectUiHandler:lockRarities"),
      TextStyle.PARTY,
    );
    this.lockRarityButtonText.setOrigin(0, 0);
    this.lockRarityButtonContainer.add(this.lockRarityButtonText);

    this.continueButtonContainer = globalScene.add.container(
      globalScene.scaledCanvas.width / 2,
      -(globalScene.scaledCanvas.height / 2),
    );
    this.continueButtonContainer.setVisible(false);
    ui.add(this.continueButtonContainer);

    // Create continue button
    const continueButtonText = addTextObject(
      -24,
      5,
      i18next.t("modifierSelectUiHandler:continueNextWaveButton"),
      TextStyle.MESSAGE,
    );
    continueButtonText.setName("text-continue-btn");
    this.continueButtonContainer.add(continueButtonText);

    // Reuse the battle dialogue nameplate texture, matching the current window theme.
    this.selectedItemHeader = globalScene.add
      .container(12, -53)
      .setName("modifier-selected-item-header")
      .setVisible(false);
    this.selectedItemHeaderBg = globalScene.textures.exists("namebox")
      ? globalScene.add.nineslice(0, 0, "namebox", globalScene.windowType, 72, 16, 8, 8, 5, 5)
      : addWindow(0, 0, 72, 16);
    this.selectedItemHeaderBg.setOrigin(0, 0);
    this.selectedItemHeaderIcon = globalScene.add.sprite(15, 8, "items").setVisible(false);
    this.selectedItemHeaderText = addTextObject(26, 8, "", TextStyle.MESSAGE, { maxLines: 1 }).setOrigin(0, 0.5);
    this.selectedItemHeaderScaleX = this.selectedItemHeaderText.scaleX;
    this.selectedItemHeaderScaleY = this.selectedItemHeaderText.scaleY;
    this.selectedItemHeader.add([this.selectedItemHeaderBg, this.selectedItemHeaderIcon, this.selectedItemHeaderText]);
    ui.add(this.selectedItemHeader);

    // setModeWithoutClear / revertMode can leave this handler active behind other menus.
    // Follow the actual UI mode rather than leaving an item title on another screen.
    const events = globalScene.events;
    events.on(Phaser.Scenes.Events.UPDATE, this.syncSelectedItemHeader);
    this.selectedItemHeader.once("destroy", () => {
      events.off(Phaser.Scenes.Events.UPDATE, this.syncSelectedItemHeader);
    });

    // prepare move overlay
    this.moveInfoOverlay = new MoveInfoOverlay({
      delayVisibility: true,
      onSide: true,
      right: true,
      x: 1,
      y: -MoveInfoOverlay.getHeight(true) - 1,
      width: globalScene.scaledCanvas.width - 2,
    });
    ui.add(this.moveInfoOverlay);
    // register the overlay to receive toggle events
    globalScene.addInfoToggle(this.moveInfoOverlay);
  }

  private hideSelectedItemHeader(): void {
    this.hasSelectedItemHeader = false;
    this.selectedItemHeader.setVisible(false);
  }

  private updateSelectedItemHeader(type?: ModifierType): void {
    if (!type) {
      this.hideSelectedItemHeader();
      return;
    }

    const hasIcon = !!type.iconImage && globalScene.textures.get("items").has(type.iconImage);
    this.selectedItemHeaderIcon.setVisible(hasIcon);
    if (hasIcon) {
      this.selectedItemHeaderIcon.setTexture("items", type.iconImage).setDisplaySize(16, 16);
    }

    const left = hasIcon ? 26 : 8;
    const maxWidth = globalScene.scaledCanvas.width - 24;
    const text = this.selectedItemHeaderText;
    text.setPosition(left, 8).setScale(this.selectedItemHeaderScaleX, this.selectedItemHeaderScaleY);
    text.setText(type.getSafeName().replace(/\s*\n\s*/g, " "));
    const availableWidth = Math.max(1, maxWidth - left - 9);
    if (text.displayWidth > availableWidth) {
      const factor = availableWidth / text.displayWidth;
      text.setScale(this.selectedItemHeaderScaleX * factor, this.selectedItemHeaderScaleY * factor);
    }
    this.selectedItemHeaderBg.width = Math.min(maxWidth, Math.max(48, Math.ceil(left + text.displayWidth + 9)));
    this.hasSelectedItemHeader = true;
    // Keep the label above the message window, but below the existing move details overlay.
    const ui = this.getUi();
    ui.bringToTop(this.selectedItemHeader);
    ui.bringToTop(this.moveInfoOverlay);
    this.syncSelectedItemHeader();
  }

  show(args: any[]): boolean {
    globalScene.disableMenu = false;

    const hasFullArgs = args.length === 4 && Array.isArray(args[1]) && args[2] instanceof Function;
    if (this.active) {
      const sameRewards = !hasFullArgs
        || (args[2] === this.presentationCallback
          && args[1].length === this.options.length
          && this.options.every((option, index) => option.modifierTypeOption === args[1][index]));
      if (sameRewards) {
        // A retained reward screen can be resumed, but never enable input
        // before all its appearance animations have actually completed.
        if (hasFullArgs && this.presentationReady) {
          this.awaitingActionInput = true;
          this.onActionInput = args[2];
          this.rerollCost = args[3];
          this.updateRerollCostText();
          // Restore the cursor description as well as input after an overlay
          // such as "skip item?" replaced the message text.
          this.setCursor(this.cursor);
          this.registerAutoRewardSelection();
        }
        this.moveInfoOverlay.active = this.moveInfoOverlayActive;
        return true;
      }
      // A new phase or a changed set of reward choices must replace the old
      // options, not just reuse its callback and empty/destroyed containers.
      this.clear();
    }

    if (!hasFullArgs) {
      return false;
    }

    const presentationId = ++this.presentationId;
    this.presentationReady = false;
    this.presentationCallback = args[2];
    const battle = globalScene.currentBattle;
    const phase = globalScene.phaseManager.getCurrentPhase();
    const isCurrentPresentation = (): boolean =>
      this.active && this.presentationId === presentationId
      && globalScene.currentBattle === battle && globalScene.phaseManager.getCurrentPhase() === phase;

    super.show(args);
    this.hideSelectedItemHeader();

    this.getUi().clearText();

    this.player = args[0];

    const partyHasHeldItem =
      this.player
      && globalScene.findModifiers(m => m instanceof PokemonHeldItemModifier && m.isTransferable).length > 0;
    const canLockRarities = !!globalScene.findModifier(m => m instanceof LockModifierTiersModifier);

    this.transferButtonContainer.setVisible(false);
    this.transferButtonContainer.setAlpha(0);

    this.checkButtonContainer.setVisible(false);
    this.checkButtonContainer.setAlpha(0);

    this.rerollButtonContainer.setVisible(false);
    this.rerollButtonContainer.setAlpha(0);

    this.lockRarityButtonContainer.setVisible(false);
    this.lockRarityButtonContainer.setAlpha(0);

    this.continueButtonContainer.setVisible(false);
    this.continueButtonContainer.setAlpha(0);

    this.bankButtonContainer.setVisible(false);
    this.bankButtonContainer.setAlpha(0);

    this.storeButtonContainer.setVisible(false);
    this.storeButtonContainer.setAlpha(0);

    this.rerollButtonContainer.setPositionRelative(this.lockRarityButtonContainer, 0, canLockRarities ? -12 : 0);

    this.rerollCost = args[3] as number;

    this.updateRerollCostText();

    const typeOptions = [...(args[1] as ModifierTypeOption[])];
    const hasShop = globalScene.gameMode.getShopStatus() && !isTrapShopBanned();
    const baseShopCost = new NumberHolder(globalScene.getWaveMoneyAmount(1));
    globalScene.applyModifier(HealShopCostModifier, true, baseShopCost);
    const shopTypeOptions = hasShop
      ? getPlayerShopModifierTypeOptionsForWave(globalScene.currentBattle.waveIndex, baseShopCost.value)
      : [];
    const optionsYOffset =
      shopTypeOptions.length > SHOP_OPTIONS_ROW_LIMIT ? -SINGLE_SHOP_ROW_YOFFSET : -DOUBLE_SHOP_ROW_YOFFSET;

    for (let m = 0; m < typeOptions.length; m++) {
      const sliceWidth = globalScene.scaledCanvas.width / (typeOptions.length + 2);
      const option = new ModifierOption(
        sliceWidth * (m + 1) + sliceWidth * 0.5,
        -globalScene.scaledCanvas.height / 2 + optionsYOffset,
        typeOptions[m],
      );
      option.setScale(0.5);
      globalScene.add.existing(option);
      this.modifierContainer.add(option);
      this.options.push(option);
    }

    // Set "Continue" button height based on number of rows in healing items shop
    const continueButton = this.continueButtonContainer.getAt<Phaser.GameObjects.Text>(0);
    continueButton.y = optionsYOffset - 5;
    continueButton.setVisible(this.options.length === 0);

    for (let m = 0; m < shopTypeOptions.length; m++) {
      const row = m < SHOP_OPTIONS_ROW_LIMIT ? 0 : 1;
      const col = m < SHOP_OPTIONS_ROW_LIMIT ? m : m - SHOP_OPTIONS_ROW_LIMIT;
      const rowOptions = shopTypeOptions.slice(
        row ? SHOP_OPTIONS_ROW_LIMIT : 0,
        row ? undefined : SHOP_OPTIONS_ROW_LIMIT,
      );
      const sliceWidth = globalScene.scaledCanvas.width / (rowOptions.length + 2);
      const option = new ModifierOption(
        sliceWidth * (col + 1) + sliceWidth * 0.5,
        -globalScene.scaledCanvas.height / 2 - globalScene.game.canvas.height / 32 - (42 - (28 * row - 1)),
        shopTypeOptions[m],
      );
      option.setScale(0.375);
      globalScene.add.existing(option);
      this.modifierContainer.add(option);

      if (row >= this.shopOptionsRows.length) {
        this.shopOptionsRows.push([]);
      }
      this.shopOptionsRows[row].push(option);
    }

    const maxUpgradeCount = typeOptions.map(to => to.upgradeCount).reduce((max, current) => Math.max(current, max), 0);
    const rewardOptions = [...this.options];
    const shopOptions = this.shopOptionsRows.flat();

    /* Force updateModifiers without pokemonSpecificModifiers */
    globalScene.getModifierBar().updateModifiers(globalScene.modifiers, true);

    /* Multiplies the appearance duration by the speed parameter so that it is always constant, and avoids "flashbangs" at game speed x5 */
    globalScene.showShopOverlay(750 * globalScene.gameSpeed);
    globalScene.updateAndShowText(750);
    globalScene.updateBiomeWaveText();
    globalScene.updateMoneyText();

    // DO NOT REMOVE: Fixes bug which allows action input to be processed before the UI is shown,
    // causing errors if reroll is selected
    this.awaitingActionInput = false;

    const { promise: rewardReady, resolve: resolveRewardReady } = Promise.withResolvers<void>();
    const { promise: shopReady, resolve: resolveShopReady } = Promise.withResolvers<void>();
    const rewardAnimPromises: Promise<void>[] = [];
    const rewardAnimAllSettledPromises: Promise<void>[] = [];
    let nextReward = 0;

    // At high game speeds or low frame rates, a counter update can skip
    // multiple indices. Always start every missing reward, including at end.
    const revealThrough = (count: number, value: number): void => {
      if (!isCurrentPresentation()) {
        return;
      }
      while (nextReward < count && nextReward < rewardOptions.length) {
        const index = nextReward++;
        rewardAnimPromises.push(
          rewardOptions[index].show(
            Math.floor((1 - value) * 1250) * 0.325 + 2000 * maxUpgradeCount,
            -(maxUpgradeCount - typeOptions[index].upgradeCount),
            rewardAnimAllSettledPromises,
          ),
        );
      }
    };

    globalScene.tweens.addCounter({
      ease: "Sine.easeIn",
      duration: 1250,
      onUpdate: tween => {
        if (!isCurrentPresentation()) {
          return;
        }
        const value = Math.max(0, Math.min(1, tween.getValue() ?? 0));
        revealThrough(Math.floor(value * rewardOptions.length), value);
      },
      onComplete: () => {
        if (!isCurrentPresentation()) {
          resolveRewardReady();
          return;
        }
        revealThrough(rewardOptions.length, 1);
        void Promise.allSettled([...rewardAnimPromises, ...rewardAnimAllSettledPromises]).then(() => {
          resolveRewardReady();
        });
      },
    });

    globalScene.time.delayedCall(1000 + maxUpgradeCount * 2000, () => {
      if (!isCurrentPresentation()) {
        resolveShopReady();
        return;
      }
      const shopAnimPromises: Promise<void>[] = [];
      for (const shopOption of shopOptions) {
        void shopOption.show(0, 0, shopAnimPromises, false);
      }
      void Promise.allSettled(shopAnimPromises).then(() => resolveShopReady());
    });

    void Promise.allSettled([rewardReady, shopReady]).then(() => {
      if (!isCurrentPresentation()) {
        return;
      }
      globalScene.time.delayedCall(500, () => {
        if (!isCurrentPresentation()) {
          return;
        }

        this.transferButtonContainer.setVisible(partyHasHeldItem);
        this.rerollButtonContainer.setVisible(true);
        this.bankButtonContainer.setVisible(true);
        this.checkButtonContainer.setVisible(true);
        this.storeButtonContainer.setVisible(true);
        this.continueButtonContainer.setVisible(this.options.length === 0);
        this.lockRarityButtonContainer.setVisible(canLockRarities);

        globalScene.tweens.add({
          targets: [
            this.transferButtonContainer,
            this.bankButtonContainer,
            this.storeButtonContainer,
            this.checkButtonContainer,
            this.continueButtonContainer,
          ],
          alpha: 1,
          duration: 250,
        });
        globalScene.tweens.add({
          targets: [this.rerollButtonContainer, this.lockRarityButtonContainer],
          alpha: this.rerollCost < 0 ? 0.5 : 1,
          duration: 250,
        });

        const updateCursorTarget = (): void => {
          if (!isCurrentPresentation() || this.getUi().getMode() !== UiMode.MODIFIER_SELECT) {
            return;
          }
          if (globalScene.shopCursorTarget === ShopCursorTarget.CHECK_TEAM) {
            this.setRowCursor(0);
            this.setCursor(4);
          } else if (globalScene.shopCursorTarget === ShopCursorTarget.SHOP && this.shopOptionsRows.length === 0) {
            this.setRowCursor(ShopCursorTarget.REWARDS);
            this.setCursor(0);
          } else {
            const row = globalScene.shopCursorTarget;
            this.setRowCursor(row >= 0 && row <= this.shopOptionsRows.length + 1 ? row : 1);
            this.setCursor(0);
          }
        };

        updateCursorTarget();
        void handleTutorial(Tutorial.Select_Item).then(res => {
          if (!isCurrentPresentation()) {
            return;
          }
          if (res) {
            updateCursorTarget();
          }
          this.presentationReady = true;
          this.awaitingActionInput = true;
          this.onActionInput = this.presentationCallback;
          this.syncSelectedItemHeader();
          this.registerAutoRewardSelection();
        });
      });
    });

    // #endregion: animation

    return true;
  }

  private registerAutoRewardSelection(): void {
    if (!this.player || !globalScene.gameMode.isEndless) return;
    const phase = globalScene.phaseManager.getCurrentPhase();
    if (phase.phaseName !== "SelectModifierPhase") return;
    const presentation = this.presentationId;
    registerEndlessAutoAction(phase, UiMode.MODIFIER_SELECT, () => {
      if (!this.active || this.presentationId !== presentation || !this.presentationReady
        || !this.awaitingActionInput || this.getUi().getMode() !== UiMode.MODIFIER_SELECT) return false;
      const callback = this.onActionInput;
      this.awaitingActionInput = false;
      this.onActionInput = null;
      const success = (phase as SelectModifierPhase).tryAutoSelectReward();
      if (!success && this.active && this.presentationId === presentation) {
        this.awaitingActionInput = true;
        this.onActionInput = callback;
      }
      return success;
    });
  }

  processInput(button: Button): boolean {
    const ui = this.getUi();

    if (!this.presentationReady || !this.awaitingActionInput || ui.getMode() !== UiMode.MODIFIER_SELECT) {
      return false;
    }

    const presentationId = this.presentationId;
    let success = false;

    if (button === Button.ACTION) {
      success = true;
      if (this.onActionInput) {
        const originalOnActionInput = this.onActionInput;
        this.awaitingActionInput = false;
        this.onActionInput = null;
        this.syncSelectedItemHeader();
        const result = originalOnActionInput(this.rowCursor, this.cursor);
        if (this.presentationId !== presentationId || !this.active) {
          return true;
        }
        if (result) {
          this.moveInfoOverlayActive = this.moveInfoOverlay.active;
          this.moveInfoOverlay.setVisible(false);
          this.moveInfoOverlay.active = false; // this is likely unnecessary, but it should help future prove the UI
        } else {
          this.awaitingActionInput = true;
          this.onActionInput = originalOnActionInput;
        }
      }
    } else if (button === Button.CANCEL) {
      if (this.player) {
        success = true;
        if (this.onActionInput) {
          const originalOnActionInput = this.onActionInput;
          this.awaitingActionInput = false;
          this.onActionInput = null;
          // The skip confirmation is not an item description.
          this.hideSelectedItemHeader();

          const result = originalOnActionInput(-1, -1);
          if (this.presentationId !== presentationId || !this.active) {
            return true;
          }

          if (result) {
            this.moveInfoOverlayActive = this.moveInfoOverlay.active;
            this.moveInfoOverlay.setVisible(false);
            this.moveInfoOverlay.active = false;
          } else {
            this.awaitingActionInput = true;
            this.onActionInput = originalOnActionInput;
          }
        }
      }
    } else {
      switch (button) {
        case Button.UP:
          if (this.rowCursor === 0 && this.cursor === 5) {
            success = this.setCursor(0);
          } else if (this.rowCursor < this.shopOptionsRows.length + 1) {
            success = this.setRowCursor(this.rowCursor + 1);
          } else {
            success = this.setRowCursor(0);
          }
          break;

        case Button.DOWN:
          if (this.rowCursor) {
            success = this.setRowCursor(this.rowCursor - 1);
          } else if (this.lockRarityButtonContainer.visible && this.cursor === 0) {
            success = this.setCursor(5);
          } else {
            success = this.setRowCursor(this.shopOptionsRows.length + 1);
          }
          break;
        case Button.LEFT:
          if (!this.rowCursor) {
            switch (this.cursor) {
              case 0: // reroll
                success = this.setCursor(4);
                break;
              case 1: // manage items
                success = this.setCursor(0);
                break;
              case 2: // bank
                success = this.setCursor(1);
                break;
              case 3: // store
                success = this.setCursor(2);
                break;
              case 4: // check team
                success = this.setCursor(3);
                break;
              case 5: // lock rarities
                success = this.setCursor(4);
                break;
            }
          } else if (this.cursor) {
            success = this.setCursor(this.cursor - 1);
          } else if (this.rowCursor === 1 && this.options.length === 0) {
            success = false;
          } else {
            success = this.setCursor(this.getRowItems(this.rowCursor) - 1);
          }
          break;

        case Button.RIGHT:
          if (!this.rowCursor) {
            switch (this.cursor) {
              case 0: // reroll
                success = this.setCursor(1);
                break;
              case 1: // manage items
                success = this.setCursor(2);
                break;
              case 2: // bank
                success = this.setCursor(3);
                break;
              case 3: // store
                success = this.setCursor(4);
                break;
              case 4: // check team
                success = this.setCursor(this.lockRarityButtonContainer.visible ? 5 : 0);
                break;
              case 5: // lock rarities
                success = this.setCursor(0);
                break;
            }
          } else if (this.cursor < this.getRowItems(this.rowCursor) - 1) {
            success = this.setCursor(this.cursor + 1);
          } else if (this.rowCursor === 1 && this.options.length === 0) {
            success = this.setRowCursor(0);
          } else {
            success = this.setCursor(0);
          }
          break;
      }
    }

    this.syncSelectedItemHeader();
    if (success) {
      ui.playSelect();
    }

    return success;
  }

  setCursor(cursor: number): boolean {
    const ui = this.getUi();
    const ret = super.setCursor(cursor);

    if (this.rowCursor === 1) {
      this.lastRewardCursor = cursor;
    }

    if (!this.cursorObj) {
      this.cursorObj = globalScene.add.image(0, 0, "cursor");
      this.modifierContainer.add(this.cursorObj);
    }

    const options = this.rowCursor === 1 ? this.options : this.shopOptionsRows.at(-(this.rowCursor - 1))!;

    this.cursorObj.setScale(this.rowCursor === 1 ? 2 : this.rowCursor >= 2 ? 1.5 : 1);

    // the modifier selection has been updated, always hide the overlay
    this.moveInfoOverlay.clear();
    this.hideSelectedItemHeader();
    if (this.rowCursor) {
      if (this.rowCursor === 1 && options.length === 0) {
        // Continue button when no shop items
        this.cursorObj.setScale(1.25);
        this.cursorObj.setPosition(
          globalScene.scaledCanvas.width / 3 + 23,
          -globalScene.scaledCanvas.height / 2
            - (this.shopOptionsRows.length > 1 ? SINGLE_SHOP_ROW_YOFFSET - 2 : DOUBLE_SHOP_ROW_YOFFSET - 2),
        );
        ui.showText(i18next.t("modifierSelectUiHandler:continueNextWaveDescription"));
        return ret;
      }

      const sliceWidth = globalScene.scaledCanvas.width / (options.length + 2);
      if (this.rowCursor < 2) {
        // Cursor on free items
        this.cursorObj.setPosition(
          sliceWidth * (cursor + 1) + sliceWidth * 0.5 - 20,
          -globalScene.scaledCanvas.height / 2
            - (this.shopOptionsRows.length > 1 ? SINGLE_SHOP_ROW_YOFFSET - 2 : DOUBLE_SHOP_ROW_YOFFSET - 2),
        );
      } else {
        // Cursor on paying items
        this.cursorObj.setPosition(
          sliceWidth * (cursor + 1) + sliceWidth * 0.5 - 16,
          -globalScene.scaledCanvas.height / 2
            - globalScene.game.canvas.height / 32
            - (-14 + 28 * (this.rowCursor - (this.shopOptionsRows.length - 1))),
        );
      }

      const type = options[this.cursor]?.modifierTypeOption.type;
      if (type) {
        ui.showText(type.getDescription());
        this.updateSelectedItemHeader(type);
      }
      if (type instanceof TmModifierType) {
        // prepare the move overlay to be shown with the toggle
        this.moveInfoOverlay.show(allMoves[type.moveId]);
      }
    } else if (cursor === 0) {
      this.cursorObj.setPosition(
        6,
        this.lockRarityButtonContainer.visible ? OPTION_BUTTON_YPOSITION - 8 : OPTION_BUTTON_YPOSITION + 4,
      );
      ui.showText(i18next.t("modifierSelectUiHandler:rerollDesc"));
    } else if (cursor === 1) {
      this.cursorObj.setPosition(
        (globalScene.game.canvas.width - this.checkButtonWidth) / 6 - 220,
        OPTION_BUTTON_YPOSITION + 4,
      );
      ui.showText(i18next.t("modifierSelectUiHandler:manageItemsDesc"));
    } else if (cursor === 2) {
      this.cursorObj.setPosition(
        (globalScene.game.canvas.width - this.checkButtonWidth) / 6 - 130,
        OPTION_BUTTON_YPOSITION + 4,
      );
      ui.showText(i18next.t("modifierSelectUiHandler:checkBankDesc"));
    } else if (cursor === 3) {
      this.cursorObj.setPosition(
        (globalScene.game.canvas.width - this.checkButtonWidth) / 6 - 80,
        OPTION_BUTTON_YPOSITION + 4,
      );
      ui.showText(i18next.t("modifierSelectUiHandler:checkStoreDesc"));
    } else if (cursor === 4) {
      this.cursorObj.setPosition(globalScene.scaledCanvas.width - 70, OPTION_BUTTON_YPOSITION + 4);
      ui.showText(i18next.t("modifierSelectUiHandler:checkTeamDesc"));
    } else {
      this.cursorObj.setPosition(6, OPTION_BUTTON_YPOSITION + 4);
      ui.showText(i18next.t("modifierSelectUiHandler:lockRaritiesDesc"));
    }

    return ret;
  }

  setRowCursor(rowCursor: number): boolean {
    if (rowCursor < 0 || rowCursor > this.shopOptionsRows.length + 1) {
      return false;
    }
    const lastRowCursor = this.rowCursor;

    if (rowCursor !== lastRowCursor) {
      this.rowCursor = rowCursor;
      let newCursor = Math.round(
        (this.cursor / Math.max(this.getRowItems(lastRowCursor) - 1, 1)) * (this.getRowItems(rowCursor) - 1),
      );
      if (rowCursor === 1 && this.options.length === 0) {
        // Handle empty shop
        newCursor = 0;
      }
      if (rowCursor === 0) {
        if (this.options.length === 0) {
          newCursor = 1;
        }
        if (newCursor === 0 && !this.rerollButtonContainer.visible) {
          newCursor = 1;
        }
        if (newCursor === 1 && !this.transferButtonContainer.visible) {
          newCursor = 2;
        }
        if (newCursor === 2 && !this.bankButtonContainer.visible) {
          newCursor = 3;
        }
        if (newCursor === 2 && !this.storeButtonContainer.visible) {
          newCursor = 3;
        }
      }
      // Allows to find lock rarity button when looping from the top
      if (rowCursor === 0 && lastRowCursor > 1 && newCursor === 0 && this.lockRarityButtonContainer.visible) {
        newCursor = 5;
      }
      if (rowCursor === this.shopOptionsRows.length + 1 && lastRowCursor === 0 && this.cursor === 5) {
        newCursor = 0;
      }
      this.cursor = -1;
      this.setCursor(newCursor);
      return true;
    }

    return false;
  }

  private getRowItems(rowCursor: number): number {
    switch (rowCursor) {
      case 0:
        return this.lockRarityButtonContainer.visible ? 6 : 5;
      case 1:
        return this.options.length;
      default:
        return this.shopOptionsRows.at(-(rowCursor - 1))?.length ?? 0;
    }
  }

  setRerollCost(rerollCost: number): void {
    this.rerollCost = rerollCost;
  }

  updateCostText(): void {
    const shopOptions = this.shopOptionsRows.flat();
    for (const shopOption of shopOptions) {
      shopOption.updateCostText();
    }

    this.updateRerollCostText();
  }

  updateRerollCostText(): void {
    const rerollDisabled = this.rerollCost < 0;
    if (rerollDisabled) {
      this.rerollCostText.setVisible(false);
      return;
    }
    this.rerollCostText.setVisible(true);
    const canReroll = globalScene.money >= this.rerollCost;

    const formattedMoney = formatMoney(globalScene.moneyFormat, this.rerollCost);

    this.rerollCostText.setText(i18next.t("modifierSelectUiHandler:rerollCost", { formattedMoney }));
    this.rerollCostText.setColor(getTextColor(canReroll ? TextStyle.MONEY : TextStyle.PARTY_RED));
    this.rerollCostText.setShadowColor(getTextColor(canReroll ? TextStyle.MONEY : TextStyle.PARTY_RED, true));
  }

  updateLockRaritiesText(): void {
    const textStyle = globalScene.lockModifierTiers ? TextStyle.SUMMARY_BLUE : TextStyle.PARTY;
    this.lockRarityButtonText.setColor(getTextColor(textStyle));
    this.lockRarityButtonText.setShadowColor(getTextColor(textStyle, true));
  }

  /** Some submenus deliberately keep this handler alive behind another mode. */
  closeRetainedPresentation(): void {
    if (this.active || this.options.length || this.shopOptionsRows.length) {
      this.clear();
    }
  }

  clear() {
    ++this.presentationId;
    this.presentationReady = false;
    this.presentationCallback = null;
    super.clear();
    this.hideSelectedItemHeader();

    this.moveInfoOverlay.clear();
    this.moveInfoOverlayActive = false;
    this.awaitingActionInput = false;
    this.onActionInput = null;
    this.getUi().clearText();
    this.eraseCursor();

    // Reset cursor positions
    this.cursor = 0;
    this.rowCursor = 0;

    /* Multiplies the fade time duration by the speed parameter so that it is always constant, and avoids "flashbangs" at game speed x5 */
    globalScene.hideShopOverlay(750 * globalScene.gameSpeed);
    globalScene.hideLuckText(250);

    /* Normally already called just after the shop, but not sure if it happens in 100% of cases */
    globalScene.getModifierBar().updateModifiers(globalScene.modifiers);

    const options = this.options.concat(this.shopOptionsRows.flat());
    this.options.splice(0, this.options.length);
    this.shopOptionsRows.splice(0, this.shopOptionsRows.length);

    // Old delayed reveal callbacks must not touch destroyed sprites, and
    // old button fade-outs must not hide the next phase's shared buttons.
    for (const option of options) {
      option.cancelPresentation();
      option.destroy();
    }

    const buttonContainers = [
      this.rerollButtonContainer,
      this.transferButtonContainer,
      this.bankButtonContainer,
      this.storeButtonContainer,
      this.checkButtonContainer,
      this.lockRarityButtonContainer,
      this.continueButtonContainer,
    ];
    globalScene.tweens.killTweensOf(buttonContainers);
    for (const container of buttonContainers) {
      container.setVisible(false).setAlpha(0);
    }
  }

  eraseCursor() {
    if (this.cursorObj) {
      this.cursorObj.destroy();
    }
    this.cursorObj = null;
  }
}

class ModifierOption extends Phaser.GameObjects.Container {
  public modifierTypeOption: ModifierTypeOption;
  private pb: Phaser.GameObjects.Sprite;
  private pbTint: Phaser.GameObjects.Sprite;
  private itemContainer: Phaser.GameObjects.Container;
  private item: Phaser.GameObjects.Sprite;
  private itemTint: Phaser.GameObjects.Sprite;
  private itemText: Phaser.GameObjects.Text;
  private itemCostText: Phaser.GameObjects.Text;
  private presentationCancelled = false;
  private readonly presentationCancellation = Promise.withResolvers<void>();
  private revealTimer?: Phaser.Time.TimerEvent;

  cancelPresentation(): void {
    if (this.presentationCancelled) {
      return;
    }
    this.presentationCancelled = true;
    this.revealTimer?.remove(false);
    this.revealTimer = undefined;
    globalScene.tweens.killTweensOf(
      [this.pb, this.pbTint, this.itemContainer, this.itemTint, this.itemText, this.itemCostText]
        .filter(target => !!target?.scene),
    );
    this.presentationCancellation.resolve();
  }

  constructor(x: number, y: number, modifierTypeOption: ModifierTypeOption) {
    super(globalScene, x, y);

    this.modifierTypeOption = modifierTypeOption;

    this.setup();
  }

  setup() {
    if (!this.modifierTypeOption.cost) {
      const getPb = (): Phaser.GameObjects.Sprite => {
        const pb = globalScene.add.sprite(0, -182, "pb", this.getPbAtlasKey(-this.modifierTypeOption.upgradeCount));
        pb.setScale(2);
        return pb;
      };

      this.pb = getPb();
      this.add(this.pb);

      this.pbTint = getPb();
      this.pbTint.setVisible(false);
      this.add(this.pbTint);
    }

    this.itemContainer = globalScene.add.container(0, 0);
    this.itemContainer.setScale(0.5);
    this.itemContainer.setAlpha(0);
    this.add(this.itemContainer);

    const getItem = () => {
      const item = globalScene.add.sprite(0, 0, "items", this.modifierTypeOption.type?.iconImage);
      return item;
    };

    this.item = getItem();
    this.itemContainer.add(this.item);

    if (!this.modifierTypeOption.cost) {
      this.itemTint = getItem();
      this.itemTint.setTintFill(Phaser.Display.Color.GetColor(255, 192, 255));
      this.itemContainer.add(this.itemTint);
    }

    this.itemText = addTextObject(0, 35, this.modifierTypeOption.type?.name!, TextStyle.PARTY, { align: "center" }); // TODO: is this bang correct?
    this.itemText.setOrigin(0.5, 0);
    this.itemText.setAlpha(0);
    this.itemText.setTint(
      this.modifierTypeOption.type?.tier ? getModifierTierTextTint(this.modifierTypeOption.type?.tier) : undefined,
    );
    this.add(this.itemText);

    if (this.modifierTypeOption.cost) {
      this.itemCostText = addTextObject(0, 45, "", TextStyle.MONEY, {
        align: "center",
      });

      this.itemCostText.setOrigin(0.5, 0);
      this.itemCostText.setAlpha(0);
      this.add(this.itemCostText);

      this.updateCostText();
    }
  }

  /**
   * Start the tweens responsible for animating the option's appearance
   *
   * @privateRemarks
   * This method is unusual. It "returns" (one via the actual return, one by via appending to the `promiseHolder`
   * parameter) two promises. The promise returned by the method resolves once the option's appearance animations have
   * completed, and is meant to allow callers to synchronize with the completion of the option's appearance animations.
   * The promise appended to `promiseHolder` resolves once *all* animations started by this method have completed,
   * and should be used by callers to ensure that all animations have completed before proceeding.
   *
   * @param remainingDuration - The duration in milliseconds that the animation can play for
   * @param upgradeCountOffset - The offset to apply to the upgrade count for options whose rarity is being upgraded
   * @param promiseHolder - A promise that resolves once all tweens started by this method have completed will be pushed to this array.
   * @param isReward - Whether the option being shown is a reward, meaning it should show pokeball and upgrade animations.
   * @returns A promise that resolves once the *option's apperance animations* have completed. This promise will resolve _before_ all
   *   promises that are initiated in this method complete. Instead, the `promiseHolder` array will contain a new promise
   *   that will resolve once all animations have completed.
   *
   */
  async show(
    remainingDuration: number,
    upgradeCountOffset: number,
    promiseHolder: Promise<void>[],
    isReward = true,
  ): Promise<void> {
    if (this.presentationCancelled) {
      return;
    }
    /** Promises for the pokeball and upgrade animations */
    const animPromises: Promise<void>[] = [];
    if (isReward) {
      const { promise: bouncePromise, resolve: resolveBounce } = Promise.withResolvers<void>();
      globalScene.tweens.add({
        targets: this.pb,
        y: 0,
        duration: 1250,
        ease: "Bounce.Out",
        onComplete: () => {
          resolveBounce();
        },
      });
      animPromises.push(bouncePromise);

      let lastValue = 1;
      let bounceCount = 0;
      let bounce = false;

      globalScene.tweens.addCounter({
        from: 1,
        to: 0,
        duration: 1250,
        ease: "Bounce.Out",
        onUpdate: t => {
          if (!globalScene || this.presentationCancelled) {
            return;
          }
          const value = t.getValue()!;
          if (!bounce && value > lastValue) {
            globalScene.playSound("se/pb_bounce_1", {
              volume: 1 / ++bounceCount,
            });
            bounce = true;
          } else if (bounce && value < lastValue) {
            bounce = false;
          }
          lastValue = value;
        },
      });

      // TODO: Figure out proper delay between chains and then convert this into a single tween chain
      // rather than starting multiple tween chains.

      for (let u = 0; u < this.modifierTypeOption.upgradeCount; u++) {
        const { resolve, promise } = Promise.withResolvers<void>();
        globalScene.tweens.chain({
          tweens: [
            {
              delay: remainingDuration - 2000 * (this.modifierTypeOption.upgradeCount - (u + 1 + upgradeCountOffset)),
              onStart: () => {
                if (this.presentationCancelled) {
                  return;
                }
                globalScene.playSound("se/upgrade", {
                  rate: 1 + 0.25 * u,
                });
                this.pbTint.setPosition(this.pb.x, this.pb.y).setTintFill(0xffffff).setVisible(true).setAlpha(0);
              },
              targets: this.pbTint,
              alpha: 1,
              duration: 1000,
              ease: "Sine.easeIn",
              onComplete: () => {
                if (this.presentationCancelled) {
                  return;
                }
                this.pb.setTexture("pb", this.getPbAtlasKey(-this.modifierTypeOption.upgradeCount + (u + 1)));
              },
            },
            {
              targets: this.pbTint,
              alpha: 0,
              duration: 750,
              ease: "Sine.easeOut",
              onComplete: () => {
                if (!this.presentationCancelled) {
                  this.pbTint.setVisible(false);
                }
                resolve();
              },
            },
          ],
        });
        animPromises.push(promise);
      }
    }

    const { promise: revealComplete, resolve: resolveRevealComplete } = Promise.withResolvers<void>();
    // This promise must be created before scheduling the delayed appearance.
    // Spreading an initially empty finalPromises array does not await later pushes.
    this.revealTimer = globalScene.time.delayedCall(Math.max(0, remainingDuration + 2000), () => {
      this.revealTimer = undefined;
      if (this.presentationCancelled) {
        resolveRevealComplete();
        return;
      }
      const finalPromises: Promise<void>[] = [];
      if (isReward) {
        this.pb.setTexture("pb", `${this.getPbAtlasKey(0)}_open`);
        globalScene.playSound("se/pb_rel");

        const { resolve: pbResolve, promise: pbPromise } = Promise.withResolvers<void>();

        globalScene.tweens.add({
          targets: this.pb,
          duration: 500,
          ease: "Sine.easeIn",
          alpha: 0,
          onComplete: () => {
            void Promise.allSettled(animPromises).then(() => {
              if (!this.presentationCancelled && this.pb.scene) {
                this.pb.destroy();
              }
            });
            pbResolve();
          },
        });
        finalPromises.push(pbPromise);
      }

      /** Delay for the rest of the tweens to ensure they show after the pokeball animation begins to appear */
      const delay = isReward ? 250 : 0;

      const { resolve: itemResolve, promise: itemPromise } = Promise.withResolvers<void>();
      globalScene.tweens.add({
        targets: this.itemContainer,
        delay,
        duration: 500,
        ease: "Elastic.Out",
        scale: 2,
        alpha: 1,
        onComplete: () => {
          itemResolve();
        },
      });
      finalPromises.push(itemPromise);

      if (isReward) {
        const { resolve: itemTintResolve, promise: itemTintPromise } = Promise.withResolvers<void>();
        globalScene.tweens.add({
          targets: this.itemTint,
          alpha: 0,
          delay,
          duration: 500,
          ease: "Sine.easeIn",
          onComplete: () => {
            if (!this.presentationCancelled && this.itemTint.scene) {
              this.itemTint.destroy();
            }
            itemTintResolve();
          },
        });
        finalPromises.push(itemTintPromise);
      }

      const { resolve: itemTextResolve, promise: itemTextPromise } = Promise.withResolvers<void>();
      globalScene.tweens.add({
        targets: this.itemText,
        delay,
        duration: 500,
        alpha: 1,
        y: 25,
        ease: "Cubic.easeInOut",
        onComplete: () => itemTextResolve(),
      });
      finalPromises.push(itemTextPromise);

      if (this.itemCostText) {
        const { resolve: itemCostResolve, promise: itemCostPromise } = Promise.withResolvers<void>();
        globalScene.tweens.add({
          targets: this.itemCostText,
          delay,
          duration: 500,
          alpha: 1,
          y: 35,
          ease: "Cubic.easeInOut",
          onComplete: () => itemCostResolve(),
        });
        finalPromises.push(itemCostPromise);
      }
      void Promise.allSettled(finalPromises).then(() => resolveRevealComplete());
    });

    const upgradeComplete = Promise.allSettled(animPromises).then(() => undefined);
    promiseHolder.push(
      Promise.race([
        Promise.allSettled([upgradeComplete, revealComplete]).then(() => undefined),
        this.presentationCancellation.promise,
      ]),
    );
    await Promise.race([upgradeComplete, this.presentationCancellation.promise]);
  }

  getPbAtlasKey(tierOffset = 0) {
    return getPokeballAtlasKey((this.modifierTypeOption.type?.tier! + tierOffset) as number as PokeballType); // TODO: is this bang correct?
  }

  updateCostText(): void {
    const cost = Overrides.WAIVE_ROLL_FEE_OVERRIDE ? 0 : this.modifierTypeOption.cost;
    const textStyle = cost <= globalScene.money ? TextStyle.MONEY : TextStyle.PARTY_RED;

    const formattedMoney = formatMoney(globalScene.moneyFormat, cost);

    this.itemCostText.setText(i18next.t("modifierSelectUiHandler:itemCost", { formattedMoney }));
    this.itemCostText.setColor(getTextColor(textStyle, false));
    this.itemCostText.setShadowColor(getTextColor(textStyle, true));
  }
}
