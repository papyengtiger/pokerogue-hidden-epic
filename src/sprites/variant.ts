import type { BattleScene } from "#app/battle-scene";
import { globalScene } from "#app/global-scene";
import { VariantTier } from "#enums/variant-tier";
import type { Pokemon } from "#field/pokemon";
import { hasExpSprite } from "#sprites/sprite-utils";

export type Variant = 0 | 1 | 2;

export type VariantSet = [Variant, Variant, Variant];

export const variantData: any = {};

/** Caches variant colors that have been generated */
export const variantColorCache = {};

/** Metadata is about appearance only: 0/missing = no skin, 1 = palette, 2 = custom atlas. */
export function getVariantSetForPath(path: string): VariantSet | undefined {
  let config = variantData;
  for (const part of path.replace(/__/g, "/").split("/")) {
    config = config?.[part];
  }
  return Array.isArray(config) ? (config as VariantSet) : undefined;
}

/** Fall back to the standard shiny appearance, never change the Pokemon's actual rarity. */
export function getVisualVariant(set: VariantSet | undefined, variant = 0): Variant {
  return (variant === 1 || variant === 2) && (set?.[variant] === 1 || set?.[variant] === 2) ? variant : 0;
}

/** Only palette-backed base atlases need a palette JSON (not shiny/ or custom variant atlases). */
export function needsVariantPalette(path: string, variant: number): boolean {
  if (path.startsWith("variant/") || /(?:^|\/)shiny\//.test(path) || /_[1-3]$/.test(path)) {
    return false;
  }
  const set = getVariantSetForPath(path);
  return set?.[getVisualVariant(set, variant)] === 1;
}

/** A missing rare/epic skin uses the standard palette on the shared base texture.
 * Cache aliases let existing shaders continue to use the real (gameplay) variant index.
 * Never overwrite an installed rare/epic skin or mutate the masterlist.
 */
export function withStandardPaletteFallback(colors: any, set: VariantSet | undefined): any {
  if (!colors || typeof colors !== "object" || set?.[0] !== 1 || !colors[0]) {
    return colors;
  }
  const result = Array.isArray(colors) ? colors.slice() : { ...colors };
  for (const index of [1, 2]) {
    if (set[index] !== 1 && set[index] !== 2) {
      result[index] = colors[0];
    }
  }
  return result;
}

export function getVariantTint(variant: Variant): number {
  switch (variant) {
    case 0:
      return 0xf8c020;
    case 1:
      return 0x20f8f0;
    case 2:
      return 0xe81048;
  }
}

export function getVariantIcon(variant: Variant): number {
  switch (variant) {
    case 0:
      return VariantTier.STANDARD;
    case 1:
      return VariantTier.RARE;
    case 2:
      return VariantTier.EPIC;
  }
}

/** Delete all of the keys in variantData */
export function clearVariantData(): void {
  for (const key in variantData) {
    delete variantData[key];
  }
}

/** Update the variant data to use experiment sprite files for variants that have experimental sprites. */
export async function mergeExperimentalData(mainData: any, expData: any): Promise<void> {
  if (!expData) {
    return;
  }

  for (const key of Object.keys(expData)) {
    if (typeof expData[key] === "object" && !Array.isArray(expData[key])) {
      // If the value is an object, recursively merge.
      if (!mainData[key]) {
        mainData[key] = {};
      }
      mergeExperimentalData(mainData[key], expData[key]);
    } else {
      // Otherwise, replace the value
      mainData[key] = expData[key];
    }
  }
}

/**
 * Populate the variant color cache with the variant colors for this pokemon.
 * The global scene must be initialized before this function is called.
 */
export async function populateVariantColors(
  pokemon: Pokemon,
  isBackSprite = false,
  ignoreOverride = true,
): Promise<void> {
  const battleSpritePath = pokemon.getBattleSpriteAtlasPath(isBackSprite, ignoreOverride);
  if (!needsVariantPalette(battleSpritePath, pokemon.variant)) {
    return;
  }

  const cacheKey = pokemon.getBattleSpriteKey(isBackSprite, ignoreOverride);
  if (!variantColorCache.hasOwnProperty(cacheKey)) {
    await populateVariantColorCache(
      cacheKey,
      globalScene.experimentalSprites && hasExpSprite(cacheKey),
      battleSpritePath,
    );
  }
}

/** Load a palette without treating a missing experimental file as a fatal asset error. */
export async function populateVariantColorCache(
  cacheKey: string,
  useExpSprite: boolean,
  battleSpritePath: string,
  scene: BattleScene = globalScene,
): Promise<void> {
  const spritePath = `./images/pokemon/variant/${useExpSprite ? "exp/" : ""}${battleSpritePath}.json`;
  try {
    const response = await scene.cachedFetch(spritePath);
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }
    const colors = await response.json();
    if (colors != null) {
      variantColorCache[cacheKey] = withStandardPaletteFallback(colors, getVariantSetForPath(battleSpritePath));
    }
  } catch (error) {
    console.warn(`Could not load ${spritePath}!`, error);
    if (useExpSprite) {
      await populateVariantColorCache(cacheKey, false, battleSpritePath, scene);
    }
  }
}
