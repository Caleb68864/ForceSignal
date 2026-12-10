# Spec 98 - Final gate: complete suites, the bundle, and the roadmap entry

Task: L98
Depends: none
After: all

## Goal

Runs alone, last, even if earlier specs reported `partial`. It builds and measures, records what Phase 4 did in
`docs/roadmap.md` honestly, and fixes no product code. A failure it finds goes in its report.

## Read

- Every `project/specs/p4/reports/NN.md` for NN in 60 to 78 (Result, Files, Decisions, Needs from others, Not verified). A missing report means the spec did not run: say so.
- `project/specs/p4/README.md` (decisions, queue table) and `project/specs/reference/PROPOSAL.md` section 8, Phase 4 (WP 4.1 to 4.5).
- `docs/roadmap.md`: the newest `## Workflow redesign, ...` section near the top (the new section goes **above** it, same style).
- For each spec whose report says `complete`, spot-check that its main file exists and holds what the report says (one file per spec).

## Allowed files

- `docs/roadmap.md` (insert one new section; no other line changes)
- `project/specs/p4/reports/98.md`

Must not change: any code, test, script, other document, or the specs.

## Steps

1. Run `python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/playTabs.test.ts` once; note the summary line.
2. From `src/ForceSignal.Web`: `npm run build` then `npm run check:bundle`. Copy the printed line into your report. If the script fails the budget, say so plainly; do not edit the script. Delete `src/ForceSignal.Web/dist`.
3. Insert immediately **above** the newest redesign heading a new section:
   `## Workflow redesign, Phase 4: the Full Thrust play screens (\`luna/2026-12-08-redesign-p4\`, 2026-12-08)` containing, in order:
   a. Two sentences: what the queue did (the play screen with a phase tab, Play Map, Ships and Log bottom tabs; the Orders, Fire and Ships screens; the helm as a sheet; the debrief screen and Play again) and that setup and the ground games are other phases.
   b. **Decisions** (owner): D3 built earlier and unchanged; ending firing early stays host only; a shot is not undoable and the damage undo stays; the debrief reports what happened and says the rulebook decides, never a winner; no rule numbers shipped or defaulted; Play again re-adds fleets at their original profiles with no damage. One line of consequence each.
   c. **Work packages.** A table `WP | What | Specs | Status | Notes` with one row each for 4.1 to 4.5. `done` only when every spec for the package reports `complete` and your spot check agrees; else `partial` with what is missing, or `not run`. Notes: 4.2 includes the bar's `Lock Fleet Orders (n of m plotted)` and `Unlock and change` labels; 4.3 reuses `FiringConsole` unchanged, so `Done Firing` / `Hold Fire` keep their names; 4.5 records opening placements on the device (`lib/rematch.ts`) because the snapshot does not keep them.
   d. **Bundle.** The measured line.
   e. **Not verified.** The union of the reports' "Not verified": jsdom with mocked API calls; no Playwright test or real two-phone run by the queue.
   f. **Found and left.** Everything open from the reports' "Needs from others" and "Decisions", one bullet each. Include: `style.css` still holds the dead `.battle-over` rules; the helm sheet closes on browser back through its own history entry rather than a hash sheet (`lib/screen.ts` has no `helm` sheet); the old workspace in `main.tsx` is now FleetSetup only and Phase 3 replaces it; Play again start positions come from this device's record of turn 1 and are unknown on a device that joined later.
   g. **Next.** One line: Phase 5 gives the ground games their own play and debrief screens on the same shell.
4. Write `project/specs/p4/reports/98.md` (headings as in the standing rules) naming which work packages are `done`, `partial` and `not run`, quoting the step 1 summary line and the step 2 bundle line.

## Acceptance

- The `docs/roadmap.md` diff is one inserted section and nothing else.
- Every `done` row is backed by `complete` reports and a spot check.
- Report 98 exists and states the bundle result.
