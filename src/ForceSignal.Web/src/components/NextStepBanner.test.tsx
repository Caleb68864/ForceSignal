// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextStepBanner } from './NextStepBanner.tsx';

describe('next step banner', () => {
  afterEach(cleanup);

  it('test_01_refusal_is_exposed_as_an_alert', () => {
    render(<NextStepBanner step={null} notice={{ text: 'Action refused.', tone: 'error', key: 1, at: 1 }} onDismiss={vi.fn()} />);
    expect(screen.getByRole('alert').textContent).toContain('Action refused.');
  });

  it('test_02_status_is_exposed_as_a_status', () => {
    render(<NextStepBanner step={null} notice={{ text: 'Action completed.', tone: 'success', key: 1, at: 1 }} onDismiss={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toContain('Action completed.');
  });
});
