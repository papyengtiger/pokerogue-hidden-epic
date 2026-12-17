import { globalScene } from "#app/global-scene";
import { mysteryMonsterLevelMoves } from "#data/balance/mystery-monster-level-move";
import { AbilityId } from "#enums/ability-id";
import type { MysteryMonsterId } from "#enums/mystery-monster-id";
import type { PokemonType } from "#enums/pokemon-type";
import Phaser from "phaser";

export class MysteryMonsterSpecies {
  // Share concurrent requests for the same cry within a scene (e.g. a monster army).
  private static readonly pendingCryLoads = new WeakMap<typeof globalScene, Map<string, Promise<boolean>>>();

  public readonly id: MysteryMonsterId;
  public readonly name: string;

  public readonly type1: PokemonType;
  public readonly type2: PokemonType | null;

  public readonly ability1: AbilityId;
  public readonly ability2: AbilityId;
  public readonly abilityHidden: AbilityId;

  public readonly baseStats: number[];

  public readonly spriteKey: string;
  public readonly frameCount: number;

  constructor(
    id: MysteryMonsterId,
    name: string,
    type1: PokemonType,
    type2: PokemonType | null,
    ability1: AbilityId,
    ability2: AbilityId,
    abilityHidden: AbilityId,
    baseHp: number,
    baseAtk: number,
    baseDef: number,
    baseSpatk: number,
    baseSpdef: number,
    baseSpd: number,
    spriteKey: string,
    frameCount: number,
  ) {
    this.id = id;
    this.name = name;

    this.type1 = type1;
    this.type2 = type2;

    this.ability1 = ability1;
    this.ability2 = ability2 === AbilityId.NONE ? ability1 : ability2;

    this.abilityHidden = abilityHidden;

    this.baseStats = [baseHp, baseAtk, baseDef, baseSpatk, baseSpdef, baseSpd];

    this.spriteKey = spriteKey;
    this.frameCount = frameCount;
  }

  getAbility(index: number): AbilityId {
    if (index === 0) {
      return this.ability1;
    }

    if (index === 1) {
      return this.ability2;
    }

    return this.abilityHidden;
  }

  getBaseStat(stat: number): number {
    return this.baseStats[stat];
  }

  getCryKey(): string {
    return `cry/mystery-monster/${this.spriteKey}`;
  }

  /** Load the existing M4A cry, or retry with MP3 if it is unavailable. */
  public loadCry(): Promise<boolean> {
    const scene = globalScene;
    const key = this.getCryKey();
    if (scene.cache.audio.exists(key)) {
      return Promise.resolve(true);
    }

    let pending = MysteryMonsterSpecies.pendingCryLoads.get(scene);
    if (!pending) {
      pending = new Map<string, Promise<boolean>>();
      MysteryMonsterSpecies.pendingCryLoads.set(scene, pending);
    }
    const existing = pending.get(key);
    if (existing) {
      return existing;
    }

    // Defer starting the loader so callers can register their own COMPLETE listener first.
    const request = Promise.resolve()
      .then(async () => {
        for (const format of ["m4a", "mp3"] as const) {
          if (scene.cache.audio.exists(key)) {
            return true;
          }
          if (scene.game.device.audio[format] === false) {
            continue;
          }

          try {
            await new Promise<void>((resolve, reject) => {
              const loader = scene.load;
              const complete = () => resolve();
              loader.once(Phaser.Loader.Events.COMPLETE, complete);
              try {
                loader.audio(key, `audio/${key}.${format}`);
                if (!loader.isLoading()) {
                  loader.start();
                }
              } catch (error) {
                loader.off(Phaser.Loader.Events.COMPLETE, complete);
                reject(error);
              }
            });
          } catch (error) {
            console.warn("[MYSTERY_CRY_LOAD]", key, format, error);
          }
          // A loader COMPLETE event also fires when a file fails to load.
          // Only a successfully cached sound counts as success.
          if (scene.cache.audio.exists(key)) {
            return true;
          }
        }
        console.warn("[MYSTERY_CRY_MISSING]", key);
        return false;
      })
      .finally(() => pending.delete(key));

    pending.set(key, request);
    return request;
  }

  getBaseStatTotal(): number {
    return this.baseStats.reduce((total, stat) => total + stat, 0);
  }

  getLevelMoves(): MysteryMonsterLevelMove[] {
    return mysteryMonsterLevelMoves[this.id]?.slice() ?? [];
  }
}
