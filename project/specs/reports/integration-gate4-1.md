## Result

partial — no compliant source or test edit is available under the integration repair's file ownership boundary. The web failure remains: the activity line has no dedicated sentences for five server event reasons. The .NET suite passed in the supplied output.

## Files

- `project/specs/reports/integration-gate4-1.md`

## Tests

- Supplied web run: `Test Files 1 failed | 73 passed (74); Tests 1 failed | 726 passed (727)`. Failing test: `activityText.test.ts > the activity line > has a sentence for every change the server announces`.
- Supplied .NET run: all listed projects passed: Domain 94, GroundCombat 124, FullThrust 166, Dirtside 336, StarGrunt 320, Application 622, Infrastructure 14, Api 164.
- Not rerun: the focused activity test, because the only correct implementation location is outside the permitted source/test files.
- No numbered tests apply to this integration repair.

## Decisions

- The five unexplained reasons are `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`.
- `project/specs/README.md` binds these reason names. Changing the server event names would break that contract.
- The required player-facing sentences belong in `src/ForceSignal.Web/src/lib/format.ts` (`activitySentences`, line 43); the assertion is in `src/ForceSignal.Web/src/lib/activityText.test.ts` (line 43). Neither file is listed under Allowed files for any relevant failing spec (02, 03, 04, or 09), so this repair cannot legally add the missing entries. Existing integration gate reports documented the same ownership boundary.

## Needs from others

- An authorized owner must add sentences for the five reasons in `format.ts` and run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts`.

## Not verified

- The supplied tests are mocked or in-process evidence. No real browser or device was used. The supplied .NET run passed; the web suite remains failing as stated above.
