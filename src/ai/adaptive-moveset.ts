import { AbilityId } from "#enums/ability-id";
import { MoveCategory } from "#enums/move-category";
import { MoveId } from "#enums/move-id";
import { PokemonType } from "#enums/pokemon-type";
import { Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import type { Pokemon } from "#field/pokemon";
import type { Move } from "#moves/move";

/** Status infliction without a separate stat/HP support effect. Hazards are not included. */
export function isPureStatusInfliction(move: Move): boolean {
  return move.category === MoveCategory.STATUS
    && (move.id === MoveId.YAWN || move.getAttrs("StatusEffectAttr").some(attr => !attr.selfTarget))
    // Z-only healing must not make a normal Spore/Sleep Powder look like a support move.
    && !move.hasAttr("StatStageChangeAttr")
    && !move.getAttrs("HealAttr").some(attr => !attr.is("ZHealBeforeMoveAttr"));
}

export function isPureSleepInfliction(move: Move): boolean {
  return isPureStatusInfliction(move)
    && (move.id === MoveId.YAWN || move.getAttrs("StatusEffectAttr").some(attr =>
      !attr.selfTarget && attr.effect === StatusEffect.SLEEP,
    ));
}

/**
 * Static moveset preferences. Use the actual assigned normal ability and enabled
 * passive, not the species' list of possible abilities. Never activate an ability
 * or a move effect while generating a moveset.
 */
export function getStrategicMoveWeight(pokemon: Pokemon, move: Move): number {
  if (!pokemon.isEnemy() || pokemon.isMysteryMonster()) {
    return 1;
  }
  const has = (...ids: AbilityId[]) => ids.some(id => pokemon.hasAbility(id, false));
  const status = move.category === MoveCategory.STATUS;
  const misty = has(AbilityId.MISTY_SURGE);
  const electric = has(AbilityId.ELECTRIC_SURGE, AbilityId.HADRON_ENGINE);
  const grassy = has(AbilityId.GRASSY_SURGE);
  const psychic = has(AbilityId.PSYCHIC_SURGE);
  const sun = has(AbilityId.DROUGHT, AbilityId.DESOLATE_LAND, AbilityId.ORICHALCUM_PULSE);
  const rain = has(AbilityId.DRIZZLE, AbilityId.PRIMORDIAL_SEA);
  const sand = has(AbilityId.SAND_STREAM);
  const snow = has(AbilityId.SNOW_WARNING);
  const trick = has(AbilityId.TRICK_SURGE);
  const grounded = !pokemon.isOfType(PokemonType.FLYING) && !has(AbilityId.LEVITATE);
  let weight = 1;

  // Self-created terrain: no pure Toxic/Thunder Wave/sleep moves in a functional
  // Misty Surge set. Compound debuffs and damaging secondary effects are retained.
  if ((misty && isPureStatusInfliction(move)) || (electric && isPureSleepInfliction(move))) {
    return 0;
  }
  if ((misty || electric) && grounded && move.id === MoveId.REST) {
    return 0;
  }
  if (status && misty && move.getAttrs("StatusEffectAttr").some(a => !a.selfTarget)) {
    weight *= 0.2;
  }
  if (status && electric && move.getAttrs("StatusEffectAttr").some(a => !a.selfTarget && a.effect === StatusEffect.SLEEP)) {
    weight *= 0.2;
  }
  if (status && has(AbilityId.BATTLE_ADDICT)) {
    return 0;
  }

  const weatherSetter = [MoveId.SUNNY_DAY, MoveId.RAIN_DANCE, MoveId.SANDSTORM, MoveId.HAIL, MoveId.SNOWSCAPE];
  const terrainSetter = [MoveId.MISTY_TERRAIN, MoveId.ELECTRIC_TERRAIN, MoveId.GRASSY_TERRAIN, MoveId.PSYCHIC_TERRAIN];
  if ((sun || rain || sand || snow) && weatherSetter.includes(move.id)) {
    const matching = (sun && move.id === MoveId.SUNNY_DAY) || (rain && move.id === MoveId.RAIN_DANCE)
      || (sand && move.id === MoveId.SANDSTORM) || (snow && [MoveId.HAIL, MoveId.SNOWSCAPE].includes(move.id));
    if (!matching) return 0;
    weight *= 0.12; // refreshing one's own weather is situationally valid
  }
  if ((misty || electric || grassy || psychic) && terrainSetter.includes(move.id)) {
    const matching = (misty && move.id === MoveId.MISTY_TERRAIN) || (electric && move.id === MoveId.ELECTRIC_TERRAIN)
      || (grassy && move.id === MoveId.GRASSY_TERRAIN) || (psychic && move.id === MoveId.PSYCHIC_TERRAIN);
    if (!matching) return 0;
    weight *= 0.12;
  }

  if (!status) {
    if (sun && !rain) {
      if (move.type === PokemonType.FIRE || [MoveId.SOLAR_BEAM, MoveId.SOLAR_BLADE, MoveId.WEATHER_BALL].includes(move.id)) weight *= 1.8;
      if (move.type === PokemonType.WATER) {
        if (has(AbilityId.DESOLATE_LAND) && !move.hasAttr("IgnoreWeatherTypeDebuffAttr")) return 0;
        weight *= 0.45;
      }
    }
    if (rain && !sun) {
      if (move.type === PokemonType.WATER || [MoveId.THUNDER, MoveId.HURRICANE, MoveId.WEATHER_BALL].includes(move.id)) weight *= 1.8;
      if (move.type === PokemonType.FIRE) {
        if (has(AbilityId.PRIMORDIAL_SEA) && !move.hasAttr("IgnoreWeatherTypeDebuffAttr")) return 0;
        weight *= 0.45;
      }
      if ([MoveId.SOLAR_BEAM, MoveId.SOLAR_BLADE].includes(move.id)) weight *= 0.35;
    }
    if (snow && (move.type === PokemonType.ICE || move.id === MoveId.BLIZZARD)) weight *= 1.5;
    if (sand && [PokemonType.ROCK, PokemonType.GROUND, PokemonType.STEEL].includes(move.type)) weight *= 1.3;
    if (electric && grounded && (move.type === PokemonType.ELECTRIC || move.id === MoveId.RISING_VOLTAGE)) weight *= 1.6;
    if (grassy && grounded && (move.type === PokemonType.GRASS || move.id === MoveId.GRASSY_GLIDE)) weight *= 1.6;
    if (psychic && grounded && (move.type === PokemonType.PSYCHIC || move.id === MoveId.EXPANDING_FORCE)) weight *= 1.6;
    if ((misty || electric || grassy || psychic) && move.id === MoveId.TERRAIN_PULSE) weight *= 1.6;
    if (misty && move.type === PokemonType.DRAGON) weight *= 0.7;
    if (trick && move.id === MoveId.GYRO_BALL) weight *= 1.6;
    if (trick && move.id === MoveId.ELECTRO_BALL) weight *= 0.4;
  }
  if (trick) {
    if (move.id === MoveId.TRICK_ROOM) weight *= 0.12;
    const boosts = move.getAttrs("StatStageChangeAttr").filter(attr =>
      attr.selfTarget && attr.stages > 0 && attr.stats.includes(Stat.SPD),
    );
    if (boosts.length) weight *= boosts.every(attr => attr.stats.length === 1) ? 0 : 0.65;
  }

  return Math.min(3, weight);
}
