## Result

partial — the web failure still requires a source edit outside the integration repair's ownership boundary. No source or test file was changed.

## Files

- `project/specs/reports/integration-gate4-0.md`

## Tests

- Supplied baseline: web `Test Files 1 failed | 73 passed (74); Tests 1 failed | 726 passed (727)`. The failure is `activityText.test.ts > the activity line > has a sentence for every change the server announces`.
- Supplied .NET baseline: all projects passed; the supplied summary lines include 94 Domain, 166 FullThrust, 124 GroundCombat, 336 Dirtside, 320 StarGrunt, 622 Application, 14 Infrastructure and 164 Api tests.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` — `Test Files 1 failed (1); Tests 1 failed | 2 passed (3)`. Unexplained reasons: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, `ShipRemoved`.
- No numbered tests apply to this integration repair.

## Decisions

- Followed the repair boundary: edits are limited to source and test files named under Allowed files of failing specs. The shared ownership table does not assign `src/ForceSignal.Web/src/lib/format.ts`, and the specs introducing these event reasons (02, 03, 04 and 09) do not allow it. `activityText.test.ts` is likewise not allowed by those specs. The missing text belongs in `activitySentences` in `format.ts`, but editing it here would violate the explicit boundary.
- The five event names are binding names in `project/specs/README.md`; renaming server events would violate the shared design.
- Actual failing assertion is `src/ForceSignal.Web/src/lib/activityText.test.ts:43`; the formatter is `src/ForceSignal.Web/src/lib/format.ts:43`.

## Needs from others

- An authorized owner needs to add player-facing sentences in `format.ts` for `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`, then rerun the activity text test.

## Not verified

- The supplied .NET suite passed, but this repair did not rerun it because the only reported failure is the web activity sentence test. The focused web test ran in the repository harness; no real browser or device was used.
