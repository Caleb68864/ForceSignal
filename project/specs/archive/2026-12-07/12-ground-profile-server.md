# Spec 12 - Ground games: enter or change the numbers after the game exists, while it is at turn 0 (work package 1.7, server and API client)

Task: L12
Depends: 11
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/GroundProfileAfterCreateTests.cs tests/ForceSignal.Api.Tests/GroundProfileEndpointTests.cs src/ForceSignal.Web/src/lib/groundProfileApi.test.ts tests/ForceSignal.Application.Tests/EngineDiceContentPolicyTests.cs
Requires: tests/ForceSignal.Application.Tests/GroundProfileAfterCreateTests.cs tests/ForceSignal.Api.Tests/GroundProfileEndpointTests.cs src/ForceSignal.Web/src/lib/groundProfileApi.test.ts

## Goal

Today every ground rules number must be typed **before** the game exists (`createGame` takes the profile), so the
setup form is long and wrong numbers mean starting over. Phase 5 will turn setup into a board where numbers are
entered after the game exists. This spec makes the server ready: a game may be created with no profile at all
(it already tolerates one; prove it), and the profile may be set or replaced while the game is at turn 0. Once turn 1
opens the numbers are settled. **No UI in this spec or in this queue** (Phase 5.1 owns it).

## Read

- `StarGruntGameService.cs` and `DirtsideGameService.cs`: `CreateGame`, `Held`, `StoredSettings`, `WriteSettings`,
  `ReadSettings`, `Store`, how `held.Profile` and `held.Composition` are used, and `ToDefinition`'s leadership check.
- `StarGruntRulesProfileMapping.cs`, `DirtsideRulesProfileMapping.cs`, `DirtsideChitPotMapping.cs` (`FromRequest`),
  `LeadershipRangeMapping.cs`.
- `GroundCombatEndpoints.cs` create and `/units` routes; contracts `CreateStarGruntGameRequest`,
  `CreateDirtsideGameRequest` (the profile and chit pot DTOs).
- `tests/ForceSignal.Application.Tests/StarGruntRulesProfileTests.cs`, `DirtsideRulesProfileTests.cs`,
  `LeadershipValueRangeTests.cs`, `EngineDiceContentPolicyTests.cs` (it must stay green with no new literal).

## Allowed files

- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`, `DirtsideGameService.cs` (edit)
- `src/ForceSignal.Contracts/Ground/StarGruntContracts.cs`, `DirtsideContracts.cs` (edit: add the two request records)
- `src/ForceSignal.Api/Endpoints/GroundCombatEndpoints.cs` (edit: two routes)
- `src/ForceSignal.Web/src/lib/starGruntApi.ts`, `dirtsideApi.ts` (edit: one function each)
- new tests: the three new Verify files above
- `project/specs/reports/12.md`

Must not change: the profile mapping classes, `GroundGameRecord.cs`, the views, `EngineDiceContentPolicyTests.cs`.

## Behaviour

Contracts: `public sealed record SetStarGruntProfileRequest(StarGruntRulesProfileDto? Profile);` and
`public sealed record SetDirtsideProfileRequest(DirtsideRulesProfileDto? Profile, DirtsideChitPotDto? ChitPot = null);`
with docs. A null profile means "back to nothing entered".

Services: `SetProfile(Guid gameId, SetStarGruntProfileRequest request)` on `IStarGruntGameService`;
`SetProfile(Guid gameId, SetDirtsideProfileRequest request)` on `IDirtsideGameService`. Both:
1. Map the request with the **existing** mapping (`FromRequest`) before taking the lock, so a malformed table is the
   same refusal as at create.
2. Under the lock, `Find` the game. If `held.Game.Session.TurnNumber > 0` -> `InvalidOperationException("The numbers are settled once the first turn opens.")`.
3. Re-check every unit already on the table against the new Leadership range using the same check `ToDefinition` uses
   (do not duplicate the rule: call or extract the existing helper in the same file). If any unit's Leadership Value
   falls outside the new range, refuse with one `InvalidOperationException` that **names every such unit**:
   `"These units' Leadership Values are outside the range you entered: Anvil (9), Hammer (1). Change the units or the range."`.
   An unentered range accepts any value.
4. Replace `held.Profile` (and for Dirtside `Composition`, `ChitPotIsBuiltInDefault` and `Pot` when `request.ChitPot`
   is given; when it is null keep the current pot), then `Store` (persist, bump the version). `WriteSettings` already
   persists what is needed; confirm a reload reads the new profile back.

Routes: `PUT /api/stargrunt/games/{gameId}/profile` and `PUT /api/dirtside/games/{gameId}/profile`, token required,
answering the snapshot (`WithName` `SetStarGruntProfile`, `SetDirtsideProfile`). `lib/api.ts` already has `put` (spec 11).

Web client: `setProfile(game, profile)` in `starGruntApi.ts` (argument type `StarGruntRulesProfileInput | null`) and
`setProfile(game, profile, chitPot?)` in `dirtsideApi.ts` (use the argument types `createGame` there uses).

Worked example: StarGrunt game created with `{ "name": "Test" }` (no profile) and two units; `PUT .../profile` with a table
whose Leadership range excludes one unit's value -> 400 naming that unit; a table that includes both -> 200, and a fire
command now reads the new table. After `BeginTurn` the same PUT -> 400 "settled once the first turn opens".

## Tests (12)

Application, `GroundProfileAfterCreateTests.cs`:

1. `Test01_AGameCanBeCreatedWithNoProfileAtAll` (both engines; snapshot reads as not entered).
2. `Test02_StarGruntProfileCanBeSetAtTurnZeroAndIsUsed`: set, then check the snapshot's profile echo (find the field the
   snapshot already uses) and that a later `Fire`'s refusal no longer asks for the entry you supplied.
3. `Test03_DirtsideProfileAndChitPotCanBeSetAtTurnZero`.
4. `Test04_SettingNullClearsTheProfile`.
5. `Test05_BothEnginesRefuseAfterTheFirstTurnOpens`.
6. `Test06_StarGruntLeadershipConflictsNameEveryUnit`.
7. `Test07_DirtsideLeadershipConflictsNameEveryUnit`.
8. `Test08_ASetProfileIsStoredAndReloaded`: a service over the same `MemoryStore` reads it back.
9. `Test09_AMalformedTableIsRefusedLikeAtCreate`: a half-entered Leadership range throws the existing sentence and
   the stored game is unchanged (version same).

Api, `GroundProfileEndpointTests.cs`:

10. `Test10_StarGruntProfileEndpointNeedsTheTokenAndReturnsTheSnapshot`.
11. `Test11_DirtsideProfileEndpointAndTheRequestShape` (contract test: the JSON names `profile` and `chitPot`; a
    body with only `profile` keeps the pot).

Web, `groundProfileApi.test.ts`:

12. `test_12_set_profile_sends_put_with_the_game_token_to_each_engine`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify runs pass, including `EngineDiceContentPolicyTests.cs` with no new literal; the complete Application
  and Api projects pass.

## Not to do

No view changes. No default numbers, ever (content policy). Do not change the create route's behaviour. Do not touch
`GroundGameRecord.cs`.
