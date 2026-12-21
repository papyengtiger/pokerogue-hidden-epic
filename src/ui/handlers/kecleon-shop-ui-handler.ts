import { globalScene } from "#app/global-scene";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { Button } from "#enums/buttons";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import type { ModifierTypeOption } from "#modifiers/modifier-type";
import { AwaitableUiHandler } from "#ui/awaitable-ui-handler";
import { addTextObject, getModifierTierTextTint, getTextColor } from "#ui/text";
import { formatMoney } from "#utils/common";
import Phaser from "phaser";

// The supplied R40 design uses a 320 x 180 logical canvas. Scale the entire shop
// as a unit instead of mixing viewport-relative and design-relative coordinates.
const SHOP_WIDTH = 320;
const SHOP_HEIGHT = 180;
const SHOP_COLUMNS = 5;
const SHOP_SLOT_X = 30;
const SHOP_SLOT_Y = 35;
const SHOP_SLOT_DX = 48;
const SHOP_SLOT_DY = 25.5;
const SHOP_OPTION_SCALE = 0.42;

const shopTextScales = new WeakMap<Phaser.GameObjects.Text, { x: number; y: number }>();

function fitShopText(text: Phaser.GameObjects.Text, width: number, height: number): void {
  let base = shopTextScales.get(text);
  if (!base) {
    base = { x: text.scaleX, y: text.scaleY };
    shopTextScales.set(text, base);
  }
  text.setScale(base.x, base.y);
  const factor = Math.min(1, width / Math.max(1, text.displayWidth), height / Math.max(1, text.displayHeight));
  text.setScale(base.x * factor, base.y * factor);
}

/** Draw the static layers from the supplied HE-R40 shop artwork (shop.svg).
 * No extra textures, shared resource replacements or asynchronous loading. */
function createShopBackdrop(): Phaser.GameObjects.Graphics {
  const g = globalScene.add.graphics();
  const r = (x: number, y: number, width: number, height: number, color: number): void => {
    g.fillStyle(color, 1);
    g.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  };

  // Interior
  r(4, 5, 312, 156, 0x241b22);
  r(3, 5, 3, 156, 0x32251c);
  r(314, 5, 3, 156, 0x32251c);
  r(6, 23, 308, 134, 0x302a29);
  r(9, 26, 302, 128, 0x29372f);

  // Awning
  r(3, 2, 314, 3, 0x34271c);
  r(4, 5, 312, 3, 0x84603a);
  for (let x = 6, i = 0; x < SHOP_WIDTH - 6; x += 14, i++) {
    const color = i % 3 === 2 ? 0x806287 : i % 2 ? 0x80aa51 : 0x476d3a;
    r(x, 5, Math.min(14, SHOP_WIDTH - 6 - x), 7, color);
    r(x + 1, 5, Math.min(12, SHOP_WIDTH - 7 - x), 1, 0xb9d28b);
    r(x, 12, Math.min(14, SHOP_WIDTH - 6 - x), 3, color);
    r(x + 2, 15, Math.max(1, Math.min(10, SHOP_WIDTH - 8 - x)), 2, color);
  }
  r(7, 17, 306, 7, 0x2a3026);
  r(6, 24, 308, 2, 0x9d7545);
  r(6, 26, 308, 1, 0x3b2a20);

  // 5 x 5 merchandise shelves, aligned with the physical stock slots.
  for (let row = 0; row < 5; row++) {
    const y = SHOP_SLOT_Y + row * SHOP_SLOT_DY;
    for (let col = 0; col < SHOP_COLUMNS; col++) {
      const x = 10 + col * SHOP_SLOT_DX;
      r(x, y - 8, 43, 27, (row + col) % 2 ? 0x303e34 : 0x354438);
      r(x + 1, y - 7, 41, 1, 0x435344);
    }
    const shelf = Math.min(157, y + 21);
    r(9, shelf, 247, 3, 0x34261f);
    r(9, shelf, 247, 1, 0x9d744b);
    r(12, shelf + 1, 241, 1, 0x725235);
  }

  // Wooden posts and counter edge
  for (const x of [5, 310]) {
    r(x, 24, 5, 135, 0x634b30);
    r(x, 24, 1, 135, 0xba9255);
    r(x + 4, 24, 1, 135, 0x392b23);
    for (let y = 31; y < 156; y += 23) {
      r(x + 1, y, 3, 2, 0x3d3b37);
      r(x + 2, y, 1, 1, 0xb8ae85);
    }
  }
  r(6, 157, 308, 4, 0x61472e);
  r(6, 157, 308, 1, 0xb38a51);
  r(9, 161, 302, 1, 0x30241e);

  // Balances, sign, description footer and party panel
  r(9, 8, 96, 13, 0x29362d);
  r(215, 8, 96, 13, 0x29362d);
  r(125, 9, 70, 14, 0x3b2921);
  r(126, 10, 68, 12, 0x815d38);
  r(128, 11, 64, 10, 0x344e37);
  r(8, 161, 304, 18, 0x271f25);
  r(8, 161, 304, 1, 0x9d7545);
  g.fillStyle(0x303d32, 1);
  g.fillRoundedRect(269, 25, 47, 126, 3);
  g.lineStyle(1, 0x9d7545, 1);
  g.strokeRoundedRect(269, 25, 47, 126, 3);
  return g;
}

export type KecleonShopSelectCallback = (index: number) => boolean;

export type KecleonShopPutCallback = (index: number) => boolean;

export type KecleonShopExchangeCallback = (index: number) => boolean;

export class KecleonShopUiHandler extends AwaitableUiHandler {
  private modifierContainer!: Phaser.GameObjects.Container;
  private options: KecleonShopOption[] = [];
  private cursorObj: Phaser.GameObjects.Image | null = null;
  private onSelect: KecleonShopSelectCallback | null = null;
  private onPut: KecleonShopPutCallback | null = null;
  private onExchange: KecleonShopExchangeCallback | null = null;

  private itemDescriptionText!: Phaser.GameObjects.Text;
  private partySidebar: Phaser.GameObjects.Container | null = null;
  private paymentDueText!: Phaser.GameObjects.Text;
  private ownedGoldText!: Phaser.GameObjects.Text;
  private paymentDue = 0;
  /** Cursor in the physical 5x5 shelf, retained when the UI is rebuilt. */
  private lastShelfSlot = 0;

  constructor() {
    super(UiMode.KECLEON_SHOP);
  }

  setup(): void {
    const ui = this.getUi();

    this.modifierContainer = globalScene.add.container(0, -globalScene.scaledCanvas.height);
    this.modifierContainer.setName("kecleon-shop-options");
    this.modifierContainer.setVisible(false);
    this.updateShopLayout();

    this.modifierContainer.add(createShopBackdrop());

    const title = addTextObject(160, 16, "캘리몬 상점", TextStyle.PARTY, { align: "center" });
    title.setOrigin(0.5);
    title.setColor("#fff0bb");
    fitShopText(title, 58, 7);
    this.modifierContainer.add(title);

    this.paymentDueText = addTextObject(309, 14.5, "", TextStyle.MONEY, { align: "right" });
    this.paymentDueText.setOrigin(1, 0.5);
    this.paymentDueText.setVisible(false);
    this.modifierContainer.add(this.paymentDueText);

    this.ownedGoldText = addTextObject(11, 14.5, "", TextStyle.MONEY);
    this.ownedGoldText.setOrigin(0, 0.5);
    this.ownedGoldText.setVisible(false);
    this.modifierContainer.add(this.ownedGoldText);

    this.itemDescriptionText = addTextObject(13, 170, "", TextStyle.WINDOW, { fontSize: "42px" });
    this.itemDescriptionText.setOrigin(0, 0.5);
    this.itemDescriptionText.setWordWrapWidth(294 / Math.max(0.01, this.itemDescriptionText.scaleX), true);
    this.modifierContainer.add(this.itemDescriptionText);

    ui.add(this.modifierContainer);
    // Cover the default battle message background without covering its text,
    // the confirmation handler or the option/party overlays created above it.
    ui.moveAbove(this.modifierContainer, ui.getMessageHandler().bg);
  }

  private updateShopLayout(): void {
    const { width, height } = globalScene.scaledCanvas;
    this.modifierContainer.setPosition(0, -height);
    this.modifierContainer.setScale(width / SHOP_WIDTH, height / SHOP_HEIGHT);
  }

  private setItemDescription(description: string): void {
    this.getUi().clearText();
    this.itemDescriptionText.setText(description);
    fitShopText(this.itemDescriptionText, 294, 15);
  }

  private setupPartySidebar(): void {
    this.partySidebar?.destroy();
    this.partySidebar = globalScene.add.container(0, 0);
    this.partySidebar.setName("kecleon-shop-party-sidebar");
    this.modifierContainer.add(this.partySidebar);

    const title = addTextObject(292.5, 32, "파티", TextStyle.PARTY, { align: "center" });
    title.setOrigin(0.5);
    fitShopText(title, 39, 8);
    this.partySidebar.add(title);

    const party = globalScene.getPlayerParty();
    const spacing = Math.min(22, 93 / Math.max(1, party.length - 1));
    for (const [index, pokemon] of party.entries()) {
      const y = 47 + index * spacing;
      const key = pokemon.getIconAtlasKey(true, false);
      const frame = pokemon.getIconId(true, false);
      if (globalScene.textures.exists(key) && globalScene.textures.get(key).has(frame)) {
        const icon = globalScene.add.sprite(292.5, y, key, frame);
        icon.setScale(0.6);
        this.partySidebar.add(icon);
      } else {
        // Lazy-loaded atlas: preserve the visible party slot without creating a missing frame.
        const name = addTextObject(292.5, y, pokemon.getNameToRender(), TextStyle.PARTY, { align: "center" });
        name.setOrigin(0.5);
        fitShopText(name, 39, 11);
        this.partySidebar.add(name);
      }
    }
  }

  private buildShelf(typeOptions: ModifierTypeOption[]): void {
    // Both initial show and later refresh share the exact same physical slot coordinates.
    for (let slot = 0; slot < kecleonShopManager.getShopSlotCount(); slot++) {
      const itemIndex = kecleonShopManager.getItemIndexAtSlot(slot);
      const option = new KecleonShopOption(
        SHOP_SLOT_X + (slot % SHOP_COLUMNS) * SHOP_SLOT_DX,
        SHOP_SLOT_Y + Math.floor(slot / SHOP_COLUMNS) * SHOP_SLOT_DY,
        itemIndex >= 0 ? typeOptions[itemIndex] : null,
        itemIndex,
        slot,
      );
      option.setScale(SHOP_OPTION_SCALE);
      globalScene.add.existing(option);
      this.modifierContainer.add(option);
      this.options.push(option);
    }
  }

  show(args: any[]): boolean {
    if (args.length < 2 || !Array.isArray(args[0]) || !(args[1] instanceof Function)) {
      console.warn("[KECLEON_SHOP_UI_INVALID_ARGS]", args);
      return false;
    }

    super.show(args);

    this.clearOptionsOnly();
    this.getUi().clearText();

    const typeOptions = args[0] as ModifierTypeOption[];

    this.onSelect = args[1] as KecleonShopSelectCallback;

    this.onPut = args[2] instanceof Function ? (args[2] as KecleonShopPutCallback) : null;

    this.onExchange = args[3] instanceof Function ? (args[3] as KecleonShopExchangeCallback) : null;

    if (typeOptions.length === 0) {
      console.warn("[KECLEON_SHOP_UI_EMPTY]");
      return false;
    }

    this.updateShopLayout();
    this.modifierContainer.setVisible(true);
    this.buildShelf(typeOptions);
    this.setupPartySidebar();

    this.cursor = -1;
    this.setCursor(Math.min(this.lastShelfSlot, this.options.length - 1));

    this.awaitingActionInput = true;

    this.setPaymentDue(kecleonShopManager.getPaymentDue());

    console.log("[KECLEON_SHOP_UI_OPEN]", {
      count: this.options.length,
      items: typeOptions.map(o => ({
        name: o.type.getSafeName(),
        cost: o.cost,
      })),
    });

    return true;
  }

  /**
   * 골드 부족 경고 이후 선택을 한 번 더 확인합니다.
   * 여기서는 물품을 가져갈지만 확정하며 도둑질 판정이나 결제는 하지 않습니다.
   * 도둑질 판정은 상점 퇴장 시 최종 결제 처리에서만 수행해야 합니다.
   */
  private openOverBudgetConfirmation(selectedIndex: number): void {
    this.awaitingActionInput = false;
    // 기존 OPTION_SELECT의 handler가 끝나기 전에 또 다른 OPTION_SELECT를 열면
    // 기존 메뉴 종료 후처리가 새 메뉴까지 닫아 버릴 수 있으므로 다음 프레임에 엽니다.
    globalScene.time.delayedCall(0, () => {
      if (!this.modifierContainer?.visible) {
        return;
      }
      this.setItemDescription(
        "경고! 이 물품까지 가져가면 현재 소지한 골드로는 지불할 수 없습니다!\n정말 고르시겠습니까?",
      );
      globalScene.ui.setOverlayMode(UiMode.OPTION_SELECT, {
        options: [
          {
            label: "예",
            handler: () => {
              globalScene.ui.revertMode();
              // 경고창이 열려 있는 동안 선택된 물건의 상태가 바뀌었을 가능성 방지
              if (kecleonShopManager.isItemTaken(selectedIndex) && !kecleonShopManager.getPlacedItem(selectedIndex)) {
                globalScene.ui.playError();
                this.refreshShelf();
                return true;
              }
              this.onSelect?.(selectedIndex);
              return true;
            },
          },
          {
            label: "아니오",
            handler: () => {
              globalScene.ui.revertMode();
              // 선택만 취소. 물품 지급, 결제, 캘리몬 분노 모두 발생하지 않습니다.
              this.refreshShelf();
              return true;
            },
          },
        ],
        delay: 0,
      });
    });
  }

  private openItemActionMenu(): void {
    const physicalSlot = this.cursor;
    const selectedIndex = kecleonShopManager.getItemIndexAtSlot(physicalSlot);
    const isEmptySlot = selectedIndex < 0;
    const placedAtSlot = kecleonShopManager.getPlacedItemAtSlot(physicalSlot);
    const hasPlacedEmptyItem = isEmptySlot && !!placedAtSlot;
    const alreadyTaken = !isEmptySlot && kecleonShopManager.isItemTaken(selectedIndex) && !placedAtSlot;
    const callbackIndex = isEmptySlot ? -physicalSlot - 2 : selectedIndex;

    if (physicalSlot < 0 || physicalSlot >= this.options.length) {
      return;
    }

    this.awaitingActionInput = false;

    globalScene.ui.setOverlayMode(UiMode.OPTION_SELECT, {
      options: [
        ...(!isEmptySlot && !alreadyTaken
          ? [
              {
                label: "가져가기",
                handler: () => {
                  globalScene.ui.revertMode();

                  this.awaitingActionInput = false;
                  if (
                    kecleonShopManager.isItemTaken(selectedIndex)
                    && !kecleonShopManager.getPlacedItem(selectedIndex)
                  ) {
                    globalScene.ui.playError();
                    this.awaitingActionInput = true;
                    this.refreshShelf();
                    return true;
                  }

                  const candidate = this.options[physicalSlot].modifierTypeOption;
                  const newDue = kecleonShopManager.getPaymentDue() + (candidate?.cost ?? 0);
                  if (candidate && newDue > globalScene.money && this.onSelect) {
                    this.openOverBudgetConfirmation(selectedIndex);
                  } else {
                    this.onSelect?.(selectedIndex);
                  }
                  return true;
                },
              },
            ]
          : []),
        ...(!isEmptySlot || hasPlacedEmptyItem
          ? [
              {
                label: hasPlacedEmptyItem ? "놓은 물건 되가져오기" : "교환하기",
                handler: () => {
                  globalScene.ui.revertMode();

                  this.awaitingActionInput = true;

                  console.log("[KECLEON_SHOP_EXCHANGE_ITEM]", {
                    index: selectedIndex,
                  });

                  if (this.onExchange) {
                    return this.onExchange(callbackIndex);
                  }

                  return true;
                },
              },
            ]
          : []),
        ...(!hasPlacedEmptyItem
          ? [
              {
                label: "두기",
                handler: () => {
                  globalScene.ui.revertMode();

                  this.awaitingActionInput = true;

                  console.log("[KECLEON_SHOP_PUT_ITEM]", {
                    index: selectedIndex,
                  });

                  if (this.onPut) {
                    return this.onPut(callbackIndex);
                  }

                  return true;
                },
              },
            ]
          : []),
        {
          label: "취소",
          handler: () => {
            globalScene.ui.revertMode();

            this.awaitingActionInput = true;

            return true;
          },
        },
      ],
      delay: 0,
    });
  }

  processInput(button: Button): boolean {
    if (!this.awaitingActionInput || this.options.length === 0) {
      return false;
    }

    let success = false;

    switch (button) {
      case Button.LEFT:
      case Button.RIGHT:
      case Button.UP:
      case Button.DOWN: {
        const columns = 5;
        const count = this.options.length;
        const rowStart = Math.floor(this.cursor / columns) * columns;
        const rowLength = Math.min(columns, count - rowStart);
        const column = this.cursor % columns;
        let next = this.cursor;

        if (button === Button.LEFT) {
          next = rowStart + ((column - 1 + rowLength) % rowLength);
        } else if (button === Button.RIGHT) {
          next = rowStart + ((column + 1) % rowLength);
        } else {
          const rowCount = Math.ceil(count / columns);
          const row = Math.floor(this.cursor / columns);
          const nextRow = (row + (button === Button.DOWN ? 1 : -1) + rowCount) % rowCount;
          next = Math.min(nextRow * columns + column, count - 1);
        }

        success = this.setCursor(next);
        break;
      }

      case Button.ACTION: {
        this.openItemActionMenu();
        success = true;
        break;
      }

      case Button.CANCEL: {
        if (this.onSelect) {
          success = this.onSelect(-1);
        }
        break;
      }
    }

    if (success) {
      this.getUi().playSelect();
    }

    return success;
  }

  setCursor(cursor: number): boolean {
    if (this.options.length === 0) {
      return false;
    }

    const ret = super.setCursor(cursor);

    if (!this.cursorObj) {
      this.cursorObj = globalScene.add.image(0, 0, "cursor");
      this.cursorObj.setName("kecleon-shop-cursor");
      this.modifierContainer.add(this.cursorObj);
    }

    const selected = this.options[cursor];

    if (!selected) {
      return ret;
    }

    this.lastShelfSlot = cursor;
    this.cursorObj.setPosition(selected.x - 12, selected.y + 2);

    const itemIndex = kecleonShopManager.getItemIndexAtSlot(cursor);
    const placed = kecleonShopManager.getPlacedItemAtSlot(cursor);
    if (itemIndex < 0 && !placed) {
      this.setItemDescription("빈 진열대. 어떤 종류의 물건이든 놓을 수 있다.");
      return ret;
    }

    if (itemIndex >= 0 && kecleonShopManager.isItemTaken(itemIndex) && !placed) {
      this.setItemDescription("아무것도 놓여 있지 않다.");
      return ret;
    }

    const type = placed?.modifier.type ?? selected.modifierTypeOption?.type;

    if (!type) {
      this.setItemDescription("빈 진열대.");
      return ret;
    }

    const cost = selected.modifierTypeOption?.cost;
    this.setItemDescription(
      cost == null ? type.getDescription() : `${type.getDescription()}\n${formatMoney(globalScene.moneyFormat, cost)}`,
    );

    return ret;
  }

  public setPaymentDue(amount: number): void {
    this.paymentDue = Math.max(0, amount);

    const insufficient = this.paymentDue > globalScene.money;

    const textStyle = insufficient ? TextStyle.PARTY_RED : TextStyle.MONEY;

    const warning = insufficient ? " !" : "";

    this.paymentDueText.setText(`지불 예정: ${formatMoney(globalScene.moneyFormat, this.paymentDue)}${warning}`);

    this.paymentDueText.setColor(getTextColor(textStyle, false));

    this.paymentDueText.setShadowColor(getTextColor(textStyle, true));

    this.paymentDueText.setVisible(true);
    this.ownedGoldText.setText(`보유 골드: ${formatMoney(globalScene.moneyFormat, globalScene.money)}`);
    this.ownedGoldText.setVisible(true);
    fitShopText(this.ownedGoldText, 92, 9);
    fitShopText(this.paymentDueText, 92, 9);
  }

  /** Rebuild the displayed goods without changing the current shop mode or cursor. */
  public refreshShelf(): void {
    if (this.options.length === 0) {
      return;
    }
    const slot = Math.max(0, Math.min(this.cursor, this.options.length - 1));
    const options = kecleonShopManager.getShopOptions();
    this.clearOptionsOnly();
    this.updateShopLayout();
    this.buildShelf(options);
    this.setupPartySidebar();
    if (this.options.length > 0) {
      this.cursor = -1;
      this.setCursor(Math.min(slot, this.options.length - 1));
    }
    this.setPaymentDue(kecleonShopManager.getPaymentDue());
    this.awaitingActionInput = true;
  }

  public updateCostText(): void {
    for (const option of this.options) {
      option.updateCostText();
    }
  }

  clear(): void {
    super.clear();

    this.awaitingActionInput = false;
    this.onSelect = null;
    this.onPut = null;
    this.onExchange = null;

    this.getUi().clearText();
    this.clearOptionsOnly();

    this.modifierContainer.setVisible(false);

    this.paymentDue = 0;
    this.lastShelfSlot = 0;
    this.paymentDueText.setText("");
    this.paymentDueText.setVisible(false);
    this.ownedGoldText.setText("");
    this.ownedGoldText.setVisible(false);
    this.itemDescriptionText.setText("");

    console.log("[KECLEON_SHOP_UI_CLEAR]");
  }

  private clearOptionsOnly(): void {
    this.partySidebar?.destroy();
    this.partySidebar = null;
    if (this.cursorObj) {
      this.cursorObj.destroy();
      this.cursorObj = null;
    }

    for (const option of this.options) {
      option.destroy();
    }

    this.options = [];
    this.cursor = 0;
  }
}

class KecleonShopOption extends Phaser.GameObjects.Container {
  public readonly modifierTypeOption: ModifierTypeOption | null;

  private item!: Phaser.GameObjects.Sprite;
  private itemText!: Phaser.GameObjects.Text;
  private itemCostText!: Phaser.GameObjects.Text;

  private readonly shopIndex: number;
  private readonly physicalSlot: number;

  constructor(
    x: number,
    y: number,
    modifierTypeOption: ModifierTypeOption | null,
    shopIndex: number,
    physicalSlot: number,
  ) {
    super(globalScene, x, y);

    this.modifierTypeOption = modifierTypeOption;
    this.shopIndex = shopIndex;
    this.physicalSlot = physicalSlot;

    this.setup();
  }

  private setup(): void {
    const placed = kecleonShopManager.getPlacedItemAtSlot(this.physicalSlot);
    const taken = this.shopIndex < 0 || kecleonShopManager.isItemTaken(this.shopIndex);
    const type = placed?.modifier.type ?? this.modifierTypeOption?.type;

    // 가져간 뒤 아무것도 두지 않은 슬롯 = 빈칸
    if ((taken || !type) && !placed) {
      this.setupEmptySlot();
      return;
    }

    this.item = globalScene.add.sprite(0, 0, "items", type.iconImage);

    this.add(this.item);

    this.itemText = addTextObject(0, 25, type.getSafeName(), TextStyle.PARTY, { align: "center" });

    this.itemText.setOrigin(0.5, 0);
    fitShopText(this.itemText, 42 / SHOP_OPTION_SCALE, 4.2 / SHOP_OPTION_SCALE);

    if (type.tier != null) {
      this.itemText.setTint(getModifierTierTextTint(type.tier));
    }

    this.add(this.itemText);

    this.itemCostText = addTextObject(0, 35, "", TextStyle.MONEY, { align: "center" });

    this.itemCostText.setOrigin(0.5, 0);
    this.add(this.itemCostText);

    this.updateCostText();
  }

  private setupEmptySlot(): void {
    this.itemText = addTextObject(0, 25, "-", TextStyle.PARTY, { align: "center" });

    this.itemText.setOrigin(0.5, 0);
    fitShopText(this.itemText, 42 / SHOP_OPTION_SCALE, 4.2 / SHOP_OPTION_SCALE);
    this.add(this.itemText);

    this.itemCostText = addTextObject(0, 35, "", TextStyle.MONEY, { align: "center" });

    this.itemCostText.setOrigin(0.5, 0);
    this.add(this.itemCostText);
  }

  public updateCostText(): void {
    const placed = kecleonShopManager.getPlacedItemAtSlot(this.physicalSlot);
    const taken = this.shopIndex < 0 || kecleonShopManager.isItemTaken(this.shopIndex);

    if (taken && !placed) {
      this.itemCostText?.setText("");
      return;
    }
    if (this.shopIndex < 0 && placed) {
      this.itemCostText?.setText("두기");
      fitShopText(this.itemCostText, 42 / SHOP_OPTION_SCALE, 4.2 / SHOP_OPTION_SCALE);
      return;
    }

    const cost = this.modifierTypeOption?.cost ?? 0;

    const textStyle = cost <= globalScene.money ? TextStyle.MONEY : TextStyle.PARTY_RED;

    this.itemCostText.setText(formatMoney(globalScene.moneyFormat, cost));
    fitShopText(this.itemCostText, 42 / SHOP_OPTION_SCALE, 4.2 / SHOP_OPTION_SCALE);

    this.itemCostText.setColor(getTextColor(textStyle, false));

    this.itemCostText.setShadowColor(getTextColor(textStyle, true));
  }
}
