import { globalScene } from "#app/global-scene";
import { getEggTierForSpecies } from "#data/egg";
import { getMarkTier } from "#data/mark";
import { AbilityId } from "#enums/ability-id";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BiomeId } from "#enums/biome-id";
import { EggTier } from "#enums/egg-type";
import { MarkId } from "#enums/mark-id";
import { MarkTier } from "#enums/mark-tier";
import { PokeballType } from "#enums/pokeball";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { TimeOfDay } from "#enums/time-of-day";
import type { Pokemon } from "#field/pokemon";
import { NumberHolder } from "#utils/common";
import i18next from "i18next";

export const MAX_PER_TYPE_POKEBALLS: number = 99;

const BALL_INFO: Record<PokeballType, [string, string, number]> = {
  [PokeballType.POKEBALL]: ["pb", "pokeBall", 0x9c2525],
  [PokeballType.GREAT_BALL]: ["gb", "greatBall", 0x6d68ae],
  [PokeballType.ULTRA_BALL]: ["ub", "ultraBall", 0xb2a057],
  [PokeballType.ROGUE_BALL]: ["rb", "rogueBall", 0x56317d],
  [PokeballType.MASTER_BALL]: ["mb", "masterBall", 0x9c4994],
  [PokeballType.LUXURY_BALL]: ["lb", "luxuryBall", 0xb8936e],
  [PokeballType.QUICK_BALL]: ["qb", "quickBall", 0xafb37b],
  [PokeballType.DUSK_BALL]: ["dsb", "duskBall", 0x8a8d54],
  [PokeballType.SAFARI_BALL]: ["sfb", "safariBall", 0xbbb85a],
  [PokeballType.SPORT_BALL]: ["spb", "sportBall", 0xb88b66],
  [PokeballType.LEVEL_BALL]: ["lvb", "levelBall", 0xa2786e],
  [PokeballType.FRIEND_BALL]: ["frb", "friendBall", 0xa5b363],
  [PokeballType.LURE_BALL]: ["lrb", "lureBall", 0x87949e],
  [PokeballType.MOON_BALL]: ["mnb", "moonBall", 0x7ea6aa],
  [PokeballType.LOVE_BALL]: ["lovb", "loveBall", 0xc289a1],
  [PokeballType.FAST_BALL]: ["fb", "fastBall", 0xbb9559],
  [PokeballType.HEAVY_BALL]: ["hvb", "heavyBall", 0x6c759a],
  [PokeballType.PREMIER_BALL]: ["prmb", "premierBall", 0x964b52],
  [PokeballType.NET_BALL]: ["nb", "netBall", 0x67a890],
  [PokeballType.DIVE_BALL]: ["db", "diveBall", 0x5e799c],
  [PokeballType.NEST_BALL]: ["nsb", "nestBall", 0xa7ad68],
  [PokeballType.TIMER_BALL]: ["tb", "timerBall", 0x8e4745],
  [PokeballType.REPEAT_BALL]: ["rpb", "repeatBall", 0xc2b441],
  [PokeballType.CHERISH_BALL]: ["cb", "preciousBall", 0x8b393a],
  [PokeballType.HEAL_BALL]: ["hb", "healBall", 0xc899bf],
  [PokeballType.PARK_BALL]: ["prb", "parkBall", 0x677369],
  [PokeballType.DREAM_BALL]: ["drb", "dreamBall", 0xbb8ca8],
  [PokeballType.BEAST_BALL]: ["bb", "beastBall", 0x766e83],
  [PokeballType.STRANGE_BALL]: ["stb", "strangeBall", 0x86c9b5],
  [PokeballType.ANTIQUE_BALL]: ["hsb", "antiqueBall", 0xbe6e4e],
  [PokeballType.BLIZZARD_BALL]: ["jb", "blizzardBall", 0x8d9fac],
  [PokeballType.ULTRA_ANTIQUE_BALL]: ["hsub", "relicBall", 0xb5aa81],
  [PokeballType.STONE_BALL]: ["ldb", "geoBall", 0xb4b4b4],
  [PokeballType.SKY_BALL]: ["wb", "skyBall", 0x87a5b9],
  [PokeballType.POWER_BALL]: ["ggb", "mechanicBall", 0xb4b4b4],
  [PokeballType.ORIGIN_BALL]: ["ob", "lavaBall", 0xb34f50],
  [PokeballType.MEGA_BALL]: ["hsgb", "heritageBall", 0x726f96],
  [PokeballType.FEATHER_BALL]: ["ftb", "featherBall", 0x81a2be],
  [PokeballType.HARD_BALL]: ["hshvb", "stoneBall", 0xb4b4b4],
  [PokeballType.GS_BALL]: ["pb", "gsBall", 0x9c2525],
};
export function getPokeballAtlasKey(type: PokeballType): string {
  return BALL_INFO[type]?.[0] ?? "pb";
}
export function getPokeballName(type: PokeballType): string {
  return i18next.t(`pokeball:${BALL_INFO[type]?.[1] ?? "pokeBall"}`, {
    defaultValue: BALL_INFO[type]?.[1] ?? "pokeBall",
  });
}

export function getPokeballEffectDescription(type: PokeballType): string {
  const key = BALL_INFO[type]?.[1] ?? "pokeBall";
  return i18next.t(`pokeball:effects.${key}` as any, {
    defaultValue: i18next.t("pokeball:effects.pokeBall" as any, { defaultValue: "" }),
  });
}
export function getPokeballTintColor(type: PokeballType): number {
  return BALL_INFO[type]?.[2] ?? 0xd52929;
}
const waterBiomes = new Set<BiomeId>([
  BiomeId.SEA,
  BiomeId.SEABED,
  BiomeId.BEACH,
  BiomeId.LAKE,
  BiomeId.SWAMP,
  BiomeId.RIVER,
  BiomeId.POLLUTED_RIVER,
  BiomeId.GLACIER,
  BiomeId.GLACIER_LAKE,
  BiomeId.DRAKE_LAKE,
  BiomeId.ISLAND,
  BiomeId.GHOST_SHIP,
  BiomeId.SPA,
]);
const fireBiomes = new Set<BiomeId>([
  BiomeId.VOLCANO,
  BiomeId.MAGMA_CAVERN,
  BiomeId.LAVA_LAKE,
  BiomeId.BLAZE_FIELD,
  BiomeId.INFERNO_FOREST,
  BiomeId.SPA,
]);
const coldBiomes = new Set<BiomeId>([
  BiomeId.ICE_CAVE,
  BiomeId.SNOWY_FOREST,
  BiomeId.SNOW_MOUNTAIN,
  BiomeId.SNOWY_FIELD,
  BiomeId.GLACIER_LAKE,
  BiomeId.GLACIER,
]);
const skyBiomes = new Set<BiomeId>([
  BiomeId.SKY,
  BiomeId.MOUNTAIN,
  BiomeId.THUNDER_MOUNTAIN,
  BiomeId.SNOW_MOUNTAIN,
  BiomeId.BLACK_MOUNTAIN,
  BiomeId.STAR_MOUNTAIN,
  BiomeId.GREEN_MOUNTAIN,
  BiomeId.WYVERN_MOUNTAIN,
]);
const geoBiomes = new Set<BiomeId>([
  BiomeId.MOUNTAIN,
  BiomeId.BADLANDS,
  BiomeId.DESERT,
  BiomeId.CAVE,
  BiomeId.SAND_CAVE,
  BiomeId.CANYON,
  BiomeId.WASTELAND,
  BiomeId.LOG_CAVE,
]);
const artificialBiomes = new Set<BiomeId>([
  BiomeId.TOWN,
  BiomeId.METROPOLIS,
  BiomeId.POWER_PLANT,
  BiomeId.DOJO,
  BiomeId.FACTORY,
  BiomeId.CONSTRUCTION_SITE,
  BiomeId.SLUM,
  BiomeId.AMUSEMENT_PARK,
  BiomeId.CASTLE,
  BiomeId.ABANDONED_CASTLE,
  BiomeId.DESERTED_HOUSE,
  BiomeId.POLLUTED_RIVER,
  BiomeId.GHOST_SHIP,
  BiomeId.SEWER,
  BiomeId.LABORATORY,
  BiomeId.TEMPLE,
  BiomeId.DRAGON_TEMPLE,
  BiomeId.RUINS,
  BiomeId.GRAVEYARD,
]);
const darkBiomes = new Set<BiomeId>([
  BiomeId.CAVE,
  BiomeId.ICE_CAVE,
  BiomeId.GRAVEYARD,
  BiomeId.ABYSS,
  BiomeId.FAIRY_CAVE,
  BiomeId.SPARK_CAVE,
  BiomeId.VORTEX_CAVE,
  BiomeId.STAR_MOUNTAIN,
  BiomeId.POLLUTED_CAVE,
  BiomeId.SAND_CAVE,
  BiomeId.DARK_FOREST,
  BiomeId.BLACK_FIELD,
  BiomeId.BLACK_MOUNTAIN,
  BiomeId.ABANDONED_CASTLE,
  BiomeId.GHOST_SHIP,
  BiomeId.DESERTED_HOUSE,
  BiomeId.SEWER,
]);
const relicBiomes = new Set<BiomeId>([BiomeId.RUINS, BiomeId.TEMPLE, BiomeId.DRAGON_TEMPLE]);
const rareBiomes = new Set<BiomeId>([
  BiomeId.SPACE,
  BiomeId.ABYSS,
  BiomeId.ISLAND,
  BiomeId.LABORATORY,
  BiomeId.WASTELAND,
  BiomeId.SPACE,
  BiomeId.STAR_MOUNTAIN,
  BiomeId.GHOST_SHIP,
  BiomeId.MUSHROOM_FOREST,
  BiomeId.AMUSEMENT_PARK,
  BiomeId.SKY,
  BiomeId.DRAGON_TEMPLE,
  BiomeId.CASTLE,
]);
const naturalBiomes = new Set<BiomeId>([
  BiomeId.PLAINS,
  BiomeId.GRASS,
  BiomeId.TALL_GRASS,
  BiomeId.FOREST,
  BiomeId.SEA,
  BiomeId.SWAMP,
  BiomeId.BEACH,
  BiomeId.LAKE,
  BiomeId.SEABED,
  BiomeId.MOUNTAIN,
  BiomeId.BADLANDS,
  BiomeId.CAVE,
  BiomeId.DESERT,
  BiomeId.ICE_CAVE,
  BiomeId.MEADOW,
  BiomeId.VOLCANO,
  BiomeId.WASTELAND,
  BiomeId.ABYSS,
  BiomeId.JUNGLE,
  BiomeId.FAIRY_CAVE,
  BiomeId.SNOWY_FOREST,
  BiomeId.MAGMA_CAVERN,
  BiomeId.LAVA_LAKE,
  BiomeId.BLAZE_FIELD,
  BiomeId.INFERNO_FOREST,
  BiomeId.RIVER,
  BiomeId.LOG_CAVE,
  BiomeId.SPARK_CAVE,
  BiomeId.LIGHTNING_FIELD,
  BiomeId.THUNDER_MOUNTAIN,
  BiomeId.SNOW_MOUNTAIN,
  BiomeId.SNOWY_FIELD,
  BiomeId.GLACIER_LAKE,
  BiomeId.POLLUTED_CAVE,
  BiomeId.BLACK_MOUNTAIN,
  BiomeId.POLLUTED_RIVER,
  BiomeId.MUSHROOM_FOREST,
  BiomeId.STAR_MOUNTAIN,
  BiomeId.DARK_FOREST,
  BiomeId.BLACK_FIELD,
  BiomeId.SKY,
  BiomeId.VORTEX_CAVE,
  BiomeId.GREEN_MOUNTAIN,
  BiomeId.FAIRY_FOREST,
  BiomeId.SAND_CAVE,
  BiomeId.CANYON,
  BiomeId.BAMBOO_FOREST,
  BiomeId.WYVERN_MOUNTAIN,
  BiomeId.DRAGON_FOREST,
  BiomeId.DRAKE_LAKE,
  BiomeId.SHARP_FIELD,
  BiomeId.GLACIER,
  BiomeId.ISLAND,
]);
// Explicit species groups; extend these lists for custom species and forms.
const fossil = new Set(
  "OMANYTE OMASTAR KABUTO KABUTOPS AERODACTYL LILEEP CRADILY ANORITH ARMALDO CRANIDOS RAMPARDOS SHIELDON BASTIODON TIRTOUGA CARRACOSTA ARCHEN ARCHEOPS TYRUNT TYRANTRUM AMAURA AURORUS DRACOZOLT ARCTOZOLT DRACOVISH ARCTOVISH".split(
    " ",
  ),
);
const ancient = new Set(
  "GREAT_TUSK SCREAM_TAIL BRUTE_BONNET FLUTTER_MANE SLITHER_WING SANDY_SHOCKS ROARING_MOON WALKING_WAKE GOUGING_FIRE RAGING_BOLT KORAIDON".split(
    " ",
  ),
);
const mechanical = new Set(
  "MAGNEMITE MAGNETON MAGNEZONE BELDUM METANG METAGROSS KLINK KLANG KLINKLANG PORYGON PORYGON2 PORYGON_Z MEWTWO TYPE_NULL SILVALLY MAGEARNA GENESECT GOLETT GOLURK VOLTORB ELECTRODE".split(
    " ",
  ),
);
const winged = new Set(
  "BEEDRILL BUTTERFREE VENOMOTH SCIZOR VOLCARONA FLYGON VIBRAVA LATIAS LATIOS GIRATINA RESHIRAM ZEKROM KYUREM DRAGONITE SALAMENCE".split(
    " ",
  ),
);
export function getPokeballCatchDetails(
  type: PokeballType,
  pokemon?: Pokemon,
): { multiplier: number; reasons: string[] } {
  const result = (multiplier: number, ...reasons: string[]) => ({ multiplier, reasons });
  switch (type) {
    case PokeballType.POKEBALL:
      return result(1);
    case PokeballType.GREAT_BALL:
      return result(1.5);
    case PokeballType.ULTRA_BALL:
      return result(2);
    case PokeballType.ROGUE_BALL:
      return result(3);
    case PokeballType.MASTER_BALL:
      return result(-1);
  }
  if (!pokemon) {
    return result(1);
  }
  const arena = globalScene.arena;
  const biome = arena.biomeType;
  const types = pokemon.getTypes(false, false, true);
  const species = pokemon.species;
  const id = SpeciesId[species.speciesId] ?? "";
  const form = pokemon.getFormKey();
  const match = (...wanted: PokemonType[]) => types.filter(t => wanted.includes(t)).length;
  const typed = (...wanted: PokemonType[]) => [1, 3.5, 6][Math.min(2, match(...wanted))];
  const env = (set: Set<BiomeId>) => (set.has(biome) ? 5 : 1.5);
  const future = id.startsWith("IRON_") || id === "MIRAIDON";
  switch (type) {
    case PokeballType.QUICK_BALL:
      return result(
        pokemon.tempSummonData.waveTurnCount === 1 ? 6 : 3,
        `경과 턴: ${pokemon.tempSummonData.waveTurnCount}`,
      );
    case PokeballType.LUXURY_BALL: {
      const tier =
        pokemon.mark === MarkId.NONE
          ? 0
          : ({
              [MarkTier.COMMON]: 1,
              [MarkTier.RARE]: 2,
              [MarkTier.ROGUE]: 3,
              [MarkTier.EPIC]: 4,
              [MarkTier.LEGENDARY]: 5,
              [MarkTier.SPECIAL]: 5,
              [MarkTier.MYSTERY]: 5,
            }[getMarkTier(pokemon.mark)] ?? 0);
      return result(
        Math.min(9, 1 + (pokemon.isShiny() ? 1 + pokemon.variant : 0) + tier),
        `이로치 +${pokemon.isShiny() ? 1 + pokemon.variant : 0}배`,
        `증표 +${tier}배`,
      );
    }
    case PokeballType.DUSK_BALL:
      return result(
        darkBiomes.has(biome) || arena.getTimeOfDay() === TimeOfDay.NIGHT ? 5 : 1.5,
        darkBiomes.has(biome) ? "어두운 지형" : arena.getTimeOfDay() === TimeOfDay.NIGHT ? "야간" : "조건 미충족",
      );
    case PokeballType.SAFARI_BALL:
      return result(naturalBiomes.has(biome) ? 4 : 1.5, naturalBiomes.has(biome) ? "자연 지형" : "조건 미충족");
    case PokeballType.SPORT_BALL:
      return result(artificialBiomes.has(biome) ? 4 : 1.5, artificialBiomes.has(biome) ? "인공 지형" : "조건 미충족");
    case PokeballType.LEVEL_BALL: {
      const ratio = Math.max(0, ...globalScene.getPlayerField(true).map(p => p.level)) / Math.max(1, pokemon.level);
      return result(ratio >= 4 ? 8 : ratio >= 2 ? 4 : ratio > 1 ? 2 : 1, `아군/상대 레벨 비율: ${ratio.toFixed(2)}`);
    }
    case PokeballType.FRIEND_BALL:
      return result(2);
    case PokeballType.LURE_BALL:
      return result(Math.min(8, 2 + 2 * (pokemon.captureFailures ?? 0)), `포획 실패 ${pokemon.captureFailures ?? 0}회`);
    case PokeballType.MOON_BALL:
      return result(
        typed(PokemonType.PSYCHIC, PokemonType.FAIRY, PokemonType.DARK, PokemonType.GHOST),
        `일치 타입: ${
          types
            .filter(t => [PokemonType.PSYCHIC, PokemonType.FAIRY, PokemonType.DARK, PokemonType.GHOST].includes(t))
            .map(t => i18next.t(`pokemonType:${PokemonType[t].toLowerCase()}` as any, { defaultValue: PokemonType[t] }))
            .join(" / ") || "없음"
        }`,
      );
    case PokeballType.LOVE_BALL:
      return result(match(PokemonType.FAIRY) ? 5 : 1, match(PokemonType.FAIRY) ? "페어리 타입" : "조건 미충족");
    case PokeballType.FAST_BALL:
      return result(
        pokemon.getSpeciesForm(true).baseStats[Stat.SPD] >= 100 ? 5 : 1,
        `스피드 종족값: ${pokemon.getSpeciesForm(true).baseStats[Stat.SPD]}`,
      );
    case PokeballType.HEAVY_BALL:
      return result(
        species.weight >= 300 ? 6 : species.weight >= 200 ? 4 : species.weight >= 100 ? 2 : 1,
        `몸무게: ${species.weight}kg`,
      );
    case PokeballType.PREMIER_BALL:
      return result(
        Math.min(
          8,
          1
            + Math.floor(Math.log10(1 + Math.max(0, globalScene.money) / 1000))
            + Math.floor(Math.log10(1 + Math.max(0, globalScene.gameData.roguePoints) / 100)),
        ),
        `골드 +${Math.floor(Math.log10(1 + Math.max(0, globalScene.money) / 1000))}배`,
        `RP +${Math.floor(Math.log10(1 + Math.max(0, globalScene.gameData.roguePoints) / 100))}배`,
      );
    case PokeballType.NET_BALL:
      return result(
        typed(PokemonType.WATER, PokemonType.BUG),
        `일치 타입: ${
          types
            .filter(t => [PokemonType.WATER, PokemonType.BUG].includes(t))
            .map(t => i18next.t(`pokemonType:${PokemonType[t].toLowerCase()}` as any, { defaultValue: PokemonType[t] }))
            .join(" / ") || "없음"
        }`,
      );
    case PokeballType.DIVE_BALL:
      return result(env(waterBiomes), waterBiomes.has(biome) ? "물 지형" : "조건 미충족");
    case PokeballType.NEST_BALL:
      return result(
        typed(PokemonType.GRASS, PokemonType.BUG),
        `일치 타입: ${
          types
            .filter(t => [PokemonType.GRASS, PokemonType.BUG].includes(t))
            .map(t => i18next.t(`pokemonType:${PokemonType[t].toLowerCase()}` as any, { defaultValue: PokemonType[t] }))
            .join(" / ") || "없음"
        }`,
      );
    case PokeballType.TIMER_BALL:
      return result(
        Math.min(8, 1 + Math.max(0, pokemon.tempSummonData.waveTurnCount - 1) * 0.5),
        `경과 턴: ${pokemon.tempSummonData.waveTurnCount}`,
      );
    case PokeballType.REPEAT_BALL:
      return result(
        globalScene.gameData.dexData[species.speciesId]?.caughtAttr ? 5 : 1,
        globalScene.gameData.dexData[species.speciesId]?.caughtAttr ? "포획 기록 있음" : "포획 기록 없음",
      );
    case PokeballType.CHERISH_BALL:
      return result(arena.getSpeciesBallRarity(species.speciesId), "현재 지형 조우 희귀도");
    case PokeballType.HEAL_BALL:
      return result(1 + 5 * (1 - pokemon.getHpRatio(true)), `남은 HP: ${(pokemon.getHpRatio(true) * 100).toFixed(1)}%`);
    case PokeballType.PARK_BALL:
      return result(env(rareBiomes), rareBiomes.has(biome) ? "희귀 지형" : "조건 미충족");
    case PokeballType.DREAM_BALL:
      return result(
        Math.min(
          10,
          1
            + (pokemon.status?.effect === StatusEffect.SLEEP ? 3 : 0)
            + (arena.terrain ? 2 : 0)
            + [ArenaTagType.TRICK_ROOM, ArenaTagType.WONDER_ROOM, ArenaTagType.MAGIC_ROOM, ArenaTagType.GRAVITY].filter(
              t => arena.hasTag(t),
            ).length,
        ),
        pokemon.status?.effect === StatusEffect.SLEEP ? "수면 +3배" : "수면 보정 없음",
        arena.terrain ? "필드 +2배" : "필드 보정 없음",
        ...[ArenaTagType.TRICK_ROOM, ArenaTagType.WONDER_ROOM, ArenaTagType.MAGIC_ROOM, ArenaTagType.GRAVITY]
          .filter(t => arena.hasTag(t))
          .map(
            t =>
              `${({ [ArenaTagType.TRICK_ROOM]: "트릭룸", [ArenaTagType.WONDER_ROOM]: "원더룸", [ArenaTagType.MAGIC_ROOM]: "매직룸", [ArenaTagType.GRAVITY]: "중력" } as Record<number, string>)[t]} +1배`,
          ),
      );
    case PokeballType.BEAST_BALL:
      return result(
        /^(NIHILEGO|BUZZWOLE|PHEROMOSA|XURKITREE|CELESTEELA|KARTANA|GUZZLORD|POIPOLE|NAGANADEL|STAKATAKA|BLACEPHALON)$/.test(
          id,
        )
          ? 8
          : biome === BiomeId.SPACE || biome === BiomeId.ABYSS
            ? 4
            : 1,
        /^(NIHILEGO|BUZZWOLE|PHEROMOSA|XURKITREE|CELESTEELA|KARTANA|GUZZLORD|POIPOLE|NAGANADEL|STAKATAKA|BLACEPHALON)$/.test(
          id,
        )
          ? "울트라비스트"
          : biome === BiomeId.SPACE || biome === BiomeId.ABYSS
            ? "우주·심연 지형"
            : "조건 미충족",
      );
    case PokeballType.STRANGE_BALL:
      return result(
        form || future || ancient.has(id) ? 4 : 1,
        [form ? "특수 폼" : "", future ? "미래 포켓몬" : "", ancient.has(id) ? "고대 포켓몬" : ""]
          .filter(Boolean)
          .join(" / ") || "조건 미충족",
      );
    case PokeballType.ANTIQUE_BALL:
      return result(
        fossil.has(id) || ancient.has(id) || /HISUI/.test(id) ? 5 : 1,
        fossil.has(id)
          ? "화석 포켓몬"
          : ancient.has(id)
            ? "고대 포켓몬"
            : /HISUI/.test(id)
              ? "히스이 포켓몬"
              : "조건 미충족",
      );
    case PokeballType.BLIZZARD_BALL:
      return result(env(coldBiomes), coldBiomes.has(biome) ? "한랭 지형" : "조건 미충족");
    case PokeballType.ULTRA_ANTIQUE_BALL:
      return result(
        relicBiomes.has(biome) || species.legendary || species.mythical ? 5 : 1.5,
        [relicBiomes.has(biome) ? "유적·신전" : "", species.legendary ? "전설" : "", species.mythical ? "환상" : ""]
          .filter(Boolean)
          .join(" / ") || "조건 미충족",
      );
    case PokeballType.STONE_BALL:
      return result(env(geoBiomes), geoBiomes.has(biome) ? "암석·사막 지형" : "조건 미충족");
    case PokeballType.SKY_BALL:
      return result(env(skyBiomes), skyBiomes.has(biome) ? "하늘·고산 지형" : "조건 미충족");
    case PokeballType.POWER_BALL:
      return result(
        future ? 6 : mechanical.has(id) ? 5 : 1,
        future ? "미래 포켓몬" : mechanical.has(id) ? "인공·기계 포켓몬" : "조건 미충족",
      );
    case PokeballType.ORIGIN_BALL:
      return result(env(fireBiomes), fireBiomes.has(biome) ? "불꽃·고온 지형" : "조건 미충족");
    case PokeballType.MEGA_BALL:
      return result(species.getRegion() !== 0 ? 5 : 1, species.getRegion() !== 0 ? "리전폼 포켓몬" : "리전폼이 아님");
    case PokeballType.FEATHER_BALL:
      return result(
        Math.min(
          9,
          1
            + (match(PokemonType.FLYING) ? 3 : 0)
            + (pokemon.getAbility().id === AbilityId.LEVITATE ? 3 : 0)
            + (winged.has(id) ? 2 : 0),
        ),
        match(PokemonType.FLYING) ? "비행 +3배" : "",
        pokemon.getAbility().id === AbilityId.LEVITATE ? "부유 +3배" : "",
        winged.has(id) ? "날개 +2배" : "",
      );
    case PokeballType.HARD_BALL:
      return result(
        typed(PokemonType.STEEL, PokemonType.ROCK, PokemonType.GROUND, PokemonType.FIGHTING),
        `일치 타입: ${
          types
            .filter(t => [PokemonType.STEEL, PokemonType.ROCK, PokemonType.GROUND, PokemonType.FIGHTING].includes(t))
            .map(t => i18next.t(`pokemonType:${PokemonType[t].toLowerCase()}` as any, { defaultValue: PokemonType[t] }))
            .join(" / ") || "없음"
        }`,
      );
    case PokeballType.GS_BALL: {
      const tier = getEggTierForSpecies(species);
      return result(
        tier === EggTier.LEGENDARY ? 6 : tier === EggTier.EPIC ? 4 : 1,
        tier === EggTier.LEGENDARY ? "레전더리 등급" : tier === EggTier.EPIC ? "에픽 등급" : "조건 미충족",
      );
    }
    default:
      return result(1);
  }
}

/** Presentation only: the capture formula remains the source of truth. */
export function getPokeballPreviewLines(type: PokeballType, pokemon: Pokemon): { text: string; color: string }[] {
  const { multiplier, reasons } = getPokeballCatchDetails(type, pokemon);
  const green = "#85e7a0";
  const gray = "#aaaaaa";
  const gold = "#ffd84a";
  const purple = "#d58aff";
  const caps: Partial<Record<PokeballType, number>> = {
    [PokeballType.LUXURY_BALL]: 9,
    [PokeballType.LURE_BALL]: 8,
    [PokeballType.PREMIER_BALL]: 8,
    [PokeballType.TIMER_BALL]: 8,
    [PokeballType.DREAM_BALL]: 10,
    [PokeballType.FEATHER_BALL]: 9,
    [PokeballType.LEVEL_BALL]: 8,
  };
  const capped = caps[type] !== undefined && multiplier >= caps[type]!;
  return [
    { text: `대상: ${pokemon.getName()}`, color: "#ffffff" },
    {
      text:
        multiplier === -1
          ? "볼 배율: 확정 포획 효과"
          : `볼 배율: ${Number(multiplier.toFixed(2))}배 (+${Number(((multiplier - 1) * 100).toFixed(1))}%)${capped ? " (최대)" : ""}`,
      color: multiplier === -1 ? gold : capped ? purple : multiplier > 1 ? green : gray,
    },
    ...reasons
      .filter(Boolean)
      .map(text => ({ text, color: /미충족|없음|없$|\+0배/.test(text) || multiplier <= 1 ? gray : green })),
  ];
}

export function getPokeballCatchMultiplier(type: PokeballType, pokemon?: Pokemon): number {
  return getPokeballCatchDetails(type, pokemon).multiplier;
}

/**
 * Gets the critical capture chance based on number of mons registered in Dex and modified {@link https://bulbapedia.bulbagarden.net/wiki/Catch_rate Catch rate}
 * Formula from {@link https://www.dragonflycave.com/mechanics/gen-vi-vii-capturing Dragonfly Cave Gen 6 Capture Mechanics page}
 * @param modifiedCatchRate the modified catch rate as calculated in {@linkcode AttemptCapturePhase}
 * @returns the chance of getting a critical capture, out of 256
 */
export function getCriticalCaptureChance(modifiedCatchRate: number): number {
  if (globalScene.gameMode.isFreshStartChallenge()) {
    return 0;
  }
  const dexCount = globalScene.gameData.getSpeciesCount(d => !!d.caughtAttr);
  const catchingCharmMultiplier = new NumberHolder(1);
  globalScene.findModifier(m => m.is("CriticalCatchChanceBoosterModifier"))?.apply(catchingCharmMultiplier);
  const dexMultiplier =
    globalScene.gameMode.isDaily || dexCount > 800
      ? 2.5
      : dexCount > 600
        ? 2
        : dexCount > 400
          ? 1.5
          : dexCount > 200
            ? 1
            : dexCount > 100
              ? 0.5
              : 0;
  return Math.floor((catchingCharmMultiplier.value * dexMultiplier * Math.min(255, modifiedCatchRate)) / 6);
}

// TODO: fix Function annotations
export function doPokeballBounceAnim(
  pokeball: Phaser.GameObjects.Sprite,
  y1: number,
  y2: number,
  baseBounceDuration: number,
  callback: () => void,
  isCritical = false,
) {
  let bouncePower = 1;
  let bounceYOffset = y1;
  let bounceY = y2;
  const yd = y2 - y1;
  const x0 = pokeball.x;
  const x1 = x0 + 3;
  const x2 = x0 - 3;
  let critShakes = 4;

  const doBounce = () => {
    globalScene.tweens.add({
      targets: pokeball,
      y: y2,
      duration: bouncePower * baseBounceDuration,
      ease: "Cubic.easeIn",
      onComplete: () => {
        globalScene.playSound("se/pb_bounce_1", { volume: bouncePower });

        bouncePower = bouncePower > 0.01 ? bouncePower * 0.5 : 0;

        if (bouncePower) {
          bounceYOffset = yd * bouncePower;
          bounceY = y2 - bounceYOffset;

          globalScene.tweens.add({
            targets: pokeball,
            y: bounceY,
            duration: bouncePower * baseBounceDuration,
            ease: "Cubic.easeOut",
            onComplete: () => doBounce(),
          });
        } else if (callback) {
          callback();
        }
      },
    });
  };

  const doCritShake = () => {
    globalScene.tweens.add({
      targets: pokeball,
      x: x2,
      duration: 125,
      ease: "Linear",
      onComplete: () => {
        globalScene.tweens.add({
          targets: pokeball,
          x: x1,
          duration: 125,
          ease: "Linear",
          onComplete: () => {
            critShakes--;
            if (critShakes > 0) {
              doCritShake();
            } else {
              globalScene.tweens.add({
                targets: pokeball,
                x: x0,
                duration: 60,
                ease: "Linear",
                onComplete: () => globalScene.time.delayedCall(500, doBounce),
              });
            }
          },
        });
      },
    });
  };

  if (isCritical) {
    globalScene.time.delayedCall(500, doCritShake);
  } else {
    doBounce();
  }
}
