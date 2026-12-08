# Integration gate 1-0

## Result

Partial. The reported web failure remains. The focused run confirms `activityText.test.ts > the activity line > has a sentence for every change the server announces` fails because `describeActivity` has no sentences for `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, or `ShipRemoved`.

## Files

- `project/specs/reports/integration-gate1-0.md`

## Tests

- Command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts`
- Result: **1 test file failed; 1 test failed, 2 passed (3 total)**. TypeScript and lint passed before Vitest.
- The supplied full web run reports **1 test failed, 726 passed (727 total)**, the same activity sentence test.
- The supplied .NET solution run passes all listed test projects.

## Decisions

- Did not edit `format.ts`: it is not an Allowed file in any spec whose tests fail, as required by this integration repair's file ownership rule.
- Did not rename the five server reasons to existing reasons: the queue's binding names require the specific reasons `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`.

## Needs from others

- The owner authorized to edit `src/ForceSignal.Web/src/lib/format.ts` should add player-facing sentences for the five reasons above.

## Not verified

- No browser or device checks were run. The focused component/lib test uses Vitest; the supplied .NET results are in-process test evidence.
