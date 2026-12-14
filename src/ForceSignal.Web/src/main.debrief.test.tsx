// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { warmAppModules } from './test/warmApp.ts';
import { blankRulesProfile, type MatchSnapshot, type Session } from './types.ts';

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

import { openingFleetsKey } from './lib/rematch.ts';

// All fixture values are invented test data, not rules values.
function debriefSnapshot(room = 'FINAL', phase = 'Firing'): MatchSnapshot {
  const base = snapshot(room, 3);
  const s = (id: string, owner: string) => ({
    id, fleetId: `fleet-${owner}`, name: `Test ${owner}`, className: 'Test Hull', thrustRating: 4,
    currentVelocity: 2, currentCourse: 30, positionX: 12, positionY: 18,
    hullMax: 10, hullDamage: 2, armorMax: 4, armorDamage: 1, fireControlMax: 1,
    fireControlDamage: 0, pointDefenseSystems: 0, fighterBays: 0, fighterBayDamage: 0,
    damageControlParties: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, screenDamage: 0,
    weapons: [{ id: `weapon-${id}`, name: 'Test Beam', attackDice: 1, maxRange: 20, arcs: ['Fore'], ammoMax: 3, ammoUsed: 2, reloadTurns: 0, kind: 'Beam' }],
    isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0,
    fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 20, effectiveScreens: 0,
    workingFireControl: 1, repairableSystems: [],
  });
  return { ...base, phase, rules: { ...blankRulesProfile, name: 'Invented test rules' }, battleOver: { reason: 'EndedByHost', message: 'The host ended the battle.' },
    participants: [{ id: `participant-${room}`, displayName: 'Host', role: 'Owner', isReady: true, isConnected: true }, { id: 'guest-id', displayName: 'Guest', role: 'Guest', isReady: true, isConnected: true }] as MatchSnapshot['participants'],
    fleets: [{ id: `fleet-participant-${room}`, ownerParticipantId: `participant-${room}`, name: 'Test Fleet', fleetColor: '#47f1ff' }, { id: 'fleet-guest-id', ownerParticipantId: 'guest-id', name: 'Guest Fleet', fleetColor: '#47f1ff' }],
    ships: [s('ship-host', `participant-${room}`), s('ship-guest', 'guest-id')],
  } as unknown as MatchSnapshot;
}

async function openDebrief(asGuest = false, current = debriefSnapshot()) {
  const seat = asGuest ? { ...session(current.joinCode), participantId: 'guest-id', participantToken: 'guest-token' } : session(current.joinCode);
  localStorage.setItem(sessionKey, JSON.stringify(seat));
  get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? current : {}));
  post.mockImplementation((path) => Promise.resolve(String(path).endsWith('/firing-solution') ? {} : current));
  await import('./main.tsx');
  if (current.battleOver) await screen.findByLabelText('Battle over');
  else await screen.findByLabelText('Battle views', { selector: 'nav.play-tabs' });
  return { current, seat };
}

describe('debrief screen wiring', () => {
  beforeEach(() => { window.history.replaceState(null, '', '/'); unmountApps(); localStorage.clear(); get.mockReset(); post.mockReset(); hub.notify = undefined; vi.resetModules(); document.body.innerHTML = '<div id="app"></div>'; });
  afterEach(() => { unmountApps(); window.history.replaceState(null, '', '/'); document.body.innerHTML = ''; });

  it('test_01_a_finished_battle_shows_the_debrief_not_the_old_panel', async () => {
    await openDebrief();
    expect(screen.getByText('The host ended the battle.')).toBeTruthy();
    expect(screen.getByText('This app records what happened. Your rulebook decides who won.')).toBeTruthy();
    expect(screen.queryByLabelText('Battle views')).toBeNull();
    expect(screen.queryByText('Fleet setup')).toBeNull();
  });
  it('test_02_export_and_snapshot_buttons_work', async () => {
    await openDebrief();
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    fireEvent.click(screen.getByText('Export Battle Log', { selector: 'button' }));
    fireEvent.click(screen.getByText('Save Snapshot', { selector: 'button' }));
    expect(create).toHaveBeenCalledTimes(2);
    create.mockRestore();
  });
  it('test_03_home_leaves_without_a_confirm', async () => {
    await openDebrief();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByText('Home', { selector: 'button' }));
    await screen.findByText('Start a new game', { selector: 'button' });
    expect(confirm).not.toHaveBeenCalled();
    expect(localStorage.getItem(sessionKey)).toBeNull();
    confirm.mockRestore();
  });
  it('test_04_host_play_again_creates_the_new_room_in_order', async () => {
    const current = debriefSnapshot();
    localStorage.setItem(openingFleetsKey, JSON.stringify({ [current.matchId]: { savedAt: 1, opening: { 'ship-host': { x: 3, y: 7, velocity: 1, course: 45, fighterStatus: 'Docked' } } } }));
    await openDebrief(false, current);
    const next = session('NEXT');
    const nextSnapshot = { ...snapshot('NEXT', 1), phase: 'FleetSetup', rules: { ...blankRulesProfile, name: 'Invented test rules' }, fleets: [{ id: 'new-fleet', ownerParticipantId: next.participantId, name: 'Test Fleet', fleetColor: '#47f1ff' }], ships: [] } as MatchSnapshot;
    get.mockImplementation((path) => Promise.resolve(path.includes('match-NEXT') ? nextSnapshot : current));
    post.mockImplementation(async (path) => {
      if (path === '/api/matches') return next;
      if (path.endsWith('/fleets')) return nextSnapshot;
      if (path.endsWith('/ships')) return { ...nextSnapshot, ships: [{ ...debriefSnapshot('NEXT').ships[0], id: 'new-ship', fleetId: 'new-fleet', name: 'Test Host', positionX: 3, positionY: 7 }] };
      return nextSnapshot;
    });
    fireEvent.click(screen.getByText('Play again with the same forces and numbers', { selector: 'button' }));
    await screen.findByText('Room NEXT is ready for the rematch.', { exact: false });
    expect(post.mock.calls.map(([path]) => path)).toEqual(['/api/matches', '/api/matches/match-NEXT/rules-profile', '/api/matches/match-NEXT/table', '/api/matches/match-NEXT/points-limit', '/api/matches/match-NEXT/fleets', '/api/fleets/new-fleet/ships']);
    await waitFor(() => expect(document.querySelector('main')?.getAttribute('data-screen')).toBe('setup'));
    expect(screen.getByLabelText('Room NEXT: show the code and invite link')).toBeTruthy();
  });
  it('test_05_the_rematch_requests_carry_no_damage', async () => {
    const current = debriefSnapshot();
    localStorage.setItem(openingFleetsKey, JSON.stringify({ [current.matchId]: { savedAt: 1, opening: { 'ship-host': { x: 3, y: 7, velocity: 1, course: 45, fighterStatus: 'Docked' } } } }));
    await openDebrief(false, current);
    const next = session('NEXT');
    const nextSnapshot = { ...snapshot('NEXT', 1), phase: 'FleetSetup', rules: { ...blankRulesProfile, name: 'Invented test rules' }, fleets: [{ id: 'new-fleet', ownerParticipantId: next.participantId, name: 'Test Fleet', fleetColor: '#47f1ff' }], ships: [] } as MatchSnapshot;
    get.mockImplementation((path) => Promise.resolve(path.includes('match-NEXT') ? nextSnapshot : current));
    post.mockImplementation(async (path) => path === '/api/matches' ? next : path.endsWith('/fleets') ? nextSnapshot : path.endsWith('/ships') ? { ...nextSnapshot, ships: [] } : nextSnapshot);
    fireEvent.click(screen.getByText('Play again with the same forces and numbers', { selector: 'button' }));
    await waitFor(() => expect(post.mock.calls.some(([path]) => String(path).endsWith('/ships'))).toBe(true));
    const bodies = post.mock.calls.map(([, body]) => JSON.stringify(body));
    expect(bodies.some((body) => /hullDamage|armorDamage|driveDamage|fireControlDamage|weaponDamage/.test(body))).toBe(false);
    const shipBody = post.mock.calls.find(([path]) => String(path).endsWith('/ships'))?.[1] as { startX: number; startY: number; initialVelocity: number; initialCourse: number; weapons: { ammoUsed: number }[] };
    expect(shipBody).toMatchObject({ startX: 3, startY: 7, initialVelocity: 1, initialCourse: 45 });
    expect(shipBody.weapons.every((weapon) => weapon.ammoUsed === 0)).toBe(true);
  });
  it('test_06_a_guest_joins_with_the_code_and_gets_their_fleets_back', async () => {
    const current = debriefSnapshot();
    localStorage.setItem(openingFleetsKey, JSON.stringify({ [current.matchId]: { savedAt: 1, opening: { 'ship-guest': { x: 9, y: 11, velocity: 2, course: 90, fighterStatus: 'Docked' } } } }));
    await openDebrief(true, current);
    const joined = { ...session('NEXT-ROOM'), participantId: 'guest-id', participantToken: 'guest-token' };
    let joinedSnapshot = { ...snapshot('NEXT-ROOM', 1), phase: 'FleetSetup', rules: { ...blankRulesProfile, name: 'Invented test rules' }, fleets: [], ships: [] } as MatchSnapshot;
    get.mockImplementation((path) => Promise.resolve(path.includes('match-NEXT-ROOM') ? joinedSnapshot : current));
    post.mockImplementation(async (path, body, token) => {
      if (path === '/api/matches/join') return joined;
      if (String(path).endsWith('/fleets')) {
        expect(token).toBeUndefined();
        expect(body).toMatchObject({ participantToken: 'guest-token' });
        joinedSnapshot = { ...joinedSnapshot, fleets: [{ id: 'guest-new-fleet', ownerParticipantId: 'guest-id', name: 'Guest Fleet', fleetColor: '#47f1ff' }] };
      }
      if (String(path).endsWith('/ships')) joinedSnapshot = { ...joinedSnapshot, ships: [{ ...debriefSnapshot('NEXT-ROOM').ships[1], id: 'guest-new-ship', fleetId: 'guest-new-fleet', name: 'Test Guest', positionX: 9, positionY: 11 }] };
      return joinedSnapshot;
    });
    fireEvent.change(screen.getByLabelText('New room code'), { target: { value: 'NEXT-ROOM' } });
    fireEvent.click(screen.getByText('Join the new room', { selector: 'button' }));
    await waitFor(() => expect(document.querySelector('main')?.getAttribute('data-screen')).toBe('setup'));
    expect(post.mock.calls.map(([path]) => path)).toEqual(['/api/matches/join', '/api/matches/match-NEXT-ROOM/fleets', '/api/fleets/guest-new-fleet/ships']);
    expect(post.mock.calls.slice(1).every(([, body]) => JSON.stringify(body).includes('guest-token'))).toBe(true);
    expect(post.mock.calls[2][1]).toMatchObject({ startX: 9, startY: 11 });
  });
  it('test_07_a_failed_join_adds_no_fleets', async () => {
    await openDebrief(true);
    post.mockImplementation((path) => String(path) === '/api/matches/join' ? Promise.reject(new Error('Unknown room.')) : Promise.resolve(debriefSnapshot()));
    fireEvent.change(screen.getByLabelText('New room code'), { target: { value: 'BAD-CODE' } });
    fireEvent.click(screen.getByText('Join the new room', { selector: 'button' }));
    await screen.findByLabelText('Battle over');
    expect(post.mock.calls.some(([path]) => String(path).endsWith('/fleets'))).toBe(false);
  });
  it('test_08_the_opening_is_recorded_in_turn_1_and_only_then', async () => {
    const current = { ...debriefSnapshot('TRACK', 'OrderEntry'), battleOver: null, phase: 'OrderEntry', turnNumber: 1 };
    await openDebrief(false, current);
    await waitFor(() => expect(localStorage.getItem(openingFleetsKey)).toContain('TRACK'));
    const saved = () => JSON.parse(localStorage.getItem(openingFleetsKey) ?? '{}') as Record<string, { opening: Record<string, { x: number }> }>;
    expect(saved()['match-TRACK'].opening['ship-host']).toEqual({ x: 12, y: 18, velocity: 2, course: 30, fighterStatus: 'Docked' });
    const moved = { ...current, phase: 'Movement', version: 4, ships: current.ships.map((ship) => ({ ...ship, positionX: 40 })) } as MatchSnapshot;
    get.mockImplementation((path) => Promise.resolve(path.endsWith('/snapshot') ? moved : {}));
    act(() => hub.notify?.(current.matchId, 4, 'movement resolved'));
    await waitFor(() => expect(saved()['match-TRACK'].opening['ship-host']).toEqual({ x: 12, y: 18, velocity: 2, course: 30, fighterStatus: 'Docked' }));
  });
  it('test_09_unknown_placements_are_said_on_the_debrief', async () => {
    await openDebrief();
    expect(screen.getByText('Start positions could not be recovered on this device; set them on the setup board.')).toBeTruthy();
  });
  it('test_10_a_failed_host_rematch_stays_on_the_debrief_with_the_error', async () => {
    await openDebrief();
    post.mockRejectedValue(new Error('Room creation failed.'));
    fireEvent.click(screen.getByText('Play again with the same forces and numbers', { selector: 'button' }));
    expect(await screen.findByText('Room creation failed.', { selector: '.debrief-rematch [role=status]' })).toBeTruthy();
    expect(screen.getByLabelText('Battle over')).toBeTruthy();
  });
});
