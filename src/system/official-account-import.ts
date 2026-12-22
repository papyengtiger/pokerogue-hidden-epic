/**
 * Hidden Epic offline account migration. Uses only whitelisted fields from the
 * official 1.12.3.x export. No session data, official code, or user identifiers
 * are written into a Hidden Epic account.
 */
type JsonObject = Record<string, unknown>;
type EntryMap = Record<string, JsonObject>;

const SHORT_KEYS: Record<string, string> = {
  seenAttr: "$sa", caughtAttr: "$ca", natureAttr: "$na",
  seenCount: "$s", caughtCount: "$c", hatchedCount: "$hc", ivs: "$i",
  eggMoves: "$em", candyCount: "$x", friendship: "$f",
  abilityAttr: "$a", passiveAttr: "$pa", valueReduction: "$vr",
  classicWinCount: "$wc",
};
const MAX_COUNT = 0x7fffffff;
const MAX_FILE = 8 * 1024 * 1024;
export const OFFICIAL_IMPORT_MAX_FILE = MAX_FILE;

function object(value: unknown): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid account object");
  }
  return value as JsonObject;
}

function integer(value: unknown, max = MAX_COUNT): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > max) {
    throw new Error("Invalid account integer");
  }
  return value;
}

function bits(value: unknown): bigint {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
    return BigInt(value);
  }
  if (typeof value === "string" && /^[0-9]{1,80}$/.test(value)) {
    return BigInt(value);
  }
  throw new Error("Invalid dex attributes");
}

function field(entry: JsonObject, key: string): unknown {
  const short = SHORT_KEYS[key];
  if (Object.hasOwn(entry, key) && short && Object.hasOwn(entry, short)) {
    throw new Error("Ambiguous account field");
  }
  return Object.hasOwn(entry, key) ? entry[key] : short ? entry[short] : undefined;
}

function ivs(value: unknown): number[] {
  if (!Array.isArray(value) || value.length !== 6) {
    throw new Error("Invalid IV array");
  }
  return value.map(stat => integer(stat, 31));
}

function entries(value: unknown): EntryMap {
  const result = object(value);
  const keys = Object.keys(result);
  if (keys.length === 0 || keys.length > 5000) {
    throw new Error("Invalid species count");
  }
  for (const key of keys) {
    if (!/^[1-9][0-9]{0,6}$/.test(key)) {
      throw new Error("Invalid species ID");
    }
    object(result[key]);
  }
  return result as EntryMap;
}

export interface OfficialAccount {
  version: string;
  dex: EntryMap;
  starters: EntryMap;
  vouchers: JsonObject;
}

/** Parse the decrypted export, not the target project's normal save parser. */
export function parseOfficialAccount(json: string): OfficialAccount {
  if (json.length === 0 || json.length > MAX_FILE) {
    throw new Error("Invalid export length");
  }
  const raw = object(JSON.parse(json));
  if (typeof raw.gameVersion !== "string" || !/^v?1\.12\.3\.[0-3]$/.test(raw.gameVersion)) {
    throw new Error("Unsupported official save version");
  }
  // Account exports have these fields; sessions and Hidden Epic extensions do not qualify.
  if (["party", "enemyParty", "waveIndex", "roguePoints", "storageItems", "officialImportCompleted"]
    .some(key => Object.hasOwn(raw, key))) {
    throw new Error("Not an official account export");
  }
  integer(raw.trainerId, 0xffffffff);
  integer(raw.secretId, 0xffffffff);
  if (integer(raw.timestamp, Number.MAX_SAFE_INTEGER) === 0) {
    throw new Error("Invalid timestamp");
  }
  object(raw.gameStats);
  object(raw.unlocks);
  if (!Array.isArray(raw.eggs)) {
    throw new Error("Invalid account eggs");
  }
  const dex = entries(raw.dexData);
  const starters = entries(raw.starterData);
  const vouchers = object(raw.voucherCounts);
  for (const e of Object.values(dex)) {
    bits(field(e, "seenAttr"));
    bits(field(e, "caughtAttr"));
    integer(field(e, "natureAttr"), 0x3ffffff);
    for (const k of ["seenCount", "caughtCount", "hatchedCount"]) {
      integer(field(e, k));
    }
    ivs(field(e, "ivs"));
  }
  for (const e of Object.values(starters)) {
    integer(field(e, "eggMoves"), 15);
    integer(field(e, "passiveAttr"), 3);
    integer(field(e, "abilityAttr"), 7);
    integer(field(e, "valueReduction"), 2);
    for (const k of ["candyCount", "friendship"]) {
      integer(field(e, k));
    }
  }
  for (const key of ["0", "1", "2", "3"]) {
    integer(vouchers[key] ?? 0);
  }
  return { version: raw.gameVersion, dex, starters, vouchers };
}

export interface ImportRules {
  /** Reject unknown IDs and mask out absent or non-unlockable forms. */
  dexMask(id: number): bigint | undefined;
  abilityMask(id: number): number;
  passiveAvailable(id: number): boolean;
  eggOwner(id: number): number;
  /** Unfiltered family pool; return eligible, non-secret stable slot numbers. */
  normalEggSlots(id: number, entry: JsonObject): number[];
  voucherKeys: readonly string[];
}

export interface ImportReport {
  dexEntries: number;
  starterEntries: number;
  newEggMoves: number;
  unlockedPassives: number;
  skippedSpecies: number;
}

function existingNumber(value: unknown): number {
  return integer(value ?? 0, Number.MAX_SAFE_INTEGER);
}

function dexBits(value: unknown): bigint {
  return bits(value ?? 0);
}

function saveBits(value: bigint): number | string {
  return value <= 0x80000000n ? Number(value) : value.toString();
}

/** Preserve signed 32-bit save words. */
function word(value: unknown): number {
  if (value == null) {
    return 0;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) {
    throw new Error("Invalid target egg word");
  }
  return value | 0;
}

function transferEggCount(entry: JsonObject, slots: number[], count: number): number {
  const pages = entry.eggMovePages == null ? [] : entry.eggMovePages;
  if (!Array.isArray(pages)) {
    throw new Error("Invalid target egg pages");
  }
  const words = [word(entry.eggMoves), ...pages.map(word)];
  const eligible = [...new Set(slots)].filter(slot => Number.isInteger(slot) && slot >= 4 && slot < 4096);
  const unlocked = (slot: number) => ((words[Math.floor(slot / 32)] ?? 0) & (1 << (slot % 32))) !== 0;
  let missing = Math.max(0, count - eligible.filter(unlocked).length);
  let added = 0;
  for (const slot of eligible) {
    if (!missing) {
      break;
    }
    if (!unlocked(slot)) {
      const page = Math.floor(slot / 32);
      while (words.length <= page) {
        words.push(0);
      }
      words[page] |= 1 << (slot % 32);
      missing--;
      added++;
    }
  }
  if (added) {
    entry.eggMoves = words[0];
    if (words.length > 1) {
      entry.eggMovePages = words.slice(1);
    }
  }
  return added;
}

/**
 * Clone the full target snapshot then modify only the migration allowlist.
 * Balances use max, not addition. The completed flag commits with the balances
 * in the same local save write; the offline profile can migrate only once.
 */
export function mergeOfficialAccount(targetJson: string, source: OfficialAccount, rules: ImportRules):
  { json: string; report: ImportReport } {
  const target = object(JSON.parse(targetJson));
  if (target.officialImportCompleted === true) {
    throw new Error("Official account already imported");
  }
  const dex = entries(target.dexData);
  const starters = entries(target.starterData);
  const vouchers = object(target.voucherCounts);
  const report: ImportReport = { dexEntries: 0, starterEntries: 0, newEggMoves: 0, unlockedPassives: 0, skippedSpecies: 0 };

  for (const [id, src] of Object.entries(source.dex)) {
    const mask = rules.dexMask(Number(id));
    if (mask === undefined || !Object.hasOwn(dex, id)) {
      report.skippedSpecies++;
      continue;
    }
    const dst = dex[id];
    for (const key of ["seenAttr", "caughtAttr"]) {
      const attr = bits(field(src, key));
      // Keep an unlocked base form if an incompatible alternate form was discarded.
      let compatible = attr & mask;
      if (attr !== 0n && compatible !== 0n && (compatible >> 7n) === 0n) {
        compatible |= mask & 128n;
      }
      dst[key] = saveBits(dexBits(dst[key]) | compatible);
    }
    dst.seenAttr = saveBits(dexBits(dst.seenAttr) | dexBits(dst.caughtAttr));
    dst.natureAttr = existingNumber(dst.natureAttr) | integer(field(src, "natureAttr"), 0x3ffffff);
    dst.ivs = ivs(dst.ivs).map((v, i) => Math.max(v, ivs(field(src, "ivs"))[i]));
    for (const key of ["seenCount", "caughtCount", "hatchedCount"]) {
      dst[key] = Math.max(existingNumber(dst[key]), integer(field(src, key)));
    }
    report.dexEntries++;
  }

  const familyCounts = new Map<number, number>();
  for (const [id, src] of Object.entries(source.starters)) {
    if (!Object.hasOwn(starters, id) || rules.dexMask(Number(id)) === undefined) {
      continue;
    }
    const dst = starters[id];
    dst.abilityAttr = existingNumber(dst.abilityAttr) | (integer(field(src, "abilityAttr"), 7) & rules.abilityMask(Number(id)));
    for (const key of ["candyCount", "friendship", "valueReduction"]) {
      dst[key] = Math.max(existingNumber(dst[key]), integer(field(src, key)));
    }
    // Preserve the user's selected index and enabled/disabled state when already unlocked.
    if ((integer(field(src, "passiveAttr"), 3) & 1) && rules.passiveAvailable(Number(id))) {
      const existingAttr = existingNumber(dst.passiveAttr);
      const existingUnlocks = existingNumber(dst.passiveUnlocks ?? (existingAttr & 1 ? 1 : 0));
      if (!existingUnlocks) {
        dst.passiveUnlocks = 1;
        dst.passiveIndex = 0;
        dst.passiveAttr = existingAttr | 1 | (integer(field(src, "passiveAttr"), 3) & 2);
        report.unlockedPassives++;
      }
    }
    const count = integer(field(src, "eggMoves"), 15).toString(2).replace(/0/g, "").length;
    const owner = rules.eggOwner(Number(id));
    familyCounts.set(owner, Math.max(familyCounts.get(owner) ?? 0, count));
    report.starterEntries++;
  }

  for (const [owner, count] of familyCounts) {
    const id = String(owner);
    if (count && Object.hasOwn(starters, id)) {
      report.newEggMoves += transferEggCount(starters[id], rules.normalEggSlots(owner, starters[id]), count);
    }
  }
  if (!report.dexEntries || !report.starterEntries) {
    throw new Error("No compatible collection data");
  }
  for (let i = 0; i < 4; i++) {
    const key = rules.voucherKeys[i];
    if (key !== undefined && Object.hasOwn(vouchers, key)) {
      vouchers[key] = Math.max(existingNumber(vouchers[key]), integer(source.vouchers[String(i)] ?? 0));
    }
  }
  target.officialImportCompleted = true;
  target.timestamp = Date.now();
  return { json: JSON.stringify(target), report };
}
