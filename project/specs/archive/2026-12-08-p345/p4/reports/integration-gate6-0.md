## Result

partial — the integration gate is still failing. The supplied full-suite result had 4 failed files and 20 failed tests. I reran the web suite; it reproduced those failures. I began retargeting tests to Phase 4's screens, but the focused rerun still had failures, so the gate is not repaired.

## Files

- `src/ForceSignal.Web/src/main.shell.test.tsx`
- `src/ForceSignal.Web/src/main.removeShip.test.tsx`
- `src/ForceSignal.Web/src/main.cardPhase.test.tsx`
- `project/specs/p4/reports/integration-gate6-0.md`

## Tests

- Supplied baseline: `Test Files 4 failed | 100 passed (104); Tests 20 failed | 992 passed (1012)`; .NET suite passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src`: reproduced failures in `main.cardPhase.test.tsx` (12), `main.reopenSetup.test.tsx` (5), `main.removeShip.test.tsx` (2), and `main.shell.test.tsx` (1). The run was before the test edits below.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx`: TypeScript/lint passed; Vitest reported `4 failed (4); 27 failed | 21 passed (48)`. The Fire tab's label overlaps the firing console's Fire button; the subsequent query adjustment in `main.cardPhase.test.tsx` was not rerun.
- `test_01`–`test_12` (card phase): not verified after the last query adjustment; the preceding focused run failed all 12 while awaiting a unique Fire tab query.
- `main.shell.test.tsx`: not fixed; focused run had 8 failures. Initial change only removed an invalid assumption that every screen displays a ship name.
- `main.reopenSetup.test.tsx`: not fixed; focused run had 5 failures, including missing old play-card profile editor/lock text.
- `main.removeShip.test.tsx`: test 02 was retargeted to Ships tab; the focused run still had test 02 and test 12 fail.

## Decisions

- Used the Phase 4 tab and screen markup as the target for the old card-phase checks. A firing ship selection is now queried through `.fire-ship-picker`; bottom-tab selection is queried through `.play-tabs`.
- Changed the shell mount helper to wait for the app header, since the debrief screen does not render ship cards.
- Added the Ships tab before checking for ship cards after setup, where the prior test queried an unmounted card.
- The supplied failure excerpt was from `main.shell.test.tsx`; a full rerun identified the other three failed files. Its output differed from the excerpt only in the resulting mounted screen content, not in the failure class.

## Needs from others

- Retarget `main.shell.test.tsx` assertions to the header/menu route behavior and investigate its 8 focused failures.
- Resolve whether the profile editor/lock checks in `main.reopenSetup.test.tsx` still have an equivalent in the Phase 4 play flow; its 5 focused failures include features only present in the old workspace.
- Finish retargeting the `main.cardPhase.test.tsx` queries and rerun it; the last adjustment has no test evidence.
- Recheck `main.removeShip.test.tsx` tests 02 and 12 after the test changes.

## Not verified

- No real browser or device behavior was verified. The component and whole-app tests use jsdom and mocked API calls.
- The complete web suite has not been rerun after edits; .NET was not rerun.
