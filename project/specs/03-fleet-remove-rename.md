# Spec 03 - Remove a fleet, rename a fleet (work package 1.2, server)

Task: L03
Depends: 04
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceFleetEditTests.cs tests/ForceSignal.Api.Tests/FleetEditEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceFleetEditTests.cs tests/ForceSignal.Api.Tests/FleetEditEndpointTests.cs

## Goal

A fleet cannot be renamed or removed today. Fill in `RemoveFleet` (`POST /api/fleets/{fleetId}/remove`: owner
only, FleetSetup only, takes its ships with it) and `UpdateFleet` (`POST /api/fleets/{fleetId}`: owner only, any
phase; name, faction, colour). The records and routes exist from spec 01.

## Read

- `src/ForceSignal.Application/Matches/InMemoryMatchService.FleetEdit.cs` (stubs).
- `InMemoryMatchService.cs`: `CreateFleet` (~line 569: `NormalizeText`, `NormalizeOptionalText`,
  `NormalizeFleetColor`, `_fleetToMatch`, log lines), `FindMatchByFleet`, `Forget` (~line 1840: how the two
  indexes are cleared), `UpdateShipProfile` for owner checks.
- `InMemoryMatchService.State.cs`: `FleetState` is a `sealed record` (immutable): renaming replaces the item in
  `match.Fleets` with `fleet with { ... }`.
- `tests/ForceSignal.Application.Tests/TestFlow.cs` (spec 04's helper: `StartBattle` starts a match whether or
  not `SetReady` already did; use it wherever a test needs the battle to have started).
- Snapshot code that names fleets (`InMemoryMatchService.Snapshot.cs`) to confirm the name is read from state each time.

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.FleetEdit.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceFleetEditTests.cs` (new)
- `tests/ForceSignal.Api.Tests/FleetEditEndpointTests.cs` (new)
- `project/specs/reports/03.md`

Must not change: `InMemoryMatchService.cs`, contracts, endpoints, existing tests.

## Behaviour

`RemoveFleet(Guid fleetId, RemoveFleetRequest request)` (inside `lock (_gate)`):
1. Match from the fleet id (`FindMatchByFleet`), participant from the token. A fleet owned by someone else throws
   `UnauthorizedAccessException("You can only remove your own fleet.")`.
2. Not in FleetSetup: `InvalidOperationException("Fleets can only be removed during fleet setup, before the battle starts.")`.
3. Remove every ship of the fleet from `match.Ships` and from `_shipToMatch`; clear `HomeCarrierShipId` of any
   remaining ship that pointed at a removed one; remove the fleet from `match.Fleets` and `_fleetToMatch`.
4. Log "`{fleet name}` fleet removed with `{n}` ship(s)." (Setup category), `Touch("FleetRemoved")`, return the snapshot.

`UpdateFleet(Guid fleetId, UpdateFleetRequest request)`:
1. Same lookup and owner check (`"You can only rename your own fleet."`).
2. New name `NormalizeText(request.Name, fleet.Name)`, faction `NormalizeOptionalText(request.Faction)`, colour
   `NormalizeFleetColor(request.FleetColor)` **but** when `request.FleetColor` is null or whitespace keep the
   existing colour (do not reset it to the default).
3. Allowed in every phase (a name is bookkeeping). Replace the `FleetState` in `match.Fleets`.
4. Log "`{old name}` fleet is now `{new name}`." only when the name changed, otherwise "`{name}` fleet details updated.";
   `Touch("FleetUpdated")`.

Worked example: Red's fleet "Red Squadron" (colour `#ef4444`) with two ships. In OrderEntry Red renames it to
"Crimson Wing" with colour null -> name changes, colour stays `#ef4444`, ships stay. In FleetSetup Red removes it
-> `Fleets` has no Red fleet, `Ships` has none of Red's, the other player's fleet is untouched.

## Tests (12)

Application, `InMemoryMatchServiceFleetEditTests.cs`:

1. `Test01_OwnerRemovesAFleetAndItsShips`.
2. `Test02_RemovingAFleetClearsCarrierReferencesFromOtherFleets` (a surviving ship pointed at a removed carrier).
3. `Test03_AnotherPlayersFleetCannotBeRemoved` (403 type).
4. `Test04_RemoveRefusedOutsideFleetSetup` (message contains "fleet setup").
5. `Test05_RemovedFleetAndShipsAreGoneFromTheIndexes` (a later `CreateShip` into the fleet id and a later
   `UpdateShipDamage` on a removed ship both throw `NotFoundException`).
6. `Test06_RenameChangesNameFactionAndColour`.
7. `Test07_RenameKeepsTheColourWhenNoneIsSent`.
8. `Test08_RenameWorksInEveryPhase` (OrderEntry; and Firing if the table can be driven there cheaply, else say so).
9. `Test09_AnotherPlayerCannotRename` (403 type).
10. `Test10_BlankNameKeepsTheOldName`.

Api, `FleetEditEndpointTests.cs`:

11. `Test11_EndpointsRenameAndRemove`: rename over HTTP -> 200 and the new name in the snapshot; remove -> 200 and the
    fleet is gone; remove again -> 404.
12. `Test12_EndpointsRefuseAGuestAndALateRemove`: the guest -> 403 on both; the host removing after the battle has
    started -> 400 with "fleet setup" in the body.

## Acceptance

- Tests 01 to 12 exist and pass; both Verify runs and the Application project pass.
- Neither method throws `NotImplementedException` any more.

## Not to do

No UI. No change to `CreateFleet`. Do not allow removal in any phase but FleetSetup.
