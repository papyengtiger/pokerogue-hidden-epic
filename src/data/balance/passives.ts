import { AbilityId } from "#enums/ability-id";
import { SpeciesId } from "#enums/species-id";

export interface PassiveAbilities {
  [key: number]: AbilityId | AbilityId[];
}

export function getStarterPassiveAbilities(
  speciesId: SpeciesId,
  formIndex = 0,
): AbilityId[] {
  const speciesPassives = starterPassiveAbilities[speciesId];

  if (!speciesPassives) {
    return [];
  }

  const passive = speciesPassives[formIndex] ?? speciesPassives[0];

  if (passive === undefined) {
    return [];
  }

  return Array.isArray(passive)
    ? passive
    : [passive];
}

interface StarterPassiveAbilities {
  [key: number]: PassiveAbilities
}

export const starterPassiveAbilities: StarterPassiveAbilities = {
  [SpeciesId.BULBASAUR]: {
  0: [
    AbilityId.PRANKSTER,
    AbilityId.TRIAGE,
    AbilityId.GRASSY_SURGE,
    AbilityId.MEGA_SOL,
  ],
},
  [SpeciesId.CHARMANDER]: {
  0: [
    AbilityId.FIRE_MANE,
    AbilityId.BEAST_BOOST,
    AbilityId.BATTLE_BOND,
    AbilityId.ORICHALCUM_PULSE,
  ],
},
  [SpeciesId.SQUIRTLE]: {
  0: [
    AbilityId.STURDY,
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.AQUA_HEART,
    AbilityId.WATER_BUBBLE,
  ],
},
  [SpeciesId.CATERPIE]: {
  0: [
    AbilityId.STURDY,
    AbilityId.NEUROFORCE,
    AbilityId.SPEED_BOOST,
    AbilityId.SOUL_HEART,
  ],
},
  [SpeciesId.WEEDLE]: {
  0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SPEED_BOOST,
    AbilityId.TECHNICIAN,
  ],
},
  [SpeciesId.PIDGEY]: {
  0: [
    AbilityId.TINTED_LENS,
    AbilityId.NULLIFY,
    AbilityId.SPEED_BOOST,
    AbilityId.SERENE_GRACE,
  ],
},
  [SpeciesId.RATTATA]: {
  0: [
    AbilityId.COMATOSE,
    AbilityId.ADAPTABILITY,
    AbilityId.NO_GUARD,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.SPEAROW]: {
  0: [
    AbilityId.SUPER_LUCK,
    AbilityId.SCRAPPY,
    AbilityId.NO_GUARD,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.EKANS]: {
  0: [
    AbilityId.TOXIC_CHAIN,
    AbilityId.SIMPLE,
    AbilityId.CORROSION,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.RAICHU]: {
  0: [
    AbilityId.EELEVATE,
    AbilityId.TRANSISTOR,
    AbilityId.AQUA_HEART,
    AbilityId.QUARK_DRIVE,
  ], 
  1: [
    AbilityId.RECKLESS,
    AbilityId.TRANSISTOR,
    AbilityId.AQUA_HEART,
    AbilityId.QUARK_DRIVE,
  ],
  2: [
    AbilityId.EELEVATE,
    AbilityId.TRANSISTOR,
    AbilityId.AQUA_HEART,
    AbilityId.NULLIFY,
  ],
},
  [SpeciesId.SANDSHREW]: {
  0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.NULLIFY,
    AbilityId.DESERT_MIRACLE,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.NIDORAN_F]: {
  0: [
    AbilityId.PIERCING_DRILL,
    AbilityId.MEGA_DRILL,
    AbilityId.BEAST_BOOST,
    AbilityId.VENOM_ARMOR,
  ],
},
  [SpeciesId.NIDORAN_M]: {
  0: [
    AbilityId.PIERCING_DRILL,
    AbilityId.MEGA_DRILL,
    AbilityId.BEAST_BOOST,
    AbilityId.VENOM_ARMOR,
  ],
},
  [SpeciesId.VULPIX]: {
  0: [
    AbilityId.ILLUSION,
    AbilityId.CHLOROPHYLL,
    AbilityId.TURBOBLAZE,
    AbilityId.PROTOSYNTHESIS,
  ],
},
  [SpeciesId.ZUBAT]: {
  0: [
    AbilityId.NO_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.ODDISH]: {
  0: [
    AbilityId.TRIAGE,
    AbilityId.NULLIFY,
    AbilityId.PRANKSTER,
    AbilityId.SHIELD_DUST,
  ],
},
  [SpeciesId.PARAS]: {
  0: [
    AbilityId.NATURAL_SOUL,
    AbilityId.MYCELIUM_MIGHT,
    AbilityId.STURDY,
    AbilityId.SHIELD_DUST,
  ],
},
  [SpeciesId.VENONAT]: {
  0: [
    AbilityId.PRANKSTER,
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY,
    AbilityId.SOUL_HEART,
  ],
},
  [SpeciesId.DIGLETT]: {
  0: [
    AbilityId.NO_GUARD,
    AbilityId.STURDY,
    AbilityId.PARENTAL_BOND,
    AbilityId.SAND_STREAM,
  ],
},
  [SpeciesId.MEOWTH]: {
  0: [
    AbilityId.RUN_AWAY,
    AbilityId.SKILL_LINK,
    AbilityId.GOOD_AS_GOLD,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.PSYDUCK]: {
  0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.AQUA_HEART,
    AbilityId.PRANKSTER,
    AbilityId.BEADS_OF_RUIN,
  ],
},
  [SpeciesId.MANKEY]: {
  0: [
    AbilityId.MOXIE,
    AbilityId.TECHNICIAN,
    AbilityId.SUPREME_OVERLORD,
    AbilityId.RECKLESS,
  ],
},
  [SpeciesId.GROWLITHE]: {
  0: [
    AbilityId.FLUFFY,
    AbilityId.FIRE_MANE,
    AbilityId.INFERNALIZE,
    AbilityId.ORICHALCUM_PULSE,
  ],
},
  [SpeciesId.POLIWAG]: {
  0: [
    AbilityId.NO_GUARD,
    AbilityId.HUGE_POWER,
    AbilityId.AQUA_HEART,
    AbilityId.PLUVIAFLUX,
  ],
},
  [SpeciesId.ABRA]: {
  0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.NULLIFY,
    AbilityId.SOUL_HEART,
    AbilityId.BIO_PULSE,
  ],
},
  [SpeciesId.MACHOP]: {
  0: [
    AbilityId.STURDY,
    AbilityId.SCRAPPY,
    AbilityId.COMATOSE,
    AbilityId.MOLD_BREAKER,
  ],
},
  [SpeciesId.BELLSPROUT]: {
  0: [
    AbilityId.NATURAL_SOUL,
    AbilityId.TOXIC_DEBRIS,
    AbilityId.MEGA_SOL,
    AbilityId.ORICHALCUM_PULSE,
  ],
},
  [SpeciesId.TENTACOOL]: {
  0: [
    AbilityId.AQUA_HEART,
    AbilityId.TOXIC_CHAIN,
    AbilityId.STURDY,
    AbilityId.VESSEL_OF_RUIN,
  ],
},
  [SpeciesId.GEODUDE]: {
  0: [
    AbilityId.RECKLESS,
    AbilityId.MINERALIZE,
    AbilityId.TERRALIZE,
    AbilityId.DESERT_MIRACLE,
  ],
},
  [SpeciesId.PONYTA]: {
  0: [
    AbilityId.TURBOBLAZE,
    AbilityId.FIRE_MANE,
    AbilityId.NO_GUARD,
    AbilityId.ORICHALCUM_PULSE,
  ],
},
  [SpeciesId.SLOWPOKE]: {
  0: [
    AbilityId.UNAWARE,
    AbilityId.WONDER_GUARD,
    AbilityId.PARENTAL_BOND,
    AbilityId.SYMBIOSIS,
  ],
},
  [SpeciesId.MAGNEMITE]: {
  0: [
    AbilityId.NULLIFY,
    AbilityId.NO_GUARD,
    AbilityId.PARENTAL_BOND,
    AbilityId.QUARK_DRIVE,
  ],
},
  [SpeciesId.FARFETCHD]: {
  0: [
    AbilityId.SIMPLE,
    AbilityId.SHARPNESS,
    AbilityId.SUPER_LUCK,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.DODUO]: {
  0: [
    AbilityId.SCRAPPY,
    AbilityId.SIMPLE,
    AbilityId.NO_GUARD,
    AbilityId.PARENTAL_BOND,
  ],
},
  [SpeciesId.SEEL]: {
  0: [
    AbilityId.NO_GUARD,
    AbilityId.AQUA_HEART,
    AbilityId.TUNDRA_SPIRIT,
    AbilityId.WATER_BUBBLE,
  ],
},
  [SpeciesId.GRIMER]: {
  0: [
    AbilityId.MERCILESS,
    AbilityId.TOXIC_DEBRIS,
    AbilityId.STURDY,
    AbilityId.EARTH_EATER,
  ],
},
  [SpeciesId.SHELLDER]: {
  0: [
    AbilityId.PRIMORDIAL_SEA,
    AbilityId.SIMPLE,
    AbilityId.TECHNICIAN,
    AbilityId.WATER_BUBBLE,
  ],
},
  [SpeciesId.GASTLY]: {
  0: [
    AbilityId.NULLIFY,
    AbilityId.PRANKSTER,
    AbilityId.SPEED_BOOST,
    AbilityId.SOUL_HEART,
  ],
},
  [SpeciesId.ONIX]: {
  0: [
    AbilityId.DESERT_MIRACLE,
    AbilityId.FULL_METAL_BODY,
    AbilityId.RECKLESS,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.DROWZEE]: {
  0: [
    AbilityId.NO_GUARD,
    AbilityId.ILLUSION,
    AbilityId.UNAWARE,
    AbilityId.SCHOLAR,
  ],
},
  [SpeciesId.KRABBY]: {
  0: [
    AbilityId.MEGA_PINCH,
    AbilityId.ANGER_SHELL,
    AbilityId.AQUA_HEART,
    AbilityId.WATER_BUBBLE,
  ],
},
  [SpeciesId.VOLTORB]: {
  0: [
    AbilityId.BEADS_OF_RUIN,
    AbilityId.TERAVOLT,
    AbilityId.PRANKSTER,
    AbilityId.HADRON_ENGINE,
  ],
},
  [SpeciesId.EXEGGCUTE]: {
  0: [
    AbilityId.BEADS_OF_RUIN,
    AbilityId.NULLIFY,
    AbilityId.BEAST_BOOST,
    AbilityId.PARENTAL_BOND,
  ],
},
  [SpeciesId.CUBONE]: {
  0: [
    AbilityId.RECKLESS,
    AbilityId.NULLIFY,
    AbilityId.STURDY,
    AbilityId.PARENTAL_BOND,
  ],
},
  [SpeciesId.LICKITUNG]: {
  0: [
    AbilityId.STAMINA,
    AbilityId.STURDY,
    AbilityId.UNAWARE,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.KOFFING]: {
  0: [
    AbilityId.TOXILATE,
    AbilityId.NULLIFY,
    AbilityId.VENOM_ARMOR,
    AbilityId.PARENTAL_BOND,
  ],
},
  [SpeciesId.RHYHORN]: {
  0: [
    AbilityId.STURDY,
    AbilityId.PIERCING_DRILL,
    AbilityId.MEGA_DRILL,
    AbilityId.NO_GUARD,
  ],
},
  [SpeciesId.TANGELA]: {
  0: [
    AbilityId.STURDY,
    AbilityId.PROTEAN,
    AbilityId.NATURAL_SOUL,
    AbilityId.ORICHALCUM_PULSE,
  ],
},
  [SpeciesId.KANGASKHAN]: { 
  0: [
    AbilityId.STURDY,
    AbilityId.MOXIE,
    AbilityId.NULLIFY,
    AbilityId.MOLD_BREAKER,
  ],
  1: [
    AbilityId.STURDY,
    AbilityId.TOUGH_CLAWS,
    AbilityId.SIMPLE,
    AbilityId.SPEED_BOOST,
  ],
},
  [SpeciesId.HORSEA]: {
  0: [
    AbilityId.EELEVATE,
    AbilityId.SPEED_BOOST,
    AbilityId.SUPER_LUCK,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.GOLDEEN]: {
  0: [
    AbilityId.NO_GUARD,
    AbilityId.PIERCING_DRILL,
    AbilityId.THOUGH_HORN,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.STARYU]: {
  0: [
    AbilityId.PSYCHLIZE,
    AbilityId.WATER_BUBBLE,
    AbilityId.PROTEAN,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.SCYTHER]: {
  0: [
    AbilityId.TINTED_LENS,
    AbilityId.SHARPNESS,
    AbilityId.STURDY,
    AbilityId.AERILATE,
  ],
},
  [SpeciesId.SCIZOR]: { 0: [
    AbilityId.SKILL_LINK,
    AbilityId.SHARPNESS,
    AbilityId.FULL_METAL_BODY,
    AbilityId.MOLD_BREAKER,
  ],
},
  [SpeciesId.KLEAVOR]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.STURDY,
    AbilityId.MOLD_BREAKER,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.PINSIR]: { 0: [
    AbilityId.SCRAPPY,
    AbilityId.DEFIANT,
    AbilityId.INTREPID_SWORD,
    AbilityId.HUGE_POWER,
  ],
 1: [
    AbilityId.SPEED_BOOST,
    AbilityId.GALE_WINGS,
    AbilityId.INTREPID_SWORD,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.TAUROS]: { 0: [
    AbilityId.MOXIE,
    AbilityId.SCRAPPY,
    AbilityId.MOLD_BREAKER,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.MAGIKARP]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.HYDRALIZE,
    AbilityId.MULTISCALE,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.GYARADOS]: { 0: [
    AbilityId.DRAGONS_MAW,
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
    AbilityId.AERILATE,
  ],
 1: [
    AbilityId.DRAGONS_MAW,
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
    AbilityId.DRACONIZE,
  ],
},
  [SpeciesId.LAPRAS]: { 0: [
    AbilityId.ICE_SCALES,
    AbilityId.MAGIC_GUARD,
    AbilityId.TUNDRA_SPIRIT,
    AbilityId.PRIMORDIAL_SEA,
  ],
},
  [SpeciesId.DITTO]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.PRANKSTER,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.EEVEE]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.MAGIC_GUARD,
    AbilityId.SPEED_BOOST,
    AbilityId.PROTEAN,
  ],
},
  [SpeciesId.PORYGON]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.PROTEAN,
  ],
},
  [SpeciesId.OMANYTE]: { 0: [
    AbilityId.MINERALIZE,
    AbilityId.SOLID_ROCK,
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.KABUTO]: { 0: [
    AbilityId.INTREPID_SWORD,
    AbilityId.NEUROFORCE,
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.AERODACTYL]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.SIMPLE,
    AbilityId.RECKLESS,
    AbilityId.SPEED_BOOST,
  ],
},
  [SpeciesId.ARTICUNO]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.ICE_SCALES,
    AbilityId.SCHOLAR,
    AbilityId.TUNDRA_SPIRIT,
  ],
},
  [SpeciesId.ZAPDOS]: { 0: [
    AbilityId.LIGHTNING_ROD,
    AbilityId.TRANSISTOR,
    AbilityId.TERAVOLT,
    AbilityId.AQUA_HEART,
  ],
},
  [SpeciesId.MOLTRES]: { 0: [
    AbilityId.GALE_WINGS,
    AbilityId.FIRE_MANE,
    AbilityId.TURBOBLAZE,
    AbilityId.DROUGHT,
  ],
},
  [SpeciesId.DRATINI]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.SIMPLE,
    AbilityId.BEAST_BOOST,
    AbilityId.AERILATE,
  ],
},
  [SpeciesId.MEWTWO]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.MOLD_BREAKER,
    AbilityId.PROTEAN,
    AbilityId.NEURO_CHARGE,
  ],
},
  [SpeciesId.MEW]: { 0: [
    AbilityId.IMPOSTER,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR,
    AbilityId.NEURO_CHARGE,
  ],
},

  [SpeciesId.CHIKORITA]: { 0: [
    AbilityId.TRIAGE,
    AbilityId.PRANKSTER,
    AbilityId.STURDY,
    AbilityId.PROTOSYNTHESIS,
  ],
},
  [SpeciesId.CYNDAQUIL]: { 0: [
    AbilityId.TURBOBLAZE,
    AbilityId.SPEED_BOOST,
    AbilityId.FIRE_MANE,
    AbilityId.DROUGHT,
  ],
},
  [SpeciesId.TOTODILE]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.NULLIFY,
    AbilityId.AQUA_HEART,
    AbilityId.PROPELLER_TAIL,
  ],
},
  [SpeciesId.SENTRET]: { 0: [
    AbilityId.PICKUP,
    AbilityId.NULLIFY,
    AbilityId.HONEY_GATHER,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.HOOTHOOT]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.NULLIFY,
    AbilityId.AERILATE,
    AbilityId.SCHOLAR,
  ],
},
  [SpeciesId.LEDYBA]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.PRANKSTER,
    AbilityId.MAGIC_BOUNCE,
    AbilityId.VICTORY_STAR,
  ],
},
  [SpeciesId.SPINARAK]: { 0: [
    AbilityId.TINTED_LENS,
    AbilityId.TOXIC_CHAIN,
    AbilityId.POISON_PUPPETEER,
    AbilityId.SUPER_LUCK,
  ],
},
  [SpeciesId.CHINCHOU]: { 0: [
    AbilityId.STORM_DRAIN,
    AbilityId.LIGHTNING_ROD,
    AbilityId.STURDY,
    AbilityId.HADRON_ENGINE,
  ],
},
  [SpeciesId.PICHU]: { 0: [
    AbilityId.MOTOR_DRIVE,
    AbilityId.NULLIFY,
    AbilityId.QUARK_DRIVE,
    AbilityId.BATTLE_BOND,
  ],
},
  [SpeciesId.CLEFFA]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.AROMA_VEIL,
    AbilityId.SIMPLE,
    AbilityId.VICTORY_STAR,
  ],
},
  [SpeciesId.IGGLYBUFF]: { 0: [
    AbilityId.PUNK_ROCK,
    AbilityId.SUPER_LUCK,
    AbilityId.SOUL_HEART,
    AbilityId.NULLIFY,
  ],
},
  [SpeciesId.TOGEPI]: { 0: [
    AbilityId.PASTEL_VEIL,
    AbilityId.SNIPER,
    AbilityId.GALE_WINGS,
    AbilityId.PIXILATE,
  ],
},
  [SpeciesId.NATU]: { 0: [
    AbilityId.WONDER_GUARD,
    AbilityId.PSYCHLIZE,
    AbilityId.SHEER_FORCE,
    AbilityId.SCHOLAR,
  ],
},
  [SpeciesId.MAREEP]: { 0: [
    AbilityId.ELECTROMORPHOSIS,
    AbilityId.BEADS_OF_RUIN,
    AbilityId.NULLIFY,
    AbilityId.HADRON_ENGINE,
  ],
},
  [SpeciesId.HOPPIP]: { 0: [
    AbilityId.COTTON_DOWN,
    AbilityId.PRANKSTER,
    AbilityId.MEGA_SOL,
    AbilityId.ORICHALCUM_PULSE,
  ],
},
  [SpeciesId.AIPOM]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.NULLIFY,
    AbilityId.MAGICIAN,
    AbilityId.NO_GUARD,
  ],
},
  [SpeciesId.SUNKERN]: { 0: [
    AbilityId.SEED_SOWER,
    AbilityId.PRANKSTER,
    AbilityId.DROUGHT,
    AbilityId.MEGA_SOL,
  ],
},
  [SpeciesId.YANMA]: { 0: [
    AbilityId.GALE_WINGS,
    AbilityId.NO_GUARD,
    AbilityId.SIMPLE,
    AbilityId.SOUL_HEART,
  ],
},
  [SpeciesId.WOOPER]: { 0: [
    AbilityId.REGENERATOR,
    AbilityId.SAP_SIPPER,
    AbilityId.STORM_DRAIN,
    AbilityId.STURDY,
  ],
},
  [SpeciesId.MURKROW]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.SINISTERIZE,
    AbilityId.SUPREME_OVERLORD,
    AbilityId.SNIPER,
  ],
},
  [SpeciesId.MISDREAVUS]: { 0: [
    AbilityId.MAGIC_BOUNCE,
    AbilityId.EELEVATE,
    AbilityId.NULLIFY,
    AbilityId.BEADS_OF_RUIN,
  ],
},
  [SpeciesId.UNOWN]: { 0: [
    AbilityId.PICKUP,
    AbilityId.PRESSURE,
    AbilityId.RUN_AWAY,
    AbilityId.STURDY,
  ],
},
  [SpeciesId.GIRAFARIG]: { 0: [
    AbilityId.BIO_PULSE,
    AbilityId.SIMPLE,
    AbilityId.NULLIFY,
    AbilityId.PARENTAL_BOND,
  ],
},
  [SpeciesId.PINECO]: { 0: [
    AbilityId.IRON_BARBS,
    AbilityId.TOXIC_DEBRIS,
    AbilityId.WELL_BAKED_BODY,
    AbilityId.PRANKSTER,
  ],
},
  [SpeciesId.DUNSPARCE]: { 0: [
    AbilityId.MEGA_DRILL,
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.GLIGAR]: { 0: [
    AbilityId.DELTA_STREAM,
    AbilityId.DESERT_MIRACLE,
    AbilityId.GUTS,
    AbilityId.TOXIC_BOOST,
  ],
},
  [SpeciesId.SNUBBULL]: { 0: [
    AbilityId.STRONG_JAW,
    AbilityId.GUARD_DOG,
    AbilityId.COMATOSE,
    AbilityId.PIXILATE,
  ],
},
  [SpeciesId.QWILFISH]: { 0: [
    AbilityId.VENOM_ARMOR,
    AbilityId.AQUA_HEART,
    AbilityId.TOXIC_DEBRIS,
    AbilityId.HUGE_POWER,
  ],
},
  [SpeciesId.SHUCKLE]: { 0: [
    AbilityId.HARVEST,
    AbilityId.DESERT_MIRACLE,
    AbilityId.SIMPLE,
    AbilityId.CHEEK_POUCH,
  ],
},
  [SpeciesId.HERACROSS]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.COMATOSE,
    AbilityId.SPEED_BOOST,
    AbilityId.SCRAPPY,
  ],
},
  [SpeciesId.SNEASEL]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.NO_GUARD,
    AbilityId.SKILL_LINK,
    AbilityId.REFRIGERATE,
  ],
},
  [SpeciesId.TEDDIURSA]: { 0: [
    AbilityId.COMATOSE,
    AbilityId.TRICK_SURGE,
    AbilityId.POISON_HEAL,
    AbilityId.TOUGH_CLAWS,
  ],
},
  [SpeciesId.SLUGMA]: { 0: [
    AbilityId.ANGER_SHELL,
    AbilityId.EARTH_EATER,
    AbilityId.DESERT_MIRACLE,
    AbilityId.DESOLATE_LAND
  ],
},
  [SpeciesId.SWINUB]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.STURDY,
    AbilityId.SKILL_LINK,
    AbilityId.SNOW_WARNING
  ],
},
  [SpeciesId.CORSOLA]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.WATER_BUBBLE,
    AbilityId.PRANKSTER,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.REMORAID]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.ADAPTABILITY,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.DELIBIRD]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.NO_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.SKARMORY]: { 0: [
    AbilityId.GALE_WINGS,
    AbilityId.FILTER,
    AbilityId.MAGIC_GUARD,
    AbilityId.FULL_METAL_BODY
  ],
},
  [SpeciesId.HOUNDOUR]: { 0: [
    AbilityId.NEUROFORCE,
    AbilityId.DARK_AURA,
    AbilityId.SPEED_BOOST,
    AbilityId.DROUGHT
  ],
},
  [SpeciesId.PHANPY]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.MEGA_WHEEL,
    AbilityId.SPEED_BOOST,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.STANTLER]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.DASH_MASTER,
    AbilityId.SPEED_BOOST,
    AbilityId.PSYCHIC_SURGE
  ],
},
  [SpeciesId.SMEARGLE]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.PROTEAN,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.TYROGUE]: { 0: [
    AbilityId.DEFIANT,
    AbilityId.MAGIC_GUARD,
    AbilityId.SIMPLE,
    AbilityId.BEAST_BOOST
  ],
},
  [SpeciesId.SMOOCHUM]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.PRIMORDIAL_SEA,
    AbilityId.TUNDRA_SPIRIT,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.ELEKID]: { 0: [
    AbilityId.CHILLING_NEIGH,
    AbilityId.QUARK_DRIVE,
    AbilityId.LIGHTNING_ROD,
    AbilityId.TERAVOLT
  ],
},
  [SpeciesId.MAGBY]: { 0: [
    AbilityId.GRIM_NEIGH,
    AbilityId.PROTOSYNTHESIS,
    AbilityId.MEGA_CANNON,
    AbilityId.TURBOBLAZE
  ],
},
  [SpeciesId.MILTANK]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.UNAWARE,
    AbilityId.STURDY,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.RAIKOU]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.TERAVOLT,
    AbilityId.BEAST_BOOST,
    AbilityId.QUARK_DRIVE
  ],
},
  [SpeciesId.ENTEI]: { 0: [
    AbilityId.WHITE_SMOKE,
    AbilityId.TURBOBLAZE,
    AbilityId.BEAST_BOOST,
    AbilityId.PROTOSYNTHESIS
  ],
},
  [SpeciesId.SUICUNE]: { 0: [
    AbilityId.FILTER,
    AbilityId.AQUA_HEART,
    AbilityId.BEAST_BOOST,
    AbilityId.MAGIC_GUARD
  ],
},
  [SpeciesId.LARVITAR]: { 0: [
    AbilityId.EARTH_EATER,
    AbilityId.ROCKY_PAYLOAD,
    AbilityId.SOLID_ROCK,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.PUPITAR]: { 0: [
    AbilityId.EARTH_EATER,
    AbilityId.ROCKY_PAYLOAD,
    AbilityId.SOLID_ROCK,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.TYRANITAR]: { 0: [
    AbilityId.EARTH_EATER,
    AbilityId.SOLID_ROCK,
    AbilityId.SAND_RUSH,
    AbilityId.PSAMMOSYNTHESIS
  ], 
  1: [
    AbilityId.EARTH_EATER,
    AbilityId.SOLID_ROCK,
    AbilityId.SAND_RUSH,
    AbilityId.PSAMMOSYNTHESIS
  ], 
},
  [SpeciesId.LUGIA]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.DELTA_STREAM
  ],
},
  [SpeciesId.HO_OH]: { 0: [
    AbilityId.SERENE_GRACE,
    AbilityId.DELTA_STREAM,
    AbilityId.MAGIC_GUARD,
    AbilityId.ORICHALCUM_PULSE
  ],
},
  [SpeciesId.CELEBI]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.SERENE_GRACE,
    AbilityId.NATURAL_SOUL,
    AbilityId.BIO_PULSE
  ],
},

  [SpeciesId.TREECKO]: { 0: [
    AbilityId.SOUL_HEART,
    AbilityId.BATTLE_BOND,
    AbilityId.NULLIFY,
    AbilityId.GRASSY_SURGE
  ],
},
  [SpeciesId.TORCHIC]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.MOXIE,
    AbilityId.TURBOBLAZE,
    AbilityId.ORICHALCUM_PULSE
  ],
},
  [SpeciesId.MUDKIP]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.STURDY,
    AbilityId.SAP_SIPPER,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.POOCHYENA]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.GUARD_DOG,
    AbilityId.RUN_AWAY,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.ZIGZAGOON]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.GUTS,
    AbilityId.NULLIFY,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.WURMPLE]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.TOXIC_DEBRIS,
    AbilityId.TINTED_LENS,
    AbilityId.SPEED_BOOST
  ],
},
  [SpeciesId.LOTAD]: { 0: [
    AbilityId.SERENE_GRACE,
    AbilityId.PRANKSTER,
    AbilityId.MEGA_SOL,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.SEEDOT]: { 0: [
    AbilityId.MOXIE,
    AbilityId.MEGA_SOL,
    AbilityId.NATURAL_SOUL,
    AbilityId.ORICHALCUM_PULSE
  ],
},
  [SpeciesId.TAILLOW]: { 0: [
    AbilityId.MOXIE,
    AbilityId.QUICK_FEET,
    AbilityId.COMATOSE,
    AbilityId.SPEED_BOOST
  ],
},
  [SpeciesId.WINGULL]: { 0: [
    AbilityId.PLUVIAFLUX,
    AbilityId.GALE_WINGS,
    AbilityId.WATER_BUBBLE,
    AbilityId.SWIFT_SWIM
  ],
},
  [SpeciesId.RALTS]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.NEUROFORCE,
    AbilityId.NULLIFY,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.SURSKIT]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.NEUROFORCE,
    AbilityId.AQUA_HEART,
    AbilityId.WATER_BUBBLE
  ],
},
  [SpeciesId.SHROOMISH]: { 0: [
    AbilityId.TOXIC_BOOST,
    AbilityId.UNSEEN_FIST,
    AbilityId.NO_GUARD,
    AbilityId.SKILL_LINK
  ],
},
  [SpeciesId.SLAKOTH]: { 0: [
    AbilityId.GUTS,
    AbilityId.UNSEEN_FIST,
    AbilityId.NO_GUARD,
    AbilityId.NULLIFY
  ],
},
  [SpeciesId.NINCADA]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGIC_GUARD,
    AbilityId.MOXIE,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.WHISMUR]: { 0: [
    AbilityId.MEGA_SOUND,
    AbilityId.NULLIFY,
    AbilityId.PUNK_ROCK,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.MAKUHITA]: { 0: [
    AbilityId.STURDY,
    AbilityId.PURIFYING_SALT,
    AbilityId.COMATOSE,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.AZURILL]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.MOLD_BREAKER,
    AbilityId.AQUA_HEART,
    AbilityId.WATER_BUBBLE
  ],
},
  [SpeciesId.NOSEPASS]: { 0: [
    AbilityId.STALWART,
    AbilityId.NO_GUARD,
    AbilityId.ELECTRIC_SURGE,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.SKITTY]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.SUPER_LUCK,
    AbilityId.TINTED_LENS,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.SABLEYE]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGIC_GUARD,
    AbilityId.WONDER_GUARD,
    AbilityId.TABLETS_OF_RUIN
  ],
},
  [SpeciesId.MAWILE]: { 0: [
    AbilityId.STRONG_JAW,
    AbilityId.STEELWORKER,
    AbilityId.SPEED_BOOST,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.ARON]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.IRON_BARBS,
    AbilityId.FULL_METAL_BODY,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.MEDITITE]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.RECKLESS,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.ELECTRIKE]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.TERAVOLT,
    AbilityId.MOTOR_DRIVE,
    AbilityId.HADRON_ENGINE
  ],
},
  [SpeciesId.PLUSLE]: { 0: [
    AbilityId.POWER_SPOT,
    AbilityId.PRANKSTER,
    AbilityId.HEALER,
    AbilityId.HADRON_ENGINE
  ],
},
  [SpeciesId.MINUN]: { 0: [
    AbilityId.POWER_SPOT,
    AbilityId.PRANKSTER,
    AbilityId.HEALER,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.VOLBEAT]: { 0: [
    AbilityId.HONEY_GATHER,
    AbilityId.SIMPLE,
    AbilityId.SPEED_BOOST,
    AbilityId.RUN_AWAY
  ],
},
  [SpeciesId.ILLUMISE]: { 0: [
    AbilityId.HONEY_GATHER,
    AbilityId.UNAWARE,
    AbilityId.SOUL_HEART,
    AbilityId.RUN_AWAY
  ],
},
  [SpeciesId.GULPIN]: { 0: [
    AbilityId.STURDY,
    AbilityId.UNAWARE,
    AbilityId.CORROSION,
    AbilityId.INNARDS_OUT
  ],
},
  [SpeciesId.CARVANHA]: { 0: [
    AbilityId.PROPELLER_TAIL,
    AbilityId.DARK_AURA,
    AbilityId.DAZZLING,
    AbilityId.WATER_BUBBLE
  ],
},
  [SpeciesId.WAILMER]: { 0: [
    AbilityId.STURDY,
    AbilityId.UNAWARE,
    AbilityId.MAGIC_GUARD,
    AbilityId.EELEVATE
  ],
},
  [SpeciesId.NUMEL]: { 0: [
    AbilityId.STURDY,
    AbilityId.TRICK_SURGE,
    AbilityId.STEAM_ENGINE,
    AbilityId.PROTOSYNTHESIS
  ],
},
  [SpeciesId.TORKOAL]: { 0: [
    AbilityId.STURDY,
    AbilityId.TRICK_SURGE,
    AbilityId.STEAM_ENGINE,
    AbilityId.PROTOSYNTHESIS
  ],
},
  [SpeciesId.SPOINK]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.NO_GUARD,
    AbilityId.BIO_PULSE,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.SPINDA]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.RUN_AWAY,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.TRAPINCH]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.COMPOUND_EYES,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.CACNEA]: { 0: [
    AbilityId.ARENA_TRAP,
    AbilityId.IRON_BARBS,
    AbilityId.NATURAL_SOUL,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.SWABLU]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.FUR_COAT,
    AbilityId.FLUFFY,
    AbilityId.SPEED_BOOST
  ],
},
  [SpeciesId.ZANGOOSE]: { 0: [
    AbilityId.POISON_HEAL,
    AbilityId.NULLIFY,
    AbilityId.QUICK_FEET,
    AbilityId.SCRAPPY
  ],
},
  [SpeciesId.SEVIPER]: { 0: [
    AbilityId.TOXIC_CHAIN,
    AbilityId.PRANKSTER,
    AbilityId.NULLIFY,
    AbilityId.VENOM_ARMOR
  ],
},
  [SpeciesId.LUNATONE]: { 0: [
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.WONDER_GUARD,
    AbilityId.UNSEEN_FORCE
  ],
},
  [SpeciesId.SOLROCK]: { 0: [
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.THERMAL_EXCHANGE,
    AbilityId.PROTOSYNTHESIS
  ],
},
  [SpeciesId.BARBOACH]: { 0: [
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.WATER_BUBBLE,
    AbilityId.PLUVIAFLUX
  ],
},
  [SpeciesId.CORPHISH]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.MEGA_PINCH,
    AbilityId.WATER_BUBBLE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.BALTOY]: { 0: [
    AbilityId.WELL_BAKED_BODY,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.TABLETS_OF_RUIN,
    AbilityId.WONDER_GUARD
  ],
},
  [SpeciesId.LILEEP]: { 0: [
    AbilityId.STURDY,
    AbilityId.SEED_SOWER,
    AbilityId.WATER_BUBBLE,
    AbilityId.WONDER_GUARD
  ],
},
  [SpeciesId.ANORITH]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.ANGER_SHELL,
    AbilityId.STURDY,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.FEEBAS]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.SERENE_GRACE,
    AbilityId.STURDY,
    AbilityId.POISON_HEAL
  ],
},
  [SpeciesId.CASTFORM]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.SPEED_BOOST,
    AbilityId.PROTEAN,
    AbilityId.EELEVATE
  ],
},
  [SpeciesId.KECLEON]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.TINTED_LENS,
    AbilityId.NULLIFY,
    AbilityId.SUPREME_OVERLORD
  ],
},
  [SpeciesId.SHUPPET]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.SHADOW_TAG,
    AbilityId.WONDER_GUARD,
    AbilityId.DISGUISE
  ],
},
  [SpeciesId.DUSKULL]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.SHADOW_TAG,
    AbilityId.WONDER_GUARD,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.DUSKNOIR]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.SHADOW_TAG,
    AbilityId.WONDER_GUARD,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.TROPIUS]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.ORICHALCUM_PULSE,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.ABSOL]: { 0: [
    AbilityId.SNIPER,
    AbilityId.SIMPLE,
    AbilityId.DARK_AURA,
    AbilityId.MOXIE
  ], 
  1: [
    AbilityId.SNIPER,
    AbilityId.SIMPLE,
    AbilityId.MAGIC_GUARD,
    AbilityId.SERENE_GRACE
  ], 
  2: [
    AbilityId.SNIPER,
    AbilityId.SIMPLE,
    AbilityId.SHARPNESS,
    AbilityId.WONDER_GUARD
  ], 
},
  [SpeciesId.CHIMECHO]: { 0: [
    AbilityId.TRIAGE,
    AbilityId.NULLIFY,
    AbilityId.HEALER,
    AbilityId.MAGIC_BOUNCE
  ], 
  1: [
    AbilityId.STEELIZE,
    AbilityId.EELEVATE,
    AbilityId.HEALER,
    AbilityId.NULLIFY
  ],
},
  [SpeciesId.WYNAUT]: { 0: [
    AbilityId.STURDY,
    AbilityId.NO_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.SYMBIOSIS
  ],
},
  [SpeciesId.SNORUNT]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.ICE_SCALES
  ],
},
  [SpeciesId.SPHEAL]: { 0: [
    AbilityId.UNAWARE,
    AbilityId.NO_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.ICE_SCALES
  ],
},
  [SpeciesId.CLAMPERL]: { 0: [
    AbilityId.STURDY,
    AbilityId.MARVEL_SCALE,
    AbilityId.PRANKSTER,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.RELICANTH]: { 0: [
    AbilityId.RECKLESS,
    AbilityId.MULTISCALE,
    AbilityId.CLEAR_BODY,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.LUVDISC]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.HONEY_GATHER,
    AbilityId.CUTE_CHARM,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.BAGON]: { 0: [
    AbilityId.RECKLESS,
    AbilityId.SIMPLE,
    AbilityId.DRAGONS_MAW,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.BELDUM]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.POWERFUL_HAMMER,
    AbilityId.NEURO_CHARGE
  ],
},
  [SpeciesId.REGIROCK]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGIC_GUARD,
    AbilityId.TABLETS_OF_RUIN,
    AbilityId.PSAMMOSYNTHESIS
  ],
},
  [SpeciesId.REGICE]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGIC_BOUNCE,
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.CRYOSYNTHESIS
  ],
},
  [SpeciesId.REGISTEEL]: { 0: [
    AbilityId.STURDY,
    AbilityId.FILTER,
    AbilityId.FULL_METAL_BODY,
    AbilityId.NO_GUARD
  ],
},
  [SpeciesId.LATIAS]: { 0: [
    AbilityId.SOUL_HEART,
    AbilityId.SCREEN_CLEANER,
    AbilityId.EELEVATE,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.LATIOS]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.NEUROFORCE,
    AbilityId.EELEVATE,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.KYOGRE]: { 0: [
    AbilityId.COMPETITIVE,
    AbilityId.SWIFT_SWIM,
    AbilityId.PLUVIAFLUX,
    AbilityId.TERAVOLT
  ],
},
  [SpeciesId.GROUDON]: { 0: [
    AbilityId.DEFIANT,
    AbilityId.CHLOROPHYLL,
    AbilityId.PROTOSYNTHESIS,
    AbilityId.TURBOBLAZE
  ],
},
  [SpeciesId.RAYQUAZA]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.SPEED_BOOST,
    AbilityId.AERILATE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.JIRACHI]: { 0: [
    AbilityId.WONDER_GUARD,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.BIO_PULSE,
    AbilityId.VICTORY_STAR
  ],
},
  [SpeciesId.DEOXYS]: { 0: [
    AbilityId.PROTEAN,
    AbilityId.WONDER_GUARD,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.BIO_PULSE
  ],
},

  [SpeciesId.TURTWIG]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.SOLID_ROCK,
    AbilityId.NATURAL_SOUL,
    AbilityId.ORICHALCUM_PULSE
  ],
},
  [SpeciesId.CHIMCHAR]: { 0: [
    AbilityId.BATTLE_BOND,
    AbilityId.ADAPTABILITY,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.PIPLUP]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.PRIMORDIAL_SEA,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.STARLY]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.ROCK_HEAD,
    AbilityId.SCRAPPY,
    AbilityId.GALE_WINGS
  ],
},
  [SpeciesId.STARAPTOR]: { 
  0: [
    AbilityId.SIMPLE,
    AbilityId.ROCK_HEAD,
    AbilityId.SCRAPPY,
    AbilityId.GALE_WINGS
  ],
  1: [
    AbilityId.SIMPLE,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.SCRAPPY,
    AbilityId.GALE_WINGS
  ], 
},
  [SpeciesId.BIDOOF]: { 0: [
    AbilityId.STURDY,
    AbilityId.WATER_BUBBLE,
    AbilityId.SCRAPPY,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.KRICKETOT]: { 0: [
    AbilityId.PUNK_ROCK,
    AbilityId.ADAPTABILITY,
    AbilityId.MEGA_SOUND,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.SHINX]: { 0: [
    AbilityId.GALVANIZE,
    AbilityId.COMATOSE,
    AbilityId.SPEED_BOOST,
    AbilityId.TERAVOLT
  ],
},
  [SpeciesId.BUDEW]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.WEAKNESS_BREAK,
    AbilityId.POISON_PUPPETEER,
    AbilityId.VENOM_ARMOR
  ],
},
  [SpeciesId.CRANIDOS]: { 0: [
    AbilityId.ROCK_HEAD,
    AbilityId.MOXIE,
    AbilityId.TOUGH_CLAWS,
    AbilityId.MOXIE
  ],
},
  [SpeciesId.SHIELDON]: { 0: [
    AbilityId.FILTER,
    AbilityId.SHIELD_DUST,
    AbilityId.SIMPLE,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.BURMY]: { 0: [
    AbilityId.STURDY,
    AbilityId.TOXIC_DEBRIS,
    AbilityId.PRANKSTER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.COMBEE]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.SUPERSWEET_SYRUP,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
},
  [SpeciesId.PACHIRISU]: { 0: [
    AbilityId.HONEY_GATHER,
    AbilityId.LIGHTNING_ROD,
    AbilityId.NULLIFY,
    AbilityId.STURDY
  ],
},
  [SpeciesId.BUIZEL]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.SPEED_BOOST,
    AbilityId.MOLD_BREAKER,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.CHERUBI]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.MEGA_SOL,
    AbilityId.PRANKSTER,
    AbilityId.ORICHALCUM_PULSE
  ],
},
  [SpeciesId.SHELLOS]: { 0: [
    AbilityId.STURDY,
    AbilityId.SERENE_GRACE,
    AbilityId.PRANKSTER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.DRIFLOON]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.QUICK_FEET,
    AbilityId.PRANKSTER,
    AbilityId.SPECTRALIZE
  ],
},
  [SpeciesId.BUNEARY]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.TECHNICIAN,
    AbilityId.NERVOUS_MIND
  ],
},
  [SpeciesId.GLAMEOW]: { 0: [
    AbilityId.FLUFFY,
    AbilityId.STURDY,
    AbilityId.TECHNICIAN,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.CHINGLING]: { 0: [
    AbilityId.TRIAGE,
    AbilityId.DAZZLING,
    AbilityId.PUNK_ROCK,
    AbilityId.PREMIUM_GRADE
  ],
},
  [SpeciesId.STUNKY]: { 0: [
    AbilityId.TOXIC_CHAIN,
    AbilityId.SPICY_SPRAY,
    AbilityId.PRANKSTER,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.BRONZOR]: { 0: [
    AbilityId.STURDY,
    AbilityId.PURIFYING_SALT,
    AbilityId.PRANKSTER,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.BONSLY]: { 0: [
    AbilityId.SOLID_ROCK,
    AbilityId.RECKLESS,
    AbilityId.TRICK_SURGE,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.MIME_JR]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.WONDER_SURGE,
    AbilityId.TRICK_SURGE,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.HAPPINY]: { 0: [
    AbilityId.STURDY,
    AbilityId.FUR_COAT,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.CHATOT]: { 0: [
    AbilityId.PUNK_ROCK,
    AbilityId.SIMPLE,
    AbilityId.NULLIFY,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.SPIRITOMB]: { 0: [
    AbilityId.STURDY,
    AbilityId.WONDER_GUARD,
    AbilityId.PERISH_BODY,
    AbilityId.VESSEL_OF_RUIN
  ],
},
  [SpeciesId.GIBLE]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.SHARP_SPEAR,
    AbilityId.MOLD_BREAKER,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.MUNCHLAX]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.CHEEK_POUCH,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.RIOLU]: { 0: [
    AbilityId.PROTEAN,
    AbilityId.MEGA_LAUNCHER,
    AbilityId.TECHNICIAN,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.HIPPOPOTAS]: { 0: [
    AbilityId.PSAMMOSYNTHESIS,
    AbilityId.NO_GUARD,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.SKORUPI]: { 0: [
    AbilityId.SUPER_LUCK,
    AbilityId.POISON_PUPPETEER,
    AbilityId.PRANKSTER,
    AbilityId.VENOM_ARMOR
  ],
},
  [SpeciesId.CROAGUNK]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.ADAPTABILITY,
    AbilityId.PRIMORDIAL_SEA,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.CARNIVINE]: { 0: [
    AbilityId.PROTOSYNTHESIS,
    AbilityId.TOUGH_CLAWS,
    AbilityId.BATTLE_FORCE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.FINNEON]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.PLUVIAFLUX,
    AbilityId.WATER_BUBBLE
  ],
},
  [SpeciesId.MANTYKE]: { 0: [
    AbilityId.STORM_DRAIN,
    AbilityId.PRANKSTER,
    AbilityId.PARENTAL_BOND,
    AbilityId.WATER_BUBBLE
  ],
},
  [SpeciesId.SNOVER]: { 0: [
    AbilityId.CRYOSYNTHESIS,
    AbilityId.NATURAL_SOUL,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.FROSLASS]: { 
  0: [
    AbilityId.WIND_MASTER,
    AbilityId.SOUL_HEART,
    AbilityId.STURDY,
    AbilityId.TUNDRA_SPIRIT
  ],
  1: [
    AbilityId.SLUSH_RUSH,
    AbilityId.SIMPLE,
    AbilityId.ICE_SCALES,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.ROTOM]: { 
  0: [
    AbilityId.QUARK_DRIVE,
    AbilityId.NULLIFY,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
  1: [
    AbilityId.QUARK_DRIVE,
    AbilityId.CONTRARY,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
  2: [
    AbilityId.QUARK_DRIVE,
    AbilityId.NO_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
  3: [
    AbilityId.QUARK_DRIVE,
    AbilityId.TUNDRA_SPIRIT,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
  4: [
    AbilityId.PLUVIAFLUX,
    AbilityId.AQUA_HEART,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
  5: [
    AbilityId.QUARK_DRIVE,
    AbilityId.CONTRARY,
    AbilityId.PRANKSTER,
    AbilityId.STURDY
  ],
},
  [SpeciesId.UXIE]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.BATTLE_BUNKER,
    AbilityId.STURDY,
    AbilityId.BEADS_OF_RUIN
  ],
},
  [SpeciesId.MESPRIT]: { 0: [
    AbilityId.CONTRARY,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.BEAST_BOOST,
    AbilityId.BEADS_OF_RUIN
  ],
},
  [SpeciesId.AZELF]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.BATTLE_FORCE,
    AbilityId.MOLD_BREAKER,
    AbilityId.BEADS_OF_RUIN
  ],
},
  [SpeciesId.DIALGA]: { 0: [
    AbilityId.CONTRARY,
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.FULL_METAL_BODY
  ],
},
  [SpeciesId.PALKIA]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.SHARPNESS,
    AbilityId.AQUA_HEART,
    AbilityId.NULLIFY
  ],
},
  [SpeciesId.HEATRAN]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.NEUTRALIZING_GAS,
    AbilityId.STORM_DRAIN,
    AbilityId.STURDY
  ],
},
  [SpeciesId.REGIGIGAS]: { 0: [
    AbilityId.TABLETS_OF_RUIN,
    AbilityId.MOLD_BREAKER,
    AbilityId.NULLIFY,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.GIRATINA]: { 0: [
    AbilityId.EELEVATE,
    AbilityId.NULLIFY,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.CRESSELIA]: { 0: [
    AbilityId.TRIAGE,
    AbilityId.HOSPITALITY,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.STURDY
  ],
},
  [SpeciesId.PHIONE]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR,
    AbilityId.PRIMORDIAL_SEA
  ],
},
  [SpeciesId.MANAPHY]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.SIMPLE,
    AbilityId.BEAST_BOOST,
    AbilityId.PRIMORDIAL_SEA
  ],
},
  [SpeciesId.DARKRAI]: { 0: [
    AbilityId.UNNERVE,
    AbilityId.WONDER_GUARD,
    AbilityId.GRIM_NEIGH,
    AbilityId.WEAKNESS_BREAK
  ],
},
  [SpeciesId.SHAYMIN]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.MOLD_BREAKER,
    AbilityId.PREMIUM_GRADE
  ],
},
  [SpeciesId.ARCEUS]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.MOLD_BREAKER,
    AbilityId.NULLIFY,
    AbilityId.NEUROFORCE
  ],
},

  [SpeciesId.VICTINI]: { 0: [
    AbilityId.CONTRARY,
    AbilityId.EELEVATE,
    AbilityId.TURBOBLAZE,
    AbilityId.PSYCHIC_SURGE
  ],
},
  [SpeciesId.SNIVY]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.MAGIC_GUARD
  ],
},
  [SpeciesId.TEPIG]: { 0: [
    AbilityId.ROCK_HEAD,
    AbilityId.SHARP_SPEAR,
    AbilityId.STURDY,
    AbilityId.BATTLE_FORCE
  ],
},
  [SpeciesId.OSHAWOTT]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.SIMPLE,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.PATRAT]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.COMPOUND_EYES,
    AbilityId.TINTED_LENS,
    AbilityId.TECHNICIAN
  ],
},
  [SpeciesId.LILLIPUP]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.FUR_COAT,
    AbilityId.DESERT_MIRACLE,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.PURRLOIN]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.TECHNICIAN,
    AbilityId.SPEED_BOOST,
    AbilityId.SINISTERIZE
  ],
},
  [SpeciesId.PANSAGE]: { 0: [
    AbilityId.PHYTONCIDE,
    AbilityId.SPEED_BOOST,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.PANSEAR]: { 0: [
    AbilityId.PROTOSYNTHESIS,
    AbilityId.PRANKSTER,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.PANPOUR]: { 0: [
    AbilityId.PLUVIAFLUX,
    AbilityId.WATER_BUBBLE,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.MUNNA]: { 0: [
    AbilityId.NEUTRALIZING_GAS,
    AbilityId.COMATOSE,
    AbilityId.UNSEEN_FORCE,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.PIDOVE]: { 0: [
    AbilityId.SNIPER,
    AbilityId.SIMPLE,
    AbilityId.SCRAPPY,
    AbilityId.SPEED_BOOST
  ],
},
  [SpeciesId.BLITZLE]: { 0: [
    AbilityId.LIGHTNING_ROD,
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY,
    AbilityId.ELECTRIC_SURGE
  ],
},
  [SpeciesId.ROGGENROLA]: { 0: [
    AbilityId.SOLID_ROCK,
    AbilityId.TRICK_SURGE,
    AbilityId.PSAMMOSYNTHESIS,
    AbilityId.MINERALIZE
  ],
},
  [SpeciesId.WOOBAT]: { 0: [
    AbilityId.CONTRARY,
    AbilityId.NO_GUARD,
    AbilityId.MOLD_BREAKER,
    AbilityId.SOUL_HEART
  ],
},
  [SpeciesId.DRILBUR]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.NO_GUARD,
    AbilityId.MEGA_DRILL,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.AUDINO]: { 0: [
    AbilityId.TRIAGE,
    AbilityId.HOSPITALITY,
    AbilityId.STURDY,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.TIMBURR]: { 0: [
    AbilityId.COMATOSE,
    AbilityId.STURDY,
    AbilityId.SCRAPPY,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.TYMPOLE]: { 0: [
    AbilityId.STORM_DRAIN,
    AbilityId.STURDY,
    AbilityId.TOXIC_BOOST,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.THROH]: { 0: [
    AbilityId.COMATOSE,
    AbilityId.STURDY,
    AbilityId.BATTLE_BUNKER,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.SAWK]: { 0: [
    AbilityId.SCRAPPY,
    AbilityId.SPEED_BOOST,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.BATTLE_FORCE
  ],
},
  [SpeciesId.SEWADDLE]: { 0: [
    AbilityId.SHARPNESS,
    AbilityId.ORICHALCUM_PULSE,
    AbilityId.MEGA_SOL,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.VENIPEDE]: { 0: [
    AbilityId.MOXIE,
    AbilityId.OPPORTUNIST,
    AbilityId.SIMPLE,
    AbilityId.WEAKNESS_BREAK
  ],
},
  [SpeciesId.COTTONEE]: { 0: [
    AbilityId.COTTON_DOWN,
    AbilityId.STURDY,
    AbilityId.MEGA_SOL,
    AbilityId.MYCELIUM_MIGHT
  ],
},
  [SpeciesId.PETILIL]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.NO_GUARD,
    AbilityId.GRASSY_SURGE,
    AbilityId.BEAST_BOOST
  ],
},
  [SpeciesId.BASCULIN]: { 0: [
    AbilityId.AQUA_HEART,
    AbilityId.MOXIE,
    AbilityId.WATER_BUBBLE,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.SANDILE]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.ARENA_TRAP,
    AbilityId.BATTLE_BOND,
    AbilityId.TOUGH_CLAWS
  ],
},
  [SpeciesId.DARUMAKA]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.MAGIC_GUARD,
    AbilityId.GORILLA_TACTICS,
    AbilityId.TURBOBLAZE
  ],
},
  [SpeciesId.MARACTUS]: { 0: [
    AbilityId.STORM_DRAIN,
    AbilityId.DESERT_MIRACLE,
    AbilityId.ORICHALCUM_PULSE,
    AbilityId.PRIMORDIAL_SEA
  ],
},
  [SpeciesId.DWEBBLE]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.IMPREGNABLE,
    AbilityId.TRICK_SURGE,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.SCRAGGY]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.SPEED_BOOST,
    AbilityId.STURDY,
    AbilityId.MAGIC_GUARD
  ],
},
  [SpeciesId.SIGILYPH]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.WONDER_GUARD,
    AbilityId.SOUL_HEART,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.YAMASK]: { 0: [
    AbilityId.STURDY,
    AbilityId.PURIFYING_SALT,
    AbilityId.PERISH_BODY,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.TIRTOUGA]: { 0: [
    AbilityId.AQUA_HEART,
    AbilityId.SIMPLE,
    AbilityId.WATER_BUBBLE,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.ARCHEN]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.MAGIC_GUARD,
    AbilityId.NO_GUARD
  ],
},
  [SpeciesId.TRUBBISH]: { 0: [
    AbilityId.TOXIC_DEBRIS,
    AbilityId.MERCILESS,
    AbilityId.PRANKSTER,
    AbilityId.VENOM_ARMOR
  ],
},
  [SpeciesId.ZORUA]: { 0: [
    AbilityId.DARK_AURA,
    AbilityId.SERENE_GRACE,
    AbilityId.WONDER_GUARD,
    AbilityId.GRIM_NEIGH
  ],
},
  [SpeciesId.MINCCINO]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.NO_GUARD,
    AbilityId.TOUGH_CLAWS,
    AbilityId.SCRAPPY
  ],
},
  [SpeciesId.GOTHITA]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.BIO_PULSE,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.SOLOSIS]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.PRANKSTER,
    AbilityId.BIO_PULSE,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.DUCKLETT]: { 0: [
    AbilityId.CHILLING_NEIGH,
    AbilityId.PROPELLER_TAIL,
    AbilityId.WATER_BUBBLE,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.VANILLITE]: { 0: [
    AbilityId.PARENTAL_BOND,
    AbilityId.STURDY,
    AbilityId.CRYOSYNTHESIS,
    AbilityId.SLUSH_RUSH
  ],
},
  [SpeciesId.DEERLING]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.SCRAPPY,
    AbilityId.ORICHALCUM_PULSE,
    AbilityId.NATURAL_SOUL
  ],
},
  [SpeciesId.EMOLGA]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.LIGHTNING_ROD,
    AbilityId.WIND_RIDER,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.KARRABLAST]: { 0: [
    AbilityId.TRICK_SURGE,
    AbilityId.SHARP_SPEAR,
    AbilityId.FULL_METAL_BODY,
    AbilityId.PRIMORDIAL_SEA
  ],
},
  [SpeciesId.FOONGUS]: { 0: [
    AbilityId.STURDY,
    AbilityId.MYCELIUM_MIGHT,
    AbilityId.PRANKSTER,
    AbilityId.VESSEL_OF_RUIN
  ],
},
  [SpeciesId.FRILLISH]: { 0: [
    AbilityId.STURDY,
    AbilityId.PERISH_BODY,
    AbilityId.SERENE_GRACE,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.ALOMOMOLA]: { 0: [
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.BATTLE_BUNKER,
    AbilityId.EMERGENCY_HEAL
  ],
},
  [SpeciesId.JOLTIK]: { 0: [
    AbilityId.HUSTLE,
    AbilityId.PRANKSTER,
    AbilityId.TERAVOLT,
    AbilityId.HADRON_ENGINE
  ],
},
  [SpeciesId.FERROSEED]: { 0: [
    AbilityId.STURDY,
    AbilityId.ROUGH_SKIN,
    AbilityId.BATTLE_BUNKER,
    AbilityId.PRIMORDIAL_SEA
  ],
},
  [SpeciesId.KLINK]: { 0: [
    AbilityId.PARENTAL_BOND,
    AbilityId.SIMPLE,
    AbilityId.TECHNICIAN,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.TYNAMO]: { 0: [
    AbilityId.QUARK_DRIVE,
    AbilityId.SIMPLE,
    AbilityId.NULLIFY,
    AbilityId.TERAVOLT
  ],
},
  [SpeciesId.ELGYEM]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.SOUL_HEART,
    AbilityId.NULLIFY,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.LITWICK]: { 0: [
    AbilityId.EELEVATE,
    AbilityId.NO_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.CONTRARY
  ],
},
  [SpeciesId.AXEW]: { 0: [
    AbilityId.MOXIE,
    AbilityId.SHARPNESS,
    AbilityId.INTREPID_SWORD,
    AbilityId.SWORD_OF_RUIN
  ],
},
  [SpeciesId.CUBCHOO]: { 0: [
    AbilityId.CHILLING_NEIGH,
    AbilityId.WATER_BUBBLE,
    AbilityId.SNOW_WARNING,
    AbilityId.AQUA_HEART
  ],
},
  [SpeciesId.CRYOGONAL]: { 0: [
    AbilityId.SLUSH_RUSH,
    AbilityId.MIRROR_ARMOR,
    AbilityId.MEGA_SOL,
    AbilityId.CRYOSYNTHESIS
  ],
},
  [SpeciesId.SHELMET]: { 0: [
    AbilityId.BATTLE_FORCE,
    AbilityId.SIMPLE,
    AbilityId.TINTED_LENS,
    AbilityId.SOUL_HEART
  ],
},
  [SpeciesId.STUNFISK]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGNET_PULL,
    AbilityId.SERENE_GRACE,
    AbilityId.NULLIFY
  ],
},
  [SpeciesId.MIENFOO]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.KICK_MASTERY,
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY
  ],
},
  [SpeciesId.DRUDDIGON]: { 0: [
    AbilityId.IRON_BARBS,
    AbilityId.PRANKSTER,
    AbilityId.WEAKNESS_BREAK,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.GOLETT]: { 0: [
    AbilityId.HUSTLE,
    AbilityId.WEAK_ARMOR,
    AbilityId.WHITE_SMOKE,
    AbilityId.TOUGH_CLAWS
  ],
},
  [SpeciesId.PAWNIARD]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.SHARPNESS,
    AbilityId.INTREPID_SWORD,
    AbilityId.SWORD_OF_RUIN
  ],
},
  [SpeciesId.BOUFFALANT]: { 0: [
    AbilityId.ROCK_HEAD,
    AbilityId.NULLIFY,
    AbilityId.TRICK_SURGE,
    AbilityId.SIEGE_ASSAULT
  ],
},
  [SpeciesId.RUFFLET]: { 0: [
    AbilityId.SCRAPPY,
    AbilityId.SIMPLE,
    AbilityId.SPEED_BOOST,
    AbilityId.BEAST_BOOST
  ],
},
  [SpeciesId.VULLABY]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.PRANKSTER,
    AbilityId.BATTLE_BUNKER,
    AbilityId.DAUNTLESS_SHIELD
  ],
},
  [SpeciesId.HEATMOR]: { 0: [
    AbilityId.CONTRARY,
    AbilityId.TURBOBLAZE,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR
  ],
},
  [SpeciesId.DURANT]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.SPEED_BOOST,
    AbilityId.ROCKY_PAYLOAD,
    AbilityId.FLASH_FIRE
  ],
},
  [SpeciesId.DEINO]: { 0: [
    AbilityId.PARENTAL_BOND,
    AbilityId.SPEED_BOOST,
    AbilityId.GRIM_NEIGH,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.LARVESTA]: { 0: [
    AbilityId.SHIELD_DUST,
    AbilityId.SERENE_GRACE,
    AbilityId.SIMPLE,
    AbilityId.PROTOSYNTHESIS
  ],
},
  [SpeciesId.COBALION]: { 0: [
    AbilityId.FULL_METAL_BODY,
    AbilityId.SHARPNESS,
    AbilityId.DAUNTLESS_SHIELD,
    AbilityId.INTREPID_SWORD
  ],
},
  [SpeciesId.TERRAKION]: { 0: [
    AbilityId.STURDY,
    AbilityId.MOXIE,
    AbilityId.SWORD_OF_RUIN,
    AbilityId.INTREPID_SWORD
  ],
},
  [SpeciesId.VIRIZION]: { 0: [
    AbilityId.PROTOSYNTHESIS,
    AbilityId.SHARPNESS,
    AbilityId.SWORD_OF_RUIN,
    AbilityId.INTREPID_SWORD
  ],
},
  [SpeciesId.TORNADUS]: { 0: [
    AbilityId.GALE_WINGS,
    AbilityId.WIND_RIDER,
    AbilityId.SIMPLE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.THUNDURUS]: { 0: [
    AbilityId.LIGHTNING_ROD,
    AbilityId.WIND_RIDER,
    AbilityId.SIMPLE,
    AbilityId.GALVANIZE
  ],
},
  [SpeciesId.RESHIRAM]: { 0: [
    AbilityId.GRIM_NEIGH,
    AbilityId.SPEED_BOOST,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.DROUGHT
  ],
},
  [SpeciesId.ZEKROM]: { 0: [
    AbilityId.CHILLING_NEIGH,
    AbilityId.SPEED_BOOST,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.ELECTRIC_SURGE
  ],
},
  [SpeciesId.LANDORUS]: { 0: [
    AbilityId.DEFIANT,
    AbilityId.WIND_RIDER,
    AbilityId.DESERT_MIRACLE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.KYUREM]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.SPEED_BOOST,
    AbilityId.CRYOSYNTHESIS,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.KELDEO]: { 0: [
    AbilityId.SHARPNESS,
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
    AbilityId.GRIM_NEIGH
  ],
},
  [SpeciesId.MELOETTA]: { 0: [
    AbilityId.PUNK_ROCK,
    AbilityId.MEGA_SOUND,
    AbilityId.NULLIFY,
    AbilityId.WEAKNESS_BREAK
  ],
},
  [SpeciesId.GENESECT]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.FULL_METAL_BODY,
    AbilityId.EELEVATE,
    AbilityId.PROTEAN
  ],
},

  [SpeciesId.CHESPIN]: { 0: [
    AbilityId.IRON_BARBS,
    AbilityId.BATTLE_FORCE,
    AbilityId.IMPREGNABLE,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.FENNEKIN]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.EELEVATE,
    AbilityId.GRIM_NEIGH,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.FROAKIE]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.EELEVATE,
    AbilityId.TECHNICIAN,
    AbilityId.BATTLE_BOND
  ],
},
  [SpeciesId.BUNNELBY]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.RUN_AWAY,
    AbilityId.UNBURDEN,
    AbilityId.NULLIFY
  ],
},
  [SpeciesId.FLETCHLING]: { 0: [
    AbilityId.RECKLESS,
    AbilityId.TURBOBLAZE,
    AbilityId.MAGIC_GUARD,
    AbilityId.ORICHALCUM_PULSE
  ],
},
  [SpeciesId.SCATTERBUG]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.SERENE_GRACE,
    AbilityId.WIND_MASTER,
    AbilityId.GALE_WINGS
  ],
},
  [SpeciesId.LITLEO]: { 0: [
    AbilityId.PROTOSYNTHESIS,
    AbilityId.TINTED_LENS,
    AbilityId.MINDS_EYE,
    AbilityId.EELEVATE
  ],
},
  [SpeciesId.FLABEBE]: { 0: [
    AbilityId.HEALER,
    AbilityId.PRANKSTER,
    AbilityId.MIRACLE_FOG,
    AbilityId.ANGE_AURA
  ],
},
  [SpeciesId.SKIDDO]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.ROCKY_PAYLOAD,
    AbilityId.NATURAL_SOUL,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.PANCHAM]: { 0: [
    AbilityId.SNIPER,
    AbilityId.MOXIE,
    AbilityId.GORILLA_TACTICS,
    AbilityId.UNSEEN_FIST
  ],
},
  [SpeciesId.FURFROU]: { 0: [
    AbilityId.FLUFFY,
    AbilityId.ICE_SCALES,
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER
  ],
},
  [SpeciesId.ESPURR]: { 0: [
    AbilityId.SIEGE_ASSAULT,
    AbilityId.NULLIFY,
    AbilityId.SIMPLE,
    AbilityId.BIO_PULSE
  ],
},
  [SpeciesId.HONEDGE]: { 0: [
    AbilityId.SHARPNESS,
    AbilityId.STURDY,
    AbilityId.PARENTAL_BOND,
    AbilityId.EELEVATE
  ],
},
  [SpeciesId.SPRITZEE]: { 0: [
    AbilityId.SUPERSWEET_SYRUP,
    AbilityId.PRANKSTER,
    AbilityId.TRIAGE,
    AbilityId.EMERGENCY_HEAL
  ],
},
  [SpeciesId.SWIRLIX]: { 0: [
    AbilityId.SUPERSWEET_SYRUP,
    AbilityId.PRANKSTER,
    AbilityId.GLUTTONY,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.INKAY]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.BINACLE]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.SUPER_LUCK,
    AbilityId.PLUVIAFLUX,
    AbilityId.PARENTAL_BOND
  ],
},
  [SpeciesId.SKRELP]: { 0: [
    AbilityId.GRIM_NEIGH,
    AbilityId.MAGIC_GUARD,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.CLAUNCHER]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.PREMIUM_GRADE,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.MOLD_BREAKER
  ],
},
  [SpeciesId.HELIOPTILE]: { 0: [
    AbilityId.MEGA_SOL,
    AbilityId.NULLIFY,
    AbilityId.SAND_STREAM,
    AbilityId.PROTEAN
  ],
},
  [SpeciesId.TYRUNT]: { 0: [
    AbilityId.RECKLESS,
    AbilityId.TOUGH_CLAWS,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.DESERT_MIRACLE
  ],
},
  [SpeciesId.AMAURA]: { 0: [
    AbilityId.STURDY,
    AbilityId.NEUROFORCE,
    AbilityId.CRYOSYNTHESIS,
    AbilityId.BEAST_BOOST
  ],
},
  [SpeciesId.HAWLUCHA]: { 0: [
    AbilityId.HUSTLE,
    AbilityId.MOXIE,
    AbilityId.SCRAPPY,
    AbilityId.BATTLE_FORCE
  ],
},
  [SpeciesId.DEDENNE]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.RIPEN,
    AbilityId.PRANKSTER,
    AbilityId.TERAVOLT
  ],
},
  [SpeciesId.CARBINK]: { 0: [
    AbilityId.SOLID_ROCK,
    AbilityId.IMPREGNABLE,
    AbilityId.BATTLE_BUNKER,
    AbilityId.TRICK_SURGE
  ],
},
  [SpeciesId.GOOMY]: { 0: [
    AbilityId.STURDY,
    AbilityId.POISON_HEAL,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.HISUI_SLIGGOO]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGIC_GUARD,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.HISUI_GOODRA]: { 0: [
    AbilityId.STURDY,
    AbilityId.MAGIC_GUARD,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.KLEFKI]: { 0: [
    AbilityId.LEVITATE,
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.PHANTUMP]: { 0: [
    AbilityId.PHYTONCIDE,
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.WONDER_GUARD
  ],
},
  [SpeciesId.PUMPKABOO]: { 0: [
    AbilityId.HONEY_GATHER,
    AbilityId.WELL_BAKED_BODY,
    AbilityId.ORICHALCUM_PULSE,
    AbilityId.WONDER_GUARD
  ],
},
  [SpeciesId.BERGMITE]: { 0: [
    AbilityId.ICE_SCALES,
    AbilityId.CRYOSYNTHESIS,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE
  ],
},
  [SpeciesId.NOIBAT]: { 0: [
    AbilityId.PUNK_ROCK,
    AbilityId.AERILATE,
    AbilityId.PRANKSTER,
    AbilityId.SOUL_HEART
  ],
},
  [SpeciesId.XERNEAS]: { 0: [
    AbilityId.PIXILATE,
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.MIRACLE_FOG
  ],
},
  [SpeciesId.YVELTAL]: { 0: [
    AbilityId.SINISTERIZE,
    AbilityId.BEAST_BOOST,
    AbilityId.TRIAGE,
    AbilityId.DELTA_STREAM
  ],
},
  [SpeciesId.ZYGARDE]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.HUGE_POWER
  ],
},
  [SpeciesId.DIANCIE]: { 0: [
    AbilityId.SERENE_GRACE,
    AbilityId.DESERT_MIRACLE,
    AbilityId.MIRACLE_FOG,
    AbilityId.EELEVATE
  ],
},
  [SpeciesId.HOOPA]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.PSYCHIC_SURGE
  ],
},
  [SpeciesId.VOLCANION]: { 0: [
    AbilityId.STORM_DRAIN,
    AbilityId.STEAM_ENGINE,
    AbilityId.SERENE_GRACE,
    AbilityId.WEAKNESS_BREAK
  ],
},
  [SpeciesId.ETERNAL_FLOETTE]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.INHALE,
    AbilityId.MOLD_BREAKER,
    AbilityId.SOUL_HEART
  ],
},

  [SpeciesId.ROWLET]: { 0: [
    AbilityId.BOW_MASTER,
    AbilityId.NATURAL_SOUL,
    AbilityId.BEAST_BOOST,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.LITTEN]: { 0: [
    AbilityId.INHALE,
    AbilityId.TOUGH_CLAWS,
    AbilityId.STURDY,
    AbilityId.BATTLE_BOND,
  ],
  },
  [SpeciesId.POPPLIO]: { 0: [
    AbilityId.PUNK_ROCK,
    AbilityId.ICE_SCALES,
    AbilityId.SPEED_BOOST,
    AbilityId.SOUL_HEART,
  ],
  },
  [SpeciesId.PIKIPEK]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.AERILATE,
    AbilityId.NO_GUARD,
    AbilityId.TOUGH_BEAK,
  ],
  },
  [SpeciesId.YUNGOOS]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.SCRAPPY,
    AbilityId.NO_GUARD,
    AbilityId.TRICK_SURGE,
  ],
  },
  [SpeciesId.GRUBBIN]: { 0: [
    AbilityId.INHALE,
    AbilityId.SPEED_BOOST,
    AbilityId.QUARK_DRIVE,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.CRABRAWLER]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.POWERFUL_HAMMER,
    AbilityId.SCRAPPY,
    AbilityId.SIEGE_ASSAULT,
  ],
  },
  [SpeciesId.ORICORIO]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.GALE_WINGS,
    AbilityId.PRANKSTER,
    AbilityId.SERENE_GRACE,
  ],
  },
  [SpeciesId.CUTIEFLY]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.HEALER,
    AbilityId.PRANKSTER,
    AbilityId.EMERGENCY_HEAL,
  ],
  },
  [SpeciesId.ROCKRUFF]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.STURDY,
    AbilityId.DESERT_MIRACLE,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.WISHIWASHI]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.MULTISCALE,
    AbilityId.BEAST_BOOST,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.MAREANIE]: { 0: [
    AbilityId.TOXIC_DEBRIS,
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.POISON_PUPPETEER,
  ],
  },
  [SpeciesId.MUDBRAY]: { 0: [
    AbilityId.MOXIE,
    AbilityId.STURDY,
    AbilityId.SPEED_BOOST,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.DEWPIDER]: { 0: [
    AbilityId.TINTED_LENS,
    AbilityId.INHALE,
    AbilityId.COMPOUND_EYES,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.FOMANTIS]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.INHALE,
    AbilityId.NATURAL_SOUL,
    AbilityId.MEGA_SOL,
  ],
  },
  [SpeciesId.MORELULL]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.MYCELIUM_MIGHT,
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.PRIMORDIAL_SEA,
  ],
  },
  [SpeciesId.SALANDIT]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.NEUTRALIZING_GAS,
    AbilityId.MERCILESS,
    AbilityId.POISON_PUPPETEER,
  ],
  },
  [SpeciesId.STUFFUL]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.STURDY,
    AbilityId.FLASH_FIRE,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.BOUNSWEET]: { 0: [
    AbilityId.KICK_MASTERY,
    AbilityId.CUTE_CHARM,
    AbilityId.SPEED_BOOST,
    AbilityId.NATURAL_SOUL,
  ],
  },
  [SpeciesId.COMFEY]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.SWEET_VEIL,
    AbilityId.HEALER,
    AbilityId.EMERGENCY_HEAL,
  ],
  },
  [SpeciesId.ORANGURU]: { 0: [
    AbilityId.POWER_SPOT,
    AbilityId.PRANKSTER,
    AbilityId.HEALER,
    AbilityId.EMERGENCY_HEAL,
  ],
  },
  [SpeciesId.PASSIMIAN]: { 0: [
    AbilityId.THROW_MASTER,
    AbilityId.SCRAPPY,
    AbilityId.SPEED_BOOST,
    AbilityId.LIBERO,
  ],
  },
  [SpeciesId.WIMPOD]: { 0: [
    AbilityId.AQUA_HEART,
    AbilityId.INHALE,
    AbilityId.MULTISCALE,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.SANDYGAST]: { 0: [
    AbilityId.ARENA_TRAP,
    AbilityId.WONDER_GUARD,
    AbilityId.WATER_ABSORB,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.PYUKUMUKU]: { 0: [
    AbilityId.STURDY,
    AbilityId.REGENERATOR,
    AbilityId.EARTH_EATER,
    AbilityId.AFTERMATH,
  ],
  },
  [SpeciesId.TYPE_NULL]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.NULLIFY,
    AbilityId.SPEED_BOOST,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.MINIOR]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.MAGIC_GUARD,
    AbilityId.UNBURDEN,
  ],
  },
  [SpeciesId.KOMALA]: { 0: [
    AbilityId.LUCID_DREAM,
    AbilityId.QUICK_FEET,
    AbilityId.NULLIFY,
    AbilityId.GUTS,
  ],
  },
  [SpeciesId.TURTONATOR]: { 0: [
    AbilityId.AFTERMATH,
    AbilityId.ANGER_SHELL,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE,
  ],
  },
  [SpeciesId.TOGEDEMARU]: { 0: [
    AbilityId.ROUGH_SKIN,
    AbilityId.STATIC,
    AbilityId.MOTOR_DRIVE,
    AbilityId.VOLT_ABSORB,
  ],
  },
  [SpeciesId.MIMIKYU]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.INHALE,
    AbilityId.WONDER_GUARD,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.BRUXISH]: { 0: [
    AbilityId.ILLUSION,
    AbilityId.BATTLE_FORCE,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.WATER_BUBBLE,
  ],
  },
  [SpeciesId.DRAMPA]: { 0: [
    AbilityId.TRICK_SURGE,
    AbilityId.SHEER_FORCE,
    AbilityId.PLUVIAFLUX,
    AbilityId.MEGA_SOL,
  ],
  },
  [SpeciesId.DHELMISE]: { 0: [
    AbilityId.POWERFUL_HAMMER,
    AbilityId.NATURAL_SOUL,
    AbilityId.PRIMORDIAL_SEA,
    AbilityId.WATER_BUBBLE,
  ],
  },
  [SpeciesId.JANGMO_O]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.PUNK_ROCK,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR,
  ],
  },
  [SpeciesId.TAPU_KOKO]: { 0: [
    AbilityId.TRANSISTOR,
    AbilityId.QUARK_DRIVE,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.TAPU_LELE]: { 0: [
    AbilityId.PIXILATE,
    AbilityId.COMPOUND_EYES,
    AbilityId.NULLIFY,
    AbilityId.NEURO_CHARGE,
  ],
  },
  [SpeciesId.TAPU_BULU]: { 0: [
    AbilityId.SIEGE_ASSAULT,
    AbilityId.MOLD_BREAKER,
    AbilityId.INHALE,
    AbilityId.PHYTONCIDE,
  ],
  },
  [SpeciesId.TAPU_FINI]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.UNSEEN_FORCE,
    AbilityId.WONDER_GUARD,
    AbilityId.IMPREGNABLE,
  ],
  },
  [SpeciesId.COSMOG]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.MAGIC_GUARD,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.PSYCHIC_SURGE,
  ],
  },
  [SpeciesId.NIHILEGO]: { 0: [
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.SIMPLE,
    AbilityId.POISON_PUPPETEER,
    AbilityId.MINERALIZE,
  ],
  },
  [SpeciesId.BUZZWOLE]: { 0: [
    AbilityId.SCRAPPY,
    AbilityId.STURDY,
    AbilityId.INHALE,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.PHEROMOSA]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.MOLD_BREAKER,
    AbilityId.ADAPTABILITY,
  ],
  },
  [SpeciesId.XURKITREE]: { 0: [
    AbilityId.TERAVOLT,
    AbilityId.SIMPLE,
    AbilityId.NULLIFY,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.CELESTEELA]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.WONDER_GUARD,
  ],
  },
  [SpeciesId.KARTANA]: { 0: [
    AbilityId.SHARPNESS,
    AbilityId.TECHNICIAN,
    AbilityId.SIMPLE,
    AbilityId.INTREPID_SWORD,
  ],
  },
  [SpeciesId.GUZZLORD]: { 0: [
    AbilityId.INHALE,
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.NECROZMA]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.NULLIFY,
    AbilityId.STURDY,
    AbilityId.PSYCHIC_SURGE,
  ],
  },
  [SpeciesId.MAGEARNA]: { 0: [
    AbilityId.PREMIUM_GRADE,
    AbilityId.BEADS_OF_RUIN,
    AbilityId.SIMPLE,
    AbilityId.MAGIC_GUARD,
  ],
  },
  [SpeciesId.MARSHADOW]: { 0: [
    AbilityId.SKILL_LINK,
    AbilityId.SNIPER,
    AbilityId.MOLD_BREAKER,
    AbilityId.UNSEEN_FIST,
  ],
  },
  [SpeciesId.POIPOLE]: { 0: [
    AbilityId.TINTED_LENS,
    AbilityId.SPEED_BOOST,
    AbilityId.SIMPLE,
    AbilityId.NULLIFY,
  ],
  },
  [SpeciesId.STAKATAKA]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.PARENTAL_BOND,
    AbilityId.IMPREGNABLE,
  ],
  },
  [SpeciesId.BLACEPHALON]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.TURBOBLAZE,
    AbilityId.BEADS_OF_RUIN,
    AbilityId.MAGIC_GUARD,
  ],
  },
  [SpeciesId.ZERAORA]: { 0: [
    AbilityId.TERAVOLT,
    AbilityId.UNSEEN_FIST,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.MELTAN]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.MOLD_BREAKER,
    AbilityId.TRICK_SURGE,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.ALOLA_RATTATA]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.CHEEK_POUCH,
    AbilityId.INHALE,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.ALOLA_SANDSHREW]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.STURDY,
    AbilityId.HUGE_POWER,
    AbilityId.SNOW_WARNING,
  ],
  },
  [SpeciesId.ALOLA_VULPIX]: { 0: [
    AbilityId.SOUL_HEART,
    AbilityId.REFRIGERATE,
    AbilityId.SLUSH_RUSH,
    AbilityId.CRYOSYNTHESIS,
  ],
  },
  [SpeciesId.ALOLA_DIGLETT]: { 0: [
    AbilityId.ARENA_TRAP,
    AbilityId.IRON_BARBS,
    AbilityId.STURDY,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.ALOLA_MEOWTH]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.GRIM_NEIGH,
    AbilityId.PRANKSTER,
    AbilityId.SCHOLAR,
  ],
  },
  [SpeciesId.ALOLA_GEODUDE]: { 0: [
    AbilityId.ELECTROMORPHOSIS,
    AbilityId.ELECTRIC_SURGE,
    AbilityId.EARTH_EATER,
    AbilityId.TERAVOLT,
  ],
  },
  [SpeciesId.ALOLA_GRIMER]: { 0: [
    AbilityId.STURDY,
    AbilityId.EARTH_EATER,
    AbilityId.PRANKSTER,
    AbilityId.TOXIC_DEBRIS,
  ],
  },
  [SpeciesId.BATTLE_BOND_GRENINJA]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.TECHNICIAN,
    AbilityId.SIMPLE,
    AbilityId.MOLD_BREAKER,
  ],
  },

  [SpeciesId.GROOKEY]: { 0: [
    AbilityId.INHALE,
    AbilityId.PUNK_ROCK,
    AbilityId.PHYTONCIDE,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.SCORBUNNY]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.NO_GUARD,
    AbilityId.SHEER_FORCE,
    AbilityId.SPEED_BOOST,
  ],
  },
  [SpeciesId.SOBBLE]: { 0: [
    AbilityId.BATTLE_BOND,
    AbilityId.PROPELLER_TAIL,
    AbilityId.SUPER_LUCK,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.SKWOVET]: { 0: [
    AbilityId.HARVEST,
    AbilityId.FILTER,
    AbilityId.BATTLE_BUNKER,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.ROOKIDEE]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.DAUNTLESS_SHIELD,
    AbilityId.IMPREGNABLE,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.BLIPBUG]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.HUSTLE,
    AbilityId.NEURO_CHARGE,
    AbilityId.SHIELD_DUST,
  ],
  },
  [SpeciesId.NICKIT]: { 0: [
    AbilityId.PICKUP,
    AbilityId.PRANKSTER,
    AbilityId.MAGICIAN,
    AbilityId.SUPER_LUCK,
  ],
  },
  [SpeciesId.GOSSIFLEUR]: { 0: [
    AbilityId.WIND_RIDER,
    AbilityId.FUR_COAT,
    AbilityId.PRANKSTER,
    AbilityId.EMERGENCY_HEAL,
  ],
  },
  [SpeciesId.WOOLOO]: { 0: [
    AbilityId.THICK_FAT,
    AbilityId.FUR_COAT,
    AbilityId.SIMPLE,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.CHEWTLE]: { 0: [
    AbilityId.STURDY,
    AbilityId.ADAPTABILITY,
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
  ],
  },
  [SpeciesId.YAMPER]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY,
    AbilityId.HUGE_POWER,
    AbilityId.SCHOLAR,
  ],
  },
  [SpeciesId.ROLYCOLY]: { 0: [
    AbilityId.STURDY,
    AbilityId.STORM_DRAIN,
    AbilityId.EARTH_EATER,
    AbilityId.TRICK_SURGE,
  ],
  },
  [SpeciesId.APPLIN]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SWEET_VEIL,
    AbilityId.WEAK_ARMOR,
  ],
  },
  [SpeciesId.FLAPPLE]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SWEET_VEIL,
    AbilityId.NO_GUARD,
  ],
  },
  [SpeciesId.APPLETUN]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SWEET_VEIL,
    AbilityId.EMERGENCY_HEAL,
  ],
  },
  [SpeciesId.DIPPLIN]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SWEET_VEIL,
    AbilityId.BATTLE_BUNKER,
  ],
  },
  [SpeciesId.HYDRAPPLE]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SWEET_VEIL,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.SILICOBRA]: { 0: [
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.SAND_RUSH,
    AbilityId.PSAMMOSYNTHESIS,
  ],
  },
  [SpeciesId.CRAMORANT]: { 0: [
    AbilityId.STURDY,
    AbilityId.PROPELLER_TAIL,
    AbilityId.SPICY_SPRAY,
    AbilityId.INNARDS_OUT,
  ],
  },
  [SpeciesId.ARROKUDA]: { 0: [
    AbilityId.TINTED_LENS,
    AbilityId.WATER_BUBBLE,
    AbilityId.MOLD_BREAKER,
    AbilityId.AQUA_HEART,
  ],
  },
  [SpeciesId.TOXEL]: { 0: [
    AbilityId.MEGA_SOUND,
    AbilityId.EELEVATE,
    AbilityId.NULLIFY,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.SIZZLIPEDE]: { 0: [
    AbilityId.STEAM_ENGINE,
    AbilityId.SIMPLE,
    AbilityId.INHALE,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.CLOBBOPUS]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.SKILL_LINK,
    AbilityId.ADAPTABILITY,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.SINISTEA]: { 0: [
    AbilityId.HOSPITALITY,
    AbilityId.NULLIFY,
    AbilityId.PRANKSTER,
    AbilityId.VESSEL_OF_RUIN,
  ],
  },
  [SpeciesId.HATENNA]: { 0: [
    AbilityId.UNSEEN_FORCE,
    AbilityId.NEURO_CHARGE,
    AbilityId.MAGIC_SURGE,
    AbilityId.BEAST_BOOST,
  ],
  },
  [SpeciesId.IMPIDIMP]: { 0: [
    AbilityId.STURDY,
    AbilityId.WONDER_SURGE,
    AbilityId.IMPREGNABLE,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.MILCERY]: { 0: [
    AbilityId.EMERGENCY_HEAL,
    AbilityId.SWEET_VEIL,
    AbilityId.HOSPITALITY,
    AbilityId.UNSEEN_FORCE,
  ],
  },
  [SpeciesId.FALINKS]: { 0: [
    AbilityId.PARENTAL_BOND,
    AbilityId.SIMPLE,
    AbilityId.SPEED_BOOST,
    AbilityId.BATTLE_FORCE,
  ],
  },
  [SpeciesId.PINCURCHIN]: { 0: [
    AbilityId.QUARK_DRIVE,
    AbilityId.MOTOR_DRIVE,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.SNOM]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.COMPOUND_EYES,
    AbilityId.TUNDRA_SPIRIT,
  ],
  },
  [SpeciesId.STONJOURNER]: { 0: [
    AbilityId.STURDY,
    AbilityId.BATTERY,
    AbilityId.HOSPITALITY,
    AbilityId.TRICK_SURGE,
  ],
  },
  [SpeciesId.EISCUE]: { 0: [
    AbilityId.STURDY,
    AbilityId.ICE_SCALES,
    AbilityId.SNOW_WARNING,
    AbilityId.IMPREGNABLE,
  ],
  },
  [SpeciesId.INDEEDEE]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.HOSPITALITY,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.NEURO_CHARGE,
  ],
  },
  [SpeciesId.MORPEKO]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.SIMPLE,
    AbilityId.MOODY,
    AbilityId.MEGA_WHEEL,
  ],
  },
  [SpeciesId.CUFANT]: { 0: [
    AbilityId.STEELY_SPIRIT,
    AbilityId.EARTH_EATER,
    AbilityId.STAMINA,
    AbilityId.FULL_METAL_BODY,
  ],
  },
  [SpeciesId.DRACOZOLT]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.NULLIFY,
    AbilityId.TOUGH_BEAK,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.ARCTOZOLT]: { 0: [
    AbilityId.ICE_SCALES,
    AbilityId.NULLIFY,
    AbilityId.TOUGH_BEAK,
    AbilityId.SNOW_WARNING,
  ],
  },
  [SpeciesId.DRACOVISH]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.NULLIFY,
    AbilityId.TOUGH_CLAWS,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.ARCTOVISH]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.WATER_BUBBLE,
    AbilityId.STRONG_JAW,
    AbilityId.AQUA_HEART,
  ],
  },
  [SpeciesId.DURALUDON]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.SIMPLE,
    AbilityId.IMPREGNABLE,
    AbilityId.PRIMORDIAL_SEA,
  ],
  },
  [SpeciesId.DREEPY]: { 0: [
    AbilityId.PARENTAL_BOND,
    AbilityId.TECHNICIAN,
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.ZACIAN]: { 0: [
    AbilityId.SHARPNESS,
    AbilityId.SIMPLE,
    AbilityId.SWORD_OF_RUIN,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.ZAMAZENTA]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.BATTLE_BUNKER,
    AbilityId.IMPREGNABLE,
  ],
  },
  [SpeciesId.ETERNATUS]: { 0: [
    AbilityId.STURDY,
    AbilityId.SIMPLE,
    AbilityId.MAGIC_GUARD,
    AbilityId.NULLIFY,
  ],
  },
  [SpeciesId.KUBFU]: { 0: [
    AbilityId.SNIPER,
    AbilityId.TOUGH_CLAWS,
    AbilityId.NULLIFY,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.ZARUDE]: { 0: [
    AbilityId.PHYTONCIDE,
    AbilityId.PROTOSYNTHESIS,
    AbilityId.UNBURDEN,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.REGIELEKI]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.WEAKNESS_BREAK,
    AbilityId.HADRON_ENGINE,
    AbilityId.TERAVOLT,
  ],
  },
  [SpeciesId.REGIDRAGO]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.STURDY,
    AbilityId.MULTISCALE,
    AbilityId.BEAST_BOOST,
  ],
  },
  [SpeciesId.GLASTRIER]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.MOLD_BREAKER,
    AbilityId.TRICK_SURGE,
  ],
  },
  [SpeciesId.SPECTRIER]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY,
    AbilityId.SPEED_BOOST,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.CALYREX]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY,
    AbilityId.GRASSY_SURGE,
    AbilityId.PSYCHIC_SURGE,
  ],
  1: [
    AbilityId.STURDY,
    AbilityId.PARENTAL_BOND,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.TRICK_SURGE,
  ],
  2: [
    AbilityId.SPEED_BOOST,
    AbilityId.PARENTAL_BOND,
    AbilityId.NULLIFY,
    AbilityId.BIO_PULSE,
  ],
},
  [SpeciesId.ENAMORUS]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.PRANKSTER,
    AbilityId.STURDY,
    AbilityId.TRICK_SURGE,
  ],
  },
  [SpeciesId.GALAR_MEOWTH]: { 0: [
    AbilityId.SHARPNESS,
    AbilityId.INHALE,
    AbilityId.STEELIZE,
    AbilityId.SPEED_BOOST,
  ],
  },
  [SpeciesId.GALAR_PONYTA]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.AROMA_VEIL,
    AbilityId.UNSEEN_FORCE,
    AbilityId.CHILLING_NEIGH,
  ],
  },
  [SpeciesId.GALAR_SLOWPOKE]: { 0: [
    AbilityId.UNAWARE,
    AbilityId.EMERGENCY_HEAL,
    AbilityId.NULLIFY,
    AbilityId.TRICK_SURGE,
  ],
  },
  [SpeciesId.GALAR_FARFETCHD]: { 0: [
    AbilityId.SHARP_SPEAR,
    AbilityId.INTREPID_SWORD,
    AbilityId.NERVOUS_MIND,
    AbilityId.BATTLE_FORCE,
  ],
  },
  [SpeciesId.GALAR_ARTICUNO]: { 0: [
    AbilityId.WEAKNESS_BREAK,
    AbilityId.TINTED_LENS,
    AbilityId.SERENE_GRACE,
    AbilityId.SIMPLE,
  ],
  },
  [SpeciesId.GALAR_ZAPDOS]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.SCRAPPY,
    AbilityId.SHEER_FORCE,
    AbilityId.SIMPLE,
  ],
  },
  [SpeciesId.GALAR_MOLTRES]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.DARK_AURA,
    AbilityId.SERENE_GRACE,
    AbilityId.SIMPLE,
  ],
  },
  [SpeciesId.GALAR_CORSOLA]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.MAGIC_GUARD,
    AbilityId.SOUL_HEART,
    AbilityId.WONDER_GUARD,
  ],
  },
  [SpeciesId.GALAR_ZIGZAGOON]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.COMATOSE,
    AbilityId.SIMPLE,
    AbilityId.POISON_HEAL,
  ],
  },
  [SpeciesId.GALAR_DARUMAKA]: { 0: [
    AbilityId.CHILLING_NEIGH,
    AbilityId.STURDY,
    AbilityId.SIEGE_ASSAULT,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.GALAR_YAMASK]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.STURDY,
    AbilityId.WONDER_GUARD,
    AbilityId.TABLETS_OF_RUIN,
  ],
  },
  [SpeciesId.GALAR_STUNFISK]: { 0: [
    AbilityId.ARENA_TRAP,
    AbilityId.ADAPTABILITY,
    AbilityId.STRONG_JAW,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.HISUI_GROWLITHE]: { 0: [
    AbilityId.RECKLESS,
    AbilityId.STURDY,
    AbilityId.WHITE_SMOKE,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.HISUI_VOLTORB]: { 0: [
    AbilityId.MOTOR_DRIVE,
    AbilityId.NATURALIZE,
    AbilityId.MAGIC_GUARD,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.HISUI_QWILFISH]: { 0: [
    AbilityId.TOXIC_DEBRIS,
    AbilityId.POISON_PUPPETEER,
    AbilityId.VENOM_ARMOR,
    AbilityId.AQUA_HEART,
  ],
  },
  [SpeciesId.HISUI_SNEASEL]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.SERENE_GRACE,
    AbilityId.TOXIC_CHAIN,
    AbilityId.WEAKNESS_BREAK,
  ],
  },
  [SpeciesId.HISUI_BASCULIN]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.SUPREME_OVERLORD,
    AbilityId.NULLIFY,
    AbilityId.AQUA_HEART,
  ],
  },
  [SpeciesId.HISUI_ZORUA]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.SERENE_GRACE,
    AbilityId.WONDER_GUARD,
    AbilityId.BEAST_BOOST,
  ],
  },

  [SpeciesId.SPRIGATITO]: { 0: [
    AbilityId.SNIPER,
    AbilityId.ADAPTABILITY,
    AbilityId.SPEED_BOOST,
    AbilityId.INFILTRATOR,
  ],
  },
  [SpeciesId.FUECOCO]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.PUNK_ROCK,
    AbilityId.MAGIC_GUARD,
  ],
  },
  [SpeciesId.QUAXLY]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.SPEED_BOOST,
    AbilityId.DANCER,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.LECHONK]: { 0: [
    AbilityId.SUPERSWEET_SYRUP,
    AbilityId.MAGIC_GUARD,
    AbilityId.RIPEN,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.TAROUNTULA]: { 0: [
    AbilityId.ARENA_TRAP,
    AbilityId.NO_GUARD,
    AbilityId.COMPOUND_EYES,
    AbilityId.DAZZLING,
  ],
  },
  [SpeciesId.NYMBLE]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.MOXIE,
    AbilityId.RECKLESS,
    AbilityId.TOUGH_CLAWS,
  ],
  },
  [SpeciesId.PAWMI]: { 0: [
    AbilityId.ELECTRIC_SURGE,
    AbilityId.SPEED_BOOST,
    AbilityId.UNBURDEN,
    AbilityId.TOUGH_CLAWS,
  ],
  },
  [SpeciesId.TANDEMAUS]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.NULLIFY,
    AbilityId.SKILL_LINK,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.FIDOUGH]: { 0: [
    AbilityId.STORM_DRAIN,
    AbilityId.LIGHTNING_ROD,
    AbilityId.RUN_AWAY,
    AbilityId.FLUFFY,
  ],
  },
  [SpeciesId.SMOLIV]: { 0: [
    AbilityId.PHYTONCIDE,
    AbilityId.TRIAGE,
    AbilityId.PRANKSTER,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.SQUAWKABILLY]: { 0: [
    AbilityId.ADAPTABILITY,
    AbilityId.COMATOSE,
    AbilityId.NO_GUARD,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.NACLI]: { 0: [
    AbilityId.SOLID_ROCK,
    AbilityId.MAGIC_GUARD,
    AbilityId.DESERT_MIRACLE,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.CHARCADET]: { 0: [
    AbilityId.BEAST_BOOST,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.SHARPNESS,
    AbilityId.NULLIFY,
  ],
  },
  [SpeciesId.TADBULB]: { 0: [
    AbilityId.STURDY,
    AbilityId.SERENE_GRACE,
    AbilityId.FILTER,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.WATTREL]: { 0: [
    AbilityId.LIGHTNING_ROD,
    AbilityId.WIND_RIDER,
    AbilityId.SPEED_BOOST,
    AbilityId.NULLIFY,
  ],
  },
  [SpeciesId.MASCHIFF]: { 0: [
    AbilityId.DEFIANT,
    AbilityId.STRONG_JAW,
    AbilityId.STALWART,
    AbilityId.UNNERVE,
  ],
  },
  [SpeciesId.SHROODLE]: { 0: [
    AbilityId.CORROSION,
    AbilityId.COMPOUND_EYES,
    AbilityId.TOXIC_CHAIN,
    AbilityId.POISON_PUPPETEER,
  ],
  },
  [SpeciesId.BRAMBLIN]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.PERISH_BODY,
    AbilityId.SPEED_BOOST,
    AbilityId.WONDER_GUARD,
  ],
  },
  [SpeciesId.TOEDSCOOL]: { 0: [
    AbilityId.REGENERATOR,
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
  ],
  },
  [SpeciesId.KLAWF]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.STURDY,
    AbilityId.CLEAR_BODY,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.CAPSAKID]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.MEGA_SOL,
    AbilityId.CONTRARY,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.RELLOR]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.BEADS_OF_RUIN,
    AbilityId.WONDER_GUARD,
    AbilityId.BIO_PULSE,
  ],
  },
  [SpeciesId.FLITTLE]: { 0: [
    AbilityId.RUN_AWAY,
    AbilityId.NULLIFY,
    AbilityId.SOUL_HEART,
    AbilityId.BIO_PULSE,
  ],
  },
  [SpeciesId.TINKATINK]: { 0: [
    AbilityId.UNAWARE,
    AbilityId.FULL_METAL_BODY,
    AbilityId.POWERFUL_HAMMER,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.WIGLETT]: { 0: [
    AbilityId.PROPELLER_TAIL,
    AbilityId.DESERT_MIRACLE,
    AbilityId.AQUA_HEART,
    AbilityId.WATER_BUBBLE,
  ],
  },
  [SpeciesId.BOMBIRDIER]: { 0: [
    AbilityId.STURDY,
    AbilityId.UNBURDEN,
    AbilityId.SPEED_BOOST,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.FINIZEN]: { 0: [
    AbilityId.WATER_BUBBLE,
    AbilityId.AQUA_HEART,
    AbilityId.SPEED_BOOST,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.VAROOM]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.STURDY,
    AbilityId.SPEED_BOOST,
    AbilityId.FULL_METAL_BODY,
  ],
  },
  [SpeciesId.CYCLIZAR]: { 0: [
    AbilityId.TERAFORM_ZERO,
    AbilityId.ADAPTABILITY,
    AbilityId.SPEED_BOOST,
    AbilityId.PROTEAN,
  ],
  },
  [SpeciesId.ORTHWORM]: { 0: [
    AbilityId.STURDY,
    AbilityId.FLASH_FIRE,
    AbilityId.WATER_ABSORB,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.GLIMMET]: { 0: [
    AbilityId.CLEAR_BODY,
    AbilityId.CORROSION,
    AbilityId.STURDY,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.GREAVARD]: { 0: [
    AbilityId.PERISH_BODY,
    AbilityId.SUPREME_OVERLORD,
    AbilityId.TABLETS_OF_RUIN,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.FLAMIGO]: { 0: [
    AbilityId.MOXIE,
    AbilityId.SIMPLE,
    AbilityId.WATER_BUBBLE,
    AbilityId.MOLD_BREAKER,
  ],
  },
  [SpeciesId.CETODDLE]: { 0: [
    AbilityId.WATER_ABSORB,
    AbilityId.CHILLING_NEIGH,
    AbilityId.WATER_ABSORB,
    AbilityId.SNOW_WARNING,
  ],
  },
  [SpeciesId.VELUZA]: { 0: [
    AbilityId.SIMPLE,
    AbilityId.AQUA_HEART,
    AbilityId.PSYCHIC_SURGE,
    AbilityId.INTREPID_SWORD,
  ],
  },
  [SpeciesId.DONDOZO]: { 0: [
    AbilityId.MULTISCALE,
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.TATSUGIRI]: { 0: [
    AbilityId.AQUA_HEART,
    AbilityId.HOSPITALITY,
    AbilityId.SYMBIOSIS,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.GREAT_TUSK]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.STURDY,
    AbilityId.NULLIFY,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.SCREAM_TAIL]: { 0: [
    AbilityId.SCHOLAR,
    AbilityId.HUGE_POWER,
    AbilityId.PRANKSTER,
    AbilityId.STURDY,
  ],
  },
  [SpeciesId.BRUTE_BONNET]: { 0: [
    AbilityId.VESSEL_OF_RUIN,
    AbilityId.REGENERATOR,
    AbilityId.MYCELIUM_MIGHT,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.FLUTTER_MANE]: { 0: [
    AbilityId.FLUFFY,
    AbilityId.MOLD_BREAKER,
    AbilityId.PRANKSTER,
    AbilityId.BEADS_OF_RUIN,
  ],
  },
  [SpeciesId.SLITHER_WING]: { 0: [
    AbilityId.SHIELD_DUST,
    AbilityId.TOUGH_CLAWS,
    AbilityId.SCRAPPY,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.SANDY_SHOCKS]: { 0: [
    AbilityId.STURDY,
    AbilityId.DESOLATE_LAND,
    AbilityId.NULLIFY,
    AbilityId.PARENTAL_BOND,
  ],
  },
  [SpeciesId.IRON_TREADS]: { 0: [
    AbilityId.STURDY,
    AbilityId.DESERT_MIRACLE,
    AbilityId.SPEED_BOOST,
    AbilityId.ELECTRIC_SURGE,
  ],
  },
  [SpeciesId.IRON_BUNDLE]: { 0: [
    AbilityId.MOLD_BREAKER,
    AbilityId.TUNDRA_SPIRIT,
    AbilityId.NO_GUARD,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.IRON_HANDS]: { 0: [
    AbilityId.TRICK_SURGE,
    AbilityId.SHEER_FORCE,
    AbilityId.STURDY,
    AbilityId.NULLIFY,
  ],
  },
  [SpeciesId.IRON_JUGULIS]: { 0: [
    AbilityId.NO_GUARD,
    AbilityId.DELTA_STREAM,
    AbilityId.MOLD_BREAKER,
    AbilityId.AERILATE,
  ],
  },
  [SpeciesId.IRON_MOTH]: { 0: [
    AbilityId.NEUROFORCE,
    AbilityId.NULLIFY,
    AbilityId.TURBOBLAZE,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.IRON_THORNS]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.DESERT_MIRACLE,
    AbilityId.ELECTRIC_SURGE,
    AbilityId.TERAVOLT,
  ],
  },
  [SpeciesId.FRIGIBAX]: { 0: [
    AbilityId.INTREPID_SWORD,
    AbilityId.SHARPNESS,
    AbilityId.NULLIFY,
    AbilityId.SNOW_WARNING,
  ],
  },
  [SpeciesId.GIMMIGHOUL]: { 0: [
    AbilityId.PRANKSTER,
    AbilityId.MOLD_BREAKER,
    AbilityId.SHIELD_DUST,
    AbilityId.CONTRARY,
  ],
  },
  [SpeciesId.WO_CHIEN]: { 0: [
    AbilityId.SHADOW_SHIELD,
    AbilityId.UNAWARE,
    AbilityId.STURDY,
    AbilityId.VESSEL_OF_RUIN,
  ],
  },
  [SpeciesId.CHIEN_PAO]: { 0: [
    AbilityId.INTREPID_SWORD,
    AbilityId.SHARPNESS,
    AbilityId.MOLD_BREAKER,
    AbilityId.CHILLING_NEIGH,
  ],
  },
  [SpeciesId.TING_LU]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.UNAWARE,
    AbilityId.TABLETS_OF_RUIN,
  ],
  },
  [SpeciesId.CHI_YU]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.TURBOBLAZE,
    AbilityId.MEGA_SOL,
    AbilityId.GRIM_NEIGH,
  ],
  },
  [SpeciesId.ROARING_MOON]: { 0: [
    AbilityId.MULTISCALE,
    AbilityId.TURBOBLAZE,
    AbilityId.NULLIFY,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.IRON_VALIANT]: { 0: [
    AbilityId.PROTEAN,
    AbilityId.TERAVOLT,
    AbilityId.PRANKSTER,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.KORAIDON]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.SPEED_BOOST,
    AbilityId.TURBOBLAZE,
    AbilityId.PROTOSYNTHESIS,
  ],
  },
  [SpeciesId.MIRAIDON]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.SPEED_BOOST,
    AbilityId.TERAVOLT,
    AbilityId.QUARK_DRIVE,
  ],
  },
  [SpeciesId.WALKING_WAKE]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.WATER_BUBBLE,
    AbilityId.AQUA_HEART,
    AbilityId.DROUGHT,
  ],
  },
  [SpeciesId.IRON_LEAVES]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.MEGA_SOL,
    AbilityId.SHARPNESS,
    AbilityId.ELECTRIC_SURGE,
  ],
  },
  [SpeciesId.POLTCHAGEIST]: { 0: [
    AbilityId.SERENE_GRACE,
    AbilityId.TRIAGE,
    AbilityId.STURDY,
    AbilityId.VESSEL_OF_RUIN,
  ],
  },
  [SpeciesId.OKIDOGI]: { 0: [
    AbilityId.NULLIFY,
    AbilityId.CORROSION,
    AbilityId.MERCILESS,
    AbilityId.DEFIANT,
  ],
  },
  [SpeciesId.MUNKIDORI]: { 0: [
    AbilityId.MAGICIAN,
    AbilityId.CORROSION,
    AbilityId.MERCILESS,
    AbilityId.GRIM_NEIGH,
  ],
  },
  [SpeciesId.FEZANDIPITI]: { 0: [
    AbilityId.SPEED_BOOST,
    AbilityId.CORROSION,
    AbilityId.MERCILESS,
    AbilityId.SKILL_LINK,
  ],
  },
  [SpeciesId.OGERPON]: { 0: [
    AbilityId.ORICHALCUM_PULSE,
    AbilityId.DESERT_MIRACLE,
    AbilityId.AQUA_HEART,
    AbilityId.PROTEAN,
  ],
  },
  [SpeciesId.GOUGING_FIRE]: { 0: [
    AbilityId.WHITE_SMOKE,
    AbilityId.STURDY,
    AbilityId.MULTISCALE,
    AbilityId.ORICHALCUM_PULSE,
  ],
  },
  [SpeciesId.RAGING_BOLT]: { 0: [
    AbilityId.DROUGHT,
    AbilityId.WHITE_SMOKE,
    AbilityId.NULLIFY,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.IRON_BOULDER]: { 0: [
    AbilityId.DESERT_MIRACLE,
    AbilityId.SHARPNESS,
    AbilityId.STURDY,
    AbilityId.ELECTRIC_SURGE,
  ],
  },
  [SpeciesId.IRON_CROWN]: { 0: [
    AbilityId.TECHNICIAN,
    AbilityId.SHARPNESS,
    AbilityId.SOUL_HEART,
    AbilityId.HADRON_ENGINE,
  ],
  },
  [SpeciesId.TERAPAGOS]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.FULL_METAL_BODY,
    AbilityId.GOOD_AS_GOLD,
  ],
  },
  [SpeciesId.PECHARUNT]: { 0: [
    AbilityId.MAGIC_GUARD,
    AbilityId.STURDY,
    AbilityId.PRANKSTER,
    AbilityId.TOXIC_CHAIN,
  ],
  },
  [SpeciesId.PALDEA_TAUROS]: { 0: [
    AbilityId.TOUGH_CLAWS,
    AbilityId.NULLIFY,
    AbilityId.ADAPTABILITY,
    AbilityId.HUGE_POWER,
  ],
  },
  [SpeciesId.PALDEA_WOOPER]: { 0: [
    AbilityId.TOXIC_DEBRIS,
    AbilityId.WATER_COMPACTION,
    AbilityId.STURDY,
    AbilityId.DESERT_MIRACLE,
  ],
  },
  [SpeciesId.BLOODMOON_URSALUNA]: { 0: [
    AbilityId.TRICK_SURGE,
    AbilityId.DESERT_MIRACLE,
    AbilityId.STURDY,
    AbilityId.BEADS_OF_RUIN,
  ],
  },
  };
