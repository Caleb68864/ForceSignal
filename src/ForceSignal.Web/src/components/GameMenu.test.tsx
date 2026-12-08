// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GameMenu } from './GameMenu.tsx';

describe('GameMenu', () => {
  beforeEach(() => { window.history.replaceState(null, '', '/'); localStorage.clear(); });
  afterEach(() => { cleanup(); window.history.replaceState(null, '', '/'); });

  it('test_01_it_is_a_dialog_named_game_menu', () => {
    render(<GameMenu actions={[]} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Game menu' }).getAttribute('aria-modal')).toBe('true');
  });

  it('test_02_the_close_button_has_focus_and_closes', () => {
    const close = vi.fn();
    render(<GameMenu actions={[]} onClose={close} />);
    const button = screen.getByRole('button', { name: 'Close menu' });
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(close).toHaveBeenCalledOnce();
  });

  it('test_03_escape_closes_and_the_listener_is_removed_on_unmount', () => {
    const close = vi.fn();
    const view = render(<GameMenu actions={[]} onClose={close} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
    view.unmount();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
  });

  it('test_04_a_backdrop_click_closes_but_a_click_inside_does_not', () => {
    const close = vi.fn();
    const { container } = render(<GameMenu actions={[]} onClose={close} />);
    fireEvent.click(screen.getByRole('dialog'));
    expect(close).not.toHaveBeenCalled();
    const backdrop = container.firstElementChild;
    expect(backdrop).not.toBeNull();
    if (backdrop) fireEvent.click(backdrop);
    expect(close).toHaveBeenCalledOnce();
  });

  it('test_05_the_room_section_shows_the_code_with_copy_and_share_buttons', () => {
    render(<GameMenu roomCode="ROOM-X" actions={[]} onClose={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'Room' }).textContent).toContain('ROOM-X');
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Share invite link' })).toBeTruthy();
  });

  it('test_06_you_and_rules_lines_render_only_when_given', () => {
    const { rerender } = render(<GameMenu actions={[]} onClose={vi.fn()} />);
    expect(screen.queryByText(/^You:/)).toBeNull();
    expect(document.querySelector('.menu-rules')).toBeNull();
    rerender(<GameMenu you="Pilot" rules="Rules profile saved" actions={[]} onClose={vi.fn()} />);
    expect(screen.getByText('You: Pilot')).toBeTruthy();
    expect(screen.getByText('Rules profile saved')).toBeTruthy();
  });

  it('test_07_an_action_runs_then_closes_the_menu', () => {
    const calls: string[] = [];
    render(<GameMenu actions={[{ id: 'go', label: 'Go', onClick: () => calls.push('action') }]} onClose={() => calls.push('close')} />);
    fireEvent.click(screen.getByText('Go', { selector: 'button' }));
    expect(calls).toEqual(['action', 'close']);
  });

  it('test_08_keep_open_runs_the_action_without_closing', () => {
    const action = vi.fn(); const close = vi.fn();
    render(<GameMenu actions={[{ id: 'stay', label: 'Stay', onClick: action, keepOpen: true }]} onClose={close} />);
    fireEvent.click(screen.getByText('Stay', { selector: 'button' }));
    expect(action).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
  });

  it('test_09_a_disabled_action_does_nothing_and_a_hint_renders_beside_it', () => {
    const action = vi.fn(); const close = vi.fn();
    render(<GameMenu actions={[{ id: 'blocked', label: 'Blocked', onClick: action, disabled: true, hint: 'Wait for the host' }]} onClose={close} />);
    expect(screen.getByText('Wait for the host')).toBeTruthy();
    fireEvent.click(screen.getByText('Blocked', { selector: 'button' }));
    expect(action).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it('test_10_children_and_footer_render_in_their_slots_and_danger_and_pressed_are_reflected', () => {
    render(<GameMenu actions={[{ id: 'end', label: 'End battle', onClick: vi.fn(), tone: 'danger', pressed: true }]} footer={<span>Legal notice</span>} onClose={vi.fn()}><span>Table points</span></GameMenu>);
    expect(document.querySelector('.menu-body')?.textContent).toContain('Table points');
    expect(document.querySelector('.menu-footer')?.textContent).toContain('Legal notice');
    const button = screen.getByText('End battle', { selector: 'button' });
    expect(button.classList.contains('danger')).toBe(true);
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
});
