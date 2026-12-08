# Spec 56 - Move the old whole-app tests onto the setup board (work packages 3.1 to 3.5)

Task: L56
Depends: 55
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx
Requires: project/specs/reports/55.md

## Goal

Spec 55 replaced the one-page setup UI with the board and its sheets. Whole-app tests that clicked the old controls now fail. Move each to the new flow, keeping its intent and its assertions.

## Read

- `project/specs/reports/55.md` (the failing test ids it lists), `project/specs/README.md` (text table for the new strings), `src/ForceSignal.Web/src/main.setup.test.tsx` (how the board and sheets are driven in a whole-app test: the board's open buttons, the sheets, the fleet sheet's buttons).
- Run the whole-app test files once first to get the real list of failures: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.test.tsx` etc. (each file separately keeps runs short).

## Allowed files

- the existing `src/ForceSignal.Web/src/main*.test.tsx` files named in `Verify:` (edit only the failing tests and helpers they need)
- `project/specs/reports/56.md`

Not allowed: `main.tsx`, `main.setup.test.tsx`, any component or lib. If a test cannot pass because of a bug in the product code, do not change the product: report it under "Needs from others" with the test id.

## Behaviour

For every failing test: drive the same behaviour through the new UI and keep the assertion's meaning.
Examples of the mapping: the old `Add Ship` button becomes `Add ships` on the board, then `Add ship`, fill the fields, `Save ship` (walk the steps with `Next`, or use the step buttons); `Edit Stats` in fleet setup becomes `Edit` on the ship's row in the fleet sheet (`Edit Stats` in OrderEntry is the play-phase editor and still exists); `Duplicate`, `Remove`, `Rename Fleet`, `Remove Fleet`, `New Fleet` are in the fleet sheet (`Rename Fleet` and `Remove Fleet` inside `Fleet options`); `Set Table` and `Set Limit` are in the Table and points sheet; the old "Table, rules and points" fold and the rules editor are in the Table and Numbers sheets.
A test that asserted something is *absent outside fleet setup* (for example `Duplicate` or `Rename Fleet` is not offered in order entry) keeps asserting it against the play-phase screen.
A test whose whole subject was a control that no longer exists in any form (for example the folded shipyard `<details>`) is replaced, not deleted: assert the new equivalent (the board's `Add ships` card for an empty force). Never skip, `todo`, loosen or delete a test; never weaken an assertion. Every change is listed in the report: test id, what it clicked before and now, and why.

## Tests

No new numbered tests; the acceptance is that every test in the listed files passes and the old ones keep their titles. Count the tests before and after and state both numbers in the report.

## Acceptance

All twelve files in `Verify:` pass; `tsc` and `eslint` clean; the test count of those files is at least what it was before.
