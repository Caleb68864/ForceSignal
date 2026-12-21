// @vitest-environment jsdom
import { useEffect, useState } from 'react';
import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

let hookWasUnmounted = false;
let queuedUpdateWarning: ReturnType<typeof vi.spyOn> | null = null;

function HookWithCleanup() {
  useEffect(() => {
    return () => {
      hookWasUnmounted = true;
    };
  }, []);
  return null;
}

function QueuedUpdate() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    void Promise.resolve().then(() => setSettled(true));
  }, []);
  return <span>{settled ? 'settled' : 'pending'}</span>;
}

describe('central cleanup', () => {
  it('test_01_a_component_rendered_in_one_test_is_gone_in_the_next', () => {
    render(<div>component from previous test</div>);
    expect(screen.getByText('component from previous test')).toBeTruthy();
  });

  it('test_01_a_component_rendered_in_one_test_is_gone_in_the_next (next test)', () => {
    expect(document.body.textContent).not.toContain('component from previous test');
  });

  it('test_02_a_hook_rendered_in_one_test_is_unmounted_in_the_next', () => {
    hookWasUnmounted = false;
    renderHook(() => HookWithCleanup());
  });

  it('test_02_a_hook_rendered_in_one_test_is_unmounted_in_the_next (next test)', () => {
    expect(hookWasUnmounted).toBe(true);
  });

  it('test_03_an_update_queued_by_the_test_settles_before_cleanup', () => {
    queuedUpdateWarning = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<QueuedUpdate />);
  });

  it('test_03_an_update_queued_by_the_test_settles_before_cleanup (following test)', () => {
    expect(queuedUpdateWarning).not.toBeNull();
    expect(queuedUpdateWarning).not.toHaveBeenCalled();
    queuedUpdateWarning?.mockRestore();
    queuedUpdateWarning = null;
  });
});
