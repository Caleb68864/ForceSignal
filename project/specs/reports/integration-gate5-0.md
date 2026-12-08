## Result

complete — all three failures from gate5 are repaired and the focused run passes.

## Files

- `src/ForceSignal.Web/src/main.tsx`
- `src/ForceSignal.Web/src/main.screens.test.tsx`
- `src/ForceSignal.Web/src/main.shell.test.tsx`
- `src/ForceSignal.Web/src/main.test.tsx`
- `project/specs/reports/integration-gate5-0.md`

## Tests

- Baseline: gate5 complete suite — web `Test Files  3 failed | 88 passed (91); Tests  3 failed | 873 passed (876)`. Failures: `main.screens.test.tsx` `test_02_a_fleet_setup_match_is_the_setup_screen`, `main.shell.test.tsx` `test_10_the_table_and_rules_block_is_on_the_board_in_setup_and_in_the_menu_after`, and `main.test.tsx` `the end of a battle (playtest M1) > offers the host End Battle, and shows both screens the result with the record to keep`.
- Final command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.test.tsx` — tsc and eslint passed; `Test Files  3 passed (3); Tests  48 passed (48)`.
- `test_02_a_fleet_setup_match_is_the_setup_screen`: pass; assertion now waits for the route hash to synchronize after the screen changes.
- `test_10_the_table_and_rules_block_is_on_the_board_in_setup_and_in_the_menu_after`: pass; the test waits for the play route before opening the menu, and the moved menu block now retains its `Table, rules and points` summary.
- Existing End Battle test: pass; waits for the game route to synchronize before opening the lazy menu.

## Decisions

- The setup screen is rendered before the route hook's hash synchronization completes. Kept the existing route assertion and made it wait for its eventual hash instead of asserting in the same render turn.
- The menu's shared table/rules/points content had no copy of the board's summary label. Added the same summary around that content in the menu so it remains identifiable there.
- `main.shell.test.tsx` used the board label as a menu label, though the reused table content only contains the inner `Table` label. The summary addition preserves the spec's intended menu discoverability.
- Source locations differ from old spec anchors because the Phase 2 shell integration has landed: menu rendering is in the main render near line 1338; the relevant assertions are in the shell and screen tests named above.

## Needs from others

none

## Not verified

Component tests ran in jsdom with mocked API calls and SignalR. No real browser, screen reader, device, or two-phone behavior was verified. The focused runner did not run the complete .NET or Playwright suites.
