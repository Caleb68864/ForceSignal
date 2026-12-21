// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useHashRoute } from './useHashRoute.ts';
import type { Screen } from './screen.ts';

// Hooks from earlier tests would otherwise stay mounted and keep rewriting the hash for their own screen.
afterEach(() => { cleanup(); window.history.replaceState(null, '', '/'); });

describe('useHashRoute', () => {
  it('test_11_an_empty_hash_is_normalised_to_the_screen_root', async () => {
    renderHook(() => useHashRoute('home'));
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
  });
  it('test_12_a_hash_for_another_screen_falls_back_to_the_root', async () => {
    window.location.hash = '#/play/menu'; renderHook(() => useHashRoute('home'));
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
  });
  it('test_13_open_sheet_pushes_an_entry_and_sets_the_sheet', async () => {
    const { result } = renderHook(() => useHashRoute('home'));
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
    act(() => result.current.openSheet('help'));
    await waitFor(() => expect(result.current.sheet).toBe('help'));
    expect(window.location.hash).toBe('#/home/help');
    const lengthWithSheet = window.history.length;
    act(() => result.current.openSheet('new'));
    await waitFor(() => expect(result.current.sheet).toBe('new'));
    expect(window.location.hash).toBe('#/home/new');
    expect(window.history.length).toBe(lengthWithSheet);
    act(() => result.current.openSheet('unknown'));
    expect(window.location.hash).toBe('#/home/new');
  });
  it('test_14_the_browser_back_button_closes_the_sheet', async () => {
    const { result } = renderHook(() => useHashRoute('home'));
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
    act(() => result.current.openSheet('help'));
    await waitFor(() => expect(result.current.sheet).toBe('help'));
    act(() => window.history.back());
    await waitFor(() => { expect(result.current.sheet).toBeNull(); expect(window.location.hash).toBe('#/home'); });
  });
  it('test_15_close_sheet_goes_back_when_it_pushed_and_replaces_when_it_did_not', async () => {
    const first = renderHook(() => useHashRoute('home'));
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
    act(() => first.result.current.openSheet('help'));
    await waitFor(() => expect(first.result.current.sheet).toBe('help'));
    act(() => first.result.current.closeSheet());
    await waitFor(() => expect(first.result.current.sheet).toBeNull());
    first.unmount(); window.history.replaceState(null, '', '#/home/new');
    const length = window.history.length;
    const second = renderHook(() => useHashRoute('home'));
    act(() => second.result.current.closeSheet());
    await waitFor(() => expect(second.result.current.sheet).toBeNull());
    expect(window.history.length).toBe(length);
  });
  it('test_16_a_screen_change_under_an_open_sheet_replaces_the_hash', async () => {
    const { result, rerender } = renderHook(({ screen }: { screen: Screen }) => useHashRoute(screen), { initialProps: { screen: 'home' as Screen } });
    await waitFor(() => expect(window.location.hash).toBe('#/home'));
    act(() => result.current.openSheet('help'));
    await waitFor(() => expect(window.location.hash).toBe('#/home/help'));
    rerender({ screen: 'setup' });
    await waitFor(() => { expect(window.location.hash).toBe('#/setup'); expect(result.current.sheet).toBeNull(); });
  });
  it('test_25_open_path_pushes_and_the_path_follows', async () => {
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    const before = window.history.length;
    act(() => result.current.openPath(['fleet', 'ship', 'x']));
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'fleet', 'ship', 'x']));
    expect(window.location.hash).toBe('#/setup/fleet/ship/x');
    expect(window.history.length).toBe(before + 1);
    expect(result.current.sheet).toBe('fleet');
  });
  it('test_26_up_from_the_editor_goes_back_one_entry_to_the_fleet_sheet', async () => {
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    act(() => result.current.openSheet('fleet'));
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'fleet']));
    act(() => result.current.openPath(['fleet', 'ship', 'x']));
    await waitFor(() => expect(result.current.path).toHaveLength(4));
    act(() => result.current.up());
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'fleet']));
    expect(window.location.hash).toBe('#/setup/fleet');
  });
  it('test_27_close_sheet_from_the_editor_returns_to_the_screen_root_in_one_call', async () => {
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    act(() => result.current.openSheet('fleet'));
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'fleet']));
    act(() => result.current.openPath(['fleet', 'ship', 'x']));
    await waitFor(() => expect(result.current.path).toHaveLength(4));
    act(() => result.current.closeSheet());
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    expect(result.current.path).toEqual(['setup']);
  });
  it('test_28_the_browser_back_button_steps_one_level_at_a_time', async () => {
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    act(() => result.current.openSheet('fleet'));
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'fleet']));
    act(() => result.current.openPath(['fleet', 'ship', 'x']));
    await waitFor(() => expect(result.current.path).toHaveLength(4));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'fleet']));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.path).toEqual(['setup']));
  });
  it('test_29_open_path_ignores_a_path_the_route_table_rejects', async () => {
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    const before = window.history.length;
    act(() => result.current.openPath(['numbers', 'ship', 'x']));
    expect(window.location.hash).toBe('#/setup');
    expect(window.history.length).toBe(before);
    expect(result.current.path).toEqual(['setup']);
  });
  it('test_30_up_on_a_deep_link_replaces_the_entry_instead_of_leaving_the_app', async () => {
    window.location.hash = '#/setup/fleet/ship/x';
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(result.current.path).toHaveLength(4));
    const before = window.history.length;
    act(() => result.current.up());
    expect(window.location.hash).toBe('#/setup/fleet');
    expect(result.current.path).toEqual(['setup', 'fleet']);
    expect(window.history.length).toBe(before);
  });
  it('test_08_a_ground_hash_survives_the_sync_under_its_system', async () => {
    window.location.hash = '#/setup/forces';
    const { result } = renderHook(() => useHashRoute('setup', 'stargrunt'));
    await waitFor(() => expect(result.current.path).toEqual(['setup', 'forces']));
    expect(window.location.hash).toBe('#/setup/forces');
  });
  it('test_09_the_same_hash_is_rewritten_without_a_system', async () => {
    window.location.hash = '#/setup/forces';
    const { result } = renderHook(() => useHashRoute('setup'));
    await waitFor(() => expect(result.current.path).toEqual(['setup']));
    expect(window.location.hash).toBe('#/setup');
  });
  it('test_10_open_sheet_then_history_back_closes_a_ground_sheet', async () => {
    const { result } = renderHook(() => useHashRoute('setup', 'dirtside'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    act(() => result.current.openSheet('numbers'));
    await waitFor(() => expect(result.current.sheet).toBe('numbers'));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.sheet).toBeNull());
  });
  it('test_11_a_sheet_of_another_system_is_refused', async () => {
    const { result } = renderHook(() => useHashRoute('setup', 'stargrunt'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    act(() => result.current.openSheet('tables'));
    expect(window.location.hash).toBe('#/setup');
    expect(result.current.sheet).toBeNull();
  });
});
