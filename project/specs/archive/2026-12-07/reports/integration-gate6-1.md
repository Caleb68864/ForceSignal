## Result

partial — the supplied web suite failure cannot be repaired within the integration gate's file ownership rule. Five newly announced event names have no activity sentence, but neither the activity formatter nor its test is listed in the Allowed files of the specs that introduce those events.

## Files

- `project/specs/reports/integration-gate6-1.md`

## Tests

- Supplied full web suite: `Test Files 1 failed | 73 passed (74); Tests 1 failed | 726 passed (727)`. Failing test: `the activity line > has a sentence for every change the server announces`.
- Supplied .NET suite: all project summaries pass; no .NET failure was reported.
- No tests rerun: changing files that could resolve this failure is prohibited by the stated ownership rule.
- Numbered tests: not applicable; this integration gate defines no numbered tests.

## Decisions

- The new server reason names are `FleetRemoved`, `FleetUpdated`, `MatchStarted`, `SetupReopened`, and `ShipRemoved`. The test reads these from the API and match service source and compares their descriptions against the fallback sentence.
- The relevant description map is in `src/ForceSignal.Web/src/lib/format.ts`; the failing assertion is in `src/ForceSignal.Web/src/lib/activityText.test.ts`. Neither path appears in the Allowed files for specs 02, 03, 04, 09, or any other spec that introduces these event names. I therefore left both unchanged.
- No other files were changed. The existing report file was replaced with this gate's findings.

## Needs from others

- An owner for `src/ForceSignal.Web/src/lib/format.ts` should add player-readable sentences for the five announced reasons. A test owner should run the focused activity text test and confirm the full web suite is green.

## Not verified

- No real browser, screen-reader, or device behavior was tested. The supplied web evidence is from Vitest in jsdom; no .NET tests were rerun.
