/** EXTREME story trainers: 5 optional debuff bosses and 182-190 protagonist gauntlet. */
import { globalScene } from "#app/global-scene";
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { SpeciesId } from "#enums/species-id";
import { TrainerSlot } from "#enums/trainer-slot";
import { TrainerType } from "#enums/trainer-type";
import { TrainerVariant } from "#enums/trainer-variant";
import { Trainer } from "#field/trainer";
import { trainerConfigs, type TrainerConfig } from "#trainers/trainer-config";
import { trainerPartyTemplates } from "#trainers/trainer-party-template";
import { randSeedInt } from "#utils/common";
import { getPokemonSpecies } from "#utils/pokemon-utils";

// Rosters transcribed from the supplied 5.1.3 source bundle, preserving member order.
export const EXTREME_OPTIONAL_BOSS_WAVES = [30, 60, 90, 120, 150] as const;
export const EXTREME_PROTAGONIST_WAVES = [182, 184, 186, 188, 190] as const;
const BOSS_TEAMS: ReadonlyArray<readonly [string, ...string[]]> = [["RED", "MEWTWO", "CHARIZARD", "VENUSAUR", "BLASTOISE", "SNORLAX", "LAPRAS"], ["BLUE", "MEWTWO", "BLASTOISE", "ALAKAZAM", "PIDGEOT", "GYARADOS", "ARCANINE"], ["ETHAN", "HO_OH", "TYPHLOSION", "AMPHAROS", "HERACROSS", "UMBREON", "DONPHAN"], ["STEVEN", "GROUDON", "METAGROSS", "AGGRON", "CRADILY", "ARMALDO", "CLAYDOL"], ["CYNTHIA", "GIRATINA", "GARCHOMP", "MILOTIC", "ROSERADE", "TOGEKISS", "LUCARIO"], ["HILDA", "RESHIRAM", "EMBOAR", "HAXORUS", "ZOROARK", "CHANDELURE", "EXCADRILL"], ["ROSA", "ZEKROM", "SERPERIOR", "LUCARIO", "KROOKODILE", "GALVANTULA", "BRAVIARY"], ["CALEM", "XERNEAS", "GRENINJA", "AEGISLASH", "TALONFLAME", "SYLVEON", "GOODRA"], ["SELENE", "LUNALA", "PRIMARINA", "MIMIKYU", "LYCANROC", "VIKAVOLT", "SALAZZLE"], ["GLORIA", "ZACIAN", "CINDERACE", "CORVIKNIGHT", "DRAGAPULT", "HATTERENE", "GRIMMSNARL"], ["JULIANA", "KORAIDON", "MEOWSCARADA", "TINKATON", "ARMAROUGE", "PALAFIN", "CETITAN"]];
const PROTAGONISTS: ReadonlyArray<readonly [string, string, readonly string[]]> = [["red", "레드", ["PIKACHU", "CHARIZARD", "VENUSAUR", "BLASTOISE", "SNORLAX", "MEWTWO"]], ["leaf", "리프", ["VENUSAUR", "PIDGEOT", "NIDOQUEEN", "RAICHU", "VAPOREON", "ARTICUNO"]], ["ethan", "심향", ["TYPHLOSION", "AMPHAROS", "HERACROSS", "UMBREON", "DONPHAN", "HO_OH"]], ["lyra", "금선", ["MEGANIUM", "AZUMARILL", "TOGEKISS", "ESPEON", "MAMOSWINE", "LUGIA"]], ["brendan", "휘웅", ["SCEPTILE", "GARDEVOIR", "AGGRON", "MANECTRIC", "FLYGON", "GROUDON"]], ["may", "봄이", ["BLAZIKEN", "LUDICOLO", "ALTARIA", "ABSOL", "MILOTIC", "KYOGRE"]], ["lucas", "광휘", ["TORTERRA", "STARAPTOR", "LUXRAY", "FLOATZEL", "LUCARIO", "DIALGA"]], ["dawn", "빛나", ["EMPOLEON", "LOPUNNY", "ROSERADE", "MISMAGIUS", "GARCHOMP", "PALKIA"]], ["hilbert", "투지", ["SAMUROTT", "STOUTLAND", "ZEBSTRIKA", "KROOKODILE", "BRAVIARY", "ZEKROM"]], ["hilda", "투희", ["EMBOAR", "HAXORUS", "ZOROARK", "CHANDELURE", "EXCADRILL", "RESHIRAM"]], ["rosa", "명희", ["SERPERIOR", "LUCARIO", "KROOKODILE", "GALVANTULA", "BRAVIARY", "KYUREM"]], ["calem", "칼름", ["GRENINJA", "AEGISLASH", "TALONFLAME", "SYLVEON", "GOODRA", "XERNEAS"]], ["serena", "세레나", ["DELPHOX", "PANGORO", "HELIOLISK", "AURORUS", "NOIVERN", "YVELTAL"]], ["elio", "영태", ["INCINEROAR", "VIKAVOLT", "LYCANROC", "PALOSSAND", "TOXAPEX", "SOLGALEO"]], ["selene", "미월", ["PRIMARINA", "MIMIKYU", "SALAZZLE", "MUDSDALE", "TSAREENA", "LUNALA"]], ["gloria", "우리", ["CINDERACE", "CORVIKNIGHT", "DRAGAPULT", "HATTERENE", "GRIMMSNARL", "ZACIAN"]], ["akari", "윤슬", ["HISUI_DECIDUEYE", "HISUI_ARCANINE", "HISUI_ZOROARK", "WYRDEER", "KLEAVOR", "ENAMORUS"]], ["florian", "보민", ["QUAQUAVAL", "PAWMOT", "ARMAROUGE", "BAXCALIBUR", "TINKATON", "MIRAIDON"]], ["paxton", "공준", ["MEGANIUM", "TALONFLAME", "PANGORO", "AEGISLASH", "GOODRA", "ZYGARDE"]], ["rei", "영빈", ["HISUI_TYPHLOSION", "HISUI_SAMUROTT", "HISUI_ELECTRODE", "SNEASLER", "URSALUNA", "DIALGA"]], ["juliana", "푸름", ["MEOWSCARADA", "TINKATON", "ARMAROUGE", "PALAFIN", "CETITAN", "KORAIDON"]], ["elaine", "보연", ["EEVEE", "CLEFABLE", "NINETALES", "STARMIE", "DRAGONITE", "MEWTWO"]], ["chase", "태주", ["PIKACHU", "PIDGEOT", "SANDSLASH", "ARCANINE", "LAPRAS", "MEWTWO"]], ["nate", "공명", ["SAMUROTT", "LUCARIO", "ARCANINE", "MAGNEZONE", "FLYGON", "KYUREM"]], ["victor", "승재", ["RILLABOOM", "TOXTRICITY", "CENTISKORCH", "DREDNAW", "FALINKS", "ZAMAZENTA"]], ["harmony", "새아", ["FERALIGATR", "DELPHOX", "HELIOLISK", "SYLVEON", "NOIVERN", "ZYGARDE"]]];

export function isExtremeClassic(): boolean {
  return globalScene.gameMode?.modeId === GameModes.CLASSIC && globalScene.gameMode.difficulty === GameDifficulty.EXTREME;
}
export function isExtremeOptionalBossWave(wave: number): boolean {
  return isExtremeClassic() && EXTREME_OPTIONAL_BOSS_WAVES.includes(wave as typeof EXTREME_OPTIONAL_BOSS_WAVES[number])
    && globalScene.gameMode.extremeRun?.choices?.[wave]?.boss === true;
}
export function isExtremeProtagonistWave(wave: number): boolean {
  return isExtremeClassic() && EXTREME_PROTAGONIST_WAVES.includes(wave as typeof EXTREME_PROTAGONIST_WAVES[number]);
}

function speciesFor(name: string): SpeciesId | undefined {
  const id = (SpeciesId as unknown as Record<string, string | number>)[name];
  return typeof id === "number" ? id as SpeciesId : undefined;
}
function typeFor(name: string): TrainerType | undefined {
  const id = (TrainerType as unknown as Record<string, string | number>)[name];
  return typeof id === "number" && trainerConfigs[id as TrainerType] ? id as TrainerType : undefined;
}
function playableRoster(roster: readonly string[]): boolean {
  return roster.length === 6 && roster.every(name => speciesFor(name) !== undefined);
}
function averageLevel(): number {
  const party = globalScene.getPlayerParty().filter(p => Number.isFinite(p.level) && p.level > 0);
  return party.length ? party.reduce((total, pokemon) => total + pokemon.level, 0) / party.length : 1;
}
function makeTrainer(type: TrainerType, displayName: string, speciesNames: readonly string[], multiplier: number): Trainer {
  const base = trainerConfigs[type];
  const cfg = Object.assign(Object.create(Object.getPrototypeOf(base)), base) as TrainerConfig;
  cfg.partyTemplates = [trainerPartyTemplates.CHAMPION];
  cfg.partyTemplateFunc = undefined!;
  cfg.partyMemberFuncs = {};
  cfg.hasStaticParty = true;
  cfg.isBoss = true;
  cfg.hasDouble = false;
  cfg.doubleOnly = false;
  cfg.trainerTypeDouble = undefined!;
  cfg.moneyMultiplier = 15;
  cfg.modifierRewardFuncs = [];
  cfg.hardBoostTier = 4;
  cfg.encounterMessages = ["끝까지 버틸 수 있는지 보여 줘!"];
  const ids = speciesNames.map(name => speciesFor(name)!);
  ids.forEach((id, index) => {
    cfg.partyMemberFuncs[index] = (level: number) => globalScene.addEnemyPokemon(
      getPokemonSpecies(id), level, TrainerSlot.TRAINER, false, false, undefined,
      pokemon => {
        if (index === ids.length - 1) {
          pokemon.setBoss(true, 2);
          (pokemon.battleData as any).extremeAcePhase = 1;
        }
      },
    );
  });
  const trainer = new Trainer(type, TrainerVariant.DEFAULT, 0, undefined, undefined, cfg);
  trainer.name = displayName;
  trainer.extremeGymLevelScaled = true;
  trainer.getPartyLevels = () => ids.map(() => Math.max(1, Math.round(averageLevel() * multiplier)));
  return trainer;
}

/** Only called after the player's card choice recorded boss:true. */
export function createExtremeOptionalBossTrainer(wave: number): Trainer {
  if (!isExtremeOptionalBossWave(wave)) throw new Error(`No EXTREME boss selected at ${wave}`);
  const state = globalScene.gameMode.extremeRun!;
  const chosen = state.choices[wave];
  const candidates = BOSS_TEAMS.filter(row => typeFor(row[0]) !== undefined && playableRoster(row.slice(1)));
  const saved = candidates.find(row => row[0] === chosen.trainer);
  const used = new Set(Object.entries(state.choices).filter(([at, c]) => Number(at) !== wave && c.boss).map(([, c]) => c.trainer));
  const unused = candidates.filter(row => !used.has(row[0]));
  const pool = saved ? [saved] : unused.length ? unused : candidates;
  if (!pool.length) throw new Error("No supported EXTREME boss roster");
  const row = pool[randSeedInt(pool.length)];
  chosen.trainer = row[0]; // same battle remains deterministic after saving/reloading
  return makeTrainer(typeFor(row[0])!, row[0], row.slice(1), 3);
}

/** Fixed gauntlet; stable selection per wave using the current seeded RNG. */
export function createExtremeProtagonistTrainer(wave: number): Trainer {
  if (!isExtremeProtagonistWave(wave)) throw new Error(`No EXTREME protagonist at ${wave}`);
  const eligible = PROTAGONISTS.filter(row => row[0] !== "red" && playableRoster(row[2]));
  const state = globalScene.gameMode.extremeRun ??= { choices: {}, badges: [] };
  const chosen = state.choices[wave] ??= {};
  const saved = eligible.find(row => row[0].toUpperCase() === chosen.trainer);
  const pool = saved ? [saved] : eligible;
  if (!pool.length) throw new Error("No supported EXTREME protagonist roster");
  const row = pool[randSeedInt(pool.length)];
  chosen.trainer = row[0].toUpperCase();
  const type = typeFor(row[0].toUpperCase()) ?? TrainerType.RED;
  return makeTrainer(type, row[1], row[2], 3);
}
