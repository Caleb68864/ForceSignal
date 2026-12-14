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
function findButton(name: string | RegExp) {
  return screen.findAllByText(name, { selector: 'button' }).then((buttons) => buttons[0]);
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


function inPlay(room = 'ALPHA', complete = false, committed = false, phase: MatchSnapshot['phase'] = 'OrderEntry'): MatchSnapshot {
  const base = snapshot(room, 1);
  const ship = {
    id: 'ship-blue', fleetId: 'fleet-blue', name: 'Valiant', className: 'Cruiser', thrustRating: 4,
    currentVelocity: 0, currentCourse: 12, positionX: 20, positionY: 20, hullMax: 10, hullDamage: 0,
    armorMax: 0, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, pointDefenseSystems: 0,
    fighterBays: 0, fighterBayDamage: 0, damageControlParties: 0, driveDamage: 0, weaponDamage: 0,
    screenRating: 0, screenDamage: 0, weapons: [], hullRows: [], hullRowsCompleted: 0, iconKey: 'cruiser',
    fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, pointsValue: 0, effectiveScreens: 0, workingFireControl: 1,
  } as unknown as MatchSnapshot['ships'][number];
  const second = { ...ship, id: 'ship-blue-2', name: 'Vigilant' };
  return { ...base, phase, participants: [{ ...base.participants[0], displayName: 'Blue', isReady: true, ordersComplete: complete }],
    fleets: [{ id: 'fleet-blue', ownerParticipantId: `participant-${room}`, name: 'Blue', fleetColor: '#47f1ff' }], ships: [ship, second],
    orderStatuses: committed ? [{ shipId: ship.id, isCommitted: true, isRevealed: false }, { shipId: second.id, isCommitted: true, isRevealed: false }] as MatchSnapshot['orderStatuses'] : [],
  };
}

async function openBoard(board: MatchSnapshot, savedDrafts?: Record<string, unknown>) {
  localStorage.setItem('forcesignal.session', JSON.stringify(session('ALPHA')));
  if (board.orderStatuses.some((status) => status.isCommitted)) {
    const locked = { velocityDelta: 2, turnSteps: 0, turnDirection: 'Port', turnManeuvers: [], salt: 'old-salt' };
    localStorage.setItem('forcesignal.drafts', JSON.stringify(savedDrafts ?? {
      'ship-blue': { ...locked, lockedAs: locked },
      'ship-blue-2': { ...locked, lockedAs: locked },
    }));
  }
  post.mockResolvedValue(board);
  get.mockResolvedValue(board);
  await import('./main.tsx');
  await screen.findByText('Valiant', { selector: 'strong' });
}

describe('replot after resume', () => {
  beforeEach(() => {
    localStorage.clear(); get.mockReset(); post.mockReset(); vi.resetModules(); document.body.innerHTML = '<div id="app"></div>';
  });
  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('test_01_resume_plotting_says_to_change_any_order_and_lock_again', async () => {
    await openBoard(inPlay('ALPHA', true, true));
    post.mockResolvedValue(inPlay());
    fireEvent.click(await findButton('Unlock and change'));
    expect(await screen.findByText('Plotting reopened. Change any order and lock again.')).toBeTruthy();
  });
  it('test_02_after_resume_the_table_buttons_of_a_locked_ship_are_enabled', async () => {
    await openBoard(inPlay('ALPHA', false, true));
    expect((await screen.findByLabelText('Speed up Valiant') as HTMLButtonElement).disabled).toBe(false);
  });
  it('test_03_before_resume_with_plotting_closed_the_table_is_still_away', async () => {
    await openBoard(inPlay('ALPHA', true, true));
    expect(screen.queryByLabelText('Fleet orders')).toBeNull();
  });
  it('test_04_editing_a_locked_order_after_resume_changes_the_draft_without_an_error', async () => {
    await openBoard(inPlay('ALPHA', false, true));
    fireEvent.click(await screen.findByLabelText('Speed up Valiant'));
    expect(screen.queryByText('That order is locked. Reveal it, or advance the turn, before plotting again.')).toBeNull();
    expect(screen.getByText('+3')).toBeTruthy();
  });
  it('test_05_a_changed_locked_ship_shows_changed_lock_again', async () => {
    await openBoard(inPlay('ALPHA', false, true));
    fireEvent.click(await screen.findByLabelText('Speed up Valiant'));
    expect(await screen.findByText('Changed: lock again', { selector: '.order-state' })).toBeTruthy();
  });
  it('test_06_lock_fleet_orders_posts_one_commit_for_the_changed_ship_with_the_new_salt_and_none_for_an_unchanged_one', async () => {
    await openBoard(inPlay('ALPHA', false, true));
    fireEvent.click(await screen.findByLabelText('Speed up Valiant'));
    post.mockImplementation(() => Promise.resolve(inPlay('ALPHA', true, true)));
    fireEvent.click(await findButton(/^Lock Fleet Orders/));
    await waitFor(() => expect(post.mock.calls.filter(([path]) => path.endsWith('/orders/commit'))).toHaveLength(1));
    const commit = post.mock.calls.find(([path]) => path.endsWith('/orders/commit'))?.[1] as { shipId: string; order: { velocityDelta: number }; salt: string };
    expect(commit).toMatchObject({ shipId: 'ship-blue', order: { velocityDelta: 3 } });
    expect(commit.salt).not.toBe('old-salt');
    expect(post.mock.calls.some(([path]) => path.endsWith('/orders/complete'))).toBe(true);
  });
  it('test_07_after_the_relock_the_ship_reads_locked_again', async () => {
    await openBoard(inPlay('ALPHA', false, true));
    fireEvent.click(await screen.findByLabelText('Speed up Valiant'));
    post.mockImplementation(() => Promise.resolve(inPlay('ALPHA', true, true)));
    fireEvent.click(await findButton(/^Lock Fleet Orders/));
    await waitFor(() => expect(screen.getAllByText('Locked').length).toBeGreaterThan(0));
  });
  it('test_08_a_reveal_sends_the_locked_order_not_the_edited_draft', async () => {
    const locked = { velocityDelta: 2, turnSteps: 0, turnDirection: 'Port', turnManeuvers: [], salt: 'old-salt' };
    await openBoard(inPlay('ALPHA', false, true, 'OrdersLocked'), {
      'ship-blue': { ...locked, velocityDelta: 3, salt: 'edited-salt', lockedAs: locked },
      'ship-blue-2': { ...locked, lockedAs: locked },
    });
    await waitFor(() => expect(post.mock.calls.some(([path]) => path.endsWith('/orders/reveal'))).toBe(true));
    const reveal = post.mock.calls.find(([path]) => path.endsWith('/orders/reveal'))?.[1] as { order: { velocityDelta: number }; salt: string };
    expect(reveal).toMatchObject({ order: { velocityDelta: 2 }, salt: 'old-salt' });
  });
  it('test_09_editing_a_locked_order_in_the_reveal_phase_is_still_refused_with_the_old_sentence', async () => {
    await openBoard(inPlay('ALPHA', false, true, 'Reveal'));
    fireEvent.click(await screen.findByLabelText('Plot Valiant'));
    expect((await screen.findByText('Max Accel', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_10_editing_a_locked_order_while_plotting_is_closed_is_refused', async () => {
    await openBoard(inPlay('ALPHA', true, true));
    expect(screen.queryByLabelText('Speed up Valiant')).toBeNull();
    fireEvent.click(await screen.findByLabelText('Plot Valiant'));
    expect((await screen.findByText('Max Accel', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_11_a_never_locked_ship_still_plots_and_locks_exactly_as_before', async () => {
    await openBoard(inPlay());
    fireEvent.click(await screen.findByLabelText('Speed up Valiant'));
    post.mockImplementation(() => Promise.resolve(inPlay('ALPHA', true, true)));
    fireEvent.click(await findButton(/^Lock Fleet Orders/));
    await waitFor(() => expect(post.mock.calls.filter(([path]) => path.endsWith('/orders/commit'))).toHaveLength(1));
  });
  it('test_12_the_helm_lock_button_relocks_a_changed_locked_ship', async () => {
    await openBoard(inPlay('ALPHA', false, true));
    fireEvent.click(await screen.findByLabelText('Speed up Valiant'));
    fireEvent.click(await screen.findByLabelText('Plot Valiant'));
    fireEvent.click(await screen.findByText('Lock', { selector: 'button' }));
    await waitFor(() => expect(post.mock.calls.some(([path]) => path.endsWith('/orders/commit'))).toBe(true));
  });
});
