## Result

partial — the reported full web-suite failure passed in the full-suite rerun, but `test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving` still failed intermittently in a focused rerun. The cleanup added below did not make the focused result reliable.

## Files

- `src/ForceSignal.Web/src/main.shell.test.tsx`
- `project/specs/reports/integration-gate2-1.md`

## Tests

- Baseline command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.shell.test.tsx`
- Baseline summary: `Test Files 1 passed (1); Tests 12 passed (12)`.
- Baseline full web run command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src`; summary: `Test Files 1 failed | 143 passed (144); Tests 1 failed | 1360 passed (1361)`. Failure: `main.shell.test.tsx > application shell > test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving`.
- Final full web run command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src`; summary: `Test Files 144 passed (144); Tests 1361 passed (1361)`.
- Final focused command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.shell.test.tsx`; one run passed (`12 passed`), one run failed (test 09; `11 passed, 1 failed`), and a subsequent run passed (`12 passed`). TypeScript and eslint passed on each run.
- `test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving`: intermittent; failed once in the full baseline and once in a focused final run, passed in the full final run and two focused runs.

## Decisions

- Read the README Content Policy and `project/specs/README-cleanup.md`. There is no root `project/specs/README.md` in this checkout, so the cleanup README is the shared design reference.
- The failing test is in `main.shell.test.tsx`, which spec 111 explicitly permits changes to where removal makes an assertion false; spec 111 also covers this test file. The production back action still routes to `leaveSession`, which asks `window.confirm` before clearing the session. The test file had confirmation spies without cleanup. Added `vi.restoreAllMocks()` to its existing `afterEach` as the smallest test isolation change.
- Code location differed from no spec anchor: `main.tsx:1292` selects `leaveSession` for a Full Thrust screen; `main.tsx:1259` calls `window.confirm` then clears the session. No production behavior change was indicated by inspection.

## Needs from others

- none identified.

## Not verified

- Component tests use jsdom with mocked API calls and an in-process SignalR mock. This is mocked evidence; no real browser, screen-reader, device, or two-phone result is claimed.
- Playwright tests are written, not run.
