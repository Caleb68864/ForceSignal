## Result

partial — the web suite still fails `activityText.test.ts > the activity line > has a sentence for every change the server announces`. It reports five unexplained event reasons: `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`. The repair boundary does not permit editing the formatter that needs those entries.

## Files

- `project/specs/reports/integration-gate5-1.md` (created)

## Tests

- Supplied complete web suite: `Test Files 1 failed | 73 passed (74); Tests 1 failed | 726 passed (727)`.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/activityText.test.ts` — `Test Files 1 failed (1); Tests 1 failed | 2 passed (3)`.
- Supplied complete .NET suite: all projects passed; no .NET failure was reported.
- Numbered tests: none; this is an integration repair.

## Decisions

- The shared `project/specs/README.md` names all five reasons as binding names for the new operations, so renaming server events to avoid the missing sentences would be incorrect.
- The needed player-facing sentences belong in `src/ForceSignal.Web/src/lib/format.ts` (`activitySentences`). The failing assertion is in `activityText.test.ts`.
- Specs 02, 03, 04, and 09 introduce those reasons, but their Allowed files omit `format.ts` and `activityText.test.ts`; the specs also explicitly prohibit edits outside their named files. Following the integration repair boundary, neither file was changed.

## Needs from others

- The formatter's authorized owner needs to add sentences for the five reasons in `activitySentences` and rerun `activityText.test.ts`.

## Not verified

- No real-browser or device verification was performed. The focused component suite uses Vitest; the supplied .NET evidence is in-process test output.
