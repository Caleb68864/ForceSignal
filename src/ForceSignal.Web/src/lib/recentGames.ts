import { recentGamesKey } from '../constants.ts';
import type { GameHandle } from '../types.ts';
import { readJson, writeStorage } from './api.ts';
import { formatPhase } from './format.ts';
import { phaseWords } from './groundNextStep.ts';
import { normalizeGameHandle } from './normalize.ts';

export type RecentSystem = 'fullthrust' | 'stargrunt' | 'dirtside';
export type RecentGame = {
  system: RecentSystem;
  key: string;
  name: string;
  seat: string | null;
  phase: string;
  turnNumber: number;
  updatedAt: number;
  handle: GameHandle | null;
};
export const maxRecentGames = 10;

const systems: RecentSystem[] = ['fullthrust', 'stargrunt', 'dirtside'];

export function normalizeRecentGames(value: unknown): RecentGame[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): RecentGame[] => {
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    if (!systems.includes(record.system as RecentSystem) || typeof record.key !== 'string' || !record.key.trim()
      || typeof record.name !== 'string' || typeof record.updatedAt !== 'number' || !Number.isFinite(record.updatedAt)) return [];
    const system = record.system as RecentSystem;
    return [{
      system,
      key: system === 'fullthrust' ? record.key.toUpperCase() : record.key,
      name: record.name,
      seat: typeof record.seat === 'string' ? record.seat : null,
      phase: typeof record.phase === 'string' ? record.phase : '',
      turnNumber: typeof record.turnNumber === 'number' && Number.isFinite(record.turnNumber) ? record.turnNumber : 0,
      updatedAt: record.updatedAt,
      handle: system === 'fullthrust' ? null : normalizeGameHandle(record.handle),
    }];
  }).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, maxRecentGames);
}

export function readRecentGames(): RecentGame[] {
  try {
    return normalizeRecentGames(readJson<unknown>(recentGamesKey));
  } catch {
    return [];
  }
}

export function recordRecentGame(entry: Omit<RecentGame, 'updatedAt'> & { updatedAt?: number }): RecentGame[] {
  const normalized = normalizeRecentGames([{ ...entry, updatedAt: entry.updatedAt ?? Date.now() }])[0];
  if (!normalized) return readRecentGames();
  const games = [normalized, ...readRecentGames().filter((game) => !(game.system === normalized.system && game.key === normalized.key))]
    .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, maxRecentGames);
  writeStorage(recentGamesKey, games);
  return games;
}

export function forgetRecentGame(system: RecentSystem, key: string): RecentGame[] {
  const normalizedKey = system === 'fullthrust' ? key.toUpperCase() : key;
  const games = readRecentGames().filter((game) => game.system !== system || game.key !== normalizedKey);
  writeStorage(recentGamesKey, games);
  return games;
}

export function describeRecent(game: RecentGame, now = Date.now()): { title: string; detail: string } {
  const title = game.system === 'fullthrust' ? `Full Thrust · ${game.key}`
    : game.system === 'stargrunt' ? `StarGrunt II · ${game.name}` : `Dirtside II · ${game.name}`;
  let phase = '';
  if (game.phase) {
    const words = (game.system === 'fullthrust' ? formatPhase(game.phase) : phaseWords(game.phase)).toLowerCase();
    phase = game.turnNumber > 0 ? `Turn ${game.turnNumber}, ${words}` : words;
  }
  const age = ageWords(Math.max(0, now - game.updatedAt));
  return { title, detail: [phase, game.seat ? `you are ${game.seat}` : '', age].filter(Boolean).join(' · ') };
}

function ageWords(age: number): string {
  if (age < 60_000) return 'just now';
  if (age < 60 * 60_000) return `${Math.floor(age / 60_000)} min ago`;
  if (age < 24 * 60 * 60_000) return `${Math.floor(age / (60 * 60_000))} h ago`;
  if (age < 48 * 60 * 60_000) return 'yesterday';
  return `${Math.floor(age / (24 * 60 * 60_000))} days ago`;
}
