# Spec 99 - Fold the queue's reports into `docs/roadmap.md`

Task: L99
Depends: none
After: all

## Goal

Every spec left a report in `project/specs/reports/NN.md`. Record the outcome in `docs/roadmap.md`, honestly, so the roadmap matches the code: a work-package status table for Phases 0 and 1, the decisions
(including the ones the agent decided), what stays unverified, and what is left. This spec runs alone, last, even if some specs failed or reported `partial`. No tests are run for it; the runner checks that your report
exists. Edit nothing but the roadmap and your report.

## Read

- Every `project/specs/reports/NN.md` for NN in 01 to 28 (Result, Files, Decisions, Needs from others, Not verified). A missing report means the spec did not run: say so.
- `project/specs/README.md` (decisions D1 to D9, the overlap table, the queue table) and `project/specs/reference/PROPOSAL.md` section 8 (the work-package ids and names).
- `docs/roadmap.md`: its structure (`## <Pass name> <date> (\`branch\`)` sections, newest first, starting at "Second playtest pass 2026-11-22").
- For each spec whose report says `complete`, spot-check its main file exists and holds what the report says (one file per spec; do not re-run tests, except the one command below).

## Allowed files

- `docs/roadmap.md` (insert one new section; no other line changes)
- `project/specs/reports/99.md`

Must not change: any code, test, other document, `project/specs/reference/PROPOSAL.md`, or the specs.

## Steps

1. Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/nextStep.test.ts` once and note the summary line (a smoke check that the tree still builds; the runner has run the full suites).
2. Insert, immediately **before** the heading `## Second playtest pass 2026-11-22`, a new section:
   `## Workflow redesign, Phases 0 and 1 (\`luna/2026-12-07-redesign-p01\`, 2026-12-07)` containing, in this order:
   a. Two sentences: what the queue did (Phase 0 and Phase 1 of `forcesignal-ux/PROPOSAL.md`, built on the ship-profile lock `3a033b0`) and that the page is still one long page (Phase 2 is not started).
   b. **Decisions.** The owner's D1, D3, D4 as given in the README, and the agent's D2, D5, D6, D7, D8, D9 marked "decided by the agent 2026-12-07 (owner may revisit)", each with one line of consequence.
   c. **Work packages.** A table with columns `WP`, `What`, `Spec`, `Status`, `Notes`, one row per work package 0.1 to 0.7 and 1.1 to 1.11. Status is `done` only when that spec's report says `complete` **and** your spot check agrees;
      `partial` with what is missing; `not run` when there is no report. Notes: the overlap resolutions (0.7 superseded by spec 22's leave text; 0.1 built with D1; 1.7 server and client only, UI left for Phase 5.1; 1.10 and 1.3 staged behind flags that spec 08 removed),
      and the two rewritten tests (spec 09: the two profile-lock tests moved to "after the first locked order").
   d. **Server surface added.** One bullet list of the new or changed routes (README "Binding names").
   e. **Not verified.** The union of every report's "Not verified": component tests are jsdom with mocked API calls; server tests are in-process or in-memory test host; **no Playwright test, two-phone run or real device was run**; list the commands for a person to run
      (from report 28).
   f. **Found and left.** Everything the reports put under "Needs from others" or "Decisions" that is still open, one bullet each, and the known risks: a guest can reclaim the host's seat while the host's phone is asleep (D2, "offline" is a connection count);
      a four-word ground code is a weaker credential than the 256-bit token (D5); the main checkout's `package-lock.json` differs from this branch's; the profile-lock window now opens at the first locked order (D4 reading) and the owner may prefer the stricter FleetSetup-only rule.
   g. **Next.** Phase 2 (app shell) is next; one line each for what 5.1 will use from this queue (specs 11 to 14).
3. Do not tick, move or reword any other roadmap item; do not touch the "Audit" header block.
4. Write `project/specs/reports/99.md` (headings as in the standing rules) naming which work packages you marked `done`, `partial` and `not run`, and quoting the step 1 summary line.

## Acceptance

- The diff of `docs/roadmap.md` is one inserted section and nothing else.
- Every `done` row is backed by a `complete` report and a spot check; nothing is claimed that a report did not say.
- Report 99 exists.
