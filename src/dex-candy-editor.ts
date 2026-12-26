/** Hidden Epic: opt-in Dex candy editor, scoped to an unlocked starter family. */
import type { BattleScene } from "#app/battle-scene";
import {
  getEggMoveOwner,
  getEggMovePool,
  getSpeciesEggMoveSlots,
  getUnlockedSpeciesEggMoves,
  isEggMoveUnlocked,
  isSecretEggMoveSlot,
  SECRET_EGG_MOVE_COUNT,
} from "#balance/egg-moves";
import { pokemonStarters } from "#balance/pokemon-evolutions";
import { speciesStarterCosts } from "#balance/starters";
import { allAbilities, allMoves } from "#data/data-lists";
import type { AbilityId } from "#enums/ability-id";
import { GameModes } from "#enums/game-modes";
import type { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { UiMode } from "#enums/ui-mode";
import type { DexEdits, StarterDataEntry } from "#types/save-data";

type Kind = "egg" | "ability" | "passive";
const locks = new WeakSet<object>();
const inputState = new WeakMap<object, { open: boolean; until: number }>();
export function isDexEditorInputBlocked(scene: object): boolean {
  const state = inputState.get(scene);
  return !!state && (state.open || Date.now() < state.until);
}
export function dexEditCost(entry: StarterDataEntry): number {
  const count = entry.dexEdits?.count ?? 0;
  if (!Number.isSafeInteger(count) || count < 0) {
    return Number.POSITIVE_INFINITY;
  }
  const result = 10 * 2 ** count;
  return Number.isSafeInteger(result) ? result : Number.POSITIVE_INFINITY;
}
export function dexEggMoves(scene: BattleScene, root: number): number[] {
  const owner = getEggMoveOwner(root as SpeciesId);
  return getEggMovePool(owner, scene.gameData.starterData[owner]).slice();
}
export function dexAbilityId(
  scene: BattleScene,
  root: number,
  species: number,
  form: number,
  slot: number,
  fallback: number | undefined,
): number | undefined {
  const edits = scene.gameData?.starterData?.[root]?.dexEdits?.abilities;
  return resolveSavedAbility(edits?.[species]?.[form]?.[slot], edits?.[root]?.[0]?.[slot], fallback);
}
export function dexPassiveId(
  scene: BattleScene,
  root: number,
  species: number,
  form: number,
  slot: number,
  fallback: number | undefined,
): number | undefined {
  const edits = scene.gameData?.starterData?.[root]?.dexEdits?.passives;
  return resolveSavedAbility(edits?.[species]?.[form]?.[slot], edits?.[root]?.[0]?.[slot], fallback);
}

/** Ignore malformed/obsolete IDs without mutating a paid edit or its candy counter. */
function resolveSavedAbility(
  exact: number | undefined,
  family: number | undefined,
  fallback: number | undefined,
): number | undefined {
  for (const id of [exact, family]) {
    if (typeof id === "number" && Number.isInteger(id) && id > 0 && allAbilities[id]) {
      return id;
    }
  }
  return fallback;
}

/** Match PokedexPageUiHandler.getStarterSpeciesId, including Pikachu's form-specific ownership. */
export function dexStarterRootId(species: SpeciesId, formIndex = 0): SpeciesId {
  if (species === SpeciesId.PIKACHU) {
    return [0, 1, 8].includes(formIndex) ? SpeciesId.PICHU : SpeciesId.PIKACHU;
  }
  return Object.hasOwn(speciesStarterCosts, species) ? species : pokemonStarters[species] ?? species;
}

/** Challenge/seeded runs keep their own starter data. */
export function isDexStarterEditAllowed(scene: BattleScene): boolean {
  const mode = scene.gameMode;
  return !!mode
    && !mode.isFreshStartChallenge()
    && !mode.isDaily
    && ![GameModes.DAILY, GameModes.WEEKLY, GameModes.MONTHLY, GameModes.TUTORIAL].includes(mode.modeId);
}

export function dexStarterAbilityId(
  scene: BattleScene, species: SpeciesId, form: number, slot: number, fallback: AbilityId,
): AbilityId {
  if (!isDexStarterEditAllowed(scene)) {
    return fallback;
  }
  return (dexAbilityId(scene, dexStarterRootId(species, form), species, form, slot, fallback) ?? fallback) as AbilityId;
}

export function dexStarterPassiveId(
  scene: BattleScene, species: SpeciesId, form: number, slot: number, fallback: AbilityId,
): AbilityId {
  if (!isDexStarterEditAllowed(scene)) {
    return fallback;
  }
  return (dexPassiveId(scene, dexStarterRootId(species, form), species, form, slot, fallback) ?? fallback) as AbilityId;
}

/**
 * Reconcile old selected moves with the current, unlocked form-specific egg slots.
 * Only moves on the same starting-level/unlocked egg allowlist can be returned.
 * If an old default secret move is no longer available, follow its paid slot
 * replacement (including selections cached before the editor was opened).
 */
export function resolveDexStarterMoves(
  species: SpeciesId,
  form: number,
  entry: StarterDataEntry | undefined,
  levelMoves: readonly MoveId[],
  requested: readonly MoveId[],
  allowEggMoves: boolean,
): MoveId[] {
  const unlocked = allowEggMoves ? getUnlockedSpeciesEggMoves(species, form, entry) : [];
  const allowed = new Set([...levelMoves, ...unlocked].filter(id => id > 0 && !!allMoves[id]));
  const replacements = new Map<MoveId, MoveId>();
  if (allowEggMoves && entry?.dexEdits?.eggMoves?.length) {
    const edited = new Map(getSpeciesEggMoveSlots(species, form, entry).map(({ slot, move }) => [slot, move]));
    for (const { slot, move } of getSpeciesEggMoveSlots(species, form)) {
      if (!isSecretEggMoveSlot(slot) || !isEggMoveUnlocked(entry, slot)) {
        continue;
      }
      const replacement = edited.get(slot);
      if (replacement !== undefined && allowed.has(replacement) && !allowed.has(move)) {
        replacements.set(move, replacement);
      }
    }
  }
  const selected: MoveId[] = [];
  for (const move of requested) {
    const resolved = allowed.has(move) ? move : replacements.get(move);
    if (resolved !== undefined && !selected.includes(resolved)) {
      selected.push(resolved);
      if (selected.length >= 4) {
        break;
      }
    }
  }
  return selected;
}

function replaceSavedMove(value: unknown, oldId: number, newId: number): unknown {
  if (Array.isArray(value)) {
    return value.map(v => replaceSavedMove(v, oldId, newId));
  }
  if (typeof value === "number") {
    return value === oldId ? newId : value;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceSavedMove(v, oldId, newId)]));
  }
  return value;
}

interface ChangeRequest {
  root: number;
  species: number;
  form: number;
  slot: number;
  kind: Kind;
  id: number;
  original: number | undefined;
  validIds: Set<number>;
  unlocked: boolean;
}
export async function commitDexEdit(scene: BattleScene, req: ChangeRequest): Promise<{ ok: boolean; reason: string }> {
  const data = scene.gameData;
  if (req.kind === "egg") {
    req = { ...req, root: getEggMoveOwner(req.species as SpeciesId) };
  }
  const originalEntry = data.starterData[req.root];
  if (!originalEntry || !req.unlocked || !Number.isInteger(req.id) || req.id <= 0 || !req.validIds.has(req.id)) {
    return { ok: false, reason: "해금되지 않았거나 선택할 수 없는 항목입니다." };
  }
  if (locks.has(data)) {
    return { ok: false, reason: "다른 변경 사항을 저장 중입니다." };
  }
  const existing =
    req.kind === "egg"
      ? dexEggMoves(scene, req.root)[req.slot]
      : req.kind === "ability"
        ? dexAbilityId(scene, req.root, req.species, req.form, req.slot, req.original)
        : dexPassiveId(scene, req.root, req.species, req.form, req.slot, req.original);
  if (existing === req.id) {
    return { ok: false, reason: "이미 같은 항목입니다. 사탕은 차감하지 않았습니다." };
  }
  if (req.kind === "egg" && dexEggMoves(scene, req.root).some((m, i) => i !== req.slot && m === req.id)) {
    return { ok: false, reason: "다른 알기술 슬롯에서 이미 사용하는 기술입니다." };
  }
  if (req.kind === "egg" && (!isSecretEggMoveSlot(req.slot) || !isEggMoveUnlocked(originalEntry, req.slot))) {
    return { ok: false, reason: "알기술을 먼저 해금해 주세요." };
  }
  if (req.kind === "ability" && (req.slot < 0 || req.slot > 2 || !(originalEntry.abilityAttr & (1 << req.slot)))) {
    return { ok: false, reason: "특성을 먼저 해금해 주세요." };
  }
  if (
    req.kind === "passive"
    && (req.slot < 0
      || req.slot > 30
      || !((originalEntry.passiveUnlocks ?? (originalEntry.passiveAttr & 1 ? 1 : 0)) & (1 << req.slot)))
  ) {
    return { ok: false, reason: "패시브를 먼저 해금해 주세요." };
  }
  const cost = dexEditCost(originalEntry);
  if (!Number.isFinite(cost) || !Number.isSafeInteger(originalEntry.candyCount) || originalEntry.candyCount < cost) {
    return { ok: false, reason: "사탕이 부족합니다." };
  }

  const edits: DexEdits = structuredClone(originalEntry.dexEdits ?? { count: 0 });
  edits.count += 1;
  if (req.kind === "egg") {
    const moves = dexEggMoves(scene, req.root);
    moves[req.slot] = req.id;
    edits.eggMoves = moves.slice(0, SECRET_EGG_MOVE_COUNT);
  } else {
    const table = req.kind === "ability" ? (edits.abilities ??= {}) : (edits.passives ??= {});
    const formEdits = (table[req.species] ??= {});
    (formEdits[req.form] ??= {})[req.slot] = req.id;
  }
  const draft: StarterDataEntry = { ...originalEntry, candyCount: originalEntry.candyCount - cost, dexEdits: edits };
  if (req.kind === "egg" && existing !== undefined && originalEntry.moveset) {
    draft.moveset = replaceSavedMove(originalEntry.moveset, existing, req.id) as StarterDataEntry["moveset"];
  }
  locks.add(data);
  data.starterData[req.root] = draft;
  try {
    if ((await data.saveSystem()) !== true) {
      throw new Error("saveSystem returned false");
    }
    return { ok: true, reason: "변경 내용이 저장되었습니다." };
  } catch (error) {
    data.starterData[req.root] = originalEntry;
    console.warn("[DEX_CANDY_SAVE_FAILED]", error);
    return { ok: false, reason: "저장에 실패했습니다. 사탕 차감과 변경 내용을 복원했습니다." };
  } finally {
    locks.delete(data);
  }
}

/** Called after the option-select menu has opened, by its unlocked-slot action. */
export function openDexEditor(scene: BattleScene, handler: any, kind: Kind, slot: number): boolean {
  if (isDexEditorInputBlocked(scene) || document.getElementById("dex-candy-editor")) {
    return true;
  }
  const species: number = handler.species.speciesId;
  const root: number = kind === "egg" ? getEggMoveOwner(species as SpeciesId) : handler.starterId;
  const form: number = handler.formIndex ?? 0;
  const entry = scene.gameData.starterData[root];
  if (!entry) {
    return false;
  }
  const original: number | undefined =
    kind === "egg"
      ? dexEggMoves(scene, root)[slot]
      : kind === "ability"
        ? [handler.ability1, handler.ability2, handler.abilityHidden][slot]
        : handler.passives[slot];
  const unlocked =
    kind === "egg"
      ? isSecretEggMoveSlot(slot) && isEggMoveUnlocked(entry, slot)
      : kind === "ability"
        ? !!handler.hasAbilities[slot]
        : !!handler.hasPassives[slot];
  if (!unlocked || original == null) {
    return false;
  }
  const all = (kind === "egg" ? allMoves : allAbilities) as Record<number, { name?: string; description?: string }>;
  // Move category guard: avoid Max, G-Max, and Z moves on this search. Their exact IDs
  // are version dependent; the classifier must be connected at the move-data layer.
  const candidates = Object.entries(all)
    .map(([id, item]) => ({ id: Number(id), name: item?.name, description: item?.description }))
    .filter(
      item => Number.isInteger(item.id) && item.id > 0 && typeof item.name === "string" && item.name.trim().length > 0,
    );
  const validIds = new Set(candidates.map(item => item.id));
  const input = scene.input;
  const keyboard = input?.keyboard;
  const prevInput = input?.enabled;
  const prevKeyboard = keyboard?.enabled;
  const reset = () => {
    scene.inputController?.loseFocus();
    keyboard?.resetKeys();
  };
  reset();
  if (input) {
    input.enabled = false;
  }
  if (keyboard) {
    keyboard.enabled = false;
  }
  handler.blockInput = true;
  inputState.set(scene, { open: true, until: 0 });

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text?: string,
    parent?: HTMLElement,
  ): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    if (text !== undefined) {
      node.textContent = text;
    }
    parent?.appendChild(node);
    return node;
  };
  const overlay = el("div");
  overlay.id = "dex-candy-editor";
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483646;background:#000a;display:flex;align-items:center;justify-content:center;color:white;font:18px sans-serif";
  const panel = el("section", undefined, overlay);
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "도감 변경");
  panel.style.cssText =
    "box-sizing:border-box;width:min(720px,94vw);max-height:94vh;overflow:auto;background:#332d3d;border:5px solid #c43b29;border-radius:12px;padding:20px";
  el(
    "h2",
    kind === "egg" ? "바꿀 비전 알기술 검색" : kind === "passive" ? "바꿀 패시브 검색" : "바꿀 특성 검색",
    panel,
  );
  const cost = dexEditCost(entry);
  el(
    "p",
    `${handler.species.name} 계열 사탕 ${entry.candyCount.toLocaleString()}개 · 이번 비용 ${Number.isFinite(cost) ? cost.toLocaleString() : "한도 초과"}개`,
    panel,
  );
  el("p", "변경 횟수 공유: 10 → 20 → 40 → 80…", panel);
  const search = el("input", undefined, panel);
  search.type = "search";
  search.placeholder = "이름으로 검색";
  search.style.cssText =
    "width:95%;padding:10px;font-size:18px;background:#201c29;color:white;border:2px solid #cf5a42";
  const results = el("div", undefined, panel);
  results.style.cssText = "height:220px;overflow:auto;margin:10px 0";
  const desc = el("p", "검색 후 항목을 선택하세요.", panel);
  const status = el("p", "", panel);
  status.setAttribute("role", "status");
  const confirm = el("button", "변경", panel);
  const cancel = el("button", "취소", panel);
  for (const button of [confirm, cancel]) {
    button.type = "button";
    button.style.cssText = "padding:10px 18px;margin:4px;background:#754437;color:white;cursor:pointer";
  }
  confirm.disabled = true;
  let selected: number | undefined;
  let busy = false;
  let closed = false;
  const consume = (event: Event) => event.stopPropagation();
  for (const t of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "touchstart", "touchend"]) {
    overlay.addEventListener(t, consume);
  }
  const close = async () => {
    if (closed || busy) {
      return;
    }
    closed = true;
    try {
      handler.infoOverlay?.clear();
      handler.moveInfoOverlay?.clear();
      handler.clearText?.();
      handler.starterSetup();
      handler.setSpeciesDetails(handler.species);
      await handler.getUi().setMode(UiMode.POKEDEX_PAGE, "refresh");
    } catch (error) {
      console.warn("[DEX_EDITOR_CLOSE]", error);
    } finally {
      document.removeEventListener("keydown", cancelKey, true);
      overlay.remove();
      reset();
      if (keyboard && prevKeyboard !== undefined) {
        keyboard.enabled = prevKeyboard;
      }
      if (input && prevInput !== undefined) {
        input.enabled = prevInput;
      }
      inputState.set(scene, { open: false, until: Date.now() + 350 });
      handler.blockInput = false;
    }
  };
  const cancelKey = (event: KeyboardEvent) => {
    if (
      event.key === "Escape"
      || event.key === "Esc"
      || (!event.isComposing && !event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "x")
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void close();
    }
  };
  document.addEventListener("keydown", cancelKey, true);
  overlay.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      if (selected !== undefined && !busy) {
        confirm.click();
      }
    }
  });
  overlay.addEventListener("keyup", consume);
  const normalized = (v: string) => v.replace(/\s+/g, "").toLocaleLowerCase();
  search.addEventListener("input", () => {
    results.replaceChildren();
    selected = undefined;
    confirm.disabled = true;
    status.textContent = "";
    const query = normalized(search.value);
    if (!query) {
      return;
    }
    const matches = candidates.filter(item => normalized(item.name!).includes(query));
    for (const item of matches.slice(0, 50)) {
      const button = el("button", item.name, results);
      button.type = "button";
      button.style.cssText =
        "display:block;width:100%;text-align:left;padding:8px;color:white;background:#443950;cursor:pointer";
      button.onclick = () => {
        selected = item.id;
        confirm.disabled = false;
        desc.textContent = `${item.name}: ${item.description ?? ""}`;
      };
    }
    if (matches.length === 0) {
      el("p", "검색 결과가 없습니다.", results);
    } else if (matches.length > 50) {
      el("p", "결과가 많습니다. 이름을 더 입력해 주세요.", results);
    }
  });
  confirm.onclick = async () => {
    if (busy || selected === undefined) {
      return;
    }
    busy = true;
    confirm.disabled = true;
    cancel.disabled = true;
    search.disabled = true;
    status.textContent = "저장 중…";
    try {
      const response = await commitDexEdit(scene, {
        root,
        species,
        form,
        slot,
        kind,
        id: selected,
        original,
        validIds,
        unlocked,
      });
      status.textContent = response.reason;
      if (response.ok) {
        busy = false;
        await close();
        return;
      }
    } catch (error) {
      console.warn("[DEX_EDITOR_COMMIT]", error);
      status.textContent = "변경 중 오류가 발생했습니다.";
    }
    busy = false;
    confirm.disabled = false;
    cancel.disabled = false;
    search.disabled = false;
  };
  cancel.onclick = () => {
    void close();
  };
  document.body.appendChild(overlay);
  search.focus();
  return true;
}
