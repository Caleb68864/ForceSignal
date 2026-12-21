## Result

complete — the reported `test_04_the_screen_follows_the_server` failure is fixed.

## Files

- `src/ForceSignal.Web/src/main.tsx`
- `project/specs/reports/integration-audit-0.md`

## Tests

- Baseline command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.screens.test.tsx` — 1 test file passed except `test_04_the_screen_follows_the_server`; 7 passed, 1 failed. It expected `#/play` but received `#/setup`.
- Final command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.screens.test.tsx` — 1 test file passed; 8 passed, 0 failed. This final command was run twice after the change.
- `test_04_the_screen_follows_the_server`: pass.
- Other tests in `main.screens.test.tsx`: pass (7/7).

## Decisions

- On a server-driven screen transition, replace the current hash with the new screen root in a layout effect. This ensures the URL is current before the newly selected screen can be observed. The underlying issue was that `useHashRoute` performs hash normalization in a passive effect, leaving a brief interval where the new screen rendered with the previous screen's hash.
- The implementation location is `App` in `main.tsx`; no change to the route library or failing test was needed. `main.tsx` is allowed by Spec 55, one of the specs owning this failing test path.

## Needs from others

none

## Not verified

The web component and app tests use mocked API/realtime calls in jsdom. No real browser or device behavior was verified. The .NET projects passed in the supplied run and were not rerun; this repair changes only web code.
