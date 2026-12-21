// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameHandle, StarGruntSnapshot } from './types.ts';
import { gameModeKey, starGruntGameKey, dirtsideGameKey } from './constants.ts';

const get = vi.fn<(path: string, token?: string) => Promise<unknown>>();
const post = vi.fn<(path: string, body?: unknown, token?: string) => Promise<unknown>>();
vi.mock('./lib/api.ts', async (actual) => ({ ...await actual<typeof import('./lib/api.ts')>(), get: (path: string, token?: string) => get(path, token), post: (path: string, body?: unknown, token?: string) => post(path, body, token) }));
const readFeatures = vi.fn<() => Promise<{ starGrunt: boolean; dirtside: boolean }>>(() => Promise.resolve({ starGrunt: false, dirtside: false }));
const readStarGame = vi.fn<(handle: GameHandle) => Promise<StarGruntSnapshot>>();
vi.mock('./lib/starGruntApi.ts', () => ({ readFeatures: () => readFeatures(), readGame: (handle: GameHandle) => readStarGame(handle), endGame: vi.fn() }));
const readDirtGame = vi.fn<(handle: GameHandle) => Promise<unknown>>();
vi.mock('./lib/dirtsideApi.ts', () => ({ readGame: (handle: GameHandle) => readDirtGame(handle), endGame: vi.fn() }));
vi.mock('./lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('@microsoft/signalr', () => ({ HubConnectionBuilder: class { withUrl() { return this; } withAutomaticReconnect() { return this; } build() { return { on: () => undefined, onreconnecting: () => undefined, onclose: () => undefined, onreconnected: () => undefined, start: () => Promise.resolve(), stop: () => Promise.resolve(), invoke: () => Promise.resolve() }; } } }));
const mountedRoots: Root[] = [];
vi.mock('react-dom/client', async (actual) => { const source = await actual<typeof import('react-dom/client')>(); return { ...source, createRoot: (...args: Parameters<typeof source.createRoot>) => { const root = source.createRoot(...args); mountedRoots.push(root); return root; } }; });
const handle: GameHandle = { gameId: 'invented-ground-game', token: 'invented-test-token' };
const star = (): StarGruntSnapshot => ({ gameId: handle.gameId, name: 'Invented Test Game', joinCode: 'PIVOT-VIOLET-SEVEN-INDIGO', turnNumber: 0, phase: 'NotStarted', sides: ['blue', 'red'], units: [], profile: { bandWidths: [], rangeDice: [] }, log: [], version: 1 });
function unmount() { act(() => { for (const root of mountedRoots.splice(0)) root.unmount(); }); }
async function mount() { document.body.innerHTML = '<div id="app"></div>'; await import('./main.tsx'); }
beforeAll(async () => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; await import('./main.tsx'); await screen.findByText('Start a new game', { selector: 'button' }); unmount(); vi.resetModules(); document.body.innerHTML = ''; }, 120_000);
beforeEach(() => { window.history.replaceState(null, '', '/'); vi.resetModules(); localStorage.clear(); readFeatures.mockReset(); readFeatures.mockResolvedValue({ starGrunt: false, dirtside: false }); readStarGame.mockReset(); readStarGame.mockResolvedValue(star()); readDirtGame.mockReset(); get.mockReset(); post.mockReset(); });
afterEach(() => { unmount(); window.history.replaceState(null, '', '/'); document.body.innerHTML = ''; vi.restoreAllMocks(); });
function store(system: 'stargrunt' | 'dirtside') { readFeatures.mockResolvedValue({ starGrunt: system === 'stargrunt', dirtside: system === 'dirtside' }); localStorage.setItem(gameModeKey, JSON.stringify(system)); localStorage.setItem(system === 'stargrunt' ? starGruntGameKey : dirtsideGameKey, JSON.stringify(handle)); }

describe('lazy ground views', () => {
  it('test_01_a_stored_stargrunt_game_shows_the_fallback_then_the_board', async () => { store('stargrunt'); await mount(); expect(await screen.findByText('Reopening your game...')).toBeTruthy(); expect(await screen.findByText('Invented Test Game')).toBeTruthy(); expect(document.querySelector('main')?.getAttribute('data-screen')).toMatch(/^(setup|play)$/); });
  it('test_02_a_stored_dirtside_game_shows_the_fallback_then_the_board', async () => { store('dirtside'); readDirtGame.mockResolvedValue({ gameId: handle.gameId, name: 'Invented Dirtside Game', joinCode: 'PIVOT-VIOLET-SEVEN-INDIGO', turnNumber: 0, phase: 'NotStarted', sides: [], elementsStillToChoose: [], canEndActivation: false, units: [], profile: { fireControl: [], signature: [], posture: [], firerWalk: [] }, log: [], version: 1 }); await mount(); expect(await screen.findByText('Reopening your game...')).toBeTruthy(); expect(await screen.findByText('Invented Dirtside Game')).toBeTruthy(); });
  it('test_03_the_route_hash_survives_the_lazy_load', async () => { store('stargrunt'); window.history.replaceState(null, '', '#/setup/forces'); await mount(); await screen.findByRole('dialog', { name: 'Forces' }); expect(window.location.hash).toBe('#/setup/forces'); });
  it('test_04_home_does_not_load_a_ground_view', async () => { await mount(); await screen.findByText('Start a new game', { selector: 'button' }); expect(readStarGame).not.toHaveBeenCalled(); expect(readDirtGame).not.toHaveBeenCalled(); });
  it('test_05_the_menu_works_after_the_lazy_view_mounts', async () => { store('stargrunt'); await mount(); await screen.findByText('Invented Test Game'); window.location.hash = '#/setup/menu'; await screen.findByRole('dialog', { name: 'Game menu' }); await waitFor(() => expect(window.location.hash).toBe('#/setup/menu')); });
});
