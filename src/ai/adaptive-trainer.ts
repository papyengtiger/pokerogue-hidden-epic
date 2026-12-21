import { getTypeDamageMultiplier } from "#data/type";
import type { PokemonSpecies } from "#data/pokemon-species";
import { AbilityId } from "#enums/ability-id";
import { GameDifficulty } from "#enums/game-difficulty";
import { MoveCategory } from "#enums/move-category";
import { MoveId } from "#enums/move-id";
import { PokemonType } from "#enums/pokemon-type";
import { Stat } from "#enums/stat";
import type { Pokemon } from "#field/pokemon";
import type { Move } from "#moves/move";

export interface Threat {
  bst: number;
  stats: readonly number[];
  types: PokemonType[];
  attackTypes: PokemonType[];
  immuneTypes: PokemonType[];
  physical: boolean;
  special: boolean;
  setup: boolean;
  recovery: boolean;
  burnSafe: boolean;
  misty: boolean;
  trick: boolean;
  weather: "sun" | "rain" | "sand" | "snow" | null;
  terrain: PokemonType | null;
}

export interface CounterPlan {
  threats: Threat[];
  focus: Threat;
  maxBst: number;
  slots: number;
  rolls: number;
}

const validType = (type: PokemonType) => type !== PokemonType.UNKNOWN && type !== PokemonType.STELLAR;
const typesOf = (species: PokemonSpecies): PokemonType[] =>
  [species.type1, ...(species.type2 != null ? [species.type2] : [])].filter(validType);
const effectiveness = (type: PokemonType, defenses: readonly PokemonType[]): number =>
  defenses.reduce<number>((mult, def) => mult * getTypeDamageMultiplier(type, def), 1);

function describeThreat(p: Pokemon): Threat {
  const f = p.getSpeciesForm(true);
  let stats = f.baseStats.slice();
  const fusion = p.isFusion() ? p.getFusionSpeciesForm(true) : undefined;
  if (fusion) stats = stats.map((v, i) => Math.ceil((v + (fusion.baseStats[i] ?? v)) * 0.75));
  const bst = stats.reduce((a, b) => a + b, 0);
  const types = p.getTypes(false, false, true).filter(validType);
  const moves = p.getMoveset(true).map(m => m.getMove()).filter(Boolean);
  const attacks = moves.filter(m => m.category !== MoveCategory.STATUS && validType(m.type));
  const has = (...ids: AbilityId[]) => ids.some(id => p.hasAbility(id, false, true));
  const immuneTypes: PokemonType[] = [];
  if (has(AbilityId.LEVITATE, AbilityId.EARTH_EATER)) immuneTypes.push(PokemonType.GROUND);
  if (has(AbilityId.FLASH_FIRE, AbilityId.WELL_BAKED_BODY)) immuneTypes.push(PokemonType.FIRE);
  if (has(AbilityId.VOLT_ABSORB, AbilityId.LIGHTNING_ROD, AbilityId.MOTOR_DRIVE)) immuneTypes.push(PokemonType.ELECTRIC);
  if (has(AbilityId.WATER_ABSORB, AbilityId.STORM_DRAIN, AbilityId.DRY_SKIN)) immuneTypes.push(PokemonType.WATER);
  if (has(AbilityId.SAP_SIPPER)) immuneTypes.push(PokemonType.GRASS);
  const weather = has(AbilityId.DROUGHT, AbilityId.DESOLATE_LAND, AbilityId.ORICHALCUM_PULSE) ? "sun"
    : has(AbilityId.DRIZZLE, AbilityId.PRIMORDIAL_SEA) ? "rain"
    : has(AbilityId.SAND_STREAM) ? "sand" : has(AbilityId.SNOW_WARNING) ? "snow" : null;
  const terrain = has(AbilityId.MISTY_SURGE) ? PokemonType.FAIRY
    : has(AbilityId.ELECTRIC_SURGE, AbilityId.HADRON_ENGINE) ? PokemonType.ELECTRIC
    : has(AbilityId.GRASSY_SURGE) ? PokemonType.GRASS
    : has(AbilityId.PSYCHIC_SURGE) ? PokemonType.PSYCHIC : null;
  return {
    bst, stats, types,
    attackTypes: [...new Set(attacks.length ? attacks.map(m => m.type) : types)],
    immuneTypes,
    physical: attacks.some(m => m.category === MoveCategory.PHYSICAL) || (!attacks.length && stats[Stat.ATK] >= stats[Stat.SPATK]),
    special: attacks.some(m => m.category === MoveCategory.SPECIAL) || (!attacks.length && stats[Stat.SPATK] >= stats[Stat.ATK]),
    setup: moves.some(m => m.getAttrs("StatStageChangeAttr").some(a => a.selfTarget && a.stages > 0)),
    recovery: moves.some(m => m.getAttrs("HealAttr").some(a => !a.is("ZHealBeforeMoveAttr"))),
    burnSafe: types.includes(PokemonType.FIRE) || has(AbilityId.GUTS, AbilityId.WATER_VEIL, AbilityId.WATER_BUBBLE),
    misty: terrain === PokemonType.FAIRY,
    trick: has(AbilityId.TRICK_SURGE) || moves.some(m => m.id === MoveId.TRICK_ROOM),
    weather, terrain,
  };
}

/** Static base stats only, no temporary battle boosts or player item inflation. */
export function buildTrainerCounterPlan(
  party: readonly Pokemon[], difficulty: GameDifficulty, partySize: number, existing: readonly PokemonSpecies[],
): CounterPlan | null {
  const threats = party.filter(p => !p.isMysteryMonster()).map(describeThreat);
  if (!threats.some(t => t.bst >= 490) || partySize <= 0) return null;
  const maxBst = Math.max(...threats.map(t => t.bst));
  // Allocate candidates across the strongest currently uncovered threats.
  const focus = [...threats].sort((a, b) => {
    const priority = (t: Threat) => t.bst / 100 - Math.max(0, ...existing.map(s => scoreSpeciesMatchup(s, t)));
    return priority(b) - priority(a);
  })[0];
  const extreme = difficulty === GameDifficulty.EXTREME;
  const hard = difficulty === GameDifficulty.HARD;
  return {
    threats, focus, maxBst,
    slots: extreme ? partySize : hard ? Math.ceil(partySize / 2) : 1,
    rolls: extreme ? 18 : hard ? 12 : 8,
  };
}

function againstThreat(type: PokemonType, threat: Threat): number {
  return threat.immuneTypes.includes(type) ? 0 : effectiveness(type, threat.types);
}

export function scoreSpeciesMatchup(species: PokemonSpecies, threat: Threat): number {
  const types = typesOf(species);
  const s = species.baseStats;
  const offense = Math.max(0, ...types.map(t => againstThreat(t, threat)));
  const incoming = Math.max(0, ...threat.attackTypes.map(t => effectiveness(t, types)));
  const bulk = threat.physical && threat.special ? Math.min(s[Stat.DEF], s[Stat.SPDEF])
    : threat.physical ? s[Stat.DEF] : s[Stat.SPDEF];
  const speed = threat.trick ? threat.stats[Stat.SPD] - s[Stat.SPD] : s[Stat.SPD] - threat.stats[Stat.SPD];
  return (offense >= 4 ? 3.2 : offense >= 2 ? 2.4 : offense >= 1 ? 0.6 : -1)
    + (incoming === 0 ? 2.2 : incoming <= 0.5 ? 1.7 : incoming <= 1 ? 0.4 : incoming >= 4 ? -2.2 : -1.3)
    + Math.min(1.2, (s[Stat.HP] + bulk) / 200)
    + Math.max(-0.6, Math.min(0.6, speed / 100));
}

/** Prefer suitable counters rather than mere BST increases. */
export function scoreCounterSpecies(species: PokemonSpecies, plan: CounterPlan): number {
  const average = plan.threats.reduce((sum, t) => sum + scoreSpeciesMatchup(species, t), 0) / plan.threats.length;
  return scoreSpeciesMatchup(species, plan.focus) * 1.6 + average * 0.5 + species.baseTotal / 180;
}

/** Only active during synchronous generation of an eligible newly generated trainer slot. */
let currentPlan: CounterPlan | null = null;
export function getActiveTrainerCounterPlan(): CounterPlan | null { return currentPlan; }
export function withTrainerCounterPlan<T>(plan: CounterPlan | null, fn: () => T): T {
  const previous = currentPlan;
  currentPlan = plan;
  try { return fn(); } finally { currentPlan = previous; }
}

export function scoreCounterMove(p: Pokemon, move: Move, plan: CounterPlan): number {
  const t = plan.focus;
  // No ability activation, dynamic damage evaluation, queued-command or field mutation.
  if (move.category !== MoveCategory.STATUS) {
    const mult = againstThreat(move.type, t);
    if (t.setup && move.id === MoveId.CLEAR_SMOG && mult > 0) return 3.1;
    if (mult < 2 || move.power < 35 || move.hasAttr("SacrificialAttr")
      || move.hasAttr("OneHitKOAttr") || move.hasAttr("VariableMoveTypeAttr")) return 0;
    const own = p.getSpeciesForm(true).baseStats;
    const physical = move.category === MoveCategory.PHYSICAL;
    const attack = own[physical ? Stat.ATK : Stat.SPATK];
    const defense = t.stats[physical ? Stat.DEF : Stat.SPDEF];
    const reliability = move.accuracy > 0 ? move.accuracy / 100 : 1;
    return Math.min(4, mult) * Math.min(1.2, move.power / 75)
      * Math.max(0.45, Math.min(1.4, attack / Math.max(1, defense))) * reliability
      * (p.isOfType(move.type) ? 1.35 : 1);
  }
  if (t.setup && [MoveId.HAZE, MoveId.ENCORE, MoveId.TAUNT].includes(move.id)) return 3.2;
  if (t.recovery && [MoveId.TAUNT, MoveId.ENCORE].includes(move.id)) return 2.8;
  if (t.physical && move.id === MoveId.REFLECT) return 2.2;
  if (t.special && move.id === MoveId.LIGHT_SCREEN) return 2.2;
  if (t.physical && !t.burnSafe && !t.misty && move.id === MoveId.WILL_O_WISP) return 2.6;
  if (t.trick && move.id === MoveId.TRICK_ROOM && !p.hasAbility(AbilityId.TRICK_SURGE, false)
    && p.getSpeciesForm(true).baseStats[Stat.SPD] > t.stats[Stat.SPD]) return 1.6;
  const weatherMoves = new Map<MoveId, Threat["weather"]>([
    [MoveId.SUNNY_DAY, "sun"], [MoveId.RAIN_DANCE, "rain"],
    [MoveId.SANDSTORM, "sand"], [MoveId.SNOWSCAPE, "snow"],
  ]);
  const newWeather = weatherMoves.get(move.id);
  if (t.weather && newWeather && newWeather !== t.weather
    && !(newWeather === "sun" && p.isOfType(PokemonType.WATER) && !p.isOfType(PokemonType.FIRE))
    && !(newWeather === "rain" && p.isOfType(PokemonType.FIRE) && !p.isOfType(PokemonType.WATER))) return 1.6;
  const terrainMoves = new Map<MoveId, PokemonType>([
    [MoveId.MISTY_TERRAIN, PokemonType.FAIRY], [MoveId.ELECTRIC_TERRAIN, PokemonType.ELECTRIC],
    [MoveId.GRASSY_TERRAIN, PokemonType.GRASS], [MoveId.PSYCHIC_TERRAIN, PokemonType.PSYCHIC],
  ]);
  const newTerrain = terrainMoves.get(move.id);
  if (t.terrain != null && newTerrain != null && newTerrain !== t.terrain) return 1.6;
  return 0;
}
