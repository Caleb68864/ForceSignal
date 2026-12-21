## Result

complete — both reported web failures are fixed without changing their intent.

## Files

- `src/ForceSignal.Web/src/lib/nextStep.test.ts`
- `src/ForceSignal.Web/src/components/UnitIcon.test.ts`
- `project/specs/reports/integration-gate2-0.md`

## Tests

- Baseline (provided full web suite): `npm test` — `Test Files 2 failed | 98 passed (100); Tests 2 failed | 959 passed (961)`. The failures were `test_42_a_guest_with_blank_rules_still_waits_for_the_host` and `can see an importer when there is one to see`.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/nextStep.test.ts src/ForceSignal.Web/src/components/UnitIcon.test.ts` — `Test Files 2 passed (2); Tests 50 passed (50)`; TypeScript and ESLint passed. Run twice after the edits; both runs passed.
- `test_42_a_guest_with_blank_rules_still_waits_for_the_host`: pass — made the test snapshot shipless so its expected no-ships sentence matches the input, retaining the blank-rules host-wait assertion.
- `can see an importer when there is one to see`: pass — included the newly added `ShipEditor.tsx` importer in the expected importer list.

## Decisions

- The guest test's purpose is to assert the guest waits for the host when rules are blank. Its expected `Your force` message is specifically the no-ships branch, so set `ships: []` in that test input instead of changing production behavior.
- `ShipEditor.tsx` legitimately imports `ShipCard`; updated the source-based importer control expectation to include it. The test still checks actual importers and remains a useful guard.
- The real relevant source locations are `nextStep.test.ts` test 42 and `UnitIcon.test.ts`'s importer-control assertion; no source implementation change was needed.

## Needs from others

none

## Not verified

- The focused component evidence uses Vitest with jsdom and mocked or in-process app code. No real browser, screen-reader, device, or two-phone behavior was exercised.
- The complete suite was not rerun; the two reported failing files pass in focused runs.
