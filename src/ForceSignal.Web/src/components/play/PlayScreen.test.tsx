// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayScreen, type PlayScreenProps } from './PlayScreen.tsx';

vi.mock('./OrdersScreen.tsx', () => ({ OrdersScreen: () => <section aria-label="Orders mock">Orders screen</section> }));
vi.mock('./FireScreen.tsx', () => ({ FireScreen: () => <section aria-label="Fire mock">Fire screen</section> }));
vi.mock('./ShipsScreen.tsx', () => ({ ShipsScreen: () => <section aria-label="Ships mock"><h2>Ships heading</h2></section> }));
afterEach(cleanup);

// All snapshot numbers are invented for component-state coverage and are not rules values.
function props(phase = 'OrderEntry', turnNumber = 1, firingParticipantId: string | null = 'me', version = 1): PlayScreenProps {
  const snapshot = { matchId: 'invented-match', turnNumber, phase, firingParticipantId, version } as PlayScreenProps['snapshot'];
  return {
    snapshot, meId: 'me', orders: { snapshot } as PlayScreenProps['orders'], fire: { snapshot } as PlayScreenProps['fire'], ships: { snapshot } as PlayScreenProps['ships'],
    map: <div>Map node</div>, log: <div>Log node</div>, checklist: <div>Checklist node</div>,
  };
}
function tabs() { return screen.getAllByRole('button').map((button) => button.textContent); }

describe('PlayScreen', () => {
  it('test_01_four_tabs_in_order_named_for_the_phase', () => {
    const view = render(<PlayScreen {...props()} />); expect(tabs()).toEqual(['Orders', 'Play Map', 'Ships', 'Log']);
    view.rerender(<PlayScreen {...props('Firing')} />); expect(tabs()).toEqual(['Fire', 'Play Map', 'Ships', 'Log']);
  });
  it('test_02_the_phase_tab_is_selected_first', () => {
    render(<PlayScreen {...props()} />); expect(screen.getAllByRole('button')[0].getAttribute('aria-current')).toBe('page');
    expect(screen.getByText('Checklist node').compareDocumentPosition(screen.getByText('Orders screen')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('test_03_firing_shows_the_fire_screen', () => { render(<PlayScreen {...props('Firing')} />); expect(screen.getByText('Fire screen')).toBeTruthy(); });
  it('test_04_choosing_a_tab_swaps_the_panel', () => {
    render(<PlayScreen {...props()} />); fireEvent.click(screen.getByText('Play Map')); expect(screen.getByText('Map node')).toBeTruthy(); expect(screen.queryByText('Orders screen')).toBeNull();
    fireEvent.click(screen.getByText('Ships')); expect(screen.getByText('Ships heading')).toBeTruthy(); fireEvent.click(screen.getByText('Log')); expect(screen.getByText('Log node')).toBeTruthy();
  });
  it('test_05_the_players_tab_survives_a_rerender_in_the_same_phase', () => {
    const view = render(<PlayScreen {...props()} />); fireEvent.click(screen.getByText('Log')); view.rerender(<PlayScreen {...props('OrderEntry', 1, 'me', 2)} />); expect(screen.getByText('Log node')).toBeTruthy();
  });
  it('test_06_a_new_phase_selects_the_phase_tab', () => {
    const view = render(<PlayScreen {...props()} />); fireEvent.click(screen.getByText('Ships')); view.rerender(<PlayScreen {...props('Firing')} />); expect(screen.getAllByRole('button')[0].getAttribute('aria-current')).toBe('page');
  });
  it('test_07_the_firing_turn_passing_to_me_selects_the_phase_tab', () => {
    const view = render(<PlayScreen {...props('Firing', 1, 'other')} />); fireEvent.click(screen.getByText('Play Map')); view.rerender(<PlayScreen {...props('Firing', 1, 'me')} />); expect(screen.getAllByRole('button')[0].getAttribute('aria-current')).toBe('page');
  });
  it('test_08_a_new_turn_selects_the_phase_tab', () => {
    const view = render(<PlayScreen {...props()} />); fireEvent.click(screen.getByText('Ships')); view.rerender(<PlayScreen {...props('OrderEntry', 2)} />); expect(screen.getAllByRole('button')[0].getAttribute('aria-current')).toBe('page');
  });
  it('test_09_only_the_active_panel_is_mounted', () => {
    render(<PlayScreen {...props()} />); fireEvent.click(screen.getByText('Log')); expect(screen.queryByText('Ships heading')).toBeNull();
  });
});
