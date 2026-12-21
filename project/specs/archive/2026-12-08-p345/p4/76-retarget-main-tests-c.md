# Spec 76 - Bring the remaining whole-app tests in line (work packages 4.1 to 4.5)

Task: L76
Depends: 75
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.play.test.tsx src/ForceSignal.Web/src/main.debrief.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx
Requires: project/specs/p4/reports/76.md

## Goal

The last of the whole-app tests. Same procedure as spec 74, over the files that were not touched yet. Most should pass
already; the ones that exercised play-phase cards, the battle-over panel or the bar labels need steps updated.

## Read

- Everything spec 74 lists, plus the reports of 74 and 75.
- Every `src/ForceSignal.Web/src/main*.test.tsx` not edited by 74 or 75.

## Allowed files

- `src/ForceSignal.Web/src/main.seatReclaim.test.tsx`, `main.removeShip.test.tsx`, `main.reopenSetup.test.tsx`, `main.readyStart.test.tsx`, `main.bar.test.tsx`, `main.shell.test.tsx`, `main.screens.test.tsx`, `main.home.test.tsx` (edit)
- `src/ForceSignal.Web/src/main.tsx` and `components/play/*`, `components/DebriefScreen.tsx` **only** to fix a real defect a test exposes; say what and why.
- `project/specs/p4/reports/76.md`

## Behaviour

Run each file named in the allowed list, list failures, classify and edit exactly as spec 74 says (same four rules:
new route, same expectation; defect -> fix the screen; named equivalent before deleting; never skip or loosen).
Report per test `old step -> new step`. Files that already pass are listed as "unchanged".

Then run the **whole web suite** once (`python3 project/specs/run-tests.py src/ForceSignal.Web/src` runs `tsc`, `eslint` and
vitest over every test under `src`) and list any failing test outside the allowed files
under "Needs from others" with its id and the one-line reason.

## Acceptance

Every Verify file passes; `tsc`, `eslint` clean; the report lists every edit and the whole-suite summary line.

## Not to do

No new features. Do not edit `main.play.test.tsx` or `main.debrief.test.tsx` except to fix a test of your own making; they belong to 72 and 73.
