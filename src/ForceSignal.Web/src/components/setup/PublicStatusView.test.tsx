// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { MatchSnapshot } from '../../types.ts';
import { PublicStatusView } from './PublicStatusView.tsx';

afterEach(cleanup);

function snapshot(overrides: Partial<MatchSnapshot> = {}): MatchSnapshot {
  // Invented display data; the view reads only these fields.
  return {
    name: 'Test Match',
    phase: 'FleetSetup',
    battleOver: null,
    rules: { name: 'Invented profile' },
    participants: [
      { id: 'player-a', displayName: 'Aster', role: 'Owner', isReady: true, isConnected: true },
      { id: 'player-b', displayName: 'Beryl', role: 'Guest', isReady: false, isConnected: false },
    ],
    fleets: [
      { id: 'fleet-a', name: 'Comet Group', faction: 'Invented faction', ownerParticipantId: 'player-a' },
      { id: 'fleet-b', name: 'Quiet Group', faction: '', ownerParticipantId: 'player-b' },
    ],
    ships: [
      { id: 'ship-a', fleetId: 'fleet-a', name: 'Test Vessel', className: 'Invented class', isDestroyed: false },
      { id: 'ship-b', fleetId: 'fleet-a', name: 'Wrecked Vessel', className: '', isDestroyed: true },
    ],
    ...overrides,
  } as MatchSnapshot;
}

describe('PublicStatusView', () => {
  it('test_01_loading_when_there_is_no_snapshot', () => {
    render(<PublicStatusView snapshot={null} />);
    expect(screen.getByRole('status').textContent).toBe('Loading the match...');
  });

  it('test_02_setup_shows_the_name_and_fleet_setup', () => {
    render(<PublicStatusView snapshot={snapshot()} />);
    expect(screen.getByRole('heading', { name: 'Test Match' })).toBeTruthy();
    expect(screen.getByText('Fleet setup')).toBeTruthy();
    expect(screen.getByText('Invented profile')).toBeTruthy();
  });

  it('test_03_players_show_ready_and_online_state', () => {
    render(<PublicStatusView snapshot={snapshot()} />);
    expect(screen.getByText('Owner · Ready · Online')).toBeTruthy();
    expect(screen.getByText('Guest · Setting up · Offline')).toBeTruthy();
  });

  it('test_04_fleets_list_their_ships_with_class_and_destroyed', () => {
    render(<PublicStatusView snapshot={snapshot()} />);
    const fleet = screen.getByText('Comet Group').parentElement;
    expect(fleet).toBeTruthy();
    expect(within(fleet as HTMLElement).getByText('Invented faction')).toBeTruthy();
    expect(within(fleet as HTMLElement).getByText('Test Vessel')).toBeTruthy();
    expect(within(fleet as HTMLElement).getByText('Invented class')).toBeTruthy();
    expect(within(fleet as HTMLElement).getByText('Wrecked Vessel')).toBeTruthy();
    expect(within(fleet as HTMLElement).getByText('Unclassified · Destroyed')).toBeTruthy();
  });

  it('test_05_a_fleet_without_ships_says_so', () => {
    render(<PublicStatusView snapshot={snapshot()} />);
    expect(screen.getByText('No faction')).toBeTruthy();
    expect(screen.getByText('No ships yet')).toBeTruthy();
  });

  it('test_06_battle_over_says_so', () => {
    render(<PublicStatusView snapshot={snapshot({ phase: 'Orders', battleOver: { reason: 'EndedByHost', message: 'Invented ending' } })} />);
    expect(screen.getByText('Battle over')).toBeTruthy();
  });

  it('test_07_the_view_has_no_buttons_inputs_or_links', () => {
    const { container } = render(<PublicStatusView snapshot={snapshot()} />);
    expect(container.querySelector('button, input, a')).toBeNull();
  });
});
