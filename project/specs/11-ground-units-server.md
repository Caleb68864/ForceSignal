# Spec 11 - Ground games: edit and remove a unit before turn 1 (work package 1.6, server and API client)

Task: L11
Depends: 01
Locks: dotnet
Verify: tests/ForceSignal.Modules.StarGrunt.Tests/GameRemoveUnitTests.cs tests/ForceSignal.Modules.Dirtside.Tests/GameRemovePlatoonTests.cs tests/ForceSignal.Application.Tests/GroundRosterServiceTests.cs tests/ForceSignal.Api.Tests/GroundRosterEndpointTests.cs src/ForceSignal.Web/src/lib/groundRosterApi.test.ts
Requires: tests/ForceSignal.Modules.StarGrunt.Tests/GameRemoveUnitTests.cs tests/ForceSignal.Modules.Dirtside.Tests/GameRemovePlatoonTests.cs tests/ForceSignal.Application.Tests/GroundRosterServiceTests.cs tests/ForceSignal.Api.Tests/GroundRosterEndpointTests.cs src/ForceSignal.Web/src/lib/groundRosterApi.test.ts

## Goal

In StarGrunt II and Dirtside II a unit cannot be edited or removed once added; the code says so ("as there is no
taking a unit off"). A mistake means abandoning the game. Allow both **while the game is still at turn 0** (the
roster closes when the first turn opens, as today). Edit is remove plus add in one service call, so the
engine modules only need a remove.

## Read

- `src/ForceSignal.Modules.StarGrunt/Game/StarGruntGame.cs` lines 40-125 (`WithUnit`, `SessionForRoster`) and
  `src/ForceSignal.Modules.Dirtside/Game/DirtsideGame.cs` lines 80-135 (the same for platoons).
- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`: `AddUnit` (~line 227), `Store`, `Find`, `ToDefinition`;
  `DirtsideGameService.cs`: `AddPlatoon` (~line 269) and its definition mapper.
- `src/ForceSignal.Api/Endpoints/GroundCombatEndpoints.cs`: the `/units` routes (StarGrunt ~line 70, Dirtside ~line 329)
  and `GameTokenFilter.cs` (a route that answers with a snapshot pushes `GroundGameChanged` by itself).
- `src/ForceSignal.Web/src/lib/starGruntApi.ts` `addUnit` and `dirtsideApi.ts` `addPlatoon`.
- Existing tests to copy from: `tests/ForceSignal.Modules.StarGrunt.Tests/GameFixtures.cs`,
  `GameTurnTests.cs`; `tests/ForceSignal.Application.Tests/StarGruntGameServiceTests.cs` and
  `DirtsideGameServiceTests.cs` (service setup, `MemoryStore`), `tests/ForceSignal.Api.Tests/StarGruntEndpointTests.cs`
  and `DirtsideEndpointTests.cs` (HTTP setup with a game token).

## Allowed files

- `src/ForceSignal.Modules.StarGrunt/Game/StarGruntGame.cs`, `src/ForceSignal.Modules.Dirtside/Game/DirtsideGame.cs` (edit: add `WithoutUnit`)
- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`, `DirtsideGameService.cs` (edit: interface and class)
- `src/ForceSignal.Api/Endpoints/GroundCombatEndpoints.cs` (edit: four routes)
- `src/ForceSignal.Web/src/lib/api.ts` (edit: add `put` and `del` only), `src/ForceSignal.Web/src/lib/starGruntApi.ts`,
  `src/ForceSignal.Web/src/lib/dirtsideApi.ts` (edit: two functions each)
- new tests: the five Verify files above
- `project/specs/reports/11.md`

Must not change: contracts (the add-unit request records are reused as the body of the replace call), existing tests,
the views.

## Behaviour

Engine modules: `public StarGruntGame WithoutUnit(UnitId id)` and `public DirtsideGame WithoutUnit(UnitId id)`.
Unknown id -> `ArgumentException`. `Session.TurnNumber > 0` -> `InvalidOperationException` in the same voice as
`WithUnit`: `"The game has begun, so nothing can be taken off the table: {name} would restart turn {n} from nothing."`.
Otherwise return the game with the unit removed from `Units` and `Statuses`, and `Session = SessionForRoster(Units.Remove(id))`.
Worked example: a game with units `a` (red) and `b` (blue); remove `b` -> one side left, `Units` has only `a`; add
`c` on side "green" now works because only one side remains.

Services: `RemoveUnit(Guid gameId, string unitId)` / `ReplaceUnit(Guid gameId, string unitId, AddStarGruntUnitRequest request)`
on `IStarGruntGameService`, and `RemovePlatoon` / `ReplacePlatoon` (with `AddDirtsidePlatoonRequest`) on
`IDirtsideGameService`. Under the service's lock: find the game; unknown unit id -> `NotFoundException("Unit was not
found.")`; remove via the module; for replace, build the definition with the existing mapper **using `unitId` as the id**
(the id in the body is ignored), check it against the held profile exactly as `AddUnit` does, then add it with
`WithUnit`. A replace that fails (bad die, third side, leadership outside the table's range) leaves the stored game
unchanged: compute the new game fully, then `Store` once. `Store` persists and bumps the version.

Routes (token required, like `/units`): `DELETE /api/stargrunt/games/{gameId}/units/{unitId}` and
`PUT /api/stargrunt/games/{gameId}/units/{unitId}` (body = the add-unit request), and the same two under
`/api/dirtside/games/{gameId}/units/{unitId}` (body = the add-platoon request; see that route for its path name,
it is `/units` today). Both answer the snapshot, with `WithName` (`RemoveStarGruntUnit`, `ReplaceStarGruntUnit`,
`RemoveDirtsideUnit`, `ReplaceDirtsideUnit`), tags and summaries in the neighbours' style.

Web client: `lib/api.ts` has `get` and `post` only. Add two sibling functions there, built on the same private
`send`, `readBody` and `createApiError`: `put<T>(path, body, token?, headers?)` (method `PUT`, JSON body) and
`del<T>(path, token?, headers?)` (method `DELETE`, no body; the reply is the snapshot JSON). Then
`removeUnit(game, unitId)` and `replaceUnit(game, unitId, unit)` in `starGruntApi.ts`, and `removePlatoon(game, platoonId)`
and `replacePlatoon(game, platoonId, platoon)` in `dirtsideApi.ts`, each using `gameAuth(game)` like their neighbours
(the `unit`/`platoon` argument has the same type as `addUnit`/`addPlatoon`'s).

## Tests (12)

Modules, `GameRemoveUnitTests.cs` and `GameRemovePlatoonTests.cs`:

1. `Test01_RemovingAUnitRebuildsTheRosterAndSession` (StarGrunt; the worked example).
2. `Test02_RemoveIsRefusedOnceTurnOneHasBegun` (StarGrunt; message contains "has begun"; unknown id -> `ArgumentException`).
3. `Test03_PlatoonRemovalWorksAndIsRefusedAfterTurnOne` (Dirtside; both behaviours in one test).

Application, `GroundRosterServiceTests.cs`:

4. `Test04_StarGruntRemoveAndReplaceAreStoredAndReloaded`: replace changes a die and the name, keeps the id, full strength;
   a service built over the same `MemoryStore` reads the change back.
5. `Test05_DirtsideRemoveAndReplaceAreStoredAndReloaded`.
6. `Test06_BothEnginesRefuseAfterTheFirstTurnOpens` (`BeginTurn`, then remove and replace both throw `InvalidOperationException`).
7. `Test07_AFailedReplaceLeavesTheGameAsItWas`: a replace with a third side, and one with a leadership value outside the
   entered range, both throw and the snapshot version is unchanged.
8. `Test08_UnknownUnitIsNotFound` (both engines, `NotFoundException`).

Api, `GroundRosterEndpointTests.cs`:

9. `Test09_StarGruntEndpointsRemoveAndReplaceWithTheGameToken`: PUT then DELETE with the token header -> 200 and the
   snapshot reflects each; with no token or a wrong one -> 401 or 403 as the neighbouring routes answer.
10. `Test10_DirtsideEndpointsRemoveAndReplaceWithTheGameToken`, and 400 with "has begun" after the first turn opens.
11. `Test11_ReplaceBodyIsTheAddRequestShapeAndItsIdIsIgnored` (contract test): the PUT body is the exact JSON an
    add-unit POST takes; a body whose `id` differs from the path keeps the path id.

Web, `groundRosterApi.test.ts` (node environment; stub `globalThis.fetch` with `vi.stubGlobal`, as `api.test.ts` does):

12. `test_12_client_calls_hit_the_right_method_path_and_header`: the four functions send DELETE or PUT to the paths above
    with `X-Game-Token` set to the handle's token.

## Acceptance

- Tests 01 to 12 exist and pass; all five Verify runs pass; the complete Application and Api projects pass.
- A unit cannot be removed after turn 1 opens, and nothing else about the roster rules changed.

## Not to do

No view changes (spec 26). No new contract record. Do not allow edits once `TurnNumber > 0`.
