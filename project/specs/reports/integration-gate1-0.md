## Result

complete

## Files

- `src/ForceSignal.Web/src/components/HomeScreen.tsx`
- `project/specs/reports/integration-gate1-0.md`

## Tests

- Baseline: the supplied full-suite run — `1 failed | 87 passed (88)` files; `1 failed | 835 passed (836)` tests. The failure was `libSurface.test.ts` reporting `recentGames.ts:maxRecentGames` as an orphan.
- Final: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/HomeScreen.test.tsx src/ForceSignal.Web/src/lib/libSurface.test.ts` — `Test Files 2 passed (2); Tests 11 passed (11)`. Re-run at close had the same summary. `tsc --noEmit` and `eslint .` also completed through the runner.
- `libSurface.test.ts` orphan-export check: pass.
- `HomeScreen.test.tsx`: pass (10 tests).

## Decisions

- Kept `maxRecentGames` exported as required by spec 34. HomeScreen now imports and applies that cap when rendering, giving the public limit a real consumer and ensuring the visible list respects it. The recent-games library already normalizes to this cap; applying it at the presentation boundary is harmless and makes the component robust to a longer supplied list.
- This integration repair did not change the content or storage rules.

## Needs from others

none

## Not verified

The focused component tests run in jsdom with mocked app context. No full suite, real browser, screen reader, device, or server behavior was verified in this repair.
