// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { warmAppModules } from './test/warmApp.ts';
import type { MatchSnapshot, Session, Ship } from './types.ts';

const get = vi.fn<(path: string, token?: string) => Promise<unknown>>();
const post = vi.fn<(path: string, body?: unknown, token?: string) => Promise<unknown>>();
vi.mock('./lib/api.ts', async (actual) => ({ ...await actual<typeof import('./lib/api.ts')>(), get: (path: string, token?: string) => get(path, token), post: (path: string, body?: unknown, token?: string) => post(path, body, token) }));
vi.mock('./lib/starGruntApi.ts', () => ({ readFeatures: () => Promise.resolve({ starGrunt: false, dirtside: false }) }));
const hub: { notify?: (id: string, version: number, reason: string) => void } = {};
vi.mock('@microsoft/signalr', () => ({ HubConnectionBuilder: class {
  withUrl() { return this; } withAutomaticReconnect() { return this; }
  build() { return { on: (event: string, handler: (id: string, version: number, reason: string) => void) => { if (event === 'MatchSnapshotChanged') hub.notify = handler; }, onreconnecting() {}, onclose() {}, onreconnected() {}, start: () => Promise.resolve(), stop: () => Promise.resolve(), invoke: () => Promise.resolve() }; }
} }));
const roots: Root[] = [];
vi.mock('react-dom/client', async (actual) => { const real = await actual<typeof import('react-dom/client')>(); return { ...real, createRoot: (...args: Parameters<typeof real.createRoot>) => { const root = real.createRoot(...args); roots.push(root); return root; } }; });

const session: Session = { matchId: 'match-ALPHA', participantId: 'participant-ALPHA', participantToken: 'token-ALPHA', joinCode: 'ALPHA' };
const ship: Ship = { id: 'ship-blue', fleetId: 'fleet-blue', name: 'Blue One', className: 'Invented test ship', thrustRating: 3, currentVelocity: 0, currentCourse: 0, positionX: 10, positionY: 10, hullMax: 4, hullDamage: 0, armorMax: 2, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [] };
function state(overrides: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return { matchId: session.matchId, joinCode: 'ALPHA', name: 'Test', phase: 'OrderEntry', turnNumber: 1, rulesProfileKey: 'custom', tableWidth: 72, tableDepth: 48, participants: [{ id: 'participant-ALPHA', displayName: 'Admiral', role: 'Owner', isReady: true, isConnected: true }, { id: 'participant-RED', displayName: 'Red', role: 'Player', isReady: true, isConnected: true }], fleets: [{ id: 'fleet-blue', ownerParticipantId: 'participant-ALPHA', name: 'Blue Fleet', fleetColor: '#0000ff' }, { id: 'fleet-red', ownerParticipantId: 'participant-RED', name: 'Red Fleet', fleetColor: '#ff0000' }], ships: [ship], orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 0, ...overrides };
}
async function openShips() { fireEvent.click(await screen.findByText('Ships', { selector: 'nav button' })); await screen.findByText('Your ships'); }
async function button(text: string) { if ((text === 'Back to Setup' || text === 'End Battle' || text === 'Leave Device Session') && !screen.queryByRole('dialog', { name: 'Game menu' })) { fireEvent.click(screen.getByText('Menu', { selector: 'button' })); await screen.findByRole('dialog', { name: 'Game menu' }); } return screen.getByText(text, { selector: 'button' }); }
async function mount(snap = state(), asGuest = false) {
  localStorage.clear();
  const currentSession = asGuest ? { ...session, participantId: 'participant-RED', participantToken: 'token-RED' } : session;
  localStorage.setItem('forcesignal.session', JSON.stringify(currentSession));
  get.mockReset(); post.mockReset(); hub.notify = undefined;
  get.mockResolvedValue(snap);
  document.body.innerHTML = '<div id="app"></div>';
  await import('./main.tsx');
  await waitFor(() => expect(screen.getByTestId('next-step')).toBeTruthy());
  // The next-step bar exists before the stored session's snapshot request finishes.
  if (snap.phase === 'FleetSetup') await screen.findByLabelText('Setup board');
  else await screen.findByRole('navigation', { name: 'Battle views' });
  return snap;
}
function unmount() { act(() => { for (const root of roots.splice(0)) root.unmount(); }); }
beforeAll(async () => { await warmAppModules(); }, 120_000);
beforeEach(() => { vi.resetModules(); });
afterEach(() => { unmount(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('back to setup and profile lock', () => {
  it('test_01_the_host_sees_back_to_setup_in_order_entry_on_turn_one_with_nothing_locked', async () => { await mount(); expect(await button('Back to Setup')).toBeTruthy(); });
  it('test_02_a_guest_never_sees_it', async () => { await mount(state(), true); expect(screen.queryByText('Back to Setup', { selector: 'button' })).toBeNull(); });
  it('test_03_back_to_setup_is_removed_after_an_order_is_locked', async () => { const snap = await mount(); fireEvent.click(await button('Back to Setup')); await screen.findByRole('dialog', { name: 'Game menu' }); expect(screen.getByText('Back to Setup', { selector: 'button' })).toBeTruthy(); fireEvent.click(screen.getByLabelText('Close menu')); get.mockResolvedValue({ ...snap, version: 2, orderStatuses: [{ shipId: ship.id, ownerParticipantId: 'blue', isCommitted: true, isRevealed: false, verificationFailed: false }] }); hub.notify?.(session.matchId, 2, 'OrderLocked'); await waitFor(() => expect(get).toHaveBeenCalledTimes(2)); fireEvent.click(screen.getByText('Menu', { selector: 'button' })); await screen.findByRole('dialog', { name: 'Game menu' }); expect(screen.queryByText('Back to Setup', { selector: 'button' })).toBeNull(); });
  it('test_04_it_is_not_offered_on_turn_two_or_in_other_phases', async () => { for (const next of [state({ turnNumber: 2 }), state({ phase: 'Firing' })]) { await mount(next); expect(screen.queryByText('Back to Setup', { selector: 'button' })).toBeNull(); unmount(); vi.resetModules(); } });
  it('test_05_it_asks_first_and_a_no_posts_nothing', async () => { await mount(); const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false); fireEvent.click(await button('Back to Setup')); expect(confirm).toHaveBeenCalledWith('Send everyone back to fleet setup? Everyone will need to press Ready again, and the host presses Start battle. You can do this until the first order is locked.'); expect(post).not.toHaveBeenCalled(); });
  it('test_06_a_confirmed_click_posts_to_the_reopen_route_with_the_token', async () => { const snap = await mount(); vi.spyOn(window, 'confirm').mockReturnValue(true); post.mockResolvedValue({ ...snap, phase: 'FleetSetup', version: 2 }); fireEvent.click(await button('Back to Setup')); await waitFor(() => expect(post).toHaveBeenCalledWith('/api/matches/match-ALPHA/reopen-setup', { participantToken: 'token-ALPHA' }, 'token-ALPHA')); });
  it('test_07_the_message_says_everyone_needs_to_press_ready_again', async () => { const snap = await mount(); vi.spyOn(window, 'confirm').mockReturnValue(true); post.mockResolvedValue({ ...snap, phase: 'FleetSetup', version: 2 }); fireEvent.click(await button('Back to Setup')); expect(await screen.findByText('Back in fleet setup. Everyone needs to press Ready again.')).toBeTruthy(); });
  it('test_08_a_refusal_shows_as_an_alert', async () => { await mount(); vi.spyOn(window, 'confirm').mockReturnValue(true); post.mockRejectedValue(new Error('Setup cannot be reopened.')); fireEvent.click(await button('Back to Setup')); expect(await screen.findByText('Setup cannot be reopened.')).toBeTruthy(); });
  it('test_09_edit_stats_is_offered_in_order_entry_on_turn_one_before_any_lock', async () => { await mount(); await openShips(); expect(await button('Edit Stats')).toBeTruthy(); });
  it('test_10_edit_stats_is_gone_and_the_locked_note_shows_once_an_order_is_locked', async () => { const snap = await mount(); await openShips(); get.mockResolvedValue({ ...snap, version: 2, orderStatuses: [{ shipId: ship.id, ownerParticipantId: 'blue', isCommitted: true, isRevealed: false, verificationFailed: false }] }); hub.notify?.(session.matchId, 2, 'OrderLocked'); await screen.findByText('Profile locked: an order has been locked'); expect(screen.queryByText('Edit Stats', { selector: 'button' })).toBeNull(); });
  it('test_11_an_open_editor_closes_when_the_first_order_is_locked', async () => { const snap = await mount(); await openShips(); fireEvent.click(await button('Edit Stats')); expect(screen.getByText('Profile editor')).toBeTruthy(); get.mockResolvedValue({ ...snap, version: 2, orderStatuses: [{ shipId: ship.id, ownerParticipantId: 'blue', isCommitted: true, isRevealed: false, verificationFailed: false }] }); hub.notify?.(session.matchId, 2, 'OrderLocked'); await screen.findByText('Profile locked: an order has been locked'); expect(screen.queryByText('Profile editor')).toBeNull(); });
  it('test_12_duplicate_is_still_offered_only_in_fleet_setup', async () => { await mount(state({ phase: 'FleetSetup' })); fireEvent.click(screen.getByText('Edit your force', { selector: 'button' })); await screen.findByRole('dialog', { name: 'Your force' }); expect(await button('Duplicate')).toBeTruthy(); unmount(); vi.resetModules(); await mount(state()); expect(screen.queryByText('Duplicate', { selector: 'button' })).toBeNull(); });
});
