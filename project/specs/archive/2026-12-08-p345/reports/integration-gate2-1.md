## Result

complete — the reported web failures were stale whole-app tests that still targeted the replaced setup body. Their intent now follows the setup board and sheets, and the owned test set passes.

## Files

- `src/ForceSignal.Web/src/main.test.tsx`
- `src/ForceSignal.Web/src/main.removeShip.test.tsx`
- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx`
- `src/ForceSignal.Web/src/main.shell.test.tsx`
- `project/specs/reports/integration-gate2-1.md`

## Tests

- Baseline (provided full-suite run): 4 web files failed; 24 tests failed and 961 passed. The supplied excerpt ended with `test_12_duplicate_is_still_offered_only_in_fleet_setup` and `says what happened, from the log, rather than "A weapon fired."`.
- Baseline identification command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx` — identified failures in `main.test.tsx`, `main.removeShip.test.tsx`, `main.reopenSetup.test.tsx`, and `main.shell.test.tsx`.
- Final command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx` — `Test Files 12 passed (12); Tests 154 passed (154)`. TypeScript and whole-project ESLint passed.
- The same command had one transient failure in `main.cardPhase.test.tsx` test 08; isolated rerun `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.cardPhase.test.tsx` passed all 12 tests, and the final complete owned-file rerun passed.
- `main.shell.test.tsx`: setup mounting now waits for the board; test 10 checks the Rules numbers and Table and points cards.
- `main.reopenSetup.test.tsx`: setup mounting waits for the board; test 12 opens Your force before checking Duplicate, and still verifies Duplicate is absent after setup.
- `main.removeShip.test.tsx`: setup removal, fleet options, and rename assertions now operate through the Your force sheet and Fleet options; play-phase absence assertions stay on the play screen.
- `main.test.tsx`: new fleet, table refusal, and guest setup interactions use the corresponding setup sheets. The refusal assertion scopes to the action banner when both the sheet and banner expose the same alert. The activity test now refreshes into Firing when the push arrives.

## Decisions

- Applied spec 56's migration rule to the named legacy whole-app tests: assertions keep their intent while navigation goes through the board and sheets.
- The real setup transition in the shell helpers was `SetupScreen` rendering from the current `FleetSetup` snapshot, rather than the old `Match console` / ship-card body used by the tests. Waits now target the board or the sheet appropriate to the assertion.
- Used the exact card labels and guest copy from `project/specs/README.md`. The guest RulesProfileEditor notice is inside a longer paragraph, so the whole-app test matches that sentence as a substring; the component-level tests continue to check its exact copy.
- The first full owned-file rerun showed one card-phase test failure; the isolated and subsequent full reruns passed without changing that test.

## Needs from others

none

## Not verified

The evidence is Vitest with jsdom and mocked API/SignalR calls. No real browser, screen-reader, device, or two-phone behavior was exercised.
