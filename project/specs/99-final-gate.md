# Spec 99 - Final gate: the complete suites, the bundle, and the roadmap entry

Task: L99
Depends: none
After: all

## Goal

This spec runs alone, last, even if earlier specs reported `partial`. It runs a smoke check, measures the bundle, and records Phase 3 in `docs/roadmap.md` honestly. **It fixes no product code.** A failure it finds goes in its report.

## Read

- Every `project/specs/reports/NN.md` for NN in 46 to 59 (Result, Files, Decisions, Needs from others, Not verified). A missing report means that spec did not run: say so.
- `project/specs/README.md` and `project/specs/reference/PROPOSAL.md` section 8, Phase 3.
- `docs/roadmap.md`: the section `## Workflow redesign, Phase 2: the app shell` near the top. The new section goes **above** it, in the same style.
- For each spec whose report says `complete`, spot-check that its main file exists and holds what the report says (one file per spec; do not re-run tests except below).

## Allowed files

- `docs/roadmap.md` (insert one new section; no other line changes)
- `project/specs/reports/99.md`

## Steps

1. Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/setupStatus.test.ts` once and note its summary line.
2. From `src/ForceSignal.Web`: `npm run build` then `npm run check:bundle`. Copy the printed line into the report. If the budget fails, say so plainly; do not edit `scripts/check-bundle-budget.mjs`. Then delete `src/ForceSignal.Web/dist` (untracked).
3. Insert, immediately above `## Workflow redesign, Phase 2: the app shell`, a section titled `## Workflow redesign, Phase 3: the Full Thrust setup board (\`luna/2026-12-08-redesign-p3\`, 2026-12-08)` containing in this order:
   a. Two sentences: what the queue did (the setup board with four cards and full-screen sheets, the ship editor in four steps, Ready and Start battle with the lock line in the action bar, a one-row header, dead CSS removed) and that the other phases' bodies are untouched (Phases 4 and 5 replace them).
   b. **Decisions**: D9 built (a zero-number ship warns on the board and never blocks Start battle); the profile locks at the first locked order; no rules number is shipped.
   c. **Work packages**: a table `WP | What | Spec | Status | Notes` for 3.1 to 3.6 and the two Phase 2 leftovers. `done` only when every spec for the package reports `complete` and your spot check agrees; otherwise `partial` with what is missing, or `not run`. Say for 3.6 and the e2e migration that the specs were written and not run by the queue.
   d. **Bundle**: the measured line.
   e. **Not verified**: the union of the reports' "Not verified"; component tests are jsdom with mocked API calls; no Playwright run by the queue; the header's one-row height and the board's 1.5-viewport height are asserted by an e2e spec that has not run in this queue.
   f. **Found and left**: every open item from the reports' "Needs from others" and "Decisions", one bullet each. Include: the Play Map and Log tabs are not on the setup screen; browser back from the ship editor discards its draft without asking; the start-battle confirm text still lists warnings in its own wording.
   g. **Next**: one line: Phases 4 and 5 replace the play and ground bodies; `screen.ts` routes and `setupStatus` are the pattern to follow.
4. Write `project/specs/reports/99.md` (headings as in the standing rules) naming which work packages you marked `done`, `partial` and `not run`, quoting the step 1 summary line and the step 2 bundle line.

## Acceptance

The diff of `docs/roadmap.md` is one inserted section and nothing else; every `done` row is backed by `complete` reports and a spot check; report 99 exists and states the bundle result.
