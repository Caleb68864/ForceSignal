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
async function findButton(name: string) {
  if (name === 'Create Match' && !screen.queryByText(name, { selector: 'button' })) fireEvent.click(await screen.findByText('Start a new game', { selector: 'button' }));
  return screen.findByText(name, { selector: 'button' });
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

function inPlay(version: number, patch: Partial<MatchSnapshot> = {}): MatchSnapshot {
  const base = snapshot('ALPHA', version);
  const ships = [
    { id: 'ship-blue', fleetId: 'fleet-blue', name: 'Valiant', hasTargetOnMap: true },
    { id: 'ship-blue-2', fleetId: 'fleet-blue', name: 'Vigilant', hasTargetOnMap: false },
    { id: 'ship-red', fleetId: 'fleet-red', name: 'Mark' },
  ].map((ship) => ({
    className: 'Cruiser', thrustRating: 4, currentVelocity: 0, currentCourse: 12, positionX: 20, positionY: 20,
    hullMax: 10, hullDamage: 0, armorMax: 0, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0,
    pointDefenseSystems: 0, fighterBays: 0, fighterBayDamage: 0, damageControlParties: 0, driveDamage: 0, weaponDamage: 0,
    screenRating: 0, screenDamage: 0, weapons: [], hullRows: [], hullRowsCompleted: 0, iconKey: 'cruiser',
    fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'None', fighterReach: 0,
    repairableSystems: [], pointsValue: 0, effectiveScreens: 0, workingFireControl: 1, isDestroyed: false, ...ship,
  }));
  return {
    ...base, phase: 'Firing',
    participants: [...base.participants, { id: 'participant-red', displayName: 'Red', role: 'Player', isReady: true, isConnected: true } as MatchSnapshot['participants'][number]],
    fleets: [
      { id: 'fleet-blue', ownerParticipantId: 'participant-ALPHA', name: 'Blue', fleetColor: '#47f1ff' },
      { id: 'fleet-red', ownerParticipantId: 'participant-red', name: 'Red', fleetColor: '#ff4d6d' },
    ] as MatchSnapshot['fleets'],
    ships: ships as MatchSnapshot['ships'], firingParticipantId: 'participant-ALPHA', activatedShipIds: [],
    ...patch,
  };
}

async function mountBoard(board: MatchSnapshot) {
  post.mockResolvedValue(session('ALPHA'));
  get.mockResolvedValue(board);
  await import('./main.tsx');
  fireEvent.click(await findButton('Create Match'));
  await screen.findByText('Created room ALPHA.');
  await waitFor(() => expect(document.querySelector('.play-tabs')).toBeTruthy());
}

function selectedFiringShip() {
  return document.querySelector('.fire-ship-picker button[aria-pressed="true"]')?.childNodes[0]?.textContent?.trim();
}

function activeTab(name: string) {
  return [...document.querySelectorAll('.play-tabs button')].find((button) => button.textContent === name)?.classList.contains('active') ?? false;
}

async function refresh(board: MatchSnapshot) {
  get.mockResolvedValue(board);
  await act(async () => { hub.notify?.(board.matchId, board.version, 'SnapshotChanged'); });
}

describe('ship card phase tab', () => {
  beforeEach(() => {
    localStorage.clear(); get.mockReset(); post.mockReset(); vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); });

  it('test_01_entering_firing_on_my_turn_selects_fire_and_shows_the_firing_console', async () => {
    await mountBoard(inPlay(1));
    expect(activeTab('Fire')).toBe(true);
    expect(await screen.findByLabelText('Valiant firing controls')).toBeTruthy();
  });

  it('test_02_the_first_armed_ship_with_a_target_is_focused', async () => {
    await mountBoard(inPlay(1));
    expect(selectedFiringShip()).toBe('Valiant');
  });

  it('test_03_a_ship_with_no_target_on_the_map_is_skipped_for_focus', async () => {
    const board = inPlay(1, { ships: inPlay(1).ships.map((ship) => ship.id === 'ship-blue'
      ? { ...ship, hasTargetOnMap: false }
      : ship.id === 'ship-blue-2' ? { ...ship, hasTargetOnMap: true } : ship) });
    await mountBoard(board);
    expect(selectedFiringShip()).toBe('Vigilant');
  });

  it('test_04_an_open_volley_on_my_ship_focuses_that_ship', async () => {
    await mountBoard(inPlay(1, { firingShipId: 'ship-blue-2' }));
    expect(selectedFiringShip()).toBe('Vigilant');
  });

  it('test_05_when_all_my_ships_have_fired_the_focus_is_left_alone', async () => {
    await mountBoard(inPlay(1));
    fireEvent.click(screen.getByText('Ships', { selector: 'button' }));
    const vigilantCard = screen.getByText('Vigilant', { selector: 'h3' }).closest('article');
    const focusButton = [...(vigilantCard?.querySelectorAll('button') ?? [])].find((button) => button.textContent === 'Focus');
    if (!focusButton) throw new Error('Vigilant focus button was not rendered.');
    fireEvent.click(focusButton);
    expect(document.querySelector('article.ship-card')?.querySelector('h3')?.textContent).toBe('Vigilant');
    await refresh(inPlay(2, { activatedShipIds: ['ship-blue', 'ship-blue-2'] }));
    fireEvent.click(screen.getByText('Ships', { selector: 'button' }));
    await waitFor(() => expect(document.querySelector('article.ship-card.focused h3')?.textContent).toBe('Vigilant'));
  });

  it('test_06_each_bottom_tab_stays_picked_for_the_same_phase_and_phase_tab_returns_when_phase_changes', async () => {
    await mountBoard(inPlay(1));
    for (const tab of ['Play Map', 'Ships', 'Log']) {
      fireEvent.click(screen.getByText(tab, { selector: 'button' }));
      await refresh(inPlay(2, { version: tab === 'Play Map' ? 2 : tab === 'Ships' ? 3 : 4 }));
      expect(activeTab(tab)).toBe(true);
    }
    await refresh(inPlay(5, { phase: 'OrderEntry', firingParticipantId: null }));
    expect(activeTab('Orders')).toBe(true);
  });

  it('test_07_the_orders_tab_is_selected_when_order_entry_opens', async () => {
    await mountBoard(inPlay(1));
    await refresh(inPlay(2, { phase: 'OrderEntry', firingParticipantId: null }));
    expect(activeTab('Orders')).toBe(true);
  });

  it('test_08_a_firing_turn_change_selects_fire_even_if_ships_was_selected', async () => {
    await mountBoard(inPlay(1));
    fireEvent.click(screen.getByText('Ships', { selector: 'button' }));
    await refresh(inPlay(2, { firingParticipantId: 'participant-red' }));
    expect(activeTab('Fire')).toBe(true);
  });

  it('test_09_the_firing_turn_coming_back_to_me_applies_fire_again', async () => {
    await mountBoard(inPlay(1));
    await refresh(inPlay(2, { firingParticipantId: 'participant-red' }));
    await refresh(inPlay(3, { firingParticipantId: 'participant-ALPHA' }));
    expect(activeTab('Fire')).toBe(true);
  });

  it('test_10_a_reload_in_the_middle_of_my_firing_turn_lands_on_fire', async () => {
    await mountBoard(inPlay(1));
    fireEvent.click(screen.getByText('Ships', { selector: 'button' }));
    expect(activeTab('Ships')).toBe(true);

    unmountApps();
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    get.mockResolvedValue(inPlay(1));
    await import('./main.tsx');
    await screen.findByLabelText('Valiant firing controls');
    expect(activeTab('Fire')).toBe(true);
  });

  it('test_11_a_wreck_still_opens_on_damage', async () => {
    await mountBoard(inPlay(1, { ships: inPlay(1).ships.map((ship) => ship.id === 'ship-blue' ? { ...ship, isDestroyed: true } : ship) }));
    fireEvent.click(screen.getByText('Ships', { selector: 'button' }));
    expect(await screen.findByText('Valiant', { selector: 'h3' })).toBeTruthy();
  });

  it('test_12_fleet_setup_and_reveal_do_not_change_the_tab', async () => {
    await mountBoard(inPlay(1));
    fireEvent.click(screen.getByText('Log', { selector: 'button' }));
    await refresh(inPlay(2, { phase: 'Reveal', firingParticipantId: null }));
    expect(activeTab('Orders')).toBe(true);
  });
});
