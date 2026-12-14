// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { warmAppModules } from './test/warmApp.ts';
import type { MatchSnapshot, Session } from './types.ts';
import { draftsKey, sessionKey } from './constants.ts';

const get = vi.fn<(path: string, token?: string) => Promise<unknown>>();
const post = vi.fn<(path: string, body?: unknown, token?: string) => Promise<unknown>>();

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

let failReveal = false;
vi.mock('./lib/api.ts', async (importActual) => ({
  ...await importActual<typeof import('./lib/api.ts')>(),
  get: (path: string, token?: string) => get(path, token),
  post: (path: string, body?: unknown, token?: string) => post(path, body, token),
}));
vi.mock('./lib/starGruntApi.ts', () => ({ readFeatures: () => Promise.resolve({ starGrunt: false, dirtside: false }) }));
const hub: { notify?: (matchId: string, version: number, reason: string) => void } = {};
vi.mock('@microsoft/signalr', () => ({
  HubConnectionBuilder: class {
    withUrl() { return this; }
    withAutomaticReconnect() { return this; }
    build() {
      return {
        on: (event: string, handler: (matchId: string, version: number, reason: string) => void) => { if (event === 'MatchSnapshotChanged') hub.notify = handler; },
        onreconnecting: () => undefined,
        onclose: () => undefined,
        onreconnected: () => undefined,
        start: () => Promise.resolve(),
        stop: () => Promise.resolve(),
        invoke: () => Promise.resolve(),
      };
    }
  },
}));

const testSession: Session = { matchId: 'match-auto', joinCode: 'AUTO', participantId: 'me', participantToken: 'token' };
const inventedDraft = { velocityDelta: 3, turnSteps: 1, turnDirection: 'Port', salt: 'invented-test-salt' };
const baseSnapshot = (version: number, patch: Partial<MatchSnapshot> = {}): MatchSnapshot => ({
  matchId: testSession.matchId, joinCode: 'AUTO', name: 'Auto test', phase: 'OrdersLocked', turnNumber: 1,
  rulesProfileKey: 'custom', tableWidth: 72, tableDepth: 48,
  participants: [{ id: 'me', displayName: 'Blue', role: 'Owner', isReady: true, isConnected: true }],
  fleets: [{ id: 'mine', ownerParticipantId: 'me', name: 'Blue', fleetColor: '#47f1ff' }],
  ships: [{ id: 'ship-a', fleetId: 'mine', name: 'A', className: 'Test vessel', iconKey: 'cruiser', thrustRating: 0, currentVelocity: 0, currentCourse: 0, positionX: 0, positionY: 0, hullMax: 0, hullDamage: 0, armorMax: 0, armorDamage: 0, fireControlMax: 0, fireControlDamage: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed: false, hullRows: [], hullRowsCompleted: 0, fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 0, fighterReach: 0, repairableSystems: [] }] as MatchSnapshot['ships'],
  orderStatuses: [{ shipId: 'ship-a', ownerParticipantId: 'me', isCommitted: true, isRevealed: false, verificationFailed: false }],
  revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version, pointsLimit: 0,
  ...patch,
});

async function open(snapshot: MatchSnapshot, drafts: Record<string, typeof inventedDraft> = { 'ship-a': inventedDraft }) {
  localStorage.clear();
  localStorage.setItem(sessionKey, JSON.stringify(testSession));
  localStorage.setItem(draftsKey, JSON.stringify(drafts));
  document.body.innerHTML = '<div id="app"></div>';
  get.mockResolvedValue(snapshot);
  post.mockImplementation(async (path, body) => {
    if (path.endsWith('/orders/reveal')) {
      if (failReveal) throw new Error('Reveal failed.');
      return baseSnapshot(snapshot.version + 1, { phase: 'Reveal', ...(body ? {} : {}) });
    }
    return snapshot;
  });
  vi.resetModules();
  await import('./main.tsx');
  await waitFor(() => expect(get).toHaveBeenCalledWith(`/api/matches/${testSession.matchId}/snapshot`, testSession.participantToken));
  await waitFor(() => expect(screen.queryByText('Loading match…')).toBeNull());
  // The play screen is a lazy chunk: let it finish loading so React does not render it after the test ends.
  await screen.findByRole('navigation', { name: 'Battle views' });
  return async (next: MatchSnapshot) => {
    get.mockResolvedValueOnce(next);
    await act(async () => { hub.notify?.(next.matchId, next.version, 'test'); });
    await waitFor(() => expect(get).toHaveBeenLastCalledWith(`/api/matches/${testSession.matchId}/snapshot`, testSession.participantToken));
  };
}

beforeAll(async () => { await warmAppModules(); }, 120_000);
beforeEach(() => { get.mockReset(); post.mockReset(); failReveal = false; hub.notify = undefined; });
afterEach(() => {
  act(() => {
    for (const root of mountedRoots.splice(0)) root.unmount();
  });
  document.body.innerHTML = '';
  localStorage.clear();
});

describe('orders reveal on this device', () => {
  it('test_01_the_phase_turning_to_orders_locked_posts_one_reveal_for_each_locked_ship_of_mine', async () => {
    const starting = baseSnapshot(1, {
      phase: 'OrderEntry',
      fleets: [...baseSnapshot(1).fleets, { id: 'mine-too', ownerParticipantId: 'me', name: 'Blue reserve', fleetColor: '#47f1ff' }],
      ships: [...baseSnapshot(1).ships, { ...baseSnapshot(1).ships[0], id: 'ship-c', fleetId: 'mine-too' }],
      orderStatuses: [...baseSnapshot(1).orderStatuses, { shipId: 'ship-c', ownerParticipantId: 'me', isCommitted: true, isRevealed: false, verificationFailed: false }],
    });
    const push = await open(starting, { 'ship-a': inventedDraft, 'ship-c': { ...inventedDraft, salt: 'invented-second-salt' } });
    expect(post).not.toHaveBeenCalled();
    await push({ ...starting, phase: 'OrdersLocked', version: 2 });
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls.map(([path, body]) => [path, (body as { shipId: string }).shipId])).toEqual([
      ['/api/matches/match-auto/turns/current/orders/reveal', 'ship-a'],
      ['/api/matches/match-auto/turns/current/orders/reveal', 'ship-c'],
    ]);
  });
  it('test_02_the_reveal_body_carries_the_stored_order_and_salt', async () => {
    await open(baseSnapshot(1));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ shipId: 'ship-a', salt: 'invented-test-salt', order: { velocityDelta: 3, turnSteps: 1, turnDirection: 'Port' } });
  });
  it('test_03_the_reveal_phase_with_my_ships_still_unrevealed_reveals_too', async () => {
    await open(baseSnapshot(1, { phase: 'Reveal' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });
  it('test_04_a_second_snapshot_of_the_same_turn_does_not_reveal_again', async () => {
    const push = await open(baseSnapshot(1));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await push(baseSnapshot(2));
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('test_05_a_missing_draft_means_no_automatic_call_and_the_button_stays', async () => {
    await open(baseSnapshot(1), {});
    expect(post).not.toHaveBeenCalled();
    fireEvent.click((await screen.findAllByText('Reveal Fleet Orders', { selector: 'button' }))[0]);
    expect(await screen.findByText(/need the original local draft before reveal/i)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    expect((await screen.findAllByText('Reveal Fleet Orders', { selector: 'button' })).length).toBeGreaterThan(0);
  });
  it('test_06_a_failed_reveal_shows_an_alert_and_leaves_the_button_and_does_not_retry', async () => {
    failReveal = true;
    const push = await open(baseSnapshot(1));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Reveal failed.'));
    expect(screen.getAllByText('Reveal Fleet Orders', { selector: 'button' }).length).toBeGreaterThan(0);
    expect(post).toHaveBeenCalledTimes(1);
    await push(baseSnapshot(2));
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('test_07_ships_already_revealed_are_left_alone', async () => {
    await open(baseSnapshot(1, { orderStatuses: [{ shipId: 'ship-a', ownerParticipantId: 'me', isCommitted: true, isRevealed: true, verificationFailed: false }] }));
    expect(post).not.toHaveBeenCalled();
  });
  it('test_08_a_player_with_no_locked_ships_posts_nothing', async () => {
    await open(baseSnapshot(1, { orderStatuses: [] }));
    expect(post).not.toHaveBeenCalled();
  });
  it('test_09_the_next_turn_reveals_again', async () => {
    const push = await open(baseSnapshot(1));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const next = baseSnapshot(3, { phase: 'Reveal', turnNumber: 2 });
    await push(next);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  });
  it('test_10_public_display_and_a_finished_battle_post_nothing', async () => {
    const push = await open(baseSnapshot(1, { phase: 'OrderEntry' }));
    fireEvent.click(screen.getByText('Menu', { selector: 'button' }));
    fireEvent.click(await screen.findByText('Public Display', { selector: 'button' }));
    await push(baseSnapshot(2));
    expect(post).not.toHaveBeenCalled();
    document.body.innerHTML = '<div id="app"></div>';
    localStorage.clear();
    localStorage.setItem(sessionKey, JSON.stringify(testSession));
    localStorage.setItem(draftsKey, JSON.stringify({ 'ship-a': inventedDraft }));
    await open(baseSnapshot(1, { battleOver: { reason: 'EndedByHost', message: 'Finished.' } }));
    expect(post).not.toHaveBeenCalled();
  });
  it('test_11_two_devices_worth_of_ownership_only_my_ships_are_revealed', async () => {
    await open(baseSnapshot(1, {
      fleets: [...baseSnapshot(1).fleets, { id: 'theirs', ownerParticipantId: 'other', name: 'Red', fleetColor: '#ff4d6d' }],
      ships: [...baseSnapshot(1).ships, { ...baseSnapshot(1).ships[0], id: 'ship-b', fleetId: 'theirs' }],
      orderStatuses: [...baseSnapshot(1).orderStatuses, { shipId: 'ship-b', ownerParticipantId: 'other', isCommitted: true, isRevealed: false, verificationFailed: false }],
    }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ shipId: 'ship-a' });
  });
  it('test_12_the_manual_reveal_button_still_posts_when_pressed', async () => {
    failReveal = true;
    get.mockResolvedValue(baseSnapshot(1));
    localStorage.setItem(sessionKey, JSON.stringify(testSession));
    localStorage.setItem(draftsKey, JSON.stringify({ 'ship-a': inventedDraft }));
    post.mockImplementation(async (path) => {
      if (path.endsWith('/orders/reveal') && failReveal) throw new Error('Temporary reveal failure.');
      return baseSnapshot(2, { phase: 'Reveal' });
    });
    document.body.innerHTML = '<div id="app"></div>';
    vi.resetModules(); await import('./main.tsx');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Temporary reveal failure.'));
    failReveal = false;
    fireEvent.click((await screen.findAllByText('Reveal Fleet Orders', { selector: 'button' }))[0]);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  });
});
