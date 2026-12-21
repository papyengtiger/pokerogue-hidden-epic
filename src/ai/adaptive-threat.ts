/** Run-start-only threat profile. Does not inspect current party, IVs or items. */
export interface AdaptiveThreatProfile {
  tier: number;
  chance: number;
  rerolls: number;
  maxCandidateBst: number;
}

export function normalizeStartingBst(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(2000, Math.floor(value)))
    : 0;
}

export function getStartingThreatTier(value: unknown): number {
  const bst = normalizeStartingBst(value);
  if (bst >= 680) return 5;
  if (bst >= 600) return 4;
  if (bst >= 570) return 3;
  if (bst >= 530) return 2;
  if (bst >= 490) return 1;
  return 0;
}

export function buildAdaptiveThreatProfile(value: unknown, waveIndex: number): AdaptiveThreatProfile | null {
  const bst = normalizeStartingBst(value);
  const tier = getStartingThreatTier(bst);
  if (!tier || !Number.isFinite(waveIndex) || waveIndex < 1) {
    return null;
  }
  return {
    tier,
    chance: [0, 25, 35, 45, 55, 65][tier],
    rerolls: [0, 2, 2, 3, 3, 4][tier],
    // Gradual opening: no instant flood of 600+ BST enemies on wave 1.
    maxCandidateBst: Math.min(720, bst + 30, 420 + tier * 25 + Math.floor(waveIndex * 3)),
  };
}

/** Keep the original roll unless a stronger, bounded and legal candidate exists. */
export function canPromoteSpecies(currentBst: number, candidateBst: number, profile: AdaptiveThreatProfile): boolean {
  return Number.isFinite(currentBst) && Number.isFinite(candidateBst)
    && candidateBst > currentBst && candidateBst <= profile.maxCandidateBst;
}

/** Respect the same early legendary gates used by the biome generator. */
export function isAdaptiveLegendAllowed(species: {
  subLegendary?: boolean;
  legendary?: boolean;
  mythical?: boolean;
  baseTotal: number;
}, difficultyWave: number): boolean {
  return !(species.subLegendary || species.legendary || species.mythical)
    || difficultyWave >= (species.baseTotal >= 660 ? 80 : 55);
}
