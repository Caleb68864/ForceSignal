# Integration repair gate 8.0

## Result

Partial. No source or test changes were permitted by the integration repair ownership boundary.

## Files

- `project/specs/reports/integration-gate8-0.md` (created)

## Tests

- Supplied full web suite: 1 failed, 73 passed; 1 failed, 726 passed (727). Failure: `activityText.test.ts > the activity line > has a sentence for every change the server announces`.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` — 1 failed, 2 passed (3). Unexplained reasons: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, `ShipRemoved`.
- Supplied full .NET suite: Application.Tests failed `InMemoryMatchServiceRestoreTests.ClaimedSeat_CommandsOnlyItsOwnFleets_AndCannotBeClaimedTwice`; Api.Tests failed `MatchRestoreEndpointTests.RestoreAndClaim_RebuildsTheMatchAndIssuesAWorkingToken`.
- `python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/InMemoryMatchServiceRestoreTests.cs` — blocked before tests by MSBuild `SocketException (13): Permission denied` while creating its named pipe.
- No numbered tests in this integration repair.

## Decisions

- The web failure needs event sentences in `src/ForceSignal.Web/src/lib/format.ts`; the assertion is in `activityText.test.ts`. The file ownership table assigns neither file to specs 02, 03, 04, or 09, the specs that introduce these five event reasons. The integration repair permits edits only to source and test files named in Allowed files for specs whose tests fail, so no permitted web fix exists.
- The two .NET failures share one stale expectation. Spec 10 allows a claimed seat to be reclaimed while offline; the existing restore tests call ClaimSeat a second time without marking the first claimant online. Spec 10's Allowed files permit `InMemoryMatchService.Restore.cs` and new tests but expressly say existing tests must not change. Keeping the old blanket refusal would break spec 10's required offline reclaim behavior; changing the existing tests is outside the allowed repair scope.
- The supplied full-suite output is the evidence for the .NET failures; the focused rerun could not start due to the sandbox named-pipe permission failure.

## Needs from others

- The owner of the formatter should add player-facing sentences for `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`, then rerun `activityText.test.ts`.
- The owner of the old restore-test expectation should reconcile its second-claim assertion with spec 10: it must model an online seat if testing duplicate simultaneous claim refusal. `InMemoryMatchServiceRestoreTests.cs` is not an allowed integration-repair edit.

## Not verified

- The full .NET suite was not rerun successfully in this sandbox; the supplied run is in-process evidence and reports the two failures above.
- The web evidence is Vitest component/library test execution with mocked or in-process test code, not browser or device evidence.
