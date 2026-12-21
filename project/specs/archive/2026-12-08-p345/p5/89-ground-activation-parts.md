# Spec 89 - Tabs, the activation screen and the action form (work package 5.4)

Task: L89
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/GroundTabs.test.tsx src/ForceSignal.Web/src/components/ground/ActivationScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundTabs.tsx src/ForceSignal.Web/src/components/ground/ActivationScreen.tsx src/ForceSignal.Web/src/components/ground/ActivationScreen.css src/ForceSignal.Web/src/components/ground/GroundTabs.test.tsx src/ForceSignal.Web/src/components/ground/ActivationScreen.test.tsx

## Goal

Three presentational parts the two views use in specs 92 and 93: **`GroundTabs`** (Roster, Numbers, Log), **`ActivationScreen`** (the activated unit's summary, an action picker, and exactly **one** action form mounted at a time) and **`ActionForm`** (a form's fields, its submit button, and the server's refusal shown right beside that button).

## Read

- `project/specs/README-p5.md`, "`components/ground/GroundTabs.tsx`, `ActivationScreen.tsx`" (binding).
- `project/specs/reference/PROPOSAL.md`, Phase 5 table row 5.4.
- `src/ForceSignal.Web/src/components/ActionBar.tsx` and `ActionBar.css` (the bar is fixed at the bottom: leave room for it; see `useStickyClearance`), `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx` around "is activated" (what the activated card holds today).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundTabs.tsx`, `ActivationScreen.tsx`, `ActivationScreen.css`, `GroundTabs.test.tsx`, `ActivationScreen.test.tsx` (new)
- `project/specs/reports/89.md`

Must not change: any view, `style.css`.

## Behaviour

1. `GroundTabs`: `<div className="ground-tabs"><div role="tablist" aria-label={label}>` with one `<button role="tab" aria-selected id aria-controls>` per tab, then a single `<div role="tabpanel" aria-labelledby>` holding only the active tab's `panel`. Inactive panels are **not mounted**. An unknown `active` id shows the first tab. Arrow Left/Right move the selection (calls `onChange`) and focus. Tab buttons are at least 44 px tall.
2. `ActivationScreen`: `<section className="ground-activation" aria-label={`${name} activation`}>` with a heading `<h2>{name} is activated</h2>`, `summary` under it, a picker `<div role="group" aria-label="Choose an action">` of toggle buttons (one per `choices`; the chosen one has `aria-pressed="true"`; `disabled` ones are disabled and show their `hint` as small text), then `children` (the single chosen form) and `footer`. It renders only what it is given: it never renders another choice's form.
3. `ActionForm`: `<div className="ground-action-form">` with `children` (the fields), then `<div className="ground-action-submit">` holding `<button type="button" disabled={disabled}>{submitLabel}</button>` and `extra`, and **directly after that row, inside the same container,** `{refusal ? <p role="alert" className="ground-refusal">{refusal}</p> : null}`. The button calls `onSubmit`.
4. The stylesheet puts the picker on one wrapping row on a phone, buttons at least 44 px tall, colour variables only.

## Tests (9)

`GroundTabs.test.tsx`: 
1. `test_01_only_the_active_panel_is_mounted`
2. `test_02_clicking_a_tab_calls_onChange`
3. `test_03_arrow_keys_move_the_selection`
4. `test_04_an_unknown_active_id_shows_the_first_tab`

`ActivationScreen.test.tsx`:
5. `test_05_it_names_the_unit_and_shows_the_summary`
6. `test_06_the_chosen_action_is_pressed_and_only_its_form_is_mounted` (two choices, two children variants rendered by a wrapper; assert the other form's text is absent)
7. `test_07_choosing_calls_onChoose_and_a_disabled_choice_shows_its_hint`
8. `test_08_the_refusal_follows_the_submit_button_in_the_same_container` (`querySelector('.ground-action-submit').nextElementSibling` is the alert, inside `.ground-action-form`)
9. `test_09_submit_calls_onSubmit_and_disabled_blocks_it`

## Acceptance

Tests 01 to 09 pass; `tsc`, `eslint` clean.
