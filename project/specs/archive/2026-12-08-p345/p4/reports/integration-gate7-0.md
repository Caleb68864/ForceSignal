## Result

Repaired the reproduced integration failures. The failing whole app tests queried the old workspace or ran before the loaded snapshot had synchronized the route. The shell tests now wait for the correct route, and setup/play assertions follow the Phase 4 tabs and screens.

## Files

- `src/ForceSignal.Web/src/main.shell.test.tsx`
- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx`
- `src/ForceSignal.Web/src/main.removeShip.test.tsx`
- `project/specs/p4/reports/integration-gate7-0.md`

## Tests

- Supplied baseline: `Test Files 3 failed | 101 passed (104); Tests 15 failed | 997 passed (1012)`; all reported .NET projects passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx` — `Test Files 3 failed | 1 passed (4); Tests 15 failed | 33 passed (48)` before the edits. `main.cardPhase.test.tsx` passed unchanged.
- Final: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx` — `Test Files 3 passed (3); Tests 36 passed (36)`. TypeScript and ESLint passed.
- `main.shell.test.tsx`: `test_01` passed after waiting for the route expected for setup, play, or debrief; `test_05`–`test_10` and `test_12` passed after the session route was ready.
- `main.reopenSetup.test.tsx`: `test_02`, `test_03`, `test_09`–`test_11` passed. The lock test now checks that Back to Setup is present before locking and absent from the menu after the updated snapshot; the editor checks now cover its availability during Fleet Setup and absence during play.
- `main.removeShip.test.tsx`: `test_02` and `test_12` passed after navigating to the Ships tab before querying ship cards in play.
- `main.cardPhase.test.tsx`: all tests passed unchanged in the focused run.

## Decisions

- The active route after restoring a session is asynchronous. The shell test helper waits for `#/setup`, `#/play`, or `#/debrief` according to the fixture instead of treating the header mount as proof that the snapshot rendered.
- Specs 75 and 76 own the affected tests. No source fix was needed. Assertions now use the current play tabs and available phase behaviors.
- Ship-card assertions in play select the Ships tab, as the Phase 4 shell requires.

## Needs from others

None.

## Not verified

The component and whole-app evidence is from Vitest in jsdom with mocked API and SignalR calls. No real browser, server, or device was used. The .NET pass status is from the supplied integration output; no .NET command was run.
