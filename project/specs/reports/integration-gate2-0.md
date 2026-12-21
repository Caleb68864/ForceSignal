# Integration gate 2 repair

## Result

Complete for the reported web failure. The .NET suite passed in the supplied gate output and was not rerun.

## Files

- `src/ForceSignal.Web/src/main.shell.test.tsx`
- `project/specs/reports/integration-gate2-0.md`

## Repair

`test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving` reused a `window.confirm` spy left by earlier tests in the same file. It now supplies explicit implementations for both answers in this test, keeping its existing assertions: declining retains the play screen, and accepting leaves for Home. No application behavior or assertion intent changed.

## Tests

- Supplied baseline: full web suite had 1 failing test (`main.shell.test.tsx`, test 09), with 1,360 passing tests.
- `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.shell.test.tsx` — passed twice after the repair: 1 file, 12 tests each run; `tsc --noEmit` and `eslint .` passed as part of each runner invocation.
- `test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving`: pass.

## Decisions

- `project/specs/README.md` named in the integration prompt is absent in this checkout; used `project/specs/README-cleanup.md` for cleanup ownership. `main.shell.test.tsx` is a verification file for specs 104 and 111. `main.tsx` showed the intended confirmation remains in place, so the repair is confined to deterministic confirmation stubbing in the permitted test file.

## Needs from others

none

## Not verified

- The complete web suite was not rerun; only the failing file was run twice. Component evidence is jsdom with mocked API calls and in-process SignalR. No real-browser or device evidence is claimed.
- Playwright tests are written, not run.
