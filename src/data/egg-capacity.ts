/** Normal maximum number of simultaneously held eggs. */
export const MAX_EGG_COUNT = 999;

/** Validate the entire transaction before consuming a voucher or candy. */
export function canAddEggs(eggCount: number, amount = 1): boolean {
  return (
    Number.isSafeInteger(eggCount)
    && eggCount >= 0
    && Number.isSafeInteger(amount)
    && amount > 0
    && eggCount + amount <= MAX_EGG_COUNT
  );
}

/** Show the real capacity even if an older translation mentions the former limit. */
export function formatEggCapacityError(message: string): string {
  return message.replace(/\b99\b/g, String(MAX_EGG_COUNT));
}
