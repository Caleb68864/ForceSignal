## Result

partial — the web suite failure is understood, but the required repair cannot be made within the integration repair file-ownership limit.

## Files

- `project/specs/reports/integration-gate7-0.md`

## Tests

- Baseline: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` — `1 failed | 2 passed (3)`.
- Final: no source repair was permitted; the baseline failure remains `1 failed | 2 passed (3)`.
- Failing test: `the activity line > has a sentence for every change the server announces` — fails because five announced reasons have no specific sentence.

## Decisions

- The failure is caused by the web activity copy not covering server event reasons added by landed specs: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`.
- The smallest direct repair is to add activity sentences in `src/ForceSignal.Web/src/lib/format.ts`. However, no failing spec lists `format.ts` or `activityText.test.ts` under its `Allowed files`; the integration repair instruction explicitly limits edits to those named files. I therefore did not modify either file.
- The complete-suite transcript supplied in the request shows .NET projects passing. I did not rerun the complete suite because the prescribed runner prohibits running it for an integration repair.

## Needs from others

- Allow `src/ForceSignal.Web/src/lib/format.ts` as an integration-repair file, or have its owner add sentences for the five reasons above. No test changes are needed.

## Not verified

- No browser or device verification was performed. The supplied web test evidence is Vitest; the supplied .NET evidence is in-process.
