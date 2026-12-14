// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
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
function getButton(name: string) {
  return screen.getByText(name, { selector: 'button' });
}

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


const onlineSeat = { participantId: 'blue', displayName: 'Blue Admiral', role: 'Player', isClaimed: true, isOnline: true, fleetCount: 1, shipCount: 1 };
const offlineSeat = { participantId: 'red', displayName: 'Red Admiral', role: 'Player', isClaimed: true, isOnline: false, fleetCount: 1, shipCount: 2 };
const identity = { matchId: 'match-room', joinCode: 'PIVOT-VIOLET-SEVEN-INDIGO', hasUnclaimedSeats: false, hasOfflineSeats: true };

beforeEach(() => {
  localStorage.clear();
  get.mockReset();
  post.mockReset();
  vi.resetModules();
  readFeatures.mockReset();
  readFeatures.mockResolvedValue(engines);
  document.body.innerHTML = '<div id="app"></div>';
});
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); });

async function openJoin() {
  await import('./main.tsx');
  fireEvent.click(await screen.findByText('Join with a room code', { selector: 'button' }));
  const code = await screen.findByLabelText('Room code');
  fireEvent.change(code, { target: { value: 'PIVOT-VIOLET-SEVEN-INDIGO' } });
  fireEvent.click(getButton('Join Match'));
}
function roomLookup(overrides: Partial<typeof identity> = {}) {
  get.mockImplementation((path) => path.includes('/by-code/')
    ? Promise.resolve({ ...identity, ...overrides })
    : Promise.resolve([onlineSeat, offlineSeat]));
}

it('test_01_joining_looks_the_room_up_first', async () => {
  roomLookup();
  await openJoin();
  await screen.findByText('Join as a new player', { selector: 'button' });
  expect(get.mock.calls[0]?.[0]).toBe('/api/matches/by-code/PIVOT-VIOLET-SEVEN-INDIGO');
});
it('test_02_a_room_with_no_offline_or_unclaimed_seats_joins_as_before', async () => {
  roomLookup({ hasOfflineSeats: false });
  post.mockResolvedValue(session('ROOM'));
  await openJoin();
  await screen.findByText('Joined room ROOM.');
  expect(post.mock.calls[0]?.[0]).toBe('/api/matches/join');
  expect(screen.queryByText('Join as a new player', { selector: 'button' })).toBeNull();
});
it('test_03_a_room_with_an_offline_seat_opens_the_picker_instead_of_joining', async () => {
  roomLookup();
  await openJoin();
  await screen.findByText('Join as a new player', { selector: 'button' });
  expect(screen.getByText('Take your seat back, or join as a new player.')).toBeTruthy();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(getButton('Cancel'));
  await screen.findByText('Join Match', { selector: 'button' });
});
it('test_04_an_online_seat_is_listed_disabled_and_marked_online', async () => {
  roomLookup(); await openJoin();
  const button = await screen.findByText(/Blue Admiral · Player · 1 fleet, 1 ship · online/, { selector: 'button' });
  expect((button as HTMLButtonElement).disabled).toBe(true);
});
it('test_05_an_offline_seat_says_take_this_seat_back_and_shows_its_ships', async () => {
  roomLookup(); await openJoin();
  expect(await screen.findByText(/Red Admiral · Player · 1 fleet, 2 ships · take this seat back/, { selector: 'button' })).toBeTruthy();
});
it('test_06_taking_a_seat_back_posts_the_claim_with_the_room_code_and_starts_the_session', async () => {
  roomLookup(); post.mockResolvedValue(session('ROOM'));
  await openJoin();
  fireEvent.click(await screen.findByText(/Red Admiral · Player · 1 fleet, 2 ships · take this seat back/, { selector: 'button' }));
  await screen.findByText('Took command as Red Admiral.');
  expect(post).toHaveBeenCalledWith('/api/matches/match-room/seats/red/claim', { displayName: 'Red Admiral', joinCode: identity.joinCode }, undefined);
});
it('test_07_join_as_a_new_player_posts_the_ordinary_join', async () => {
  roomLookup(); post.mockResolvedValue(session('ROOM'));
  await openJoin(); fireEvent.click(await screen.findByText('Join as a new player', { selector: 'button' }));
  await screen.findByText('Joined room ROOM.');
  expect(post).toHaveBeenCalledWith('/api/matches/join', { displayName: 'Admiral', joinCode: identity.joinCode }, undefined);
});
it('test_08_a_battle_has_started_refusal_shows_as_an_alert_and_keeps_the_picker', async () => {
  roomLookup();
  const { ApiRequestError } = await import('./lib/api.ts');
  post.mockRejectedValue(new ApiRequestError('This battle has started. Take back an empty seat or ask the host for a snapshot.', 400));
  await openJoin(); fireEvent.click(await screen.findByText('Join as a new player', { selector: 'button' }));
  expect((await screen.findByRole('alert')).textContent).toContain('This battle has started.');
  expect(screen.getByText(/Red Admiral · Player/)).toBeTruthy();
});
it('test_09_an_unknown_code_still_says_there_is_no_room', async () => {
  const { ApiRequestError } = await import('./lib/api.ts');
  get.mockRejectedValue(new ApiRequestError('Match was not found.', 404));
  await openJoin();
  expect((await screen.findByRole('alert')).textContent).toContain('There is no room PIVOT-VIOLET-SEVEN-INDIGO');
});
it('test_10_a_restored_room_with_unclaimed_seats_still_opens_the_picker_and_has_no_join_as_new_button', async () => {
  get.mockImplementation((path) => path.includes('/by-code/')
    ? Promise.resolve({ ...identity, hasOfflineSeats: false, hasUnclaimedSeats: true })
    : Promise.resolve([{ ...offlineSeat, isClaimed: false, isOnline: false }]));
  await openJoin();
  expect(await screen.findByText(/Red Admiral · Player/)).toBeTruthy();
  expect(screen.queryByText('Join as a new player', { selector: 'button' })).toBeNull();
});
it('test_11_the_leave_confirmation_names_the_room_code_and_says_the_seat_can_be_taken_back', async () => {
  post.mockResolvedValue(session('ROOM'));
  get.mockResolvedValue(snapshot('ROOM', 1));
  await import('./main.tsx');
  fireEvent.click(await findButton('Create Match'));
  await screen.findByText('Created room ROOM.');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(getButton('Menu'));
  await screen.findByRole('dialog', { name: 'Game menu' });
  fireEvent.click(getButton('Leave Device Session'));
  expect(confirm.mock.calls[0]?.[0]).toContain('room code ROOM while the battle is on');
  expect(confirm.mock.calls[0]?.[0]).toContain('Your seat and ships stay in the match.');
});
it('test_12_a_claim_refused_because_the_device_holds_a_seat_shows_the_sentence_as_an_alert', async () => {
  roomLookup();
  const { ApiRequestError } = await import('./lib/api.ts');
  post.mockRejectedValue(new ApiRequestError('This device already holds a seat.', 400));
  await openJoin(); fireEvent.click(await screen.findByText(/Red Admiral · Player · 1 fleet, 2 ships · take this seat back/, { selector: 'button' }));
  expect((await screen.findByRole('alert')).textContent).toContain('This device already holds a seat.');
});
