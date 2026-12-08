# Spec 09 - Send everyone back to setup before the first order is locked; the profile lock starts at the first locked order (work package 1.11, decision D4)

Task: L09
Depends: 08
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceReopenSetupTests.cs tests/ForceSignal.Api.Tests/ReopenSetupEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceReopenSetupTests.cs tests/ForceSignal.Api.Tests/ReopenSetupEndpointTests.cs

## Goal

Two linked changes (decision D4: "play starts" means the first locked order):

1. `ReopenSetup` (`POST /api/matches/{id}/reopen-setup`, record and route from spec 01): the host sends
   everyone back to fleet setup while it is turn 1, order entry, and nothing has been locked.
2. The ship-profile lock committed in `3a033b0` (`UpdateShipProfile` refuses unless the phase is `FleetSetup`)
   moves its start to the first locked order. One private helper `ProfilesLocked(MatchState)` holds the rule, so
   the server and the web (`lib/playStarted.ts`, spec 16) can be checked against each other.

## Read

- `InMemoryMatchService.cs`: `UpdateShipProfile` (~line 643; the `if (match.Phase != MatchPhase.FleetSetup)` check
  added by `3a033b0`), `CommitOrder` (what creates a commitment), `DeclareOrdersComplete` (`OrdersComplete`).
- `InMemoryMatchService.Reopen.cs` (the stub), `InMemoryMatchService.Start.cs` (`StartMatch` as built in spec 04),
  `git show 3a033b0` (the tests the lock commit changed: `InMemoryMatchServiceCommitmentTests.cs`,
  `...RepairTests.cs`, `...ThresholdTests.cs`).

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.Reopen.cs` (edit)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: only the lock check inside `UpdateShipProfile`
  and the new private `ProfilesLocked`)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceCommitmentTests.cs` (edit: only the two tests named under
  "Tests that must be rewritten")
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceReopenSetupTests.cs` (new)
- `tests/ForceSignal.Api.Tests/ReopenSetupEndpointTests.cs` (new)
- `project/specs/reports/09.md`

Must not change: any other existing test, contracts, endpoints.

## Behaviour

`private static bool ProfilesLocked(MatchState match)` returns true unless the phase is `FleetSetup`, or the phase
is `OrderEntry` and `match.TurnNumber == 1` and `match.Commitments.Count == 0`. `UpdateShipProfile` throws
`InvalidOperationException("Ship profiles are locked once play begins. Edit profiles during fleet setup, or before the first order is locked.")`
when `ProfilesLocked(match)` (same place as today, still before any mutation). The rules profile
(`UpdateRulesProfile`) stays FleetSetup-only: this spec does not change it.

`ReopenSetup(Guid matchId, ReopenSetupRequest request)`, inside `lock (_gate)`:
1. Participant by token; not the owner -> `UnauthorizedAccessException("Only the host can send everyone back to setup.")`.
2. `RequireBattleNotOver(match)`. Phase not `OrderEntry`, or `TurnNumber != 1`, or `Commitments.Count > 0` ->
   `InvalidOperationException("Setup can only be reopened on turn 1 before any order is locked.")`.
3. Set `Phase = FleetSetup`; set every participant's `IsReady = false` and `OrdersComplete = false`.
   Leave the turn number, ships, fleets and positions alone.
4. Log (category "Setup") `"{host name} sent everyone back to fleet setup. Everyone needs to press Ready again."`;
   `Touch("SetupReopened")`; return `ToSnapshot(match)`.

Worked examples: OrderEntry, turn 1, no commitments, host reopens -> `FleetSetup`, turn 1, all `isReady` false, all
`ordersComplete` false; both ready, host `start` -> `OrderEntry` turn 1. Red locks one ship -> `Commitments.Count`
is 1 -> reopen throws, and Red's `UpdateShipProfile` on that ship now throws the lock sentence while Blue's profile
edit also throws (the lock is for the whole match once play has started). Before Red locks, in `OrderEntry`
turn 1, a profile edit succeeds. Turn 2, no commitments yet: reopen throws, profile edit throws.

## Tests that must be rewritten (owner decision D4 supersedes them)

In `InMemoryMatchServiceCommitmentTests.cs`, `AProfileEditAfterPlayBeginsChangesNeitherShipLogNorVersion` (~line 70) and
`BookkeepingIsAlsoLockedDuringPlay` (~line 134) assert that a profile edit is refused right after the battle starts,
with nothing locked. Under D4 that is exactly the window in which edits are allowed. Keep each test's intent (a
refused edit changes nothing; bookkeeping is locked too) by making play have started first: commit one order for
any ship (`CommitOrder`) before the edit is attempted, and capture `before` after that commit. Say in the report that
you rewrote them and why. Every other existing lock test must pass unchanged.

## Tests (12)

Application, `InMemoryMatchServiceReopenSetupTests.cs` (use `TestFlow.StartBattle` to start; spec 08 has flipped
the flow, so ready alone does not):

1. `Test01_HostReopensFromOrderEntryOnTurnOne`: phase, turn, and message log line.
2. `Test02_ReopenClearsEveryReadyAndPlottingFlag`: include a player who had called `DeclareOrdersComplete` with no
   locked ship (`ordersComplete` true while `Commitments.Count` is 0) -> false after.
3. `Test03_GuestCannotReopen`.
4. `Test04_ReopenRefusedAfterAnOrderIsLocked`.
5. `Test05_ReopenRefusedOnTurnTwo`: play turn 1 to the end (use the flow in `InMemoryMatchServiceTurnFlowTests.cs`
   or a short drift turn), then refused.
6. `Test06_ReopenRefusedInFleetSetupAndInFiring`.
7. `Test07_TheTableCanStartAgainAfterReopening`: ready both, start -> `OrderEntry` turn 1.
8. `Test08_ShipProfilesCanBeEditedAfterReopening`: a profile edit succeeds in the reopened `FleetSetup`.
9. `Test09_ProfilesStayEditableInOrderEntryBeforeTheFirstLock`.
10. `Test10_ProfilesLockAtTheFirstLockedOrder`: after one commitment, any profile edit throws with "locked".
11. `Test11_ProfilesRemainLockedInFiring`: a profile edit in `Firing` throws with "locked". 

Api, `ReopenSetupEndpointTests.cs`:

12. `Test12_EndpointReopensForTheHostAndRefusesTheRest`: host POST -> 200 and phase `FleetSetup`; a second POST ->
    400 (no longer `OrderEntry`); guest POST on a freshly started match -> 403; host POST after one order is locked
    -> 400 with "before any order is locked" in the body.

## Acceptance

- Tests 01 to 12 exist and pass; both Verify runs and the complete Application project pass (the two rewritten
  tests included).
- `ReopenSetup` no longer throws `NotImplementedException`.

## Not to do

No UI. No change to `UpdateRulesProfile`. Do not weaken the other existing lock tests.
