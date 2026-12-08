// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameHandle } from '../../types.ts';
import { starGruntGameKey } from '../../constants.ts';
import { StarGruntView } from './StarGruntView.tsx';
import { DirtsideView } from './DirtsideView.tsx';
import { GroundJoin } from './GroundShare.tsx';

const starCreate = vi.fn();
const dirtCreate = vi.fn();
const starRead = vi.fn().mockResolvedValue({});
const game = { gameId: '12345678-1234-1234-1234-123456789abc', token: 'a'.repeat(64) } satisfies GameHandle;
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => ({ createGame: (...args: unknown[]) => starCreate(...args), readGame: (...args: unknown[]) => starRead(...args) }));
vi.mock('../../lib/dirtsideApi.ts', () => ({ createGame: (...args: unknown[]) => dirtCreate(...args) }));

function setup(View: typeof StarGruntView | typeof DirtsideView) {
  const { container } = render(<View />);
  const details = container.querySelector('details.new-game') as HTMLDetailsElement;
  const code = screen.getByLabelText('Game code') as HTMLInputElement;
  return { container, details, code };
}

afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

describe('ground setup order', () => {
  it('test_01_stargrunt_the_join_field_precedes_the_first_numbers_input_in_dom_order', () => {
    const { container } = setup(StarGruntView);
    const join = screen.getByLabelText('Game code');
    const firstNumber = container.querySelector('details.new-game input');
    expect(firstNumber).toBeTruthy();
    expect(join.compareDocumentPosition(firstNumber as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('test_02_stargrunt_the_new_game_details_is_open_when_the_code_field_is_empty', () => expect(setup(StarGruntView).details.open).toBe(true));
  it('test_03_stargrunt_typing_a_code_closes_the_details_and_clearing_it_reopens_them', () => {
    const { details, code } = setup(StarGruntView); fireEvent.change(code, { target: { value: 'abc' } }); expect(details.open).toBe(false); fireEvent.change(code, { target: { value: '' } }); expect(details.open).toBe(true);
  });
  it('test_04_stargrunt_start_game_and_the_numbers_still_work_inside_the_details', () => {
    setup(StarGruntView);
    // Invented test value: this only proves the form passes the entered number through.
    fireEvent.change(screen.getByLabelText('Lowest Leadership Value'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start Game' }));
    expect(starCreate).toHaveBeenCalledWith('Hill 43', expect.objectContaining({ lowestLeadershipValue: 2 }));
  });
  it('test_05_stargrunt_join_game_still_calls_join_with_the_parsed_code', () => {
    const onJoin = vi.fn(); render(<GroundJoin busy={false} onJoin={onJoin} />); fireEvent.change(screen.getByLabelText('Game code'), { target: { value: `${game.gameId}:${game.token}` } }); fireEvent.click(screen.getByRole('button', { name: 'Join Game' })); expect(onJoin).toHaveBeenCalledWith(game);
  });
  it('test_06_stargrunt_a_reopening_stored_game_hides_the_join_block_as_before', () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(game)); render(<StarGruntView />); expect(screen.queryByLabelText('Join a game')).toBeNull();
  });
  it('test_07_dirtside_the_join_field_precedes_the_first_numbers_input_in_dom_order', () => {
    const { container } = setup(DirtsideView); const join = screen.getByLabelText('Game code'); const firstNumber = container.querySelector('details.new-game input'); expect(firstNumber).toBeTruthy(); expect(join.compareDocumentPosition(firstNumber as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('test_08_dirtside_the_new_game_details_is_open_when_the_code_field_is_empty', () => expect(setup(DirtsideView).details.open).toBe(true));
  it('test_09_dirtside_typing_a_code_closes_the_details_and_clearing_it_reopens_them', () => {
    const { details, code } = setup(DirtsideView); fireEvent.change(code, { target: { value: 'abc' } }); expect(details.open).toBe(false); fireEvent.change(code, { target: { value: '' } }); expect(details.open).toBe(true);
  });
  it('test_10_dirtside_start_game_and_the_numbers_still_work_inside_the_details', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    setup(DirtsideView);
    // Invented test value: this only proves the form passes the entered number through.
    fireEvent.change(screen.getByLabelText('Repair reaches'), { target: { value: '17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start Game' }));
    expect(dirtCreate).toHaveBeenCalledWith('Dirtside', undefined, expect.objectContaining({ systemsDownRecoveryRoll: 17 }));
  });
  it('test_11_dirtside_join_game_still_calls_join_with_the_parsed_code', () => {
    const onJoin = vi.fn(); render(<GroundJoin busy={false} onJoin={onJoin} />); fireEvent.change(screen.getByLabelText('Game code'), { target: { value: `${game.gameId}:${game.token}` } }); fireEvent.click(screen.getByRole('button', { name: 'Join Game' })); expect(onJoin).toHaveBeenCalledWith(game);
  });
  it('test_12_ground_join_reports_every_keystroke_through_on_text_change', () => {
    const onTextChange = vi.fn(); render(<GroundJoin busy={false} onJoin={vi.fn()} onTextChange={onTextChange} />); fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'a' } }); fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'ab' } }); expect(onTextChange.mock.calls).toEqual([['a'], ['ab']]);
  });
});
