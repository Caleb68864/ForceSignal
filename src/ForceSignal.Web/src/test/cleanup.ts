import { act, cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

if (typeof document !== 'undefined') {
  afterEach(async () => {
    // Let already queued updates settle in this test before removing its rendered trees.
    await act(async () => {});
    cleanup();
  });
}
