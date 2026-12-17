import { globalScene } from "#app/global-scene";
import { modifierTypes } from "#data/data-lists";
import { Button } from "#enums/buttons";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { MessageUiHandler } from "#ui/message-ui-handler";
import { addTextObject, getTextStyleOptions } from "#ui/text";
import { addWindow } from "#ui/ui-theme";
import { getDailyResetDate } from "#utils/date-utils";

// 타입 정의
type AttendanceReward =
  | {
      type: "ROGUE_POINTS";
      amount: number;
    }
  | {
      type: "MODIFIER";
      modifierKey: keyof typeof modifierTypes;
      amount: number;
      delivery: "DIRECT" | "STORAGE";
    };

const ATTENDANCE_REWARDS: AttendanceReward[] = [
  // 1~7일
  { type: "ROGUE_POINTS", amount: 100 },
  { type: "ROGUE_POINTS", amount: 150 },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER",
    amount: 1,
    delivery: "DIRECT",
  },
  { type: "ROGUE_POINTS", amount: 200 },
  {
    type: "MODIFIER",
    modifierKey: "WIDE_LENS",
    amount: 1,
    delivery: "STORAGE",
  },
  { type: "ROGUE_POINTS", amount: 250 },
  {
    type: "MODIFIER",
    modifierKey: "LOCK_CAPSULE",
    amount: 1,
    delivery: "DIRECT",
  },

  // 8~14일
  { type: "ROGUE_POINTS", amount: 300 },
  {
    type: "MODIFIER",
    modifierKey: "GRIP_CLAW",
    amount: 1,
    delivery: "STORAGE",
  },
  { type: "ROGUE_POINTS", amount: 350 },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER_PLUS",
    amount: 1,
    delivery: "DIRECT",
  },
  { type: "ROGUE_POINTS", amount: 400 },
  {
    type: "MODIFIER",
    modifierKey: "ABILITY_SHIELD",
    amount: 1,
    delivery: "STORAGE",
  },
  {
    type: "MODIFIER",
    modifierKey: "COIN_CASE",
    amount: 1,
    delivery: "DIRECT",
  },

  // 15~21일
  { type: "ROGUE_POINTS", amount: 500 },
  {
    type: "MODIFIER",
    modifierKey: "HEALING_CHARM",
    amount: 1,
    delivery: "DIRECT",
  },
  { type: "ROGUE_POINTS", amount: 550 },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER",
    amount: 3,
    delivery: "DIRECT",
  },
  { type: "ROGUE_POINTS", amount: 600 },
  {
    type: "MODIFIER",
    modifierKey: "BERRY_POUCH",
    amount: 1,
    delivery: "DIRECT",
  },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER_PREMIUM",
    amount: 1,
    delivery: "DIRECT",
  },

  // 22~28일
  { type: "ROGUE_POINTS", amount: 700 },
  {
    type: "MODIFIER",
    modifierKey: "FOCUS_BAND",
    amount: 1,
    delivery: "STORAGE",
  },
  { type: "ROGUE_POINTS", amount: 750 },
  {
    type: "MODIFIER",
    modifierKey: "MULTI_LENS",
    amount: 1,
    delivery: "STORAGE",
  },
  { type: "ROGUE_POINTS", amount: 800 },
  {
    type: "MODIFIER",
    modifierKey: "STRANGE_BOX",
    amount: 1,
    delivery: "DIRECT",
  },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER_PLUS",
    amount: 2,
    delivery: "DIRECT",
  },

  // 29~31일
  { type: "ROGUE_POINTS", amount: 1000 },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER_PREMIUM",
    amount: 2,
    delivery: "DIRECT",
  },
  {
    type: "MODIFIER",
    modifierKey: "VOUCHER_GOLDEN",
    amount: 1,
    delivery: "DIRECT",
  },
];

export class AttendanceUiHandler extends MessageUiHandler {
  private cellWidth = 0;
  private cellHeight = 0;

  private rootContainer: Phaser.GameObjects.Container;
  private titleText: Phaser.GameObjects.Text;
  private infoText: Phaser.GameObjects.Text;
  private rewardContainers: Phaser.GameObjects.Container[] = [];

  private rewardWindows: Phaser.GameObjects.NineSlice[] = [];
  private rewardDayTexts: Phaser.GameObjects.Text[] = [];
  private rewardIcons: Phaser.GameObjects.Sprite[] = [];
  private rewardNameTexts: Phaser.GameObjects.Text[] = [];
  private rewardStatusTexts: Phaser.GameObjects.Text[] = [];

  private nextRewardTitle: Phaser.GameObjects.Text;
  private nextRewardText: Phaser.GameObjects.Text;
  private nextRewardWidth = 0;
  private helpText: Phaser.GameObjects.Text;
  private attendanceClaimInProgress = false;

  constructor() {
    super(UiMode.ATTENDANCE);
  }

  setup(): void {
    const ui = this.getUi();
    const { width, height } = globalScene.scaledCanvas;
    const columns = 7;
    const rows = Math.ceil(ATTENDANCE_REWARDS.length / columns);
    const columnGap = 2;
    const rowGap = 2;
    const calendarStartY = 34;
    const footerY = height - 18;
    this.cellWidth = Math.floor((width - 20 - (columns - 1) * columnGap) / columns);
    this.cellHeight = Math.floor((footerY - 5 - calendarStartY - (rows - 1) * rowGap) / rows);
    const gridWidth = columns * this.cellWidth + (columns - 1) * columnGap;
    const calendarStartX = Math.floor((width - gridWidth) / 2);

    this.rootContainer = globalScene.add.container(0, -height).setVisible(false);
    ui.add(this.rootContainer);

    const mainWindow = addWindow(4, 4, width - 8, footerY - 6);
    const helpWindow = addWindow(4, footerY, width - 8, 16);

    this.titleText = addTextObject(width / 2, 7, "출석체크", TextStyle.SUMMARY, {
      fontSize: "64px",
    }).setOrigin(0.5, 0);
    this.infoText = addTextObject(width / 2, 24, "", TextStyle.WINDOW, {
      fontSize: "48px",
    }).setOrigin(0.5, 0.5);
    this.helpText = addTextObject(width / 2, footerY + 8, "", TextStyle.WINDOW, {
      fontSize: "48px",
    }).setOrigin(0.5, 0.5);
    this.rootContainer.add([mainWindow, helpWindow, this.titleText, this.infoText, this.helpText]);

    for (let i = 0; i < ATTENDANCE_REWARDS.length; i++) {
      const col = i % columns;
      const row = Math.floor(i / columns);
      const x = calendarStartX + col * (this.cellWidth + columnGap);
      const y = calendarStartY + row * (this.cellHeight + rowGap);
      const container = globalScene.add.container(x, y);
      const cellWindow = addWindow(0, 0, this.cellWidth, this.cellHeight);

      // 날짜와 상태는 상단, 보상은 하단의 독립된 영역에 배치한다.
      const dayText = addTextObject(4, 5, `${i + 1}`, TextStyle.WINDOW, {
        fontSize: "48px",
      }).setOrigin(0, 0.5);
      const icon = globalScene.add
        .image(this.cellWidth * 0.31, this.cellHeight - 7, "items")
        .setOrigin(0.5)
        .setScale(0.32)
        .setVisible(false);
      const rewardText = addTextObject(this.cellWidth / 2, this.cellHeight - 7, "", TextStyle.WINDOW, {
        fontSize: "48px",
      }).setOrigin(0.5, 0.5);
      const statusText = addTextObject(this.cellWidth - 4, 5, "", TextStyle.WINDOW, {
        fontSize: "48px",
      }).setOrigin(1, 0.5);

      container.add([cellWindow, dayText, icon, rewardText, statusText]);
      this.rewardContainers.push(container);
      this.rewardWindows.push(cellWindow);
      this.rewardDayTexts.push(dayText);
      this.rewardIcons.push(icon);
      this.rewardNameTexts.push(rewardText);
      this.rewardStatusTexts.push(statusText);
      this.rootContainer.add(container);
    }

    // 마지막 행의 빈 네 칸은 다음 보상을 알려 주는 안내 영역으로 사용한다.
    const usedLastRow = ATTENDANCE_REWARDS.length % columns;
    const panelX = calendarStartX + usedLastRow * (this.cellWidth + columnGap);
    const panelY = calendarStartY + (rows - 1) * (this.cellHeight + rowGap);
    this.nextRewardWidth = calendarStartX + gridWidth - panelX;
    const nextRewardWindow = addWindow(panelX, panelY, this.nextRewardWidth, this.cellHeight);
    const panelCenterX = panelX + this.nextRewardWidth / 2;
    this.nextRewardTitle = addTextObject(panelCenterX, panelY + 5, "", TextStyle.WINDOW, {
      fontSize: "48px",
    })
      .setOrigin(0.5, 0.5)
      .setTint(0xffd766);
    this.nextRewardText = addTextObject(panelCenterX, panelY + this.cellHeight - 7, "", TextStyle.WINDOW, {
      fontSize: "48px",
    }).setOrigin(0.5, 0.5);
    this.rootContainer.add([nextRewardWindow, this.nextRewardTitle, this.nextRewardText]);
  }

  /** 한 줄 텍스트를 지정된 영역에 맞추고, 다음 갱신 시에는 기본 배율부터 다시 계산한다. */
  private fitText(text: Phaser.GameObjects.Text, value: string, maxWidth: number, maxHeight: number): void {
    text.setText(value);
    const baseScale = getTextStyleOptions(TextStyle.WINDOW).scale;
    const scale = Math.min(baseScale, maxWidth / Math.max(1, text.width), maxHeight / Math.max(1, text.height));
    text.setScale(scale);
  }

  show(args: any[]): boolean {
    super.show(args);

    this.rootContainer.setVisible(true);
    this.getUi().bringToTop(this.rootContainer);
    this.refresh();

    return true;
  }

  clear(): void {
    this.rootContainer.setVisible(false);
    super.clear();
  }

  processInput(button: Button): boolean {
    switch (button) {
      case Button.ACTION:
      case Button.SUBMIT:
        this.claimAttendance();
        return true;

      case Button.CANCEL:
        this.rootContainer.setVisible(false);
        this.getUi().revertMode();
        return true;
    }

    return false;
  }

  private refresh(): void {
    const gameData = globalScene.gameData;
    const today = getDailyResetDate();
    const claimedToday = gameData.lastAttendanceDate === today;
    const attendanceCount = gameData.attendanceCount ?? 0;
    const cycleLength = ATTENDANCE_REWARDS.length;
    const nextCycleDay = (attendanceCount % cycleLength) + 1;

    // 31일차를 수령한 당일에는 완주한 달력을 보여 주고, 다음 출석일부터 새 달력으로 전환한다.
    const finishedCycle = claimedToday && attendanceCount > 0 && attendanceCount % cycleLength === 0;
    const currentCycleDay = finishedCycle ? cycleLength : attendanceCount % cycleLength;
    const cycleNumber = Math.floor((finishedCycle ? attendanceCount - 1 : attendanceCount) / cycleLength) + 1;
    const { width } = globalScene.scaledCanvas;
    this.fitText(
      this.infoText,
      `누적 ${attendanceCount}일  ·  ${cycleNumber}회차 ${currentCycleDay}/${cycleLength}  ·  ${claimedToday ? "오늘 완료" : "수령 가능"}`,
      width - 24,
      11,
    );

    let nextRewardLabel = "-";
    for (let i = 0; i < cycleLength; i++) {
      const day = i + 1;
      const container = this.rewardContainers[i];
      const cellWindow = this.rewardWindows[i];
      const dayText = this.rewardDayTexts[i];
      const icon = this.rewardIcons[i];
      const rewardText = this.rewardNameTexts[i];
      const statusText = this.rewardStatusTexts[i];
      if (!container || !cellWindow || !dayText || !icon || !rewardText || !statusText) {
        console.warn("[ATTENDANCE_UI] missing view", day);
        continue;
      }

      const isClaimed = day <= currentCycleDay;
      const isCurrent = !claimedToday && day === nextCycleDay;
      this.fitText(dayText, `${day}`, this.cellWidth / 2 - 5, 8);

      // 모든 분기에서 동일한 좌표와 origin으로 초기화하여 이전 프레임의 배치가 남지 않게 한다.
      icon.setVisible(false);
      rewardText.setPosition(this.cellWidth / 2, this.cellHeight - 7).setOrigin(0.5, 0.5);
      const reward = ATTENDANCE_REWARDS[i];
      let label = "-";
      if (!reward) {
        this.fitText(rewardText, "-", this.cellWidth - 8, 9);
      } else if (reward.type === "ROGUE_POINTS") {
        label = `${reward.amount} RP`;
        // 줄바꿈하지 않아 금액이 칸 바깥으로 내려가지 않는다.
        this.fitText(rewardText, label, this.cellWidth - 8, 9);
      } else {
        const modifierFactory = modifierTypes[reward.modifierKey];
        const modifierType = typeof modifierFactory === "function" ? modifierFactory() : modifierFactory;
        label = `${modifierType?.name || "아이템"} ×${reward.amount} · ${reward.delivery === "STORAGE" ? "창고" : "즉시 지급"}`;
        const iconFrame = modifierType?.iconImage;
        const frameExists = !!iconFrame && globalScene.textures.get("items").has(iconFrame);
        if (frameExists && iconFrame) {
          icon.setTexture("items").setFrame(iconFrame).setVisible(true);
          // 프레임 크기가 달라도 보상 영역을 넘지 않도록 제한한다.
          icon.setScale(Math.min(0.5, 10 / Math.max(1, icon.width, icon.height)));
          rewardText.setPosition(this.cellWidth * 0.72, this.cellHeight - 7);
          this.fitText(rewardText, `×${reward.amount}`, this.cellWidth * 0.44 - 3, 9);
        } else {
          console.warn("[ATTENDANCE_ICON_NOT_FOUND]", reward.modifierKey, iconFrame);
          this.fitText(rewardText, `? ×${reward.amount}`, this.cellWidth - 8, 9);
        }
      }
      if (day === nextCycleDay) {
        nextRewardLabel = label;
      }

      if (isClaimed) {
        container.setAlpha(0.8);
        cellWindow.setTint(0x707070);
        this.fitText(statusText, "✓", this.cellWidth / 2 - 5, 8);
        statusText.setTint(0x66ff99);
      } else if (isCurrent) {
        container.setAlpha(1);
        cellWindow.setTint(0xffd766);
        this.fitText(statusText, "▶", this.cellWidth / 2 - 5, 8);
        statusText.setTint(0xffd766);
      } else {
        container.setAlpha(1);
        cellWindow.clearTint();
        statusText.setText("");
        statusText.clearTint();
      }
    }

    this.fitText(this.nextRewardTitle, `다음 보상 · ${nextCycleDay}일차`, this.nextRewardWidth - 8, 8);
    this.fitText(this.nextRewardText, nextRewardLabel, this.nextRewardWidth - 8, 9);
    this.fitText(
      this.helpText,
      claimedToday ? "오늘 보상 수령 완료   |   X 닫기" : "Z 보상 수령   |   X 닫기",
      width - 24,
      10,
    );
  }

  private async grantDirectAttendanceModifier(modifierKey: keyof typeof modifierTypes, amount: number): Promise<void> {
    const modifierFactory = modifierTypes[modifierKey];

    console.log("[DIRECT_MODIFIER_START]", modifierKey, amount);

    if (typeof modifierFactory !== "function") {
      console.error("[ATTENDANCE] Modifier 생성 함수 없음", modifierKey);
      return;
    }

    for (let i = 0; i < amount; i++) {
      const modifierType = modifierFactory();

      if (!modifierType) {
        console.error("[ATTENDANCE] ModifierType 생성 실패", modifierKey);
        continue;
      }

      const modifier = modifierType.newModifier();

      if (!modifier) {
        console.error("[ATTENDANCE] Modifier 생성 실패", modifierKey);
        continue;
      }

      console.log("[DIRECT_MODIFIER_CREATED]", modifierType);
      console.log("[DIRECT_MODIFIER_INSTANCE]", modifier);

      const voucherCountsBefore = {
        ...globalScene.gameData.voucherCounts,
      };

      console.log("[VOUCHER_BEFORE]", voucherCountsBefore);

      globalScene.addModifier(modifier, false, false, true);

      const voucherCountsAfter = {
        ...globalScene.gameData.voucherCounts,
      };

      console.log("[VOUCHER_AFTER]", voucherCountsAfter);

      console.log("[DIRECT_MODIFIER_ADDED]", {
        modifierKey,
        modifier,
        voucherCountsBefore,
        voucherCountsAfter,
      });
    }
  }

  private async claimAttendance(): Promise<void> {
    if (this.attendanceClaimInProgress) {
      return;
    }

    const gameData = globalScene.gameData;
    const today = getDailyResetDate();

    if (gameData.lastAttendanceDate === today) {
      this.getUi().playError();
      return;
    }

    const nextCount = (gameData.attendanceCount ?? 0) + 1;
    const cycleDay = ((nextCount - 1) % 31) + 1;
    const reward = ATTENDANCE_REWARDS[cycleDay - 1];

    if (!reward) {
      console.error("[ATTENDANCE] 보상 데이터 없음", { cycleDay });
      this.getUi().playError();
      return;
    }

    this.attendanceClaimInProgress = true;
    try {
      console.log("[ATTENDANCE_REWARD]", reward);

      if (reward.type === "ROGUE_POINTS") {
        gameData.addRoguePoints(reward.amount);
      } else if (reward.delivery === "STORAGE") {
        gameData.addToStorage(reward.modifierKey, reward.amount);
      } else {
        await this.grantDirectAttendanceModifier(reward.modifierKey, reward.amount);
      }

      gameData.attendanceCount = nextCount;
      gameData.lastAttendanceDate = today;

      // 출석 상태와 지급된 보상을 같은 시스템 저장 데이터에 기록한다.
      const saved = await gameData.saveSystem();
      if (!saved) {
        // 서버 저장 실패 시 재수령을 허용하면 중복 보상이 발생할 수 있다.
        // 현재 실행의 출석 상태는 유지하고 오류를 기록한다.
        console.error("[ATTENDANCE] 시스템 저장 실패. 서버 연결 상태를 확인하세요.");
        this.getUi().playError();
      } else {
        console.log("[ATTENDANCE] 저장 완료", { today, attendanceCount: nextCount });
      }
    } catch (error) {
      console.error("[ATTENDANCE] 출석 처리 중 오류", error);
      this.getUi().playError();
    } finally {
      this.attendanceClaimInProgress = false;
      this.refresh();
    }
  }
}
