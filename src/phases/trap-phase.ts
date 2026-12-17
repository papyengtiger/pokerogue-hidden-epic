import { globalScene } from "#app/global-scene";
import { Phase } from "#app/phase";
import { allAbilities } from "#data/data-lists";
import type { Trap } from "#data/trap/trap";
import { getTrapDescription } from "#data/trap/trap-definition";
import { type TrapDetection, trapManager } from "#data/trap/trap-manager";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { UiMode } from "#enums/ui-mode";
import type { OptionSelectConfig, OptionSelectItem } from "#ui/abstract-option-select-ui-handler";
import Phaser from "phaser";

const TRAP_TEXTURE_FOLDER = "trap";
const PLAYER_TRAP_POSITION = { x: 106, y: 116 };
const ENEMY_TRAP_POSITION = { x: 234, y: 78 };
const TRAP_FADE_TIME = 500;

export class TrapPhase extends Phase {
  public readonly phaseName = "TrapPhase";
  private trapImages: Phaser.GameObjects.Image[] = [];
  private resolving = false;
  private revealed = false;
  private finished = false;

  public override start(): void {
    super.start();
    const trap = trapManager.prepareBattleTrap();
    if (!trap) {
      this.end();
      return;
    }
    const detection = trapManager.getDetection();
    void this.presentDetection(trap, detection);
  }

  private async presentDetection(trap: Trap, detection: TrapDetection): Promise<void> {
    await globalScene.ui.setMode(UiMode.MESSAGE);
    if (detection.kind === "none") {
      // No menu, even when the player owns a machine.
      void this.resolve(false);
      return;
    }
    const text =
      detection.kind === "radar"
        ? "로그레이더가 함정을 감지했다!"
        : `${detection.pokemon.getName()}의 ${allAbilities[detection.ability]?.name ?? "특성"}!\n주변에 함정이 있는 것 같다!`;
    globalScene.ui.showText(
      text,
      null,
      () => {
        void this.presentChoice(trap, detection);
      },
      null,
      true,
    );
  }

  private async presentChoice(trap: Trap, detection: TrapDetection): Promise<void> {
    if (this.resolving) {
      return;
    }
    if (detection.kind === "radar") {
      await this.reveal(trap);
      // Separate pages avoid clipping in the battle message box.
      globalScene.ui.showText(
        this.identityText(trap),
        null,
        () => {
          globalScene.ui.showText(
            getTrapDescription(trap.type, trap.variant),
            null,
            () => this.offerMachine(),
            null,
            true,
          );
        },
        null,
        true,
      );
    } else {
      // Do not show name, grade, target, picture or rewards before the decision.
      this.offerMachine();
    }
  }

  private offerMachine(): void {
    if (this.resolving) {
      return;
    }
    if (!trapManager.canDisarmPreparedTrap()) {
      const text =
        trapManager.getSynchroMachineCount() === 0 ? "사용할 수 있는 싱크로머신이 없다!" : "이 함정은 파괴할 수 없다!";
      globalScene.ui.showText(
        text,
        null,
        () => {
          void this.resolve(false);
        },
        null,
        true,
      );
      return;
    }
    globalScene.ui.showText(
      `싱크로머신을 사용하여 함정을 파괴할까?\n남은 싱크로머신: ${trapManager.getSynchroMachineCount()}개`,
      null,
      () => this.openChoice(),
      null,
      true,
    );
  }

  private openChoice(): void {
    if (this.resolving) {
      return;
    }
    const options: OptionSelectItem[] = [
      {
        label: "예",
        keepOpen: true,
        handler: () => {
          void this.resolve(true);
          return true;
        },
      },
      {
        label: "아니오",
        keepOpen: true,
        handler: () => {
          void this.resolve(false);
          return true;
        },
      },
    ];
    const config: OptionSelectConfig = { options, maxOptions: 2, yOffset: 0 };
    globalScene.ui.setMode(UiMode.OPTION_SELECT, config);
  }

  private identityText(trap: Trap): string {
    const side =
      trap.targetSide === ArenaTagSide.BOTH ? "양측" : trap.targetSide === ArenaTagSide.PLAYER ? "아군" : "상대";
    return `[${trap.gradeName}] ${trap.displayName}\n작동 대상: ${side}`;
  }

  private async reveal(trap: Trap): Promise<void> {
    if (this.revealed) {
      return;
    }
    this.revealed = true;
    trapManager.revealPreparedTrap();
    const key = trap.imageKey;
    if (!globalScene.textures.exists(key)) {
      await new Promise<void>(resolve => {
        globalScene.loadImage(key, TRAP_TEXTURE_FOLDER);
        globalScene.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
        if (!globalScene.load.isLoading()) {
          globalScene.load.start();
        }
      });
    }
    // Missing artwork must not interrupt the trap.
    if (!globalScene.textures.exists(key)) {
      return;
    }
    const add = (position: { x: number; y: number }): void => {
      const image = globalScene.add.image(position.x, position.y, key).setOrigin(0.5).setScale(1);
      globalScene.field.add(image);
      this.trapImages.push(image);
    };
    if (trap.targetSide !== ArenaTagSide.ENEMY) {
      add(PLAYER_TRAP_POSITION);
    }
    if (trap.targetSide !== ArenaTagSide.PLAYER) {
      add(ENEMY_TRAP_POSITION);
    }
  }

  private async resolve(useMachine: boolean): Promise<void> {
    if (this.resolving) {
      return;
    }
    this.resolving = true;
    const trap = trapManager.getPendingTrap();
    if (!trap) {
      this.end();
      return;
    }
    await globalScene.ui.setMode(UiMode.MESSAGE);
    // The manager rechecks detection and ownership, and commits/consumes exactly once.
    const disarmed = useMachine && trapManager.tryDisarmPreparedTrap();
    await this.reveal(trap);
    const text = disarmed
      ? `싱크로머신으로 ${trap.displayName}을(를) 파괴했다!\n싱크로머신 1개를 사용했다!`
      : `${useMachine ? "싱크로머신을 사용할 수 없었다!\n" : ""}${trap.displayName}이(가) 작동했다!`;
    globalScene.ui.showText(
      text,
      null,
      () => {
        void this.finishResolution(disarmed);
      },
      null,
      true,
    );
  }

  private async finishResolution(disarmed: boolean): Promise<void> {
    if (this.finished) {
      return;
    }
    this.finished = true;
    try {
      if (!disarmed) {
        try {
          await trapManager.activatePreparedTrap();
        } catch (error) {
          console.error("[TRAP_ACTIVATE_ERROR]", error);
        }
      } else {
        // 작동한 함정은 보상 없음. 성공적으로 파괴했을 때만 기본+추가 보상 지급.
        await trapManager.grantBaseReward();
        await trapManager.grantDisarmBonus();
      }
    } catch (error) {
      console.error("[TRAP_RESOLVE_ERROR]", error);
    } finally {
      await this.clearTrapImages();
      trapManager.clearPendingTrap();
      this.end();
    }
  }

  private clearTrapImages(): Promise<void> {
    return Promise.all(
      this.trapImages.splice(0).map(
        image =>
          new Promise<void>(resolve => {
            globalScene.tweens.add({
              targets: image,
              alpha: 0,
              duration: TRAP_FADE_TIME,
              onComplete: () => {
                image.destroy();
                resolve();
              },
            });
          }),
      ),
    ).then(() => undefined);
  }
}
