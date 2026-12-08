# Spec 02 - Remove a ship (work package 1.1, server)

Task: L02
Depends: 04
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceRemoveShipTests.cs tests/ForceSignal.Api.Tests/RemoveShipEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceRemoveShipTests.cs tests/ForceSignal.Api.Tests/RemoveShipEndpointTests.cs

## Goal

A ship added by mistake cannot be taken off the table today. Fill in `RemoveShip`: the owner of the ship may
delete it, only during fleet setup. Spec 01 already made the route `POST /api/ships/{shipId}/remove`, the
request record `RemoveShipRequest(ParticipantToken)` and a stub.

## Read

- `src/ForceSignal.Application/Matches/InMemoryMatchService.RemoveShip.cs` (the stub from spec 01).
- `InMemoryMatchService.cs`: `DuplicateShip` (~line 696: how a ship is found, owned and logged),
  `FindOwnedShip`, `FindMatchByShip`, the `_shipToMatch` index (~line 164, and where it is removed at
  ~line 1850), `ValidateCarrierId`, and `HomeCarrierShipId` on `ShipState` (`InMemoryMatchService.State.cs`).
- `InMemoryMatchService.State.cs`: `MatchState` (its `Ships`, `Commitments`, `ActivatedShipIds` collections).
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceBattleOverTests.cs` lines 1-40 (table setup) and
  `tests/ForceSignal.Application.Tests/TestFlow.cs` (spec 04's helper).

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.RemoveShip.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceRemoveShipTests.cs` (new)
- `tests/ForceSignal.Api.Tests/RemoveShipEndpointTests.cs` (new)
- `project/specs/reports/02.md`

Must not change: `InMemoryMatchService.cs`, any contract, any endpoint, any existing test.

## Behaviour

`RemoveShip(Guid shipId, RemoveShipRequest request)`, inside `lock (_gate)`:

1. Find the match from the ship id, the participant from the token, the ship owned by that participant (a ship of
   another player throws `UnauthorizedAccessException`, as `FindOwnedShip` does).
2. If `match.Phase != MatchPhase.FleetSetup` throw `InvalidOperationException("Ships can only be removed during
   fleet setup, before the battle starts.")`.
3. Remove the ship from `match.Ships` and from `_shipToMatch`. Every other ship in the match whose
   `HomeCarrierShipId` equals the removed id has it set to `null`.
4. Clear any other state keyed on the ship id that exists in setup (check `MatchState` for dictionaries or sets
   keyed by ship id; in FleetSetup there should be none, and the report says so).
5. If the ship's owner was ready and now has no ship, leave `IsReady` alone: starting re-checks (spec 04).
6. `match.AddLog("Setup", match.Phase.ToString(), $"{DescribeShip(match, ship)} removed from {fleet.Name}.")` using
   the ship's description **before** it is removed; then `match.Touch("ShipRemoved")` and return `ToSnapshot(match)`.
   The fleet stays even when it has no ships left.

Worked example: Blue's fleet "Patrol Group" holds Vigil and Valiant (Valiant has `HomeCarrierShipId = Vigil`).
Blue removes Vigil in FleetSetup -> `Ships` has only Valiant; Valiant's `HomeCarrierShipId` is null; the log ends
"Vigil removed from Patrol Group." (use whatever `DescribeShip` produces).

## Tests (12)

Application, `InMemoryMatchServiceRemoveShipTests.cs`:

1. `Test01_OwnerRemovesAShipInFleetSetup`: the snapshot no longer lists it; the other ship stays.
2. `Test02_AnotherPlayersShipIsRefused`: `UnauthorizedAccessException`; the ship is still there.
3. `Test03_RefusedOutsideFleetSetup`: after the battle has started (both players `SetReady`, then `TestFlow.StartBattle`, which works
   before and after spec 08) the call throws `InvalidOperationException` whose message contains "fleet setup".
4. `Test04_CarrierReferenceIsCleared`: as the worked example.
5. `Test05_ShipIdIsGoneFromTheIndex`: a second `RemoveShip` of the same id throws `NotFoundException`; a
   `UpdateShipDamage` on it also throws `NotFoundException`.
6. `Test06_ARemovedShipFreesRoom`: add ships up to the match's ship cap if the cap is small enough to do in a
   test (find `MaxShipsPerMatch`); if it is not (more than 200), instead assert `Ships.Count` falls by one and
   say so in the report.
7. `Test07_LogLineNamesTheShip`: the last log entry contains "removed" and the ship's name.
8. `Test08_FleetSurvivesWithNoShips`: removing the only ship leaves the fleet in `Fleets`.
9. `Test09_ReadyFlagIsNotChanged`: a ready owner stays ready after removing a ship.
10. `Test10_RemoveBumpsTheVersion`: `Version` increases by one.

Api, `RemoveShipEndpointTests.cs` (endpoint tests):

11. `Test11_EndpointRemovesTheShipAndReturnsTheSnapshot`: create, join, fleet, ship over HTTP; POST the route with
    the owner's token in the body -> 200 and the returned snapshot has no ship; a second POST -> 404.
12. `Test12_EndpointRefusesAGuestAndALateRemove`: the guest posting for the host's ship -> 403 with a problem
    body; the host posting after the battle has started -> 400 and the body contains "fleet setup".

## Acceptance

- Tests 01 to 12 exist and pass; both Verify runs pass; the whole Application test project still passes.
- `RemoveShip` does not throw `NotImplementedException` any more; no other stub was touched.

## Not to do

No contract change (the request record exists). No UI. Do not add a phase check to `DuplicateShip` or
`CreateShip`.
