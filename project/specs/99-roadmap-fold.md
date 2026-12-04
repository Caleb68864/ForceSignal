# Spec 99 - Fold the queue's reports into `docs/roadmap.md`

Task: L99
Depends: none
After: all

## Goal

Spec 01 left its result in `project/specs/reports/01.md`. Record the outcome in
`docs/roadmap.md` so the roadmap matches the code. This spec runs alone, last, even if 01 failed.
No tests are run for it; the runner checks that your report exists. Edit nothing but the roadmap
and your report.

## Read

- `project/specs/reports/01.md` (Result, Files, Needs from others, Not verified)
- `docs/roadmap.md`: the "Deliberately left" bullet "**Two parts of F24.**" (~line 2016) and the
  table row "F24 accessibility regression in the Dirtside screens" (~line 1967)
- The files spec 01 says it changed (confirm they exist and contain what the report says)

## Allowed files

- `docs/roadmap.md`
- `project/specs/reports/99.md`

Must not change: any code, any test, any other document.

## Steps

1. Read report 01. Confirm by looking at the files that
   `src/ForceSignal.Web/src/components/ground/DirtsideAssaultPanel.tsx` has a layout effect that
   focuses the panel and that `DirtsideAssaultFocus.test.tsx` exists with tests `test_01` to
   `test_08`. Run the focused test file once with
   `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx`
   and record the summary line.
2. **Only if** report 01's Result starts with `complete` and step 1 agrees: edit the bullet
   "**Two parts of F24.**" in `docs/roadmap.md`. Keep its text, and append this sentence after
   "design pass rather than a tail edit." (replace `<date>` with today's date from `date +%F`):

   `*Focus half closed <date> on luna/2026-12-04:* the Close assault panel now takes focus when a stage change removes the button that had it and focus fell to the page, so the next Tab starts inside the panel (DirtsideAssaultPanel.tsx; DirtsideAssaultFocus.test.tsx, tests 01-05 fail without it). Component tests in jsdom only; not seen in a real browser or with a screen reader. The Enter-submits-nothing half is still open.`

   Then in the F24 table row, change `Two parts left, below.` to `One part left, below (focus on the assault panel closed).`
3. If report 01's Result is anything other than `complete`, change nothing in the roadmap except to
   append to the same bullet: `*Attempted <date> on luna/2026-12-04, not complete: see project/specs/reports/01.md.*`
4. Do not tick, move or reword any other roadmap item.
5. Write `project/specs/reports/99.md` (headings as in the standing rules) saying which of step 2 or
   3 applied and quoting the final test summary line.

## Acceptance

- The roadmap bullet says what is true of the code, no more; no other line of `docs/roadmap.md` changed
  (the diff is the one appended sentence and the one table cell).
- Report 99 exists.
