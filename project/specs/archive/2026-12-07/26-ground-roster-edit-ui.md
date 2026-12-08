# Spec 26 - Ground games: Edit and Remove on each roster card while the game is at turn 0 (work package 1.6, UI half)

Task: L26
Depends: 11, 25
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx

## Goal

Spec 11 added `removeUnit`/`replaceUnit` (StarGrunt) and `removePlatoon`/`replacePlatoon` (Dirtside) to the API clients. Put **Remove** and **Edit** on the roster cards while the game is at turn 0
(`snapshot.turnNumber === 0`). Edit loads the unit's values back into the existing Add form and saves with a replace call. After turn 1 opens there is nothing to show (the server would refuse).

## Read

- `StarGruntView.tsx`: the roster rendering (search for the unit cards and the `Add unit` form: `addUnit`, the form state), `snapshot.units` shape in `types.ts` (`StarGruntSnapshot`), `run`.
- `DirtsideView.tsx`: the platoon roster and `Add platoon` form (`addPlatoon`), `DirtsideSnapshot` platoon shape; `components/ground/DirtsideElementCards.tsx` if the cards live there.
- `lib/starGruntApi.ts` `removeUnit`, `replaceUnit`; `lib/dirtsideApi.ts` `removePlatoon`, `replacePlatoon` (spec 11).
- `StarGruntView.test.tsx` and `DirtsideView.test.tsx` for how the add form is driven.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`, `DirtsideView.tsx` (edit: roster cards, the add form's edit mode)
- `src/ForceSignal.Web/src/components/ground/DirtsideElementCards.tsx` (edit only if the platoon cards are rendered there)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`, `DirtsideView.test.tsx` (edit only assertions this change makes false)
- `src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx` (new)
- `project/specs/reports/26.md`

Must not change: `lib/*Api.ts`, CSS, server files, anything outside the roster and its add form.

## Behaviour

For each engine (a unit is a StarGrunt unit or a Dirtside platoon):

1. While `snapshot.turnNumber === 0`, each roster card shows two ghost buttons, `Edit` and `Remove` (aria-labels `Edit {name}` and `Remove {name}`), `disabled={busy}`. After turn 0, neither
   appears.
2. **Remove**: `window.confirm(`Remove ${name} from the table?`)`; on true `run(() => api.removeUnit(game, id), `${name} removed.`)` (Dirtside: `removePlatoon`).
3. **Edit**: copies the unit's values into the existing Add form's state, sets an `editingUnitId` state, and changes the form's submit button text from `Add Unit` (`Add Platoon`) to `Save Unit`
   (`Save Platoon`) and shows a `Cancel Edit` ghost button. The id field is read-only while editing. Submitting calls `api.replaceUnit(game, editingUnitId, unit)` (`replacePlatoon`) instead of
   `addUnit`, with note `${name} updated.`; success clears `editingUnitId` and resets the form as Add does today. Cancel Edit clears it and resets the form.
4. A refusal shows through the existing `fail` path (and, with spec 24, in the bar). If the unit being edited disappears from the next snapshot (the other phone removed it), the form leaves edit mode.
5. Field mapping must round-trip exactly: every die and name the Add form sends, the Edit form loads from the snapshot (find the snapshot fields for dice and figures; do not invent defaults for
   anything the snapshot does not carry: leave that field empty, as a blank Add form does).

Worked example: StarGrunt at turn 0 with units Alpha (red) and Bravo (blue). Tap Edit on Alpha -> the form shows Alpha's values and `Save Unit`; change the quality die and Save -> `PUT /api/stargrunt/games/<id>/units/alpha`
(via `replaceUnit`) -> the roster shows the new value. Tap Remove on Bravo -> confirm -> `DELETE .../units/bravo`. After Begin Turn, neither button is on any card.

## Tests (12) in `GroundRosterEdit.test.tsx` (copy the mocking from `DirtsideAssault.test.tsx`; titles `test_NN_...`)

StarGrunt 1 to 6, Dirtside 7 to 12 (same checks):

1. `test_01_stargrunt_cards_have_edit_and_remove_at_turn_zero`.
2. `test_02_stargrunt_no_buttons_once_a_turn_has_begun`.
3. `test_03_stargrunt_remove_confirms_then_calls_remove_unit`.
4. `test_04_stargrunt_edit_loads_the_unit_into_the_form_and_save_calls_replace_unit_with_the_edited_values`.
5. `test_05_stargrunt_cancel_edit_resets_the_form_and_adds_nothing`.
6. `test_06_stargrunt_a_refusal_shows_and_leaves_the_form_in_edit_mode`.
7. `test_07_dirtside_cards_have_edit_and_remove_at_turn_zero`.
8. `test_08_dirtside_no_buttons_once_a_turn_has_begun`.
9. `test_09_dirtside_remove_confirms_then_calls_remove_platoon`.
10. `test_10_dirtside_edit_loads_the_platoon_and_save_calls_replace_platoon`.
11. `test_11_dirtside_cancel_edit_resets_the_form`.
12. `test_12_dirtside_an_edited_platoon_that_vanishes_from_the_snapshot_leaves_edit_mode`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.

## Not to do

No numbers or profile editing (Phase 5). No change to the Add form's behaviour when not editing. No CSS.
