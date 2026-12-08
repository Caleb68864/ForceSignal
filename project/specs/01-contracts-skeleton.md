# Spec 01 - Contracts, routes, stubs and client wrappers for every new Full Thrust command

Task: L01
Depends: none
Locks: dotnet
Verify: tests/ForceSignal.Api.Tests/MatchSetupContractTests.cs src/ForceSignal.Web/src/lib/matchApi.test.ts
Requires: src/ForceSignal.Contracts/Matches/MatchSetupContracts.cs src/ForceSignal.Web/src/lib/matchApi.ts

## Goal

Several later specs add server commands (remove ship, remove and rename fleet, start, reopen setup) and
change the seat records. They would all edit the same contracts file, the same interface and the same
endpoints file. This spec lays all of that down once, with **no behaviour**: the records, the interface
members, the routes, stub bodies that throw `NotImplementedException`, the web types and a typed client
module. Each later spec then fills in its own method body in its own partial file and writes its own
endpoint tests. Nothing in the app calls these routes yet.

## Read

- `src/ForceSignal.Contracts/Matches/MatchContracts.cs`: `EndBattleRequest` (~line 188), `DuplicateShipRequest`,
  `ClaimSeatRequest`/`MatchSeatDto`/`MatchIdentityDto` (~lines 773-811).
- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` lines 1-90 (`IMatchService`) and the class
  declaration (it is `partial`).
- `src/ForceSignal.Api/Endpoints/MatchEndpoints.cs`: the `/end` route (~lines 253-270) is the template for a
  route that takes a request record and broadcasts; `NotifySnapshotChanged` at the bottom.
- `src/ForceSignal.Web/src/lib/api.ts` (`get`, `post` signatures), `src/ForceSignal.Web/src/types.ts` lines
  313-352 (`Session`, `MatchSeat`, `MatchIdentity`, `DraftOrder`).
- `tests/ForceSignal.Api.Tests/RulesProfileEndpointTests.cs` for how an Api test builds a factory.

## Allowed files

- `src/ForceSignal.Contracts/Matches/MatchSetupContracts.cs` (new)
- `src/ForceSignal.Contracts/Matches/MatchContracts.cs` (edit: two optional parameters only)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: the interface only)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.RemoveShip.cs` (new, stub)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.FleetEdit.cs` (new, stubs)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.Start.cs` (new, stub)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.Reopen.cs` (new, stub)
- `src/ForceSignal.Api/Endpoints/MatchEndpoints.cs` (edit: five new routes only)
- `tests/ForceSignal.Api.Tests/MatchSetupContractTests.cs` (new)
- `src/ForceSignal.Web/src/types.ts` (edit: the four additions below)
- `src/ForceSignal.Web/src/lib/matchApi.ts` (new)
- `src/ForceSignal.Web/src/lib/matchApi.test.ts` (new)
- `project/specs/reports/01.md`

Must not change: any existing test, `main.tsx`, `wireContract.test.ts` (the snapshot gains no field, so the
fixtures and that test stay as they are), any other contract record.

## Behaviour

1. `MatchSetupContracts.cs` (namespace `ForceSignal.Contracts.Matches`) holds the five request records exactly
   as written in the README "Binding names", each with a `<summary>` and `<param>` docs in the style of
   `MatchContracts.cs`.
2. `MatchSeatDto` gets a last parameter `bool IsOnline = false` (doc: "True while at least one hub connection is
   following the match under this seat's token; an online seat cannot be taken over"). `MatchIdentityDto` gets a
   last parameter `bool HasOfflineSeats = false` (doc: "True when a claimed seat has no device connected and can
   be taken back with the room code"). No other change to either record; nothing populates them yet.
3. `IMatchService` gains the five members from the README, each with a one-line summary.
4. Four new partial files add the members to `InMemoryMatchService` as `public MatchSnapshotDto X(...) =>
   throw new NotImplementedException("Spec NN fills this in.");` with the right spec number: `RemoveShip` in
   `.RemoveShip.cs` (spec 02), `RemoveFleet` and `UpdateFleet` in `.FleetEdit.cs` (spec 03), `StartMatch` in
   `.Start.cs` (spec 04), `ReopenSetup` in `.Reopen.cs` (spec 09). Each file is `public sealed partial class
   InMemoryMatchService` with the same primary-constructor-free declaration the other partials use (copy the
   class header line from `InMemoryMatchService.Restore.cs`).
5. `MatchEndpoints.cs` maps the five routes in the README table, each shaped like `/end`: request record from the
   body, call the service, `await NotifySnapshotChanged(hub, snapshot, "<Reason>")`, `Results.Ok(snapshot)`, with
   `.WithName` (`RemoveShip`, `RemoveFleet`, `UpdateFleet`, `StartMatch`, `ReopenSetup`), `.WithTags`
   ("Ships", "Fleets", "Fleets", "Matches", "Matches"), a `.WithSummary` sentence, `.Produces<MatchSnapshotDto>()`
   and `.ProducesProblem` for 400, 403, 404.
6. `types.ts`: add `isOnline?: boolean` to `MatchSeat`; `hasOfflineSeats?: boolean` to `MatchIdentity`; export
   `LockedOrder` and add `lockedAs?: LockedOrder` to `DraftOrder` exactly as in the README. A `LockedOrder` is the
   same fields as `DraftOrder` minus `lockedAs`.
7. `matchApi.ts`: the nine functions in the README "Web" section. Each calls `post`/`get` from `./api.ts`. Bodies:
   `removeShip` and `removeFleet` post `{ participantToken }` with the token also as the third argument;
   `updateFleet` posts `{ participantToken, name, faction, fleetColor }`; `startMatch` and `reopenSetup` post
   `{ participantToken }` with the token as the third argument; `setReady` posts `{ isReady }` to
   `/api/matches/${matchId}/participants/me/ready` with the token as the third argument and no `participantToken`
   in the body (that route reads the header); `lookupRoom` gets `/api/matches/by-code/${encodeURIComponent(code)}`;
   `listSeats` gets `/api/matches/${matchId}/seats?joinCode=${encodeURIComponent(code)}`; `claimSeat` posts
   `{ displayName, joinCode }` to `/api/matches/${matchId}/seats/${participantId}/claim`.

## Tests (at most 12; the first three are C#, the rest web)

C#, in `MatchSetupContractTests.cs` (contract tests: serialise with `new JsonSerializerOptions(JsonSerializerDefaults.Web)`):

1. `Test01_RequestRecordsUseCamelCaseNames`: each of the five records serialises to the expected property names
   (`participantToken`; plus `name`, `faction`, `fleetColor` for `UpdateFleetRequest`) and deserialises back.
2. `Test02_SeatAndIdentityCarryTheNewFlags`: a `MatchSeatDto` built with `IsOnline: true` serialises
   `"isOnline":true`; one built the old way serialises `"isOnline":false`. Same for `hasOfflineSeats` on
   `MatchIdentityDto`.
3. `Test03_NewRoutesAreMappedAndAnswerUnimplementedAsAnError`: with a `WebApplicationFactory<Program>`
   (Development), a POST to each of the five routes with a random Guid and a body `{"participantToken":"x"}`
   proves the route exists: the status is not `MethodNotAllowed`, and it is not a 404 with an empty body (the
   framework's answer for "no such route"; the stub's own failure is a 5xx and a missing match is a 404 with a
   problem body). Record in the report what each returned.

Web, in `matchApi.test.ts` (mock `./api.ts` with `vi.mock`, node environment):

4. `test_04_remove_ship_posts_to_the_ship_route`: path `/api/ships/s1/remove`, body `{ participantToken: 't' }`, token `'t'`.
5. `test_05_remove_fleet_posts_to_the_fleet_route`: path `/api/fleets/f1/remove`.
6. `test_06_update_fleet_posts_name_faction_colour`: path `/api/fleets/f1`, body has the three fields and the token.
7. `test_07_start_and_reopen_post_to_the_match_routes`: `/api/matches/m1/start` and `/api/matches/m1/reopen-setup`.
8. `test_08_set_ready_sends_only_is_ready_in_the_body`: body exactly `{ isReady: false }`, token argument `'t'`.
9. `test_09_room_lookup_and_seats_encode_the_code`: a code `'A B'` is URL-encoded in both paths.
10. `test_10_claim_seat_posts_name_and_code`: path and body as in Behaviour 7.

## Acceptance

- The solution builds (the Api test run proves it) with no warning.
- Tests 01 to 10 are written and pass; the Api and web verify runs pass; the existing suites you ran pass.
- The five stub methods throw `NotImplementedException`; nothing else in the app changed behaviour.
- Say in the report: which status each new route returned in test 03.

## Not to do

No behaviour in any stub. No edits to existing tests. No use of the new routes from `main.tsx`.
