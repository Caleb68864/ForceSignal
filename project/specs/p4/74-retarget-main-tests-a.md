# Spec 74 - Bring `main.test.tsx` in line with the play screen (work packages 4.1 to 4.4)

Task: L74
Depends: 73
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.play.test.tsx src/ForceSignal.Web/src/main.debrief.test.tsx
Requires: project/specs/p4/reports/74.md

## Goal

Specs 72 and 73 moved the play phases and the end of the battle to new screens. `main.test.tsx` was written against
the old one-page ship card. This spec makes that file true again **without weakening any assertion**: each test keeps
the behaviour it protects and reaches it by the new route.

## Read

- `project/specs/p4/README.md`: "Screens and tabs", "Markup that existing tests and e2e rely on".
- `project/specs/p4/reports/72.md` and `73.md` (what each said now fails).
- `src/ForceSignal.Web/src/main.test.tsx` (all of it), and `main.play.test.tsx` for the new routes (Orders row -> helm sheet; the Fire tab; the Ships tab; the bar's `Lock Fleet Orders (n of m plotted)`).

## Allowed files

- `src/ForceSignal.Web/src/main.test.tsx` (edit)
- `src/ForceSignal.Web/src/main.tsx` and `components/play/*`, `components/DebriefScreen.tsx` **only** to fix a real defect a test exposes (a control that no longer works, a missing label); say what and why in the report.
- `project/specs/p4/reports/74.md`

## Behaviour

Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.test.tsx` first and list every failing test. For each:

1. **Intentional change** (the control moved, a label changed, the old card is gone from play): update the test's steps or queries to the new route, keep its expectation. Examples: the card's `Fire` tab is now the `Fire` bottom tab; `Lock` on a card is the row's helm sheet `Lock` or the bar; `Lock Fleet Orders` is now `Lock Fleet Orders (n of m plotted)` (match with a regular expression `/^Lock Fleet Orders/`); `Resume Plotting` is `Unlock and change`; `BattleOverPanel`'s `Battle over` section is the debrief screen.
2. **Real defect** (the behaviour the test protects is broken in the new screens): fix the screen, not the test.
3. A test that asserts something that **no longer exists by design** (an old control with no equivalent) is rewritten to assert the equivalent on the new screen; it is deleted only if the report names the new test that covers the same behaviour, by id.
4. Never `.skip`, loosen a matcher to make it pass (for example, replacing an exact count by `>= 0`), or delete an assertion. Every edit is listed in the report as `old step -> new step`.

## Tests

No new numbered tests. Acceptance is that every test in the Verify files passes and the report lists every changed test.

## Acceptance

`main.test.tsx`, `main.play.test.tsx` and `main.debrief.test.tsx` pass; `tsc`, `eslint` clean; the report has one line per edited test.

## Not to do

Do not edit other `main*.test.tsx` files (specs 75 and 76). No new features.
