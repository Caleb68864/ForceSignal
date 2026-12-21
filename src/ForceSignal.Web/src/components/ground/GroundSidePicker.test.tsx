// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GroundSidePicker } from './GroundSidePicker.tsx';
import { useGroundSide } from './useGroundSide.ts';
import { bothSides, readGroundSide, type GroundSide } from '../../lib/groundSide.ts';

describe('GroundSidePicker', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    window.history.replaceState(null, '', '/');
  });

  it('test_01_it_offers_each_side_then_both', () => {
    render(<GroundSidePicker sides={['Blue', 'Red']} choice={bothSides} onChange={() => undefined} />);
    expect(screen.getByText('This phone plays')).toBeTruthy();
    expect(
      screen.getAllByRole('radio').map((radio) => (radio as HTMLInputElement).parentElement?.textContent?.trim()),
    ).toEqual(['Blue', 'Red', 'Both sides']);
  });

  it('test_02_the_current_choice_is_checked', () => {
    render(
      <GroundSidePicker sides={['Blue', 'Red']} choice={{ kind: 'side', side: 'Red' }} onChange={() => undefined} />,
    );
    expect((screen.getByLabelText('Red') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Blue') as HTMLInputElement).checked).toBe(false);
  });

  it('test_03_choosing_calls_onChange_with_the_side_or_both', () => {
    const changes: GroundSide[] = [];
    const onChange = (choice: GroundSide) => {
      changes.push(choice);
      view.rerender(<GroundSidePicker sides={['Blue']} choice={choice} onChange={onChange} />);
    };
    const view = render(<GroundSidePicker sides={['Blue']} choice={bothSides} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Blue'));
    fireEvent.click(screen.getByLabelText('Both sides'));
    expect(changes).toEqual([{ kind: 'side', side: 'Blue' }, bothSides]);
  });

  it('test_04_the_hook_reads_what_was_stored_for_this_game', async () => {
    localStorage.setItem('forcesignal.ground-side.stargrunt.game-a', JSON.stringify({ kind: 'side', side: 'Blue' }));
    const { result } = renderHook(() => useGroundSide('stargrunt', 'game-a', ['Blue', 'Red']));
    await waitFor(() => expect(result.current[0]).toEqual({ kind: 'side', side: 'Blue' }));
  });

  it('test_05_the_hook_writes_the_choice_and_a_second_game_keeps_its_own', async () => {
    const { result, rerender } = renderHook(
      ({ gameId }: { gameId: string }) => useGroundSide('dirtside', gameId, ['North', 'South']),
      { initialProps: { gameId: 'one' } },
    );
    result.current[1]({ kind: 'side', side: 'North' });
    expect(readGroundSide('dirtside', 'one', ['North', 'South'])).toEqual({ kind: 'side', side: 'North' });
    rerender({ gameId: 'two' });
    await waitFor(() => expect(result.current[0]).toEqual(bothSides));
    result.current[1]({ kind: 'side', side: 'South' });
    expect(readGroundSide('dirtside', 'one', ['North', 'South'])).toEqual({ kind: 'side', side: 'North' });
    expect(readGroundSide('dirtside', 'two', ['North', 'South'])).toEqual({ kind: 'side', side: 'South' });
  });

  it('test_06_no_game_id_stores_nothing', () => {
    const { result } = renderHook(() => useGroundSide('stargrunt', null, ['Blue', 'Red']));
    expect(result.current[0]).toEqual(bothSides);
    result.current[1]({ kind: 'side', side: 'Blue' });
    expect(localStorage.length).toBe(0);
  });
});
