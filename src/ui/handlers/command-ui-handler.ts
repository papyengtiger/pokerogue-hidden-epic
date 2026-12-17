import { MAX_TERAS_PER_ARENA } from "#app/constants";
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { canUseRogueScanner } from "#data/monster-house/rogue-scanner";
import { getTypeRgb } from "#data/type";
import { Button } from "#enums/buttons";
import { Command } from "#enums/command";
import { PokemonType } from "#enums/pokemon-type";
import { TextStyle } from "#enums/text-style";
import { UiMode } from "#enums/ui-mode";
import { PartyUiHandler, PartyUiMode } from "#ui/party-ui-handler";
import { addTextObject } from "#ui/text";
import { UiHandler } from "#ui/ui-handler";
import { canTerastallize } from "#utils/pokemon-utils";
import i18next from "i18next";

// UI 전용 커서로, 저장된 전투 Command enum / turnCommands에는 넣지 않는다.
const ROGUE_SCANNER_CURSOR = 1000;

export class CommandUiHandler extends UiHandler {
  private commandsContainer: Phaser.GameObjects.Container;
  private cursorObj: Phaser.GameObjects.Image | null;

  private teraButton: Phaser.GameObjects.Sprite;

  private rotomDexButton: Phaser.GameObjects.Sprite;
  private trainerCardButton: Phaser.GameObjects.Text;
  private rogueScannerButton: Phaser.GameObjects.Text;

  protected fieldIndex = 0;
  protected cursor2 = 0;

  constructor() {
    super(UiMode.COMMAND);
  }

  setup() {
    const ui = this.getUi();
    const commands = [
      i18next.t("commandUiHandler:fight"),
      i18next.t("commandUiHandler:ball"),
      i18next.t("commandUiHandler:pokemon"),
      i18next.t("commandUiHandler:run"),
    ];

    this.commandsContainer = globalScene.add.container(217, -38.7);
    this.commandsContainer.setName("commands");
    this.commandsContainer.setVisible(false);
    ui.add(this.commandsContainer);

    this.teraButton = globalScene.add.sprite(-32, 15, "button_tera");
    this.teraButton.setName("terastallize-button");
    this.teraButton.setScale(1.3);
    this.teraButton.setFrame("fire");
    this.teraButton.setPipeline(globalScene.spritePipeline, {
      tone: [0.0, 0.0, 0.0, 0.0],
      ignoreTimeTint: true,
      teraColor: getTypeRgb(PokemonType.FIRE),
      isTerastallized: false,
    });
    this.commandsContainer.add(this.teraButton);
    console.log("[ROTOM_DEX_TEXTURE_EXISTS]", globalScene.textures.exists("button_rotom_dex"));
    this.rotomDexButton = globalScene.add.sprite(-60, 15, "button_rotom_dex");
    this.rotomDexButton.setName("rotom-dex-button");
    this.rotomDexButton.setScale(0.3);
    this.commandsContainer.add(this.rotomDexButton);

    // Temporary text button; replace with a dedicated 34x46 card icon later.
    this.trainerCardButton = addTextObject(-95, 8, "CARD", TextStyle.WINDOW_BATTLE_COMMAND);
    this.trainerCardButton.setName("trainer-card-button");
    this.commandsContainer.add(this.trainerCardButton);

    // 기존 CARD 바로 아래에 배치해 기존 명령 및 로톰도감과 겹치지 않게 한다.
    this.rogueScannerButton = addTextObject(-95, 24, "SCAN", TextStyle.WINDOW_BATTLE_COMMAND);
    this.rogueScannerButton.setName("rogue-scanner-button");
    this.rogueScannerButton.setVisible(false);
    this.commandsContainer.add(this.rogueScannerButton);

    for (let c = 0; c < commands.length; c++) {
      const commandText = addTextObject(
        c % 2 === 0 ? 0 : 55.8,
        c < 2 ? 0 : 16,
        commands[c],
        TextStyle.WINDOW_BATTLE_COMMAND,
      );
      commandText.setName(commands[c]);
      this.commandsContainer.add(commandText);
    }
  }

  show(args: any[]): boolean {
    super.show(args);

    this.fieldIndex = args.length > 0 ? (args[0] as number) : 0;

    this.commandsContainer.setVisible(true);

    this.rotomDexButton.setVisible(true);
    this.trainerCardButton.setVisible(true);
    const scannerAvailable = canUseRogueScanner();
    this.rogueScannerButton.setVisible(scannerAvailable);
    if (!scannerAvailable && this.getCursor() === ROGUE_SCANNER_CURSOR) {
      this.setCursor(Command.FIGHT);
    }

    const currentPhase = globalScene.phaseManager.getCurrentPhase();
    const standbyPhase = globalScene.phaseManager.getStandbyPhase();
    const commandPhase = currentPhase?.is("CommandPhase")
      ? currentPhase
      : standbyPhase?.is("CommandPhase")
        ? standbyPhase
        : undefined;
    if (!commandPhase) {
      // 이미 다른 Phase가 진행 중이면 command UI를 재생성하지 않는다.
      this.commandsContainer.setVisible(false);
      return false;
    }

    if (this.canTera()) {
      this.teraButton.setVisible(true);
      this.teraButton.setFrame(PokemonType[globalScene.getField()[this.fieldIndex].getTeraType()].toLowerCase());
    } else {
      this.teraButton.setVisible(false);
      if (this.getCursor() === Command.TERA) {
        this.setCursor(Command.FIGHT);
      }
    }
    this.toggleTeraButton();

    const messageHandler = this.getUi().getMessageHandler();
    messageHandler.bg.setVisible(true);
    messageHandler.commandWindow.setVisible(true);
    messageHandler.movesWindowContainer.setVisible(false);
    messageHandler.message.setWordWrapWidth(this.canTera() ? 910 : 1110);
    messageHandler.showText(
      i18next.t("commandUiHandler:actionMessage", {
        pokemonName: getPokemonNameWithAffix(commandPhase.getPokemon()),
      }),
      0,
    );
    if (this.getCursor() === Command.POKEMON) {
      this.setCursor(Command.FIGHT);
    } else {
      this.setCursor(this.getCursor());
    }

    return true;
  }

  processInput(button: Button): boolean {
    const ui = this.getUi();
    const commandPhase = globalScene.phaseManager.getCurrentPhase();
    if (!commandPhase?.is("CommandPhase") || !commandPhase.isWaitingForCommand()) {
      return false;
    }

    let success = false;

    const cursor = this.getCursor();

    if (button === Button.CANCEL || button === Button.ACTION) {
      if (button === Button.ACTION) {
        switch (cursor) {
          case ROGUE_SCANNER_CURSOR:
            success = commandPhase.showRogueScanner();
            break;
          // Fight
          case Command.FIGHT:
            ui.setMode(UiMode.FIGHT, commandPhase.getFieldIndex());
            success = true;
            break;
          // Ball
          case Command.BALL:
            ui.setModeWithoutClear(UiMode.BALL);
            success = true;
            break;
          // Pokemon
          case Command.POKEMON:
            ui.setMode(
              UiMode.PARTY,
              PartyUiMode.SWITCH,
              commandPhase.getPokemon().getFieldIndex(),
              null,
              PartyUiHandler.FilterNonFainted,
            );
            success = true;
            break;
          // Run
          case Command.RUN:
            commandPhase.handleCommand(Command.RUN, 0);
            success = true;
            break;
          case Command.TERA:
            ui.setMode(UiMode.FIGHT, commandPhase.getFieldIndex(), Command.TERA);
            success = true;
            break;
          case Command.ROTOM_DEX:
            ui.setMode(UiMode.ROTOM_DEX, this.fieldIndex);
            success = true;
            break;
          case Command.TRAINER_CARD:
            ui.setMode(UiMode.TRAINER_CARD, this.fieldIndex);
            success = true;
            break;
        }
      } else {
        commandPhase.cancel();
      }
    } else {
      switch (button) {
        case Button.UP:
          if (cursor === ROGUE_SCANNER_CURSOR) {
            success = this.setCursor(Command.TRAINER_CARD);
          } else if (cursor === Command.POKEMON || cursor === Command.RUN) {
            success = this.setCursor(cursor - 2);
          }
          break;
        case Button.DOWN:
          if (cursor === Command.TRAINER_CARD && canUseRogueScanner()) {
            success = this.setCursor(ROGUE_SCANNER_CURSOR);
          } else if (cursor === Command.FIGHT || cursor === Command.BALL) {
            success = this.setCursor(cursor + 2);
          }
          break;
        case Button.LEFT:
          if (cursor === Command.BALL || cursor === Command.RUN) {
            success = this.setCursor(cursor - 1);
          } else if (cursor === Command.TERA) {
            success = this.setCursor(Command.ROTOM_DEX);
            this.toggleTeraButton();
          } else if (cursor === Command.ROTOM_DEX) {
            success = this.setCursor(Command.TRAINER_CARD);
          } else if (cursor === Command.TRAINER_CARD) {
            success = canUseRogueScanner() && this.setCursor(ROGUE_SCANNER_CURSOR);
          } else if (cursor === Command.FIGHT || cursor === Command.POKEMON) {
            success = this.canTera() ? this.setCursor(Command.TERA) : this.setCursor(Command.ROTOM_DEX);

            this.toggleTeraButton();
          }
          break;
        case Button.RIGHT:
          if (cursor === ROGUE_SCANNER_CURSOR) {
            success = this.setCursor(Command.TRAINER_CARD);
          } else if (cursor === Command.TRAINER_CARD) {
            success = this.setCursor(Command.ROTOM_DEX);
          } else if (cursor === Command.ROTOM_DEX) {
            success = this.canTera() ? this.setCursor(Command.TERA) : this.setCursor(Command.FIGHT);

            this.toggleTeraButton();
          } else if (cursor === Command.TERA) {
            success = this.setCursor(Command.FIGHT);
            this.toggleTeraButton();
          } else if (cursor === Command.FIGHT || cursor === Command.POKEMON) {
            success = this.setCursor(cursor + 1);
          }
          break;
      }
    }

    if (success) {
      ui.playSelect();
    }

    return success;
  }

  canTera(): boolean {
    const activePokemon = globalScene.getField()[this.fieldIndex];
    const currentTeras = globalScene.arena.playerTerasUsed;
    const canTera = activePokemon.isPlayer() && canTerastallize(activePokemon);
    const plannedTera = +(
      globalScene.currentBattle.preTurnCommands[0]?.command === Command.TERA && this.fieldIndex > 0
    );
    return canTera && currentTeras + plannedTera < MAX_TERAS_PER_ARENA;
  }

  toggleTeraButton() {
    this.teraButton.setPipeline(globalScene.spritePipeline, {
      tone: [0.0, 0.0, 0.0, 0.0],
      ignoreTimeTint: true,
      teraColor: getTypeRgb(globalScene.getField()[this.fieldIndex].getTeraType()),
      isTerastallized: this.getCursor() === Command.TERA,
    });
  }

  getCursor(): number {
    return !this.fieldIndex ? this.cursor : this.cursor2;
  }

  setCursor(cursor: number): boolean {
    const changed = this.getCursor() !== cursor;
    if (changed) {
      if (!this.fieldIndex) {
        this.cursor = cursor;
      } else {
        this.cursor2 = cursor;
      }
    }

    if (!this.cursorObj) {
      this.cursorObj = globalScene.add.image(0, 0, "cursor");
      this.commandsContainer.add(this.cursorObj);
    }

    if (cursor === Command.TERA) {
      this.cursorObj.setVisible(false);
    } else if (cursor === ROGUE_SCANNER_CURSOR) {
      this.cursorObj.setPosition(-104, 31);
      this.cursorObj.setVisible(true);
    } else if (cursor === Command.TRAINER_CARD) {
      this.cursorObj.setPosition(-104, 15);
      this.cursorObj.setVisible(true);
    } else if (cursor === Command.ROTOM_DEX) {
      this.cursorObj.setPosition(-65, 15);
      this.cursorObj.setVisible(true);
    } else {
      this.cursorObj.setPosition(-5 + (cursor % 2 === 1 ? 56 : 0), 8 + (cursor >= 2 ? 16 : 0));
      this.cursorObj.setVisible(true);
    }

    return changed;
  }

  clear(): void {
    super.clear();
    this.getUi().getMessageHandler().commandWindow.setVisible(false);
    this.commandsContainer.setVisible(false);
    this.getUi().getMessageHandler().clearText();
    this.eraseCursor();
  }

  eraseCursor(): void {
    if (this.cursorObj) {
      this.cursorObj.destroy();
    }
    this.cursorObj = null;
  }
}
