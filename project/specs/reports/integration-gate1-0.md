## Result

partial — the route tests still fail after a focused repair; the route state and hash become inconsistent during the setup sub-route history transitions.

## Files

- `src/ForceSignal.Web/src/lib/useHashRoute.ts`
- `project/specs/reports/integration-gate1-0.md`

## Tests

- Command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/useHashRoute.test.tsx`
- Baseline summary from the supplied full-suite run: 3 web test files failed, 97 passed; 7 tests failed, 954 passed.
- Final summary: 1 test file failed; 4 tests failed, 8 passed.
- `test_25`: fail — path state updates, but the hash returns to `#/setup`.
- `test_26`: fail — `up()` from the editor leaves the path at the setup root.
- `test_27`: pass.
- `test_28`: fail — browser back does not restore the fleet route.
- `test_29`: pass.
- `test_30`: fail — deep-link `up()` leaves the hash at the setup root.

## Decisions

- `project/specs/README.md` assigns `useHashRoute.ts` and its tests to spec 47, so the source fix stayed there.
- Synchronously setting the React path after app navigation removed the initial wait failures, but did not resolve the history/hash inconsistency. No broader history rewrite was made without isolating the remaining cause.
- The failing test identities came from the focused rerun; the supplied full-suite excerpt only showed `test_26` and `test_30`.

## Needs from others

- None identified.

## Not verified

- The focused jsdom test run is mocked/in-process evidence only. No browser, screen reader, or device was used.
