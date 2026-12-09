## Result

partial — the integration gate remains failing. The supplied failure excerpt is still reproducible in `main.shell.test.tsx` (`test_12_public_display_hides_the_header_extras_and_has_an_exit`). The wider focused rerun also shows stale whole-app test assumptions in the Phase 4 screens. No source defect was established that could be fixed safely from this run.

## Files

- `project/specs/p4/reports/integration-gate6-1.md` (created)

## Tests

- Supplied baseline: `Test Files 4 failed | 100 passed (104); Tests 25 failed | 987 passed (1012)`; .NET suite passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx` — `Test Files 4 failed | 8 passed (12); Tests 25 failed | 129 passed (154)`; TypeScript and eslint passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx` — `Test Files 3 failed (3); Tests 15 failed | 21 passed (36)`.
- Failed tests from focused rerun:
  - `main.cardPhase.test.tsx`: `test_01`–`test_06`, `test_08`, `test_10`, `test_11`, `test_12` failed; active tab and ship-selection assertions still target behavior from the former play workspace.
  - `main.reopenSetup.test.tsx`: `test_02`, `test_03`, `test_09`, `test_10`, `test_11` failed; checks refer to retired in-screen profile controls or stale realtime notice text.
  - `main.removeShip.test.tsx`: `test_02`, `test_12` failed; both expect a ship card without selecting the Ships tab.
  - `main.shell.test.tsx`: `test_01`, `test_05`–`test_10`, `test_12` failed. `test_12` is the supplied Public Display failure.
- No tests were changed, skipped, weakened or deleted.

## Decisions

- The integration repair constraint permits edits only to sources and tests owned by failing specs. Although those files are listed under spec 76, this run did not establish a minimal safe repair that preserves the old tests' intent; no speculative production changes were made.
- The failure DOM shows the new Orders/Fire tabs and Ships tab markup, consistent with Phase 4's layout. Existing tests still query the previous workspace, so a proper repair needs deliberate per-test migration and a clean rerun rather than changing production behavior to recreate retired controls.
- The focused test command completed with TypeScript and whole-project eslint clean.

## Needs from others

- Retarget the failing whole-app assertions in `main.cardPhase.test.tsx`, `main.reopenSetup.test.tsx`, `main.removeShip.test.tsx`, and `main.shell.test.tsx` to the Phase 4 tab/menu flow, preserving their underlying behavior checks.
- Investigate why `test_12_public_display_hides_the_header_extras_and_has_an_exit` does not observe the header's `Exit Public Display` control after selecting Public Display.

## Not verified

- No complete web suite rerun after a repair, because no repair was made.
- .NET results are from the supplied run. No real browser or device behavior was verified; web test evidence uses jsdom and mocked API calls.
