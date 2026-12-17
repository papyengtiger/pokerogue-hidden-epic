/** Shared The Other league schedule. Both rounds contain four Elite Four battles and a champion. */
export const THEOTHER_LEAGUE_ROUNDS = [
  [192, 194, 196, 198, 200],
  [282, 284, 286, 288, 290],
] as const;

export function isTheOtherLeagueWave(wave: number): boolean {
  return THEOTHER_LEAGUE_ROUNDS.some(round => round.some(floor => floor === wave));
}

/** A multi-wave side event must end before the next protected league encounter. */
export function capTheOtherLeagueEventEnd(startWave: number, endWave: number): number {
  for (const round of THEOTHER_LEAGUE_ROUNDS) {
    for (const wave of round) {
      if (wave >= startWave && wave <= endWave) {
        return wave - 1;
      }
    }
  }
  return endWave;
}
