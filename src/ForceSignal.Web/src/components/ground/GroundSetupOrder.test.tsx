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
vi.mock('../../lib/starGruntApi.ts', () => ({
  createGame: (...args: unknown[]) => starCreate(...args),
  readGame: (...args: unknown[]) => starRead(...args),
}));
vi.mock('../../lib/dirtsideApi.ts', () => ({ createGame: (...args: unknown[]) => dirtCreate(...args) }));

function setup(View: typeof StarGruntView | typeof DirtsideView) {
  const { container } = render(<View />);
  const details = container.querySelector('details.new-game') as HTMLDetailsElement;
  const code = screen.getByLabelText('Game code') as HTMLInputElement;
  return { container, details, code };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('ground setup order', () => {
  it('test_01_stargrunt_the_join_field_precedes_the_game_name_in_dom_order', () => {
    setup(StarGruntView);
    const join = screen.getByLabelText('Game code');
    const gameName = screen.getByLabelText('Game name');
    expect(join.compareDocumentPosition(gameName) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('test_02_stargrunt_new_game_screen_has_no_numbers_details', () => {
    const { container } = setup(StarGruntView);
    expect(container.querySelector('details.new-game')).toBeNull();
    expect(screen.queryByText('Numbers for a new game')).toBeNull();
  });
  it('test_03_stargrunt_join_code_entry_leaves_name_only_setup_available', () => {
    const { code } = setup(StarGruntView);
    fireEvent.change(code, { target: { value: 'abc' } });
    expect(screen.getByLabelText('Game name')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start Game' })).toBeTruthy();
  });
  it('test_04_stargrunt_start_game_sends_only_the_name_without_saved_numbers', () => {
    setup(StarGruntView);
    fireEvent.change(screen.getByLabelText('Game name'), { target: { value: 'Hill 43' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start Game' }));
    expect(starCreate).toHaveBeenCalledWith('Hill 43');
  });
  it('test_05_stargrunt_join_game_still_calls_join_with_the_parsed_code', () => {
    const onJoin = vi.fn();
    render(<GroundJoin busy={false} onJoin={onJoin} />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: `${game.gameId}:${game.token}` } });
    fireEvent.click(screen.getByRole('button', { name: 'Join Game' }));
    expect(onJoin).toHaveBeenCalledWith(game);
  });
  it('test_06_stargrunt_a_reopening_stored_game_hides_the_join_block_as_before', () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(game));
    render(<StarGruntView />);
    expect(screen.queryByLabelText('Join a game')).toBeNull();
  });
  it('test_07_dirtside_the_join_field_precedes_the_name_only_start', () => {
    setup(DirtsideView);
    const join = screen.getByLabelText('Game code');
    const gameName = screen.getByLabelText('Game name');
    expect(join.compareDocumentPosition(gameName) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start Game' })).toBeTruthy();
  });
  it('test_08_dirtside_new_game_has_no_inline_numbers_details', () => {
    const { container } = setup(DirtsideView);
    expect(container.querySelector('details.new-game')).toBeNull();
    expect(screen.queryByLabelText('Repair reaches')).toBeNull();
  });
  it('test_09_typing_a_code_keeps_name_only_setup_available', () => {
    const { code } = setup(DirtsideView);
    fireEvent.change(code, { target: { value: 'abc' } });
    expect(screen.getByLabelText('Game name')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start Game' })).toBeTruthy();
  });
  it('test_10_dirtside_start_game_sends_only_the_name', () => {
    setup(DirtsideView);
    fireEvent.click(screen.getByRole('button', { name: 'Start Game' }));
    expect(dirtCreate).toHaveBeenCalledWith('Dirtside');
  });
  it('test_11_dirtside_join_game_still_calls_join_with_the_parsed_code', () => {
    const onJoin = vi.fn();
    render(<GroundJoin busy={false} onJoin={onJoin} />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: `${game.gameId}:${game.token}` } });
    fireEvent.click(screen.getByRole('button', { name: 'Join Game' }));
    expect(onJoin).toHaveBeenCalledWith(game);
  });
  it('test_12_ground_join_reports_every_keystroke_through_on_text_change', () => {
    const onTextChange = vi.fn();
    render(<GroundJoin busy={false} onJoin={vi.fn()} onTextChange={onTextChange} />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'a' } });
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'ab' } });
    expect(onTextChange.mock.calls).toEqual([['a'], ['ab']]);
  });
});
