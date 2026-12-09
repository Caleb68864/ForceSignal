// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DraftOrder, MatchSnapshot, Ship } from '../../types.ts';
import { OrdersScreen } from './OrdersScreen.tsx';

// Invented values for UI tests; these are not Full Thrust rules or profiles.
function ship(id: string, name: string, destroyed = false): Ship {
  return { id, fleetId: 'fleet-a', name, className: 'Test hull', thrustRating: 3, currentVelocity: 2, currentCourse: 90, positionX: 1, positionY: 1, hullMax: 4, hullDamage: 0, armorMax: 1, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed: destroyed, iconKey: 'frigate', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 1, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [] };
}

function snapshot(ships: Ship[], phase = 'OrderEntry', statuses: MatchSnapshot['orderStatuses'] = []): MatchSnapshot {
  return { matchId: 'test-match', joinCode: '', name: 'Test', phase, turnNumber: 1, rulesProfileKey: '', tableWidth: 10, tableDepth: 10, participants: [{ id: 'me', displayName: 'Blue', role: 'Owner', isReady: true, isConnected: true, ordersComplete: false }, { id: 'them', displayName: 'Red', role: 'Player', isReady: true, isConnected: true, ordersComplete: false }], fleets: [{ id: 'fleet-a', ownerParticipantId: 'me', name: 'Test fleet', faction: 'Test', fleetColor: 'blue' }], ships, orderStatuses: statuses, revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 1 };
}

const draft = (velocityDelta: number): DraftOrder => ({ velocityDelta, turnSteps: 0, turnDirection: 'None', salt: 'invented-test-salt' });

function renderScreen(overrides: Partial<React.ComponentProps<typeof OrdersScreen>> = {}) {
  const ships = [ship('a', 'Aster'), ship('b', 'Beryl')];
  const props: React.ComponentProps<typeof OrdersScreen> = {
    snapshot: snapshot(ships), meId: 'me', ownedShips: ships, drafts: {}, busy: false, publicMode: false, canReplot: true,
    onDraftChange: vi.fn(), onCopyToFleet: vi.fn(), onPlotMax: vi.fn(), onLockShip: vi.fn(), onRevealShip: vi.fn(), ...overrides,
  };
  render(<OrdersScreen {...props} />);
  return props;
}

describe('OrdersScreen', () => {
  afterEach(cleanup);
  it('test_01_one_row_per_live_ship', () => {
    const ships = [ship('a', 'Aster'), ship('b', 'Beryl', true)];
    renderScreen({ ownedShips: ships, snapshot: snapshot(ships) });
    expect(screen.getByLabelText('Plot Aster')).toBeTruthy();
    expect(screen.queryByText('Beryl')).toBeNull();
  });

  it('test_02_a_row_shows_the_plot_and_the_state', () => {
    const ships = [ship('a', 'Aster'), ship('b', 'Beryl'), ship('c', 'Cinder')];
    const statuses = [{ shipId: 'c', ownerParticipantId: 'me', isCommitted: true, isRevealed: false, verificationFailed: false }];
    renderScreen({ ownedShips: ships, snapshot: snapshot(ships, 'OrderEntry', statuses), drafts: { a: draft(1) } });
    expect(screen.getByText('Speed +1')).toBeTruthy(); expect(screen.getByText('Plotted')).toBeTruthy();
    expect(screen.getAllByText('Drift', { selector: '.order-row-summary' })).toHaveLength(2); expect(screen.getByText('Not plotted', { selector: '.order-state' })).toBeTruthy(); expect(screen.getByText('Locked', { selector: '.order-state' })).toBeTruthy();
  });

  it('test_03_progress_line', () => {
    const props = renderScreen({ drafts: { a: draft(1) } });
    expect(screen.getByText('1 of 2 ships plotted')).toBeTruthy();
    expect(props.canReplot).toBe(true);
  });

  it('test_04_tapping_a_row_opens_the_helm_sheet', async () => {
    renderScreen(); fireEvent.click(screen.getByLabelText('Plot Aster'));
    expect(await screen.findByRole('dialog', { name: 'Aster helm' })).toBeTruthy();
  });

  it('test_05_the_sheet_edits_the_right_ship', async () => {
    const props = renderScreen(); fireEvent.click(screen.getByLabelText('Plot Beryl'));
    const input = await screen.findByLabelText('Speed change'); fireEvent.change(input, { target: { value: '1' } });
    expect(props.onDraftChange).toHaveBeenCalledWith('b', expect.objectContaining({ velocityDelta: 1 }));
  });

  it('test_06_lock_in_the_sheet_calls_onLockShip', async () => {
    const props = renderScreen(); fireEvent.click(screen.getByLabelText('Plot Aster'));
    fireEvent.click(await screen.findByText('Lock', { selector: 'button' })); expect(props.onLockShip).toHaveBeenCalledWith(props.ownedShips[0]);
  });

  it('test_07_closing_the_sheet_returns_to_the_rows', async () => {
    renderScreen(); fireEvent.click(screen.getByLabelText('Plot Aster'));
    fireEvent.click(await screen.findByText('Close', { selector: 'button' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull()); expect(screen.getByLabelText('Plot Aster')).toBeTruthy();
  });

  it('test_08_when_plotting_is_closed_the_waiting_card_names_who', () => {
    const ships = [ship('a', 'Aster')]; const snap = snapshot(ships, 'OrderEntry'); snap.participants[0].ordersComplete = true;
    renderScreen({ ownedShips: ships, snapshot: snap, canReplot: false });
    expect(screen.getByText('Waiting for Red to finish plotting.')).toBeTruthy(); expect(screen.queryByText('All ships at once', { selector: 'summary' })).toBeNull(); expect(screen.getByLabelText('Plot Aster')).toBeTruthy();
  });

  it('test_09_public_mode_hides_everything', () => {
    renderScreen({ publicMode: true }); expect(screen.getByText('Public display: orders stay hidden until they are revealed.')).toBeTruthy();
    expect(screen.queryByText('Plot Aster', { selector: 'button' })).toBeNull(); expect(screen.queryByText('All ships at once', { selector: 'summary' })).toBeNull();
    expect(screen.getByLabelText('Orders').textContent).toBe('Public display: orders stay hidden until they are revealed.');
  });

  it('test_10_the_fleet_table_is_offered_while_plotting', () => {
    renderScreen(); expect(screen.getByText('All ships at once', { selector: 'summary' })).toBeTruthy(); expect(screen.getByLabelText('Slow Aster')).toBeTruthy();
  });
});
