// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SetupSheet } from './SetupSheet.tsx';

describe('SetupSheet', () => {
  afterEach(cleanup);
  it('test_01_the_sheet_is_a_dialog_named_by_its_title_with_a_titled_h2', () => {
    render(<SetupSheet title="Rules numbers" onClose={() => {}}>Body</SetupSheet>);
    expect(screen.getByRole('dialog', { name: 'Rules numbers' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Rules numbers', level: 2 })).toBeTruthy();
  });

  it('test_02_the_close_button_has_the_default_and_a_custom_label_and_calls_close', () => {
    const onClose = vi.fn();
    const view = render(<SetupSheet title="A" onClose={onClose}>Body</SetupSheet>);
    fireEvent.click(screen.getByRole('button', { name: 'Back to the board' }));
    expect(onClose).toHaveBeenCalledOnce();
    view.rerender(<SetupSheet title="A" closeLabel="Back to your force" onClose={onClose}>Body</SetupSheet>);
    expect(screen.getByRole('button', { name: 'Back to your force' })).toBeTruthy();
  });

  it('test_03_escape_closes_and_the_close_button_has_focus_on_open', () => {
    const onClose = vi.fn();
    render(<SetupSheet title="A" onClose={onClose}>Body</SetupSheet>);
    const close = screen.getByRole('button', { name: 'Back to the board' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('test_04_the_footer_renders_only_when_given', () => {
    const view = render(<SetupSheet title="A" onClose={() => {}}>Body</SetupSheet>);
    expect(screen.queryByRole('contentinfo')).toBeNull();
    view.rerender(<SetupSheet title="A" onClose={() => {}} footer={<button>Save</button>}>Body</SetupSheet>);
    expect(screen.getByRole('contentinfo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });
});
