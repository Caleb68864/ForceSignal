// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GroundNextStep } from './GroundNextStep.tsx';
import { useScrollRestore } from './useScrollRestore.ts';

const step = { heading: 'Turn 1', you: 'Continue.', primary: null } as const;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.sessionStorage.clear();
});

describe('the ground bar notice', () => {
  it('test_01_a_notice_can_be_dismissed_and_a_new_one_shows_again', () => {
    const { rerender } = render(<GroundNextStep step={step} notice={{ text: 'Turn opened.', isError: false }} />);
    fireEvent.click(screen.getByLabelText('Dismiss message'));
    expect(screen.queryByText('Turn opened.')).toBeNull();
    rerender(<GroundNextStep step={step} notice={{ text: 'Turn ended.', isError: false }} />);
    expect(screen.getByText('Turn ended.')).toBeTruthy();
  });

  it('test_02_an_info_notice_goes_by_itself_after_eight_seconds_and_a_refusal_does_not', () => {
    vi.useFakeTimers();
    const { rerender } = render(<GroundNextStep step={step} notice={{ text: 'Turn opened.', isError: false }} />);
    act(() => {
      vi.advanceTimersByTime(8100);
    });
    expect(screen.queryByText('Turn opened.')).toBeNull();
    rerender(<GroundNextStep step={step} notice={{ text: 'No range die.', isError: true }} />);
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(screen.getByText('No range die.')).toBeTruthy();
  });
});

function Probe({ ready }: { ready: boolean }) {
  useScrollRestore('test.scroll', ready);
  return null;
}

describe('useScrollRestore', () => {
  it('test_03_it_records_only_once_ready_and_restores_once', () => {
    window.sessionStorage.setItem('test.scroll', '640');
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    const { rerender } = render(<Probe ready={false} />);
    window.dispatchEvent(new Event('scroll'));
    expect(window.sessionStorage.getItem('test.scroll')).toBe('640');
    expect(scrollTo).not.toHaveBeenCalled();
    rerender(<Probe ready />);
    expect(scrollTo).toHaveBeenCalledWith(0, 640);
    rerender(<Probe ready />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
