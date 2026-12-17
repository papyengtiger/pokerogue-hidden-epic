import { globalScene } from "#app/global-scene";
import { getMarkTitle } from "#data/mark";
import { monsterHouseManager } from "#data/monster-house/monster-house-manager";
import { AbilityAttr } from "#enums/ability-attr";
import { BattleType } from "#enums/battle-type";
import { DexAttr } from "#enums/dex-attr";
import { MarkId } from "#enums/mark-id";
import { UiMode } from "#enums/ui-mode";
import type { Pokemon } from "#field/pokemon";
import { IvScannerModifier } from "#modifiers/modifier";

/** IV_SCANNER의 기존 ID와 클래스명은 저장 호환성을 위해 유지한다. */
export function canUseRogueScanner(): boolean {
  const battle = globalScene.currentBattle;
  return (
    !!battle
    && battle.battleType === BattleType.WILD
    && monsterHouseManager.isActive()
    && monsterHouseManager.getWaveIndex() === battle.waveIndex
    && !!globalScene.findModifier(m => m instanceof IvScannerModifier && m.getStackCount() > 0)
  );
}

interface ScannerMember {
  pokemon: Pokemon;
  boss: boolean;
  name: string;
  caught: boolean;
  seen: boolean;
  newDexAttr: boolean;
  shiny: string;
  formRegistration: string;
  shinyRegistration: string;
  abilityRegistration?: string;
  markRegistration?: string;
  hiddenAbility: boolean;
  mark: string;
}

function readMember(pokemon: Pokemon): ScannerMember {
  const species = pokemon.species;
  const gameData = globalScene.gameData;
  const dexEntry = gameData.dexData[species.speciesId];
  // 스타터/도감 화면과 동일한 caughtAttr 기준. 구형 저장 데이터의 숫자/문자열 비트도 정상화.
  const caughtAttr = BigInt(dexEntry?.caughtAttr ?? 0n);
  const seen = BigInt(dexEntry?.seenAttr ?? 0n) !== 0n;
  // 실제 포획 시 해금 가능한 플래그만 비교한다. 메가 등 비해금 폼은 제외.
  const mask = species.getFullUnlocksData();
  const unlockableAttr = pokemon.getDexAttr() & mask;
  const formAttr = globalScene.gameData.getFormAttr(pokemon.formIndex);
  const shinyAttr = pokemon.isShiny()
    ? DexAttr.SHINY
      | (pokemon.variant >= 2 ? DexAttr.VARIANT_3 : pokemon.variant === 1 ? DexAttr.VARIANT_2 : DexAttr.DEFAULT_VARIANT)
    : DexAttr.NON_SHINY;
  const registration = (attr: bigint): string => {
    const unlockable = attr & mask;
    if (unlockable !== attr) {
      return "별도 해금 대상 아님";
    }
    return (caughtAttr & attr) === attr ? "등록" : "미등록";
  };
  const form = pokemon.fusionSpecies ? pokemon.getFusionSpeciesForm(true) : pokemon.getSpeciesForm(true);
  const abilityIndex = pokemon.fusionSpecies ? pokemon.fusionAbilityIndex : pokemon.abilityIndex;
  const shiny = pokemon.isShiny() ? "★".repeat(Math.min(3, Math.max(1, pokemon.variant + 1))) : "";
  // 터몽도감의 특성 조회와 동일하게 실제 스타터(진화 계열의 루트) 해금 자료를 사용.
  // 종족 등록 자체는 루트가 아닌 해당 종의 dexEntry만 사용한다.
  const rootId = pokemon.getSpeciesForm(true).getRootSpeciesId(true);
  const starter = gameData.starterData[rootId] ?? gameData.starterData[species.speciesId];
  const abilityBit =
    pokemon.abilityIndex === 1 && !species.ability2 ? AbilityAttr.ABILITY_HIDDEN : 1 << pokemon.abilityIndex;
  const abilityRegistration =
    starter && !pokemon.fusionSpecies ? ((starter.abilityAttr & abilityBit) !== 0 ? "등록" : "미등록") : undefined;
  const markRegistration =
    pokemon.mark == null || pokemon.mark === MarkId.NONE
      ? "해당 없음"
      : starter && !pokemon.fusionSpecies
        ? starter.marks?.includes(pokemon.mark)
          ? "등록"
          : "미등록"
        : undefined;
  return {
    pokemon,
    boss: monsterHouseManager.isBossPokemon(pokemon),
    name: pokemon.fusionSpecies ? pokemon.getName(false) : species.getName(pokemon.formIndex),
    caught: caughtAttr !== 0n,
    seen,
    newDexAttr: (caughtAttr & unlockableAttr) !== unlockableAttr,
    shiny,
    formRegistration: registration(formAttr),
    shinyRegistration: registration(shinyAttr),
    abilityRegistration,
    markRegistration,
    hiddenAbility: !!form.abilityHidden && abilityIndex === form.getAbilityCount() - 1,
    mark: pokemon.mark != null && pokemon.mark !== MarkId.NONE ? getMarkTitle(pokemon.mark) || "증표 있음" : "",
  };
}

function hasNewCollectionAttr(member: ScannerMember): boolean {
  return member.newDexAttr || member.abilityRegistration === "미등록" || member.markRegistration === "미등록";
}

function dexLabel(member: ScannerMember): string {
  return member.caught ? "등록" : "미등록";
}

// 새 수집 요소가 있어도 종족 자체의 "등록" 상태는 그대로 유지한다.
function collectionLabel(member: ScannerMember): string {
  return member.caught && hasNewCollectionAttr(member) ? " [신규]" : "";
}

/** 포획 대상 선택창도 동일한 종족/신규 요소 판정을 사용한다. 스캐너가 없으면 표시하지 않는다. */
export function getRogueScannerDexBadge(pokemon: Pokemon): string {
  if (!canUseRogueScanner()) {
    return "";
  }
  const member = readMember(pokemon);
  return `[${dexLabel(member)}]${collectionLabel(member)}`;
}

function readHouse() {
  if (!canUseRogueScanner()) {
    return null;
  }

  // enemyParty/필드 인덱스는 교체 시 변하므로 매니저의 원본 roster와 고유 ID를 사용.
  const alive: Pokemon[] = monsterHouseManager.getAliveMembers();
  const members = alive.map(readMember);
  const boss = members.find(member => member.boss);
  const minions = members.filter(member => !member.boss);
  const total = monsterHouseManager.getTotalEnemies();
  const remaining = monsterHouseManager.getRemainingEnemies();
  return { boss, minions, total, remaining };
}

/** 조우 시 요약, 전투 중에도 최신 상태로 다시 계산한다. */
export function getRogueScannerSummary(): string[] {
  const house = readHouse();
  if (!house) {
    return [];
  }

  const { boss, minions, total, remaining } = house;
  const newSpeciesCount = minions.filter(member => !member.caught).length;
  const newAttrCount = minions.filter(member => member.caught && hasNewCollectionAttr(member)).length;
  const pages = [
    `로그스캐너 분석 완료! 소굴 ${monsterHouseManager.getRank()}등급\n전체 ${total}마리 / 남은 개체 ${remaining}마리`,
    `부하 ${minions.length}마리 (최초 ${Math.max(0, total - 1)}마리)\n우두머리 ${boss ? "1마리" : "확인되지 않음"}`,
  ];
  if (boss) {
    pages.push(
      `우두머리: ${boss.shiny}${boss.name}\nLv.${boss.pokemon.level} / 도감 ${dexLabel(boss)}${collectionLabel(boss)}`,
    );
  }
  pages.push(
    `부하 중 도감 미등록 ${newSpeciesCount}마리 / 등록 중 신규 요소 ${newAttrCount}마리\n전투 메뉴의 SCAN에서 상세 정보를 확인할 수 있다!`,
  );
  return pages;
}

export function showRogueScannerPages(pages: string[], done: () => void): void {
  const next = (index: number): void => {
    if (index >= pages.length) {
      done();
      return;
    }
    globalScene.ui.showText(pages[index], null, () => next(index + 1), 0, true);
  };
  next(0);
}

function memberPages(member: ScannerMember): string[] {
  const p = member.pokemon;
  const ability = p.getAbility(true)?.name ?? "알 수 없음";
  const pages = [
    `${member.boss ? "우두머리" : "부하"}: ${member.shiny}${member.name}\nLv.${p.level} / HP ${Math.max(0, p.hp)}/${p.getMaxHp()}`,
    `종족 도감: ${dexLabel(member)}${!member.caught && member.seen ? " (조우만 기록)" : ""}\n수집 요소: ${member.caught ? (hasNewCollectionAttr(member) ? "신규 있음" : "등록된 요소") : "신규 종족"}`,
    `특성: ${ability}${member.hiddenAbility ? " (숨겨진 특성)" : ""}`,
    `폼 등록: ${member.formRegistration}\n이로치 속성 등록: ${member.shinyRegistration}`,
    `이로치: ${member.shiny || "아님"}\n증표: ${member.mark || "없음"}`,
  ];
  // 동일 종의 폼/이로치 속성은 caughtAttr로, 특성/증표는 별개의 저장 필드로 판정한다.
  pages.push(
    `특성 등록: ${member.abilityRegistration ?? "별도 판정 불가"}\n증표 등록: ${member.markRegistration ?? "별도 판정 불가"}`,
  );
  return pages;
}

/** 읽기 전용 목록. 어떠한 전투 명령, 포획, RNG, 저장/도감 해금도 실행하지 않는다. */
export function openRogueScannerMenu(returnToCommand: () => void, isCommandActive: () => boolean): boolean {
  const house = readHouse();
  if (!house || !isCommandActive()) {
    return false;
  }

  const ui = globalScene.ui;
  if (ui.getMode() !== UiMode.COMMAND) {
    return false;
  }
  let closing = false;
  const showPages = (pages: string[]): boolean => {
    if (closing) {
      return false;
    }
    closing = true;
    // setOverlayMode가 쌓은 COMMAND를 반드시 pop한다. setMode(MESSAGE)만 하면
    // modeChain에 오래된 COMMAND가 남아 이후 다른 메뉴가 잘못 복귀할 수 있다.
    void ui.revertMode().then(restored => {
      if (!restored || !isCommandActive() || ui.getMode() !== UiMode.COMMAND) {
        return;
      }
      return ui.setMode(UiMode.MESSAGE).then(() => {
        if (isCommandActive()) {
          showRogueScannerPages(pages, returnToCommand);
        }
      });
    });
    return true;
  };

  const optionFor = (member: ScannerMember, index?: number) => ({
    label: `${member.boss ? "[보스]" : String((index ?? 0) + 1) + "."} ${member.shiny}${member.name} [${dexLabel(member)}]${collectionLabel(member)}`,
    handler: () => showPages(memberPages(member)),
    keepOpen: true,
  });

  const options = [
    {
      label: `소굴 ${monsterHouseManager.getRank()}등급 / 남은 ${house.remaining}/${house.total}마리`,
      handler: () => showPages(getRogueScannerSummary()),
      keepOpen: true,
    },
  ];
  if (house.boss) {
    options.push(optionFor(house.boss));
  }
  options.push(...house.minions.map((member, index) => optionFor(member, index)));
  options.push({
    label: "닫기",
    handler: () => {
      if (closing) {
        return false;
      }
      closing = true;
      // 단순 닫기/취소는 기존 COMMAND를 그대로 복구한다.
      void ui.revertMode();
      return true;
    },
    keepOpen: true,
  });

  // 기존 소굴 포획 UI와 동일한 스크롤 overlay. CANCEL은 기본 overlay 복귀 경로를 사용.
  ui.setOverlayMode(UiMode.MENU_OPTION_SELECT, { options, maxOptions: 8, xOffset: 72, yOffset: 24 });
  return true;
}
