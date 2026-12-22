import { globalScene } from "#app/global-scene";
import { zmovesSpecies } from "#app/data/balance/zmoves";
import { BattleType } from "#enums/battle-type";
import { Command } from "#enums/command";
import { GameDifficulty } from "#enums/game-difficulty";
import { MysteryEncounterMode } from "#enums/mystery-encounter-mode";
import type { MoveId } from "#enums/move-id";
import type { Pokemon, EnemyPokemon } from "#field/pokemon";

export type TrainerGimmick = "mega" | "max" | "z" | "tera";
type Owners = Partial<Record<TrainerGimmick, number>>;
const kinds: readonly TrainerGimmick[] = ["mega", "max", "z", "tera"];
const zMoveIds = new Set(Object.keys(zmovesSpecies).map(Number));

export function isTrainerZMove(moveId: MoveId): boolean {
  return zMoveIds.has(moveId);
}

export function trainerGimmickForForm(key: string | null | undefined): "mega" | "max" | undefined {
  if (!key) return undefined;
  if (/^mega(?:[-_]|$)/i.test(key)) return "mega";
  if (/^gigantamax(?:[-_]|$)/i.test(key)) return "max";
  return undefined;
}

/** Hard only. Story monsters and wild battles (including Kecleon) are untouched. */
export function isLimitedTrainerPokemon(pokemon: Pokemon): pokemon is EnemyPokemon {
  const battle = globalScene?.currentBattle;
  return !!battle && globalScene.gameMode?.difficulty === GameDifficulty.HARD
    && pokemon.isEnemy() && !pokemon.isMysteryMonster()
    && ((battle.battleType === BattleType.TRAINER && pokemon.hasTrainer())
      || battle.mysteryEncounter?.encounterMode === MysteryEncounterMode.TRAINER_BATTLE);
}

function activeKinds(p: Pokemon): TrainerGimmick[] {
  const ret = new Set<TrainerGimmick>();
  const primary = trainerGimmickForForm(p.getFormKey());
  const fusion = trainerGimmickForForm(p.getFusionFormKey());
  if (primary) ret.add(primary);
  if (fusion) ret.add(fusion);
  if (p.isDynamaxed) ret.add("max");
  if (p.isTerastallized) ret.add("tera");
  return [...ret];
}

export function isTrainerGimmick(value: unknown): value is TrainerGimmick {
  return kinds.includes(value as TrainerGimmick);
}

function claim(owners: Owners, kind: TrainerGimmick, id: number): boolean {
  if (owners[kind] !== undefined && owners[kind] !== id) return false;
  if (kinds.some(other => other !== kind && owners[other] === id)) return false;
  owners[kind] = id;
  return true;
}

// Select an actual normal form rather than assuming every species has its base
// form at index 0. Preserve Urshifu's style and Tatsugiri's shape if possible.
function normalFormIndex(forms: readonly { formKey: string }[], current: number): number {
  const key = forms[current]?.formKey ?? "";
  const suffix = key.replace(/^(mega|gigantamax)[-_]?/i, "");
  const candidates = [suffix === "rapid" ? "rapid-strike" : suffix === "single" ? "single-strike" : suffix, ""];
  for (const candidate of candidates) {
    const index = forms.findIndex(f => f.formKey === candidate && !trainerGimmickForForm(f.formKey));
    if (index >= 0) return index;
  }
  const anyNormal = forms.findIndex(f => !trainerGimmickForForm(f.formKey));
  return anyNormal >= 0 ? anyNormal : current;
}

/** Repair fresh and legacy saved parties before sprite loading or field entry. */
export function normalizeTrainerGimmickMember(p: EnemyPokemon, preceding: readonly EnemyPokemon[]): void {
  if (!isLimitedTrainerPokemon(p)) return;
  const owners: Owners = {};
  for (const previous of preceding) {
    if (!previous || !isLimitedTrainerPokemon(previous)) continue;
    for (const kind of activeKinds(previous)) claim(owners, kind, previous.id);
  }

  let changed = false;
  const primary = trainerGimmickForForm(p.getFormKey());
  if (primary && !claim(owners, primary, p.id)) {
    const next = normalFormIndex(p.species.forms, p.formIndex);
    changed = changed || p.formIndex !== next;
    p.formIndex = next;
  }
  const fusion = trainerGimmickForForm(p.getFusionFormKey());
  if (fusion && p.fusionSpecies && !claim(owners, fusion, p.id)) {
    const next = normalFormIndex(p.fusionSpecies.forms, p.fusionFormIndex);
    changed = changed || p.fusionFormIndex !== next;
    p.fusionFormIndex = next;
  }
  if (p.isDynamaxed && !claim(owners, "max", p.id)) p.setDynamax(false);
  if (p.isTerastallized && !claim(owners, "tera", p.id)) {
    p.isTerastallized = false;
    p.updateSpritePipelineData();
  }

  if (changed) {
    const oldMoves = p.getMoveset(true);
    p.generateName();
    p.abilityIndex = Math.max(0, Math.min(p.abilityIndex, p.getSpeciesForm(true).getAbilityCount() - 1));
    if (p.fusionSpecies) {
      p.fusionAbilityIndex = Math.max(0, Math.min(p.fusionAbilityIndex, p.getFusionSpeciesForm(true).getAbilityCount() - 1));
    }
    p.calculateStats();
    // Recompute for the actual form, without consuming the encounter RNG.
    globalScene.executeWithSeedOffset(() => p.generateAndPopulateMoveset(), (p.id ^ 0x47494d4d) >>> 0, globalScene.waveSeed);
    for (const move of p.getMoveset(true)) {
      const old = oldMoves.find(m => m.moveId === move.moveId);
      if (old) {
        move.ppUp = old.ppUp;
        const maxPp = move.getMovePp();
        move.ppUsed = maxPp === -1 ? old.ppUsed : Math.min(old.ppUsed, Math.max(0, maxPp));
      }
    }
    p.updateScale();
    console.info("[HARD_TRAINER_GIMMICK_FORM_LIMIT]", { id: p.id, form: p.getFormKey(), fusionForm: p.getFusionFormKey() });
  }
}

interface Ledger { signature: string; storageKey: string; owners: Owners }
const ledgers = new WeakMap<object, Ledger>();

function identity(): { signature: string; storageKey: string } {
  const battle = globalScene.currentBattle;
  const account = globalScene.gameData;
  // Party order may change on switching. The signature is order independent.
  const roster = battle.enemyParty.filter(Boolean).map(p => p.id).sort((a, b) => a - b);
  return {
    storageKey: "hiddenEpic.hardTrainerGimmicks.v1:" + JSON.stringify([account.trainerId, account.secretId, globalScene.sessionSlotId]),
    signature: JSON.stringify([globalScene.seed, globalScene.gameMode.modeId, battle.waveIndex, roster]),
  };
}

function persist(ledger: Ledger): void {
  try {
    // Only the most recent battle for this save slot is retained.
    localStorage.setItem(ledger.storageKey, JSON.stringify({ signature: ledger.signature, owners: ledger.owners }));
  } catch (error) {
    console.warn("[HARD_TRAINER_GIMMICK_CACHE_FAILED]", error);
  }
}

function getLedger(): Ledger {
  const battle = globalScene.currentBattle;
  const existing = ledgers.get(battle);
  if (existing) return existing;
  const id = identity();
  const ledger: Ledger = { ...id, owners: {} };
  const party = battle.enemyParty.filter(p => p && isLimitedTrainerPokemon(p));
  // Actual forms come first, then saved usage (new or legacy saves).
  for (const p of party) {
    for (const kind of activeKinds(p)) claim(ledger.owners, kind, p.id);
  }
  for (const p of party) {
    if (isTrainerGimmick(p.trainerGimmickUsed)) claim(ledger.owners, p.trainerGimmickUsed, p.id);
    if (p.getMoveset(true).some(m => isTrainerZMove(m.moveId) && m.ppUsed > 0)) claim(ledger.owners, "z", p.id);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(id.storageKey) ?? "null");
    if (saved?.signature === id.signature) {
      for (const kind of kinds) {
        const owner = saved.owners?.[kind];
        if (party.some(p => p.id === owner)) claim(ledger.owners, kind, owner);
      }
    }
  } catch (error) {
    console.warn("[HARD_TRAINER_GIMMICK_CACHE_READ_FAILED]", error);
  }
  for (const p of party) p.trainerGimmickUsed = kinds.find(kind => ledger.owners[kind] === p.id);
  ledgers.set(battle, ledger);
  return ledger;
}

function useLedger(p: Pokemon): boolean {
  if (!isLimitedTrainerPokemon(p)) return false;
  const battle = globalScene.currentBattle;
  if (!battle.enemyParty.includes(p)) return false;
  // Never write a partial party's ledger while scripted party factories are
  // still constructing the encounter.
  return ledgers.has(battle) || battle.enemyParty.length >= (battle.enemyLevels?.length ?? battle.enemyParty.length);
}

/** Called only after all members have been generated/loaded, before first summon. */
export function initializeTrainerGimmicks(): void {
  const party = globalScene.currentBattle.enemyParty;
  if (party.some(p => p && isLimitedTrainerPokemon(p))) {
    const ledger = getLedger();
    // Recreate the persistent Tera state of the same owner after a wave checkpoint
    // is reloaded, without spending/queuing a second Tera action.
    const tera = party.find(p => p?.id === ledger.owners.tera && isLimitedTrainerPokemon(p));
    if (tera && !tera.isTerastallized) {
      tera.isTerastallized = true;
      tera.updateSpritePipelineData();
    }
    persist(ledger);
  }
}

/** Mega/Max usage reserves that member for the remainder of the battle.
 * Tera/Z are one-shot, including the same user's later actions. */
export function canUseTrainerGimmick(p: Pokemon, kind: TrainerGimmick): boolean {
  if (!useLedger(p)) return true;
  const { owners } = getLedger();
  // Check live forms too, including an ability-driven form change.
  for (const member of globalScene.currentBattle.enemyParty) {
    if (!member || !isLimitedTrainerPokemon(member)) continue;
    for (const active of activeKinds(member)) claim(owners, active, member.id);
  }
  if (kinds.some(other => other !== kind && owners[other] === p.id)) return false;
  const owner = owners[kind];
  return owner === undefined || ((kind === "mega" || kind === "max") && owner === p.id);
}

export function tryUseTrainerGimmick(p: Pokemon, kind: TrainerGimmick): boolean {
  if (!useLedger(p)) return true;
  if (!canUseTrainerGimmick(p, kind)) return false;
  const ledger = getLedger();
  if (!claim(ledger.owners, kind, p.id)) return false;
  (p as EnemyPokemon).trainerGimmickUsed = kind;
  persist(ledger);
  console.info("[HARD_TRAINER_GIMMICK_USED]", { wave: globalScene.currentBattle.waveIndex, id: p.id, kind });
  return true;
}

export function canSelectTrainerMove(p: Pokemon, moveId: MoveId): boolean {
  if (!isTrainerZMove(moveId)) return true;
  if (!canUseTrainerGimmick(p, "z")) return false;
  if (!useLedger(p)) return true;
  // A second enemy in a double must choose a normal move while its partner
  // already has a Z-move command. No resource is consumed until MovePhase.
  const battle = globalScene.currentBattle;
  return !battle.enemyParty.some(other => {
    if (!other || other.id === p.id || !isLimitedTrainerPokemon(other) || !other.isActive(true)) return false;
    const command = battle.turnCommands?.[other.getBattlerIndex()];
    return command?.command === Command.FIGHT && !command.skip && !!command.move && isTrainerZMove(command.move.move);
  });
}

export function tryUseTrainerMove(p: Pokemon, moveId: MoveId): boolean {
  return !isTrainerZMove(moveId) || tryUseTrainerGimmick(p, "z");
}
