// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NewGameScreen } from './NewGameScreen.tsx';

afterEach(cleanup);
const base = { features: { starGrunt: false, dirtside: false }, featuresUnread: false, onCheckAgain: vi.fn(), displayName: '', onDisplayName: vi.fn(), onCreateFullThrust: vi.fn(), onChooseGround: vi.fn(), busy: false };

describe('NewGameScreen', () => {
  it('test_01_with_no_ground_engines_only_full_thrust_is_offered', () => {
    render(<NewGameScreen {...base} />);
    const group = within(screen.getByRole('group', { name: 'Game system' }));
    expect(group.getAllByRole('button')).toHaveLength(1);
    expect(group.getByRole('button', { name: /Full Thrust/ }).getAttribute('aria-pressed')).toBe('true');
  });
  it('test_02_each_offered_ground_engine_has_its_own_button', () => {
    for (const features of [{ starGrunt: true, dirtside: false }, { starGrunt: false, dirtside: true }, { starGrunt: true, dirtside: true }]) {
      const view = render(<NewGameScreen {...base} features={features} />);
      expect(screen.queryByRole('button', { name: /StarGrunt II/ }) !== null).toBe(features.starGrunt);
      expect(screen.queryByRole('button', { name: /Dirtside II/ }) !== null).toBe(features.dirtside);
      view.unmount();
    }
  });
  it('test_03_choosing_a_ground_engine_calls_back_with_its_system_and_creates_nothing', () => {
    const choose = vi.fn(); const create = vi.fn();
    render(<NewGameScreen {...base} features={{ starGrunt: true, dirtside: true }} onChooseGround={choose} onCreateFullThrust={create} />);
    fireEvent.click(screen.getByRole('button', { name: /StarGrunt II/ }));
    fireEvent.click(screen.getByRole('button', { name: /Dirtside II/ }));
    expect(choose.mock.calls).toEqual([['stargrunt'], ['dirtside']]); expect(create).not.toHaveBeenCalled();
  });
  it('test_04_the_full_thrust_form_creates_on_submit_and_on_enter', () => {
    const create = vi.fn(); const view = render(<NewGameScreen {...base} onCreateFullThrust={create} />);
    fireEvent.click(screen.getByText('Create Match', { selector: 'button' }));
    expect(create).toHaveBeenCalledOnce();
    create.mockClear();
    const form = view.container.querySelector('form');
    if (form) fireEvent.submit(form);
    expect(create).toHaveBeenCalledOnce();
  });
  it('test_05_the_display_name_field_reports_changes', () => {
    render(<NewGameScreen {...base} />);
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Pilot' } });
    expect(base.onDisplayName).toHaveBeenCalledWith('Pilot');
  });
  it('test_06_unread_features_show_the_note_and_check_again_calls_back', () => {
    render(<NewGameScreen {...base} featuresUnread />);
    expect(screen.getByRole('status').textContent).toBe('The server did not say which other games it offers, so StarGrunt and Dirtside are hidden for now.');
    fireEvent.click(screen.getByText('Check Again', { selector: 'button' })); expect(base.onCheckAgain).toHaveBeenCalledOnce();
  });
  it('test_07_busy_disables_create', () => {
    render(<NewGameScreen {...base} busy />);
    expect((screen.getByText('Create Match', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_08_a_message_is_an_alert_or_a_status_by_tone', () => {
    const view = render(<NewGameScreen {...base} message={{ text: 'Nope', tone: 'error' }} />);
    expect(screen.getByRole('alert').textContent).toBe('Nope');
    view.rerender(<NewGameScreen {...base} message={{ text: 'Ready', tone: 'success' }} />);
    expect(screen.getByRole('status').textContent).toBe('Ready');
  });
});
