// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { warmAppModules } from './test/warmApp.ts';
import type { MatchSnapshot, Session } from './types.ts';

const get = vi.fn<(path: string, token?: string) => Promise<unknown>>();
const post = vi.fn<(path: string, body?: unknown, token?: string) => Promise<unknown>>();

// Only the two functions that talk to the server are replaced. Everything else in the module - the
// storage helpers, the error shape the screen catches on - is the real thing, because the screen is
// what is under test.
vi.mock('./lib/api.ts', async (importActual) => ({
  ...await importActual<typeof import('./lib/api.ts')>(),
  get: (path: string, token?: string) => get(path, token),
  post: (path: string, body?: unknown, token?: string) => post(path, body, token),
}));

const engines = { starGrunt: false, dirtside: false };
const readFeatures = vi.fn<() => Promise<typeof engines>>(() => Promise.resolve(engines));
const starReadGame = vi.fn<() => Promise<unknown>>();

vi.mock('./lib/starGruntApi.ts', () => ({
  readFeatures: () => readFeatures(),
  readGame: () => starReadGame(),
}));

vi.mock('./lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));

// The hub is a live connection to a server that is not there. The screen only needs it to build,
// start and accept a subscription. The `MatchSnapshotChanged` handler is kept so a test can deliver
// a push the way the server would; the rest is inert.
const hub: {
  notify?: (matchId: string, version: number, reason: string) => void;
  reconnected?: (connectionId?: string) => void;
  invoke?: (method: string, ...args: unknown[]) => Promise<unknown>;
} = {};

vi.mock('@microsoft/signalr', () => {
  class HubConnectionBuilder {
    withUrl() { return this; }
    withAutomaticReconnect() { return this; }
    build() {
      return {
        on: (event: string, handler: (matchId: string, version: number, reason: string) => void) => {
          if (event === 'MatchSnapshotChanged') {
            hub.notify = handler;
          }
        },
        onreconnecting: () => undefined,
        onclose: () => undefined,
        onreconnected: (handler: (connectionId?: string) => void) => {
          hub.reconnected = handler;
        },
        start: () => Promise.resolve(),
        stop: () => Promise.resolve(),
        invoke: (method: string, ...args: unknown[]) => (hub.invoke ? hub.invoke(method, ...args) : Promise.resolve()),
      };
    }
  }

  return { HubConnectionBuilder };
});

// Every test imports `main.tsx` afresh, and the import is what mounts the app. Nothing used to take
// that app down again: clearing the body detached its DOM but left the React root alive, still
// holding its hub connection and still answering every promise the test had started. Each test
// added another, and a test that timed out left one that went on writing its session to storage
// after the next test's `localStorage.clear()` - so the next screen restored a match instead of
// offering Create Match, and one slow test failed every test after it. The roots are caught as they
// are made, so each test can unmount its own.
const mountedRoots: Root[] = [];
vi.mock('react-dom/client', async (importActual) => {
  const actual = await importActual<typeof import('react-dom/client')>();
  return {
    ...actual,
    createRoot: (...args: Parameters<typeof actual.createRoot>) => {
      const created = actual.createRoot(...args);
      mountedRoots.push(created);
      return created;
    },
  };
});

// The buttons these tests press are found by their text, not by role. A role query computes the
// accessible name of every element on the page, and on the match board that is thirty times the
// cost of a text query (about 35 ms against 1 ms here) - and a `find` reruns it on every DOM change
// until it matches. Under load that alone ran the first two tests past their five seconds. What a
// button is called is still what is checked, and the one role that is the point of a test - the
// alert beside the room-code field - is still asked for by role. A role query that finds nothing is
// the worst case, since it names every element before giving up: about 300 ms each on this board.
function unmountApps() {
  act(() => {
    for (const root of mountedRoots.splice(0)) {
      root.unmount();
    }
  });
}

// The first import of `main.tsx` in a worker transforms its whole module graph, and the first
// render and first role query warm up React and the accessibility tree code. On a busy machine that
// was most of the first two tests' five seconds each - a cost of the file, not of anything they
// check - so they timed out while the tests after them, which found everything warm, passed. It is
// paid once here, under a budget of its own, by mounting the start screen and taking it down again.
beforeAll(async () => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  await import('./main.tsx');
  fireEvent.click(await screen.findByText('Start a new game', { selector: 'button' }, { timeout: 60_000 })); await screen.findByText('Create Match', { selector: 'button' }, { timeout: 60_000 });
  unmountApps();
  vi.resetModules();
  document.body.innerHTML = '';
}, 120_000);

// What every test starts from, whatever the test before it did: engines readable, and a hub with
// nothing left over - a rejoin the last test held open would otherwise hold this test's link too.
beforeAll(async () => { await warmAppModules(); }, 120_000);
beforeEach(() => {
  window.history.replaceState(null, '', '/');
  readFeatures.mockReset();
  readFeatures.mockImplementation(() => Promise.resolve(engines));
  hub.notify = undefined;
  hub.reconnected = undefined;
  hub.invoke = undefined;
});

afterEach(unmountApps);

function session(room: string): Session & { matchId: string; joinCode: string } {
  return {
    matchId: `match-${room}`,
    participantId: `participant-${room}`,
    participantToken: `token-${room}`,
    joinCode: room,
  };
}

function snapshot(room: string, version: number): MatchSnapshot {
  return {
    matchId: `match-${room}`,
    joinCode: room,
    name: `${room} Match`,
    phase: 'FleetSetup',
    turnNumber: 1,
    rulesProfileKey: 'custom',
    tableWidth: 72,
    tableDepth: 48,
    participants: [{
      id: `participant-${room}`,
      displayName: 'Admiral',
      role: 'Owner',
      isReady: false,
      isConnected: true,
    }] as MatchSnapshot['participants'],
    fleets: [],
    ships: [],
    orderStatuses: [],
    revealedOrders: [],
    movementResults: [],
    firingResults: [],
    ordnanceMarkers: [],
    matchLog: [],
    version,
    pointsLimit: 0,
  };
}



import { gameModeKey, sessionKey, starGruntGameKey } from './constants.ts';

function resetApp() {
  window.history.replaceState(null, '', '/');
  unmountApps();
  localStorage.clear();
  get.mockReset();
  post.mockReset();
  readFeatures.mockReset();
  readFeatures.mockResolvedValue(engines);
  starReadGame.mockReset();
  hub.notify = undefined;
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
}

afterEach(() => {
  unmountApps();
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '';
});

async function openApp() {
  await import('./main.tsx');
}

function screenName() {
  return document.querySelector('main')?.getAttribute('data-screen');
}

function groundSnapshot(turnNumber: number, phase: string) {
  return {
    gameId: 'ground-game', name: 'Invented Test Game', turnNumber, phase,
    sides: ['blue', 'red'], units: [], log: [], version: turnNumber + 1,
    profile: { bandWidths: [], rangeDice: [] },
  };
}

describe('app screen and route', () => {
  beforeEach(resetApp);

  it('test_01_with_no_session_the_app_is_on_home', async () => {
    await openApp();
    await screen.findByText('Start a new game', { selector: 'button' });
    expect(screenName()).toBe('home');
    expect(window.location.hash).toBe('#/home');
  });

  it('test_02_a_fleet_setup_match_is_the_setup_screen', async () => {
    localStorage.setItem(sessionKey, JSON.stringify(session('ALPHA')));
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? snapshot('ALPHA', 1) : {}));
    await openApp();
    await waitFor(() => expect(screenName()).toBe('setup'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
  });

  it('test_03_an_active_phase_is_the_play_screen_and_battle_over_is_debrief', async () => {
    localStorage.setItem(sessionKey, JSON.stringify(session('ALPHA')));
    const current = { ...snapshot('ALPHA', 1), phase: 'Firing', battleOver: false };
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? current : {}));
    await openApp();
    await waitFor(() => expect(screenName()).toBe('play'));
    await waitFor(() => expect(window.location.hash).toBe('#/play'));
    unmountApps();
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    localStorage.setItem(sessionKey, JSON.stringify(session('BRAVO')));
    const over = { ...snapshot('BRAVO', 2), phase: 'Firing', battleOver: { reason: 'EndedByHost', message: 'Test battle ended.' } };
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? over : {}));
    await openApp();
    await waitFor(() => expect(screenName()).toBe('debrief'));
    expect(window.location.hash).toBe('#/debrief');
  });

  it('test_04_the_screen_follows_the_server', async () => {
    localStorage.setItem(sessionKey, JSON.stringify(session('ALPHA')));
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? snapshot('ALPHA', 1) : {}));
    await openApp();
    await waitFor(() => expect(screenName()).toBe('setup'));
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot')
      ? { ...snapshot('ALPHA', 2), phase: 'OrderEntry' }
      : {}));
    act(() => hub.notify?.('match-ALPHA', 2, 'phase changed'));
    await waitFor(() => expect(screenName()).toBe('play'));
    await waitFor(() => expect(window.location.hash).toBe('#/play'));
  });

  it('test_05_how_to_play_opens_as_a_sheet_in_the_hash', async () => {
    await openApp();
    fireEvent.click(await screen.findByText('How to play', { selector: 'button' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(window.location.hash).toBe('#/home/help');
  });

  it('test_06_the_browser_back_button_closes_the_guide', async () => {
    await openApp();
    fireEvent.click(await screen.findByText('How to play', { selector: 'button' }));
    await screen.findByRole('dialog');
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.hash).toBe('#/home');
  });

  it('test_07_a_hash_for_another_screen_is_rewritten', async () => {
    window.location.hash = '#/play/help';
    await openApp();
    await screen.findByText('Start a new game', { selector: 'button' });
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('test_08_a_ground_game_reports_its_screen', async () => {
    const handle = { gameId: 'ground-game', token: 'invented-test-token' };
    localStorage.setItem(gameModeKey, JSON.stringify('stargrunt'));
    localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
    readFeatures.mockResolvedValue({ starGrunt: true, dirtside: false });
    starReadGame.mockResolvedValue(groundSnapshot(0, 'NotStarted'));
    await openApp();
    await waitFor(() => expect(screenName()).toBe('setup'));
    unmountApps();
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    localStorage.setItem(gameModeKey, JSON.stringify('stargrunt'));
    localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
    readFeatures.mockResolvedValue({ starGrunt: true, dirtside: false });
    starReadGame.mockResolvedValue(groundSnapshot(2, 'Activating'));
    await openApp();
    await waitFor(() => expect(screenName()).toBe('play'));
  });
});
