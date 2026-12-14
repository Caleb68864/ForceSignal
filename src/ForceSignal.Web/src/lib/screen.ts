import type { GameHandle } from '../types.ts';
import { formatPhase } from './format.ts';
import { phaseWords } from './groundNextStep.ts';

export type Screen = 'home' | 'setup' | 'play' | 'debrief';
export type GroundSystem = 'stargrunt' | 'dirtside';
export type RouteSystem = 'fullthrust' | GroundSystem | null;
export type LinkState = 'live' | 'reconnecting' | 'offline';
export type GroundStatus = {
  system: GroundSystem;
  handle: GameHandle;
  name: string;
  joinCode: string | null;
  turnNumber: number;
  phase: string;
  concluded: boolean;
  link: LinkState;
};
export type ShellState = {
  session: { matchId: string } | null;
  snapshot: { phase: string; battleOver: boolean; turnNumber: number } | null;
  groundSystem: GroundSystem | null;
  groundStatus: GroundStatus | null;
};

export function screenFor(state: ShellState): Screen {
  if (state.session) {
    if (!state.snapshot || state.snapshot.phase === 'FleetSetup') return 'setup';
    return state.snapshot.battleOver ? 'debrief' : 'play';
  }
  if (!state.groundSystem) return 'home';
  if (!state.groundStatus) return 'setup';
  if (state.groundStatus.concluded) return 'debrief';
  if (state.groundStatus.turnNumber === 0 || state.groundStatus.phase === 'NotStarted') return 'setup';
  return 'play';
}

export function systemFor(state: ShellState): 'fullthrust' | GroundSystem | null {
  if (state.session) return 'fullthrust';
  return state.groundSystem;
}

export function systemLabel(system: 'fullthrust' | GroundSystem | null): string | null {
  if (system === 'fullthrust') return 'Full Thrust';
  if (system === 'stargrunt') return 'StarGrunt II';
  if (system === 'dirtside') return 'Dirtside II';
  return null;
}

export function titleFor(state: ShellState): string {
  const screen = screenFor(state);
  if (screen === 'home') return 'ForceSignal';
  if (state.session) {
    if (!state.snapshot) return 'Loading';
    if (screen === 'setup') return 'Setup';
    if (screen === 'debrief') return 'Battle over';
    return `Turn ${state.snapshot.turnNumber} · ${formatPhase(state.snapshot.phase)}`;
  }
  if (!state.groundStatus) return 'New game';
  if (screen === 'setup') return 'Setup';
  if (screen === 'debrief') return 'Game over';
  return `Turn ${state.groundStatus.turnNumber} · ${phaseWords(state.groundStatus.phase)}`;
}

export function sheetsFor(screen: Screen, system: RouteSystem = null): readonly string[] {
  if (screen === 'home') return ['new', 'join', 'help'];
  if (screen === 'setup') {
    if (system === 'stargrunt') return ['menu', 'help', 'numbers', 'forces', 'device'];
    if (system === 'dirtside') return ['menu', 'help', 'numbers', 'tables', 'chitpot', 'forces', 'device'];
    return ['menu', 'help', 'numbers', 'table', 'fleet'];
  }
  return ['menu', 'help'];
}

export function resolveRoute(screen: Screen, hash: string, system: RouteSystem = null): string[] {
  const segments = hash.replace(/^#/, '').split('/').filter(Boolean);
  if (segments[0] !== screen) return [screen];
  if (screen === 'setup' && (system === null || system === 'fullthrust') && segments.length === 4 && segments[1] === 'fleet' && segments[2] === 'ship' && segments[3]) return segments;
  if (segments.length > 2) return [screen];
  if (segments.length === 2 && !sheetsFor(screen, system).includes(segments[1])) return [screen];
  return segments.length === 2 ? [screen, segments[1]] : [screen];
}
