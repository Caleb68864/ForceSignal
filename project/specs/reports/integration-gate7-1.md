## Result

partial — the supplied web failure remains. The required formatter change is outside the allowed files of every failing spec, so no compliant source repair is available.

## Files

- `project/specs/reports/integration-gate7-1.md`

## Tests

- Baseline command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` — `Test Files 1 failed (1); Tests 1 failed | 2 passed (3)`.
- Final command: not rerun because no source change was permitted; same failure remains.
- `test_NN`: not applicable; this integration repair has no numbered spec tests.
- Failing test: `the activity line > has a sentence for every change the server announces` — unexplained reasons: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, `ShipRemoved`.

## Decisions

- `activityText.test.ts` identifies the direct fix: add player-facing sentences for those five reasons in `src/ForceSignal.Web/src/lib/format.ts`.
- The integration-repair boundary allows edits only to source and test files named in the Allowed files of failing specs. The relevant event specs are 02, 03, 04 and 09; none lists `format.ts` or `activityText.test.ts`. The queue also binds the event reason names, so changing those names is not a safe workaround. I left both files unchanged.
- The test command above was the prescribed focused runner. The supplied .NET transcript reports all projects passing; it was not rerun.

## Needs from others

- An authorized owner must add sentences for the five reasons to `src/ForceSignal.Web/src/lib/format.ts`, then rerun `activityText.test.ts`.

## Not verified

- The web evidence is Vitest with mocked/in-process test behavior, not a real browser or device. The supplied .NET results are in-process. No browser or device verification was performed.
