import { MysteryMonsterId } from "#enums/mystery-monster-id";

/** HP-based form changes belong to the monster, not a gate or wave. */
export interface MysteryMonsterFormChange {
  readonly id: MysteryMonsterId;
  readonly threshold: number;
}

export const mysteryMonsterFormChanges: Readonly<Partial<Record<MysteryMonsterId, MysteryMonsterFormChange>>> = {
  [MysteryMonsterId.ROBOKID]: { id: MysteryMonsterId.ROBOKID_BERSERK, threshold: 0.5 },
  [MysteryMonsterId.MFO]: { id: MysteryMonsterId.MNO248, threshold: 0.5 },
  [MysteryMonsterId.MNO248]: { id: MysteryMonsterId.MNO248_BERSERK, threshold: 0.25 },
};

export function getMysteryMonsterNextForm(id: MysteryMonsterId): MysteryMonsterFormChange | undefined {
  return mysteryMonsterFormChanges[id];
}

/** Accept only the original species or its reachable forward forms. */
export function isMysteryMonsterFormOf(original: MysteryMonsterId, current: MysteryMonsterId): boolean {
  const visited = new Set<MysteryMonsterId>();
  let id: MysteryMonsterId | undefined = original;
  while (id !== undefined && !visited.has(id)) {
    if (id === current) {
      return true;
    }
    visited.add(id);
    id = getMysteryMonsterNextForm(id)?.id;
  }
  return false;
}

/** Compare as a multiset, permitting valid transformations without accepting extra members. */
export function matchesMysteryMonsterForms(
  expected: readonly MysteryMonsterId[],
  actual: readonly (MysteryMonsterId | undefined)[],
): boolean {
  if (expected.length !== actual.length || actual.some(id => id === undefined)) {
    return false;
  }
  const used = new Set<number>();
  const match = (index: number): boolean => {
    if (index === expected.length) {
      return true;
    }
    for (let i = 0; i < actual.length; i++) {
      if (used.has(i) || !isMysteryMonsterFormOf(expected[index], actual[i]!)) {
        continue;
      }
      used.add(i);
      if (match(index + 1)) {
        return true;
      }
      used.delete(i);
    }
    return false;
  };
  return match(0);
}
