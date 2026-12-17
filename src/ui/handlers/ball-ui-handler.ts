import { globalScene } from "#app/global-scene";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import {
  getPokeballAtlasKey,
  getPokeballEffectDescription,
  getPokeballName,
  getPokeballPreviewLines,
} from "#data/pokeball";
import { Button } from "#enums/buttons";
import { Command } from "#enums/command";
import { PokeballType } from "#enums/pokeball";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { addTextObject, getTextStyleOptions } from "#ui/text";
import { UiHandler } from "#ui/ui-handler";
import { addWindow } from "#ui/ui-theme";
import i18next from "i18next";

export class BallUiHandler extends UiHandler {
  private pokeballSelectContainer: Phaser.GameObjects.Container;
  private pokeballSelectBg: Phaser.GameObjects.NineSlice;
  private optionsText: Phaser.GameObjects.Text;
  private effectContainer: Phaser.GameObjects.Container;
  private effectBg: Phaser.GameObjects.NineSlice;
  private effectTitle: Phaser.GameObjects.Text;
  private effectText: Phaser.GameObjects.Text;
  private previewRows: Phaser.GameObjects.Text[] = [];
  private countsText: Phaser.GameObjects.Text;
  private readonly ballIcons: Phaser.GameObjects.Image[] = [];
  private readonly iconColumnWidth = 16;

  private cursorObj: Phaser.GameObjects.Image | null;

  private scale = 0.1666666667;

  /**
   * 화면에 동시에 표시할 행 수.
   * 몬스터볼 종류가 이 수를 넘으면 커서를 따라 자동 스크롤한다.
   * "취소" 항목도 하나의 행으로 취급한다.
   */
  private readonly visibleRows = 6;

  /**
   * 현재 화면에 표시되는 목록의 첫 번째 전체 인덱스.
   * 0 ~ (전체 항목 수 - visibleRows)
   */
  private scrollOffset = 0;

  constructor() {
    super(UiMode.BALL);
  }

  setup() {
    const ui = this.getUi();

    this.scale = getTextStyleOptions(TextStyle.WINDOW).scale;

    const pokeballTypeCount = this.getPokeballTypeCount();

    // 창 너비 계산용으로 전체 이름을 한 번 만든다.
    const allOptionsTextContent = [
      ...Array.from({ length: pokeballTypeCount }, (_, pb) => getPokeballName(pb)),
      i18next.t("commandUiHandler:ballCancel"),
    ].join("\n");

    this.optionsText = addTextObject(0, 0, allOptionsTextContent, TextStyle.WINDOW, {
      align: "right",
      maxLines: this.visibleRows,
    });

    const optionsTextWidth = this.optionsText.displayWidth;

    this.pokeballSelectContainer = globalScene.add.container(
      globalScene.scaledCanvas.width - 51 - this.iconColumnWidth - Math.max(64, optionsTextWidth),
      -49,
    );
    this.pokeballSelectContainer.setVisible(false);
    ui.add(this.pokeballSelectContainer);

    // 창 높이는 항상 visibleRows만큼만 유지한다.
    this.pokeballSelectBg = addWindow(
      0,
      0,
      50 + this.iconColumnWidth + Math.max(64, optionsTextWidth),
      32 + this.visibleRows * 80 * this.scale,
    );
    this.pokeballSelectBg.setOrigin(0, 1);
    this.pokeballSelectContainer.add(this.pokeballSelectBg);

    this.pokeballSelectContainer.add(this.optionsText);
    this.optionsText.setOrigin(0, 0);
    this.optionsText.setPositionRelative(this.pokeballSelectBg, 42 + this.iconColumnWidth, 9);
    this.optionsText.setLineSpacing(this.scale * 72);

    this.countsText = addTextObject(0, 0, "", TextStyle.WINDOW, {
      maxLines: this.visibleRows,
    });
    this.countsText.setPositionRelative(this.pokeballSelectBg, 18, 9);
    this.countsText.setLineSpacing(this.scale * 72);
    this.pokeballSelectContainer.add(this.countsText);

    // 화면에 표시되는 행만 아이콘을 생성하고 스크롤할 때 재사용한다.
    for (let row = 0; row < this.visibleRows; row++) {
      const icon = globalScene.add.image(0, 0, "__MISSING").setOrigin(0.5).setVisible(false);
      icon.setName(`ball-option-icon-${row}`);
      this.pokeballSelectContainer.add(icon);
      this.ballIcons.push(icon);
    }

    // 설명창은 목록과 같은 컨테이너에 두어 모드 종료 시 함께 숨긴다.
    const effectWidth = Math.max(80, Math.min(156, this.pokeballSelectContainer.x - 8));
    this.effectContainer = globalScene.add.container(-effectWidth - 4, -this.pokeballSelectBg.height);
    this.effectBg = addWindow(0, 0, effectWidth, 60);
    this.effectBg.setOrigin(0, 0);
    this.effectTitle = addTextObject(6, 4, "", TextStyle.TOOLTIP_TITLE);
    this.effectTitle.setOrigin(0, 0);
    this.effectText = addTextObject(6, 17, "", TextStyle.TOOLTIP_CONTENT);
    this.effectText.setOrigin(0, 0);
    this.effectText.setWordWrapWidth((effectWidth - 12) / this.effectText.scaleX);
    this.effectContainer.add([this.effectBg, this.effectTitle, this.effectText]);
    this.pokeballSelectContainer.add(this.effectContainer);

    this.scrollOffset = 0;
    this.setCursor(0);
  }

  show(args: any[]): boolean {
    super.show(args);

    this.pokeballSelectContainer.setVisible(true);

    // 볼 종류/개수가 바뀐 경우까지 반영한다.
    this.ensureCursorVisible();
    this.updateVisibleList();
    this.setCursor(this.cursor);

    return true;
  }

  processInput(button: Button): boolean {
    const ui = this.getUi();

    let success = false;

    const pokeballTypeCount = this.getPokeballTypeCount();

    if (button === Button.ACTION || button === Button.CANCEL) {
      const commandPhase = globalScene.phaseManager.getCurrentPhase();
      // 다른 Phase(포획 대상 선택/기술/메시지)가 이미 시작됐으면 이전 BALL 입력을 무시한다.
      if (!commandPhase?.is("CommandPhase") || !commandPhase.isWaitingForCommand()) {
        console.warn("[BALL_UI_STALE_COMMAND]", { phase: commandPhase?.phaseName, mode: ui.getMode() });
        return false;
      }

      success = true;

      if (button === Button.ACTION && this.cursor < pokeballTypeCount) {
        if (globalScene.pokeballCounts[this.cursor]) {
          // 명령 확정/소굴 포획 대상 선택/오류 메시지의 모드 전환은 CommandPhase가 전담한다.
          const accepted = commandPhase.handleCommand(Command.BALL, this.cursor);
          success = accepted || !commandPhase.isWaitingForCommand();
        } else {
          ui.playError();
          success = false;
        }
      } else {
        // CANCEL 버튼 또는 목록 맨 아래 "취소" 선택
        ui.setMode(UiMode.COMMAND, commandPhase.getFieldIndex());
        success = true;
      }
    } else {
      switch (button) {
        case Button.UP:
          // 0에서 위를 누르면 마지막 "취소" 항목으로 순환
          success = this.setCursor(this.cursor ? this.cursor - 1 : pokeballTypeCount);
          break;

        case Button.DOWN:
          // 마지막 "취소"에서 아래를 누르면 0번 볼로 순환
          success = this.setCursor(this.cursor < pokeballTypeCount ? this.cursor + 1 : 0);
          break;
      }
    }

    if (success) {
      ui.playSelect();
    }

    return success;
  }

  /**
   * 현재 등록된 몬스터볼 종류 수.
   * "취소"는 포함하지 않는다.
   */
  private getPokeballTypeCount(): number {
    return Object.keys(globalScene.pokeballCounts).length;
  }

  /**
   * 몬스터볼 + 취소를 합친 전체 메뉴 항목 수.
   */
  private getTotalEntryCount(): number {
    return this.getPokeballTypeCount() + 1;
  }

  /**
   * 현재 커서가 화면 범위 밖으로 나갔다면 scrollOffset을 이동한다.
   */
  private ensureCursorVisible(): void {
    const totalEntries = this.getTotalEntryCount();
    const maxScrollOffset = Math.max(0, totalEntries - this.visibleRows);

    if (this.cursor < this.scrollOffset) {
      this.scrollOffset = this.cursor;
    } else if (this.cursor >= this.scrollOffset + this.visibleRows) {
      this.scrollOffset = this.cursor - this.visibleRows + 1;
    }

    this.scrollOffset = Phaser.Math.Clamp(this.scrollOffset, 0, maxScrollOffset);
  }

  /**
   * 현재 scrollOffset 기준으로 화면에 보일 이름/보유 개수만 갱신한다.
   */
  private updateVisibleList(): void {
    const pokeballTypeCount = this.getPokeballTypeCount();
    const totalEntries = this.getTotalEntryCount();

    const endIndex = Math.min(totalEntries, this.scrollOffset + this.visibleRows);

    const optionLines: string[] = [];
    const countLines: string[] = [];

    for (let index = this.scrollOffset; index < endIndex; index++) {
      if (index < pokeballTypeCount) {
        optionLines.push(getPokeballName(index));
        countLines.push(`×${globalScene.pokeballCounts[index] ?? 0}`);
      } else {
        // 마지막 인덱스는 취소
        optionLines.push(i18next.t("commandUiHandler:ballCancel"));

        // 취소 행에는 개수를 표시하지 않는다.
        countLines.push("");
      }
    }

    this.optionsText.setText(optionLines.join("\n"));
    this.countsText.setText(countLines.join("\n"));
    this.updateVisibleIcons(pokeballTypeCount);
  }

  /** 아이템 아틀라스 우선, 없는 경우 닫힌 볼 애니메이션 프레임을 사용한다. */
  private updateVisibleIcons(pokeballTypeCount: number): void {
    const textures = globalScene.textures;
    const items = textures.exists("items") ? textures.get("items") : undefined;
    const balls = textures.exists("pb") ? textures.get("pb") : undefined;
    for (let row = 0; row < this.ballIcons.length; row++) {
      const icon = this.ballIcons[row];
      const index = this.scrollOffset + row;
      icon.setVisible(false);
      // 취소 행 또는 범위 밖은 아이콘을 표시하지 않는다.
      if (index < 0 || index >= pokeballTypeCount) {
        continue;
      }
      const type = index as PokeballType;
      const atlasKey = getPokeballAtlasKey(type);
      const itemKey = PokeballType[type]?.toLowerCase();
      const itemFrame = [itemKey, atlasKey].find(
        frame => !!frame && !!items?.has(frame) && (frame !== "pb" || type === PokeballType.POKEBALL),
      );
      if (itemFrame) {
        icon.setTexture("items", itemFrame);
      } else if (atlasKey && balls?.has(atlasKey) && (atlasKey !== "pb" || type === PokeballType.POKEBALL)) {
        icon.setTexture("pb", atlasKey);
      } else {
        continue;
      }
      // 32px 아이템 이미지와 크기가 다른 볼 프레임 모두 같은 열에 맞춘다.
      const size = Math.max(1, Math.min(14, 84 * this.scale));
      icon.setScale(size / Math.max(1, icon.width, icon.height));
      icon.setPositionRelative(this.pokeballSelectBg, 48, 15 + (6 + row * 96) * this.scale);
      icon.setVisible(true);
    }
  }

  /**
   * 외부에서 볼 개수만 갱신하고 싶을 때도
   * 현재 스크롤 범위만 다시 그린다.
   */
  updateCounts() {
    this.updateVisibleList();
    this.updateEffectWindow();
  }

  private updateEffectWindow(): void {
    if (!this.effectContainer) {
      return;
    }
    const valid = this.cursor >= 0 && this.cursor < this.getPokeballTypeCount();
    this.effectContainer.setVisible(valid);
    if (!valid) {
      return;
    }

    const type = this.cursor;
    this.effectTitle.setText(getPokeballName(type));
    const description = getPokeballEffectDescription(type);
    for (const row of this.previewRows) {
      row.destroy();
    }
    this.previewRows = [];
    const lines: { text: string; color: string }[] = [];
    if (this.pokeballSelectContainer.visible && globalScene.currentBattle) {
      const targets = globalScene.getEnemyField().filter(p => p && p.hp > 0);
      if (monsterHouseManager.isActive() && targets.some(p => !monsterHouseManager.isBossPokemon(p))) {
        lines.push({ text: "개체별 배율은 포획 대상 선택창에서 확인", color: "#ffffff" });
        if (monsterHouseManager.getMembers().some(p => monsterHouseManager.isLockedBoss(p))) {
          lines.push({ text: "우두머리 잠금", color: "#ff9292" });
        }
      } else {
        for (const target of targets) {
          lines.push(...getPokeballPreviewLines(type, target));
        }
      }
      if (targets.length > 1) {
        lines.push({ text: "현재 포획 불가: 상대가 2마리 이상", color: "#ff9292" });
      }
    }
    this.effectText.setText(description);
    for (const line of lines) {
      const row = addTextObject(6, 0, line.text, TextStyle.TOOLTIP_CONTENT).setOrigin(0, 0).setColor(line.color);
      this.effectContainer.add(row);
      this.previewRows.push(row);
    }
    const rows = [this.effectText, ...this.previewRows];
    const width = this.effectBg.width - 12;
    const maxHeight = globalScene.scaledCanvas.height - 53;
    let scale = getTextStyleOptions(TextStyle.TOOLTIP_CONTENT).scale;
    for (let attempt = 0; attempt < 30; attempt++) {
      let y = 17;
      for (const row of rows) {
        row.setScale(scale).setWordWrapWidth(Math.max(1, Math.floor(width / scale)), true);
        row.y = y;
        y += row.displayHeight + 1;
      }
      this.effectBg.height = Math.max(38, y + 5);
      if (this.effectBg.height <= maxHeight && rows.every(row => row.displayWidth <= width)) {
        break;
      }
      scale *= 0.9;
    }
    // 긴 설명은 화면 상단을 넘지 않도록 창의 아래쪽을 목록에 맞춘다.
    this.effectContainer.y = Math.max(
      49 - globalScene.scaledCanvas.height + 4,
      Math.min(-this.pokeballSelectBg.height, -this.effectBg.height),
    );
  }

  setCursor(cursor: number): boolean {
    const ret = super.setCursor(cursor);

    this.ensureCursorVisible();
    this.updateVisibleList();

    if (!this.cursorObj) {
      this.cursorObj = globalScene.add.image(0, 0, "cursor");
      this.pokeballSelectContainer.add(this.cursorObj);
    }

    const visibleCursor = this.cursor - this.scrollOffset;

    this.cursorObj.setScale(this.scale * 6);

    // 전체 cursor가 아니라 화면에 보이는 행 번호를 기준으로 배치한다.
    this.cursorObj.setPositionRelative(this.pokeballSelectBg, 12, 15 + (6 + visibleCursor * 96) * this.scale);

    this.updateEffectWindow();
    return ret;
  }

  clear() {
    super.clear();
    this.pokeballSelectContainer.setVisible(false);
    this.eraseCursor();
  }

  eraseCursor() {
    if (this.cursorObj) {
      this.cursorObj.destroy();
    }

    this.cursorObj = null;
  }
}
