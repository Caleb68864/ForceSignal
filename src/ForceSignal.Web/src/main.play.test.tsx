// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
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



import { sessionKey } from './constants.ts';

afterEach(() => {
  unmountApps();
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '';
});

// All ship and combat numbers here are invented test values, not rules data.
function playSnapshot(room: string, phase: string, complete = false): MatchSnapshot {
  const base = snapshot(room, 1);
  const ship = (id: string, name: string) => ({
    id, fleetId: 'fleet-one', name, className: 'Test Hull', thrustRating: 4,
    currentVelocity: 0, currentCourse: 0, positionX: 10, positionY: 10,
    hullMax: 10, hullDamage: 0, armorMax: 0, armorDamage: 0,
    fireControlMax: 1, fireControlDamage: 0, pointDefenseSystems: 0,
    fighterBays: 0, fighterBayDamage: 0, damageControlParties: 0, driveDamage: 0,
    weaponDamage: 0, screenRating: 0, screenDamage: 0,
    weapons: [{ id: 'mount', name: 'Test Beam', attackDice: 1, maxRange: 20, arcs: ['Fore'], ammoMax: 0, ammoUsed: 0, reloadTurns: 0, kind: 'Beam' }],
    isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0,
    fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0,
    workingFireControl: 1, repairableSystems: [],
  });
  const ships = [ship('ship-one', 'Valiant'), ship('ship-two', 'Vigilant')];
  return { ...base, phase, participants: [{ ...base.participants[0], isReady: true, ordersComplete: complete }],
    fleets: [{ id: 'fleet-one', ownerParticipantId: `participant-${room}`, name: 'Test Fleet', fleetColor: '#47f1ff' }],
    ships, firingParticipantId: `participant-${room}`, firingShipId: 'ship-one', activatedShipIds: [],
  } as unknown as MatchSnapshot;
}

async function openPlay(room = 'ALPHA', phase = 'OrderEntry', complete = false) {
  const current = playSnapshot(room, phase, complete);
  localStorage.setItem(sessionKey, JSON.stringify(session(room)));
  get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? current : {}));
  post.mockImplementation((path) => Promise.resolve(String(path).endsWith('/firing-solution') ? { attackerShipId: 'ship-one', targetShipId: 'ship-two', canFire: true, blocker: null, targetArc: 'Fore', mapRange: 1, rangeDisagreesWithMap: false, toHitNumber: null, workingFireControl: 1, engagedTargetCount: 0, targetScreens: 0, needleTargets: [] } : current));
  await import('./main.tsx');
  await screen.findByLabelText('Battle views', { selector: 'nav.play-tabs' });
  return current;
}

describe('play screen wiring', () => {
  beforeEach(() => { window.history.replaceState(null, '', '/'); unmountApps(); localStorage.clear(); get.mockReset(); post.mockReset(); hub.notify = undefined; vi.resetModules(); document.body.innerHTML = '<div id="app"></div>'; });
  afterEach(() => { unmountApps(); window.history.replaceState(null, '', '/'); document.body.innerHTML = ''; });

  it('test_01_play_shows_four_tabs_and_the_orders_screen_first', async () => {
    await openPlay();
    const nav = await screen.findByLabelText('Battle views', { selector: 'nav.play-tabs' });
    for (const name of ['Orders', 'Play Map', 'Ships', 'Log']) expect(nav.textContent).toContain(name);
    expect(await screen.findByLabelText('Orders')).toBeTruthy();
  });
  it('test_02_firing_selects_the_fire_tab_without_a_click', async () => {
    await openPlay('ALPHA', 'Firing');
    expect((await screen.findByLabelText('Battle views', { selector: 'nav.play-tabs' })).querySelector('button[aria-current=page]')?.textContent).toBe('Fire');
    expect(await screen.findByLabelText('Valiant firing controls')).toBeTruthy();
  });
  it('test_03_a_new_phase_brings_the_phase_tab_back', async () => {
    const current = await openPlay();
    fireEvent.click(await screen.findByText('Ships', { selector: 'button' }));
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? { ...current, phase: 'Firing', version: 2 } : {}));
    act(() => hub.notify?.(current.matchId, 2, 'phase changed'));
    await waitFor(() => expect(screen.getByLabelText('Battle views', { selector: 'nav.play-tabs' }).querySelector('button[aria-current=page]')?.textContent).toBe('Fire'));
  });
  it('test_04_tapping_an_order_row_opens_the_helm', async () => {
    await openPlay(); fireEvent.click(await screen.findByLabelText('Plot Valiant')); 
    expect(await screen.findByRole('dialog', { name: 'Valiant helm' })).toBeTruthy();
  });
  it('test_05_the_lock_button_in_the_bar_counts_plotted_ships', async () => {
    await openPlay();
    expect(await screen.findByText('Lock Fleet Orders (0 of 2 plotted)', { selector: 'button' })).toBeTruthy();
    fireEvent.click(await screen.findByLabelText('Plot Valiant')); 
    fireEvent.change(screen.getByLabelText('Speed change'), { target: { value: '1' } });
    expect(await screen.findByText('Lock Fleet Orders (1 of 2 plotted)', { selector: 'button' })).toBeTruthy();
  });
  it('test_06_locking_posts_the_commitments', async () => {
    await openPlay();
    fireEvent.click(screen.getByLabelText('Speed up Valiant')); fireEvent.click(screen.getByLabelText('Speed up Vigilant'));
    fireEvent.click(await screen.findByText('Lock Fleet Orders (2 of 2 plotted)', { selector: 'button' }));
    await waitFor(() => expect(post.mock.calls.some(([path]) => String(path).endsWith('/orders/commit'))).toBe(true));
  });
  it('test_07_unlock_and_change_is_the_secondary_after_locking', async () => {
    await openPlay('ALPHA', 'OrderEntry', true);
    const button = await screen.findByText('Unlock and change', { selector: 'button' });
    fireEvent.click(button);
    await waitFor(() => expect(post.mock.calls.some(([path]) => String(path).endsWith('/orders/complete'))).toBe(true));
  });
  it('test_08_fire_posts_a_shot', async () => {
    await openPlay('ALPHA', 'Firing');
    await screen.findByLabelText('Valiant firing controls');
    fireEvent.click(await screen.findByText('Use Map Range', { selector: 'button' }));
    const controls = within(await screen.findByLabelText('Valiant firing controls'));
    await waitFor(() => expect((controls.getByText('Fire', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(controls.getByText('Fire', { selector: 'button' }));
    await waitFor(() => expect(post.mock.calls.some(([path, body]) => String(path).includes('/fire') && JSON.stringify(body).includes('ship-one'))).toBe(true));
  });
  it('test_09_the_ships_tab_lists_my_ships_first_and_has_undo_damage_after_damage', async () => {
    await openPlay(); fireEvent.click(await screen.findByText('Ships', { selector: 'button' }));
    expect(await screen.findByText('Valiant')).toBeTruthy();
    fireEvent.click(await screen.findByText('Firecon Hit', { selector: 'button' }));
    await waitFor(() => expect((screen.getByText('Undo Damage', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(false));
  });
  it('test_10_map_and_log_tabs_render_their_views', async () => {
    await openPlay(); fireEvent.click(await screen.findByText('Play Map', { selector: 'button' }));
    await waitFor(() => expect(document.querySelector('.play-map-view')).toBeTruthy());
    fireEvent.click(await screen.findByText('Log', { selector: 'button' }));
    expect(await screen.findByText('Battle record')).toBeTruthy();
  });
  it('test_11_public_display_shows_only_the_map', async () => {
    await openPlay();
    fireEvent.click(await screen.findByText('Menu', { selector: 'button' }));
    fireEvent.click(await screen.findByText('Public Display', { selector: 'button' }));
    await waitFor(() => expect(screen.queryByLabelText('Battle views')).toBeNull());
    expect(document.querySelector('.play-map-view')).toBeTruthy();
  });
});
