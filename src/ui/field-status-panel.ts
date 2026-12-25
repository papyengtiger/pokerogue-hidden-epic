import { globalScene } from "#app/global-scene";
import { TextStyle } from "#enums/text-style";
import { getFieldStatusInfo } from "#ui/field-status-info";
import { addTextObject } from "#ui/text";
import i18next from "i18next";

const PANEL_VISIBILITY_KEY = "hidden-epic-field-status-visible";
const REFRESH_INTERVAL = 200;
const PAGE_INTERVAL = 2400;
const ROW_HEIGHT = 10;
const PANEL_HEIGHT = ROW_HEIGHT * 3 + 4;

interface StatusRow {
  label: Phaser.GameObjects.Text;
  content: Phaser.GameObjects.Text;
  indicator: Phaser.GameObjects.Text;
  pages: string[];
  index: number;
  baseScaleX: number;
}

/** Compact battle-only readout. Long lists rotate by whole effect, never hide entries. */
export class FieldStatusPanel extends Phaser.GameObjects.Container {
  private readonly panelWidth: number;
  private readonly contentWidth: number;
  private readonly rows: StatusRow[] = [];
  private signature = "";
  private nextRefresh = 0;
  private nextPageAt = 0;
  private panelEnabled = true;
  private toggleAllowed = false;

  private readonly togglePanel = (event: KeyboardEvent): void => {
    // Plain F7 belongs to existing mappings. Consume only Shift+F7 while
    // the battle panel can be toggled, before Phaser/browser shortcuts.
    if ((event.code !== "F7" && event.key !== "F7") || !event.shiftKey
      || event.ctrlKey || event.altKey || event.metaKey || !this.toggleAllowed || !this.active
      || (event.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    this.panelEnabled = !this.panelEnabled;
    try {
      localStorage.setItem(PANEL_VISIBILITY_KEY, this.panelEnabled ? "1" : "0");
    } catch {
      // The current scene still remembers the choice when storage is unavailable.
    }
    this.nextRefresh = 0;
    if (!this.panelEnabled) {
      this.setVisible(false);
    } else {
      this.refresh(this.toggleAllowed);
    }
  };

  constructor() {
    super(globalScene, 0, 0);
    this.setName("field-status-panel");
    this.panelWidth = Math.min(194, Math.floor(globalScene.scaledCanvas.width * 0.60));
    const labelWidth = 26;
    const indicatorWidth = 18;
    this.contentWidth = Math.max(1, this.panelWidth - labelWidth - indicatorWidth - 5);

    const background = globalScene.add.rectangle(0, 0, this.panelWidth, PANEL_HEIGHT, 0x292330, 0.88)
      .setOrigin(0, 0)
      .setStrokeStyle(0.8, 0x766a84, 0.92);
    this.add(background);

    for (const [index, color] of ["#F2D393", "#A4EDB7", "#F5A6AD"].entries()) {
      const y = 2 + index * ROW_HEIGHT;
      const label = addTextObject(3, y, "", TextStyle.BATTLE_INFO, { fontSize: "40px" })
        .setOrigin(0, 0)
        .setColor(color);
      const content = addTextObject(labelWidth, y, "", TextStyle.BATTLE_INFO, { fontSize: "40px" })
        .setOrigin(0, 0)
        .setColor("#FFFFFF");
      const indicator = addTextObject(this.panelWidth - 3, y + 1, "", TextStyle.BATTLE_INFO, { fontSize: "32px" })
        .setOrigin(1, 0)
        .setColor("#D8CCD9")
        .setVisible(false);
      this.add([label, content, indicator]);
      this.rows.push({ label, content, indicator, pages: [], index: 0, baseScaleX: content.scaleX });

      if (index < 2) {
        this.add(globalScene.add.rectangle(3, y + ROW_HEIGHT - 0.5, this.panelWidth - 6, 0.5, 0x766a84, 0.55)
          .setOrigin(0, 0));
      }
    }

    try {
      this.panelEnabled = localStorage.getItem(PANEL_VISIBILITY_KEY) !== "0";
    } catch {
      // Keep the existing default if storage is unavailable.
    }
    window.addEventListener("keydown", this.togglePanel, true);
    this.once("destroy", () => window.removeEventListener("keydown", this.togglePanel, true));
    this.setVisible(false);
  }

  private setPages(row: StatusRow, entries: readonly string[], empty: string): void {
    row.content.setScale(row.baseScaleX, row.content.scaleY);
    row.pages = [];
    let page = "";
    for (const entry of entries) {
      const candidate = page ? `${page} · ${entry}` : entry;
      row.content.setText(candidate);
      if (page && row.content.displayWidth > this.contentWidth) {
        row.pages.push(page);
        page = entry;
      } else {
        page = candidate;
      }
    }
    row.pages.push(page || empty);
    row.index = 0;
    this.showPage(row);
  }

  private showPage(row: StatusRow): void {
    row.content.setScale(row.baseScaleX, row.content.scaleY).setText(row.pages[row.index] ?? "");
    const width = row.content.displayWidth;
    if (width > this.contentWidth) {
      row.content.setScale(row.baseScaleX * this.contentWidth / width, row.content.scaleY);
    }
    row.indicator.setText(`${row.index + 1}/${row.pages.length}`).setVisible(row.pages.length > 1);
  }

  /** Called from UI.update. No arena hooks, writes or effect callbacks are necessary. */
  refresh(allowed: boolean): void {
    this.toggleAllowed = allowed && !!globalScene.arena && !!globalScene.currentBattle;
    if (!this.toggleAllowed || !this.panelEnabled || !globalScene.arena || !globalScene.currentBattle) {
      this.setVisible(false);
      this.nextRefresh = 0;
      return;
    }
    const now = globalScene.time.now;
    if (now >= this.nextRefresh) {
      this.nextRefresh = now + REFRESH_INTERVAL;
      const korean = i18next.language?.startsWith("ko") ?? false;
      const practice = !!(globalScene.currentBattle as typeof globalScene.currentBattle & { isPracticeBattle?: boolean })
        .isPracticeBattle;
      const info = getFieldStatusInfo(globalScene.arena, korean, practice);
      const signature = JSON.stringify([korean, info]);
      const anyEffects = info.common.length + info.player.length + info.enemy.length > 0;
      if (signature !== this.signature) {
        this.signature = signature;
        const labels = korean ? ["공통", "아군", "적군"] : ["Field", "Ally", "Foe"];
        const entries = [info.common, info.player, info.enemy];
        for (const [i, row] of this.rows.entries()) {
          row.label.setText(labels[i]);
          this.setPages(row, entries[i], korean ? "없음" : "None");
        }
        this.nextPageAt = now + PAGE_INTERVAL;
      }
      if (!anyEffects) {
        this.setVisible(false);
        return;
      }

      const { width, height } = globalScene.scaledCanvas;
      // The UI parent uses a bottom-of-screen origin. Keep clear of the
      // lower command/move windows and the upper wave/money display.
      this.setPosition(Math.round((width - this.panelWidth) / 2), Math.round(height * 0.42 - PANEL_HEIGHT / 2) - height);
      this.setVisible(true);
    }

    if (this.visible && now >= this.nextPageAt) {
      for (const row of this.rows) {
        if (row.pages.length > 1) {
          row.index = (row.index + 1) % row.pages.length;
          this.showPage(row);
        }
      }
      this.nextPageAt = now + PAGE_INTERVAL;
    }
  }
}
