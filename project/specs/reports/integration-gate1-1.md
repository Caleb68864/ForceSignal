## Result

partial — the supplied integration failure is not reproducible in the route tests now. No source change was needed for the reported `useHashRoute` failures; the other four failures are not identified in the supplied excerpt, so their causes cannot be attributed or repaired from that evidence.

## Files

- `project/specs/reports/integration-gate1-1.md`

## Tests

- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/useHashRoute.test.tsx` — 1 test file passed; 12 tests passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/screen.test.ts src/ForceSignal.Web/src/lib/useHashRoute.test.tsx` — 2 test files passed; 26 tests passed.
- The supplied full-suite summary was 3 web test files failed, 97 passed; 6 tests failed, 955 passed. The excerpt names only two failing route tests (`test_28` and `test_30`); it does not identify the other four failures.

## Decisions

- `project/specs/README.md` assigns `useHashRoute.ts` and its tests to spec 47, and spec 47 allows both files. The hook already implements the required history depth behavior. Both the focused hook run and the route library run pass, so I made no source or test edits.
- The full-suite report does not provide the other failing test identifiers or messages. I did not infer their causes or expand the repair to unverified files.

## Needs from others

- Provide the names and failure details for the remaining four tests if they persist in a fresh full-suite run.

## Not verified

- No full-suite rerun was performed. Focused route tests are in-process jsdom evidence; no real browser or device was used.
