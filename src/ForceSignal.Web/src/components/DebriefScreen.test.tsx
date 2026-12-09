// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MatchSnapshot, Ship } from '../types.ts';
import { DebriefScreen } from './DebriefScreen.tsx';

afterEach(cleanup);

// Every numeric fixture value here is invented for this component test and is not a rules value.
function ship(id: string, fleetId: string, name: string, isDestroyed = false): Ship {
  return { id, fleetId, name, className: 'Test hull', thrustRating: 3, currentVelocity: 2, currentCourse: 1,
    positionX: 10, positionY: 10, hullMax: 5, hullDamage: 0, armorMax: 0, armorDamage: 0,
    fireControlMax: 1, fireControlDamage: 0, pointDefenseSystems: 0, fighterBays: 0, fighterBayDamage: 0,
    damageControlParties: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, screenDamage: 0, weapons: [],
    isDestroyed, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0,
    fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [] };
}

// Numeric values in this snapshot are invented test data; they do not describe a rules profile.
function snapshot(overrides: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return { matchId: 'match', joinCode: 'ABC', name: 'Test battle', phase: 'Firing', turnNumber: 4,
    rulesProfileKey: 'test', tableWidth: 20, tableDepth: 20,
    participants: [{ id: 'red', displayName: 'Red', role: 'Host', isReady: true, isConnected: true }, { id: 'blue', displayName: 'Blue', role: 'Guest', isReady: true, isConnected: true }],
    fleets: [{ id: 'rf', ownerParticipantId: 'red', name: 'Red fleet', fleetColor: '#f00' }, { id: 'bf', ownerParticipantId: 'blue', name: 'Blue fleet', fleetColor: '#00f' }],
    ships: [ship('r1', 'rf', 'Rook'), ship('r2', 'rf', 'Sparrow', true), ship('b1', 'bf', 'Comet')],
    orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 10,
    battleOver: { reason: 'OneSideLeft', message: 'Red has no ships left. The battle is over.' }, ...overrides };
}
function props(overrides: Partial<Parameters<typeof DebriefScreen>[0]> = {}) {
  return { snapshot: snapshot(), meId: 'red', isHost: true, onExportLog: vi.fn(), onSaveSnapshot: vi.fn(), onHome: vi.fn(),
    rematch: { placementsKnown: true, busy: false, message: null, onPlayAgain: vi.fn(), onJoinRematch: vi.fn() }, ...overrides };
}

describe('DebriefScreen', () => {
  it('test_01_nothing_while_the_battle_is_on', () => {
    const { container } = render(<DebriefScreen {...props({ snapshot: snapshot({ battleOver: null }) })} />);
    expect(container.firstChild).toBeNull();
  });
  it('test_02_it_shows_the_servers_message_and_the_rulebook_note', () => {
    render(<DebriefScreen {...props()} />);
    expect(screen.getByText('Red has no ships left. The battle is over.')).toBeTruthy();
    expect(screen.getByText('This app records what happened. Your rulebook decides who won.')).toBeTruthy();
  });
  it('test_03_it_counts_ships_per_side', () => {
    render(<DebriefScreen {...props()} />);
    expect(screen.getByText((_, element) => element?.tagName === 'LI' && element.textContent?.includes('Red: 1 of 2 ships still afloat') === true)).toBeTruthy();
    expect(screen.getByText((_, element) => element?.tagName === 'LI' && element.textContent?.includes('Blue: 1 of 1 ship still afloat') === true)).toBeTruthy();
  });
  it('test_04_it_never_names_a_winner', () => {
    const { container } = render(<DebriefScreen {...props()} />);
    expect(container.querySelector('h2')?.textContent).not.toMatch(/winner|victor|defeat|\bwon\b/i);
    expect(container.querySelector('.debrief-sides')?.textContent).not.toMatch(/winner|victor|defeat|\bwon\b/i);
  });
  it('test_05_export_snapshot_and_home_call_their_props', () => {
    const p = props(); render(<DebriefScreen {...p} />);
    fireEvent.click(screen.getByText('Export Battle Log', { selector: 'button' }));
    fireEvent.click(screen.getByText('Save Snapshot', { selector: 'button' }));
    fireEvent.click(screen.getByText('Home', { selector: 'button' }));
    expect(p.onExportLog).toHaveBeenCalledOnce(); expect(p.onSaveSnapshot).toHaveBeenCalledOnce(); expect(p.onHome).toHaveBeenCalledOnce();
  });
  it('test_06_host_play_again_calls_onPlayAgain_and_explains_what_it_copies', () => {
    const p = props(); render(<DebriefScreen {...p} />);
    fireEvent.click(screen.getByText('Play again with the same forces and numbers', { selector: 'button' }));
    expect(p.rematch.onPlayAgain).toHaveBeenCalledOnce();
    expect(screen.getByText(/original profiles/)).toBeTruthy(); expect(screen.getByText(/no damage/)).toBeTruthy();
  });
  it('test_07_a_guest_enters_the_new_code', () => {
    const join = vi.fn(); const p = props({ isHost: false, rematch: { ...props().rematch, onJoinRematch: join } });
    render(<DebriefScreen {...p} />);
    const button = screen.getByText('Join the new room', { selector: 'button' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('New room code'), { target: { value: '  CODE  ' } });
    expect(button.disabled).toBe(false); fireEvent.click(button); expect(join).toHaveBeenCalledWith('CODE');
  });
  it('test_08_a_busy_rematch_disables_the_buttons', () => {
    render(<DebriefScreen {...props({ rematch: { ...props().rematch, busy: true } })} />);
    expect((screen.getByText('Play again with the same forces and numbers', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_09_the_rematch_message_is_announced', () => {
    const { rerender } = render(<DebriefScreen {...props({ rematch: { ...props().rematch, message: 'Room created.' } })} />);
    expect(screen.getByRole('status').textContent).toBe('Room created.');
    rerender(<DebriefScreen {...props({ rematch: { ...props().rematch, message: null } })} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('test_10_unknown_start_positions_are_said', () => {
    render(<DebriefScreen {...props({ rematch: { ...props().rematch, placementsKnown: false } })} />);
    expect(screen.getByText(/Start positions could not be recovered on this device/)).toBeTruthy();
  });
});
