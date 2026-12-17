import type { BiomeId } from "#enums/biome-id";

// 현재 전투 객체에만 귀속. 발견/보상 상태를 정리해도 다음 전투를 만들기 전까지 유지.
// SelectBiomePhase에서 읽은 뒤에도 newBattle(lastBattle)의 isNewBiome 판정에 필요합니다.
let destinations = new WeakMap<object, BiomeId>();
export function resetTrapWarpState(): void {
  destinations = new WeakMap();
}

export function setTrapWarpDestination(battle: object, biome: BiomeId): void {
  if (!destinations.has(battle)) {
    destinations.set(battle, biome);
  }
}

export function getTrapWarpDestination(battle: object | null | undefined): BiomeId | undefined {
  return battle ? destinations.get(battle) : undefined;
}
