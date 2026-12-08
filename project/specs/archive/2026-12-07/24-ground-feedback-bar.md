# Spec 24 - Ground games: the last status or refusal shows inside the sticky next-step bar (work package 0.5)

Task: L24
Depends: none
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx

## Goal

In StarGrunt the Fire button is about 2,590 px down the page and the line that reports a refused shot is about 527 px, so pressing Fire with no firepower
die showed nothing on screen (proposal P4, `sg-13`). The sticky next-step bar (`GroundNextStep`) is always in view. Put the last status or refusal **inside the
bar**, with a live-region role, as well as leaving it where it is.

## Read

- `src/ForceSignal.Web/src/components/ground/GroundNextStep.tsx` (all of it, 40 lines).
- `StarGruntView.tsx`: `say`, `fail`, `run` (~lines 215-260), `message`/`messageIsError` state (~line 177), the two `ground-status` paragraphs (~lines 501 and 575),
  the `GroundNextStep` use (~line 550). `DirtsideView.tsx`: the same (state ~line 74, paragraphs ~lines 581 and 684, `GroundNextStep` ~line 630).
- `components/NextStepBanner.tsx` (Full Thrust's banner: how it renders `notice` with `role` alert or status; copy the idea, not the code).
- `StarGruntView.test.tsx` lines ~100-125 and ~380-420, `DirtsideView.test.tsx` lines ~55-115 (the `findByRole('alert')` assertions you must keep green).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundNextStep.tsx` (edit: an optional prop)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`, `DirtsideView.tsx` (edit: pass the message to the bar in the **game** view; adjust the in-place paragraph)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`, `DirtsideView.test.tsx` (edit only assertions this change makes false, keeping their intent)
- `src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx` (new)
- `project/specs/reports/24.md`

Must not change: `groundNextStep.ts`, the setup (no game) screens, CSS, server files.

## Behaviour

1. `GroundNextStep` takes an optional `notice?: { text: string; isError: boolean } | null`. When `notice?.text` is non-empty it renders, inside the same
   `<section>` after the guide, `<p className={notice.isError ? 'next-step-notice error' : 'next-step-notice'} role={notice.isError ? 'alert' : 'status'}>{notice.text}</p>`.
   (Class names reuse the Full Thrust banner's; no new CSS.) With no text it renders nothing extra.
2. In the **game** view of each engine pass `notice={{ text: message, isError: messageIsError }}`.
3. The in-place `ground-status` paragraph in the game view keeps its text and class but loses its `role` and `aria-live` and gets `aria-hidden="true"`, so the message is announced once
   (by the bar), not twice. The paragraphs in the setup (no game) screens are **unchanged**.
4. A success clears as it does today (`say('')` when there is nothing to say); a refusal stays until the next command, as today.

Worked example: StarGrunt turn in progress, Fire pressed with no firepower die -> the server refuses -> `fail` sets the message -> the bar (sticky, at the top of the viewport) shows the
refusal sentence with `role="alert"`; the old line at the bottom of the card shows it too but is `aria-hidden`. The next successful command replaces both with its log line.

## Tests (12) in `GroundFeedbackBar.test.tsx` (copy the mocking from `DirtsideAssault.test.tsx` lines 1-142; titles `test_NN_...`)

Tests 1 to 3 render `GroundNextStep` alone; 4 to 9 render `StarGruntView`; 10 to 12 render `DirtsideView`.

1. `test_01_no_notice_renders_no_notice_element`.
2. `test_02_a_status_renders_as_a_status_role_inside_the_bar`.
3. `test_03_a_refusal_renders_as_an_alert_role_inside_the_bar`.
4. `test_04_a_refused_shot_shows_its_sentence_inside_the_bar` (StarGrunt: mock `api.fire` to reject with an `ApiRequestError`).
5. `test_05_the_bar_alert_is_the_only_alert_in_the_game_view`.
6. `test_06_the_in_place_line_is_aria_hidden_and_has_no_role`.
7. `test_07_a_following_success_replaces_the_refusal_in_the_bar`.
8. `test_08_a_command_with_no_note_and_no_log_leaves_the_bar_without_a_notice`.
9. `test_09_the_setup_screen_alert_is_unchanged` (no game: the paragraph still has `role="alert"` for a refusal).
10. `test_10_a_refused_dirtside_command_shows_inside_the_bar`.
11. `test_11_the_dirtside_in_place_line_is_aria_hidden`.
12. `test_12_the_dirtside_setup_screen_alert_is_unchanged`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.
- The game view has one alert at a time.

## Not to do

No CSS. No change to `say`/`fail`/`run` semantics. Do not touch the setup screens (spec 25 reorders them).
