## Result

partial — the test/screen migration is incomplete. `main.replot.test.tsx` and `main.screens.test.tsx` pass after retargeting their queries and waiting for route synchronization. `main.test.tsx` still has eight failures against play UI that has moved to the new tabs and sheets; the complete web suite has not been rerun to green.

## Files

- `src/ForceSignal.Web/src/main.replot.test.tsx`
- `src/ForceSignal.Web/src/main.screens.test.tsx`
- `src/ForceSignal.Web/src/main.test.tsx`
- `project/specs/p4/reports/integration-gate5-1.md`

## Tests

- Baseline (provided integration run): 7 failed files, 38 failed tests, 974 passed tests; .NET suites passed.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.screens.test.tsx`: before edit, `1 failed | 7 passed`; `test_04_the_screen_follows_the_server` observed the new screen before the hook's route-sync effect. Final result: passed as part of the combined run below.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.replot.test.tsx`: after retargeting, 9 passed and 3 failed (the remaining three involved controls that are unavailable in their old test states). A later combined run showed the replot file passing all 12 tests.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.test.tsx`: `Test Files 1 failed | 2 passed (3); Tests 8 failed | 40 passed (48)`. The eight remaining failures are in `main.test.tsx`: `reports an opponent ship out of its own numbers, and drops order chatter once orders are done (playtest m2, m3)`; `says so when Max Accel clears the turns already plotted (playtest m12)`; `puts your own cards first, and offers Lock but not Reveal while orders are written (playtest m22, m23)`; `folds the per-ship snapshot rows in the battle record (playtest m15)`; `asks before locking a fleet with most ships unplotted (playtest p8)`; `offers Duplicate only while fleets are built, and repairs only between turns (second playtest pass)`; `puts the fleet orders table away once plotting is declared closed`; `marks a wreck out of action rather than awaiting orders`.

## Decisions

- The mismatch is test routing/query behavior after the play screen moved to tabs, Orders rows, and helm sheets. Replot checks now use the Orders screen's plot row and fleet table; their order hash and salt assertions remain intact.
- The route assertion now waits for the hook's screen-change synchronization effect, preserving the expectation that the URL eventually matches the server-selected screen.
- No production files were changed in this repair.

## Needs from others

- Retarget the eight listed `main.test.tsx` checks to the equivalent Orders, Ships, and Log views while preserving their behavioral assertions. The other pre-existing failing tests identified in reports 72 and 73 also need their migration queries reviewed before the full suite can be considered green.

## Not verified

- The full web suite was not rerun after these edits. Component and whole-app tests use jsdom with mocked API calls; no real browser, screen-reader, device, or two-phone behavior was verified.
