# Spec 199 - Final gate: the suites, the bundle, and the roadmap entry

Task: L199
Depends: none
After: all

## Goal

Runs alone, last, even if earlier specs reported `partial`. It (1) smoke-checks the tree, (2) measures the bundle, (3) records what the cleanup did in `docs/roadmap.md` honestly. **It fixes no product code.** A failure it finds goes in its report for a repair spec.

## Read

- Every `project/specs/reports/NN.md` for NN in 100 to 105, 110 to 112, 120 to 123, 130 to 132 (Result, Files, Decisions, Needs from others, Not verified). A missing report means the spec did not run: say so.
- `project/specs/README-cleanup.md`.
- `docs/roadmap.md`: the top of the file and the section `## Workflow redesign, Phase 4: the Full Thrust play screens`; the new section goes **above** it, in the same style. Also find the "Found and left" bullets that name the problems this queue closed (search `Ground sheets are view state`, and the Phase 4 bullets about `.battle-over`, the old workspace in `main.tsx`, and the ground views staying in the entry chunk).

## Allowed files

- `docs/roadmap.md` (insert one new section; in the older sections append `(closed in the post-redesign cleanup)` to the bullets named above and change nothing else)
- `project/specs/reports/199.md`

Must not change: any code, test, script, other document, or the specs.

## Steps

1. Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/screen.test.ts` once and note the summary line. From `src/ForceSignal.Web`: `npx prettier --check src/components/ground` (note the result).
2. From `src/ForceSignal.Web`: `npm run build` then `npm run check:bundle`. Copy the printed line. **If the script fails the budget, say so plainly; do not edit it.** Delete `src/ForceSignal.Web/dist`.
3. Insert, immediately above the Phase 4 heading, a section `## Post-redesign cleanup (\`luna/2026-12-10-cleanup\`, 2026-12-10)` with, in order: two sentences on what the queue did; **Decisions** (the ground sheets are hash sub-routes `#/setup/<sheet>` per system; the activation action picker and game tabs stay local state because they are inline choices, not sheets; `PublicStatusView` replaced the old workspace; prettier added as a dev dependency for `src/components/ground/` only); **Work items** table `Item | What | Specs | Status | Notes` for the five items (status `done` only when every spec for it reports `complete` and a spot check of one main file per spec agrees; otherwise `partial` with what is missing, or `not run`; say that specs 105 and 123 were written, not run, by the queue); **Bundle** (the measured line, with the Phase 5 numbers 137.3 / 147 and 195.3 / 196 as "before"); **Flaky tests** (the three measured causes from `README-cleanup.md` item 5 and which spec fixed which; say the 5-run proof is recorded by the owner's session, not by this queue); **Not verified** (the union of the reports: jsdom with mocked API calls; no Playwright run by the queue; no device); **Found and left** (open items from the reports' "Needs from others" and "Decisions", one bullet each); **Next**: one line.
4. Append `(closed in the post-redesign cleanup)` to the older "Found and left" bullets named under Read, only where this queue's reports show the item done.
5. Write `project/specs/reports/199.md` naming which items are `done`, `partial` and `not run`, quoting the step 1 line and the step 2 line.

## Acceptance

The roadmap diff is one inserted section plus the appended markers. Nothing is claimed that a report did not say. Report 199 exists and states the bundle result.
