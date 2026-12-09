# Spec 97 - Final gate: the complete suites, the bundle, and the roadmap entry

Task: L97
Depends: none
After: all

## Goal

Runs alone, last, even if earlier specs reported `partial`. It (1) smoke-checks the tree, (2) measures the bundle, (3) records what Phase 5 did in `docs/roadmap.md` honestly. **It fixes no product code.** A failure it finds goes in its report for a repair spec.

## Read

- Every `project/specs/reports/NN.md` for NN in 80 to 96 (Result, Files, Decisions, Needs from others, Not verified). A missing report means the spec did not run: say so.
- `project/specs/README-p5.md`; `project/specs/reference/PROPOSAL.md` section 8, Phase 5.
- `docs/roadmap.md`: the section for Phase 2 near the top (the new section goes **above** it, in the same style), and where its "Found and left" lists the two ground leftovers.
- For each spec whose report says `complete`, spot-check that its main file exists and holds what the report says (one file per spec).

## Allowed files

- `docs/roadmap.md` (insert one new section; in the Phase 2 section change only the two bullets about ground screens having no game menu and Home's Join being Full Thrust only, appending `(closed in Phase 5)`)
- `project/specs/reports/97.md`

Must not change: any code, test, script, other document, or the specs.

## Steps

1. Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/groundSide.test.ts` once and note the summary line.
2. From `src/ForceSignal.Web`: `npm run build` then `npm run check:bundle`. Copy the printed line into your report. **If the script fails the budget, say so plainly; do not edit `scripts/check-bundle-budget.mjs`.** Then delete `src/ForceSignal.Web/dist`.
3. Insert, immediately **above** the Phase 2 heading, a new section `## Workflow redesign, Phase 5: ground games on the same shell (\`luna/2026-12-08-redesign-p5\`, 2026-12-08)` with, in order: two sentences on what the queue did; **Decisions** (D5, D7, D8 as the owner confirmed, with one line of consequence each, and the no-victory rule); a **Work packages** table `WP | What | Spec | Status | Notes` for 5.1 to 5.5 plus the two Phase 2 leftovers (status `done` only when every spec for it reports `complete` and your spot check agrees); **Bundle** (the measured line); **Not verified** (union of the reports: jsdom with mocked API calls only; no Playwright, two-phone run or device); **Found and left** (open items from the reports, plus: ground sheets are view state, not hash sheets, so the phone's back button leaves the screen rather than closing a ground sheet; the side preference changes words only; ground undo (D8) not built; saved ground numbers are per browser); **Next**: one line.
4. Write `project/specs/reports/97.md` naming which work packages are `done`, `partial` and `not run`, quoting the step 1 line and the step 2 line.

## Acceptance

- The roadmap diff is one inserted section plus the two appended markers.
- Nothing is claimed that a report did not say. Report 97 exists and states the bundle result.
