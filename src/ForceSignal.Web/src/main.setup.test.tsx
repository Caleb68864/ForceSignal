// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { warmAppModules } from './test/warmApp.ts';
import type { MatchSnapshot, Session } from './types.ts';
import { inventedRules } from './test/setupFixtures.ts';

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

// The table dimensions and ship stats in these helpers are invented test values, not game defaults.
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


const shellShip = { id: 'ship-blue', fleetId: 'fleet-blue', name: 'Blue One', className: 'Invented test ship', thrustRating: 3, currentVelocity: 0, currentCourse: 0, positionX: 10, positionY: 10, hullMax: 4, hullDamage: 0, armorMax: 2, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [] } as MatchSnapshot['ships'][number];
function shellState(phase: string, battleOver = false): MatchSnapshot { return { ...snapshot('ALPHA', 1), rules: inventedRules, name: 'Test', phase, battleOver: battleOver ? { reason: 'EndedByHost', message: 'Test ended.' } : undefined, turnNumber: 2, participants: [...snapshot('ALPHA', 1).participants, { id: 'participant-RED', displayName: 'Red', role: 'Player', isReady: true, isConnected: true }], fleets: [{ id: 'fleet-blue', ownerParticipantId: 'participant-ALPHA', name: 'Blue Fleet', fleetColor: '#0000ff' }, { id: 'fleet-red', ownerParticipantId: 'participant-RED', name: 'Red Fleet', fleetColor: '#ff0000' }], ships: [shellShip, { ...shellShip, id: 'ship-red', fleetId: 'fleet-red', name: 'Red One' }] }; }
const setupSession: Session = { matchId: 'match-ALPHA', participantId: 'participant-ALPHA', participantToken: 'token-ALPHA', joinCode: 'ALPHA' };
async function mountSetup(state = shellState('FleetSetup'), participantId = 'participant-ALPHA') {
  localStorage.clear(); get.mockReset(); post.mockReset(); vi.resetModules();
  get.mockResolvedValue(state); post.mockResolvedValue(state);
  localStorage.setItem('forcesignal.session', JSON.stringify({ ...setupSession, participantId }));
  document.body.innerHTML = '<div id="app"></div>';
  await import('./main.tsx');
  await screen.findByLabelText('Setup board');
  await screen.findByText('Link live');
}
function button(name: string) { return screen.getByText(name, { selector: 'button' }); }

// Test fixture numbers are invented values used only to exercise the UI.
const zeroShip = { ...shellShip, hullMax: 0, thrustRating: 0, weapons: [] };

describe('Full Thrust setup wiring', () => {
  beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/'); get.mockReset(); post.mockReset(); });
  afterEach(() => { unmountApps(); window.history.replaceState(null, '', '/'); });

  it('test_01_setup_phase_renders_the_board_and_not_the_old_workflow', async () => {
    await mountSetup();
    expect(screen.getByLabelText('Setup board')).toBeTruthy();
    expect(screen.queryByLabelText('Fleet setup workflow')).toBeNull();
    expect(screen.queryByText('Add Ship', { selector: 'button' })).toBeNull();
    expect(screen.queryByLabelText('Match console')).toBeNull();
  });
  it('test_02_the_bar_still_offers_ready_for_a_complete_host', async () => { await mountSetup(); expect(button('Ready')).toBeTruthy(); });
  it('test_03_the_numbers_card_opens_the_sheet_and_the_hash_follows', async () => { await mountSetup(); fireEvent.click(button('Edit numbers')); await screen.findByRole('dialog', { name: 'Rules numbers' }); expect(window.location.hash).toBe('#/setup/numbers'); });
  it('test_04_a_guest_reads_the_numbers_and_is_told_the_host_sets_them', async () => {
    const state = shellState('FleetSetup'); await mountSetup(state, 'participant-RED'); fireEvent.click(button('View numbers')); await screen.findByRole('dialog', { name: 'Rules numbers' }); expect(await screen.findByText('Entered by Admiral. You can read them here.')).toBeTruthy(); expect(screen.getByText(/The host sets these/)).toBeTruthy();
  });
  it('test_05_saving_the_table_posts_the_typed_size_to_the_table_route_and_returns_to_the_board', async () => {
    await mountSetup(); fireEvent.click(button('Edit table and points')); await screen.findByRole('dialog', { name: 'Table and points' }); const width = screen.getByLabelText('Width') as HTMLInputElement; fireEvent.change(width, { target: { value: '80' } }); fireEvent.click(button('Set Table')); await waitFor(() => expect(post.mock.calls.find(([path]) => path === '/api/matches/match-ALPHA/table')?.[1]).toMatchObject({ participantToken: 'token-ALPHA', tableWidth: 80, tableDepth: 48 })); await screen.findByLabelText('Setup board'); await waitFor(() => expect(window.location.hash).toBe('#/setup'));
  });
  it('test_06_adding_a_ship_with_a_fleet_posts_to_that_fleets_ships_route_with_the_typed_name', async () => {
    await mountSetup(); fireEvent.click(button('Edit your force')); await screen.findByRole('dialog', { name: 'Your force' }); fireEvent.click(button('Add ship')); await screen.findByRole('dialog', { name: 'Add ship' }); fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'Typed Test Ship' } }); fireEvent.click(button('Save ship')); await waitFor(() => expect(post.mock.calls.find(([path]) => path === '/api/fleets/fleet-blue/ships')?.[1]).toMatchObject({ participantToken: 'token-ALPHA', name: 'Typed Test Ship' }));
  });
  it('test_07_adding_the_first_ship_creates_the_fleet_then_the_ship', async () => {
    const state = shellState('FleetSetup'); state.fleets = []; state.ships = []; await mountSetup(state);
    const createdFleet = { ...state, fleets: [{ id: 'fleet-new', ownerParticipantId: 'participant-ALPHA', name: 'Fleet', fleetColor: '#000000' }] };
    post.mockImplementation(async (path) => path.endsWith('/fleets') ? createdFleet : state);
    fireEvent.click(button('Add ships')); await screen.findByRole('dialog', { name: 'Your force' }); fireEvent.click(button('Add ship')); await screen.findByRole('dialog', { name: 'Add ship' }); fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'First Ship' } }); fireEvent.click(button('Save ship'));
    await waitFor(() => expect(post.mock.calls.find(([path]) => path === '/api/matches/match-ALPHA/fleets')?.[1]).toMatchObject({ participantToken: 'token-ALPHA', name: expect.any(String) }));
    await waitFor(() => expect(post.mock.calls.find(([path]) => path === '/api/fleets/fleet-new/ships')?.[1]).toMatchObject({ participantToken: 'token-ALPHA', name: 'First Ship' }));
  });
  it('test_08_editing_a_ship_posts_its_profile_route', async () => {
    await mountSetup(); fireEvent.click(button('Edit your force')); await screen.findByRole('dialog', { name: 'Your force' }); fireEvent.click(screen.getByLabelText('Edit Blue One')); expect(await screen.findByText('Edit ship', { selector: 'h2' })).toBeTruthy(); fireEvent.click(button('Save ship')); await waitFor(() => expect(post.mock.calls.find(([path]) => path === '/api/ships/ship-blue/profile')?.[1]).toMatchObject({ participantToken: 'token-ALPHA' }));
  });
  it('test_09_removing_a_ship_confirms_and_posts_the_remove_route', async () => {
    await mountSetup(); fireEvent.click(button('Edit your force')); await screen.findByRole('dialog', { name: 'Your force' }); const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true); fireEvent.click(screen.getByLabelText('Remove Blue One')); await waitFor(() => expect(confirm).toHaveBeenCalledWith('Remove Blue One from your fleet? This cannot be undone.')); await waitFor(() => expect(post).toHaveBeenCalledWith('/api/ships/ship-blue/remove', expect.anything(), 'token-ALPHA'));
  });
  it('test_10_a_zero_number_ship_warns_on_the_board_and_start_battle_stays_enabled', async () => {
    const state = shellState('FleetSetup'); state.participants = state.participants.map((item) => ({ ...item, isReady: true })); state.ships = [zeroShip, { ...shellState('FleetSetup').ships[1] }]; await mountSetup(state); expect(screen.getByText(/hull/i)).toBeTruthy(); expect((button('Start battle') as HTMLButtonElement).disabled).toBe(false);
  });
  it('test_11_the_start_battle_bar_shows_the_lock_line', async () => { const state = shellState('FleetSetup'); state.participants = state.participants.map((item) => ({ ...item, isReady: true })); await mountSetup(state); expect(screen.getByText('Start battle locks the rules numbers and the table. Ship profiles lock when the first order is locked.')).toBeTruthy(); });
  it('test_12_when_the_phase_leaves_setup_the_board_is_gone_and_the_header_back_arrow_closes_a_sheet', async () => {
    const state = shellState('FleetSetup'); state.participants = state.participants.map((item) => ({ ...item, isReady: true })); await mountSetup(state); expect((button('Start battle') as HTMLButtonElement).disabled).toBe(false); fireEvent.click(button('Edit numbers')); await screen.findByRole('dialog', { name: 'Rules numbers' }); fireEvent.click(screen.getByLabelText('Close')); await waitFor(() => expect(window.location.hash).toBe('#/setup')); const changed = { ...state, phase: 'OrderEntry', version: state.version + 1 }; post.mockResolvedValue(changed); vi.spyOn(window, 'confirm').mockReturnValue(true); fireEvent.click(button('Start battle')); await waitFor(() => expect(post).toHaveBeenCalledWith('/api/matches/match-ALPHA/start', { participantToken: 'token-ALPHA' }, 'token-ALPHA')); await waitFor(() => expect(document.querySelector('[aria-label="Setup board"]')).toBeNull());
  });
});
