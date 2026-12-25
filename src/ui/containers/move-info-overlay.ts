import type { InfoToggle } from "#app/battle-scene";
import { globalScene } from "#app/global-scene";
import { MoveCategory } from "#enums/move-category";
import { PokemonType } from "#enums/pokemon-type";
import { TextStyle } from "#enums/text-style";
import type { Move } from "#moves/move";
import { getMoveInfoTags } from "#ui/move-info-tags";
import { MOVE_TAG_ROW_HEIGHT, MoveTagStrip } from "#ui/move-tag-strip";
import { addTextObject } from "#ui/text";
import { addWindow } from "#ui/ui-theme";
import { fixedInt, getLocalizedSpriteKey } from "#utils/common";
import i18next from "i18next";

export interface MoveInfoOverlaySettings {
  /**
   * If true, showing the overlay will only set it to active and populate the fields
   * and the handler using this field has to manually call `setVisible` later.
   */
  delayVisibility?: boolean;
  /** Whether the effect box should be on top */
  top?: boolean;
  /** Whether the effect box should be on the right */
  right?: boolean;
  /** Whether the effect box should be on the side. Overrides the `top` param if `true`. */
  onSide?: boolean;
  /** `x` position of the component, unaffected by scaling */
  x?: number;
  /** `y` position of the component, unaffected by scaling */
  y?: number;
  /** Width of the component, unaffected by scaling. Defaults to half the screen width. */
  width?: number;
  /** Whether to display the small secondary box */
  hideEffectBox?: boolean;
  hideBg?: boolean;
}

const EFF_HEIGHT = 48;
const EFF_WIDTH = 82;
const DESC_HEIGHT = 48;
const BORDER = 8;
const GLOBAL_SCALE = 6;

export class MoveInfoOverlay extends Phaser.GameObjects.Container implements InfoToggle {
  public active = false;

  private desc: Phaser.GameObjects.Text;
  private descStartY: number;
  private descViewport: { x: number; y: number; width: number; height: number };
  private descMaskRect: Phaser.GameObjects.Graphics;
  private tagStrip: MoveTagStrip;
  private descScroll: Phaser.Tweens.Tween | null = null;

  private val: Phaser.GameObjects.Container;
  private pp: Phaser.GameObjects.Text;
  private pow: Phaser.GameObjects.Text;
  private acc: Phaser.GameObjects.Text;
  private typ: Phaser.GameObjects.Sprite;
  private cat: Phaser.GameObjects.Sprite;
  private descBg: Phaser.GameObjects.NineSlice;

  private options: MoveInfoOverlaySettings;

  constructor(options?: MoveInfoOverlaySettings) {
    if (options?.onSide) {
      options.top = false;
    }
    super(globalScene, options?.x, options?.y);
    this.setScale(1);
    this.options = options || {};

    // prepare the description box
    const width = options?.width || MoveInfoOverlay.getWidth(); // we always want this to be half a window wide
    this.descBg = addWindow(
      options?.onSide && !options?.right ? EFF_WIDTH : 0,
      options?.top ? EFF_HEIGHT : 0,
      width - (options?.onSide ? EFF_WIDTH : 0),
      DESC_HEIGHT,
    );
    this.descBg.setOrigin(0, 0);
    this.add(this.descBg);

    // set up the description; wordWrap uses true pixels, unaffected by any scaling, while other values are affected
    const descX = (options?.onSide && !options?.right ? EFF_WIDTH : 0) + BORDER;
    this.descStartY = (options?.top ? EFF_HEIGHT : 0) + BORDER - 2;
    const descWidth = Math.max(1, width - (options?.onSide ? EFF_WIDTH : 0) - BORDER * 2);
    this.desc = addTextObject(
      descX,
      this.descStartY,
      "",
      TextStyle.BATTLE_INFO,
      {
        wordWrap: {
          width: descWidth * GLOBAL_SCALE,
        },
      },
    );

    // limit the text rendering, required for scrolling later on
    const maskPointOrigin = {
      x: options?.x || 0,
      y: options?.y || 0,
    };
    if (maskPointOrigin.x < 0) {
      maskPointOrigin.x += globalScene.scaledCanvas.width;
    }
    if (maskPointOrigin.y < 0) {
      maskPointOrigin.y += globalScene.scaledCanvas.height;
    }

    this.descViewport = {
      x: maskPointOrigin.x + descX,
      y: maskPointOrigin.y + this.descStartY,
      width: descWidth,
      height: DESC_HEIGHT - (BORDER - 2) * 2,
    };
    const viewport = this.descViewport;
    const maskRect = globalScene.make.graphics({});
    this.descMaskRect = maskRect;
    maskRect.setScale(GLOBAL_SCALE);
    maskRect.fillStyle(0xffffff);
    maskRect.fillRect(viewport.x, viewport.y, viewport.width, viewport.height);
    const mask = maskRect.createGeometryMask();

    this.add(this.desc);
    this.desc.setMask(mask);
    this.desc.once("destroy", () => {
      this.descScroll?.remove();
      this.descScroll = null;
      this.desc.clearMask(false);
      mask.destroy();
      maskRect.destroy();
    });
    this.tagStrip = new MoveTagStrip(this, {
      x: descX,
      y: this.descStartY + viewport.height - MOVE_TAG_ROW_HEIGHT,
      screenX: viewport.x,
      screenY: viewport.y + viewport.height - MOVE_TAG_ROW_HEIGHT,
      width: viewport.width,
    });

    // prepare the effect box
    this.val = new Phaser.GameObjects.Container(
      globalScene,
      options?.right ? width - EFF_WIDTH : 0,
      options?.top || options?.onSide ? 0 : DESC_HEIGHT,
    );
    this.add(this.val);

    const valuesBg = addWindow(0, 0, EFF_WIDTH, EFF_HEIGHT);
    valuesBg.setOrigin(0, 0);
    this.val.add(valuesBg);

    this.typ = globalScene.add.sprite(25, EFF_HEIGHT - 35, getLocalizedSpriteKey("types"), "unknown");
    this.typ.setScale(0.8);
    this.val.add(this.typ);

    this.cat = globalScene.add.sprite(57, EFF_HEIGHT - 35, "categories", "physical");
    this.val.add(this.cat);

    const ppTxt = addTextObject(12, EFF_HEIGHT - 25, "PP", TextStyle.MOVE_INFO_CONTENT);
    ppTxt.setOrigin(0.0, 0.5);
    ppTxt.setText(i18next.t("fightUiHandler:pp"));
    this.val.add(ppTxt);

    this.pp = addTextObject(70, EFF_HEIGHT - 25, "--", TextStyle.MOVE_INFO_CONTENT);
    this.pp.setOrigin(1, 0.5);
    this.val.add(this.pp);

    const powTxt = addTextObject(12, EFF_HEIGHT - 17, "POWER", TextStyle.MOVE_INFO_CONTENT);
    powTxt.setOrigin(0.0, 0.5);
    powTxt.setText(i18next.t("fightUiHandler:power"));
    this.val.add(powTxt);

    this.pow = addTextObject(70, EFF_HEIGHT - 17, "---", TextStyle.MOVE_INFO_CONTENT);
    this.pow.setOrigin(1, 0.5);
    this.val.add(this.pow);

    const accTxt = addTextObject(12, EFF_HEIGHT - 9, "ACC", TextStyle.MOVE_INFO_CONTENT);
    accTxt.setOrigin(0.0, 0.5);
    accTxt.setText(i18next.t("fightUiHandler:accuracy"));
    this.val.add(accTxt);

    this.acc = addTextObject(70, EFF_HEIGHT - 9, "---", TextStyle.MOVE_INFO_CONTENT);
    this.acc.setOrigin(1, 0.5);
    this.val.add(this.acc);

    if (options?.hideEffectBox) {
      this.val.setVisible(false);
    }

    if (options?.hideBg) {
      this.descBg.setVisible(false);
    }

    // hide this component for now
    this.setVisible(false);
  }

  // show this component with infos for the specific move
  show(move: Move): boolean {
    if (!globalScene.enableMoveInfo) {
      this.clear();
      return false; // move infos have been disabled // TODO:: is `false` correct? i used to be `undeefined`
    }
    this.pow.setText(move.power >= 0 ? move.power.toString() : "---");
    this.acc.setText(move.accuracy >= 0 ? move.accuracy.toString() : "---");
    this.pp.setText(move.pp >= 0 ? move.pp.toString() : "---");
    this.typ.setTexture(getLocalizedSpriteKey("types"), PokemonType[move.type].toLowerCase());
    this.cat.setFrame(MoveCategory[move.category].toLowerCase());

    this.descScroll?.remove();
    this.descScroll = null;
    this.desc.setY(this.descStartY).setText(move?.effect || "");

    const tags = getMoveInfoTags(move);
    this.tagStrip.setTags(tags);
    const viewport = this.descViewport;
    const height = viewport.height - (tags.length ? MOVE_TAG_ROW_HEIGHT + 1 : 0);
    this.descMaskRect.clear();
    this.descMaskRect.fillStyle(0xffffff);
    this.descMaskRect.fillRect(viewport.x, viewport.y, viewport.width, height);

    const overflow = Math.max(0, this.desc.displayHeight - height);
    if (overflow > 0) {
      this.descScroll = globalScene.tweens.add({
        targets: this.desc,
        delay: fixedInt(2000),
        loop: -1,
        hold: fixedInt(2000),
        duration: fixedInt(Math.max(1000, overflow * 170)),
        y: this.descStartY - overflow,
      });
    }

    if (!this.options.delayVisibility) {
      this.setVisible(true);
    }
    this.active = true;
    return true;
  }

  clear() {
    this.descScroll?.remove();
    this.descScroll = null;
    this.desc.setY(this.descStartY);
    this.tagStrip.clear();
    this.setVisible(false);
    this.active = false;
  }

  toggleInfo(visible: boolean): void {
    if (visible) {
      this.tagStrip.restartScroll();
      this.setVisible(true);
    }
    globalScene.tweens.add({
      targets: this.desc,
      duration: fixedInt(125),
      ease: "Sine.easeInOut",
      alpha: visible ? 1 : 0,
    });
    if (!visible) {
      this.setVisible(false);
    }
  }

  isActive(): boolean {
    return this.active;
  }

  // width of this element
  static getWidth(): number {
    return globalScene.scaledCanvas.width / 2;
  }

  // height of this element
  static getHeight(onSide?: boolean): number {
    return onSide ? Math.max(EFF_HEIGHT, DESC_HEIGHT) : EFF_HEIGHT + DESC_HEIGHT;
  }
}
