## Result

complete. The integration failure was an outdated invite-link test click: `?join=CODE` now opens the Join sheet automatically.

## Files

- `src/ForceSignal.Web/src/main.test.tsx`
- `project/specs/reports/integration-gate6-0.md`

## Tests

- Baseline: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.test.tsx` — `1 passed | 28 passed`.
- Final: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.test.tsx` — `1 passed | 28 passed`.
- Integration failure: invite link test in `src/main.test.tsx` at the former line 565.

## Decisions

- Kept the app behavior required by spec 43: an invite query opens `#/home/join` itself. Removed the test's redundant click and retained its assertion that the room code is prefilled.
- The integration failure was a timing-sensitive contradiction: the test sometimes queried Home before the mount effect opened Join, then tried to click a Home-only control. Waiting directly for the Join field tests the intended behavior.

## Needs from others

none

## Not verified

- This was a mocked jsdom component test. No real browser or device was used.
- The supplied full-suite log showed the .NET projects passing; no .NET command was run for this web-only repair.
