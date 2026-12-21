import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { BattleStyle } from "#enums/battle-style";
import { BattlerTagType } from "#enums/battler-tag-type";
import { SwitchType } from "#enums/switch-type";
import { UiMode } from "#enums/ui-mode";
import { BattlePhase } from "#phases/battle-phase";
import i18next from "i18next";

export class CheckSwitchPhase extends BattlePhase {
  public readonly phaseName = "CheckSwitchPhase";
  protected fieldIndex: number;
  protected useName: boolean;

  constructor(fieldIndex: number, useName: boolean) {
    super();

    this.fieldIndex = fieldIndex;
    this.useName = useName;
  }

  start() {
    super.start();

    const pokemon = globalScene.getPlayerField()[this.fieldIndex];

    // End this phase early...

    // ...if the user is playing in Set Mode
    if (globalScene.battleStyle === BattleStyle.SET) {
      this.end();
      return;
    }

    // ...if the checked Pokemon is somehow not on the field
    if (globalScene.field.getAll().indexOf(pokemon) === -1) {
      globalScene.phaseManager.unshiftNew("SummonMissingPhase", this.fieldIndex);
      return super.end();
    }

    // ...if there are no other allowed Pokemon in the player's party to switch with
    if (
      globalScene
        .getPlayerParty()
        .slice(1)
        .filter(p => p.isActive()).length === 0
    ) {
      this.end();
      return;
    }

    // ...or if any player Pokemon has an effect that prevents the checked Pokemon from switching
    if (
      pokemon.getTag(BattlerTagType.FRENZY)
      || pokemon.isTrapped()
      || globalScene.getPlayerField().some(p => p.getTag(BattlerTagType.COMMANDED))
    ) {
      this.end();
      return;
    }

    const battle = globalScene.currentBattle;
    const ui = globalScene.ui;
    const phaseManager = globalScene.phaseManager;
    let choiceShown = false;
    let choiceHandled = false;
    const isCurrentSwitch = (): boolean =>
      globalScene.currentBattle === battle && phaseManager.getCurrentPhase() === this;

    const finishChoice = (switchPokemon: boolean): void => {
      if (choiceHandled || !isCurrentSwitch()) {
        return;
      }
      choiceHandled = true;

      // Do not advance the phase while the previous confirm input is still
      // being processed. Phase.end() starts the next phase synchronously.
      void Promise.resolve().then(async () => {
        if (!isCurrentSwitch()) {
          return;
        }

        await ui.setMode(UiMode.MESSAGE);
        if (!isCurrentSwitch()) {
          return;
        }

        ui.clearText();
        if (switchPokemon) {
          phaseManager.unshiftNew("SwitchPhase", SwitchType.INITIAL_SWITCH, this.fieldIndex, false, true);
        }
        this.end();
      });
    };

    // A completed encounter may have left another UI mode active. Wait for
    // MESSAGE before opening the next confirmation, including slot 1 doubles.
    void ui.setMode(UiMode.MESSAGE).then(() => {
      if (!isCurrentSwitch() || choiceShown || choiceHandled) {
        return;
      }
      choiceShown = true;

      // The short question is displayed immediately so a stale typing timer
      // cannot prevent the callback that opens its confirmation.
      ui.showText(
        i18next.t("battle:switchQuestion", {
          pokemonName: this.useName ? getPokemonNameWithAffix(pokemon) : i18next.t("battle:pokemon"),
        }),
        0,
        () => {
          if (!isCurrentSwitch() || choiceHandled) {
            return;
          }
          // Preserve the question behind the options. The phase itself closes
          // this confirm; the generic option handler must not also revert it.
          void ui.setModeWithoutClear(
            UiMode.CONFIRM,
            () => finishChoice(true),
            () => finishChoice(false),
            null,
            null,
            null,
            null,
            false,
            "phaseManaged",
          );
        },
      );
    });
  }
}
