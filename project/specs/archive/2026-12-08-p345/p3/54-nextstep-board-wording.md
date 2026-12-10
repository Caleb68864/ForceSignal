# Spec 54 - Setup wording for the board, and the Start battle lock line (work package 3.5)

Task: L54
Depends: none
Verify: src/ForceSignal.Web/src/lib/nextStep.test.ts src/ForceSignal.Web/src/lib/barModel.test.ts
Requires: src/ForceSignal.Web/src/lib/nextStep.ts src/ForceSignal.Web/src/lib/barModel.ts

## Goal

The action bar's setup sentences still point at the old one-page setup ("open Rules profile -> Edit numbers", "Fleet setup -> Add ship"). Make them name the board's cards, and give Start battle its one-line statement of what it locks.

## Read

- `project/specs/README.md`: "Bar wording (spec 54)". `src/ForceSignal.Web/src/lib/nextStep.ts` (`nextStep` FleetSetup case, `MatchCommands`, `commandsForPhase`), `lib/barModel.ts`, and both test files.

## Allowed files

- `src/ForceSignal.Web/src/lib/nextStep.ts`, `src/ForceSignal.Web/src/lib/nextStep.test.ts`
- `src/ForceSignal.Web/src/lib/barModel.ts`, `src/ForceSignal.Web/src/lib/barModel.test.ts`
- `project/specs/reports/54.md`

## Behaviour

**nextStep.ts, `nextStep()` FleetSetup case.** Only these three sentences change; everything else (headings, ready and waiting sentences, `yourMove`) stays.

- Host, rules incomplete: `Enter the rules numbers first: open Rules numbers on the board and type your rulebook's numbers, then save.`
- No ships of mine: `Open Your force on the board and add your ships, then press Ready.`
- Ships, not ready: `You have <n> ship(s). When your force is complete, press Ready.`

**MatchCommands** gains `startLockLine: string | null`. In `commandsForPhase`'s FleetSetup case it is the exact string `Start battle locks the rules numbers and the table. Ship profiles lock when the first order is locked.` whenever `start` is `'primary'` or `'secondary'`, else null; every other return (and the `none` object) has `startLockLine: null`. `startSummary` (the confirm text) is **unchanged**.
**barModel.ts**: when `commands.start === 'primary'` the model's `hint` is `commands.startLockLine`; when `start` is `'secondary'` the hint stays `commands.startBlocker` as today.

Warnings never block Start battle (decision D9): do not add any blocker.

## Tests

Update, keeping their intent, the existing assertions that quote the three old sentences, and the object literals in `barModel.test.ts` and `nextStep.test.ts` that build a `MatchCommands` (add `startLockLine: null`). List each changed test in the report. Never weaken an assertion.
Add (numbers continue from 40):

`nextStep.test.ts`
1. `test_41_the_host_with_blank_rules_is_told_to_open_rules_numbers_on_the_board`
2. `test_42_a_guest_with_blank_rules_still_waits_for_the_host`
3. `test_43_no_ships_points_at_your_force_and_ready`
4. `test_44_ships_but_not_ready_says_press_ready`
5. `test_45_start_lock_line_is_set_for_a_primary_and_a_secondary_start_and_null_otherwise`: host ready and everyone ready; host ready with a guest not ready; guest; host not ready; a non-setup phase.
6. `test_46_a_ship_with_hull_zero_does_not_change_the_start_command`: start is still `primary`.

`barModel.test.ts`
7. `test_21_a_primary_start_carries_the_lock_line_as_its_hint`
8. `test_22_a_blocked_start_keeps_its_blocker_not_the_lock_line`

## Acceptance

All tests in both files pass; `tsc` and `eslint` clean (every other file that builds a `MatchCommands` still type-checks; if one outside the allowed files fails, say so under "Needs from others"); no other file changed.
