# Integration gate 8.1

## Result

Partial. The web failure is fixed. The two .NET failures remain because their existing tests require behavior that spec 10 intentionally changed: they expect a claimed but disconnected seat to reject another room-code claim, while spec 10 allows that same caller shape to reclaim an offline seat. The test calls provide no caller token or connection state that could distinguish the old expectation from a valid fresh-device reclaim. Spec 10 explicitly says not to change existing tests, and the integration repair does not allow test edits outside the failing specs' Allowed files.

## Files

- `src/ForceSignal.Web/src/lib/format.ts`
- `project/specs/reports/integration-gate8-1.md`

## Tests

- Baseline command supplied in the integration gate: `npm test` — 1 failed, 73 passed (74); 1 failed, 726 passed (727).
- Baseline command supplied in the integration gate: `dotnet test ForceSignal.slnx --nologo` — Application.Tests: 1 failed, 649 passed; Api.Tests: 1 failed, 169 passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` (baseline): 1 failed, 2 passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` (final): 1 file passed; 3 tests passed.
- `activityText.test.ts > the activity line > has a sentence for every change the server announces`: pass.
- `InMemoryMatchServiceRestoreTests.ClaimedSeat_CommandsOnlyItsOwnFleets_AndCannotBeClaimedTwice`: not fixed; incompatible with spec 10's offline seat reclaim behavior as written.
- `MatchRestoreEndpointTests.RestoreAndClaim_RebuildsTheMatchAndIssuesAWorkingToken`: not fixed; same conflict as the application test.

## Decisions

- Used spec 31's explicit permission to add the five missing sentences to `format.ts` and left its test unchanged.
- Kept the spec 10 reclaim semantics. An unclaimed caller token is supported for fresh devices, so refusing a second claim solely because the prior claim has no active connection would also refuse the required fresh-device reclaim. The existing failing tests have no caller identity or presence distinction that permits both expectations.
- The failing tests are in `InMemoryMatchServiceRestoreTests.cs` and `MatchRestoreEndpointTests.cs`. Spec 10's Allowed files permit the restore service and claim endpoint but explicitly prohibit changes to existing tests. Neither failing test file is an allowed repair target.

## Needs from others

- Resolve the stale existing-test expectation for the two double-claim assertions in a follow-up explicitly authorized to update those tests while preserving the separate behavior that an offline claimed seat can be reclaimed.

## Not verified

- The API evidence supplied by the integration gate uses `WebApplicationFactory` and an in-process test host; no real browser or device was involved.
- The activity text focused test runs in jsdom/test tooling; no real browser or screen reader was involved.
- The complete suite was not rerun after the web-only change; the two .NET failures remain based on the supplied full-suite output.
