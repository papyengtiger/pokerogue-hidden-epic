import { globalScene } from "#app/global-scene";
import { allSpecies } from "#data/data-lists";
import { getMarkTier } from "#data/mark";
import { kecleonShopManager } from "#data/kecleon-shop/kecleon-shop-manager";
import { isImportantMysteryMonsterBattle } from "#data/mystery-monster-escape";
import { MarkId } from "#enums/mark-id";
import { MarkTier } from "#enums/mark-tier";
import { ModifierTier } from "#enums/modifier-tier";
import { UiMode } from "#enums/ui-mode";
import { Button } from "#enums/buttons";
import { TextStyle } from "#enums/text-style";
import type { Pokemon } from "#field/pokemon";
import { addTextObject } from "#ui/text";
import type Phaser from "phaser";

type ShinyTier = 0 | 1 | 2 | 3;
type AutoRerollSettings = { lockTier: number; rerollMax: number };
type Settings = AutoRerollSettings & { shinyTier: ShinyTier; mark: number; hidden: boolean; legendary: boolean; master: boolean; species: number[] };
type AutoAction = { phase: object; mode: UiMode; action: () => boolean; due: number };
type Option = { label: string; handler: () => boolean; keepOpen?: boolean };
const STORAGE_KEY = "hiddenEpic.endlessAutoCapture.v1";
const MARKS = ["커먼 이상", "레어 이상", "로그 이상", "에픽 이상", "레전더리 이상", "미스터리 이상", "스페셜"];
const LOCK_TIERS = [
  { tier: -1, name: "OFF" },
  { tier: ModifierTier.COMMON, name: "커먼 이상" },
  { tier: ModifierTier.GREAT, name: "그레이트 이상" },
  { tier: ModifierTier.ULTRA, name: "울트라 이상" },
  { tier: ModifierTier.ROGUE, name: "로그 이상" },
  { tier: ModifierTier.MASTER, name: "마스터 이상" },
] as const;
const REROLL_COUNTS = [0, 1, 2, 3, 5, 10, 20, 50, 100] as const;
const DEFAULTS: Settings = {
  shinyTier: 1, mark: MarkTier.COMMON, hidden: false, legendary: false, master: false, species: [],
  lockTier: -1, rerollMax: 0,
};
const DELAY = 400;

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
    return {
      // Migrate the old on/off filter without discarding other saved settings.
      shinyTier: [0, 1, 2, 3].includes(s.shinyTier) ? s.shinyTier as ShinyTier
        : s.shiny === false ? 0 : DEFAULTS.shinyTier,
      mark: Number.isInteger(s.mark) && s.mark >= -1 && s.mark <= MarkTier.SPECIAL ? s.mark : DEFAULTS.mark,
      hidden: s.hidden === true, legendary: s.legendary === true, master: s.master === true,
      species: Array.isArray(s.species) ? [...new Set<number>(s.species.filter((n: unknown) => Number.isInteger(n) && Number(n) > 0))] : [],
      // Restore settings used by the current SelectModifierPhase. Never start
      // spending money for an older account that has no explicit reroll setting.
      lockTier: LOCK_TIERS.some(({tier}) => tier === s.lockTier) ? s.lockTier : DEFAULTS.lockTier,
      rerollMax: Number.isSafeInteger(s.rerollMax) && s.rerollMax >= 0 ? s.rerollMax : DEFAULTS.rerollMax,
    };
  } catch { return { ...DEFAULTS, species: [] }; }
}
let settings = loadSettings();
let enabled = false;
// Presentation preference only: hiding the buttons never starts or stops a run.
let panelShown = true;
let runMode: object | undefined;
let pending: AutoAction | undefined;
let reason = "";
let attempts = new Map<number, number>();
let attemptBattle: object | undefined;
let autoCapture: { battle: object; id: number } | undefined;

let owner: typeof globalScene | undefined;
let control: Phaser.GameObjects.Container | undefined;
let toggle: Phaser.GameObjects.Text | undefined;
let background: Phaser.GameObjects.Rectangle | undefined;
let lastMessageInput = 0;
let detachControl: (() => void) | undefined;

function activeMode(): boolean {
  return !!globalScene?.gameMode?.isEndless && !!globalScene.currentBattle
    && !(globalScene.currentBattle as any).isPracticeBattle;
}
function syncRun(): boolean {
  if (!activeMode()) {
    enabled = false; pending = undefined; runMode = undefined; autoCapture = undefined;
    return false;
  }
  if (runMode !== globalScene.gameMode) {
    runMode = globalScene.gameMode; enabled = false; pending = undefined; autoCapture = undefined;
    panelShown = true;
    reason = ""; attempts.clear(); attemptBattle = undefined;
  }
  if (attemptBattle !== globalScene.currentBattle) {
    attemptBattle = globalScene.currentBattle; attempts.clear(); autoCapture = undefined;
  }
  return true;
}
function persist(): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* private storage unavailable */ }
}
export function isEndlessAutoEnabled(): boolean { return syncRun() && enabled; }
export function pauseEndlessAuto(message: string): false {
  if (enabled) {
    enabled = false;
    reason = message;
    console.info("[ENDLESS_AUTO_PAUSE]", message);
    refreshLabel();
  }
  return false;
}
function refreshLabel(): void {
  toggle?.setText(enabled ? "도주런 ON" : reason ? "도주런 OFF · " + reason : "도주런 OFF");
  background?.setFillStyle(enabled ? 0x206949 : 0x423747, 0.95);
}
function setAutoEnabled(value: boolean): void {
  if (!syncRun()) return;
  enabled = value;
  reason = "";
  if (pending) pending.due = Date.now() + DELAY;
  refreshLabel();
  console.info("[ENDLESS_AUTO_TOGGLE]", enabled ? "ON" : "OFF");
}
function toggleAuto(): void {
  if (!syncRun() || (!enabled && !canShow(globalScene.ui.getMode()))) return;
  setAutoEnabled(!enabled);
}
/** Evaluate the same configured OR conditions for matching and prioritizing. */
function getAutoCaptureCriteria(p: Pokemon) {
  if (!p || p.isFainted() || p.hasTrainer() || p.isMysteryMonster()) return undefined;
  let mark = -1;
  if (settings.mark >= 0) {
    for (const id of [p.mark, p.fusionMark]) {
      if (id == null || id === MarkId.NONE) continue;
      try {
        const tier = getMarkTier(id);
        if (Number.isInteger(tier) && tier >= settings.mark && tier <= MarkTier.SPECIAL) {
          mark = Math.max(mark, tier);
        }
      } catch { /* ignore invalid or obsolete mark IDs */ }
    }
  }
  const form = p.getSpeciesForm(true);
  const fusionForm = p.fusionSpecies ? p.getFusionSpeciesForm(true) : undefined;
  const hidden = settings.hidden && ((!!form.abilityHidden && p.abilityIndex === form.getAbilityCount() - 1)
    || (!!fusionForm?.abilityHidden && p.fusionAbilityIndex === fusionForm.getAbilityCount() - 1));
  // A fusion matches if either genuinely shiny component is exactly the selected tier.
  const shiny = settings.shinyTier !== 0 && (
    (p.isBaseShiny() && p.variant + 1 === settings.shinyTier)
    || (p.isFusionShiny() && p.fusionVariant + 1 === settings.shinyTier)
  );
  const legendary = settings.legendary && !!(p.species.legendary || p.species.subLegendary || p.species.mythical);
  const species = settings.species.includes(p.species.speciesId)
    || (!!p.fusionSpecies && settings.species.includes(p.fusionSpecies.speciesId));
  return { mark, shiny, hidden, legendary, species };
}

/** Primary priority: how many distinct enabled conditions the Pokemon satisfies (0–5). */
export function getAutoCaptureRank(p: Pokemon): number {
  const c = getAutoCaptureCriteria(p);
  return c ? Number(c.mark >= 0) + Number(c.shiny) + Number(c.hidden) + Number(c.legendary) + Number(c.species) : 0;
}

/** Tie-break by the rarity of the actual matching marks/shiny; always below 100.
 * command-phase.ts reserves 100 points per rank and 1000 for quest targets.
 */
export function getAutoCaptureBonus(p: Pokemon): number {
  const c = getAutoCaptureCriteria(p);
  return c ? (c.mark >= 0 ? c.mark + 1 : 0) + (c.shiny ? settings.shinyTier : 0) : 0;
}

export function matchesAutoCapture(p: Pokemon): boolean {
  return getAutoCaptureRank(p) > 0;
}
/** Per reward presentation; SelectModifierPhase owns costs, locks and reward-budget checks. */
export function getAutoRerollSettings(): AutoRerollSettings {
  return { lockTier: settings.lockTier, rerollMax: settings.rerollMax };
}
export function allowAutoMasterBall(): boolean { return settings.master; }
export function countAutoCaptureAttempts(id: number): number { syncRun(); return attempts.get(id) ?? 0; }
export function noteAutoCapture(id: number): void {
  if (!isEndlessAutoEnabled()) return;
  attempts.set(id, (attempts.get(id) ?? 0) + 1);
  autoCapture = { battle: globalScene.currentBattle, id };
}
export function clearAutoCapture(): void { autoCapture = undefined; }
export function shouldAutoKeepFullParty(id: number): boolean {
  return isEndlessAutoEnabled() && autoCapture?.battle === globalScene.currentBattle && autoCapture.id === id;
}

function selectMenu(options: Option[]): void {
  void globalScene.ui.setOverlayMode(UiMode.MENU_OPTION_SELECT, { options, maxOptions: 8 });
}
function nextMenu(open: () => void): boolean {
  void globalScene.ui.revertMode().then(ok => { if (ok && activeMode()) open(); });
  return true;
}
function openSpeciesPage(species: typeof allSpecies, page: number): void {
  const rows = species.slice(page * 20, page * 20 + 20);
  selectMenu([
    ...rows.map(s => ({
      label: (settings.species.includes(s.speciesId) ? "● " : "○ ") + s.speciesId + " " + s.name,
      handler: () => {
        settings.species = settings.species.includes(s.speciesId)
          ? settings.species.filter(id => id !== s.speciesId) : [...settings.species, s.speciesId];
        persist();
        return nextMenu(() => openSpeciesPage(species, page));
      }, keepOpen: true,
    })),
    ...(page > 0 ? [{ label: "이전 페이지", handler: () => nextMenu(() => openSpeciesPage(species, page - 1)), keepOpen: true }] : []),
    ...((page + 1) * 20 < species.length ? [{ label: "다음 페이지", handler: () => nextMenu(() => openSpeciesPage(species, page + 1)), keepOpen: true }] : []),
    { label: "설정으로", handler: () => nextMenu(openSettings), keepOpen: true },
  ]);
}
function openSpeciesGroups(): void {
  const species = allSpecies.filter(s => s && s.isCatchable()).sort((a,b) => a.speciesId - b.speciesId);
  const groups: Option[] = [];
  for (let i = 0; i < species.length; i += 100) {
    const group = species.slice(i, i + 100);
    groups.push({ label: "도감 " + group[0].speciesId + " ~ " + group[group.length - 1].speciesId,
      handler: () => nextMenu(() => openSpeciesPage(group, 0)), keepOpen: true });
  }
  groups.push({ label: "설정으로", handler: () => nextMenu(openSettings), keepOpen: true });
  selectMenu(groups);
}
function openShinyTierSettings(): void {
  selectMenu([
    ...([1, 2, 3, 0] as ShinyTier[]).map(tier => ({
      label: (settings.shinyTier === tier ? "● " : "○ ") + (tier === 0 ? "이로치 OFF" : "이로치 " + tier + "단계"),
      handler: () => { settings.shinyTier = tier; persist(); return nextMenu(openSettings); },
      keepOpen: true,
    })),
    { label: "설정으로", handler: () => nextMenu(openSettings), keepOpen: true },
  ]);
}
function getLockTierName(): string {
  return LOCK_TIERS.find(({ tier }) => tier === settings.lockTier)?.name ?? "OFF";
}
function openRerollCountSettings(): void {
  // Keep the current stored count selectable even if it predates these presets.
  const counts = [...new Set<number>([...REROLL_COUNTS, settings.rerollMax])].sort((a,b) => a - b);
  selectMenu([
    ...counts.map(count => ({
      label: (settings.rerollMax === count ? "● " : "○ ") + (count === 0 ? "자동 리롤 OFF" : "최대 " + count + "회"),
      handler: () => { settings.rerollMax = count; persist(); return nextMenu(openRerollSettings); },
      keepOpen: true,
    })),
    { label: "리롤 설정으로", handler: () => nextMenu(openRerollSettings), keepOpen: true },
  ]);
}
function openRerollLockSettings(): void {
  selectMenu([
    ...LOCK_TIERS.map(({ tier, name }) => ({
      label: (settings.lockTier === tier ? "● " : "○ ") + name,
      handler: () => { settings.lockTier = tier; persist(); return nextMenu(openRerollSettings); },
      keepOpen: true,
    })),
    { label: "리롤 설정으로", handler: () => nextMenu(openRerollSettings), keepOpen: true },
  ]);
}
function openRerollSettings(): void {
  selectMenu([
    { label: "최대 리롤: " + (settings.rerollMax === 0 ? "OFF" : settings.rerollMax + "회"),
      handler: () => nextMenu(openRerollCountSettings), keepOpen: true },
    { label: "등급 고정: " + getLockTierName(),
      handler: () => nextMenu(openRerollLockSettings), keepOpen: true },
    { label: "설정으로", handler: () => nextMenu(openSettings), keepOpen: true },
  ]);
}
function openSettings(): void {
  if (!syncRun()) return;
  // Configuration never consumes a turn. Resume only after the player explicitly re-enables.
  enabled = false; reason = ""; refreshLabel();
  const flip = (key: "hidden" | "legendary" | "master", label: string): Option => ({
    label: label + ": " + (settings[key] ? "ON" : "OFF"),
    handler: () => { settings[key] = !settings[key]; persist(); return nextMenu(openSettings); }, keepOpen: true,
  });
  selectMenu([
    { label: "이로치: " + (settings.shinyTier === 0 ? "OFF" : settings.shinyTier + "단계"),
      handler: () => nextMenu(openShinyTierSettings), keepOpen: true },
    { label: "증표: " + (settings.mark < 0 ? "OFF" : MARKS[settings.mark]), keepOpen: true,
      handler: () => { settings.mark = settings.mark >= MarkTier.SPECIAL ? -1 : settings.mark + 1; persist(); return nextMenu(openSettings); } },
    flip("hidden", "숨겨진 특성"),
    flip("legendary", "전설·환상·준전설"),
    flip("master", "마스터볼 허용"),
    { label: "지정 종 선택 (" + settings.species.length + "종)", handler: () => nextMenu(openSpeciesGroups), keepOpen: true },
    { label: "지정 종 초기화", handler: () => { settings.species = []; persist(); return nextMenu(openSettings); }, keepOpen: true },
    { label: "자동 리롤 설정 (" + (settings.rerollMax === 0 ? "OFF" : settings.rerollMax + "회") + ")",
      handler: () => nextMenu(openRerollSettings), keepOpen: true },
    { label: "닫기", handler: () => true },
  ]);
}
function canShow(mode: UiMode): boolean {
  return [UiMode.COMMAND, UiMode.FIGHT, UiMode.TARGET_SELECT, UiMode.MESSAGE, UiMode.MODIFIER_SELECT].includes(mode);
}
function canConfigure(): boolean {
  return [UiMode.COMMAND, UiMode.MODIFIER_SELECT].includes(globalScene.ui.getMode());
}
function refreshControlVisibility(inRun: boolean, mode: UiMode): void {
  control?.setVisible(inRun && panelShown && canShow(mode));
}
function togglePanelVisibility(): void {
  if (!syncRun() || !globalScene.ui || !canShow(globalScene.ui.getMode())) return;
  panelShown = !panelShown;
  refreshControlVisibility(true, globalScene.ui.getMode());
}
function setupControl(): void {
  if (!syncRun() || !globalScene.uiContainer?.active) return;
  if (owner === globalScene && control?.active) return;
  detachControl?.();
  owner = globalScene;
  const scene = globalScene;
  control = scene.add.container(0, 0);
  background = scene.add.rectangle(0, 0, 116, 14, 0x423747, 0.95).setStrokeStyle(0.7, 0xa8b5a8);
  toggle = addTextObject(0, 0, "도주런 OFF", TextStyle.WINDOW_ALT, { fontSize: "44px" }).setOrigin(0.5);
  background.setInteractive({ useHandCursor: true }).on("pointerdown", toggleAuto);
  const cfg = scene.add.rectangle(78, 0, 38, 14, 0x423747, 0.95).setStrokeStyle(0.7, 0xa8b5a8);
  const cfgText = addTextObject(78, 0, "설정", TextStyle.WINDOW_ALT, { fontSize: "44px" }).setOrigin(0.5);
  cfg.setInteractive({ useHandCursor: true }).on("pointerdown", () => { if (canConfigure()) openSettings(); });
  control.add([background, toggle, cfg, cfgText]);
  scene.uiContainer.add(control);
  // Field status and money occupy the corners; this is a compact centre control.
  control.setPosition(scene.scaledCanvas.width / 2 - 24, 49);

  // F8 / Shift+F8 belong only to the presentation, not automation. The
  // pointer button above exclusively controls ON/OFF, even after hiding.
  const key = (event: KeyboardEvent): void => {
    if ((event.code !== "F8" && event.key !== "F8") || event.ctrlKey || event.altKey || event.metaKey
      || owner !== scene || globalScene !== scene || !control?.active || !scene.ui
      || (event.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")
      || !syncRun() || !canShow(scene.ui.getMode())) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) togglePanelVisibility();
  };
  const cfgKey = (event?: KeyboardEvent) => {
    // The settings shortcut works even when the control bar is manually hidden.
    if (!event?.repeat && control?.active && owner === scene && canConfigure()) openSettings();
  };
  window.addEventListener("keydown", key, true);
  scene.input.keyboard?.on("keydown-F9", cfgKey);
  scene.events.on("update", tick);
  const cleanup = () => {
    scene.events.off("shutdown", cleanup);
    scene.events.off("update", tick);
    window.removeEventListener("keydown", key, true);
    scene.input.keyboard?.off("keydown-F9", cfgKey);
    control?.destroy(); control = undefined; background = undefined; toggle = undefined; owner = undefined;
    enabled = false; pending = undefined; runMode = undefined; autoCapture = undefined;
    panelShown = true;
    detachControl = undefined;
  };
  detachControl = cleanup;
  scene.events.once("shutdown", cleanup);
  refreshLabel();
}
const MESSAGE_PHASES = new Set([
  "MessagePhase", "MovePhase", "MoveEffectPhase", "DamagePhase", "FaintPhase", "VictoryPhase",
  "AttemptCapturePhase", "MonsterHouseCaptureTargetPhase", "AttemptRunPhase", "BattleEndPhase", "TurnEndPhase",
  "PokemonHealPhase", "LevelUpPhase", "ExpPhase", "SwitchSummonPhase", "SummonPhase", "ReturnPhase",
]);
function tick(): void {
  if (!control?.active || !globalScene.ui) return;
  const inRun = syncRun();
  const mode = globalScene.ui.getMode();
  refreshControlVisibility(inRun, mode);
  if (!inRun) return;
  if (control.visible && globalScene.uiContainer?.active && globalScene.uiContainer.getIndex(control) !== globalScene.uiContainer.length - 1) globalScene.uiContainer.bringToTop(control);
  if (!enabled) return;
  // Never choose a scripted story, shop, quest, evolution, party release or other confirmation.
  if (kecleonShopManager.isTheftBattleActive() || isImportantMysteryMonsterBattle()) {
    pauseEndlessAuto("특수 전투"); return;
  }
  const phase = globalScene.phaseManager.getCurrentPhase();
  const now = Date.now();
  if (pending && pending.phase !== phase) pending = undefined;
  if (pending?.mode === mode && now >= pending.due) {
    const action = pending;
    pending = undefined;
    try {
      if (!action.action()) {
        if (enabled) pauseEndlessAuto("수동 선택");
        // A manual resume after a pause must work on the same presentation.
        if (globalScene.phaseManager.getCurrentPhase() === action.phase) pending ??= { ...action, due: now + DELAY };
      }
    } catch (e) {
      console.error("[ENDLESS_AUTO_ACTION]", e);
      pauseEndlessAuto("오류");
      // Keep the real phase's action available for an explicit retry.
      if (globalScene.phaseManager.getCurrentPhase() === action.phase) pending ??= { ...action, due: now + DELAY };
    }
  } else if (mode === UiMode.MESSAGE && phase && MESSAGE_PHASES.has(phase.phaseName) && now - lastMessageInput >= DELAY) {
    lastMessageInput = now;
    // Existing input handler alone decides whether a text prompt can advance.
    globalScene.ui.processInput(Button.ACTION);
  } else if ([UiMode.CONFIRM, UiMode.PARTY, UiMode.MENU_OPTION_SELECT, UiMode.OPTION_SELECT].includes(mode)) {
    pauseEndlessAuto("수동 선택");
  }
}
export function registerEndlessAutoAction(phase: object, mode: UiMode, action: () => boolean): void {
  if (!syncRun()) return;
  setupControl();
  if (!syncRun()) return;
  pending = { phase, mode, action, due: Date.now() + DELAY };
}
