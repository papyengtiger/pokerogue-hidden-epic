import type { Battle } from "#app/battle";
import { globalScene } from "#app/global-scene";
import { modifierTypes } from "#data/data-lists";
import { getGenesisBattlePlan, matchesGenesisSavedParty } from "#data/genesis/genesis-battles";
import { GameModes } from "#enums/game-modes";
import type { MysteryMonster } from "#field/pokemon";
import { LapsingPersistentModifier, PersistentModifier, PokemonHeldItemModifier } from "#modifiers/modifier";
import { getModifierType } from "#utils/modifier-utils";
import i18next from "i18next";

type Reward = readonly [id: keyof typeof modifierTypes, count: number, unique?: boolean];
/** Draft balance values; the standard 10F rewards are not replaced. */
export const GENESIS_CLEAR_RP = 20000;
export const GENESIS_WAVE_REWARDS: Readonly<Partial<Record<number, readonly Reward[]>>> = {
  8: [
    ["MAP", 1, true],
    ["EXP_SHARE", 1],
    ["EXP_CHARM", 2],
  ],
  25: [
    ["TERA_ORB", 1, true],
    ["EXP_SHARE", 1],
    ["SUPER_EXP_CHARM", 2],
  ],
  55: [
    ["EXP_SHARE", 1],
    ["MEGA_BRACELET", 1, true],
    ["DYNAMAX_BAND", 1, true],
    ["SUPER_EXP_CHARM", 3],
    ["ROGUE_RADAR", 1, true],
    ["SYNCHRO_MACHINE", 3],
    ["IV_SCANNER", 1, true],
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
  ],
  95: [
    ["EXP_SHARE", 1],
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["Z_RING", 1, true],
    ["Z_POWER_RING", 1, true],
    ["SILVER_POKEBALL", 1],
  ],
  145: [
    ["EXP_SHARE", 1],
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["LOCK_CAPSULE", 1, true],
    ["SILVER_POKEBALL", 1],
    ["CARD_RECORD", 1, true],
  ],
  185: [
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["HEALING_CHARM", 1],
    ["SILVER_POKEBALL", 1],
    ["OVAL_CHARM", 1],
    ["CATCHING_CHARM", 1],
    ["ABILITY_CHARM", 1],
  ],
  245: [
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["HEALING_CHARM", 1],
    ["SHINY_CHARM", 1],
    ["MARK_CHARM", 1],
    ["ABILITY_CHARM", 1],
    ["OVAL_CHARM", 1],
    ["CATCHING_CHARM", 1],
  ],
  295: [
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["HEALING_CHARM", 1],
    ["SHINY_CHARM", 1],
    ["MARK_CHARM", 1],
    ["OVAL_CHARM", 1],
    ["ABILITY_CHARM", 1],
    ["CATCHING_CHARM", 1],
  ],
  345: [
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["HEALING_CHARM", 1],
    ["SHINY_CHARM", 1],
    ["MARK_CHARM", 1],
    ["CATCHING_CHARM", 1],
    ["ABILITY_CHARM", 1],
  ],
  395: [
    ["EXP_CHARM", 2],
    ["SUPER_EXP_CHARM", 2],
    ["HEALING_CHARM", 1],
    ["SHINY_CHARM", 1],
    ["MARK_CHARM", 1],
  ],
};
const queuedClears = new WeakSet<Battle>();
const rewardedClears = new WeakSet<Battle>();

/** Only a complete, correctly generated scripted enemy party may claim this floor. */
export function hasDefeatedGenesisParty(battle: Battle): boolean {
  const party = battle.enemyParty;
  return (
    getGenesisBattlePlan(battle.waveIndex) !== undefined
    && party.length > 0
    && party.every(p => p && p.isMysteryMonster() && p.isFainted(true))
    && matchesGenesisSavedParty(
      battle.waveIndex,
      party.map(p => (p as MysteryMonster).mysterySpecies.id),
    )
  );
}
/** Guard against multiple VictoryPhase instances resolving the same Battle object. */
export function claimGenesisWaveVictory(battle: Battle): boolean {
  if (
    globalScene.gameMode.modeId !== GameModes.GENESIS
    || queuedClears.has(battle)
    || !hasDefeatedGenesisParty(battle)
  ) {
    return false;
  }
  queuedClears.add(battle);
  return true;
}
/** Grant only after a validated VictoryPhase clear, before BattleEnd destroys the party.
 * 400F account RP is handled separately by GameOverPhase.
 */
export function grantGenesisWaveRewards(): void {
  const scene = globalScene;
  const battle = scene.currentBattle;
  if (
    scene.gameMode.modeId !== GameModes.GENESIS
    || !battle
    || !queuedClears.has(battle)
    || rewardedClears.has(battle)
    || !hasDefeatedGenesisParty(battle)
  ) {
    return;
  }

  const rewards = GENESIS_WAVE_REWARDS[battle.waveIndex];
  if (!rewards?.length) {
    return;
  }
  rewardedClears.add(battle);

  const granted: Record<string, number> = {};
  const skipped: Record<string, number> = {};
  for (const [id, count, unique] of rewards) {
    for (let i = 0; i < count; i++) {
      try {
        const factory = modifierTypes[id];
        if (typeof factory !== "function") {
          throw new Error(`Missing reward factory: ${id}`);
        }
        const type = getModifierType(factory);
        const incoming = type.newModifier();
        if (
          !(incoming instanceof PersistentModifier)
          || incoming instanceof PokemonHeldItemModifier
          || incoming instanceof LapsingPersistentModifier
          || !incoming.type.id
          || incoming.stackCount !== 1
        ) {
          throw new Error(`Unsupported fixed reward: ${id}`);
        }
        const matching = scene.modifiers.filter(m => incoming.match(m) || m.type?.id === incoming.type.id);
        const before = scene.modifiers
          .filter(m => m.type?.id === incoming.type.id)
          .reduce((sum, m) => sum + m.stackCount, 0);
        const occupied = matching.reduce((sum, m) => sum + m.getStackCount(), 0);
        const maximum = Math.min(incoming.getMaxStackCount(), ...matching.map(m => m.getMaxStackCount()));
        // Check both actual match() and the ID: some unique access items do not override match().
        // Prevent the generic addModifier() fallback from replacing capped items.
        if (
          (unique && matching.length > 0)
          || occupied + 1 > maximum
          || matching.some(m => m.type?.id !== incoming.type.id)
        ) {
          skipped[id] = (skipped[id] ?? 0) + 1;
          continue;
        }
        const success = scene.addModifier(incoming, true, false, false, true);
        const after = scene.modifiers
          .filter(m => m.type?.id === incoming.type.id)
          .reduce((sum, m) => sum + m.stackCount, 0);
        const received = Math.max(0, after - before);
        if (success && received > 0) {
          scene.gameData.addRunStorageItem(incoming.type.id, received);
          granted[id] = (granted[id] ?? 0) + received;
        } else {
          skipped[id] = (skipped[id] ?? 0) + 1;
        }
      } catch (error) {
        console.error("[GENESIS_REWARD_FAILED]", { wave: battle.waveIndex, id, error });
        skipped[id] = (skipped[id] ?? 0) + 1;
      }
    }
  }
  for (const [id, count] of Object.entries(granted)) {
    const name = scene.modifiers.find(m => m.type?.id === id)?.type.name ?? id;
    scene.phaseManager.queueMessage(
      i18next.t("battle:rewardGain", {
        modifierName: count > 1 ? `${name} ×${count}` : name,
      }),
    );
  }
  // BattleEndPhase updates the modifier bar once after all cleanup.
  console.info("[GENESIS_WAVE_REWARDS]", { wave: battle.waveIndex, granted, skipped });
}
