// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumbersSheet } from './NumbersSheet.tsx';
import { inventedRules } from '../../test/setupFixtures.ts';

describe('NumbersSheet', () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it('test_01_numbers_sheet_title_and_the_editor_starts_open_for_the_host', () => {
    render(<NumbersSheet rules={inventedRules} isHost hostName="Host" onApply={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Rules numbers' })).toBeTruthy();
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });

  it('test_02_numbers_sheet_for_a_guest_is_read_only_and_says_the_host_sets_these', () => {
    render(<NumbersSheet rules={inventedRules} isHost={false} hostName="Host" onApply={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('The host sets these.', { exact: false })).toBeTruthy();
    expect(screen.getAllByText('The host sets these.', { exact: false })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Save & Play Against This' })).toBeNull();
    expect(screen.getByLabelText('Die faces').matches(':disabled')).toBe(true);
  });

  it('test_03_numbers_apply_success_closes_the_sheet', async () => {
    const onApply = vi.fn().mockResolvedValue(null);
    const onClose = vi.fn();
    render(<NumbersSheet rules={inventedRules} isHost hostName="Host" onApply={onApply} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Changed invented profile' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Play Against This' }));
    expect(await screen.findByRole('heading', { name: 'Rules numbers' })).toBeTruthy();
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0].name).toBe('Changed invented profile');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('test_04_numbers_apply_refusal_stays_open_and_shows_the_sentence_as_an_alert', async () => {
    const onClose = vi.fn();
    render(<NumbersSheet rules={inventedRules} isHost hostName="Host" onApply={vi.fn().mockResolvedValue('The server refused this invented profile.')} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save & Play Against This' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The server refused this invented profile.');
    expect(screen.getByRole('heading', { name: 'Rules numbers' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
