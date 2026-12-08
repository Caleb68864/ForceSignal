// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JoinScreen } from './JoinScreen.tsx';

afterEach(cleanup);
const base = { displayName: '', onDisplayName: vi.fn(), joinCode: '', onJoinCode: vi.fn(), onJoin: vi.fn(), busy: false };

describe('JoinScreen', () => {
  it('test_09_the_room_code_is_uppercased_as_typed', () => {
    render(<JoinScreen {...base} />);
    fireEvent.change(screen.getByLabelText('Room code'), { target: { value: 'pivot' } });
    expect(base.onJoinCode).toHaveBeenCalledWith('PIVOT');
  });
  it('test_10_submitting_calls_join_and_busy_disables_it', () => {
    const view = render(<JoinScreen {...base} />);
    const form = view.container.querySelector('form');
    if (form) fireEvent.submit(form);
    expect(base.onJoin).toHaveBeenCalledOnce();
    view.rerender(<JoinScreen {...base} busy />);
    expect((screen.getByText('Join Match', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_11_the_display_name_field_reports_changes', () => {
    render(<JoinScreen {...base} />);
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Pilot' } });
    expect(base.onDisplayName).toHaveBeenCalledWith('Pilot');
  });
  it('test_12_a_refusal_shows_as_an_alert', () => {
    render(<JoinScreen {...base} message={{ text: 'Room is full.', tone: 'error' }} />);
    expect(screen.getByRole('alert').textContent).toBe('Room is full.');
  });
});
