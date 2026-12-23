import { globalScene } from "#app/global-scene";
import { getTypeDamageMultiplier } from "#data/type";
import { AbilityId } from "#enums/ability-id";
import { GameDifficulty } from "#enums/game-difficulty";
import { MoveCategory } from "#enums/move-category";
import { MoveFlags } from "#enums/move-flags";
import { MoveId } from "#enums/move-id";
import { Stat } from "#enums/stat";
import type { EnemyPokemon, Pokemon } from "#field/pokemon";
import type { PokemonHeldItemModifier } from "#modifiers/modifier";
import { getModifierTypeFuncById, PokemonHeldItemModifierType } from "#modifiers/modifier-type";

type ItemScore = { id: string; score: number; reason: string };
const equipped = new WeakSet<EnemyPokemon>();
const choiceItems = ["CHOICE_BAND", "CHOICE_SPECS", "CHOICE_SCARF"];
const restrictedItems = [...choiceItems, "ASSAULT_VEST"];
const screenMoves = [MoveId.REFLECT, MoveId.LIGHT_SCREEN, MoveId.AURORA_VEIL, MoveId.BADDY_BAD, MoveId.GLITZY_GLOW];
const disruptionMoves = [MoveId.TAUNT, MoveId.ENCORE, MoveId.DISABLE, MoveId.TORMENT];
const defensiveAbilities = [
  AbilityId.UNAWARE, AbilityId.MULTISCALE, AbilityId.STURDY, AbilityId.WONDER_GUARD,
  AbilityId.FILTER, AbilityId.SOLID_ROCK, AbilityId.FUR_COAT, AbilityId.ICE_SCALES,
];
const setupAbilities = [AbilityId.SIMPLE, AbilityId.SPEED_BOOST, AbilityId.MOXIE, AbilityId.BEAST_BOOST];

function itemIds(pokemon: Pokemon): Set<string> {
  return new Set(pokemon.getHeldItems().map(item => String(item.type.id)));
}

function getMoves(pokemon: Pokemon) {
  return pokemon.getMoveset(true).map(slot => slot.getMove()).filter(Boolean);
}

/** Estimate likely threats against this particular enemy, not just the party's highest BST. */
function getThreats(players: readonly Pokemon[], enemy: EnemyPokemon) {
  const result = {
    physical: 0, special: 0, contact: 0, setup: 0, drops: 0, secondary: 0,
    disruption: 0, recovery: 0, defensiveAbility: 0, faster: 0,
  };
  const highestLevel = Math.max(1, ...players.map(p => p.level));
  const enemyTypes = enemy.getTypes(true);
  for (const player of players) {
    // Stronger, currently available party members have more influence.
    const weight = Math.max(0.25, Math.min(1, player.level / highestLevel)) * (player.isFainted() ? 0.35 : 1);
    const atk = Math.max(1, player.getStat(Stat.ATK));
    const spa = Math.max(1, player.getStat(Stat.SPATK));
    const highestStat = Math.max(atk, spa);
    const held = itemIds(player);
    const moves = getMoves(player);
    let physical = 0, special = 0, contact = 0;
    for (const move of moves) {
      if (move.category !== MoveCategory.STATUS) {
        const multiplier = enemyTypes.reduce((effect, type) => effect * getTypeDamageMultiplier(move.type, type), 1);
        const stat = move.category === MoveCategory.PHYSICAL ? atk : spa;
        const power = move.power > 0 ? Math.min(2, move.power / 80) : 0.75;
        const stab = player.getTypes(true).includes(move.type) ? 1.5 : 1;
        const boost = (
          (move.category === MoveCategory.PHYSICAL && held.has("CHOICE_BAND"))
          || (move.category === MoveCategory.SPECIAL && held.has("CHOICE_SPECS"))
        ) ? 1.5 : 1;
        const value = power * stat / highestStat * stab * boost * multiplier;
        if (move.category === MoveCategory.PHYSICAL) physical = Math.max(physical, value);
        else if (move.category === MoveCategory.SPECIAL) special = Math.max(special, value);
        if (move.hasFlag(MoveFlags.MAKES_CONTACT)) contact = Math.max(contact, value);
      }
    }
    result.physical += weight * physical;
    result.special += weight * special;
    result.contact += weight * contact;
    if (moves.some(move => move.getAttrs("StatStageChangeAttr").some(attr => attr.selfTarget && attr.stages > 0))
      || held.has("SIMPLE_BAND") || setupAbilities.some(a => player.hasAbility(a, false, true))) result.setup += weight;
    if (moves.some(move => move.getAttrs("StatStageChangeAttr").some(attr => !attr.selfTarget && attr.stages < 0))
      || player.hasAbility(AbilityId.INTIMIDATE, false, true)) result.drops += weight;
    if (moves.some(move => move.category !== MoveCategory.STATUS
      && (move.hasAttr("StatusEffectAttr") || move.hasAttr("FlinchAttr")))) result.secondary += weight;
    if (moves.some(move => disruptionMoves.includes(move.id))) result.disruption += weight;
    if (moves.some(move => move.hasAttr("HealAttr")) || held.has("LEFTOVERS") || held.has("SHELL_BELL")) result.recovery += weight;
    if (defensiveAbilities.some(a => player.hasAbility(a, false, true))) result.defensiveAbility += weight;
    if (player.getStat(Stat.SPD) > enemy.getStat(Stat.SPD) || held.has("CHOICE_SCARF")) result.faster += weight;
  }
  return result;
}

/** Rank compatible tactical items. Both opposing-party plans and the user's own actual moves matter. */
export function rankAdaptiveHeldItems(
  enemy: EnemyPokemon,
  players: readonly Pokemon[],
  wave: number,
): ItemScore[] {
  const threat = getThreats(players, enemy);
  const moves = getMoves(enemy);
  const attacks = moves.filter(move => move.category !== MoveCategory.STATUS);
  const statusCount = moves.length - attacks.length;
  const physical = attacks.filter(move => move.category === MoveCategory.PHYSICAL).length;
  const special = attacks.filter(move => move.category === MoveCategory.SPECIAL).length;
  const allAttacks = attacks.length > 0 && statusCount === 0;
  const ownSetup = moves.some(move => move.getAttrs("StatStageChangeAttr").some(attr => attr.selfTarget && attr.stages > 0));
  const ownScreen = moves.some(move => screenMoves.includes(move.id));
  const inaccurate = moves.some(move => move.accuracy > 0 && move.accuracy < 90);
  const totalDamage = Math.max(1, threat.physical + threat.special);
  const weight = Math.max(1, players.length);
  const specialShare = threat.special / totalDamage;
  const contactShare = threat.contact / totalDamage;
  const scores: ItemScore[] = [];
  const add = (id: string, score: number, reason: string) => {
    if (score > 0 && Number.isFinite(score)) scores.push({ id, score, reason });
  };
  const later = wave >= 20;
  if (threat.setup > 0) {
    add("UNAWARE_BAND", 7 + 8 * threat.setup / weight, "opposing setup");
    add("MIRROR_HERB", 6 + 7 * threat.setup / weight, "opposing setup");
  }
  if (threat.drops > 0) add("CLEAR_AMULET", 5 + 7 * threat.drops / weight, "opposing debuffs");
  if (threat.secondary > 0) add("COVERT_CLOAK", 5 + 7 * threat.secondary / weight, "secondary effects");
  if (threat.disruption > 0 && statusCount) add("MENTAL_HERB", 7 + 7 * threat.disruption / weight, "move disruption");
  if (contactShare >= 0.3) add("ROCKY_HELMET", 5 + 8 * contactShare, "contact attackers");
  if (ownScreen) add("LIGHT_CLAY", 9, "own screen strategy");
  if (ownSetup) add("SIMPLE_BAND", 8, "own setup");
  if (inaccurate) add("WIDE_LENS", 6, "own accuracy");
  if (physical) add("MUSCLE_BAND", 3 + 3 * physical / attacks.length, "own physical moves");
  if (special) add("WISE_GLASSES", 3 + 3 * special / attacks.length, "own special moves");
  if (later) {
    const coverage = players.filter(player => attacks.some(move =>
      player.getTypes(true).reduce((effect, type) => effect * getTypeDamageMultiplier(move.type, type), 1) > 1,
    )).length / weight;
    if (coverage >= 0.5) add("EXPERT_BELT", 6 + 3 * coverage, "super-effective coverage");
    if (attacks.some(move => move.hasAttr("HighCritAttr"))) add("SCOPE_LENS", 8, "high critical-hit strategy");
    if (allAttacks && specialShare >= 0.55) add("ASSAULT_VEST", 6 + 8 * specialShare, "opposing special attackers");
    if (allAttacks && physical === attacks.length) add("CHOICE_BAND", 8, "pure physical offense");
    if (allAttacks && special === attacks.length) add("CHOICE_SPECS", 8, "pure special offense");
    if (allAttacks && threat.faster >= weight * 0.5) add("CHOICE_SCARF", 8 + 5 * threat.faster / weight, "opposing speed");
    if (attacks.length && threat.defensiveAbility > 0) {
      add("MOLD_BREAKER_BRACER", 7 + 8 * threat.defensiveAbility / weight, "opposing defensive abilities");
    }
    if (attacks.length) add("LIFE_ORB", 5 + 4 * threat.recovery / weight, "damage pressure");
    if (statusCount || threat.recovery > 0) add("LEFTOVERS", 6 + 4 * threat.recovery / weight, "sustained battle");
    if (attacks.length && threat.faster >= weight * 0.5) add("FOCUS_SASH", 6 + 4 * threat.faster / weight, "survive fast attackers");
  }
  add("WHITE_HERB", 2, "general stat-drop fallback");
  return scores.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

function compatible(candidate: string, current: ReadonlySet<string>, enemy: EnemyPokemon): boolean {
  if (current.has(candidate)) return false;
  if (restrictedItems.includes(candidate)) {
    if (restrictedItems.some(id => current.has(id))) return false;
    if (getMoves(enemy).some(move => move.category === MoveCategory.STATUS)) return false;
  }
  if (candidate === "FOCUS_SASH" && current.has("FOCUS_BAND")) return false;
  if (candidate === "UNAWARE_BAND" && current.has("MIRROR_HERB")) return false;
  if (candidate === "MIRROR_HERB" && current.has("UNAWARE_BAND")) return false;
  if (candidate === "SIMPLE_BAND" && (current.has("UNAWARE_BAND") || current.has("MIRROR_HERB"))) return false;
  if ((candidate === "UNAWARE_BAND" || candidate === "MIRROR_HERB") && current.has("SIMPLE_BAND")) return false;
  return true;
}

/** Mystery monsters are always eligible, even in an otherwise excluded
 * difficulty, game mode, or battle type. Ordinary Pokémon keep their prior rules.
 */
export function selectAdaptiveItemTargets(
  enemies: readonly EnemyPokemon[],
  isTrainerBattle: boolean,
  isAbyssTrainer: boolean,
  allowOrdinaryTrainerItems = true,
): EnemyPokemon[] {
  return enemies.filter(enemy => !!enemy && (
    enemy.isMysteryMonster()
    || (allowOrdinaryTrainerItems && isTrainerBattle && !isAbyssTrainer)
  ));
}

/**
 * Add bounded tactical gear to eligible newly generated trainers and mystery monsters.
 * Scripted, copied and random existing items remain intact.
 * Never equip revived/loaded opponents.
 */
export async function equipAdaptiveTrainerItems(
  enemies: readonly EnemyPokemon[],
  players: readonly Pokemon[],
  difficulty: GameDifficulty,
  wave: number,
): Promise<void> {
  const ordinaryBudget = difficulty === GameDifficulty.NORMAL ? 1
    : difficulty === GameDifficulty.HARD || difficulty === GameDifficulty.EXTREME ? (wave < 20 ? 1 : 2) : 0;
  const assigned = new Map<string, number>();
  let changed = false;
  for (const enemy of enemies) {
    if (!enemy || enemy.isPopulatedFromDataSource || equipped.has(enemy)) continue;
    // Mystery monsters get at least one strategic item at ANY difficulty.
    // If no player party is available, they still select based on their own moves.
    const mysteryMonster = enemy.isMysteryMonster();
    const budget = mysteryMonster ? Math.max(1, ordinaryBudget) : ordinaryBudget;
    if (!budget || (!players.length && !mysteryMonster)) continue;
    equipped.add(enemy);
    const hpRatio = enemy.hp / Math.max(1, enemy.getMaxHp());
    const held = itemIds(enemy);
    const selected: ItemScore[] = [];
    // Soft diversity penalty: multiple AI members can still answer the same
    // threat, but don't blindly assign the identical pair to every slot.
    const ranked = rankAdaptiveHeldItems(enemy, players, wave)
      .map(item => ({ ...item, score: item.score - 2 * (assigned.get(item.id) ?? 0) }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    for (const item of ranked) {
      if (selected.length >= budget) break;
      if (!compatible(item.id, held, enemy)) continue;
      try {
        const factory = getModifierTypeFuncById(item.id);
        const type = factory?.();
        if (!(type instanceof PokemonHeldItemModifierType)) continue;
        type.withIdFromFunc(factory).withTierFromPool();
        const modifier = type.newModifier(enemy) as PokemonHeldItemModifier;
        modifier.pokemonId = enemy.id;
        // Keep the item's original transfer/counterplay behavior; don't invent
        // a new serialization flag for ordinary trainer equipment.
        await globalScene.addEnemyModifier(modifier, true, true);
        // Only count successful installations; avoid stacking an existing item.
        if (!itemIds(enemy).has(item.id)) continue;
        held.add(item.id);
        selected.push(item);
        assigned.set(item.id, (assigned.get(item.id) ?? 0) + 1);
      } catch (error) {
        console.warn("[ADAPTIVE_TRAINER_ITEM_FAILED]", { wave, enemy: enemy.id, item: item.id, error });
      }
    }
    if (selected.length) {
      changed = true;
      enemy.calculateStats();
      enemy.hp = hpRatio > 0 ? Math.max(1, Math.min(enemy.getMaxHp(), Math.round(enemy.getMaxHp() * hpRatio))) : 0;
      console.info("[ADAPTIVE_TRAINER_ITEMS]", { wave, enemy: enemy.id, items: selected });
    }
  }
  if (changed) globalScene.updateModifiers(false);
}
