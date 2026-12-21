// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

vi.mock('./lib/starGruntApi.ts', () => ({
  readFeatures: () => readFeatures(),
}));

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
beforeEach(() => {
  window.history.replaceState(null, '', '/');
  readFeatures.mockReset();
  readFeatures.mockImplementation(() => Promise.resolve(engines));
  hub.notify = undefined;
  hub.reconnected = undefined;
  hub.invoke = undefined;
});

afterEach(unmountApps);

// Fixture names, dimensions and ship stats are invented test values, not game defaults.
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


const shellSession: Session = { matchId: 'match-ALPHA', participantId: 'participant-ALPHA', participantToken: 'token-ALPHA', joinCode: 'ALPHA' };
const shellShip = { id: 'ship-blue', fleetId: 'fleet-blue', name: 'Blue One', className: 'Invented test ship', thrustRating: 3, currentVelocity: 0, currentCourse: 0, positionX: 10, positionY: 10, hullMax: 4, hullDamage: 0, armorMax: 2, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [] } as MatchSnapshot['ships'][number];
function shellState(phase: string, battleOver = false): MatchSnapshot { return { ...snapshot('ALPHA', 1), name: 'Test', phase, battleOver: battleOver ? { reason: 'EndedByHost', message: 'Test ended.' } : undefined, turnNumber: 2, participants: [...snapshot('ALPHA', 1).participants, { id: 'participant-RED', displayName: 'Red', role: 'Player', isReady: true, isConnected: true }], fleets: [{ id: 'fleet-blue', ownerParticipantId: 'participant-ALPHA', name: 'Blue Fleet', fleetColor: '#0000ff' }, { id: 'fleet-red', ownerParticipantId: 'participant-RED', name: 'Red Fleet', fleetColor: '#ff0000' }], ships: [shellShip] }; }
async function mountGame(phase = 'FleetSetup', battleOver = false) {
  localStorage.clear(); get.mockReset(); post.mockReset(); vi.resetModules();
  const state = shellState(phase, battleOver); get.mockResolvedValue(state);
  post.mockResolvedValue(state);
  localStorage.setItem('forcesignal.session', JSON.stringify(shellSession));
  document.body.innerHTML = '<div id="app"></div>';
  await import('./main.tsx');
  if (phase === 'FleetSetup') await screen.findByLabelText('Setup board');
  await screen.findByTestId('app-header');
  await waitFor(() => expect(window.location.hash).toBe(battleOver ? '#/debrief' : phase === 'FleetSetup' ? '#/setup' : '#/play'));
}
function button(name: string) { return screen.getByText(name, { selector: 'button' }); }
function openMenu() { fireEvent.click(button('Menu')); }
async function showPublic() { openMenu(); fireEvent.click(await screen.findByText('Public Display', { selector: 'button' })); return screen.findByLabelText('Public display'); }

describe('public status mount', () => {
  beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/'); get.mockReset(); post.mockReset(); });
  afterEach(() => { unmountApps(); window.history.replaceState(null, '', '/'); });

  it('test_01_public_display_during_setup_shows_the_status_view_and_no_setup_controls', async () => {
    await mountGame(); await showPublic();
    expect(screen.getByText('Admiral')).toBeTruthy(); expect(screen.getByText('Blue Fleet')).toBeTruthy();
    expect(screen.queryByText('Ready', { selector: 'button' })).toBeNull();
    expect(screen.queryByText('Add ship', { selector: 'button' })).toBeNull();
    expect(screen.queryByText('Edit', { selector: 'button' })).toBeNull();
  });

  it('test_02_exit_public_display_returns_to_the_setup_board', async () => {
    await mountGame(); await showPublic(); fireEvent.click(button('Exit Public Display'));
    expect(await screen.findByLabelText('Setup board')).toBeTruthy();
  });

  it('test_03_public_display_after_the_battle_shows_battle_over_and_no_debrief_buttons', async () => {
    await mountGame('Firing', true); await showPublic();
    expect(screen.getAllByText('Battle over').length).toBeGreaterThan(1);
    expect(screen.queryByText('Play Again', { selector: 'button' })).toBeNull();
  });

  it('test_04_a_stored_session_shows_the_loading_line_until_the_snapshot_arrives', async () => {
    localStorage.clear(); vi.resetModules();
    let resolveSnapshot!: (value: unknown) => void;
    get.mockReturnValue(new Promise((resolve) => { resolveSnapshot = resolve; }));
    post.mockResolvedValue(undefined);
    localStorage.setItem('forcesignal.session', JSON.stringify(shellSession));
    document.body.innerHTML = '<div id="app"></div>'; await import('./main.tsx');
    expect(await screen.findByText('Loading the match...')).toBeTruthy();
    expect(screen.queryByLabelText('Match console')).toBeNull();
    await act(async () => { resolveSnapshot(shellState('FleetSetup')); });
    expect(await screen.findByLabelText('Setup board')).toBeTruthy();
  });

  it('test_05_public_display_during_play_is_still_only_the_map', async () => {
    await mountGame('Firing'); openMenu(); fireEvent.click(await screen.findByText('Public Display', { selector: 'button' }));
    expect(screen.queryByLabelText('Match console')).toBeNull();
    expect(screen.queryByLabelText('Fleet orders')).toBeNull();
    expect(screen.getByLabelText('Estimated play map')).toBeTruthy();
  });

  it('test_06_nothing_labelled_match_console_is_rendered_in_any_screen', async () => {
    await mountGame(); expect(screen.queryByLabelText('Match console')).toBeNull();
    unmountApps(); vi.resetModules(); await mountGame('Firing'); expect(screen.queryByLabelText('Match console')).toBeNull();
    unmountApps(); vi.resetModules(); await mountGame('Firing', true); expect(screen.queryByLabelText('Match console')).toBeNull();
  });

  it('test_07_public_display_posts_nothing', async () => {
    await mountGame(); post.mockClear(); await showPublic(); fireEvent.click(button('Exit Public Display'));
    expect(post).not.toHaveBeenCalled();
  });
});
