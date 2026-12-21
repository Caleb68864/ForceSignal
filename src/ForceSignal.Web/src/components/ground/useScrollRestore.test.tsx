// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { maxRestoreFrames, useScrollRestore } from './useScrollRestore.ts';

const frames: { id: number; callback: FrameRequestCallback }[] = [];
let nextFrameId = 1;
let scrollHeight = 1000;
let innerHeight = 500;
function Harness({ ready = true }: { ready?: boolean }) {
  useScrollRestore('restore-test', ready);
  return null;
}

function flushFrame() {
  const frame = frames.shift();
  if (!frame) throw new Error('No animation frame was queued');
  act(() => frame.callback(0));
}

describe('useScrollRestore', () => {
  beforeEach(() => {
    frames.length = 0;
    nextFrameId = 1;
    window.sessionStorage.clear();
    window.scrollTo = vi.fn();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      const id = nextFrameId;
      nextFrameId += 1;
      frames.push({ id, callback });
      return id;
    });
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((id: number) => {
        const index = frames.findIndex((frame) => frame.id === id);
        if (index !== -1) frames.splice(index, 1);
      }),
    );
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => scrollHeight });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => innerHeight });
    scrollHeight = 1000;
    innerHeight = 500;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('test_01_nothing_is_restored_before_ready', () => {
    window.sessionStorage.setItem('restore-test', '200');
    const { rerender } = render(<Harness ready={false} />);
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(frames).toHaveLength(0);
    rerender(<Harness />);
    expect(frames).toHaveLength(1);
  });

  it('test_02_restores_on_the_first_frame_when_the_page_is_tall_enough', () => {
    window.sessionStorage.setItem('restore-test', '200');
    render(<Harness />);
    flushFrame();
    expect(window.scrollTo).toHaveBeenCalledOnce();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 200);
  });

  it('test_03_waits_while_the_page_is_too_short_then_restores_once_it_grows', () => {
    window.sessionStorage.setItem('restore-test', '400');
    scrollHeight = 700;
    render(<Harness />);
    flushFrame();
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(frames).toHaveLength(1);
    scrollHeight = 900;
    flushFrame();
    expect(window.scrollTo).toHaveBeenCalledOnce();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 400);
  });

  it('test_04_gives_up_after_max_restore_frames_and_scrolls_anyway', () => {
    window.sessionStorage.setItem('restore-test', '800');
    scrollHeight = 700;
    render(<Harness />);
    for (let i = 0; i < maxRestoreFrames; i += 1) flushFrame();
    expect(window.scrollTo).toHaveBeenCalledOnce();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 800);
    expect(frames).toHaveLength(0);
  });

  it('test_05_a_wheel_event_cancels_the_pending_restore', () => {
    window.sessionStorage.setItem('restore-test', '200');
    render(<Harness />);
    act(() => window.dispatchEvent(new Event('wheel')));
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
    expect(frames).toHaveLength(0);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('test_06_unmount_cancels_the_pending_frame', () => {
    window.sessionStorage.setItem('restore-test', '200');
    const { unmount } = render(<Harness />);
    unmount();
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
    expect(frames).toHaveLength(0);
  });

  it('test_07_scroll_events_before_the_restore_lands_do_not_overwrite_the_saved_value', () => {
    window.sessionStorage.setItem('restore-test', '400');
    scrollHeight = 700;
    render(<Harness />);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 30 });
    act(() => window.dispatchEvent(new Event('scroll')));
    expect(window.sessionStorage.getItem('restore-test')).toBe('400');
    scrollHeight = 900;
    flushFrame();
    expect(window.sessionStorage.getItem('restore-test')).toBe('400');
  });
});
