## Result

complete

The intermittent unmount assertion now waits until the status effect has reported the loaded game before checking that unmounting does not report `null`.

## Files

- `src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx`
- `project/specs/reports/integration-gate1-0.md`

## Tests

- Baseline: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx` — `Test Files 1 passed (1); Tests 8 passed (8)`; the reported failure was intermittent.
- Final: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx` — `Test Files 1 passed (1); Tests 8 passed (8)`.
- `test_07_unmounting_does_not_report_null`: pass; waits for the loaded status callback before capturing the status and unmounting.

## Decisions

- Kept the existing component behavior and test intent. The “Reopened” notice and the status effect are separate updates, so the notice alone did not guarantee that `onStatus` had run.
- The failing test and `StarGruntView.tsx` are owned by archived Phase 2 spec 41. The spec permits the test file and names that behavior. The fix stays in that test and waits for the expected callback before making the existing unmount assertion.

## Needs from others

none

## Not verified

- The focused component test runs in jsdom with mocked API calls. No real browser or device behavior was checked.
- The full suite was not rerun; the requested failing test passed through TypeScript, eslint, and Vitest in the focused runner.
