import type { MatchSnapshot } from '../types.ts';

type PlayState = Pick<MatchSnapshot, 'phase' | 'turnNumber' | 'orderStatuses'> & { battleOver?: unknown };

export function playHasStarted(snapshot: PlayState): boolean {
  if (snapshot.phase === 'FleetSetup') return false;
  if (snapshot.phase === 'OrderEntry' && snapshot.turnNumber === 1) {
    return snapshot.orderStatuses.some((status) => status.isCommitted);
  }
  return true;
}

export function shipProfilesLocked(snapshot: PlayState): boolean {
  return playHasStarted(snapshot);
}

export function canReopenSetup(snapshot: PlayState): boolean {
  return snapshot.phase === 'OrderEntry' && !playHasStarted(snapshot) && !snapshot.battleOver;
}
