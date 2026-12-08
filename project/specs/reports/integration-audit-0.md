# Integration audit 0

## Result

complete

## Files

- `src/ForceSignal.Web/src/main.screens.test.tsx`
- `project/specs/reports/integration-audit-0.md`

## Tests

- Baseline command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.screens.test.tsx`
- Baseline summary: `Test Files 1 passed (1); Tests 8 passed (8)`.
- Final command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.screens.test.tsx`
- Final summary: `Test Files 1 passed (1); Tests 8 passed (8)`.
- `test_03_an_active_phase_is_the_play_screen_and_battle_over_is_debrief`: pass.

## Decisions

- The failure was a timing assumption in `test_03`: React had rendered the new `play` screen before the route hook's effect replaced `#/setup` with `#/play`. I made the hash assertion wait for the route update, matching the existing `test_02` pattern; the test still verifies the same screen-to-route behavior.
- The reported failing test was in spec 42's owned `main.screens.test.tsx`; no other file ownership needed interpretation.

## Needs from others

none

## Not verified

- Verification used jsdom with mocked API and SignalR calls. No real browser behavior was tested.
