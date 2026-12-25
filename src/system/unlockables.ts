import { GameMode } from "#app/game-mode";
import { GameModes } from "#enums/game-modes";
import { Unlockables } from "#enums/unlockables";
import i18next from "i18next";

export function getUnlockableName(unlockable: Unlockables): string {
  switch (unlockable) {
    case Unlockables.ENDLESS_MODE:
      return `${GameMode.getModeName(GameModes.ENDLESS)} Mode`;

    case Unlockables.MINI_BLACK_HOLE:
      return i18next.t("modifierType:ModifierType.MINI_BLACK_HOLE.name");

    case Unlockables.SPLICED_ENDLESS_MODE:
      return `${GameMode.getModeName(GameModes.SPLICED_ENDLESS)} Mode`;

    case Unlockables.EVIOLITE:
      return i18next.t("modifierType:ModifierType.EVIOLITE.name");

    // 튜토리얼 클리어 후 해금
    case Unlockables.CLASSIC_MODE:
      return GameMode.getModeName(GameModes.CLASSIC);

    case Unlockables.DAILY_MODE:
      return GameMode.getModeName(GameModes.DAILY);

    case Unlockables.WEEKLY_MODE:
      return GameMode.getModeName(GameModes.WEEKLY);

    case Unlockables.MONTHLY_MODE:
      return GameMode.getModeName(GameModes.MONTHLY);

    case Unlockables.ANOTHER_MODE:
      return GameMode.getModeName(GameModes.THEOTHER);

    case Unlockables.ANOTHER_GATE_MODE:
      return GameMode.getModeName(GameModes.ANOTHER);

    case Unlockables.GENESIS_MODE:
      return GameMode.getModeName(GameModes.GENESIS);

    // First successful Genesis clear unlocks both facilities.
    case Unlockables.GENESIS_CLEARED:
      return i18next.language?.toLowerCase().startsWith("ko") ? "공방·로그광산" : "Workshop & Rogue Mine";

    default:
      return "";
  }
}
