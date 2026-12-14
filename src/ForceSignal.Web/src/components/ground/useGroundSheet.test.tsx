// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useGroundSheet, type GroundSheetProps } from './useGroundSheet.ts';

const allowed = ['numbers', 'forces'] as const;

describe('useGroundSheet', () => {
  it('test_01_uncontrolled_starts_closed', () => {
    const { result } = renderHook(() => useGroundSheet(allowed, {}));

    expect(result.current.sheet).toBeNull();
  });

  it('test_02_uncontrolled_open_and_close', () => {
    const { result } = renderHook(() => useGroundSheet(allowed, {}));

    act(() => result.current.open('numbers'));
    expect(result.current.sheet).toBe('numbers');

    act(() => result.current.close());
    expect(result.current.sheet).toBeNull();
  });

  it('test_03_uncontrolled_ignores_a_name_that_is_not_allowed', () => {
    const { result } = renderHook(() => useGroundSheet(allowed, {}));

    act(() => result.current.open('unknown' as (typeof allowed)[number]));

    expect(result.current.sheet).toBeNull();
  });

  it('test_04_controlled_returns_the_prop_when_allowed', () => {
    const { result } = renderHook(() => useGroundSheet(allowed, { sheet: 'forces' }));

    expect(result.current.sheet).toBe('forces');
  });

  it('test_05_controlled_returns_null_for_a_name_that_is_not_allowed', () => {
    const props: GroundSheetProps = { sheet: 'unknown' };
    const { result } = renderHook(() => useGroundSheet(allowed, props));

    expect(result.current.sheet).toBeNull();
  });

  it('test_06_controlled_open_and_close_call_the_callbacks_and_do_not_change_local_state', () => {
    const onOpenSheet = vi.fn();
    const onCloseSheet = vi.fn();
    const { result } = renderHook(() => useGroundSheet(allowed, { sheet: null, onOpenSheet, onCloseSheet }));

    act(() => result.current.open('numbers'));
    act(() => result.current.close());

    expect(onOpenSheet).toHaveBeenCalledWith('numbers');
    expect(onCloseSheet).toHaveBeenCalledOnce();
    expect(result.current.sheet).toBeNull();
  });

  it('test_07_a_null_sheet_prop_is_controlled_and_closed', () => {
    const onOpenSheet = vi.fn();
    const { result } = renderHook(() => useGroundSheet(allowed, { sheet: null, onOpenSheet }));

    act(() => result.current.open('numbers'));

    expect(onOpenSheet).toHaveBeenCalledWith('numbers');
    expect(result.current.sheet).toBeNull();
  });
});
