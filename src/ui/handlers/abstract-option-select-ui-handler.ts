import { globalScene } from "#app/global-scene";
import { Button } from "#enums/buttons";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { addBBCodeTextObject, addTextObject, getTextColor, getTextStyleOptions } from "#ui/text";
import { UiHandler } from "#ui/ui-handler";
import { addWindow } from "#ui/ui-theme";
import { fixedInt, rgbHexToRgba } from "#utils/common";
import { argbFromRgba } from "@material/material-color-utilities";
import BBCodeText from "phaser3-rex-plugins/plugins/gameobjects/tagtext/bbcodetext/BBCodeText";

export interface OptionSelectConfig {
  xOffset?: number;
  yOffset?: number;
  options: OptionSelectItem[];
  maxOptions?: number;
  delay?: number;
  noCancel?: boolean;
  supportHover?: boolean;
  /** Enables a visible scrollbar and mouse-wheel navigation for long option lists. */
  showScrollbar?: boolean;
  /** Opt-in: keep the window inside the horizontal canvas bounds. */
  fitToScreen?: boolean;
  /** Opt-in: show the selected option in a fixed panel left of the list. */
  fixedDetails?: boolean;
  /** Optional list width fraction for fixed-detail menus. */
  fixedDetailsListFraction?: number;
}

export interface OptionSelectItem {
  label: string;
  /** Optional HP bar (0..1), drawn only in fit-to-screen menus. */
  hpRatio?: number;
  handler: () => boolean;
  onHover?: () => void;
  detail?: { title: string; description: string; lines?: { text: string; color: string }[] };
  skip?: boolean;
  keepOpen?: boolean;
  overrideSound?: boolean;
  style?: TextStyle;
  /** Optional per-option text color (hex #RRGGBB), used for trainer-card choices. */
  textColor?: string;
  /** Optional standalone texture for an icon shown before this option label. */
  iconTexture?: string;
  item?: string;
  itemArgs?: any[];
}

const scrollUpLabel = "↑";
const scrollDownLabel = "↓";

export abstract class AbstractOptionSelectUiHandler extends UiHandler {
  protected optionSelectContainer: Phaser.GameObjects.Container;
  protected optionSelectTextContainer: Phaser.GameObjects.Container;
  protected optionSelectBg: Phaser.GameObjects.NineSlice;
  protected optionSelectText: BBCodeText;
  protected optionSelectIcons: Phaser.GameObjects.Sprite[];
  private optionHpBars: Phaser.GameObjects.Rectangle[] = [];
  private fixedDetailPanel: Phaser.GameObjects.Container | null = null;
  private fixedDetailTitle: Phaser.GameObjects.Text | null = null;
  private fixedDetailBody: Phaser.GameObjects.Text | null = null;
  private fixedDetailColoredRows: Phaser.GameObjects.Text[] = [];
  private fixedDetailWidth = 0;
  private fixedDetailHeight = 0;
  private fixedDetailRows: Phaser.GameObjects.Zone[] = [];

  protected config: OptionSelectConfig | null;

  protected blockInput: boolean;

  protected scrollCursor = 0;
  protected fullCursor = 0;

  protected scale = 0.1666666667;

  private cursorObj: Phaser.GameObjects.Image | null;
  private scrollbarTrack: Phaser.GameObjects.Rectangle | null = null;
  private scrollbarThumb: Phaser.GameObjects.Rectangle | null = null;
  private readonly onOptionWheel = (
    _pointer: Phaser.Input.Pointer,
    _currentlyOver: Phaser.GameObjects.GameObject[],
    _deltaX: number,
    deltaY: number,
  ): void => {
    if (!this.config?.showScrollbar || !this.optionSelectContainer?.visible || this.blockInput) {
      return;
    }
    if (globalScene.ui.getMode() !== this.mode || deltaY === 0) {
      return;
    }
    const next = this.fullCursor + (deltaY > 0 ? 1 : -1);
    const max = this.unskippedIndices.length - 1;
    if (next >= 0 && next <= max) {
      this.setCursor(next);
      if (this.config.supportHover) {
        this.config.options[this.unskippedIndices[this.fullCursor]]?.onHover?.();
      }
      globalScene.ui.playSelect();
    }
  };

  protected unskippedIndices: number[] = [];

  protected defaultTextStyle: TextStyle = TextStyle.WINDOW;
  protected textContent: string;

  abstract getWindowWidth(): number;

  getWindowHeight(): number {
    return (Math.min((this.config?.options || []).length, this.config?.maxOptions || 99) + 1) * 96 * this.scale;
  }

  setup() {
    const ui = this.getUi();

    this.optionSelectContainer = globalScene.add.container(globalScene.scaledCanvas.width - 1, -48);
    this.optionSelectContainer.setName(`option-select-${this.mode ? UiMode[this.mode] : "UNKNOWN"}`);
    this.optionSelectContainer.setVisible(false);
    ui.add(this.optionSelectContainer);

    this.optionSelectBg = addWindow(0, 0, this.getWindowWidth(), this.getWindowHeight());
    this.optionSelectBg.setName("option-select-bg");
    this.optionSelectBg.setOrigin(1, 1);
    this.optionSelectContainer.add(this.optionSelectBg);

    this.optionSelectTextContainer = globalScene.add.container(0, 0);
    this.optionSelectContainer.add(this.optionSelectTextContainer);

    this.optionSelectIcons = [];

    this.scale = getTextStyleOptions(TextStyle.WINDOW).scale;
  }

  private getOptionTextColor(option: OptionSelectItem): string {
    return option.textColor && /^#[0-9a-fA-F]{6}$/.test(option.textColor)
      ? option.textColor
      : getTextColor(option.style ?? TextStyle.WINDOW, false);
  }

  protected setupOptions() {
    const configOptions = this.config?.options ?? [];

    const options: OptionSelectItem[] = configOptions;

    this.unskippedIndices = this.getUnskippedIndices(configOptions);

    if (this.optionSelectText) {
      if (this.optionSelectText instanceof BBCodeText) {
        try {
          this.optionSelectText.destroy();
        } catch (error) {
          console.error("Error while destroying optionSelectText:", error);
        }
      } else {
        console.warn("optionSelectText is not an instance of BBCodeText.");
      }
    }

    if (this.optionSelectIcons?.length > 0) {
      this.optionSelectIcons.map(i => i.destroy());
      this.optionSelectIcons.splice(0, this.optionSelectIcons.length);
    }

    this.clearOptionHpBars();
    const optionsWithScroll =
      this.config?.options && this.config?.options.length > this.config?.maxOptions!
        ? this.getOptionsWithScroll()
        : options;

    // Setting the initial text to establish the width of the select object. We consider all options, even ones that are not displayed,
    // Except in the case of autocomplete, where we don't want to set up a text element with potentially hundreds of lines.
    const optionsForWidth = globalScene.ui.getMode() === UiMode.AUTO_COMPLETE ? optionsWithScroll : options;
    this.optionSelectText = addBBCodeTextObject(
      0,
      0,
      optionsForWidth
        .map(o =>
          o.item || o.iconTexture
            ? `[shadow=${getTextColor(o.style ?? this.defaultTextStyle, true)}][color=${this.getOptionTextColor(o)}]    ${o.label}[/color][/shadow]`
            : `[shadow=${getTextColor(o.style ?? this.defaultTextStyle, true)}][color=${this.getOptionTextColor(o)}]${o.label}[/color][/shadow]`,
        )
        .join("\n"),
      TextStyle.WINDOW,
      { maxLines: options.length, lineSpacing: 12 },
    );
    this.optionSelectText.setOrigin(0, 0);
    this.optionSelectText.setName("text-option-select");
    this.optionSelectTextContainer.add(this.optionSelectText);
    this.optionSelectContainer.setPosition(
      globalScene.scaledCanvas.width - 1 - (this.config?.xOffset || 0),
      -48 + (this.config?.yOffset || 0),
    );
    const hasHpBars = !!this.config?.fitToScreen && options.some(o => o.hpRatio !== undefined);
    const hpBarSpace = hasHpBars ? 48 : 0;
    const naturalTextWidth = this.optionSelectText.displayWidth;
    const naturalTextScaleX = this.optionSelectText.scaleX;
    const preferredWidth = Math.max(naturalTextWidth + 24 + hpBarSpace, this.getWindowWidth());
    // Preserve the existing layout for all other menus. The window is right-anchored.
    const maxWidth = Math.max(1, this.optionSelectContainer.x - 4);
    this.optionSelectBg.width = this.config?.fixedDetails
      ? Math.min(maxWidth, Math.floor(globalScene.scaledCanvas.width * (this.config.fixedDetailsListFraction ?? 0.42)))
      : this.config?.fitToScreen
        ? Math.min(preferredWidth, maxWidth)
        : preferredWidth;
    this.optionSelectBg.height = this.getWindowHeight();
    this.updateOptionScrollbar();
    this.optionSelectTextContainer.setPosition(
      this.optionSelectBg.x - this.optionSelectBg.width + 12 + 24 * this.scale,
      this.optionSelectBg.y - this.optionSelectBg.height + 2 + 42 * this.scale,
    );

    // Now that the container and background widths are established, we can set up the proper text restricted to visible options
    this.textContent = optionsWithScroll
      .map(o =>
        o.item || o.iconTexture
          ? `[shadow=${getTextColor(o.style ?? this.defaultTextStyle, true)}][color=${this.getOptionTextColor(o)}]    ${o.label}[/color][/shadow]`
          : `[shadow=${getTextColor(o.style ?? this.defaultTextStyle, true)}][color=${this.getOptionTextColor(o)}]${o.label}[/color][/shadow]`,
      )
      .join("\n");
    this.optionSelectText.setText(this.textContent);
    if (this.config?.fitToScreen || this.config?.fixedDetails) {
      const textBudget = Math.max(1, this.optionSelectBg.width - 24 - hpBarSpace);
      // Only compress horizontally if necessary, preserving vertical row/cursor alignment.
      const fit = Math.min(1, textBudget / Math.max(1, naturalTextWidth));
      this.optionSelectText.setScale(naturalTextScaleX * fit, this.optionSelectText.scaleY);
    }
    if (hasHpBars) {
      this.drawOptionHpBars(optionsWithScroll);
    }

    // Icons use the visible rows, not the full list indices, so scrolling
    // keeps each badge aligned with its title.
    optionsWithScroll.forEach((option, row) => {
      if (!option.iconTexture || !globalScene.textures.exists(option.iconTexture)) {
        return;
      }
      const icon = globalScene.add.sprite(0, 0, option.iconTexture).setOrigin(0.5);
      // Fit into the existing option row without stretching large source textures.
      const maxSize = 11;
      icon.setScale(Math.min(maxSize / icon.width, maxSize / icon.height));
      icon.setPositionRelative(this.optionSelectText, 36 * this.scale, 7 + row * (114 * this.scale - 3));
      this.optionSelectTextContainer.add(icon);
      this.optionSelectIcons.push(icon);
    });

    options.forEach((option: OptionSelectItem, i: number) => {
      if (option.item) {
        const itemIcon = globalScene.add.sprite(0, 0, "items", option.item);
        itemIcon.setScale(3 * this.scale);
        this.optionSelectIcons.push(itemIcon);

        this.optionSelectTextContainer.add(itemIcon);

        itemIcon.setPositionRelative(this.optionSelectText, 36 * this.scale, 7 + i * (114 * this.scale - 3));

        if (option.item === "candy") {
          const itemOverlayIcon = globalScene.add.sprite(0, 0, "items", "candy_overlay");
          itemOverlayIcon.setScale(3 * this.scale);
          this.optionSelectIcons.push(itemOverlayIcon);

          this.optionSelectTextContainer.add(itemOverlayIcon);

          itemOverlayIcon.setPositionRelative(this.optionSelectText, 36 * this.scale, 7 + i * (114 * this.scale - 3));

          if (option.itemArgs) {
            itemIcon.setTint(argbFromRgba(rgbHexToRgba(option.itemArgs[0])));
            itemOverlayIcon.setTint(argbFromRgba(rgbHexToRgba(option.itemArgs[1])));
          }
        }
      }
    });
  }

  /** The panel is anchored to the menu, not the mouse. Its bounds never depend on the description. */
  private createFixedDetailPanel(): void {
    this.destroyFixedDetailPanel();
    if (!this.config?.fixedDetails) {
      return;
    }
    const left = 4;
    const gap = 4;
    const width = Math.floor(this.optionSelectContainer.x - this.optionSelectBg.width - gap - left);
    const height = Math.floor(globalScene.scaledCanvas.height + this.optionSelectContainer.y - 4);
    if (width < 32 || height < 32) {
      return;
    }
    this.fixedDetailWidth = width;
    this.fixedDetailHeight = height;
    const panel = globalScene.add.container(left - this.optionSelectContainer.x, -height);
    panel.setName("option-select-fixed-details");
    panel.add(addWindow(0, 0, width, height).setOrigin(0, 0));
    this.fixedDetailTitle = addTextObject(7, 6, "", TextStyle.WINDOW).setOrigin(0, 0).setColor("#ffce80");
    this.fixedDetailBody = addTextObject(7, 23, "", TextStyle.WINDOW).setOrigin(0, 0);
    panel.add([this.fixedDetailTitle, this.fixedDetailBody]);
    this.optionSelectContainer.add(panel);
    this.fixedDetailPanel = panel;
    this.updateFixedDetailPanel();

    // Strategy lists have no scrolling. Stable hit zones let the mouse or touch
    // select a row without moving the panel or confirming a strategy on hover.
    if (this.config.maxOptions && this.config.options.length > this.config.maxOptions) {
      return;
    }
    const rowHeight = 114 * this.scale - 3;
    const rowX = -this.optionSelectBg.width + 6;
    const rowY = -this.optionSelectBg.height + 2 + 42 * this.scale;
    this.unskippedIndices.forEach((optionIndex, index) => {
      const zone = globalScene.add
        .zone(rowX, rowY + optionIndex * rowHeight, this.optionSelectBg.width - 12, rowHeight)
        .setOrigin(0, 0)
        .setInteractive();
      const select = () => {
        if (
          !this.config?.fixedDetails
          || !this.optionSelectContainer.visible
          || this.blockInput
          || globalScene.ui.getMode() !== this.mode
          || this.fullCursor === index
        ) {
          return;
        }
        this.setCursor(index);
        globalScene.ui.playSelect();
      };
      zone.on("pointerover", select);
      zone.on("pointerdown", select);
      this.optionSelectContainer.add(zone);
      this.fixedDetailRows.push(zone);
    });
  }

  /** Wrap at the real text scale; reduce the font only when the full text needs more room. */
  private updateFixedDetailPanel(): void {
    const title = this.fixedDetailTitle;
    const body = this.fixedDetailBody;
    if (!title || !body || !this.config?.fixedDetails) {
      return;
    }
    const detail = this.config.options[this.unskippedIndices[this.fullCursor]]?.detail;
    const width = this.fixedDetailWidth - 14;
    const height = this.fixedDetailHeight - 30;
    title.setText(detail?.title ?? "").setScale(this.scale);
    title.setScale(Math.min(this.scale, width / Math.max(1, title.width), 15 / Math.max(1, title.height)));
    // Keep the translated slot summary and every effect; do not truncate long descriptions.
    for (const row of this.fixedDetailColoredRows) {
      row.destroy();
    }
    this.fixedDetailColoredRows = [];
    body.setText(detail?.description ?? "");
    if (detail?.lines?.length) {
      const rows = [
        body,
        ...detail.lines.map(line => {
          const row = addTextObject(7, 23, line.text, TextStyle.WINDOW).setOrigin(0, 0).setColor(line.color);
          this.fixedDetailPanel!.add(row);
          this.fixedDetailColoredRows.push(row);
          return row;
        }),
      ];
      let scale = this.scale * 0.68;
      for (let attempt = 0; attempt < 30; attempt++) {
        let y = 23;
        for (const row of rows) {
          row.setScale(scale).setWordWrapWidth(Math.max(1, Math.floor(width / scale)), true);
          row.y = y;
          y += row.displayHeight + 1;
        }
        if (y <= this.fixedDetailHeight - 4 && rows.every(row => row.displayWidth <= width)) {
          break;
        }
        scale *= 0.9;
      }
      return;
    }
    body.y = 23;
    let scale = this.scale * 0.68;
    for (let attempt = 0; attempt < 24; attempt++) {
      body.setScale(scale);
      body.setWordWrapWidth(Math.max(1, Math.floor(width / scale)), true);
      if (body.displayHeight <= height && body.displayWidth <= width) {
        break;
      }
      scale *= 0.92;
    }
    // Account for unusually long localized strings and rounding at the wrap boundary.
    body.setScale(Math.min(body.scaleX, width / Math.max(1, body.width), height / Math.max(1, body.height)));
  }

  private destroyFixedDetailPanel(): void {
    for (const zone of this.fixedDetailRows) {
      zone.destroy();
    }
    this.fixedDetailRows = [];
    this.fixedDetailColoredRows = [];
    this.fixedDetailPanel?.destroy();
    this.fixedDetailPanel = null;
    this.fixedDetailTitle = null;
    this.fixedDetailBody = null;
  }

  private clearOptionHpBars(): void {
    for (const bar of this.optionHpBars) {
      bar.destroy();
    }
    this.optionHpBars = [];
  }

  private drawOptionHpBars(options: OptionSelectItem[]): void {
    const width = 34;
    const height = 4;
    // Right-align all bars with a gap for the optional scrollbar.
    const x = this.optionSelectBg.width - (12 + 24 * this.scale) - 12 - width;
    options.forEach((option, row) => {
      if (option.hpRatio === undefined || !Number.isFinite(option.hpRatio)) {
        return;
      }
      const ratio = Math.max(0, Math.min(1, option.hpRatio));
      const y = 7 + row * (114 * this.scale - 3);
      const background = globalScene.add.rectangle(x, y, width, height, 0x17151c).setOrigin(0, 0.5);
      this.optionSelectTextContainer.add(background);
      this.optionHpBars.push(background);
      if (ratio > 0) {
        const color = ratio > 0.5 ? 0x55cc77 : ratio > 0.2 ? 0xe5bd45 : 0xe55c5c;
        const fill = globalScene.add.rectangle(x, y, Math.max(1, width * ratio), height, color).setOrigin(0, 0.5);
        this.optionSelectTextContainer.add(fill);
        this.optionHpBars.push(fill);
      }
    });
  }

  /** Draw only for explicitly opted-in menus; other option windows are unchanged. */
  private updateOptionScrollbar(): void {
    const count = this.config?.options.length ?? 0;
    const pageSize = this.config?.maxOptions ?? count;
    if (!this.config?.showScrollbar || count <= pageSize) {
      this.scrollbarTrack?.setVisible(false);
      this.scrollbarThumb?.setVisible(false);
      return;
    }

    const height = Math.max(12, this.optionSelectBg.height - 13);
    const x = this.optionSelectBg.x - 6;
    const y = this.optionSelectBg.y - this.optionSelectBg.height + 6;
    if (!this.scrollbarTrack) {
      this.scrollbarTrack = globalScene.add.rectangle(x, y, 3, height, 0x77717f, 0.75).setOrigin(0.5, 0);
      this.optionSelectContainer.add(this.scrollbarTrack);
    }
    if (!this.scrollbarThumb) {
      this.scrollbarThumb = globalScene.add.rectangle(x, y, 3, 16, 0xf4efff, 1).setOrigin(0.5, 0);
      this.optionSelectContainer.add(this.scrollbarThumb);
    }
    const thumbHeight = Math.max(12, height * (pageSize / count));
    const maxScroll = Math.max(1, count - pageSize + 1);
    const progress = Math.max(0, Math.min(1, this.scrollCursor / maxScroll));
    this.scrollbarTrack.setPosition(x, y).setSize(3, height).setDisplaySize(3, height).setVisible(true);
    this.scrollbarThumb
      .setPosition(x, y + (height - thumbHeight) * progress)
      .setSize(3, thumbHeight)
      .setDisplaySize(3, thumbHeight)
      .setVisible(true);
  }

  show(args: any[]): boolean {
    if (args.length === 0 || !args[0].hasOwnProperty("options") || args[0].options.length === 0) {
      return false;
    }

    super.show(args);

    this.config = args[0] as OptionSelectConfig;
    this.setupOptions();

    globalScene.ui.bringToTop(this.optionSelectContainer);

    this.optionSelectContainer.setVisible(true);
    this.scrollCursor = 0;
    this.fullCursor = 0;
    this.setCursor(0);
    if (this.config.fixedDetails) {
      globalScene.ui.hideTooltip();
    }
    this.createFixedDetailPanel();
    if (this.config.showScrollbar) {
      globalScene.input.off("wheel", this.onOptionWheel);
      globalScene.input.on("wheel", this.onOptionWheel);
    }

    if (this.config.delay) {
      this.blockInput = true;
      this.optionSelectTextContainer.setAlpha(0.5);
      this.cursorObj?.setAlpha(0.8);
      globalScene.time.delayedCall(fixedInt(this.config.delay), () => this.unblockInput());
    }

    if (this.config?.supportHover) {
      // handle hover code if the element supports hover-handlers and the option has the optional hover-handler set.
      this.config?.options[this.unskippedIndices[this.fullCursor]]?.onHover?.();
    }

    return true;
  }

  processInput(button: Button): boolean {
    const ui = this.getUi();

    let success = false;

    let playSound = true;

    if (button === Button.ACTION || button === Button.CANCEL) {
      if (this.blockInput) {
        ui.playError();
        return false;
      }

      success = true;
      if (button === Button.CANCEL) {
        if (this.config?.maxOptions && this.config.options.length > this.config.maxOptions) {
          this.setCursor(this.unskippedIndices.length - 1);
        } else if (!this.config?.noCancel) {
          this.setCursor(this.unskippedIndices.length - 1);
        } else {
          return false;
        }
      }
      const config = this.config;
      const modeVersion = ui.getModeChangeVersion();
      const option = config?.options[this.unskippedIndices[this.fullCursor]];
      if (option?.handler()) {
        // Only auto-close if the callback did not already request a
        // transition or replace this options menu.
        if (!option.keepOpen && this.config === config && ui.getModeChangeVersion() === modeVersion) {
          void ui.revertMode();
        }
        playSound = !option.overrideSound;
      } else {
        ui.playError();
      }
    } else if (button === Button.SUBMIT && ui.getMode() === UiMode.AUTO_COMPLETE) {
      success = true;
      const config = this.config;
      const modeVersion = ui.getModeChangeVersion();
      const option = config?.options[this.unskippedIndices[this.fullCursor]];
      if (option?.handler()) {
        // Only auto-close if the callback did not already request a
        // transition or replace this options menu.
        if (!option.keepOpen && this.config === config && ui.getModeChangeVersion() === modeVersion) {
          void ui.revertMode();
        }
        playSound = !option.overrideSound;
      } else {
        ui.playError();
      }
    } else {
      switch (button) {
        case Button.UP:
          if (this.fullCursor === 0) {
            success = this.setCursor(this.unskippedIndices.length - 1);
          } else if (this.fullCursor) {
            success = this.setCursor(this.fullCursor - 1);
          }
          break;
        case Button.DOWN:
          if (this.fullCursor < this.unskippedIndices.length - 1) {
            success = this.setCursor(this.fullCursor + 1);
          } else {
            success = this.setCursor(0);
          }
          break;
      }
      if (this.config?.supportHover) {
        // handle hover code if the element supports hover-handlers and the option has the optional hover-handler set.
        this.config?.options[this.unskippedIndices[this.fullCursor]]?.onHover?.();
      }
    }

    if (success && playSound) {
      ui.playSelect();
    }

    return success;
  }

  unblockInput(): void {
    if (!this.blockInput) {
      return;
    }

    this.blockInput = false;
    this.optionSelectTextContainer.setAlpha(1);
    this.cursorObj?.setAlpha(1);
  }

  getOptionsWithScroll(): OptionSelectItem[] {
    if (!this.config) {
      return [];
    }

    const options = this.config.options.slice(0);

    if (!this.config.maxOptions || this.config.options.length < this.config.maxOptions) {
      return options;
    }

    const optionsScrollTotal = options.length;
    const optionStartIndex = this.scrollCursor;
    const optionEndIndex = Math.min(
      optionsScrollTotal,
      optionStartIndex
        + (!optionStartIndex || this.scrollCursor + (this.config.maxOptions - 1) >= optionsScrollTotal
          ? this.config.maxOptions - 1
          : this.config.maxOptions - 2),
    );

    if (this.config?.maxOptions && options.length > this.config.maxOptions) {
      options.splice(optionEndIndex, optionsScrollTotal);
      options.splice(0, optionStartIndex);
      if (optionStartIndex) {
        options.unshift({
          label: scrollUpLabel,
          handler: () => true,
          style: this.defaultTextStyle,
        });
      }
      if (optionEndIndex < optionsScrollTotal) {
        options.push({
          label: scrollDownLabel,
          handler: () => true,
          style: this.defaultTextStyle,
        });
      }
    }

    return options;
  }

  getUnskippedIndices(options: OptionSelectItem[]) {
    const unskippedIndices = options
      .map((option, index) => (option.skip ? null : index)) // Map to index or null if skipped
      .filter(index => index !== null) as number[];
    return unskippedIndices;
  }

  setCursor(fullCursor: number): boolean {
    const changed = this.fullCursor !== fullCursor;

    if (changed && this.config?.maxOptions && this.config.options.length > this.config.maxOptions) {
      // If the fullCursor is the last possible value, we go to the bottom
      if (fullCursor === this.unskippedIndices.length - 1) {
        this.fullCursor = fullCursor;
        this.cursor = this.config.maxOptions - (this.config.options.length - this.unskippedIndices[fullCursor]);
        this.scrollCursor = this.config.options.length - this.config.maxOptions + 1;
        // If the fullCursor is the first possible value, we go to the top
      } else if (fullCursor === 0) {
        this.fullCursor = fullCursor;
        this.cursor = this.unskippedIndices[fullCursor];
        this.scrollCursor = 0;
      } else {
        const isDown = fullCursor && fullCursor > this.fullCursor;

        if (isDown) {
          // If there are skipped options under the next selection, we show them
          const jumpFromCurrent = this.unskippedIndices[fullCursor] - this.unskippedIndices[this.fullCursor];
          const skipsFromNext = this.unskippedIndices[fullCursor + 1] - this.unskippedIndices[fullCursor] - 1;

          if (this.cursor + jumpFromCurrent + skipsFromNext >= this.config.maxOptions - 1) {
            this.fullCursor = fullCursor;
            this.cursor = this.config.maxOptions - 2 - skipsFromNext;
            this.scrollCursor = this.unskippedIndices[this.fullCursor] - this.cursor + 1;
          } else {
            this.fullCursor = fullCursor;
            this.cursor = this.unskippedIndices[fullCursor] - this.scrollCursor + (this.scrollCursor ? 1 : 0);
          }
        } else {
          const jumpFromPrevious = this.unskippedIndices[fullCursor] - this.unskippedIndices[fullCursor - 1];

          if (this.cursor - jumpFromPrevious < 1) {
            this.fullCursor = fullCursor;
            this.cursor = 1;
            this.scrollCursor = this.unskippedIndices[this.fullCursor] - this.cursor + 1;
          } else {
            this.fullCursor = fullCursor;
            this.cursor = this.unskippedIndices[fullCursor] - this.scrollCursor + (this.scrollCursor ? 1 : 0);
          }
        }
      }
    } else {
      this.fullCursor = fullCursor;
      this.cursor = this.unskippedIndices[fullCursor];
    }

    this.setupOptions();
    this.updateOptionScrollbar();

    if (!this.cursorObj) {
      this.cursorObj = globalScene.add.image(0, 0, "cursor");
      this.optionSelectContainer.add(this.cursorObj);
    }

    this.cursorObj.setScale(this.scale * 6);
    this.cursorObj.setPositionRelative(
      this.optionSelectBg,
      12,
      102 * this.scale + this.cursor * (114 * this.scale - 3),
    );

    this.updateFixedDetailPanel();
    return changed;
  }

  clear() {
    this.destroyFixedDetailPanel();
    globalScene.input.off("wheel", this.onOptionWheel);
    this.clearOptionHpBars();
    super.clear();
    this.config = null;
    this.optionSelectContainer.setVisible(false);
    this.scrollbarTrack?.setVisible(false);
    this.scrollbarThumb?.setVisible(false);
    this.fullCursor = 0;
    this.scrollCursor = 0;
    this.eraseCursor();
  }

  eraseCursor() {
    if (this.cursorObj) {
      this.cursorObj.destroy();
    }
    this.cursorObj = null;
  }
}
