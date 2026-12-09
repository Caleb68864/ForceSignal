// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { blankRulesProfile } from '../../types.ts';
import { setupStatus } from '../../lib/setupStatus.ts';
import { makeFleet, makeShip, makeSnapshot } from '../../test/setupFixtures.ts';
import { SetupBoard, type BoardTarget } from './SetupBoard.tsx';

describe('SetupBoard', () => {
  afterEach(cleanup);
  it('test_05_four_cards_in_order_each_named_by_its_title', () => {
    const status = setupStatus(makeSnapshot(), 'p1');
    const { container } = render(<SetupBoard status={status} onOpen={() => {}} />);
    expect(Array.from(container.querySelectorAll('article')).map((card) => card.getAttribute('aria-label'))).toEqual(['Rules numbers', 'Table and points', 'Your force', 'Players']);
  });

  it('test_06_state_badges_say_to_do_done_set_by_the_host_and_waiting', () => {
    const host = setupStatus(makeSnapshot(), 'p1');
    const hostCard = (id: string) => {
      const card = host.cards.find((item) => item.id === id);
      if (!card) throw new Error(`Missing test card ${id}`);
      return card;
    };
    hostCard('rules').state = 'todo';
    hostCard('table').state = 'done';
    hostCard('force').state = 'locked';
    hostCard('players').state = 'waiting';
    const { container } = render(<SetupBoard status={{ ...host, cards: host.cards }} onOpen={() => {}} />);
    expect(Array.from(container.querySelectorAll('.setup-badge')).map((el) => el.textContent)).toEqual(['To do', 'Done', 'Set by the host', 'Waiting']);
  });

  it('test_07_open_buttons_have_the_right_labels_and_targets_for_host_and_guest', () => {
    const targets: BoardTarget[] = [];
    const snapshot = makeSnapshot({ rules: blankRulesProfile });
    const { rerender } = render(<SetupBoard status={setupStatus(snapshot, 'p1')} onOpen={(target) => targets.push(target)} />);
    fireEvent.click(screen.getByText('Enter numbers', { selector: 'button' }));
    fireEvent.click(screen.getByText('Edit table and points', { selector: 'button' }));
    fireEvent.click(screen.getByText('Add ships', { selector: 'button' }));
    expect(targets).toEqual(['numbers', 'table', 'fleet']);
    rerender(<SetupBoard status={setupStatus(makeSnapshot(), 'p1')} onOpen={() => {}} />);
    expect(screen.getByText('Edit numbers', { selector: 'button' })).toBeTruthy();
    rerender(<SetupBoard status={setupStatus(snapshot, 'p2')} onOpen={() => {}} />);
    expect(screen.getByText('View numbers', { selector: 'button' })).toBeTruthy();
    expect(screen.getByText('View table and points', { selector: 'button' })).toBeTruthy();
    const ship = makeShip();
    const fleet = makeFleet();
    rerender(<SetupBoard status={setupStatus(makeSnapshot({ fleets: [fleet], ships: [ship] }), 'p1')} onOpen={() => {}} />);
    expect(screen.getByText('Edit your force', { selector: 'button' })).toBeTruthy();
  });

  it('test_08_warnings_list_under_the_card_and_the_board_has_no_start_or_blocking_control', () => {
    const status = setupStatus(makeSnapshot({ fleets: [makeFleet()], ships: [makeShip({ hullMax: 0 })] }), 'p1');
    render(<SetupBoard status={status} onOpen={() => {}} />);
    const forceCard = screen.getByRole('article', { name: 'Your force' });
    expect(within(forceCard).getByRole('list', { name: 'Warnings' }).textContent).toContain('has hull 0');
    expect(screen.queryByText('Start battle', { selector: 'button' })).toBeNull();
    expect(screen.queryByText('Ready', { selector: 'button' })).toBeNull();
  });

  it('test_09_the_players_card_lists_everyone_with_ready_and_online_and_marks_me', () => {
    const snapshot = makeSnapshot({ participants: [
      { id: 'p1', displayName: 'Host', role: 'Owner', isReady: true, isConnected: true },
      { id: 'p2', displayName: 'Guest', role: 'Player', isReady: false, isConnected: false },
    ] });
    render(<SetupBoard status={setupStatus(snapshot, 'p1')} onOpen={() => {}} />);
    const players = screen.getByRole('article', { name: 'Players' });
    expect(within(players).getByText('Host (you)')).toBeTruthy();
    expect(within(players).getByText(/Owner\s*·\s*Ready\s*·\s*Online\s*·\s*0 ships/)).toBeTruthy();
    expect(within(players).getByText('Guest')).toBeTruthy();
    expect(within(players).getByText(/Player\s*·\s*Setting up\s*·\s*Offline\s*·\s*0 ships/)).toBeTruthy();
  });

  it('test_10_the_players_card_has_no_open_button', () => {
    render(<SetupBoard status={setupStatus(makeSnapshot(), 'p1')} onOpen={() => {}} />);
    expect(within(screen.getByRole('article', { name: 'Players' })).queryByRole('button')).toBeNull();
  });
});
