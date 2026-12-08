# Spec 05 - Movement resolves when the last order is revealed; either player closes a finished firing phase (work package 1.10, step a)

Task: L05
Depends: 04
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceAutoMovementTests.cs tests/ForceSignal.Api.Tests/AutoMovementEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceAutoMovementTests.cs tests/ForceSignal.Api.Tests/AutoMovementEndpointTests.cs src/ForceSignal.Application/Matches/InMemoryMatchService.Movement.cs

## Goal (decision D3)

Today the turn needs the host to press Advance Turn twice: once to move the ships after the last reveal
(Movement -> Firing) and once to close firing. Decision D3: movement resolves by itself when the last reveal
lands, and either player may close firing once every ship has fired. As in spec 04, the new behaviour arrives
behind a public flag, `ResolveMovementOnLastReveal` (default **false**), so existing tests keep passing until
spec 08 flips it. The guest-may-advance-a-finished-firing-phase rule is **not** flagged: no existing test has a
guest advance, and the host's behaviour is unchanged.

## Read

- `InMemoryMatchService.cs`: `RevealOrder` (~line 1544, both places that set `MatchPhase.Movement`) and
  `AdvanceTurn` (~line 1626: the Firing branch, then the Movement branch from
  `if (match.Phase != MatchPhase.Movement || ...)` to `return ToSnapshot(match);`).
- `InMemoryMatchService.Combat.cs` / `.Firing.cs`: `RollFiringInitiative`, `ResolveSalvoMissiles`,
  `AddNoFireTelemetry` (called by the movement branch; you only move code, you do not change them).
- Tests for the flow: `InMemoryMatchServiceTurnFlowTests.cs` (how a turn is played), `InMemoryMatchServiceResolvedMovesTests.cs`.
- `tests/ForceSignal.Application.Tests/TestFlow.cs` (spec 04's helper).

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: the flag property, the two phase changes in
  `RevealOrder`, `AdvanceOrderEntryPhase` (made an instance method), the host check in `AdvanceTurn`, and the cut of the movement body into the new file)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.Movement.cs` (new)
- `tests/ForceSignal.Application.Tests/TestFlow.cs` (edit: add `FinishMovement`)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceAutoMovementTests.cs` (new)
- `tests/ForceSignal.Api.Tests/AutoMovementEndpointTests.cs` (new)
- `project/specs/reports/05.md`

Must not change: existing tests, contracts, endpoints.

## Behaviour

1. Cut the body of `AdvanceTurn`'s Movement branch (everything after the "All valid orders must be revealed before
   advancing." check up to and including `match.Touch("TurnAdvanced")` and the return) into
   `private void ResolveMovementAndOpenFiring(MatchState match)` in `InMemoryMatchService.Movement.cs`. It does
   the same work, in the same order, with the same log lines, ending with the phase `Firing`. It does **not**
   `Touch`: the caller does. `AdvanceTurn`'s Movement branch becomes: check, call it, `match.Touch("TurnAdvanced")`,
   return the snapshot. Pure move; behaviour of `AdvanceTurn` is byte for byte what it was.
2. `public bool ResolveMovementOnLastReveal { get; set; }` (default false), summary: exists until spec 08.
3. In `RevealOrder`, at the two places that set `match.Phase = MatchPhase.Movement` (the dropped-commitment path
   and the normal path), after the existing "All movement orders revealed." log line, when the flag is true call
   `ResolveMovementAndOpenFiring(match)`. The existing `Touch(...)` reason stays (`OrderRevealVerified` or
   `OrderRevealFailed`). Nothing else in `RevealOrder` changes. With the flag false nothing changes at all.
4. In `AdvanceOrderEntryPhase`, whose "No orders were written" branch sets `MatchPhase.Movement` when
   `match.Commitments.Count == 0`: make the method an instance method (its two callers, `CommitOrder` and
   `DeclareOrdersComplete`, are instance methods already) and, after the existing log line and only when the flag is
   true, call `ResolveMovementAndOpenFiring(match)`.
5. In `AdvanceTurn`, the host-only check moves to be phase-aware: in the Firing branch, **if
   `match.FiringParticipantId is null`** (every ship has fired or held fire) any participant may call it; otherwise
   only the owner may, with `UnauthorizedAccessException("Only the host can end firing while ships are still waiting to fire.")`.
   In every other phase the owner-only rule is unchanged, with its current message.
6. `TestFlow.FinishMovement(service, matchId, ownerToken)`: if the snapshot phase is `Movement`, call
   `AdvanceTurn(matchId, ownerToken)`; otherwise return the snapshot unchanged.

Worked examples (flag true): both ships locked, Blue reveals -> phase `Reveal`; Red reveals (the last) -> in that
same call the phase is `Firing`, `FiringParticipantId` is set, `MovementResults` has two entries, each ship's
position has moved.
A drift-only turn (nobody locked an order; both players declare plotting complete) has no reveal to wait for: the
flag-true path resolves it the same way, in the call that declares the last player complete.

## Tests (12)

Application, `InMemoryMatchServiceAutoMovementTests.cs`:

1. `Test01_LastRevealResolvesMovementAndOpensFiring` (flag true).
2. `Test02_FirstRevealOnlyMovesToReveal` (flag true, two ships, one reveal -> `Reveal`, positions unchanged).
3. `Test03_LastRevealThatIsAFailedProofStillSettlesTheTurn`: flag true; Blue reveals correctly (so something is
   public), Red reveals with a wrong salt -> Red's commitment is dropped (existing rule), all remaining are
   revealed, the phase is `Firing` and Red's ship drifted (`Drifted: true` in its resolved move).
4. `Test04_FlagFalseKeepsTheOldBehaviour`: last reveal leaves `Movement`; `AdvanceTurn` by the host then gives
   `Firing`.
5. `Test05_ResolutionIsTheSameWhicheverWayItIsReached`: play the same scripted turn twice (flag true, and flag
   false plus `AdvanceTurn`), assert equal ending positions, velocities, courses and equal `MovementResults` count.
6. `Test06_GuestCanCloseAFinishedFiringPhase`: get to Firing, make `FiringParticipantId` null by having each ship
   `CeaseFire` (hold fire), then the guest's `AdvanceTurn` gives turn 2 `OrderEntry`.
7. `Test07_GuestCannotEndFiringEarly`: `FiringParticipantId` set; guest `AdvanceTurn` -> `UnauthorizedAccessException`
   with "Only the host can end firing".
8. `Test08_HostCanStillEndFiringEarly`.
9. `Test09_GuestStillCannotAdvanceInOtherPhases`: in `Movement` (flag false) the guest is refused as before.
10. `Test10_ADriftOnlyTurnResolvesWhenTheLastPlayerFinishesPlotting`: no orders locked, both `DeclareOrdersComplete`:
    flag true -> `Firing` and both resolved moves have `Drifted: true`; flag false -> `Movement`.

Api, `AutoMovementEndpointTests.cs` (own service with the flag true):

11. `Test11_LastRevealOverHttpReturnsAFiringSnapshot`: lock and reveal two ships through the real routes
    (`/turns/current/orders/commit`, `/orders/complete`, `/orders/reveal`); the final reveal's response has phase
    `Firing` and `movementResults` with two entries.
12. `Test12_GuestAdvanceOfAFinishedFiringPhaseOverHttp`: after both `CeaseFire` calls (`/turns/current/cease-fire`
    or the route the existing endpoint tests use; find it in `MatchEndpoints.cs`) the guest's POST to
    `/turns/current/advance` returns 200 and turn 2; a guest advance while a shooter is still pending returns 403.

## Acceptance

- Tests 01 to 12 exist and pass; both Verify runs and the complete Application project pass unchanged.
- With the flag false the service behaves exactly as before.

## Not to do

Do not flip the flag. Do not touch the existing tests. Do not change the log text of the movement phase.
