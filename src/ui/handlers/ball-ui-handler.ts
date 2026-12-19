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

  /** Filtered menu rows. The cursor is a row index, never a PokeballType. */
  private ownedBallTypes: PokeballType[] = [];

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

    // 너비는 전체 볼 이름을 기준으로 고정하고, 실제 목록에는 보유한 볼만 넣는다.
    const allOptionsTextContent = [
      ...this.getRegisteredBallTypes().map(type => getPokeballName(type)),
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

    // 초기 높이는 최대 행 수 기준으로 설정하고, 목록 갱신 시 필요한 만큼 줄인다.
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
    this.refreshOwnedBallTypes();
    this.setCursor(0);
  }

  show(args: any[]): boolean {
    super.show(args);

    // 재진입할 때 현재 보유량 기준으로 메뉴를 다시 구성한다.
    const nextCursor = this.refreshOwnedBallTypes();
    this.pokeballSelectContainer.setVisible(true);
    this.setCursor(nextCursor);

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

      const selectedType = this.ownedBallTypes[this.cursor];
      if (button === Button.ACTION && selectedType !== undefined) {
        if ((globalScene.pokeballCounts[selectedType] ?? 0) > 0) {
          // 화면 행 번호가 아니라 실제 볼 ID를 명령에 전달한다.
          // 명령 확정/소굴 포획 대상 선택/오류 메시지의 모드 전환은 CommandPhase가 전담한다.
          const accepted = commandPhase.handleCommand(Command.BALL, selectedType);
          success = accepted || !commandPhase.isWaitingForCommand();
        } else {
          // 선택 후 재고가 바뀌었더라도 다른 볼을 대신 사용하지 않는다.
          // 목록을 갱신하고 다시 선택하도록 한다.
          this.updateCounts();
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

  /** 등록된 실제 볼 ID를 기존 순서(숫자 ID 오름차순)로 가져온다. */
  private getRegisteredBallTypes(): PokeballType[] {
    return Object.keys(globalScene.pokeballCounts)
      .map(Number)
      .filter(type => Number.isSafeInteger(type) && type >= 0)
      .sort((a, b) => a - b) as PokeballType[];
  }

  /**
   * 보유한 볼만 다시 구성하고, 원래 선택한 볼이 남아 있다면
   * 목록에서 위치가 바뀌어도 같은 볼을 계속 가리키도록 한다.
   */
  private refreshOwnedBallTypes(): number {
    const oldTypes = this.ownedBallTypes;
    const oldCursor = this.cursor ?? 0;
    const selectedType = oldTypes[oldCursor];
    const wasCancel = oldTypes.length > 0 && oldCursor === oldTypes.length;

    this.ownedBallTypes = this.getRegisteredBallTypes().filter(type => (globalScene.pokeballCounts[type] ?? 0) > 0);

    if (wasCancel) {
      return this.ownedBallTypes.length;
    }
    if (selectedType !== undefined) {
      const newIndex = this.ownedBallTypes.indexOf(selectedType);
      if (newIndex >= 0) {
        return newIndex;
      }
    }
    // 선택한 볼이 소진되었으면 가장 가까운 남은 행으로 이동한다.
    // 볼이 하나도 없으면 0번 행은 취소다.
    return Math.max(0, Math.min(oldCursor, this.ownedBallTypes.length - 1));
  }

  /** 현재 보유한 몬스터볼 종류 수. "취소"는 포함하지 않는다. */
  private getPokeballTypeCount(): number {
    return this.ownedBallTypes.length;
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

    // 볼이 적을 때 빈 행을 남기지 않고, 창의 아래쪽 고정 위치는 유지한다.
    const rows = Math.min(totalEntries, this.visibleRows);
    this.pokeballSelectBg.height = 32 + rows * 80 * this.scale;
    this.optionsText.setPositionRelative(this.pokeballSelectBg, 42 + this.iconColumnWidth, 9);
    this.countsText.setPositionRelative(this.pokeballSelectBg, 18, 9);

    const optionLines: string[] = [];
    const countLines: string[] = [];

    for (let index = this.scrollOffset; index < endIndex; index++) {
      if (index < pokeballTypeCount) {
        const type = this.ownedBallTypes[index];
        optionLines.push(getPokeballName(type));
        countLines.push(`×${globalScene.pokeballCounts[type] ?? 0}`);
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
      const type = this.ownedBallTypes[index];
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
   * 외부에서 보유량이 갱신되면 볼 목록, 스크롤, 커서, 설명을 함께 갱신한다.
   */
  updateCounts() {
    if (!this.pokeballSelectContainer) {
      return;
    }
    const nextCursor = this.refreshOwnedBallTypes();
    if (this.pokeballSelectContainer.visible) {
      this.setCursor(nextCursor);
    } else {
      // 화면이 닫힌 상태에서는 커서 이미지를 다시 생성하지 않는다.
      super.setCursor(nextCursor);
      this.ensureCursorVisible();
      this.updateVisibleList();
    }
  }

  private updateEffectWindow(): void {
    if (!this.effectContainer) {
      return;
    }
    const type = this.ownedBallTypes[this.cursor];
    const valid = type !== undefined;
    this.effectContainer.setVisible(valid);
    for (const row of this.previewRows) {
      row.destroy();
    }
    this.previewRows = [];
    if (type === undefined) {
      return;
    }

    this.effectTitle.setText(getPokeballName(type));
    const description = getPokeballEffectDescription(type);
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
    // 목록이 줄어들어도 마지막 취소 행을 넘지 않는다.
    const ret = super.setCursor(Phaser.Math.Clamp(cursor, 0, this.getPokeballTypeCount()));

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
