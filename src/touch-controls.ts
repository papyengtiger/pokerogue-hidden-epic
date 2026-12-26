import { globalScene } from "#app/global-scene";
import { Button } from "#enums/buttons";
import { UiMode } from "#enums/ui-mode";
import type Phaser from "phaser";

const repeatInputDelayMillis = 250;
const repeatableKeys = new Set(["UP", "DOWN", "LEFT", "RIGHT"]);
const battleTouchModes = new Set([
  UiMode.COMMAND,
  UiMode.FIGHT,
  UiMode.TARGET_SELECT,
  UiMode.CONFIRM,
  UiMode.MESSAGE,
]);

type PressedKey = { node: HTMLElement; interval?: ReturnType<typeof setInterval> };
type PointerOwner = { node: HTMLElement; key: string };

export class TouchControl {
  readonly events: Phaser.Events.EventEmitter;
  private readonly pressedKeys = new Map<string, PressedKey>();
  private readonly pointerOwners = new Map<number, PointerOwner>();
  private disabled = false;

  constructor() {
    this.events = globalScene.game.events;
    this.init();
  }

  /** Stop gameplay input while the virtual controls are being repositioned. */
  disable() {
    this.disabled = true;
    this.deactivatePressedKey();
  }

  enable() {
    this.disabled = false;
  }

  init() {
    this.preventElementZoom(document.querySelector("#dpad"));
    document.querySelectorAll<HTMLElement>(".apad-button").forEach(element => this.preventElementZoom(element));
    for (const button of document.querySelectorAll<HTMLElement>("[data-key]")) {
      const key = button.dataset.key;
      if (key) {
        this.bindKey(button, key);
      }
    }

    // A release outside a button (or a cancelled gesture) must still clear its state.
    window.addEventListener("pointerup", this.finishPointer, true);
    window.addEventListener("pointercancel", this.finishPointer, true);
    this.bindBattleCanvasGuard();
  }

  private consumeEvent(event: Event): void {
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopImmediatePropagation();
  }

  /**
   * Pointer events are the single source of virtual-button input.
   * Touch/compatibility mouse events must never trigger another game action.
   */
  bindKey(node: HTMLElement, key: string) {
    this.preventElementZoom(node);

    node.addEventListener("pointerdown", event => {
      // The parent control group needs pointer events for configuration dragging.
      if (this.disabled) {
        return;
      }
      this.consumeEvent(event);
      if (event.button !== 0 || this.pointerOwners.has(event.pointerId)) {
        return;
      }

      this.pointerOwners.set(event.pointerId, { node, key });
      try {
        node.setPointerCapture(event.pointerId);
      } catch {
        // The window-level release/cancel listeners also handle capture failures.
      }
      this.touchButtonDown(node, key);
    });

    node.addEventListener("pointermove", event => {
      if (!this.disabled) {
        this.consumeEvent(event);
      }
    });
    node.addEventListener("lostpointercapture", this.finishPointer);

    // Prevent native/synthesized events from escaping a control to the game's input manager.
    // Do not create a synthetic click for rapid taps.
    for (const type of [
      "touchstart", "touchmove", "touchend", "touchcancel",
      "mousedown", "mouseup", "click", "dblclick", "contextmenu",
    ]) {
      node.addEventListener(
        type,
        event => {
          if (!this.disabled) {
            this.consumeEvent(event);
          }
        },
        { passive: false },
      );
    }
  }

  private finishPointer = (event: PointerEvent): void => {
    const owner = this.pointerOwners.get(event.pointerId);
    if (!owner) {
      return;
    }
    this.consumeEvent(event);
    this.pointerOwners.delete(event.pointerId);
    // A second finger holding the same key must not be released by the first.
    if (![...this.pointerOwners.values()].some(other => other.key === owner.key)) {
      this.touchButtonUp(owner.node, owner.key);
    }
    try {
      if (owner.node.hasPointerCapture(event.pointerId)) {
        owner.node.releasePointerCapture(event.pointerId);
      }
    } catch {
      // The browser may already have released pointer capture.
    }
  };

  touchButtonDown(node: HTMLElement, key: string) {
    if (this.disabled || this.pressedKeys.has(key) || !Object.prototype.hasOwnProperty.call(Button, key)) {
      return;
    }
    const modeAtPress = globalScene.ui?.getMode();
    const versionAtPress = globalScene.ui?.getModeChangeVersion();
    const sameUi = () => globalScene.ui?.getMode() === modeAtPress
      && globalScene.ui?.getModeChangeVersion() === versionAtPress;
    const press: PressedKey = { node };
    this.pressedKeys.set(key, press);
    node.classList.add("active");
    if (!this.simulateKeyboardEvent("keydown", key)) {
      this.pressedKeys.delete(key);
      node.classList.remove("active");
      return;
    }

    // Confirmation, cancellation and other action buttons are one-shot.
    // Only directions repeat, and never carry over into a different UI mode.
    if (repeatableKeys.has(key) && this.pressedKeys.get(key) === press && sameUi()) {
      press.interval = setInterval(() => {
        if (this.disabled || !sameUi()) {
          clearInterval(press.interval);
          press.interval = undefined;
          return;
        }
        this.simulateKeyboardEvent("keydown", key);
      }, repeatInputDelayMillis);
    }
  }

  touchButtonUp(node: HTMLElement, key: string, id?: string) {
    const press = this.pressedKeys.get(key);
    if (!press) {
      return;
    }
    this.pressedKeys.delete(key);
    clearInterval(press.interval);
    press.node.classList.remove("active");
    node.classList.remove("active");
    if (id) {
      document.getElementById(id)?.classList.remove("active");
    }
    this.simulateKeyboardEvent("keyup", key);
  }

  simulateKeyboardEvent(eventType: string, key: string): boolean {
    if (!Object.prototype.hasOwnProperty.call(Button, key) || (this.disabled && eventType === "keydown")) {
      return false;
    }
    const button = Button[key as keyof typeof Button];
    if (eventType !== "keydown" && eventType !== "keyup") {
      return false;
    }
    this.events.emit(eventType === "keydown" ? "input_down" : "input_up", {
      controller_type: "keyboard",
      button,
      isTouch: true,
    });
    return true;
  }

  /** Prevent zoom/scroll without generating an extra click. */
  preventElementZoom(element: HTMLElement | null): void {
    if (element) {
      element.style.touchAction = "none";
    }
  }

  /**
   * While visible virtual controls are available in battle, disable direct
   * touchscreen selection on the game canvas. Mouse and other screens remain usable.
   */
  private shouldBlockBattleCanvasTouch(): boolean {
    const mode = globalScene.ui?.getMode();
    if (this.disabled || !globalScene.currentBattle || mode == null || !battleTouchModes.has(mode)) {
      return false;
    }
    const controls = document.getElementById("touchControls");
    if (!controls || controls.classList.contains("config-mode") || !controls.getClientRects().length) {
      return false;
    }
    const rootStyle = window.getComputedStyle(controls);
    if (rootStyle.visibility === "hidden" || rootStyle.opacity === "0") {
      return false;
    }
    // If touch controls were hidden in settings, don't take away the fallback
    // touchscreen input. Check the actual A button rather than only the wrapper.
    return [...controls.querySelectorAll<HTMLElement>('[data-key="ACTION"], [data-key="SUBMIT"]')].some(button => {
      const style = window.getComputedStyle(button);
      const rect = button.getBoundingClientRect();
      if (
        rect.width <= 0 || rect.height <= 0 || style.visibility !== "visible" || style.pointerEvents === "none"
      ) {
        return false;
      }
      for (let element: HTMLElement | null = button; element && element !== controls; element = element.parentElement) {
        if (window.getComputedStyle(element).opacity === "0") {
          return false;
        }
      }
      return true;
    });
  }

  private bindBattleCanvasGuard(): void {
    const canvas = globalScene.game.canvas;
    if (!canvas) {
      return;
    }

    // Track gestures from their start, so switching to another UI mid-gesture
    // cannot accidentally deliver the release to that new UI.
    const blockedPointers = new Set<number>();
    const blockedTouches = new Set<number>();
    const options = { capture: true, passive: false };

    canvas.addEventListener("pointerdown", event => {
      blockedPointers.delete(event.pointerId);
      if (event.pointerType === "touch" && this.shouldBlockBattleCanvasTouch()) {
        blockedPointers.add(event.pointerId);
        this.consumeEvent(event);
      }
    }, options);
    for (const type of ["pointermove", "pointerup", "pointercancel"] as const) {
      canvas.addEventListener(type, event => {
        if (blockedPointers.has(event.pointerId)) {
          if (type !== "pointermove") {
            blockedPointers.delete(event.pointerId);
          }
          this.consumeEvent(event);
        }
      }, options);
    }

    canvas.addEventListener("touchstart", event => {
      for (const touch of Array.from(event.changedTouches)) {
        blockedTouches.delete(touch.identifier);
      }
      if (this.shouldBlockBattleCanvasTouch()) {
        for (const touch of Array.from(event.changedTouches)) {
          blockedTouches.add(touch.identifier);
        }
        this.consumeEvent(event);
      }
    }, options);
    for (const type of ["touchmove", "touchend", "touchcancel"] as const) {
      canvas.addEventListener(type, event => {
        let blocked = false;
        for (const touch of Array.from(event.changedTouches)) {
          if (blockedTouches.has(touch.identifier)) {
            blocked = true;
            if (type !== "touchmove") {
              blockedTouches.delete(touch.identifier);
            }
          }
        }
        if (blocked) {
          this.consumeEvent(event);
        }
      }, options);
    }

    // Chromium exposes whether a compatibility mouse event came from touch.
    // Real mouse input is unaffected, including on touchscreen PCs.
    for (const type of ["mousedown", "mouseup", "click"] as const) {
      canvas.addEventListener(type, event => {
        const mouseEvent = event as MouseEvent & {
          sourceCapabilities?: { firesTouchEvents?: boolean };
          pointerType?: string;
        };
        if (
          (mouseEvent.sourceCapabilities?.firesTouchEvents || mouseEvent.pointerType === "touch")
          && this.shouldBlockBattleCanvasTouch()
        ) {
          this.consumeEvent(event);
        }
      }, options);
    }
  }

  /** Release all virtual buttons, including held info buttons, on focus loss/configuration. */
  deactivatePressedKey(): void {
    const owners = [...this.pointerOwners.entries()];
    this.pointerOwners.clear();
    for (const [key, press] of this.pressedKeys) {
      this.touchButtonUp(press.node, key);
    }
    for (const [pointerId, owner] of owners) {
      try {
        if (owner.node.hasPointerCapture(pointerId)) {
          owner.node.releasePointerCapture(pointerId);
        }
      } catch {
        // The pointer is no longer active.
      }
    }
    for (const button of document.querySelectorAll("[data-key]")) {
      button.classList.remove("active");
    }
  }
}

/**
 * Check if the device has a touchscreen.
 *
 * @returns `true` if the device has a touchscreen, otherwise `false`.
 */
export function hasTouchscreen(): boolean {
  return window.matchMedia("(hover: none), (pointer: coarse)").matches;
}

/**
 * Check if the device is a mobile device.
 *
 * @returns `true` if the device is a mobile device, otherwise `false`.
 */
export function isMobile(): boolean {
  let ret = false;
  (a => {
    // Check the user agent string against a regex for mobile devices
    if (
      /(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(
        a,
      )
      || /1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw-(n|u)|c55\/|capi|ccwa|cdm-|cell|chtm|cldc|cmd-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc-s|devi|dica|dmob|do(c|p)o|ds(12|-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(-|_)|g1 u|g560|gene|gf-5|g-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd-(m|p|t)|hei-|hi(pt|ta)|hp( i|ip)|hs-c|ht(c(-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i-(20|go|ma)|i230|iac( |-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|-[a-w])|libw|lynx|m1-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|-([1-8]|c))|phil|pire|pl(ay|uc)|pn-2|po(ck|rt|se)|prox|psio|pt-g|qa-a|qc(07|12|21|32|60|-[2-7]|i-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h-|oo|p-)|sdk\/|se(c(-|0|1)|47|mc|nd|ri)|sgh-|shar|sie(-|m)|sk-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h-|v-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl-|tdg-|tel(i|m)|tim-|t-mo|to(pl|sh)|ts(70|m-|m3|m5)|tx-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas-|your|zeto|zte-/i.test(
        a.substr(0, 4),
      )
    ) {
      ret = true;
    }
  })(navigator.userAgent || navigator.vendor || window["opera"]);
  return ret;
}
