import { ApiRequestError } from './api.ts';
import { looksLikeRoomCode } from './groundShare.ts';
import { normalizeJoinCode } from './normalize.ts';
import type { GroundSystem } from './screen.ts';
import type { GameHandle } from '../types.ts';
import { joinByCode as joinStarGrunt } from './starGruntApi.ts';
import { joinByCode as joinDirtside } from './dirtsideApi.ts';

export type GroundCodeResult =
  | { kind: 'found'; system: GroundSystem; handle: GameHandle }
  | { kind: 'not-found' }
  | { kind: 'limited'; message: string }
  | { kind: 'error'; message: string };

const missLifetimeMs = 20_000;
const misses = new Map<string, number>();

export function forgetGroundCodeMisses(): void {
  misses.clear();
}

/** One ground miss can use two lookups; with Full Thrust's lookup the worst case is three of the shared twenty per minute. */
export async function resolveGroundCode(
  code: string,
  engines: { stargrunt: boolean; dirtside: boolean },
): Promise<GroundCodeResult> {
  const normalized = normalizeJoinCode(code);
  const enabled = (['stargrunt', 'dirtside'] as const).filter((system) => engines[system]);
  if (!looksLikeRoomCode(normalized) || enabled.length === 0) return { kind: 'not-found' };

  const missedAt = misses.get(normalized);
  if (missedAt !== undefined) {
    if (Date.now() - missedAt < missLifetimeMs) return { kind: 'not-found' };
    misses.delete(normalized);
  }

  for (const system of enabled) {
    try {
      const handle = system === 'stargrunt' ? await joinStarGrunt(normalized) : await joinDirtside(normalized);
      return { kind: 'found', system, handle };
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) continue;
      const message = error instanceof Error ? error.message : 'That did not work.';
      if (error instanceof ApiRequestError && error.status === 429) return { kind: 'limited', message };
      return { kind: 'error', message };
    }
  }

  misses.set(normalized, Date.now());
  return { kind: 'not-found' };
}
