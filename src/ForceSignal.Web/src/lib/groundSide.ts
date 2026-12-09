import type { GroundSystem } from './screen.ts';

export type GroundSide = { kind: 'both' } | { kind: 'side'; side: string };
export const bothSides: GroundSide = { kind: 'both' };
export const groundSideKeyPrefix = 'forcesignal.ground-side';

function keyFor(system: GroundSystem, gameId: string): string {
  return `${groundSideKeyPrefix}.${system}.${gameId}`;
}

export function readGroundSide(system: GroundSystem, gameId: string, sides: readonly string[]): GroundSide {
  try {
    const raw = localStorage.getItem(keyFor(system, gameId));
    if (!raw) return bothSides;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return bothSides;
    const record = value as Record<string, unknown>;
    if (record.kind === 'both') return bothSides;
    if (record.kind !== 'side' || typeof record.side !== 'string') return bothSides;
    const side = record.side.trim();
    if (!side || !sides.some((candidate) => candidate.trim().toLocaleLowerCase() === side.toLocaleLowerCase())) return bothSides;
    return { kind: 'side', side: record.side };
  } catch {
    return bothSides;
  }
}

export function writeGroundSide(system: GroundSystem, gameId: string, choice: GroundSide): void {
  try {
    localStorage.setItem(keyFor(system, gameId), JSON.stringify(choice));
  } catch {
    // A phone without writable storage keeps the shared-side behaviour.
  }
}

export function forgetGroundSide(system: GroundSystem, gameId: string): void {
  try {
    localStorage.removeItem(keyFor(system, gameId));
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

export function controlsSide(choice: GroundSide, side: string | null | undefined): boolean {
  if (choice.kind === 'both' || side == null || !side.trim()) return true;
  return choice.side.trim().toLocaleLowerCase() === side.trim().toLocaleLowerCase();
}

export function sideWords(choice: GroundSide): string {
  return choice.kind === 'both' ? 'both sides' : choice.side;
}
