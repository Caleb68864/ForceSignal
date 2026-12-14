// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { warmAppModules } from './test/warmApp.ts';
import type { MatchSnapshot, Session, StarGruntSnapshot, GameHandle } from './types.ts';
import { ApiRequestError } from './lib/api.ts';
import { gameModeKey, starGruntGameKey } from './constants.ts';

const get = vi.fn<(path: string, token?: string) => Promise<unknown>>();
const post = vi.fn<(path: string, body?: unknown, token?: string) => Promise<unknown>>();
vi.mock('./lib/api.ts', async (actual) => ({ ...await actual<typeof import('./lib/api.ts')>(), get: (path: string, token?: string) => get(path, token), post: (path: string, body?: unknown, token?: string) => post(path, body, token) }));

const readFeatures = vi.fn<() => Promise<{ starGrunt: boolean; dirtside: boolean }>>(() => Promise.resolve({ starGrunt: false, dirtside: false }));
const readStarGame = vi.fn<(handle: GameHandle) => Promise<StarGruntSnapshot>>();
const endStarGame = vi.fn<(handle: GameHandle, concludedBy?: string) => Promise<StarGruntSnapshot>>();
vi.mock('./lib/starGruntApi.ts', () => ({ readFeatures: () => readFeatures(), readGame: (handle: GameHandle) => readStarGame(handle), endGame: (handle: GameHandle, concludedBy?: string) => endStarGame(handle, concludedBy) }));
const readDirtGame = vi.fn<(handle: GameHandle) => Promise<unknown>>();
vi.mock('./lib/dirtsideApi.ts', () => ({ readGame: (handle: GameHandle) => readDirtGame(handle), endGame: vi.fn() }));
vi.mock('./lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));

const resolveGroundCode = vi.fn<(...args: [string, { stargrunt: boolean; dirtside: boolean }]) => Promise<unknown>>();
vi.mock('./lib/groundJoin.ts', () => ({ resolveGroundCode: (code: string, engines: { stargrunt: boolean; dirtside: boolean }) => resolveGroundCode(code, engines) }));

vi.mock('@microsoft/signalr', () => ({ HubConnectionBuilder: class { withUrl() { return this; } withAutomaticReconnect() { return this; } build() { return { on: () => undefined, onreconnecting: () => undefined, onclose: () => undefined, onreconnected: () => undefined, start: () => Promise.resolve(), stop: () => Promise.resolve(), invoke: () => Promise.resolve() }; } } }));

const mountedRoots: Root[] = [];
vi.mock('react-dom/client', async (actual) => {
  const source = await actual<typeof import('react-dom/client')>();
  return { ...source, createRoot: (...args: Parameters<typeof source.createRoot>) => { const root = source.createRoot(...args); mountedRoots.push(root); return root; } };
});

function unmountApps() { act(() => { for (const root of mountedRoots.splice(0)) root.unmount(); }); }

beforeAll(async () => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  await import('./main.tsx');
  await screen.findByText('Start a new game', { selector: 'button' }, { timeout: 60_000 });
  unmountApps();
  vi.resetModules();
  document.body.innerHTML = '';
}, 120_000);

beforeAll(async () => { await warmAppModules(); }, 120_000);
beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.resetModules();
  localStorage.clear();
  get.mockReset(); post.mockReset();
  readFeatures.mockReset(); readFeatures.mockResolvedValue({ starGrunt: false, dirtside: false });
  readStarGame.mockReset(); endStarGame.mockReset(); readDirtGame.mockReset(); resolveGroundCode.mockReset();
  resolveGroundCode.mockResolvedValue({ kind: 'not-found' });
});
afterEach(() => { unmountApps(); window.history.replaceState(null, '', '/'); document.body.innerHTML = ''; vi.restoreAllMocks(); });

const handle: GameHandle = { gameId: 'invented-ground-game', token: 'invented-test-token' };
const starSnapshot = (extra: Partial<StarGruntSnapshot> = {}): StarGruntSnapshot => ({
  gameId: handle.gameId, name: 'Invented Test Game', joinCode: 'PIVOT-VIOLET-SEVEN-INDIGO', turnNumber: 0,
  phase: 'NotStarted', sides: ['blue', 'red'], units: [], profile: { bandWidths: [], rangeDice: [] },
  log: [], version: 1, ...extra,
});
function storedStarGame() {
  readFeatures.mockResolvedValue({ starGrunt: true, dirtside: false });
  localStorage.setItem(gameModeKey, JSON.stringify('stargrunt'));
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  readStarGame.mockResolvedValue(starSnapshot());
}
async function openApp() { document.body.innerHTML = '<div id="app"></div>'; await import('./main.tsx'); }
async function submitCode(code = 'PIVOT-VIOLET-SEVEN-INDIGO') {
  fireEvent.click(await screen.findByText('Join with a room code', { selector: 'button' }));
  fireEvent.change(await screen.findByLabelText('Room code'), { target: { value: code } });
  fireEvent.click(screen.getByText('Join Match', { selector: 'button' }));
}
const session = (code: string): Session & { matchId: string; joinCode: string } => ({ matchId: `invented-${code}`, participantId: 'invented-participant', participantToken: 'invented-token', joinCode: code });
const matchSnapshot = (code: string): MatchSnapshot => ({ matchId: `invented-${code}`, joinCode: code, name: 'Invented Test Match', phase: 'FleetSetup', turnNumber: 1, rulesProfileKey: 'custom', tableWidth: 1, tableDepth: 1, participants: [], fleets: [], ships: [], orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 0 });

describe('ground shell wiring', () => {
  it('test_01_an_open_ground_game_shows_the_menu_button_and_the_room_chip', async () => {
    storedStarGame(); await openApp();
    expect(await screen.findByText('Menu', { selector: 'button' })).toBeTruthy();
    expect(screen.getByText('PIVOT-VIOLET-SEVEN-INDIGO', { selector: 'button.room-chip' })).toBeTruthy();
    expect(screen.getByText('Link lost')).toBeTruthy();
  });
  it('test_02_the_menu_button_opens_the_ground_menu_at_the_menu_hash', async () => {
    storedStarGame(); await openApp();
    fireEvent.click(await screen.findByText('Menu', { selector: 'button' }));
    expect(await screen.findByText('Game menu')).toBeTruthy();
    expect(window.location.hash).toBe('#/setup/menu');
  });
  it('test_03_end_game_from_the_menu_reaches_the_debrief_screen', async () => {
    storedStarGame();
    const ended = starSnapshot({ concluded: { concludedBy: 'invented test player', concludedAt: 'invented timestamp' } });
    endStarGame.mockResolvedValue(ended);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await openApp(); fireEvent.click(await screen.findByText('Menu', { selector: 'button' }));
    fireEvent.click(await screen.findByText('End game', { selector: 'button' }));
    await waitFor(() => expect(document.querySelector('main')?.getAttribute('data-screen')).toBe('debrief'));
  });
  it('test_04_leave_from_the_menu_lands_on_home_with_a_clean_hash', async () => {
    storedStarGame(); vi.spyOn(window, 'confirm').mockReturnValue(true); await openApp();
    fireEvent.click(await screen.findByText('Menu', { selector: 'button' }));
    fireEvent.click(await screen.findByText('Leave game on this device', { selector: 'button' }));
    await screen.findByText('Start a new game', { selector: 'button' });
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
  });
  it('test_05_a_ground_room_code_that_misses_full_thrust_opens_the_ground_game', async () => {
    readFeatures.mockResolvedValue({ starGrunt: true, dirtside: false });
    get.mockRejectedValue(new ApiRequestError('missing Full Thrust room', 404));
    resolveGroundCode.mockResolvedValue({ kind: 'found', system: 'stargrunt', handle });
    readStarGame.mockResolvedValue(starSnapshot());
    await openApp(); await submitCode();
    await screen.findByText('Invented Test Game');
    expect(localStorage.getItem(starGruntGameKey)).toBe(JSON.stringify(handle));
    expect(document.querySelector('main')?.getAttribute('data-screen')).toMatch(/^(setup|play)$/);
  });
  it('test_06_a_full_thrust_code_never_calls_the_ground_resolver', async () => {
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? matchSnapshot('PIVOT-VIOLET-SEVEN-INDIGO') : { hasUnclaimedSeats: false, hasOfflineSeats: false }));
    post.mockResolvedValue(session('PIVOT-VIOLET-SEVEN-INDIGO'));
    await openApp(); await submitCode();
    await waitFor(() => expect(document.querySelector('main')?.getAttribute('data-screen')).toBe('setup'));
    expect(resolveGroundCode).not.toHaveBeenCalled();
  });
  it('test_07_a_code_nobody_has_keeps_the_existing_there_is_no_room_message', async () => {
    get.mockRejectedValue(new ApiRequestError('missing Full Thrust room', 404));
    resolveGroundCode.mockResolvedValue({ kind: 'not-found' });
    await openApp(); await submitCode();
    expect(await screen.findByText('There is no room PIVOT-VIOLET-SEVEN-INDIGO. Check the room code with the host: it is four words, like PIVOT-VIOLET-SEVEN-INDIGO.')).toBeTruthy();
  });
  it('test_08_a_rate_limited_lookup_shows_the_servers_sentence', async () => {
    get.mockRejectedValue(new ApiRequestError('missing Full Thrust room', 404));
    resolveGroundCode.mockResolvedValue({ kind: 'limited', message: 'Invented server rate limit sentence.' });
    await openApp(); await submitCode();
    expect(await screen.findByText('Invented server rate limit sentence.')).toBeTruthy();
  });
  it('test_09_the_resolver_is_given_only_the_enabled_engines', async () => {
    readFeatures.mockResolvedValue({ starGrunt: false, dirtside: true });
    get.mockRejectedValue(new ApiRequestError('missing Full Thrust room', 404));
    await openApp(); await submitCode();
    await screen.findByText(/There is no room/);
    expect(resolveGroundCode).toHaveBeenCalledWith('PIVOT-VIOLET-SEVEN-INDIGO', { stargrunt: false, dirtside: true });
  });
});
