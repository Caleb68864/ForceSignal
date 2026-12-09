# Spec 51 - The ship editor, four steps (work package 3.4)

Task: L51
Depends: 48, 50
Verify: src/ForceSignal.Web/src/components/setup/ShipEditor.test.tsx
Requires: src/ForceSignal.Web/src/components/setup/ShipEditor.tsx src/ForceSignal.Web/src/components/setup/ShipEditor.css src/ForceSignal.Web/src/components/setup/ShipEditor.test.tsx

## Goal

A full-screen ship editor for setup that creates or edits one ship in four short steps, two columns of fields at 390 px, with the draft kept in the component and a prompt before unsaved changes are thrown away.

## Read

- `project/specs/README.md`: "Binding names" (`ShipEditor` props, the text table: steps, `Back`, `Next`, `Save ship`, titles `Add ship` / `Edit ship`, close label `Back to your force`, confirm `Discard your changes to this ship?`).
- `src/ForceSignal.Web/src/components/ShipCard.tsx`: the four groups and `shipFormFromShip`, `captureShipState` (spec 50 exports them), and the old `ShipEditor`'s drift notice (`drifted`, `openedWith`) which you port.
- `components/setup/SetupSheet.tsx` (spec 48). `src/ForceSignal.Web/src/constants.ts` (`defaultShipForm`: the blank form; the `seed` prop is what the caller passes for a new ship).
- `src/ForceSignal.Web/src/components/shipFormBounds.test.tsx` for how field limits are tested.

## Allowed files

- `src/ForceSignal.Web/src/components/setup/ShipEditor.tsx`, `ShipEditor.css`, `ShipEditor.test.tsx` (new)
- `project/specs/reports/51.md`

## Behaviour

Props: `ship` (null for a new ship), `fleets` (my fleets), `rules`, `seed` (the starting `ShipForm` for a new ship; ignored when `ship` is set), `onSave(form, fleetId)` and `onClose`. The editor is a `SetupSheet` titled `Add ship` (ship null) or `Edit ship`, with `closeLabel="Back to your force"`.

State: `form` (seeded once: `ship ? shipFormFromShip(ship) : seed`, never re-seeded), `step` 0 to 3, `pending`, `error`, `fleetId`.
A **step bar** (`<ol className="ship-steps" aria-label="Ship editor steps">`, four `<li>`) shows `Identity and drive`, `Hull and systems`, `Weapons`, `Start position`; the current one has `aria-current="step"`; each is a button that jumps to that step. Under it, the current step's fields inside `<div className="profile-fields ship-step-fields">`: step 0 `ShipIdentityFields`, 1 `ShipHullFields`, 2 `ShipWeaponFields`, 3 `ShipStartFields` (all from `ShipCard.tsx`, passing `form`, `onChange={setForm}`, `rules`).
Step 0 also shows, **new ship only**: when `fleets.length === 0`, the fleet identity inputs `Fleet name`, `Faction`, `Fleet color` bound to `form.fleetName`, `form.faction`, `form.fleetColor`; when `fleets.length > 1`, a `<select aria-label="Fleet">` of the fleets (default the first); with exactly one fleet nothing is shown and `fleetId` is that fleet's id. `fleetId` passed to `onSave` is null when there is no fleet yet.
Footer (inside `SetupSheet`'s `footer`): `Back` (disabled on step 0), `Next` (step 0 to 2; on step 3 it is replaced by `Save ship`). `Save ship` is also available as a secondary button on every step once the form is dirty or the ship is new (label `Save ship`; there is only ever one button of that name on screen: on the last step it is the primary).
Save: ignored while `pending`; sets `pending`, awaits `onSave(form, fleetId)`; on `null` calls `onClose()`; on a string shows `<p role="alert" className="setup-error">{text}</p>` and stays. For an existing ship, if the live `ship` prop's `captureShipState` differs from the one at open, show the drift alert from the old editor (same text, `role="alert"`), and `Save ship` asks `window.confirm('<name> has changed since you opened this. Save anyway and overwrite those changes?')` first.
**Dirty** means `JSON.stringify(form) !== JSON.stringify(initialForm)` where `initialForm` is the seed at open. Closing (the sheet's close button or Escape) when dirty calls `window.confirm('Discard your changes to this ship?')` and only closes on true; when clean it closes at once. After a successful save the editor is clean (close without asking).

CSS (`ShipEditor.css`): `.ship-step-fields` is a two-column grid at every width (`grid-template-columns: repeat(2, minmax(0, 1fr))`), labels full-width inputs; wide items (`.weapon-editor`, `.preset-strip`, the fleet block) span both columns; each step must fit in two viewports at 390 x 844. The step bar scrolls horizontally if it has to; each step button is at least 44 px high.

No default values for any rule: a new ship's numbers come from `seed` as given.

## Tests (11), `ShipEditor.test.tsx` (jsdom; titles `test_NN_...`)

1. `test_01_a_new_ship_opens_on_the_identity_step_titled_add_ship`
2. `test_02_an_existing_ship_is_seeded_from_the_ship_and_titled_edit_ship`
3. `test_03_next_and_back_walk_the_four_steps_and_the_step_bar_marks_the_current_one`
4. `test_04_a_step_button_jumps_straight_to_its_step_and_the_draft_survives_the_walk`: type a name, go to step 3 and back, the name is still there.
5. `test_05_save_ship_on_the_last_step_posts_the_form_and_the_fleet_id_and_closes_on_success`
6. `test_06_a_refusal_shows_an_alert_and_stays_open_and_a_second_save_is_ignored_while_pending`
7. `test_07_fleet_inputs_show_only_for_a_new_ship_with_no_fleet_and_a_select_for_two_fleets`
8. `test_08_closing_a_dirty_editor_asks_and_a_no_keeps_it_open`
9. `test_09_closing_a_clean_editor_does_not_ask`
10. `test_10_a_drifted_ship_shows_the_alert_and_asks_before_saving`
11. `test_11_the_editor_adds_no_value_the_seed_did_not_have`: seed with `defaultShipForm` and save unchanged; the posted form equals the seed (no defaulting).

## Acceptance

Tests 01 to 11 exist and pass; `tsc`, `eslint` clean; CSS imported; nothing else changed.
