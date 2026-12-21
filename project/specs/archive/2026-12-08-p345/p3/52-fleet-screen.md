# Spec 52 - The Your force sheet (work package 3.3)

Task: L52
Depends: 46, 48
Verify: src/ForceSignal.Web/src/components/setup/FleetScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/setup/FleetScreen.tsx src/ForceSignal.Web/src/components/setup/FleetScreen.css src/ForceSignal.Web/src/components/setup/FleetScreen.test.tsx

## Goal

The full-screen "Your force" sheet: the player's ships with their points and warnings, Add ship, per-ship Edit, Duplicate and Remove, fleet rename, remove and new fleet, and import, export and the device library folded under one "Bring or save a fleet" section. It replaces the old fleet setup workflow in `main.tsx`.

## Read

- `project/specs/README.md`: "Binding names" (`FleetScreen` props, `FleetActions`, `SetupResult`, the text table; the confirm strings and button names are exact).
- `src/ForceSignal.Web/src/main.tsx`: the block `<section className="setup-workflow" ...>` (search `setup-workflow`) is what this replaces. Read it for the exact wording and behaviour of New Fleet, Rename Fleet, Remove Fleet, the shipyard summary, Fleet transfer (Export JSON, Export CSV, Save Fleet To Library, Import Fleet, the file input `accept`, the privacy notes) and the Fleet library rows. Do not edit `main.tsx`.
- `src/ForceSignal.Web/src/lib/setupStatus.ts` (`shipSetupWarnings`), `lib/fleetMath.ts` (`fleetPoints`, `shipsPoints`), `types.ts` (`SavedFleet`), `components/setup/SetupSheet.tsx`, `components/setup/types.ts`.

## Allowed files

- `src/ForceSignal.Web/src/components/setup/FleetScreen.tsx`, `FleetScreen.css`, `FleetScreen.test.tsx` (new)
- `project/specs/reports/52.md`

## Behaviour

`FleetScreen` renders `SetupSheet` titled `Your force`. All data comes in by props; it holds only UI state (the new-fleet form, the rename form, the last error, a `pending` flag).

1. **Summary strip** under the title: `<n> ship(s) · <points> points` and ` of <limit>` when `pointsLimit > 0`. When over the limit add `<over> over` in amber text (a warning, nothing blocks).
2. **Add ship**: a primary button `Add ship` (calls `onAddShip`). Directly under it, when `ships.length === 0`, the line `No ships yet. Add one, or bring a fleet below.`
3. **Ships, grouped by fleet** in the order of `fleets`. Each fleet is `<section className="fleet-group" aria-label={fleet.name}>` with `<h3>{fleet.name}</h3>` and a small faction line (`No faction` when empty). A fleet with no ships shows `No ships in this fleet.` Each ship is `<li className="fleet-ship">` showing the name, class (`Unclassified` when none), `<pointsValue> pts`, and its `shipSetupWarnings(ship)` as an amber `<ul className="setup-warnings">`; buttons `Edit` (`aria-label` `Edit <name>`, calls `onEditShip(ship)`), `Duplicate` (`Duplicate <name>`, `actions.duplicateShip`) and `Remove` (`Remove <name>`; `window.confirm('Remove <name> from your fleet? This cannot be undone.')` then `actions.removeShip`). Destroyed ships do not occur in setup; ignore the case.
4. **Fleet options** per fleet inside `<details className="fleet-options"><summary>Fleet options</summary>`: `Rename Fleet` (opens an inline form `Fleet name`, `Faction`, button `Save Name`, `Cancel Rename`; calls `actions.renameFleet(fleet, {name, faction})`) and `Remove Fleet` (`window.confirm('Remove <fleet> and its <n> ship(s)? This cannot be undone.')`, singular `1 ship`, then `actions.removeFleet`).
5. **New fleet**: a ghost button `New Fleet` that toggles an inline form `Fleet name` (default `Fleet <fleets.length + 1>`), `Faction`, `Fleet color` (`<input type="color">`, default the colour `#47f1ff` that `main.tsx` already uses for new fleets), button `Create Fleet` (`actions.createFleet`). Shown only when `fleets.length > 0` (the first fleet is made by the ship editor).
6. **Bring or save a fleet**: `<details className="fleet-transfer"><summary>Bring or save a fleet</summary>`, closed by default, holding: per fleet with ships the buttons `Export JSON`, `Export CSV` (call `actions.exportFleet(fleet, 'json' | 'csv')`) and `Save Fleet To Library` (`actions.saveFleetToLibrary(fleet)`); when there are several fleets each button's `aria-label` ends with ` - <fleet name>`; the button `Import Fleet` (clicks a hidden `<input type="file" className="file-input" accept=".json,.csv,application/json,text/csv" aria-label="Fleet file">`; choosing a file calls `actions.importFleet(file)` and clears the input value); the privacy note `Imports are for user-owned fleet data. Do not bundle official fleet lists, SSDs, logos, artwork, or copied rule text.`; then `Fleet library - this device` rows (name, `<n> ship(s) - <points> pts` plus ` - <over> over` when a limit is set and exceeded, buttons `Bring` and `Remove`) or, with an empty library, `Save a fleet to build a device library you can bring to any future match.`
7. Every `Promise<SetupResult>` action: while pending, all this screen's action buttons are disabled; on a string result show it in `<p role="alert" className="setup-error">` at the top of the body; on `null` clear the error (and close any inline form that action belongs to).

CSS: a single column; ship rows have 44 px buttons; at 390 px a ship row's three buttons sit on one line under the name.

## Tests (12), `FleetScreen.test.tsx` (jsdom; titles `test_NN_...`; build data with `src/test/setupFixtures.ts`)

1. `test_01_title_summary_and_the_add_ship_button`
2. `test_02_over_the_limit_says_how_far_over_and_blocks_nothing`
3. `test_03_ship_rows_show_name_class_and_points`
4. `test_04_a_hull_zero_ship_shows_its_warning_on_its_row_and_every_button_stays_enabled`
5. `test_05_edit_calls_with_the_ship_and_duplicate_calls_the_action`
6. `test_06_remove_confirms_with_the_exact_text_and_a_no_does_nothing`
7. `test_07_a_refusal_shows_an_alert_and_a_success_clears_it`
8. `test_08_fleets_group_their_ships_and_remove_fleet_confirms_with_the_count`
9. `test_09_rename_fleet_form_prefills_and_saves_name_and_faction`
10. `test_10_new_fleet_form_creates_with_the_typed_values`
11. `test_11_bring_or_save_is_closed_by_default_and_export_import_save_call_their_actions`
12. `test_12_library_rows_bring_and_remove_and_the_empty_note`

## Acceptance

Tests 01 to 12 pass; `tsc`, `eslint` clean; CSS imported; nothing else changed.
