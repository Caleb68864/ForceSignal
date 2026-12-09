// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TablePointsSheet } from './TablePointsSheet.tsx';

// These table sizes and points are invented test values, not suggested game defaults.
describe('TablePointsSheet', () => {
  afterEach(() => cleanup());

  it('test_05_table_sheet_host_saves_table_and_points_with_the_typed_numbers', async () => {
    const onSaveTable = vi.fn().mockResolvedValue('Table saved.');
    const onSavePoints = vi.fn().mockResolvedValue('Points saved.');
    render(<TablePointsSheet width={40} depth={30} pointsLimit={0} myPoints={12} isHost onSaveTable={onSaveTable} onSavePoints={onSavePoints} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '60' } });
    fireEvent.change(screen.getByLabelText('Depth'), { target: { value: '35' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set Table' }));
    fireEvent.change(screen.getByLabelText('Limit'), { target: { value: '500' } });
    expect(screen.getByText('of 500')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Set Limit' }));
    expect(await screen.findByText('Table saved.')).toBeTruthy();
    expect(await screen.findByText('Points saved.')).toBeTruthy();
    expect(onSaveTable).toHaveBeenCalledWith(60, 35);
    expect(onSavePoints).toHaveBeenCalledWith(500);
  });

  it('test_06_table_sheet_guest_has_disabled_inputs_no_save_buttons_and_the_notice', () => {
    render(<TablePointsSheet width={40} depth={30} pointsLimit={0} myPoints={12} isHost={false} onSaveTable={vi.fn()} onSavePoints={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText('The host sets these.')).toBeTruthy();
    expect((screen.getByLabelText('Width') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Depth') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Limit') as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Set Table' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set Limit' })).toBeNull();
  });

  it('test_07_table_sheet_refusal_shows_an_alert_and_stays_open', async () => {
    const onClose = vi.fn();
    render(<TablePointsSheet width={40} depth={30} pointsLimit={0} myPoints={12} isHost onSaveTable={vi.fn().mockResolvedValue('The server refused this table.')} onSavePoints={vi.fn()} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Set Table' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The server refused this table.');
    expect(screen.getByRole('heading', { name: 'Table and points' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('test_08_table_sheet_clamps_a_typed_width_to_the_limits', () => {
    render(<TablePointsSheet width={40} depth={30} pointsLimit={0} myPoints={12} isHost onSaveTable={vi.fn()} onSavePoints={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '999' } });
    expect((screen.getByLabelText('Width') as HTMLInputElement).value).toBe('144');
  });
});
