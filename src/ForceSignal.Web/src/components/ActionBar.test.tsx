// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionBar } from './ActionBar.tsx';
import type { Notice } from './ActionBar.tsx';

const notice = (tone: Notice['tone'], text = 'A message.') => ({ text, tone, key: 1, at: 1 });

describe('action bar', () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('test_01_refusal_is_exposed_as_an_alert', () => {
    render(<ActionBar notice={notice('error', 'Action refused.')} onDismiss={vi.fn()} />);
    expect(screen.getByRole('alert').textContent).toContain('Action refused.');
  });

  it('test_02_status_is_exposed_as_a_status', () => {
    render(<ActionBar notice={notice('success', 'Action completed.')} onDismiss={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toContain('Action completed.');
  });

  it('test_03_heading_you_and_waiting_render_in_order', () => {
    const { container } = render(<ActionBar heading="Turn" you="Your move" waiting="Waiting" />);
    const guide = container.querySelector('.next-step-guide');
    expect(guide).not.toBeNull();
    if (!guide) throw new Error('Guide was not rendered.');
    expect([...guide.children].slice(0, 3).map((node) => node.textContent)).toEqual(['Turn', 'Your move', 'Waiting']);
  });

  it('test_04_the_primary_action_calls_back_and_respects_disabled', () => {
    const onClick = vi.fn();
    const { rerender } = render(<ActionBar heading="Turn" action={{ label: 'Ready', onClick, disabled: false }} />);
    fireEvent.click(screen.getByText('Ready', { selector: 'button' }));
    expect(onClick).toHaveBeenCalledOnce();
    rerender(<ActionBar heading="Turn" action={{ label: 'Ready', onClick, disabled: true }} />);
    expect((screen.getByText('Ready', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('test_05_a_secondary_action_renders_after_the_primary_as_a_ghost_button', () => {
    const { container } = render(<ActionBar heading="Turn" action={{ label: 'Ready', onClick: vi.fn(), disabled: false }} secondary={{ label: 'Undo', onClick: vi.fn(), disabled: false }} />);
    const buttons = container.querySelectorAll('.next-step-guide button');
    expect(buttons[0].textContent).toBe('Ready');
    expect(buttons[1].textContent).toBe('Undo');
    expect(buttons[1].classList.contains('ghost')).toBe(true);
  });

  it('test_06_a_hint_renders_in_a_command_blocker_element', () => {
    render(<ActionBar heading="Turn" hint="Complete the step." />);
    expect(screen.getByText('Complete the step.').tagName).toBe('SMALL');
    expect(screen.getByText('Complete the step.').className).toBe('command-blocker');
  });

  it('test_07_your_move_sets_the_class_and_the_test_id_and_label_are_kept', () => {
    render(<ActionBar yourMove heading="Turn" />);
    const bar = screen.getByTestId('next-step');
    expect(bar.className).toBe('next-step action-bar your-move');
    expect(bar.getAttribute('aria-label')).toBe('What to do next');
  });

  it('test_08_a_success_notice_dismisses_itself_after_eight_seconds_and_an_error_does_not', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    const { rerender } = render(<ActionBar notice={notice('success')} onDismiss={dismiss} />);
    act(() => { vi.advanceTimersByTime(7999); });
    expect(dismiss).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(dismiss).toHaveBeenCalledOnce();
    dismiss.mockClear();
    rerender(<ActionBar notice={notice('error')} onDismiss={dismiss} />);
    act(() => { vi.advanceTimersByTime(8000); });
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('test_09_the_dismiss_button_calls_on_dismiss_and_is_absent_without_a_handler', () => {
    const dismiss = vi.fn();
    const { rerender } = render(<ActionBar notice={notice('info')} onDismiss={dismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }));
    expect(dismiss).toHaveBeenCalledOnce();
    rerender(<ActionBar notice={notice('info')} />);
    expect(screen.queryByRole('button', { name: 'Dismiss message' })).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('A message.');
  });

  it('test_10_the_notice_is_inside_the_bar_section_so_existing_lookups_still_find_it', () => {
    render(<ActionBar notice={notice('success')} />);
    expect(screen.getByRole('status').closest('[aria-label="What to do next"]')).not.toBeNull();
  });
});
