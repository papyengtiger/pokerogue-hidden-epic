import { allMoves } from "#data/data-lists";
import { getTerrainName, TerrainType } from "#data/terrain";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { MoveId } from "#enums/move-id";
import { WeatherType } from "#enums/weather-type";
import type { Arena } from "#field/arena";

export interface FieldStatusInfo {
  common: string[];
  player: string[];
  enemy: string[];
}

/** Canonical effect names; don't use the triggering move/ability name for the tag itself. */
const TAG_NAMES: Readonly<Partial<Record<ArenaTagType, readonly [string, string]>>> = {
  [ArenaTagType.MUD_SPORT]: ["흙놀이", "Mud Sport"],
  [ArenaTagType.WATER_SPORT]: ["물놀이", "Water Sport"],
  [ArenaTagType.SPIKES]: ["압정", "Spikes"],
  [ArenaTagType.TOXIC_SPIKES]: ["독압정", "Toxic Spikes"],
  [ArenaTagType.MIST]: ["흰안개", "Mist"],
  [ArenaTagType.STEALTH_ROCK]: ["스텔스록", "Stealth Rock"],
  [ArenaTagType.ICE_SPIKE]: ["얼음압정", "Ice Spike"],
  [ArenaTagType.METAL_SPIKE]: ["금속압정", "Metal Spike"],
  [ArenaTagType.STICKY_WEB]: ["끈적끈적네트", "Sticky Web"],
  [ArenaTagType.TRICK_ROOM]: ["트릭룸", "Trick Room"],
  [ArenaTagType.GRAVITY]: ["중력", "Gravity"],
  [ArenaTagType.REFLECT]: ["리플렉터", "Reflect"],
  [ArenaTagType.LIGHT_SCREEN]: ["빛의장막", "Light Screen"],
  [ArenaTagType.AURORA_VEIL]: ["오로라베일", "Aurora Veil"],
  [ArenaTagType.MARINE_BARRIER]: ["해양장벽", "Marine Barrier"],
  [ArenaTagType.SAND_BARRIER]: ["모래장벽", "Sand Barrier"],
  [ArenaTagType.FLORA_VEIL]: ["꽃장막", "Flora Veil"],
  [ArenaTagType.QUICK_GUARD]: ["퍼스트가드", "Quick Guard"],
  [ArenaTagType.WIDE_GUARD]: ["와이드가드", "Wide Guard"],
  [ArenaTagType.MAT_BLOCK]: ["마룻바닥세워막기", "Mat Block"],
  [ArenaTagType.CRAFTY_SHIELD]: ["트릭가드", "Crafty Shield"],
  [ArenaTagType.TAILWIND]: ["순풍", "Tailwind"],
  [ArenaTagType.RIPTIDE]: ["급류", "Riptide"],
  [ArenaTagType.HAPPY_HOUR]: ["해피타임", "Happy Hour"],
  [ArenaTagType.SAFEGUARD]: ["신비의부적", "Safeguard"],
  [ArenaTagType.NO_CRIT]: ["주술", "Lucky Chant"],
  [ArenaTagType.IMPRISON]: ["봉인", "Imprison"],
  [ArenaTagType.ION_DELUGE]: ["플라스마샤워", "Ion Deluge"],
  [ArenaTagType.FIRE_GRASS_PLEDGE]: ["불바다", "Sea of Fire"],
  [ArenaTagType.WATER_FIRE_PLEDGE]: ["무지개", "Rainbow"],
  [ArenaTagType.GRASS_WATER_PLEDGE]: ["습지", "Swamp"],
  [ArenaTagType.FAIRY_LOCK]: ["페어리록", "Fairy Lock"],
  [ArenaTagType.NEUTRALIZING_GAS]: ["화학변화가스", "Neutralizing Gas"],
  [ArenaTagType.MAGIC_ROOM]: ["매직룸", "Magic Room"],
  [ArenaTagType.WONDER_ROOM]: ["원더룸", "Wonder Room"],
};

const WEATHER_NAMES: Readonly<Partial<Record<WeatherType, readonly [string, string]>>> = {
  [WeatherType.SUNNY]: ["쾌청", "Sun"],
  [WeatherType.RAIN]: ["비", "Rain"],
  [WeatherType.SANDSTORM]: ["모래바람", "Sandstorm"],
  [WeatherType.HAIL]: ["싸라기눈", "Hail"],
  [WeatherType.SNOW]: ["설경", "Snow"],
  [WeatherType.FOG]: ["안개", "Fog"],
  [WeatherType.HEAVY_RAIN]: ["강한 비", "Heavy Rain"],
  [WeatherType.HARSH_SUN]: ["강한 햇살", "Harsh Sun"],
  [WeatherType.STRONG_WINDS]: ["난기류", "Strong Winds"],
};

const TERRAIN_NAMES: Readonly<Partial<Record<TerrainType, readonly [string, string]>>> = {
  [TerrainType.MISTY]: ["미스트필드", "Misty Terrain"],
  [TerrainType.ELECTRIC]: ["일렉트릭필드", "Electric Terrain"],
  [TerrainType.GRASSY]: ["그래스필드", "Grassy Terrain"],
  [TerrainType.PSYCHIC]: ["사이코필드", "Psychic Terrain"],
};

const HAZARDS = new Set<ArenaTagType>([
  ArenaTagType.SPIKES,
  ArenaTagType.TOXIC_SPIKES,
  ArenaTagType.STEALTH_ROCK,
  ArenaTagType.ICE_SPIKE,
  ArenaTagType.METAL_SPIKE,
  ArenaTagType.STICKY_WEB,
]);

function duration(turns: number, korean: boolean): string {
  return turns > 0 ? (korean ? `${turns}턴` : `${turns}t`) : korean ? "지속" : "active";
}

function getName(names: readonly [string, string] | undefined, fallback: string, korean: boolean): string {
  return names?.[korean ? 0 : 1] ?? fallback.replace(/_/g, " ");
}

/** Reads live state only. Practice dummies do not implement the full ability API. */
export function getFieldStatusInfo(arena: Arena, korean: boolean, practice = false): FieldStatusInfo {
  const result: FieldStatusInfo = { common: [], player: [], enemy: [] };
  const weather = arena.weather;
  if (weather && weather.weatherType !== WeatherType.NONE) {
    const name = getName(WEATHER_NAMES[weather.weatherType], WeatherType[weather.weatherType], korean);
    const suppressed = !practice && weather.isEffectSuppressed();
    result.common.push(
      `${name}(${duration(weather.turnsLeft, korean)}${suppressed ? (korean ? ", 무효" : ", suppressed") : ""})`,
    );
  }

  const terrain = arena.terrain;
  if (terrain && terrain.terrainType !== TerrainType.NONE) {
    const localizedTerrain = getTerrainName(terrain.terrainType);
    const name = localizedTerrain && !localizedTerrain.startsWith("terrain:")
      ? localizedTerrain
      : getName(TERRAIN_NAMES[terrain.terrainType], TerrainType[terrain.terrainType], korean);
    result.common.push(`${name}(${duration(terrain.turnsLeft, korean)})`);
  }

  for (const tag of arena.tags) {
    // PENDING_HEAL is an internal per-slot queue, not a side-wide effect.
    if (tag.tagType === ArenaTagType.NONE || tag.tagType === ArenaTagType.PENDING_HEAL) {
      continue;
    }
    // Use the canonical skill's localized name when the tag and skill have
    // the same identifier (including Hidden Epic's custom barriers/hazards).
    const canonicalMove = MoveId[tag.tagType as keyof typeof MoveId];
    const localizedMove = typeof canonicalMove === "number" ? allMoves[canonicalMove]?.name : undefined;
    const name = localizedMove && !localizedMove.includes(":")
      ? localizedMove
      : getName(TAG_NAMES[tag.tagType], tag.tagType, korean);
    let value: string;
    if (HAZARDS.has(tag.tagType) && "layers" in tag && typeof tag.layers === "number") {
      value = `${name}×${tag.layers}`;
    } else {
      // Match the arena's own duration protection logic rather than approximating it.
      const protectedDuration = tag.turnCount > 0 && !practice && arena.isAbsoluteZoneProtectedTag(tag);
      const turns = duration(tag.turnCount, korean);
      value = `${name}(${turns}${protectedDuration ? (korean ? ", 고정" : ", frozen") : ""})`;
    }

    // The affected side is not necessarily the side that laid the hazard.
    switch (tag.side) {
      case ArenaTagSide.PLAYER:
        result.player.push(value);
        break;
      case ArenaTagSide.ENEMY:
        result.enemy.push(value);
        break;
      case ArenaTagSide.BOTH:
        result.common.push(value);
        break;
    }
  }
  return result;
}
