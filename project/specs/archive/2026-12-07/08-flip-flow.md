# Spec 08 - Flip the flow: ready no longer starts the battle, the last reveal moves the ships (work packages 1.3 and 1.10, step c)

Task: L08
Depends: 06, 07
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceFlowFlipTests.cs tests/ForceSignal.Api.Tests/FlowFlipEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceFlowFlipTests.cs tests/ForceSignal.Api.Tests/FlowFlipEndpointTests.cs

## Goal (decisions D1 and D3)

Specs 04 to 07 built the new behaviour behind two flags and made the tests flag-agnostic. Make it the only
behaviour: delete both flags and the legacy auto-start, so that

- `SetReady` only records the ready flag. It no longer starts the battle. It is refused outside `FleetSetup`.
- The last verified reveal resolves movement and opens Firing in the same call. `AdvanceTurn` from `Movement`
  stays for restored matches that were saved in `Movement`.

Then run the whole suite and fix the tests that assert the old behaviour (the R4 list in reports 06 and 07).

## Read

- `project/specs/reports/05.md`, `06.md`, `07.md` (what was moved, and the R4 exceptions: they are your to-do list).
- `InMemoryMatchService.cs`: `SetReady`, the two flag properties, `AdvanceOrderEntryPhase`, `RevealOrder`.
- `InMemoryMatchService.Movement.cs`, `InMemoryMatchService.Start.cs`, `tests/ForceSignal.Application.Tests/TestFlow.cs`.

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: `SetReady`, the two flags, the flag checks)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.Start.cs`, `InMemoryMatchService.Movement.cs` (edit if a flag is referenced)
- every file under `tests/ForceSignal.Application.Tests/` and `tests/ForceSignal.Api.Tests/` that reports 04 to 07
  or the failing run name: **only the lines that assert the old behaviour**. Never an unrelated test.
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceFlowFlipTests.cs` (new)
- `tests/ForceSignal.Api.Tests/FlowFlipEndpointTests.cs` (new)
- `project/specs/reports/08.md`

Must not change: contracts, endpoints, anything under `src/` other than the three service files above, the web.

## Behaviour

1. Delete `AutoStartOnReady` and `ResolveMovementOnLastReveal` and every use. `SetReady` no longer calls
   `OpenOrderEntry`; `RevealOrder` and `AdvanceOrderEntryPhase` call `ResolveMovementAndOpenFiring` unconditionally
   where spec 05 placed the flagged call.
2. `SetReady` is refused outside `FleetSetup` for both values:
   `InvalidOperationException("Readiness only applies during fleet setup. The battle has already started.")`.
   Everything else in `SetReady` (points check, playable-rules check, the flag, `Touch("ParticipantReadyChanged")`)
   stays; `isReady:false` is always allowed in `FleetSetup`.
3. `TestFlow.cs` stays (its helpers are harmless and later specs use them); do not edit it.
4. Run the complete Application and Api projects. Every failure that is "the phase is `FleetSetup`/`Movement`
   where the test expected `OrderEntry`/`Firing`" is a test of the old behaviour: rewrite **that assertion**
   (or add the missing `TestFlow.StartBattle` / `FinishMovement` call) and keep the test's intent. Record every
   such edit in the report with file, test name and one line why. A failure that is anything else is a defect in
   your flip: fix the code, not the test.

Worked examples: FleetSetup, both ready, no start -> `FleetSetup` (was `OrderEntry`). Both ready, host `start` ->
`OrderEntry`, turn 1. In `OrderEntry` Blue calls ready true -> 400 "Readiness only applies during fleet setup".
A match restored in `Movement` -> host `AdvanceTurn` -> `Firing`, as before.

## Tests (10; new files)

Application, `InMemoryMatchServiceFlowFlipTests.cs`:

1. `Test01_TheLastReadyDoesNotStartTheBattle`.
2. `Test02_StartAfterReadyOpensOrderEntryOnTurnOne`.
3. `Test03_ReadyIsRefusedOnceTheBattleHasStarted` (both values; message contains "fleet setup").
4. `Test04_UnreadyIsAllowedAnyTimeBeforeStart`: ready, unready, ready again; the flag follows.
5. `Test05_TheLastRevealMovesTheShipsInTheSameCall`.
6. `Test06_ARestoredMovementPhaseStillAdvancesWithTheHostsCall`: build a snapshot in `Movement` the way
   `InMemoryMatchServiceRestoreTests.cs` does, restore it, host `AdvanceTurn` -> `Firing`.
7. `Test07_StartIsRefusedAfterTheBattleHasStarted` (the second start).

Api, `FlowFlipEndpointTests.cs`:

8. `Test08_TheReadyRouteNoLongerStartsTheBattle`: two players, ready over HTTP, snapshot phase `FleetSetup`; the
   start route then gives `OrderEntry`.
9. `Test09_TheReadyRouteRefusesAfterStart`: 400 with "fleet setup" in the body.
10. `Test10_RevealOverHttpEndsInFiring`: lock and reveal two ships; the last reveal's response phase is `Firing`.

## Acceptance

- Neither flag exists (`grep` the `src/` tree and the tests: no match for `AutoStartOnReady` or
  `ResolveMovementOnLastReveal`).
- The complete Application and Api test projects pass, and so does the rest of the .NET suite you can run
  (`python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/InMemoryMatchServiceFlowFlipTests.cs
  tests/ForceSignal.Api.Tests/FlowFlipEndpointTests.cs`).
- The report lists every old-behaviour test you edited.

## Not to do

No contract or endpoint change. Do not delete a test. Do not touch the web or `e2e-ground` (spec 28 owns the seed).
