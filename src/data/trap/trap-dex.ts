import type { TrapType } from "#enums/trap-type";
import { TRAP_DEFINITIONS } from "./trap-definition";

export type TrapDexEvent = "discovered" | "activated" | "disarmed";
export interface TrapDexRecord {
  discovered: boolean;
  activated: boolean;
  disarmed: boolean;
}
export type TrapDexData = Record<string, TrapDexRecord>;
export function trapDexKey(type: TrapType, variant = 1): string {
  return `${type}:${variant}`;
}
export function getTrapDexEntries(data: TrapDexData) {
  return TRAP_DEFINITIONS.flatMap(def =>
    Array.from({ length: def.variants?.length ?? 1 }, (_, i) => {
      const key = trapDexKey(def.type, i + 1);
      return {
        key,
        type: def.type,
        grade: def.grade,
        variant: i + 1,
        name: def.variants ? `${def.name} (${def.variants[i]})` : def.name,
        ...(data[key] ?? { discovered: false, activated: false, disarmed: false }),
      };
    }),
  );
}
export function normalizeTrapDex(value: unknown): TrapDexData {
  const result: TrapDexData = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return result;
  }
  const input = value as Record<string, Partial<TrapDexRecord>>;
  for (const { key } of getTrapDexEntries({})) {
    const record = input[key];
    if (!record || typeof record !== "object") {
      continue;
    }
    const activated = record.activated === true;
    const disarmed = record.disarmed === true;
    if (record.discovered === true || activated || disarmed) {
      result[key] = { discovered: true, activated, disarmed };
    }
  }
  return result;
}
export function recordTrapDex(data: TrapDexData, type: TrapType, variant: number, event: TrapDexEvent): void {
  const def = TRAP_DEFINITIONS.find(d => d.type === type);
  if (!def || !Number.isInteger(variant) || variant < 1 || variant > (def.variants?.length ?? 1)) {
    return;
  }
  const key = trapDexKey(type, variant);
  const old = data[key] ?? { discovered: false, activated: false, disarmed: false };
  data[key] = { ...old, discovered: true, [event]: true };
}
