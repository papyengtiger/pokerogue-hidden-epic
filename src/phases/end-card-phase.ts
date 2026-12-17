import { globalScene } from "#app/global-scene";
import { Phase } from "#app/phase";
import { GameModes } from "#enums/game-modes";
import { PlayerGender } from "#enums/player-gender";
import { TextStyle } from "#enums/text-style";
import { addTextObject } from "#ui/text";
import i18next from "i18next";

export class EndCardPhase extends Phase {
  public readonly phaseName = "EndCardPhase";
  public endCard: Phaser.GameObjects.Image;
  public text: Phaser.GameObjects.Text;
  start(): void {
    super.start();

    globalScene.ui.getMessageHandler().bg.setVisible(false);
    globalScene.ui.getMessageHandler().nameBoxContainer.setVisible(false);

    const isTutorial = globalScene.gameMode.modeId === GameModes.TUTORIAL;
    const isAnother = globalScene.gameMode.modeId === GameModes.ANOTHER;
    const isGenesis = globalScene.gameMode.modeId === GameModes.GENESIS;
    const gender = globalScene.gameData.gender === PlayerGender.FEMALE ? "f" : "m";

    // 어나더 게이트 전용 녹색신사 엔딩 카드.
    // 전용 리소스가 로딩되지 않았다면 기존 엔딩 카드로 안전하게 대체합니다.
    const anotherKey = "another_ending";
    const tutorialKey = `end_tutorial_${gender}`;
    const existingKey = `end_${gender}`;
    const imageKey =
      isGenesis && globalScene.textures.exists("genesis_ending")
        ? "genesis_ending"
        : isAnother && globalScene.textures.exists(anotherKey)
          ? anotherKey
          : isTutorial && globalScene.textures.exists(tutorialKey)
            ? tutorialKey
            : existingKey;

    this.endCard = globalScene.add.image(0, 0, imageKey);
    this.endCard.setOrigin(0);
    this.endCard.setScale(0.5);
    globalScene.field.add(this.endCard);

    this.text = addTextObject(
      globalScene.scaledCanvas.width / 2,
      globalScene.scaledCanvas.height - 16,
      isTutorial ? "TUTORIAL COMPLETE" : i18next.t("battle:congratulations"),
      TextStyle.SUMMARY,
      { fontSize: "128px" },
    );
    this.text.setOrigin(0.5);
    globalScene.field.add(this.text);

    globalScene.ui.clearText();

    globalScene.ui.fadeIn(1000).then(() => {
      globalScene.ui.showText(
        "",
        null,
        () => {
          globalScene.ui.getMessageHandler().bg.setVisible(true);
          this.end();
        },
        null,
        true,
      );
    });
  }
}
