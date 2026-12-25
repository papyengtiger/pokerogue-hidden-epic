import { globalScene } from "#app/global-scene";
import { TextStyle } from "#enums/text-style";
import { addTextObject } from "#ui/text";
import { fixedInt } from "#utils/common";

export const MOVE_TAG_ROW_HEIGHT = 10;

interface MoveTagStripOptions {
  /** Text position within the parent container, in scaled UI units. */
  x: number;
  y: number;
  /** Fixed clipping rectangle in screen coordinates (before the global scale). */
  screenX: number;
  screenY: number;
  width: number;
  height?: number;
  fontSize?: string;
}

/** One gold row, with a clipped horizontal scroll when not all tags fit. */
export class MoveTagStrip {
  private readonly text: Phaser.GameObjects.Text;
  private readonly options: MoveTagStripOptions;
  private destroyed = false;
  private scroll: Phaser.Tweens.Tween | null = null;

  constructor(parent: Phaser.GameObjects.Container, options: MoveTagStripOptions) {
    this.options = options;
    this.text = addTextObject(options.x, options.y, "", TextStyle.MOVE_INFO_CONTENT, {
      fontSize: options.fontSize ?? "40px",
    })
      .setOrigin(0, 0)
      .setColor("#F6CF77")
      .setVisible(false);
    parent.add(this.text);

    const maskGraphics = globalScene.make.graphics({});
    maskGraphics.setScale(6);
    maskGraphics.fillStyle(0xffffff);
    maskGraphics.fillRect(
      options.screenX,
      options.screenY,
      options.width,
      options.height ?? MOVE_TAG_ROW_HEIGHT,
    );
    const mask = maskGraphics.createGeometryMask();
    this.text.setMask(mask);
    this.text.once("destroy", () => {
      this.destroyed = true;
      this.stopScroll();
      this.text.clearMask(false);
      mask.destroy();
      maskGraphics.destroy();
    });
  }

  private stopScroll(): void {
    this.scroll?.remove();
    this.scroll = null;
  }

  setTags(tags: readonly string[]): void {
    if (this.destroyed) {
      return;
    }
    this.stopScroll();
    this.text.setX(this.options.x).setText(tags.join("  ")).setVisible(tags.length > 0);
    this.restartScroll();
  }

  restartScroll(): void {
    if (this.destroyed) {
      return;
    }
    this.stopScroll();
    this.text.setX(this.options.x);
    const overflow = this.text.displayWidth - this.options.width;
    if (!this.text.text || overflow <= 0) {
      return;
    }
    this.scroll = globalScene.tweens.add({
      targets: this.text,
      delay: fixedInt(1600),
      hold: fixedInt(1600),
      duration: fixedInt(Math.max(1000, overflow * 65)),
      x: this.options.x - overflow,
      loop: -1,
    });
  }

  clear(): void {
    if (this.destroyed) {
      return;
    }
    this.stopScroll();
    this.text.setText("").setX(this.options.x).setVisible(false);
  }
}
