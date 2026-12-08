# Integration repair gate 2.0

## Result

partial. The room-code collision cause is fixed in an allowed source file, but the .NET verification runner is blocked by MSBuild named-pipe permissions. The activity sentence failure remains because `format.ts` is not an allowed file in any failing spec.

## Files

- `src/ForceSignal.Application/Matches/RoomCodes.cs`
- `project/specs/reports/integration-gate2-0.md`

## Tests

- Baseline command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts`
- Baseline summary: 1 failed, 2 passed; `has a sentence for every change the server announces` reports `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved` unexplained.
- Baseline command: `python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs`
- Baseline summary: no test summary; MSBuild failed to create a named pipe (`SocketException: Permission denied`).
- Final command: `python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs`
- Final summary: no test summary; same MSBuild named-pipe permission failure.
- Integration-reported `Test11_TwoThousandGamesHaveDistinctDerivedCodes`: not rerun successfully; fix is unverified.
- Integration-reported `has a sentence for every change the server announces`: fail at baseline; not rerun because its required source file is outside the allowed paths.

## Decisions

- `RoomCodes.FromId` previously chose word slots from the first four bytes of a GUID. Those bytes have only 256 possible values per slot and led to a collision in the 2,000-code test. It now hashes the full GUID with SHA-256 and derives the four slots from digest bytes.
- The queue’s file ownership table does not assign `src/ForceSignal.Web/src/lib/format.ts` to a spec, and no failing spec lists it under Allowed files. Per the integration repair boundary, the missing five event sentences were not added. Needed change: add sentences for `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved` in that formatter.

## Needs from others

- The owner or integration runner with permission to edit `src/ForceSignal.Web/src/lib/format.ts` should add activity sentences for the five server reasons above.
- Rerun `python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs` in an environment where MSBuild can create local named pipes to verify the SHA-256 slot derivation.

## Not verified

- The .NET room-code test did not run because the prescribed runner was blocked by the environment’s named-pipe permission error.
- The web baseline ran in Vitest’s node environment. No real browser or device behavior is covered by these failures.
