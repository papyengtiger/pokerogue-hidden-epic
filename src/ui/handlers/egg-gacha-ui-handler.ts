import { globalScene } from "#app/global-scene";
import Overrides from "#app/overrides";
import { handleTutorial, Tutorial } from "#app/tutorial";
import type { IEggOptions } from "#data/egg";
import { Egg, getLegendaryGachaSpeciesForTimestamp } from "#data/egg";
import { canAddEggs, formatEggCapacityError } from "#data/egg-capacity";
import { Button } from "#enums/buttons";
import { EggSourceType } from "#enums/egg-source-types";
import { EggTier } from "#enums/egg-type";
import { GachaType } from "#enums/gacha-types";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { getVoucherTypeIcon, VoucherType } from "#system/voucher";
import { MessageUiHandler } from "#ui/message-ui-handler";
import { addTextObject, getEggTierTextTint, getTextStyleOptions } from "#ui/text";
import { addWindow } from "#ui/ui-theme";
import { fixedInt, randSeedShuffle } from "#utils/common";
import { getEnumValues } from "#utils/enums";
import { getPokemonSpecies } from "#utils/pokemon-utils";
import i18next from "i18next";

export class EggGachaUiHandler extends MessageUiHandler {
  private eggGachaContainer: Phaser.GameObjects.Container;
  private eggGachaMessageBox: Phaser.GameObjects.NineSlice;
  private eggGachaOptionsContainer: Phaser.GameObjects.Container;
  private eggGachaOptionSelectBg: Phaser.GameObjects.NineSlice;

  private gachaContainers: Phaser.GameObjects.Container[];
  private gachaKnobs: Phaser.GameObjects.Sprite[];
  private gachaHatches: Phaser.GameObjects.Sprite[];
  private gachaInfoContainers: Phaser.GameObjects.Container[];
  private eggGachaOverlay: Phaser.GameObjects.Rectangle;
  private eggGachaSummaryContainer: Phaser.GameObjects.Container;

  private voucherCountLabels: Phaser.GameObjects.Text[];

  private gachaCursor: number;

  private cursorObj: Phaser.GameObjects.Image;
  private transitioning: boolean;
  private transitionCancelled: boolean;
  private summaryFinished: boolean;
  private defaultText: string;
  private voucherCountDialog?: HTMLDialogElement;
  /** Suppress carried-over ACTION/CANCEL presses across modal/summary transitions. */
  private voucherInputGuardUntil = 0;

  /** The tween chain playing the egg drop animation sequence */
  private eggDropTweenChain?: Phaser.Tweens.TweenChain;

  private scale = 0.1666666667;

  private legendaryExpiration = addTextObject(0, 0, "", TextStyle.WINDOW_ALT);
  private playTimeTimer: Phaser.Time.TimerEvent | null;

  constructor() {
    super(UiMode.EGG_GACHA);

    this.gachaContainers = [];
    this.gachaKnobs = [];
    this.gachaHatches = [];
    this.gachaInfoContainers = [];

    this.voucherCountLabels = [];
    this.defaultText = i18next.t("egg:selectMachine");
  }

  private setupGachaType(key: keyof typeof GachaType, gachaType: GachaType): void {
    const gachaTypeKey = key.toLowerCase();
    const gachaContainer = globalScene.add.container(180 * gachaType, 18);

    const gacha = globalScene.add.sprite(0, 0, `gacha_${gachaTypeKey}`).setOrigin(0);

    const gachaUnderlay = globalScene.add.sprite(115, 80, `gacha_underlay_${gachaTypeKey}`).setOrigin(0);

    const gachaEggs = globalScene.add.sprite(0, 0, "gacha_eggs").setOrigin(0);

    const gachaGlass = globalScene.add.sprite(0, 0, "gacha_glass").setOrigin(0);

    const gachaInfoContainer = globalScene.add.container(160, 46);

    const currentLanguage = i18next.resolvedLanguage ?? "en";
    let gachaTextStyle: TextStyle = TextStyle.WINDOW_ALT;
    let gachaX = 4;
    let gachaY = 0;
    let pokemonIconX = -20;
    let pokemonIconY = 6;

    if (["de", "es-ES", "es-419", "fr", "ko", "pt-BR", "ja", "ru", "tr"].includes(currentLanguage)) {
      gachaTextStyle = TextStyle.SMALLER_WINDOW_ALT;
      gachaX = 2;
      gachaY = 2;
    }

    let legendaryLabelX = gachaX;
    let legendaryLabelY = gachaY;
    if (["de", "es-ES", "es-419", "tr"].includes(currentLanguage)) {
      pokemonIconX = -25;
      pokemonIconY = 10;
      legendaryLabelX = -6;
      legendaryLabelY = 0;
    }

    const gachaUpLabel = addTextObject(gachaX, gachaY, i18next.t("egg:legendaryUpGacha"), gachaTextStyle).setOrigin(0);
    gachaInfoContainer.add(gachaUpLabel);

    switch (gachaType as GachaType) {
      case GachaType.LEGENDARY:
        {
          if (["de", "es-ES"].includes(currentLanguage)) {
            gachaUpLabel.setAlign("center");
          }
          let xOffset = 0;
          const pokemonIcon = globalScene.add.sprite(pokemonIconX, pokemonIconY, "pokemon_icons_0");

          if (["pt-BR", "tr"].includes(currentLanguage)) {
            xOffset = 2;
            pokemonIcon.setX(pokemonIconX - 2);
          }

          gachaUpLabel.setX(legendaryLabelX - xOffset).setY(legendaryLabelY);
          pokemonIcon.setScale(0.5).setOrigin(0, 0.5);
          gachaInfoContainer.add(pokemonIcon);
        }
        break;
      case GachaType.MOVE:
        if (["de", "es-ES", "fr", "pt-BR", "ru", "tr"].includes(currentLanguage)) {
          gachaUpLabel.setAlign("center").setY(0);
        }

        gachaUpLabel.setText(i18next.t("egg:moveUpGacha")).setX(0).setOrigin(0.5, 0);
        break;
      case GachaType.SHINY:
        if (["de", "fr", "ko", "ru", "tr"].includes(currentLanguage)) {
          gachaUpLabel.setAlign("center").setY(0);
        }

        gachaUpLabel.setText(i18next.t("egg:shinyUpGacha")).setX(0).setOrigin(0.5, 0);
        break;
      case GachaType.MARK:
        if (["de", "fr", "ko", "ru", "tr"].includes(currentLanguage)) {
          gachaUpLabel.setAlign("center").setY(0);
        }

        gachaUpLabel.setText(i18next.t("egg:markUpGacha")).setX(0).setOrigin(0.5, 0);
        break;
    }

    const gachaKnob = globalScene.add.sprite(191, 89, "gacha_knob");

    const gachaHatch = globalScene.add.sprite(115, 73, "gacha_hatch");
    gachaHatch.setOrigin(0).setAlpha(0.9);
    gachaGlass.setAlpha(0.5);
    gachaContainer.add([gachaEggs, gachaUnderlay, gacha, gachaGlass, gachaKnob, gachaHatch, gachaInfoContainer]);

    gachaHatch.on("animationupdate", (_anim, frame) =>
      gachaUnderlay.setFrame(frame.textureFrame === "4.png" ? "open_hatch" : "default"),
    );

    this.gachaContainers.push(gachaContainer);
    this.gachaKnobs.push(gachaKnob);
    this.gachaHatches.push(gachaHatch);
    this.gachaInfoContainers.push(gachaInfoContainer);

    this.eggGachaContainer.add(gachaContainer);

    if (gachaType === GachaType.LEGENDARY) {
      // Expiration timer for the legendary gacha
      this.legendaryExpiration
        .setText(this.getLegendaryGachaTimeLeft())
        .setFontSize("64px")
        .setPositionRelative(
          gacha,
          gacha.width / 2 - this.legendaryExpiration.displayWidth / 2 + 0.3,
          gacha.height / 2 + 12.5,
        );
      gachaContainer.add(this.legendaryExpiration);
      this.updateLegendaryGacha();
    }
  }

  setup() {
    this.gachaCursor = 0;
    this.scale = getTextStyleOptions(TextStyle.WINDOW).scale;

    const ui = this.getUi();

    this.eggGachaContainer = globalScene.add.container(0, -globalScene.scaledCanvas.height).setVisible(false);
    ui.add(this.eggGachaContainer);

    const bg = globalScene.add.nineslice(0, 0, "default_bg", undefined, 320, 180, 0, 0, 16, 0).setOrigin(0);

    this.eggGachaContainer.add(bg);

    const hatchFrameNames = globalScene.anims.generateFrameNames("gacha_hatch", { suffix: ".png", start: 1, end: 4 });
    if (!globalScene.anims.exists("open")) {
      globalScene.anims.create({
        key: "open",
        frames: hatchFrameNames,
        frameRate: 12,
      });
    }
    if (!globalScene.anims.exists("close")) {
      globalScene.anims.create({
        key: "close",
        frames: hatchFrameNames.reverse(),
        frameRate: 12,
      });
    }

    for (const [gachaTypeKey, gachaType] of Object.entries(GachaType)) {
      this.setupGachaType(gachaTypeKey as keyof typeof GachaType, gachaType);
    }

    let eggGachaOptionSelectWidth = 0;
    switch (i18next.resolvedLanguage) {
      case "ru":
        eggGachaOptionSelectWidth = 100;
        break;
      default:
        eggGachaOptionSelectWidth = 96;
    }

    this.eggGachaOptionSelectBg = addWindow(0, 0, eggGachaOptionSelectWidth, 16 + 480 * this.scale).setOrigin(1);
    this.eggGachaOptionsContainer = globalScene.add
      .container(globalScene.scaledCanvas.width, 148)
      .add(this.eggGachaOptionSelectBg);
    this.eggGachaContainer.add(this.eggGachaOptionsContainer);

    const multiplierOne = "x1";
    const pullOptions = [
      {
        multiplier: multiplierOne,
        description: `1 ${i18next.t("egg:pull")}`,
        icon: getVoucherTypeIcon(VoucherType.REGULAR),
      },
      {
        multiplier: multiplierOne,
        description: `5 ${i18next.t("egg:pulls")}`,
        icon: getVoucherTypeIcon(VoucherType.PLUS),
      },
      {
        multiplier: multiplierOne,
        description: `10 ${i18next.t("egg:pulls")}`,
        icon: getVoucherTypeIcon(VoucherType.PREMIUM),
      },
      {
        multiplier: multiplierOne,
        description: `25 ${i18next.t("egg:pulls")}`,
        icon: getVoucherTypeIcon(VoucherType.GOLDEN),
      },
    ];

    const resolvedLanguage = i18next.resolvedLanguage ?? "en";
    const pullOptionsText = pullOptions
      .map(option => {
        const desc = option.description.split(" ");
        if (desc[0].length < 2) {
          desc[0] += ["zh", "ko"].includes(resolvedLanguage.slice(0, 2)) ? " " : "  ";
        }
        if (option.multiplier === multiplierOne) {
          desc[0] += " ";
        }
        return `     ${option.multiplier.padEnd(5)}${desc.join(" ")}`;
      })
      .join("\n");

    const optionText = addTextObject(0, 0, `${pullOptionsText}\n${i18next.t("menu:cancel")}`, TextStyle.WINDOW)
      .setLineSpacing(28)
      .setFontSize("80px")
      .setPositionRelative(this.eggGachaOptionSelectBg, 16, 9);

    this.eggGachaOptionsContainer.add(optionText);

    pullOptions.forEach((option, i) => {
      const icon = globalScene.add
        .sprite(0, 0, "items", option.icon)
        .setScale(3 * this.scale)
        .setPositionRelative(this.eggGachaOptionSelectBg, 20, 9 + (48 + i * 96) * this.scale);
      this.eggGachaOptionsContainer.add(icon);
    });

    this.eggGachaContainer.add(this.eggGachaOptionsContainer);

    for (const voucher of getEnumValues(VoucherType)) {
      const container = globalScene.add.container(globalScene.scaledCanvas.width - 56 * voucher, 0);

      const bg = addWindow(0, 0, 56, 22).setOrigin(1, 0);
      container.add(bg);

      const countLabel = addTextObject(-48, 3, "0", TextStyle.WINDOW).setOrigin(0);
      container.add(countLabel);

      this.voucherCountLabels.push(countLabel);

      const iconImage = getVoucherTypeIcon(voucher);

      const icon = globalScene.add.sprite(-19, 2, "items", iconImage).setOrigin(0).setScale(0.5);
      container.add(icon);

      this.eggGachaContainer.add(container);
    }

    this.eggGachaOverlay = globalScene.add
      .rectangle(0, 0, bg.displayWidth, bg.displayHeight, 0x000000)
      .setOrigin(0)
      .setAlpha(0);

    this.eggGachaContainer.add(this.eggGachaOverlay);

    this.eggGachaSummaryContainer = globalScene.add.container().setVisible(false);
    this.eggGachaContainer.add(this.eggGachaSummaryContainer);

    const gachaMessageBox = addWindow(0, 0, 320, 32).setOrigin(0);
    const gachaMessageBoxContainer = globalScene.add.container(0, 148).add(gachaMessageBox);

    this.eggGachaMessageBox = gachaMessageBox;

    const gachaMessageText = addTextObject(8, 8, "", TextStyle.WINDOW, {
      maxLines: 2,
    }).setOrigin(0);
    gachaMessageBoxContainer.add(gachaMessageText);

    this.message = gachaMessageText;

    this.initTutorialOverlay(this.eggGachaContainer);
    this.eggGachaContainer.add(gachaMessageBoxContainer);

    this.initPromptSprite(gachaMessageBoxContainer);

    this.setCursor(0);
  }

  show(args: any[]): boolean {
    super.show(args);
    this.voucherInputGuardUntil = 0;

    this.getUi().showText(this.defaultText, 0);

    this.setGachaCursor(1);

    this.updateLegendaryGacha();

    this.updateVoucherCounts();

    this.getUi().bringToTop(this.eggGachaContainer);

    this.eggGachaContainer.setActive(true).setVisible(true);

    handleTutorial(Tutorial.Egg_Gacha);

    this.legendaryExpiration.setText(this.getLegendaryGachaTimeLeft());
    this.legendaryGachaTimer();

    return true;
  }

  getDelayValue(delay: number) {
    if (this.transitioning && this.transitionCancelled) {
      delay = Math.ceil(delay / 5);
    }
    return fixedInt(delay);
  }

  private firstDropAnims(): Phaser.Types.Tweens.TweenBuilderConfig[] {
    globalScene.playSound("se/gacha_dial");
    return [
      // Tween 1 animates the gacha knob turning left
      {
        targets: this.gachaKnobs[this.gachaCursor],
        duration: this.getDelayValue(350),
        angle: 90,
        ease: "Cubic.easeInOut",
      },
      // Tween 2 animates the gacha knob turning back
      {
        targets: this.gachaKnobs[this.gachaCursor],
        duration: this.getDelayValue(350),
        angle: 0,
        ease: "Sine.easeInOut",
      },
      // Tween 3 is a dummy tween, used to force a delay, that commences the gacha running sound
      {
        targets: { dummy: 0 },
        dummy: 1,
        duration: this.getDelayValue(350),
        onStart: () => {
          globalScene.playSound("se/gacha_running", { loop: true });
        },
      },
      // Tween 4 is another dummy tween that plays the gacha dispense sound
      {
        delay: this.getDelayValue(1250),
        onStart: () => {
          globalScene.playSound("se/gacha_dispense");
        },
        targets: { dummy: 0 },
        dummy: 1,
        duration: this.getDelayValue(750),
        onComplete: () => {
          globalScene.sound.stopByKey("se/gacha_running");
        },
      },
    ];
  }

  private async doPullAnim(egg: Phaser.GameObjects.Sprite, count: number): Promise<void> {
    let resolve: (value: void | PromiseLike<void>) => void;
    const hatch = this.gachaHatches[this.gachaCursor];

    /** The rate of animations and tweens that play for drops after the first */
    const rate = count ? 1.25 : 1.0;
    if (count) {
      hatch.anims.timeScale = rate;
    }
    const promise: Promise<void> = new Promise(res => {
      resolve = res;
    });

    const tweens: Phaser.Types.Tweens.TweenBuilderConfig[] = count ? [] : this.firstDropAnims();

    tweens.push(
      // Tween 1 is responsible for animating the egg dropping from the gacha
      {
        targets: egg,
        duration: this.getDelayValue(350 / rate),
        y: 95,
        ease: "Bounce.easeOut",
      },
      // Tween 2 plays the catch sound and moves the egg up a bit
      {
        onStart: () => {
          globalScene.playSound("se/pb_catch");
          this.gachaHatches[this.gachaCursor].play("open");
        },
        targets: egg,
        delay: this.getDelayValue(125 / rate),
        duration: this.getDelayValue(350 / rate),
        props: {
          scale: { value: 0.75, ease: "Sine.easeIn" },
          y: { value: 110, ease: "Back.easeOut" },
        },
      },
      // Tween 3 "closes" the gacha hatch and moves the egg up while enlarging it
      {
        onStart: () => {
          this.gachaHatches[this.gachaCursor].play("close");
        },
        targets: egg,
        y: 200,
        duration: this.getDelayValue(350 / rate),
        ease: "Cubic.easeIn",
      },
    );

    this.eggDropTweenChain = globalScene.tweens.chain({
      onComplete: () => {
        this.eggDropTweenChain = undefined;
        hatch.anims.timeScale = 1; // Reset the hatch animation time scale
        resolve();
      },
      tweens,
    });

    return promise;
  }

  /**
   * Pulls the specified number of eggs and returns them
   * @param pullCount - The number of eggs to pull
   * @returns An array of the pulled eggs
   */
  private pullEggs(pullCount: number): Egg[] {
    const eggs: Egg[] = [];
    for (let i = 1; i <= pullCount; i++) {
      const eggOptions: IEggOptions = {
        pulled: true,
        sourceType: this.getEggSourceType(this.gachaCursor as GachaType),
      };

      // Before creating the last egg, check if the guaranteed egg tier was already generated
      // if not, override the egg tier
      if (i === pullCount) {
        const guaranteedEggTier = this.getGuaranteedEggTierFromPullCount(pullCount);
        if (guaranteedEggTier !== EggTier.COMMON && !eggs.some(egg => egg.tier >= guaranteedEggTier)) {
          eggOptions.tier = guaranteedEggTier;
        }
      }

      const egg = new Egg(eggOptions);
      eggs.push(egg);
    }
    // Shuffle the eggs in case the guaranteed one got added as last egg
    return randSeedShuffle(eggs);
  }

  private getEggSourceType(gachaType: GachaType): EggSourceType {
    switch (gachaType) {
      case GachaType.MOVE:
        return EggSourceType.GACHA_MOVE;

      case GachaType.LEGENDARY:
        return EggSourceType.GACHA_LEGENDARY;

      case GachaType.SHINY:
        return EggSourceType.GACHA_SHINY;

      case GachaType.MARK:
        return EggSourceType.GACHA_MARK;

      default:
        return EggSourceType.GACHA_MOVE;
    }
  }
  /**
   * Handle pulling eggs from the gacha machine; plays the animations, adds the eggs, and saves game data
   * @param pullCount - The number of eggs to pull
   * @param batchSize - Number of eggs in each original guaranteed pull
   */
  async pull(pullCount = 0, batchSize = pullCount): Promise<void> {
    if (Overrides.EGG_GACHA_PULL_COUNT_OVERRIDE) {
      pullCount = Overrides.EGG_GACHA_PULL_COUNT_OVERRIDE;
      batchSize = pullCount;
    }

    this.eggGachaOptionsContainer.setVisible(false);
    this.setTransitioning(true);

    // Each original voucher-sized batch keeps its own guaranteed egg tier.
    // Regular vouchers use batches of ten, with any remainder drawn normally.
    const eggs: Egg[] = [];
    batchSize = Math.max(1, batchSize);
    for (let remaining = pullCount; remaining > 0; ) {
      const count = Math.min(remaining, batchSize);
      for (const egg of this.pullEggs(count)) {
        eggs.push(egg);
      }
      remaining -= count;
    }

    const saveSuccess = await (globalScene.currentBattle
      ? globalScene.gameData.saveAll(true, true, true)
      : globalScene.gameData.saveSystem()
    ).then(success => {
      if (!success) {
        globalScene.reset(true);
        return false;
      }
      return true;
    });

    if (!saveSuccess) {
      return;
    }

    // Preserve the original animation for a single egg. Bulk pulls go straight
    // to the totals instead of playing hundreds of drop animations.
    if (eggs.length === 1 && !this.transitionCancelled) {
      const gachaContainer = this.gachaContainers[this.gachaCursor];
      const eggSprite = globalScene.add.sprite(127, 75, "egg", `egg_${eggs[0].getKey()}`).setScale(0.5);
      gachaContainer.addAt(eggSprite, 2);
      await this.doPullAnim(eggSprite, 0).finally(() => gachaContainer.remove(eggSprite, true));
    } else if (eggs.length > 1) {
      globalScene.playSound("se/gacha_dispense");
    }

    this.showSummary(eggs);
  }

  /**
   * Get the guaranteed egg tier based on the pull count
   * @param pullCount - The number of pulls made
   * @returns The guaranteed egg tier for the given pull count
   */
  private getGuaranteedEggTierFromPullCount(pullCount: number): EggTier {
    switch (pullCount) {
      case 10:
        return EggTier.RARE;
      case 25:
        return EggTier.EPIC;
      default:
        return EggTier.COMMON;
    }
  }

  private bulkText(ko: string, en: string): string {
    return (i18next.resolvedLanguage ?? i18next.language ?? "en").toLowerCase().startsWith("ko") ? ko : en;
  }

  showSummary(eggs: Egg[]): void {
    this.summaryFinished = false;
    this.transitionCancelled = false;
    this.setTransitioning(true);
    this.eggGachaSummaryContainer.setVisible(true).setAlpha(1).removeAll(true);

    // Manaphy eggs are a separate result category, not a second count of Epic eggs.
    const grouped = new Map<string, { egg: Egg; count: number }>();
    for (const egg of eggs) {
      const key = egg.isManaphyEgg() ? "manaphy" : `tier-${egg.tier}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.count++;
      } else {
        grouped.set(key, { egg, count: 1 });
      }
    }
    const groups = [...grouped.values()].sort(
      (a, b) => Number(a.egg.isManaphyEgg()) - Number(b.egg.isManaphyEgg()) || a.egg.tier - b.egg.tier,
    );

    const width = this.eggGachaOverlay.displayWidth;
    const height = this.eggGachaOverlay.displayHeight - this.eggGachaMessageBox.displayHeight;
    const panel = addWindow(10, 6, width - 20, height - 12).setOrigin(0);
    const title = addTextObject(
      width / 2,
      12,
      this.bulkText(
        `총 획득한 알: ${eggs.length.toLocaleString("ko-KR")}개`,
        `Total eggs: ${eggs.length.toLocaleString("en-US")}`,
      ),
      TextStyle.WINDOW,
    ).setOrigin(0.5, 0);
    this.eggGachaSummaryContainer.add([panel, title]);

    const cols = Math.min(3, Math.max(1, groups.length));
    const rows = Math.max(1, Math.ceil(groups.length / cols));
    const rowHeight = (height - 36) / rows;
    const iconScale = Math.min(1, rowHeight / 50);

    groups.forEach(({ egg, count }, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const itemsInRow = Math.min(cols, groups.length - row * cols);
      const cellWidth = (width - 28) / cols;
      const x = width / 2 + (col - (itemsInRow - 1) / 2) * cellWidth;
      const y = 32 + row * rowHeight + 12 * iconScale;

      const icon = globalScene.add.sprite(x, y, "egg", `egg_${egg.getKey()}`).setScale(iconScale);
      const label = addTextObject(x, y + 13 * iconScale, egg.getEggDescriptor(), TextStyle.PARTY, {
        align: "center",
      }).setOrigin(0.5, 0);
      label.setTint(getEggTierTextTint(egg.isManaphyEgg() ? EggTier.EPIC : egg.tier));
      const quantity = addTextObject(
        x,
        y + 25 * iconScale,
        `×${count.toLocaleString(i18next.resolvedLanguage ?? "en")}`,
        TextStyle.WINDOW,
      ).setOrigin(0.5, 0);

      this.eggGachaSummaryContainer.add([icon, label, quantity]);
    });

    this.showText(this.bulkText("확인 또는 취소 버튼을 눌러 닫기", "Press confirm or cancel to close."));
    globalScene.tweens.add({
      targets: this.eggGachaOverlay,
      alpha: 0.5,
      ease: "Sine.easeOut",
      duration: this.getDelayValue(200),
      onComplete: () => {
        this.setTransitioning(false);
        this.summaryFinished = true;
        this.guardVoucherInput();
      },
    });
  }

  hideSummary() {
    this.setTransitioning(true);
    globalScene.tweens.add({
      targets: [this.eggGachaOverlay, this.eggGachaSummaryContainer],
      alpha: 0,
      duration: this.getDelayValue(250),
      ease: "Cubic.easeIn",
      onComplete: () => {
        this.eggGachaSummaryContainer.setVisible(false).setAlpha(1).removeAll(true);
        this.setTransitioning(false);
        this.summaryFinished = false;
        this.eggGachaOptionsContainer.setVisible(true);
        this.guardVoucherInput();
        this.showText(this.defaultText);
      },
    });
  }

  /**
   * Update the legendary gacha icon based on the current timestamp.
   */
  private updateLegendaryGacha(): void {
    const infoContainer = this.gachaInfoContainers[GachaType.LEGENDARY];
    const species = getPokemonSpecies(getLegendaryGachaSpeciesForTimestamp(Date.now()));
    const pokemonIcon = infoContainer.getAt(1) as Phaser.GameObjects.Sprite;
    pokemonIcon.setTexture(species.getIconAtlasKey(), species.getIconId(false));
  }

  consumeVouchers(voucherType: VoucherType, count: number): void {
    globalScene.gameData.voucherCounts[voucherType] = Math.max(
      globalScene.gameData.voucherCounts[voucherType] - count,
      0,
    );
    this.updateVoucherCounts();
  }

  updateVoucherCounts(): void {
    this.voucherCountLabels.forEach((label, type) => {
      label.setText(globalScene.gameData.voucherCounts[type].toString());
    });
  }

  showText(
    text: string,
    delay?: number,
    callback?: () => void,
    callbackDelay?: number,
    prompt?: boolean,
    promptDelay?: number,
  ): void {
    if (!text) {
      text = this.defaultText;
    }

    if (text?.indexOf("\n") === -1) {
      this.eggGachaMessageBox.setSize(320, 32);
      this.eggGachaMessageBox.setY(0);
      this.message.setY(8);
    } else {
      this.eggGachaMessageBox.setSize(320, 46);
      this.eggGachaMessageBox.setY(-14);
      this.message.setY(-6);
    }

    super.showText(text, delay, callback, callbackDelay, prompt, promptDelay);
  }

  showError(text: string): void {
    this.showText(text, undefined, () => this.showText(this.defaultText), fixedInt(1500));
  }

  setTransitioning(transitioning: boolean): void {
    if (this.transitioning === transitioning) {
      return;
    }
    this.transitioning = transitioning;
    this.transitionCancelled = false;
  }

  /** Convert a cursor index to a voucher type and eggs per voucher. */
  private static cursorToVoucher(cursor: number): [VoucherType, number] | undefined {
    switch (cursor) {
      case 0:
        return [VoucherType.REGULAR, 1];
      case 1:
        return [VoucherType.PLUS, 5];
      case 2:
        return [VoucherType.PREMIUM, 10];
      case 3:
        return [VoucherType.GOLDEN, 25];
    }
  }

  /** Check capacity and inventory again immediately before spending vouchers. */
  private getVoucherPullError(voucherType: VoucherType, count: number, eggsPerVoucher: number): string | undefined {
    const pulls = count * eggsPerVoucher;
    if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(pulls)) {
      return this.bulkText("사용 개수를 확인해주세요.", "Enter a valid voucher quantity.");
    }
    const freePulls = Overrides.EGG_FREE_GACHA_PULLS_OVERRIDE;
    const actualPulls = Overrides.EGG_GACHA_PULL_COUNT_OVERRIDE || pulls;
    if (
      !freePulls
      && !Overrides.UNLIMITED_EGG_COUNT_OVERRIDE
      && !canAddEggs(globalScene.gameData.eggs.length, actualPulls)
    ) {
      return formatEggCapacityError(i18next.t("egg:tooManyEggs"));
    }
    if (!freePulls && globalScene.gameData.voucherCounts[voucherType] < count) {
      return i18next.t("egg:notEnoughVouchers");
    }
    return undefined;
  }

  /** Calculate how many vouchers fit in the remaining egg storage. */
  private getMaxVoucherCount(voucherType: VoucherType, eggsPerVoucher: number): number {
    const freePulls = Overrides.EGG_FREE_GACHA_PULLS_OVERRIDE;
    // Bound multiplication to safe integers, even in debug/cheat modes.
    const safeLimit = Math.floor(Number.MAX_SAFE_INTEGER / eggsPerVoucher);
    const owned = globalScene.gameData.voucherCounts[voucherType];
    let high = freePulls ? 999 : Math.min(safeLimit, Math.max(0, Math.floor(owned)));
    if (!Number.isSafeInteger(high)) {
      return 0;
    }
    if (freePulls || Overrides.UNLIMITED_EGG_COUNT_OVERRIDE) {
      return high;
    }
    let low = 0;
    const current = globalScene.gameData.eggs.length;
    while (low < high) {
      const mid = low + Math.ceil((high - low) / 2);
      const actualPulls = Overrides.EGG_GACHA_PULL_COUNT_OVERRIDE || mid * eggsPerVoucher;
      if (canAddEggs(current, actualPulls)) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low;
  }

  /** A fresh confirm/cancel press is required after input from another screen. */
  private guardVoucherInput(): void {
    this.voucherInputGuardUntil = Date.now() + 300;
  }

  private closeVoucherCountDialog(): void {
    const dialog = this.voucherCountDialog;
    this.voucherCountDialog = undefined;
    if (dialog) {
      this.guardVoucherInput();
      if (dialog.open) {
        dialog.close();
      }
      dialog.remove();
    }
  }

  /** Close only the quantity dialog, without spending any vouchers. */
  private cancelVoucherCountDialog(): void {
    if (!this.voucherCountDialog) {
      return;
    }
    this.closeVoucherCountDialog();
    this.getUi().playSelect();
  }

  /**
   * Use a native numeric input so keyboard and mobile players can enter an
   * exact quantity. A native modal keeps the underlying game UI inert.
   */
  private openVoucherCountDialog(voucherType: VoucherType, eggsPerVoucher: number): boolean {
    if (this.voucherCountDialog) {
      return true;
    }
    const openedAt = Date.now();
    const max = this.getMaxVoucherCount(voucherType, eggsPerVoucher);
    if (max < 1) {
      this.showError(
        this.getVoucherPullError(voucherType, 1, eggsPerVoucher)
          ?? this.bulkText("사용 가능한 바우처가 없습니다.", "No vouchers can be used."),
      );
      return false;
    }
    this.closeVoucherCountDialog();

    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", this.bulkText("바우처 사용 개수", "Voucher quantity"));
    dialog.style.cssText =
      "width:min(340px,90vw);box-sizing:border-box;padding:20px;border:2px solid #b5c5dc;"
      + "border-radius:10px;background:#243246;color:#fff;box-shadow:0 8px 40px #000a;"
      + "font-family:system-ui,sans-serif;font-size:16px;max-height:90vh;overflow:auto;";

    const form = document.createElement("form");
    form.style.cssText = "display:grid;gap:12px;margin:0;";
    const heading = document.createElement("strong");
    const voucherNames: Partial<Record<VoucherType, string>> = {
      [VoucherType.REGULAR]: this.bulkText("일반", "Regular"),
      [VoucherType.PLUS]: this.bulkText("플러스", "Plus"),
      [VoucherType.PREMIUM]: this.bulkText("프리미엄", "Premium"),
      [VoucherType.GOLDEN]: this.bulkText("골든", "Golden"),
    };
    const voucherName = voucherNames[voucherType] ?? "";
    heading.textContent = this.bulkText(`${voucherName} 바우처 사용 개수`, `${voucherName} voucher quantity`);
    heading.style.fontSize = "18px";
    const details = document.createElement("div");
    details.textContent = this.bulkText(
      `바우처 1개당 알 ${eggsPerVoucher}개 · 최대 ${max}개 사용 가능`,
      `${eggsPerVoucher} egg(s) per voucher · Max ${max} vouchers`,
    );
    details.style.cssText = "font-size:13px;color:#d4e0f0;";

    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = "1";
    input.max = String(max);
    input.step = "1";
    input.required = true;
    input.value = "1";
    input.setAttribute("aria-label", this.bulkText("사용 개수", "Quantity"));
    input.style.cssText =
      "width:100%;min-width:0;box-sizing:border-box;padding:10px;text-align:center;"
      + "border:1px solid #a4b7ce;border-radius:6px;background:#111a29;color:#fff;font:inherit;font-size:20px;";

    const makeButton = (text: string, primary = false): HTMLButtonElement => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.style.cssText =
        "padding:10px 12px;border:1px solid #91a9c8;border-radius:6px;font:inherit;"
        + `cursor:pointer;color:#fff;background:${primary ? "#385d93" : "#354760"};`;
      return button;
    };
    const quantityRow = document.createElement("div");
    quantityRow.style.cssText = "display:grid;grid-template-columns:44px minmax(0,1fr) 44px auto;gap:5px;";
    const minus = makeButton("−");
    const plus = makeButton("+");
    const maximum = makeButton(this.bulkText("최대", "Max"));
    quantityRow.append(minus, input, plus, maximum);

    const preview = document.createElement("div");
    preview.setAttribute("aria-live", "polite");
    preview.style.cssText = "min-height:20px;overflow-wrap:anywhere;font-size:14px;";
    const buttonRow = document.createElement("div");
    buttonRow.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;";
    const cancel = makeButton(this.bulkText("취소", "Cancel"));
    const confirm = makeButton(this.bulkText("뽑기", "Pull"), true);
    // Keep this as type="button": pressing Enter in the number field must
    // never trigger implicit form submission or consume a voucher.
    buttonRow.append(cancel, confirm);
    form.append(heading, details, quantityRow, preview, buttonRow);
    dialog.append(form);

    const refresh = () => {
      const quantity = Number(input.value);
      const valid = Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= max;
      confirm.disabled = !valid;
      confirm.style.opacity = valid ? "1" : "0.5";
      if (valid) {
        const pulls = Overrides.EGG_GACHA_PULL_COUNT_OVERRIDE || quantity * eggsPerVoucher;
        preview.textContent = this.bulkText(
          `획득할 알: ${pulls.toLocaleString("ko-KR")}개`,
          `Eggs to pull: ${pulls.toLocaleString("en-US")}`,
        );
        preview.style.color = "#fff";
      } else {
        preview.textContent = this.bulkText(
          `1~${max} 사이의 정수를 입력하세요.`,
          `Enter a whole number from 1 to ${max}.`,
        );
        preview.style.color = "#ffb4b4";
      }
    };
    const adjust = (delta: number) => {
      const current = Number(input.value);
      input.value = String(Math.max(1, Math.min(max, (Number.isSafeInteger(current) ? current : 1) + delta)));
      refresh();
    };
    input.addEventListener("input", refresh);
    minus.addEventListener("click", () => adjust(-1));
    plus.addEventListener("click", () => adjust(1));
    maximum.addEventListener("click", () => {
      input.value = String(max);
      refresh();
    });
    const cancelDialog = () => {
      if (this.voucherCountDialog === dialog) {
        this.cancelVoucherCountDialog();
      }
    };
    cancel.addEventListener("click", cancelDialog);
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      cancelDialog();
    });
    // Intercept keyboard presses inside the modal, while allowing key releases
    // to reach Phaser (otherwise the key that opened the modal can stay held).
    // Numeric editing must not submit the form.
    dialog.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }
      const isCancel =
        event.key === "Escape"
        || event.code === "Escape"
        || event.code === "KeyX"
        || event.key.toLowerCase() === "x"
        || (event.key === "Backspace" && (event.target !== input || input.value === ""));
      if (isCancel) {
        event.preventDefault();
        cancelDialog();
        return;
      }
      const isActivation =
        event.key === "Enter"
        || event.code === "Enter"
        || event.code === "NumpadEnter"
        || event.key === " "
        || event.code === "Space";
      if (isActivation && (event.target === input || event.repeat || Date.now() - openedAt < 200)) {
        event.preventDefault();
      }
    });
    // Do not stop keyup: global keyboard/game input needs the release event.
    dialog.addEventListener("click", event => event.stopPropagation());

    // Block every implicit or synthetic form submission. Only an independent
    // activation of the Pull button can spend the selected vouchers.
    form.addEventListener("submit", event => event.preventDefault());
    let confirmPointerStarted = false;
    confirm.addEventListener("pointerdown", () => {
      confirmPointerStarted = true;
    });
    confirm.addEventListener("pointercancel", () => {
      confirmPointerStarted = false;
    });
    confirm.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      const hasPointerStart = confirmPointerStarted;
      confirmPointerStarted = false;
      if (this.voucherCountDialog !== dialog || Date.now() - openedAt < 200 || (event.detail > 0 && !hasPointerStart)) {
        return;
      }
      const quantity = Number(input.value);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > max) {
        refresh();
        return;
      }
      const error = this.getVoucherPullError(voucherType, quantity, eggsPerVoucher);
      if (error) {
        preview.textContent = error;
        preview.style.color = "#ffb4b4";
        this.getUi().playError();
        return;
      }
      // Close & invalidate the dialog before any voucher deduction so repeated
      // clicks, stale events and delayed form submissions cannot purchase again.
      confirm.disabled = true;
      this.closeVoucherCountDialog();
      if (!Overrides.EGG_FREE_GACHA_PULLS_OVERRIDE) {
        this.consumeVouchers(voucherType, quantity);
      }
      this.getUi().playSelect();
      // Regular vouchers retain the old 10-pull Rare guarantee. Each Plus,
      // Premium and Golden voucher is rolled as its original 5/10/25-egg batch.
      const batchSize = voucherType === VoucherType.REGULAR ? 10 : eggsPerVoucher;
      void this.pull(quantity * eggsPerVoucher, batchSize);
    });

    this.voucherCountDialog = dialog;
    document.body.append(dialog);
    dialog.showModal();
    refresh();
    input.focus();
    input.select();
    return true;
  }

  private handleVoucherSelectAction(cursor: number): boolean | undefined {
    if (cursor < 0 || cursor > 4) {
      return;
    }
    const voucher = EggGachaUiHandler.cursorToVoucher(cursor);
    if (!voucher) {
      this.getUi().revertMode();
      return true;
    }
    return this.openVoucherCountDialog(...voucher);
  }

  /**
   * Process an input received while the egg gacha UI is transitioning
   *
   * @param button - The button that was pressed
   * @returns - `true` if the success sound should be played, otherwise `undefined`
   */
  private processTransitionInput(button: Button): true | undefined {
    if (!this.transitionCancelled && (button === Button.ACTION || button === Button.CANCEL)) {
      this.transitionCancelled = true;
      // When transition is cancelled, ensure the active chain playing the egg drop animation is sped up
      // We cannot cancel it, as this would leave sprite positions at their current position in the animation
      this.eggDropTweenChain?.setTimeScale(50);
      return true;
    }
  }

  /**
   * Process an input received in the normal mode of the egg gacha UI (not transitoning, not summary)
   * @param button - The button that was pressed
   * @returns `true` if the success sound should be played, `false` if the error sound should be played, or `undefined` no input event occurred.
   */
  private processNormalInput(button: Button): boolean | undefined {
    const ui = this.getUi();
    let success: boolean | undefined;
    switch (button) {
      case Button.ACTION:
        return this.handleVoucherSelectAction(this.cursor);
      case Button.CANCEL:
        ui.revertMode();
        success = true;
        break;
      case Button.UP:
        if (this.cursor) {
          success = this.setCursor(this.cursor - 1);
        }
        break;
      case Button.DOWN:
        if (this.cursor < 4) {
          success = this.setCursor(this.cursor + 1);
        }
        break;
      case Button.LEFT:
        if (this.gachaCursor) {
          success = this.setGachaCursor(this.gachaCursor - 1);
        }
        break;
      case Button.RIGHT:
        if (this.gachaCursor < Object.keys(GachaType).length - 1) {
          success = this.setGachaCursor(this.gachaCursor + 1);
        }
        break;
    }

    // Return undefined here because we do not play error sound in case of failed directional movements
    return success || undefined;
  }

  /**
   * Handles an input event that occurs while the egg gacha summary is visible
   * @param button - The button that was pressed
   * @returns `true` if an input event occurred and the select sound should be played, otherwise `undefined`
   */
  private processSummaryInput(button: Button): true | undefined {
    if (this.summaryFinished && (button === Button.ACTION || button === Button.CANCEL)) {
      this.guardVoucherInput();
      this.hideSummary();
      return true;
    }
  }

  /**
   *
   * @param button - The button that was pressed
   * @returns - Whether an input event occured.
   */
  processInput(button: Button): boolean {
    // The modal owns other inputs, but a mapped gamepad/game cancel closes only the dialog.
    if (this.voucherCountDialog) {
      if (button === Button.CANCEL) {
        this.cancelVoucherCountDialog();
      }
      return true;
    }
    // ACTION/CANCEL can repeat while held or arrive after the dialog closed.
    // Extend the short guard on repeated inputs until the player pauses.
    if ((button === Button.ACTION || button === Button.CANCEL) && Date.now() < this.voucherInputGuardUntil) {
      this.guardVoucherInput();
      return true;
    }
    let success: boolean | undefined;
    if (this.transitioning) {
      success = this.processTransitionInput(button);
    } else if (this.eggGachaSummaryContainer.visible) {
      success = this.processSummaryInput(button);
    } else {
      success = this.processNormalInput(button);
    }

    if (success === undefined) {
      return false;
    }
    if (success) {
      this.getUi().playSelect();
    } else {
      this.getUi().playError();
    }
    return true;
  }

  setCursor(cursor: number): boolean {
    const ret = super.setCursor(cursor);

    if (!this.cursorObj) {
      this.cursorObj = globalScene.add.image(0, 0, "cursor");
      this.eggGachaOptionsContainer.add(this.cursorObj);
    }

    this.cursorObj.setScale(this.scale * 6);
    this.cursorObj.setPositionRelative(this.eggGachaOptionSelectBg, 10, 9 + (48 + this.cursor * 96) * this.scale);

    return ret;
  }

  setGachaCursor(cursor: number): boolean {
    const oldCursor = this.gachaCursor;

    const changed = oldCursor !== cursor;

    if (changed) {
      this.gachaCursor = cursor;

      this.setTransitioning(true);

      globalScene.tweens.add({
        targets: this.gachaContainers,
        duration: this.eggGachaContainer.visible ? 500 : 0,
        x: (_target, _key, _value, index) => 180 * (index - cursor),
        ease: "Cubic.easeInOut",
        onComplete: () => this.setTransitioning(false),
      });
    }

    return changed;
  }

  legendaryGachaTimer(): void {
    if (this.playTimeTimer) {
      this.playTimeTimer.destroy();
      this.playTimeTimer = null;
    }
    this.playTimeTimer = globalScene.time.addEvent({
      loop: true,
      delay: fixedInt(1000),
      callback: () => {
        this.legendaryExpiration.setText(this.getLegendaryGachaTimeLeft());
      },
    });
  }

  getLegendaryGachaTimeLeft(): string {
    // 86400000 is the number of miliseconds in one day
    const msUntilMidnight = 86400000 - (Date.now() % 86400000);
    const hours = `${Math.floor(msUntilMidnight / 3600000)}`;
    const minutes = `${Math.floor((msUntilMidnight % 3600000) / 60000)}`;
    const seconds = `${Math.floor((msUntilMidnight % 60000) / 1000)}`;

    return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}:${seconds.padStart(2, "0")}`;
  }

  clear(): void {
    this.closeVoucherCountDialog();
    super.clear();
    this.setGachaCursor(-1);
    this.eggGachaContainer.setVisible(false);
    if (this.playTimeTimer) {
      this.playTimeTimer.destroy();
      this.playTimeTimer = null;
    }
    this.eggGachaContainer.setActive(false);
  }
}
