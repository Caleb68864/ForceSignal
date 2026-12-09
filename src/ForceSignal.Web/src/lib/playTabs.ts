import type { MatchSnapshot } from '../types.ts';

export const playTabOrder = ['phase', 'map', 'ships', 'log'] as const;
export type PlayTab = (typeof playTabOrder)[number];
export type PhaseTabKind = 'orders' | 'fire';

export function phaseTabKind(phase: string): PhaseTabKind {
  return phase === 'Firing' ? 'fire' : 'orders';
}

export function playTabLabel(tab: PlayTab, phase: string): string {
  switch (tab) {
    case 'phase':
      return phaseTabKind(phase) === 'fire' ? 'Fire' : 'Orders';
    case 'map':
      return 'Play Map';
    case 'ships':
      return 'Ships';
    case 'log':
      return 'Log';
  }
}

export function playPhaseKey(snapshot: MatchSnapshot, meId: string): string {
  const base = `${snapshot.matchId}:${snapshot.turnNumber}:${snapshot.phase}`;
  if (snapshot.phase !== 'Firing') {
    return base;
  }

  return `${base}:${snapshot.firingParticipantId === meId ? 'mine' : 'other'}`;
}

export function tabAfterChange(current: PlayTab, previousKey: string | null, nextKey: string): PlayTab {
  return previousKey === null || previousKey !== nextKey ? 'phase' : current;
}
