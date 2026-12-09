## Result

complete. Updated the `ShipCard` importer control assertion to include the three Phase 4 play screens that now import it. The test still verifies the detector against real importers.

## Files

- `src/ForceSignal.Web/src/components/UnitIcon.test.ts` — changed the expected importer list in one line.
- `project/specs/p4/reports/integration-gate1-0.md` — this report.

## Tests

- Baseline: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/UnitIcon.test.ts` — `Test Files 1 failed (1); Tests 1 failed | 10 passed (11)`. The failing test was `unitIconCreditIsTrue > can see an importer when there is one to see`; received importers included `./play/FireScreen.tsx`, `./play/HelmSheet.tsx`, and `./play/ShipsScreen.tsx`.
- Final: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/UnitIcon.test.ts` — `Test Files 1 passed (1); Tests 11 passed (11)`.
- `test_01` through `test_11`: pass.

## Decisions

- The stale control list represented the import graph before the Phase 4 play screens landed. Kept the import detector and updated its expected list to the actual production importers.
- The assertion is at `src/components/UnitIcon.test.ts:132`; the full set of current importers is `../main.tsx`, `./map/PlayMap.tsx`, `./play/FireScreen.tsx`, `./play/HelmSheet.tsx`, and `./play/ShipsScreen.tsx`.

## Needs from others

none

## Not verified

Ran the focused web test through the repository runner, including TypeScript and ESLint checks. No browser or device behavior was exercised.
