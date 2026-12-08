# Spec 07 - Migrate the match tests to the flow helpers, second half and the Api tests (work packages 1.3 and 1.10, step b)

Task: L07
Depends: 05
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceOrdnanceTests.cs tests/ForceSignal.Api.Tests/FireRefusalPushTests.cs
Requires: project/specs/reports/07.md

## Goal

About thirty existing test files start a match with two `SetReady(..., true)` calls and rely on the second one
moving the match to `OrderEntry`, and several move a turn from `Movement` to `Firing` with the host's
`AdvanceTurn`. Spec 08 flips both behaviours (ready no longer starts the battle; the last reveal resolves
movement). So that spec 08 is a small change, this spec rewrites the call sites in **its half** of the files so
that they work **whichever way the two flags in `InMemoryMatchService` are set**. Behaviour does not change today:
the flags still default to the old behaviour, so everything stays green.

## Read

- `tests/ForceSignal.Application.Tests/TestFlow.cs` (`StartBattle`, `FinishMovement`) and README "Binding names".
- The files in your list below, in full where they use `SetReady(` or `AdvanceTurn(` (search them).

## Allowed files

- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceOrdnanceTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServicePointsTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServicePreviewTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceRangeCheckTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceRepairTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceResolvedMovesTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceRestoreTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceRulesProfileTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceThresholdTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceTorpedoTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceTurnEventsTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceTurnFlowTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/MatchPersistenceTests.cs` (edit)
- `tests/ForceSignal.Application.Tests/PlaybackFixtureCapture.cs` (edit)
- `tests/ForceSignal.Api.Tests/FireRefusalPushTests.cs` (edit)
- `tests/ForceSignal.Api.Tests/ApiHardeningTests.cs` (edit)
- `project/specs/reports/07.md`

Must not change: the other half's files, `TestFlow.cs`, any `src/` file, any csproj. Spec 08 owns the final
rewrite of tests whose subject is the old behaviour.

## The rewrite rules

Apply mechanically; do not restructure a test; do not rename anything.

- **R1.** Where a table is made ready with `X.SetReady(m, ownerToken, true);` then `X.SetReady(m, otherToken,
  true);` (or a single ready for a one-participant match), add one line after the **last** ready call that
  completes the table:
  `TestFlow.StartBattle(X, m, ownerToken);` using the host's token (the one belonging to the participant that
  called `CreateMatch`). Add `using` nothing: `TestFlow` is in the same namespace.
- **R2.** Where the ready call's returned snapshot is used (`var snap = X.SetReady(...)`, or
  `.Phase` asserted), keep the ready call as a statement and take the snapshot from the helper instead:
  `X.SetReady(...); var snap = TestFlow.StartBattle(X, m, ownerToken);` and
  `Assert.Equal("OrderEntry", TestFlow.StartBattle(X, m, ownerToken).Phase);`.
- **R3.** Where `X.AdvanceTurn(m, ownerToken)` is what moves the ships (it is called after the last reveal and
  before any `FireWeapon` or `CeaseFire`; the phase before it is `Movement`), replace it with
  `TestFlow.FinishMovement(X, m, ownerToken)`. An `AdvanceTurn` that closes a firing phase (after shots or cease
  fire) stays exactly as it is. If you cannot tell which kind a call is, read the test; if still unsure, leave it
  and list it.
- **R4. Do not change** a test whose subject is the old behaviour: one that asserts the phase is `OrderEntry`
  only because ready started it as the thing under test (its name or comment says ready/start semantics), or that
  asserts the phase is `Movement` after the last reveal. List each in the report under "Needs from others" with
  file and line, for spec 08.
- **R5.** A `SetReady(..., false)` call, a refused ready, and ready calls in tests that never need the battle to
  have started (setup-only tests) stay as they are.

Worked example (from `InMemoryMatchServiceCombatTests.cs`):

```csharp
// before
service.SetReady(owner.MatchId, owner.ParticipantToken, true);
var orderEntry = service.SetReady(owner.MatchId, opponent.ParticipantToken, true);
Assert.Equal("OrderEntry", orderEntry.Phase);
// after
service.SetReady(owner.MatchId, owner.ParticipantToken, true);
service.SetReady(owner.MatchId, opponent.ParticipantToken, true);
var orderEntry = TestFlow.StartBattle(service, owner.MatchId, owner.ParticipantToken);
Assert.Equal("OrderEntry", orderEntry.Phase);
```

## The Api test files

`TestFlow` is not compiled into `ForceSignal.Api.Tests`. In `FireRefusalPushTests.cs` (it builds its own
`InMemoryMatchService`) add a private static method in that file that does the same as `TestFlow.StartBattle`
(`if (service.GetSnapshot(id).Phase == "FleetSetup") service.StartMatch(id, new StartMatchRequest(token));`) and
call it where R1 says. In `ApiHardeningTests.cs` the two `/participants/me/ready` calls (~lines 70 and 109) test
tokens and request handling, not the phase: leave them as they are unless a test then needs `OrderEntry`; if one
does, after the ready call POST `/api/matches/{id}/start` with the host's token in the body, **only when** the
reply to a GET of the snapshot still says `FleetSetup`.

## How to check your work (there are no new numbered tests)

1. Baseline: run the Verify command before you edit; note the summary line.
2. After the rewrite the same command passes with the **same test count** (state both counts in the report).
3. For each file in your list, report the count of `SetReady(` calls that are not followed by a
   `TestFlow.StartBattle` in the same test method, and of `AdvanceTurn(` calls you left as they were, with the reason
   for each. Spec 08 runs the real proof by flipping the flags and running the whole project.

## Acceptance

- Every file in your list was read and rewritten under R1 to R5; the Verify command passes with the same test
  count as the baseline.
- The report lists, per file, the number of call sites changed and every R4 or "unsure" exception with line.
- No other file changed.

## Not to do

Do not change production code. Do not flip any flag. Do not add or delete tests.
