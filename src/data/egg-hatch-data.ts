import { globalScene } from "#app/global-scene";
import {
  getEggMoveOwner,
  getHatchableEggMoveIndices,
  getSpeciesEggMoveSlots,
  isEggMoveUnlocked,
} from "#balance/egg-moves";
import { allMoves } from "#data/data-lists";
import type { Egg } from "#data/egg";
import { EggSourceType } from "#enums/egg-source-types";
import type { MoveId } from "#enums/move-id";
import type { PlayerPokemon } from "#field/pokemon";
import type { DexEntry } from "#types/dex-data";
import type { StarterDataEntry } from "#types/save-data";
import { randSeedInt } from "#utils/common";

/**
 * Stores data associated with a specific egg and the hatched pokemon
 * Allows hatch info to be stored at hatch then retrieved for display during egg summary
 */
export class EggHatchData {
  /** the pokemon that hatched from the file (including shiny, IVs, ability) */
  public pokemon: PlayerPokemon;
  /** index of the egg move from the hatched pokemon (not stored in PlayerPokemon) */
  public eggMoveIndex: number;
  /** boolean indicating if the egg move for the hatch is new */
  public eggMoveUnlocked = false;
  /** Actual moves newly unlocked by this hatch, in award order. */
  public readonly unlockedEggMoves: MoveId[] = [];
  private readonly egg?: Egg;
  private eggMoveUnlockPromise?: Promise<void>;
  /** stored copy of the hatched pokemon's dex entry before it was updated due to hatch */
  public dexEntryBeforeUpdate: DexEntry;
  /** stored copy of the hatched pokemon's starter entry before it was updated due to hatch */
  public starterDataEntryBeforeUpdate: StarterDataEntry;

  constructor(pokemon: PlayerPokemon, eggMoveIndex: number, egg?: Egg) {
    this.pokemon = pokemon;
    this.eggMoveIndex = eggMoveIndex;
    this.egg = egg;
  }

  /**
   * Sets the boolean for if the egg move for the hatch is a new unlock
   * @param unlocked True if the EM is new
   */
  setEggMoveUnlocked(unlocked: boolean) {
    this.eggMoveUnlocked = unlocked;
  }

  /**
   * Apply the normal egg move roll (plus one distinct, still-locked move
   * for Move Up gacha eggs), or unlock up to three distinct, still-locked
   * normal moves for candy-purchased same-species eggs. Both regular and
   * skipped hatches use this method; repeated calls cannot award more moves.
   */
  unlockEggMoves(showMessage = true): Promise<void> {
    return (this.eggMoveUnlockPromise ??= this.applyEggMoveUnlocks(showMessage));
  }

  private async applyEggMoveUnlocks(showMessage: boolean): Promise<void> {
    const gameData = globalScene.gameData;
    const species = this.pokemon.species;
    const speciesId = species.speciesId;
    const entry = gameData.starterData[getEggMoveOwner(speciesId)];

    // GameData.setEggMoveUnlocked expects an index into the default-form list,
    // while the actual save uses stable slots (including pages above slot 31).
    const slots = getSpeciesEggMoveSlots(speciesId, 0, entry);
    const normalIndices = getHatchableEggMoveIndices(slots).filter(index => !!allMoves[slots[index].move]);

    // Old eggs may have pre-rolled one of the four now candy-only slots.
    // Reroll such eggs deterministically at hatch; never unlock a secret slot here.
    if (!entry || normalIndices.length === 0) {
      this.eggMoveIndex = -1;
      return;
    }
    if (!normalIndices.includes(this.eggMoveIndex)) {
      globalScene.executeWithSeedOffset(
        () => {
          this.eggMoveIndex = normalIndices[randSeedInt(normalIndices.length)];
        },
        this.egg?.id ?? 0,
        "normal-egg-move-reroll",
      );
    }
    if (this.egg?.sourceType === EggSourceType.SAME_SPECIES_EGG) {
      // A candy-purchased egg guarantees three NEW normal egg moves, if
      // the species has that many remaining. A previously unlocked primary
      // roll must not consume one of the three unlocks.
      const eggId = this.egg.id;
      const unlockedMoves = new Set<MoveId>(
        normalIndices.filter(index => isEggMoveUnlocked(entry, slots[index].slot)).map(index => slots[index].move),
      );
      const attemptedIndices = new Set<number>();

      for (let attempt = 0; this.unlockedEggMoves.length < 3; attempt++) {
        const candidates = normalIndices.filter(
          index =>
            !attemptedIndices.has(index)
            && !unlockedMoves.has(slots[index].move)
            && !isEggMoveUnlocked(entry, slots[index].slot),
        );
        if (candidates.length === 0) {
          break;
        }

        // Prefer the original primary roll when it is still locked. Otherwise
        // choose a missing move deterministically in a separate RNG stream.
        let index = this.eggMoveIndex;
        if (attempt !== 0 || !candidates.includes(index)) {
          globalScene.executeWithSeedOffset(
            () => {
              index = candidates[randSeedInt(candidates.length)];
            },
            eggId,
            `same-species-egg-move-${attempt}`,
          );
        }

        // The candidate may fail to unlock (e.g. an invalid save entry);
        // never retry the same slot forever or count a failed award.
        attemptedIndices.add(index);
        if (await gameData.setEggMoveUnlocked(species, index, showMessage)) {
          if (this.unlockedEggMoves.length === 0) {
            this.eggMoveIndex = index;
            this.setEggMoveUnlocked(true);
          }
          const move = slots[index].move;
          unlockedMoves.add(move);
          this.unlockedEggMoves.push(move);
        }
      }
      return;
    }

    const primary = slots[this.eggMoveIndex];
    this.setEggMoveUnlocked(await gameData.setEggMoveUnlocked(species, this.eggMoveIndex, showMessage));
    if (this.eggMoveUnlocked && primary) {
      this.unlockedEggMoves.push(primary.move);
    }

    if (this.egg?.sourceType !== EggSourceType.GACHA_MOVE) {
      return;
    }

    // Move Up gacha adds one distinct, still-locked NORMAL move.
    const candidates = normalIndices.filter(
      index =>
        index !== this.eggMoveIndex
        && slots[index].move !== primary?.move
        && !isEggMoveUnlocked(entry, slots[index].slot),
    );
    if (candidates.length === 0) {
      return;
    }

    let bonusIndex = candidates[0];
    globalScene.executeWithSeedOffset(
      () => {
        bonusIndex = candidates[randSeedInt(candidates.length)];
      },
      this.egg.id,
      "move-up-egg-bonus",
    );
    if (await gameData.setEggMoveUnlocked(species, bonusIndex, showMessage)) {
      this.unlockedEggMoves.push(slots[bonusIndex].move);
    }
  }

  /**
   * Stores a copy of the current DexEntry of the pokemon and StarterDataEntry of its starter
   * Used before updating the dex, so comparing the pokemon to these entries will show the new attributes
   */
  setDex() {
    const currDexEntry = globalScene.gameData.dexData[this.pokemon.species.speciesId];
    const currStarterDataEntry = globalScene.gameData.starterData[this.pokemon.species.getRootSpeciesId()];
    this.dexEntryBeforeUpdate = {
      seenAttr: currDexEntry.seenAttr,
      caughtAttr: currDexEntry.caughtAttr,
      natureAttr: currDexEntry.natureAttr,
      seenCount: currDexEntry.seenCount,
      caughtCount: currDexEntry.caughtCount,
      hatchedCount: currDexEntry.hatchedCount,
      ivs: [...currDexEntry.ivs],
      ribbons: currDexEntry.ribbons,
    };
    this.starterDataEntryBeforeUpdate = {
      moveset: currStarterDataEntry.moveset,
      eggMoves: currStarterDataEntry.eggMoves,
      candyCount: currStarterDataEntry.candyCount,
      friendship: currStarterDataEntry.friendship,
      abilityAttr: currStarterDataEntry.abilityAttr,
      passiveAttr: currStarterDataEntry.passiveAttr,
      valueReduction: currStarterDataEntry.valueReduction,
      classicWinCount: currStarterDataEntry.classicWinCount,
    };
  }

  /**
   * Gets the dex entry before update
   * @returns Dex Entry corresponding to this pokemon before the pokemon was added / updated to dex
   */
  getDex(): DexEntry {
    return this.dexEntryBeforeUpdate;
  }

  /**
   * Gets the starter dex entry before update
   * @returns Starter Dex Entry corresponding to this pokemon before the pokemon was added / updated to dex
   */
  getStarterEntry(): StarterDataEntry {
    return this.starterDataEntryBeforeUpdate;
  }

  /**
   * Update the pokedex data corresponding with the new hatch's pokemon data
   * Also sets whether the egg move is a new unlock or not
   * @param showMessage boolean to show messages for the new catches and egg moves (false by default)
   * @returns
   */
  updatePokemon(showMessage = false) {
    return new Promise<void>(resolve => {
      console.log("[EGG_HATCH_UPDATE_VARIANT]", {
        speciesId: this.pokemon.species.speciesId,
        name: this.pokemon.name,
        shiny: this.pokemon.shiny,
        variant: this.pokemon.variant,
        dexAttr: this.pokemon.getDexAttr().toString(),
      });
      globalScene.gameData.setPokemonCaught(this.pokemon, true, true, showMessage).then(() => {
        globalScene.gameData.updateSpeciesDexIvs(this.pokemon.species.speciesId, this.pokemon.ivs);
        this.unlockEggMoves(showMessage).then(() => resolve());
      });
    });
  }
}
