## Result

partial — the supplied .NET failure did not reproduce on the focused rerun (Application: 629 passed, zero failures). The web failure reproduced and remains because the formatter and test files are not in the Allowed files of any spec whose tests fail. No source or test change was permitted by the integration repair boundary.

## Files

- `project/specs/reports/integration-gate6-0.md`

## Tests

- Supplied web suite: `Test Files 1 failed | 73 passed (74); Tests 1 failed | 726 passed (727)`. Failure: `activityText.test.ts > the activity line > has a sentence for every change the server announces`; unexplained reasons: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, `ShipRemoved`.
- Supplied .NET suite: Application `Failed: 1, Passed: 628, Total: 629`; failure: `GroundRoomCodeTests.Test11_TwoThousandGamesHaveDistinctDerivedCodes` (expected 2000, actual 1999). Other reported .NET projects passed.
- Focused rerun command: `python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs src/ForceSignal.Web/src/lib/activityText.test.ts` (run with the local MSBuild pipe permission required by the runner).
- Focused rerun summary: web `Test Files 1 failed (1); Tests 1 failed | 2 passed (3)` with the same activity reasons; Application `Failed: 0, Passed: 629, Total: 629`.
- Numbered tests: none; this integration repair has no numbered tests.

## Decisions

- The activity failure requires entries in `src/ForceSignal.Web/src/lib/format.ts`; its assertion is in `src/ForceSignal.Web/src/lib/activityText.test.ts`. Neither file is listed in the Allowed files of specs 02, 03, 04, or 09, which introduced the event reasons. The repair instruction limits edits to files allowed by failing specs, so I left both untouched.
- `GroundRoomCodeTests.Test11_TwoThousandGamesHaveDistinctDerivedCodes` passed on the focused rerun, indicating the supplied collision was intermittent. `RoomCodes.FromId` maps four hash bytes into four 64-word slots, so collisions are possible across separately created services; adding a collision registry or extra code component would change the derived-code contract from spec 29. No change was made under this repair's narrow scope.
- The real source locations are `src/ForceSignal.Web/src/lib/format.ts` (`activitySentences`) and `src/ForceSignal.Application/Matches/RoomCodes.cs` (`FromId`); the supplied web trace identifies the assertion in `activityText.test.ts:43`.

## Needs from others

- An authorized owner needs to add player-facing sentences for the five event reasons in `format.ts` and run `activityText.test.ts`.
- If the room-code uniqueness test fails again, spec 29's derived-code contract needs an explicit resolution for collisions across independent services.

## Not verified

- No real browser or device verification was performed. Web evidence is Vitest with mocked APIs; .NET evidence is in-process. The complete suites were not rerun during this repair.
