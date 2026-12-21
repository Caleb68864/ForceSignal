# Spec 81 - The next-step line knows which side this phone plays (work package 5.3)

Task: L81
Depends: 80
Verify: src/ForceSignal.Web/src/lib/groundNextStep.test.ts src/ForceSignal.Web/src/lib/libSurface.test.ts
Requires: src/ForceSignal.Web/src/lib/groundNextStep.ts

## Goal

`groundNextStep` says what the table does next. With a side preference it must also say whether it is *this phone's* move, so the action bar can read "Your move" or
"Waiting for red". The server is not asked and nothing is enforced (D7).

## Read

- `project/specs/README-p5.md`, "`lib/groundNextStep.ts` additions" (binding) and "`lib/groundSide.ts`".
- `src/ForceSignal.Web/src/lib/groundNextStep.ts` and `groundNextStep.test.ts` (all), `src/ForceSignal.Web/src/lib/groundSide.ts` (spec 80).

## Allowed files

- `src/ForceSignal.Web/src/lib/groundNextStep.ts` (edit), `src/ForceSignal.Web/src/lib/groundNextStep.test.ts` (add cases; keep every existing one unchanged)
- `project/specs/reports/81.md`

Must not change: any component, `groundSide.ts`.

## Behaviour

1. `GroundTurn` gains `activatingSide?: string | null`. `GroundStep` gains `yourMove: boolean` and `waiting: string | null`.
2. `groundNextStep(turn, unit, mySide?: GroundSide)`. Every existing return value keeps its existing fields, plus `yourMove` and `waiting` computed from the step's *named side*:
   `step.side` for `choose-first`, `activate` and `pass`; `turn.activatingSide` for `end-activation`; nobody for `begin-turn`, `end-turn`, a concluded game and `primary: null`.
3. `yourMove` is `true` and `waiting` is `null` when `mySide` is omitted, is `both`, the step names nobody, or `controlsSide(mySide, namedSide)`. Otherwise `yourMove` is
   `false` and `waiting` is `Waiting for ${namedSide}`.
4. Wording of `heading` and `you` does not change. Do not disable or hide anything: this only adds two fields.

## Tests (8) added to `groundNextStep.test.ts`

1. `test_01_no_preference_is_always_your_move`
2. `test_02_both_sides_is_always_your_move`
3. `test_03_choose_first_names_the_chooser` (chooser red, phone blue: waiting "Waiting for red"; phone red: your move)
4. `test_04_activate_and_pass_follow_the_active_side`
5. `test_05_end_activation_follows_the_activating_side`
6. `test_06_begin_turn_and_end_turn_are_anyones`
7. `test_07_a_concluded_game_waits_for_nobody`
8. `test_08_existing_wording_is_unchanged_with_a_preference` (same `heading` and `you` with and without a side)

## Acceptance

Tests 01 to 08 exist and pass; all existing cases still pass unchanged; `tsc`, `eslint` clean.
