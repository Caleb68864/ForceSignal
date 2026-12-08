# Spec 14 - Ground games: a short room code from the Full Thrust generator (work package 1.9, decision D5, server and API client)

Task: L14
Depends: 13
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs tests/ForceSignal.Api.Tests/GroundRoomCodeEndpointTests.cs src/ForceSignal.Web/src/lib/groundRoomCodeApi.test.ts tests/ForceSignal.Application.Tests/JoinCodeTypingTests.cs
Requires: tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs tests/ForceSignal.Api.Tests/GroundRoomCodeEndpointTests.cs src/ForceSignal.Web/src/lib/groundRoomCodeApi.test.ts src/ForceSignal.Application/Matches/RoomCodes.cs

## Goal (decision D5)

A ground game is opened on a second phone by pasting `<guid>:<64 hex characters>`. Full Thrust uses a four-word room
code. Give ground games the same kind of code. The owner accepted the trade (a four-word code is a weaker credential
than 256 random bits, which Full Thrust already accepts for a table-side tool). The long code keeps working.

Each ground game gets a join code at creation. `POST /api/{engine}/games/join { joinCode }` returns the game id and its
token, under the `RoomCodeLookup` rate limit, so a phone with the code opens the game. The snapshot carries the code so
the screen can show it.

## Read

- `InMemoryMatchService.cs`: `JoinCodeWords`, `JoinCodeWordSlots`, `CreateJoinCode` (~line 1960-2030) and
  `InMemoryMatchService.Restore.cs` `NormalizeJoinCode` (read it; do **not** edit that file, copy the idea).
- `StarGruntGameService.cs` / `DirtsideGameService.cs`: `CreateGame`, the load loop in the constructor (~line 150-185),
  `EvictIdleGames`, `Held`, `StoredSettings`, `WriteSettings`/`ReadSettings`, `ToSnapshot`.
- `GroundCombatEndpoints.cs` create routes and `RateLimitPolicies.cs` (`RoomCodeLookup`: 20 a minute per address);
  how `MatchEndpoints.cs` applies it (`/api/matches/join`, ~line 64).
- `tests/ForceSignal.Api.Tests/MatchHubSurfaceTests.cs` or `ApiHardeningTests.cs` for how the existing rate-limit test
  for the match join route is written (mirror it).

## Allowed files

- `src/ForceSignal.Application/Matches/RoomCodes.cs` (new)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: `CreateJoinCode` delegates to `RoomCodes`; move
  `JoinCodeWords` and the slot count into `RoomCodes`; nothing else)
- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`, `DirtsideGameService.cs` (edit)
- `src/ForceSignal.Contracts/Ground/StarGruntContracts.cs`, `DirtsideContracts.cs` (edit)
- `src/ForceSignal.Api/Endpoints/GroundCombatEndpoints.cs` (edit: two join routes)
- `src/ForceSignal.Web/src/types.ts` (edit: `joinCode?: string | null` on the two ground snapshot types)
- `src/ForceSignal.Web/src/lib/starGruntApi.ts`, `dirtsideApi.ts` (edit: `joinByCode`)
- new tests: the three new Verify files
- `project/specs/reports/14.md`

Must not change: `InMemoryMatchService.Restore.cs`, existing tests (`JoinCodeTypingTests.cs` must still pass: it is in the
Verify list because the move touches the generator), `GroundGameRecord.cs`, the views, `GroundShare.tsx`.

## Behaviour

1. `public static class RoomCodes` in `ForceSignal.Application.Matches`: `public static string Create(Func<string, bool> isTaken)`
   is the body of today's `CreateJoinCode` (same word list, four words, 64 attempts, then the suffixed fallback, then the
   same final exception) with `_joinCodes.ContainsKey` replaced by `isTaken`; and `public static string Normalize(string? code)`
   with the same behaviour as `NormalizeJoinCode` (upper case, separators ` -_.,/:;` and whitespace all mean one dash). The match
   service's `CreateJoinCode()` becomes `=> RoomCodes.Create(code => _joinCodes.ContainsKey(code));`. A pure move.
2. Contracts: `public sealed record JoinGroundGameRequest(string JoinCode);` and
   `public sealed record GroundGameJoinedResponse(Guid GameId, string Token);` (one definition, shared). Both snapshot records
   gain a last parameter `string? JoinCode = null` (after the `Concluded` parameter spec 13 added).
3. Each ground service keeps `Dictionary<string, Guid> _joinCodes` (comparer `StringComparer.OrdinalIgnoreCase`). `CreateGame`
   gives the new game `RoomCodes.Create(_joinCodes.ContainsKey)` inside the lock and indexes it. The code is stored in the
   row's optional settings (add `JoinCode` to `StoredSettings`; make `WriteSettings` write settings when there is a code, which
   is always for new games). Loading a stored game restores its code; a stored game with **no** code gets a fresh one at load,
   and it is written the next time the game is stored. Eviction removes the code from the index.
4. `JoinByCode(string joinCode)` on both interfaces returns `GroundGameJoinedResponse`: normalise with `RoomCodes.Normalize`,
   look up; unknown or blank -> `NotFoundException("That room code does not open a game on this server.")`; found -> the game's
   id and token; `Find` it so it counts as activity. It must not reveal whether a code is "close".
5. Routes: `POST /api/stargrunt/games/join` and `POST /api/dirtside/games/join` with `.RequireRateLimiting(RateLimitPolicies.RoomCodeLookup)`
   and **no** game token. Register them so they cannot be shadowed by `/{gameId:guid}` routes (they are `POST`, the guid routes are
   `GET` or have more segments; confirm in a test).
6. `ToSnapshot` fills `JoinCode`.
7. Web: `joinByCode(code)` in `starGruntApi.ts` and `dirtsideApi.ts` posts `{ joinCode }` and returns `GameHandle`
   (`{ gameId, token }`, the response's shape). `types.ts` field as above.

Worked example: create a Dirtside game -> snapshot `joinCode` like `COBALT-RAVEN-NOVA-IRON`; `POST /api/dirtside/games/join`
with `{"joinCode":"cobalt raven nova iron"}` -> `{ gameId, token }`; the 21st lookup inside a minute from one address -> 429.

## Tests (12)

Application, `GroundRoomCodeTests.cs`:

1. `Test01_RoomCodesCreateGivesFourWordsAndSkipsTakenCodes` (pass an `isTaken` that rejects the first candidate; the result is
   different and has four dash-separated words from the list).
2. `Test02_RoomCodesNormalizeMatchesTheMatchServiceTypingRules` (same inputs as `JoinCodeTypingTests`: spaces, dots, case).
3. `Test03_AStarGruntGameGetsACodeThatOpensIt` and 4. `Test04_ADirtsideGameGetsACodeThatOpensIt` (create, then `JoinByCode` returns
   the same id and token; snapshot carries the code).
5. `Test05_AnUnknownCodeIsNotFoundAndSoIsABlankOne` (both engines).
6. `Test06_TwoGamesGetDifferentCodes`.
7. `Test07_ACodeSurvivesReloadAndAnOldRowWithoutOneGetsOne`: a row written with no code (use `GroundGameRecord`'s wrapper through
   the store as the persistence tests do) loads with a fresh code.
8. `Test08_AJoinCodeIsCaseAndSeparatorInsensitive` (lower case with spaces opens the game; a code with one word wrong does not).
9. `Test09_TheLongCodeRoutesStillWork`: `RequireToken` with the token still passes (nothing about the token changed).

Api, `GroundRoomCodeEndpointTests.cs`:

10. `Test10_JoinByCodeReturnsTheHandleForBothEngines` (contract test: JSON names `gameId` and `token`; the snapshot JSON has
    `joinCode`; a wrong code -> 404 problem).
11. `Test11_JoinByCodeIsRateLimited`: 21 lookups in a window -> the last is 429 (mirror the match join test; if the existing
    one configures a smaller budget through configuration, use the same).

Web, `groundRoomCodeApi.test.ts`:

12. `test_12_join_by_code_posts_the_code_to_each_engine_and_returns_a_handle`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify runs pass (including `JoinCodeTypingTests.cs`); the complete Application and Api
  projects pass.

## Not to do

No view or `GroundShare.tsx` change (spec 27). Do not remove the long code. Do not edit `InMemoryMatchService.Restore.cs`.

## Amendment (2026-12-07, after spec 29)

The join code is **derived** from the game id with `RoomCodes.FromId` (spec 29) and is never written to the row's
`settings`; a blank game stores no settings at all (`GroundConcludeTests.Test10`,
`StarGruntRulesProfileTests.AGameWithNoTableWritesTheRowItAlwaysWrote`). If this spec is retried, keep spec 29's
approach.
