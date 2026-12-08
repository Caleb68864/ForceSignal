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
function getButton(name: string) {
  return screen.getByText(name, { selector: 'button' });
}

async function findButton(name: string) {
  if (name === 'Create Match' && !screen.queryByText(name, { selector: 'button' })) fireEvent.click(await screen.findByText('Start a new game', { selector: 'button' }));
  return screen.findByText(name, { selector: 'button' });
}

function shipRemoveButton(name: string) {
  const card = screen.getByText(name, { selector: 'h3' }).closest('.ship-card');
  const focusButton = [...(card?.querySelectorAll('button') ?? [])].find((item) => ['Focus', 'Focused'].includes(item.textContent?.trim() ?? ''));
  if (focusButton?.textContent?.trim() === 'Focus') fireEvent.click(focusButton);
  const button = [...(card?.querySelectorAll('button') ?? [])].find((item) => item.textContent?.trim() === 'Remove');
  if (!button) throw new Error(`Remove button for ${name} was not found.`);
  return button;
}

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

function setup(version = 1, phase: 'FleetSetup' | 'OrderEntry' = 'FleetSetup'): MatchSnapshot {
  const base = snapshot('ALPHA', version);
  return { ...base, phase,
    fleets: [{ id: 'fleet-blue', ownerParticipantId: 'participant-ALPHA', name: 'Patrol Group', faction: 'Blue', fleetColor: '#47f1ff' }, { id: 'fleet-red', ownerParticipantId: 'other', name: 'Red Fleet', faction: 'Red', fleetColor: '#ff4d6d' }],
    participants: [...base.participants, { id: 'other', displayName: 'Red', role: 'Player', isReady: false, isConnected: true }],
    ships: [{ id: 'ship-vigil', fleetId: 'fleet-blue', name: 'Vigil', isDestroyed: false }, { id: 'ship-vali', fleetId: 'fleet-blue', name: 'Valiant', isDestroyed: false }, { id: 'ship-enemy', fleetId: 'fleet-red', name: 'Enemy', isDestroyed: false }].map((s) => ({ className: 'Cruiser', thrustRating: 0, currentVelocity: 0, currentCourse: 0, positionX: 0, positionY: 0, hullMax: 0, hullDamage: 0, armorMax: 0, armorDamage: 0, fireControlMax: 0, fireControlDamage: 0, pointDefenseSystems: 0, fighterBays: 0, fighterBayDamage: 0, damageControlParties: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, screenDamage: 0, weapons: [], hullRows: [], hullRowsCompleted: 0, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, pointsValue: 0, effectiveScreens: 0, workingFireControl: 0, ...s })) as unknown as MatchSnapshot['ships'],
  };
}
async function openBoard(phase: 'FleetSetup' | 'OrderEntry' = 'FleetSetup') {
  localStorage.clear(); get.mockReset(); post.mockReset(); vi.resetModules(); document.body.innerHTML = '<div id="app"></div>';
  post.mockImplementation((path) => Promise.resolve(path === '/api/matches' ? session('ALPHA') : setup(2, phase)));
  get.mockResolvedValue(setup(1, phase));
  await import('./main.tsx');
  fireEvent.click(await findButton('Create Match'));
  await screen.findByText('Created room ALPHA.');
  if (phase === 'FleetSetup') {
    await screen.findByText('Patrol Group', { selector: 'h3' });
    fireEvent.click(screen.getAllByText('Focus', { selector: 'button' })[0]);
    await waitFor(() => expect((screen.getAllByText('Remove', { selector: 'button' })[0] as HTMLButtonElement).disabled).toBe(false));
  } else {
    await screen.findByText('Vigil', { selector: 'h3' });
  }
}
describe('setup removal and fleet naming', () => {
  beforeEach(() => { window.history.replaceState(null, '', '/'); localStorage.clear(); get.mockReset(); post.mockReset(); vi.resetModules(); document.body.innerHTML = '<div id="app"></div>'; });
  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); });
  it('test_01_each_owned_ship_card_has_a_remove_button_in_fleet_setup', async () => { await openBoard(); expect(screen.getAllByText('Remove', { selector: 'button' })).toHaveLength(2); });
  it('test_02_no_remove_button_appears_on_the_opponents_ship_or_after_setup', async () => {
    await openBoard();
    const enemyCard = screen.getByText('Enemy', { selector: 'h3' }).closest('.ship-card');
    expect([...((enemyCard?.querySelectorAll('button')) ?? [])].some((button) => button.textContent?.trim() === 'Remove')).toBe(false);
    unmountApps();
    await openBoard('OrderEntry');
    expect(screen.queryByText('Remove', { selector: 'button' })).toBeNull();
  });
  it('test_03_remove_asks_first_and_a_no_posts_nothing', async () => {
    await openBoard();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(shipRemoveButton('Vigil'));
    expect(window.confirm).toHaveBeenCalledWith('Remove Vigil from your fleet? This cannot be undone.');
    expect(post.mock.calls.filter(([path]) => path === '/api/ships/ship-vigil/remove')).toHaveLength(0);
  });
  it('test_04_a_confirmed_remove_posts_to_the_ship_remove_route_with_the_token', async () => { await openBoard(); vi.spyOn(window, 'confirm').mockReturnValue(true); post.mockImplementation((path) => Promise.resolve(path === '/api/matches' ? session('ALPHA') : setup(2))); fireEvent.click(shipRemoveButton('Vigil')); await waitFor(() => expect(post).toHaveBeenCalledWith('/api/ships/ship-vigil/remove', { participantToken: 'token-ALPHA' }, 'token-ALPHA')); });
  it('test_05_the_card_disappears_when_the_new_snapshot_arrives_and_the_message_says_so', async () => { await openBoard(); vi.spyOn(window, 'confirm').mockReturnValue(true); const next = { ...setup(2), ships: setup(2).ships.filter((s) => s.id !== 'ship-vigil') }; post.mockImplementation((path) => Promise.resolve(path === '/api/matches' ? session('ALPHA') : next)); fireEvent.click(shipRemoveButton('Vigil')); await screen.findByText('Vigil removed.'); await waitFor(() => expect(screen.queryByText('Vigil', { selector: 'h3' })).toBeNull()); });
  it('test_06_a_double_tap_removes_once', async () => { await openBoard(); vi.spyOn(window, 'confirm').mockReturnValue(true); let resolve!: (value: MatchSnapshot) => void; const pending = new Promise<MatchSnapshot>((r) => { resolve = r; }); post.mockImplementation((path) => path === '/api/matches' ? Promise.resolve(session('ALPHA')) : pending); const button = shipRemoveButton('Vigil'); fireEvent.click(button); fireEvent.click(button); expect(post.mock.calls.filter(([path]) => path === '/api/ships/ship-vigil/remove')).toHaveLength(1); resolve(setup(2)); });
  it('test_07_a_refusal_shows_as_an_alert', async () => { await openBoard(); vi.spyOn(window, 'confirm').mockReturnValue(true); post.mockImplementation((path) => path === '/api/matches' ? Promise.resolve(session('ALPHA')) : Promise.reject(new Error('Battle has started.'))); fireEvent.click(shipRemoveButton('Vigil')); expect((await screen.findByRole('alert')).textContent).toContain('Battle has started.'); });
  it('test_08_remove_fleet_confirms_with_the_ship_count_and_posts_to_the_fleet_remove_route', async () => { await openBoard(); vi.spyOn(window, 'confirm').mockReturnValue(true); post.mockImplementation((path) => Promise.resolve(path === '/api/matches' ? session('ALPHA') : setup(2))); fireEvent.click(getButton('Remove Fleet')); await waitFor(() => expect(window.confirm).toHaveBeenCalledWith('Remove Patrol Group and its 2 ships? This cannot be undone.')); await waitFor(() => expect(post).toHaveBeenCalledWith('/api/fleets/fleet-blue/remove', { participantToken: 'token-ALPHA' }, 'token-ALPHA')); });
  it('test_09_removing_the_active_fleet_clears_the_active_fleet', async () => { await openBoard(); vi.spyOn(window, 'confirm').mockReturnValue(true); const next = { ...setup(2), fleets: [{ id: 'fleet-red', ownerParticipantId: 'other', name: 'Red Fleet', faction: 'Red', fleetColor: '#ff4d6d' }], ships: [] }; post.mockImplementation((path) => Promise.resolve(path === '/api/matches' ? session('ALPHA') : next)); fireEvent.click(getButton('Remove Fleet')); await screen.findByText('Patrol Group removed.'); await waitFor(() => expect(screen.queryByText('Remove Fleet', { selector: 'button' })).toBeNull()); });
  it('test_10_rename_fleet_opens_a_form_prefilled_with_the_current_name_and_faction', async () => { await openBoard(); fireEvent.click(getButton('Rename Fleet')); expect((screen.getByLabelText('Fleet name') as HTMLInputElement).value).toBe('Patrol Group'); expect((screen.getByLabelText('Faction') as HTMLInputElement).value).toBe('Blue'); });
  it('test_11_save_name_posts_name_and_faction_to_the_fleet_route_and_closes_the_form', async () => { await openBoard(); fireEvent.click(getButton('Rename Fleet')); fireEvent.change(screen.getByLabelText('Fleet name'), { target: { value: 'Watch' } }); fireEvent.click(getButton('Save Name')); await waitFor(() => expect(post).toHaveBeenCalledWith('/api/fleets/fleet-blue', { participantToken: 'token-ALPHA', name: 'Watch', faction: 'Blue', fleetColor: null }, 'token-ALPHA')); await screen.findByText('Fleet renamed.'); expect(screen.queryByLabelText('Fleet name')).toBeNull(); });
  it('test_12_rename_and_remove_fleet_are_not_offered_outside_fleet_setup', async () => { await openBoard('OrderEntry'); expect(screen.queryByText('Rename Fleet', { selector: 'button' })).toBeNull(); expect(screen.queryByText('Remove Fleet', { selector: 'button' })).toBeNull(); });
});
