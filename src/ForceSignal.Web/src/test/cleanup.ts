import { act, cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

if (typeof document !== 'undefined') {
  // findBy/waitFor give up after one second by default. The app loads its screens as lazy chunks, so
  // on a loaded CI runner or dev machine a screen can take longer than that to appear, and the test
  // failed with "Unable to find" although nothing was wrong. A wait that succeeds still returns the
  // moment the element is there; this only moves the point at which a real absence is reported.
  configure({ asyncUtilTimeout: 8000 });
  afterEach(async () => {
    // Let already queued updates settle in this test before removing its rendered trees.
    await act(async () => {});
    cleanup();
  });
}
