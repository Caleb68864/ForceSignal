# Spec 13 - Ground games: end the game (work package 1.8, server and API client)

Task: L13
Depends: 12
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/GroundConcludeTests.cs tests/ForceSignal.Api.Tests/GroundConcludeEndpointTests.cs src/ForceSignal.Web/src/lib/groundConcludeApi.test.ts
Requires: tests/ForceSignal.Application.Tests/GroundConcludeTests.cs tests/ForceSignal.Api.Tests/GroundConcludeEndpointTests.cs src/ForceSignal.Web/src/lib/groundConcludeApi.test.ts

## Goal

Ground games never end: `GroundCombatSession` has a turn phase and no end state, and "Leave Game" only forgets the game
on one device. Add an explicit end. Ending sets a conclusion on the game; afterwards every command is refused and the
snapshot says the game is concluded and by whom. **No winner is computed** (the rulebook decides). Persisted, so a restart
keeps it.

## Read

- `StarGruntGameService.cs` / `DirtsideGameService.cs`: `Command`, `CommandWithHeld`, `Held`, `Store`, `WriteSettings`,
  `ReadSettings`, `StoredSettings`, `ToSnapshot` and every public mutating method (all go through `Find` then `Store`).
- `GroundGameGuards.cs` (`Truncate`, caps), `GroundGameRecord.cs` (the optional `settings` field).
- Contracts: `StarGruntSnapshotDto` and `DirtsideSnapshotDto` (add one optional last parameter each).
- `src/ForceSignal.Web/src/types.ts` lines ~528-560 and ~814 (`GameHandle`, `StarGruntSnapshot`, `DirtsideSnapshot`).
- `tests/ForceSignal.Application.Tests/GroundGameHardeningTests.cs`, `StarGruntPersistenceTests.cs`,
  `DirtsidePersistenceTests.cs` (persistence and reload pattern), `GroundWireVocabularyTests.cs`.

## Allowed files

- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`, `DirtsideGameService.cs` (edit)
- `src/ForceSignal.Contracts/Ground/StarGruntContracts.cs`, `DirtsideContracts.cs` (edit)
- `src/ForceSignal.Api/Endpoints/GroundCombatEndpoints.cs` (edit: two routes)
- `src/ForceSignal.Web/src/types.ts` (edit: the `concluded` field on the two ground snapshot types only)
- `src/ForceSignal.Web/src/lib/starGruntApi.ts`, `dirtsideApi.ts` (edit: `endGame` in each)
- new tests: the three Verify files above
- `project/specs/reports/13.md`

Must not change: the engine modules, `GroundGameRecord.cs`, existing tests, the views.

## Behaviour

Contracts: `public sealed record GroundConcludedDto(DateTimeOffset ConcludedAt, string ConcludedBy);` (put it in
`StarGruntContracts.cs` if the Dirtside contracts already reference that file's namespace, otherwise in whichever
shared ground contracts file exists; one definition only). Both snapshot records gain a last parameter
`GroundConcludedDto? Concluded = null`. Request: `public sealed record EndGroundGameRequest(string? ConcludedBy = null);`.

Services: `EndGame(Guid gameId, EndGroundGameRequest request)` on both interfaces. Under the lock: `Find`; if already
concluded -> `InvalidOperationException("This game has already been ended.")`; set the conclusion
(`DateTimeOffset.UtcNow`, `GroundGameGuards.Truncate` of `ConcludedBy`, or "a device" when blank); `Store`; add one log
line to the game's log if the module exposes a way (otherwise skip and say so). The snapshot carries `Concluded`.
Every other mutating method (`AddUnit`, `RemoveUnit`, `ReplaceUnit`, `SetProfile`, and every turn command) first calls one
private `RequireOpen(held)` that throws `InvalidOperationException("This game was ended by {by}. Nothing more can be played.")`.
`GetSnapshot` still works. Persistence: add an optional `Concluded` to the engine's `StoredSettings` and make
`WriteSettings` write settings whenever a conclusion exists (today it writes `null` when nothing is entered; keep that
byte for byte for a game that is not concluded). Loading restores it.

Routes: `POST /api/stargrunt/games/{gameId}/end` and `POST /api/dirtside/games/{gameId}/end` (token required; body
`EndGroundGameRequest`; answer the snapshot).

Web: `types.ts` gets `concluded?: { concludedAt: string; concludedBy: string } | null` on `StarGruntSnapshot` and
`DirtsideSnapshot`. `endGame(game, concludedBy?)` in each api file posts `{ concludedBy }` to the route.

Worked example: StarGrunt game at turn 2; `POST .../end` with `{"concludedBy":"Blue's phone"}` -> 200, snapshot
`concluded.concludedBy == "Blue's phone"`; then `BeginActivation` -> 400 "This game was ended by Blue's phone"; a reload from
the store still says concluded; a second end -> 400.

## Tests (12)

Application, `GroundConcludeTests.cs`:

1. `Test01_EndingSetsTheConclusionOnTheSnapshot` (StarGrunt).
2. `Test02_EndingSetsTheConclusionOnTheSnapshotDirtside`.
3. `Test03_EveryCommandIsRefusedAfterTheEnd`: StarGrunt: `BeginTurn`, `AddUnit`, `RemoveUnit`, `SetProfile`, `EndTurn` each throw
   `InvalidOperationException` containing "was ended"; `GetSnapshot` works.
4. `Test04_EveryCommandIsRefusedAfterTheEndDirtside` (same for Dirtside: `BeginTurn`, `AddPlatoon`, `RemovePlatoon`,
   `SetProfile`, `EndTurn`).
5. `Test05_AConclusionSurvivesReloadStarGrunt` (a service over the same `MemoryStore`).
6. `Test06_AConclusionSurvivesReloadDirtside`.
7. `Test07_EndingTwiceIsRefused`.
8. `Test08_ABlankDeviceLabelBecomesADefaultAndALongOneIsTruncated`.
9. `Test09_NoWinnerIsComputed`: the snapshot has no field named winner/victor/result beyond `concluded` (assert on the
   serialised property names).
10. `Test10_AGameThatIsNotConcludedStoresExactlyWhatItDidBefore`: a game with no profile and no conclusion writes a row with
    no settings field (compare with a row written by the existing code path, i.e. assert `GroundGameRecord`'s settings
    element is absent).

Api, `GroundConcludeEndpointTests.cs`:

11. `Test11_EndRoutesNeedTheTokenAnswerTheSnapshotAndRefuseLaterCommands` (contract and endpoint: the JSON has
    `concluded.concludedAt` and `concluded.concludedBy`; the second call -> 400; a command after -> 400).

Web, `groundConcludeApi.test.ts`:

12. `test_12_end_game_posts_to_each_engine_with_the_token`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify runs pass; the complete Application and Api projects pass (the existing
  ground persistence tests unchanged).

## Not to do

No winner, no score, no victory condition. No view change (spec 27). Do not change the stored format version.
