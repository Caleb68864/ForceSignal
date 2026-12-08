# Spec 31 - Repair: the last two complete-suite failures

Task: L31
Depends: 10, 29, 30
Locks: dotnet, web
Verify: tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs src/ForceSignal.Web/src/lib/activityText.test.ts

## Goal

The complete suite (`python3 project/specs/run-tests.py`) has exactly two failures left.

1. `GroundRoomCodeTests.Test11_TwoThousandGamesHaveDistinctDerivedCodes` (added by spec 29) creates 2,000 games across
   **ten separate** `StarGruntGameService` instances and expects 2,000 distinct codes. The collision retry only
   guarantees uniqueness inside one service (the lookup that matters), so codes from different instances can collide
   by chance. The test is wrong, not the code: rewrite it to create all 2,000 games on **one** service and assert
   2,000 distinct codes. Keep its name. If it still fails on one service, the retry is broken: fix
   `StarGruntGameService` / `DirtsideGameService` / `RoomCodes`, not the test.
2. `activityText.test.ts` "has a sentence for every change the server announces" fails because the server now
   announces `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened` and `ShipRemoved` (specs 02, 03, 04,
   09) and `describeActivity` in `src/ForceSignal.Web/src/lib/format.ts` has no sentence for them. Add one plain
   sentence each, in the style of the existing ones (who did what, using the payload's names where the existing
   cases do). Do not change the test.

## Allowed files

- `tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs` (Test11 only)
- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`, `DirtsideGameService.cs`,
  `src/ForceSignal.Application/Matches/RoomCodes.cs` (only if item 1 still fails on one service)
- `src/ForceSignal.Web/src/lib/format.ts`
- `src/ForceSignal.Web/src/lib/format.test.ts` (add one test per new sentence)
- `project/specs/reports/31.md`

## Done when

Both Verify files pass and `python3 project/specs/run-tests.py` passes with no failures.
