/**
 * EXTREME 전용 관장 8명. 원본 5.1.3의 층수/이름/타입/에이스를 기반으로 함.
 * 원본의 전용 이미지와 2페이즈 시네마틱은 별도 이식 대상.
 */
import { globalScene } from "#app/global-scene";
import { allSpecies } from "#data/data-lists";
import { GameDifficulty } from "#enums/game-difficulty";
import { GameModes } from "#enums/game-modes";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import { TrainerSlot } from "#enums/trainer-slot";
import { TrainerType } from "#enums/trainer-type";
import { TrainerVariant } from "#enums/trainer-variant";
import { Trainer } from "#field/trainer";
import { trainerConfigs, type TrainerConfig } from "#trainers/trainer-config";
import { trainerPartyTemplates } from "#trainers/trainer-party-template";
import { randSeedInt } from "#utils/common";
import { getPokemonSpecies } from "#utils/pokemon-utils";

export const EXTREME_LEADER_WAVES = [35, 70, 105, 140, 175, 210, 245, 280] as const;
export const EXTREME_LEADERS = [
  { badge: "rock", name: "단아", type: PokemonType.ROCK, ace: SpeciesId.TYRANITAR, aceForm: "mega", dialogue: "한 걸음도 물러서지 않겠다. 네 힘으로 이 바위를 넘어 봐." },
  { badge: "grass", name: "초영", type: PokemonType.GRASS, ace: SpeciesId.BRELOOM, aceForm: "", dialogue: "뿌리가 깊으면 바람이 거세도 괜찮아. 천천히 시작하자." },
  { badge: "ghost", name: "유연", type: PokemonType.GHOST, ace: SpeciesId.GOLURK, aceForm: "mega", dialogue: "발소리를 낮춰. 어둠 속에서 먼저 네 이름을 부를 테니." },
  { badge: "steel", name: "철준", type: PokemonType.STEEL, ace: SpeciesId.CORVIKNIGHT, aceForm: "dynamax", dialogue: "흔들리지 않는 대열이 무엇인지 보여 주지." },
  { badge: "water", name: "청란", type: PokemonType.WATER, ace: SpeciesId.DONDOZO, aceForm: "", dialogue: "정수유심(靜水流深), 경적필패(輕敵必敗)" },
  { badge: "electric", name: "진휘", type: PokemonType.ELECTRIC, ace: SpeciesId.ZERAORA, aceForm: "mega", dialogue: "눈 깜빡할 틈도 없을걸? 지금부터 전속력이야!" },
  { badge: "dragon", name: "운령", type: PokemonType.DRAGON, ace: SpeciesId.DRAGAPULT, aceForm: "", dialogue: "하늘이 열린다. 네가 어디까지 날아오를지 보겠다." },
  { badge: "dark", name: "묵월", type: PokemonType.DARK, ace: SpeciesId.CHIEN_PAO, aceForm: "", dialogue: "달이 지면 넷의 발소리만 남는다. 어디, 들어 보겠어?" },
] as const;

export function isExtremeLeaderWave(wave: number): boolean {
  return globalScene.gameMode?.modeId === GameModes.CLASSIC
    && globalScene.gameMode.difficulty === GameDifficulty.EXTREME
    && EXTREME_LEADER_WAVES.includes(wave as (typeof EXTREME_LEADER_WAVES)[number]);
}

export function createExtremeLeaderTrainer(wave: number): Trainer {
  const index = EXTREME_LEADER_WAVES.indexOf(wave as (typeof EXTREME_LEADER_WAVES)[number]);
  if (index < 0 || !isExtremeLeaderWave(wave)) {
    throw new Error(`익스트림 관장이 아닌 층입니다: ${wave}`);
  }
  const leader = EXTREME_LEADERS[index];
  // 원본과 같이 기존 관장 트레이너 설정을 복제. 전역 trainerConfigs에는 변경하지 않음.
  const base = trainerConfigs[TrainerType.BROCK];
  const cfg = Object.assign(Object.create(Object.getPrototypeOf(base)), base) as TrainerConfig;
  cfg.partyTemplates = [trainerPartyTemplates.CHAMPION];
  cfg.partyTemplateFunc = undefined!;
  cfg.partyMemberFuncs = {};
  cfg.hasStaticParty = true;
  cfg.isBoss = true;
  cfg.hasDouble = false;
  cfg.doubleOnly = false;
  cfg.trainerTypeDouble = undefined!;
  cfg.moneyMultiplier = 4;
  cfg.modifierRewardFuncs = [];
  cfg.hardBoostTier = 4;
  cfg.encounterMessages = [leader.dialogue];
  cfg.victoryMessages = [`${leader.name}에게 승리했다!`];
  cfg.defeatMessages = [`${leader.name}의 도전을 다시 받아 보자.`];
  cfg.battleBgm = "battle_galar_elite";
  // 이미지 리소스가 따로 없으므로 기존 관장 스프라이트를 임시 재사용.
  // 이 플래그는 이후 배지/2페이즈 패치에서도 사용 가능.
  const extra = cfg as TrainerConfig & { extremeKind?: string; extremeAceSpecies?: SpeciesId; extremeAceTeraType?: PokemonType; extremeAceForm?: string };
  extra.extremeKind = "leader";
  extra.extremeAceSpecies = leader.ace;
  extra.extremeAceTeraType = leader.type;
  extra.extremeAceForm = leader.aceForm;

  const fixed: SpeciesId[] = index === 7 ? [SpeciesId.TING_LU, SpeciesId.CHI_YU, SpeciesId.WO_CHIEN] : [];
  const pool = allSpecies.filter(species =>
    species && species.speciesId > 0 && species.isObtainable()
    && (species.type1 === leader.type || species.type2 === leader.type)
    && species.speciesId !== leader.ace && !fixed.includes(species.speciesId)
  ).map(species => species.speciesId);
  const team: SpeciesId[] = [...fixed];
  while (team.length < 5 && pool.length) {
    const n = randSeedInt(pool.length);
    team.push(pool.splice(n, 1)[0]);
  }
  // 원본과 마찬가지로 에이스는 마지막 순서.
  team.push(leader.ace);
  for (let i = 0; i < team.length; i++) {
    const speciesId = team[i];
    cfg.partyMemberFuncs[i] = (level: number) => globalScene.addEnemyPokemon(
      getPokemonSpecies(speciesId), level, TrainerSlot.TRAINER, false, false, undefined,
      pokemon => {
        if (i !== team.length - 1) return;
        if (leader.aceForm === "mega") {
          const form = pokemon.species.forms.findIndex(f => f.formKey === "mega" || f.formKey.startsWith("mega-"));
          if (form >= 0) { pokemon.formIndex = form; pokemon.generateName(); pokemon.calculateStats(); pokemon.hp = pokemon.getMaxHp(); }
        }
        if (leader.aceForm === "dynamax") pokemon.setDynamax(true);
        pokemon.teraType = leader.type;
        pokemon.setBoss(true, 2);
      },
    );
  }
  const trainer = new Trainer(TrainerType.BROCK, TrainerVariant.DEFAULT, 0, undefined, undefined, cfg);
  trainer.name = leader.name;
  trainer.getName = (_slot: TrainerSlot = TrainerSlot.NONE, withTitle = false) => withTitle ? `관장 ${leader.name}` : leader.name;
  // Battle 생성자에서 난이도 배율을 중복 적용하지 않도록 한다.
  trainer.extremeGymLevelScaled = true;
  trainer.getPartyLevels = (_wave: number) => {
    const party = globalScene.getPlayerParty().filter(p => Number.isFinite(p?.level) && p.level > 0);
    const avg = party.length ? party.reduce((sum, p) => sum + p.level, 0) / party.length : 1;
    const level = Math.max(1, Math.round(avg * 2));
    return team.map(() => level);
  };
  return trainer;
}
