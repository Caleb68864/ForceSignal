## Result

partial — the remaining web failure cannot be repaired within the integration repair's file ownership limit. `activityText.test.ts` requires a distinct sentence for five server event names, but neither `format.ts` nor the test is listed in the Allowed files of the specs whose server changes introduced those names. No source or test change was permitted. The supplied .NET suite passes.

## Files

- `project/specs/reports/integration-gate3-0.md`

## Tests

- Supplied full web run: 1 failed, 73 passed (74); 1 failed, 726 passed (727). Failure: `activityText.test.ts > the activity line > has a sentence for every change the server announces`.
- Focused command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` — `Test Files 1 failed (1); Tests 1 failed | 2 passed (3)`.
- Supplied .NET run: all reported projects passed, including Application.Tests (622) and Api.Tests (164).
- The five unexplained reasons are `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`.
- Numbered tests: none; this is an integration repair.

## Decisions

- Specs 02, 03, 04, and 09 introduced the server event reasons, but their Allowed files do not include `src/ForceSignal.Web/src/lib/format.ts` or `src/ForceSignal.Web/src/lib/activityText.test.ts`. Spec 01 does not own either file. The integration repair allows changes only to source and test files named in the Allowed files of failing specs, so changing either file would violate its boundary.
- The actual missing player-facing sentences belong in `activitySentences` in `format.ts`; changing server reason names would conflict with the binding names in `project/specs/README.md`.

## Needs from others

- An owner with permission to edit `src/ForceSignal.Web/src/lib/format.ts` should add distinct sentences for the five reasons above, then run the focused activity text test.

## Not verified

- The focused web test runs Vitest in Node; no browser, screen-reader, or device behavior was tested. The supplied .NET tests are in-process or use in-memory test hosts; no external service behavior was verified.
