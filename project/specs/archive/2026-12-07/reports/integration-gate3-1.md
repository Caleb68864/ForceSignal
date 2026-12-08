## Result
partial — the supplied web suite's activity sentence failure cannot be fixed within the integration repair's ownership boundary. The focused test still reports five unexplained reasons: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`.

## Files
- `project/specs/reports/integration-gate3-1.md` (updated)

## Tests
- Supplied complete-suite baseline: web `1 failed | 73 passed` files and `1 failed | 726 passed` tests. The supplied .NET projects all passed (Domain 94, GroundCombat 124, Dirtside 336, FullThrust 166, StarGrunt 320, Application 622, Infrastructure 14, Api 164).
- Focused command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts`
- Focused result: `Test Files 1 failed; Tests 1 failed | 2 passed (3)`. TypeScript and eslint stages passed; the one failing test reports the five reasons listed above.
- No source or test repair was made, so no post-change rerun applies.

## Decisions
- The relevant event-producing specs are 02, 03, 04, and 09. Their Allowed files do not include `src/ForceSignal.Web/src/lib/format.ts` or `src/ForceSignal.Web/src/lib/activityText.test.ts`; some explicitly prohibit editing existing tests. The integration repair permits editing only source and test files listed under Allowed files for failing specs. The shared File ownership table also assigns neither file to a spec. Therefore neither the formatter nor its test can be changed here without violating the stated boundary.
- The actual formatter location is `src/ForceSignal.Web/src/lib/format.ts`; the failing assertion is `src/ForceSignal.Web/src/lib/activityText.test.ts:43`. The supplied output's failure is consistent with that assertion.

## Needs from others
- The owner authorized to edit `format.ts` should add player-facing sentences for `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`, then rerun `activityText.test.ts`.

## Not verified
- The focused component/lib tests run in jsdom or node with mocked or absent browser APIs. No real browser, screen reader, device, or two-phone result was verified. The supplied .NET results are in-process evidence.
