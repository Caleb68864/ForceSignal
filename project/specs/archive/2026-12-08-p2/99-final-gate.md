# Spec 99 - Final gate: the complete suites, the bundle, and the roadmap entry

Task: L99
Depends: none
After: all

## Goal

This spec runs alone, last, even if earlier specs reported `partial`. It does three things: runs the complete web suite and measures the bundle, records what Phase 2 did in `docs/roadmap.md` honestly, and records the owner's 2026-12-08 decisions.
**It fixes no product code.** A failure it finds goes in its report for a repair spec.

## Read

- Every `project/specs/reports/NN.md` for NN in 32 to 45 (Result, Files, Decisions, Needs from others, Not verified). A missing report means the spec did not run: say so.
- `project/specs/README.md` (decisions, the queue table, the shell description) and `project/specs/reference/PROPOSAL.md` section 8, Phase 2 (work packages 2.1 to 2.6).
- `docs/roadmap.md`: the section `## Workflow redesign, Phases 0 and 1` near the top (the new section goes **above** it, in the same style).
- For each spec whose report says `complete`, spot-check that its main file exists and holds what the report says (one file per spec; no re-running of tests except below).

## Allowed files

- `docs/roadmap.md` (insert one new section, and the one-line change described in step 4; no other line changes)
- `project/specs/reports/99.md`

Must not change: any code, test, script, other document, or the specs.

## Steps

1. Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/screen.test.ts` once and note the summary line. (The runner runs the complete suites when the queue is quiet; this is only a smoke check that the tree builds.)
2. Build and measure, from `src/ForceSignal.Web`: `npm run build` then `npm run check:bundle`. Copy the printed line (`entry N / 147 kB gzip · lazy N / 160 kB gzip ...`) into your report. **If the script fails the budget, say so plainly; do not edit
   `scripts/check-bundle-budget.mjs`.** Then delete `src/ForceSignal.Web/dist` (it is not tracked).
3. Insert, immediately **above** the heading `## Workflow redesign, Phases 0 and 1`, a new section:
   `## Workflow redesign, Phase 2: the app shell (\`luna/2026-12-08-redesign-p2\`, 2026-12-08)` containing, in this order:
   a. Two sentences: what the queue did (Phase 2 of `forcesignal-ux/PROPOSAL.md`: four screens chosen by one function, a hash route, header, game menu, action bar, Home with recent games, the New game screen) and that the screen bodies are still the existing views, mounted in the shell.
   b. **Decisions.** The owner's D6, D7, D8 and D9 marked `(owner, confirmed 2026-12-08)`, with one line of consequence each: D6 built here (one-line legal notice with Details); D7 left for Phase 5; D8 no ground undo, no S11; D9 a zero-number ship warns and never blocks Start battle (Phase 3).
   c. **Work packages.** A table `WP | What | Spec | Status | Notes` with one row each for 2.1 to 2.6. Status is `done` only when every spec for that package reports `complete` **and** your spot check agrees; otherwise `partial` with what is missing, or `not run`.
      Notes: 2.2 includes the ground views' `onStatus`; 2.4 includes `GroundNextStep` now rendering through `ActionBar` and the deletion of `NextStepBanner`; 2.3 leaves the old `.topbar` and `.side` rules in `style.css`; 2.5 moved the legal notice to `LegalNotice.tsx` and repointed one line of `UnitIcon.test.ts`.
   d. **Bundle.** The measured line from step 2.
   e. **Not verified.** The union of the reports' "Not verified": component tests are jsdom with mocked API calls; no Playwright test, two-phone run or real device was run by the queue; the 120 px action-bar height and the touch-target sizes are written to a target and not measured.
   f. **Found and left.** Everything the reports put under "Needs from others" or "Decisions" that is still open, one bullet each. Include these known choices: a recent Full Thrust game is reopened through the room code (so an online seat shows as taken until it drops); the room chip opens the menu (copy and share live there);
      ground screens have no game menu in Phase 2; Home's Join is for Full Thrust room codes (a ground room code is joined from that engine's own screen); `style.css` still holds the dead `.topbar`, `.side` and old banner rules.
   g. **Next.** One line: Phase 3 (the Full Thrust setup board) builds on `screenFor`, the route table in `lib/screen.ts` (`sheetsFor`) and the menu's `children` slot.
4. In the earlier section `## Workflow redesign, Phases 0 and 1`, change only the **D6, D7, D8 and D9 bullets' bracket text** from `(decided by the agent 2026-12-07 (owner may revisit))` to `(owner, confirmed 2026-12-08)`. Nothing else in that section changes.
5. Write `project/specs/reports/99.md` (headings as in the standing rules) naming which work packages you marked `done`, `partial` and `not run`, quoting the step 1 summary line and the step 2 bundle line.

## Acceptance

- The diff of `docs/roadmap.md` is one inserted section plus the four bullets in step 4, and nothing else.
- Every `done` row is backed by `complete` reports and a spot check; nothing is claimed that a report did not say.
- Report 99 exists and states the bundle result.
