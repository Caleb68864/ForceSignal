# Spec 85 - The ground debrief screen (work package 5.5)

Task: L85
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/GroundDebriefScreen.test.tsx src/ForceSignal.Web/src/components/ground/groundDebrief.test.ts
Requires: src/ForceSignal.Web/src/components/ground/GroundDebriefScreen.tsx src/ForceSignal.Web/src/components/ground/groundDebrief.ts src/ForceSignal.Web/src/components/ground/GroundDebriefScreen.css src/ForceSignal.Web/src/components/ground/GroundDebriefScreen.test.tsx src/ForceSignal.Web/src/components/ground/groundDebrief.test.ts

## Goal

When a ground game is concluded the shell's screen is `debrief`. Build that screen for the ground games **in its own file** (Full Thrust's `DebriefScreen.tsx` belongs to another agent: do not touch or import it). It reports what is on the table (units remaining per side), offers the log export, and says plainly that the rulebook decides. **No victory computation: no winner, no victor, no score, no "won" or "lost" anywhere.**

## Read

- `project/specs/README-p5.md`, "`components/ground/GroundDebriefScreen.tsx`, `groundDebrief.ts`" (binding), "Decisions".
- `src/ForceSignal.Web/src/types.ts`: `StarGruntSnapshot`, `StarGruntUnit` (`figuresAlive`, `fullStrength`), `DirtsideSnapshot`, `DirtsidePlatoonState` (`elements`, `isDestroyed` per element), `concluded`, `log`, `logStart`.
- `src/ForceSignal.Web/src/components/ground/GroundLog.tsx` (reuse it for the log), `src/ForceSignal.Web/src/lib/format.ts` (`downloadText`: the view calls it later, you only produce the text and name), `src/ForceSignal.Web/src/components/ActionBar.css` / `HomeScreen.css` for the stylesheet conventions.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundDebriefScreen.tsx`, `GroundDebriefScreen.css`, `groundDebrief.ts`, `GroundDebriefScreen.test.tsx`, `groundDebrief.test.ts` (all new)
- `project/specs/reports/85.md`

Must not change: any other file (not `DebriefScreen.tsx`, not a view).

## Behaviour

1. `groundDebrief.ts` as in the README. Sides come in the snapshot's `sides` order, then any other side named by a unit. `unitsRemaining` counts units not `out`. A snapshot without `concluded` gives `concludedBy: ''` and `concludedAt: ''` (the screen is only mounted for concluded games; do not throw). `logExportName`: lower-case slug of the name (letters and digits, other runs become `-`, trimmed), then `-log.txt`; an empty slug becomes `ground-game`. `logExportText`: first lines `<name>`, `<System label> - turn <n>`, `Ended by <concludedBy>` (omit when blank), a blank line, then `log` one entry per line, ending in one newline. Use the labels "StarGrunt II" and "Dirtside II".
2. `GroundDebriefScreen` (`section.ground-debrief`, `aria-label="Game over"`): a heading `Game over`; a line `Ended by <concludedBy> after turn <n>.` (just `Ended after turn <n>.` when blank); for each side a block with the side's name, `<unitsRemaining> of <unitsTotal> units remaining`, and a list of its units each as `<name>: <remaining> of <total>` (and `out` after it when `out`); the paragraph `ForceSignal does not decide who won. Your rulebook's victory conditions do; count what is left on the table against them.`; buttons `Export log` (`onExportLog`) and `Back to Home` (`onHome`); then a `<details>` `Game log` with `GroundLog` inside (closed by default). A game with no units on a side still shows that side with `0 of 0 units remaining`.
3. The stylesheet follows the repo's component-css convention (colour variables only, phone width first, 44 px minimum height on both buttons).

## Tests (10): `groundDebrief.test.ts` 01 to 05, `GroundDebriefScreen.test.tsx` (jsdom) 06 to 10

1. `test_01_stargrunt_units_remaining_count_the_living`
2. `test_02_dirtside_units_remaining_count_platoons_with_an_element_left`
3. `test_03_sides_keep_the_snapshot_order_and_include_a_stray_side`
4. `test_04_log_export_name_is_a_slug` (including an empty name)
5. `test_05_log_export_text_has_the_header_then_every_log_line`
6. `test_06_it_reports_units_remaining_per_side`
7. `test_07_it_says_the_rulebook_decides_and_never_names_a_winner` (the required sentence is present; with that one sentence removed, the rendered text matches none of `/winner|victor|score|\bwins\b|\bwon\b/i`)
8. `test_08_export_log_and_back_to_home_call_their_handlers`
9. `test_09_the_log_is_in_a_closed_details`
10. `test_10_a_game_ended_by_nobody_named_still_renders`

## Acceptance

Tests 01 to 10 pass; `tsc`, `eslint` clean; nothing in the new files computes who won.
