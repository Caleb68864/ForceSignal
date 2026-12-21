# Spec 82 - The ground action bar says "Your move" or "Waiting for red" (work package 5.3)

Task: L82
Depends: 81
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/GroundSideBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundSideBar.test.tsx

## Goal

`GroundNextStep` renders the step through `ActionBar`. Pass the new `yourMove` and `waiting` through so the bar reads right. The views are wired to a side in specs 94 and 95; this spec only makes the bar component honour the step.

## Read

- `project/specs/README-p5.md`, "`components/ground/GroundNextStep.tsx`".
- `src/ForceSignal.Web/src/components/ground/GroundNextStep.tsx`, `src/ForceSignal.Web/src/components/ActionBar.tsx` (do not edit), `src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx`.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundNextStep.tsx` (edit), `src/ForceSignal.Web/src/components/ground/GroundSideBar.test.tsx` (new)
- `project/specs/reports/82.md`

Must not change: `ActionBar.tsx`, the views, any existing test.

## Behaviour

`<ActionBar ... yourMove={step.yourMove ?? true} waiting={step.waiting ?? null} />`. The action button stays enabled exactly as the caller set it: **no side ever disables a button** (D7). A step with no `yourMove` (an older caller) behaves as today.

## Tests (5) in `GroundSideBar.test.tsx` (jsdom; render `GroundNextStep` directly)

1. `test_01_your_move_class_when_it_is_this_phones_move` (`.action-bar.your-move`)
2. `test_02_waiting_text_when_it_is_the_other_side` (text `Waiting for red`, no `your-move` class)
3. `test_03_the_button_stays_pressable_when_waiting` (click calls the handler)
4. `test_04_a_step_without_the_new_fields_is_your_move`
5. `test_05_heading_and_you_line_are_unchanged`

## Acceptance

Tests 01 to 05 pass; the two existing ground bar test files pass unchanged; `tsc`, `eslint` clean.
