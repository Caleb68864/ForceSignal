// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GroundMenu } from './GroundMenu.tsx';

function setup(overrides: Partial<React.ComponentProps<typeof GroundMenu>> = {}) {
  const handlers = {
    onSaveSnapshot: vi.fn(),
    onExportLog: vi.fn(),
    onEndGame: vi.fn(),
    onLeave: vi.fn(),
    onClose: vi.fn(),
  };
  render(<GroundMenu roomCode="ABCD" you="Blue" concluded={false} busy={false} {...handlers} {...overrides} />);
  return handlers;
}
const button = (name: string) => screen.getByText(name, { selector: 'button' });

describe('GroundMenu', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('test_01_it_lists_the_four_actions_in_order', () => {
    setup();
    expect([...document.querySelectorAll('.menu-actions button')].map((item) => item.textContent)).toEqual([
      'Save snapshot',
      'Export log',
      'End game',
      'Leave game on this device',
    ]);
  });
  it('test_02_save_snapshot_and_export_log_call_their_handlers_and_close', () => {
    const calls = setup();
    fireEvent.click(button('Save snapshot'));
    fireEvent.click(button('Export log'));
    expect(calls.onSaveSnapshot).toHaveBeenCalledOnce();
    expect(calls.onExportLog).toHaveBeenCalledOnce();
    expect(calls.onClose).toHaveBeenCalledTimes(2);
  });
  it('test_03_end_game_asks_first_and_does_nothing_on_no', () => {
    const calls = setup();
    vi.mocked(window.confirm).mockReturnValue(false);
    fireEvent.click(button('End game'));
    expect(window.confirm).toHaveBeenCalledWith('End this game for everyone? Nothing more can be played in it.');
    expect(calls.onEndGame).not.toHaveBeenCalled();
    expect(calls.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('test_04_end_game_on_yes_calls_the_handler_and_closes', () => {
    const calls = setup();
    fireEvent.click(button('End game'));
    expect(calls.onEndGame).toHaveBeenCalledOnce();
    expect(calls.onClose).toHaveBeenCalledOnce();
    cleanup();
    const leaveCalls = setup();
    fireEvent.click(button('Leave game on this device'));
    expect(leaveCalls.onLeave).toHaveBeenCalledOnce();
    expect(leaveCalls.onClose).not.toHaveBeenCalled();
  });
  it('test_05_end_game_is_disabled_once_concluded', () => {
    setup({ concluded: true });
    expect(button('End game').hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('This game has ended.')).toBeTruthy();
  });
  it('test_06_leave_asks_with_the_existing_sentence', () => {
    setup();
    fireEvent.click(button('Leave game on this device'));
    expect(window.confirm).toHaveBeenCalledWith(
      'Leave this game on this device? It stays on the server, but this device will not find it again.',
    );
  });
  it('test_07_children_and_the_room_code_are_shown_and_there_is_no_undo', () => {
    render(
      <GroundMenu
        roomCode="ABCD"
        you="Blue"
        concluded={false}
        busy={false}
        onSaveSnapshot={vi.fn()}
        onExportLog={vi.fn()}
        onEndGame={vi.fn()}
        onLeave={vi.fn()}
        onClose={vi.fn()}
      >
        <span>Read-only details</span>
      </GroundMenu>,
    );
    expect(screen.getByRole('region', { name: 'Room' }).textContent).toContain('ABCD');
    expect(screen.getByText('Read-only details')).toBeTruthy();
    expect(screen.queryByText(/undo/i)).toBeNull();
  });
});
