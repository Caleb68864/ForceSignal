# Spec 55 - Mount the setup screen in main.tsx (work packages 3.1 to 3.5)

Task: L55
Depends: 53, 54
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.setup.test.tsx src/ForceSignal.Web/src/lib/nextStep.test.ts
Requires: src/ForceSignal.Web/src/main.setup.test.tsx

## Goal

While a Full Thrust match is in `FleetSetup`, `App` renders the lazy `SetupScreen` instead of the old "Match console" setup blocks, wires its `SetupActions` to the handlers `main.tsx` already has, deletes the old setup JSX and the state that only it used, and lets the action bar carry Ready, Not ready and Start battle with the lock line.

## Read

- `project/specs/README.md`: whole file, especially "Territory" (**do not touch the play phases' JSX, `BattleOverPanel` or the ground views; other agents are rewriting those**), "Binding names" (`SetupActions`, `SetupScreen`).
- `src/ForceSignal.Web/src/main.tsx`: the render ternary (search `groundSystem !== null ? null : session ?`), `setup-details`, `setup-workflow`, `tableRulesPoints`, `menuActions`, `barAction`, `backAction`, and the handlers `createShipFromForm`, `updateProfile`, `duplicateShip`, `removeOwnedShip`, `removeOwnedFleet`, `renameOwnedFleet`, `createAdditionalFleet`, `importFleetFile`, `exportOwnedFleet`, `saveActiveFleetToLibrary`, `bringLibraryFleet`, `removeLibraryFleet`, `updateRulesProfile`, `updateTable`, `updatePointsLimit`.
- `components/setup/SetupScreen.tsx`, `components/setup/types.ts`, `lib/useHashRoute.ts` (`openPath`, `up`, `closeSheet`).
- `src/ForceSignal.Web/src/main.shell.test.tsx` lines 1 to about 170: the whole-app harness to copy.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx`
- `src/ForceSignal.Web/src/main.setup.test.tsx` (new)
- `project/specs/reports/55.md`

The existing `main*.test.tsx` files are **not** yours (spec 56 migrates them). They will fail after this spec; list the failing test ids in your report under "Needs from others".

## Behaviour

1. **Lazy import** `SetupScreen` like the other lazy components, and import the types from `./components/setup/types.ts` (`import type`).
2. **Render.** In the render ternary, add a branch before the one that renders the workspace: when `session && snapshot && snapshot.phase === 'FleetSetup' && !publicMode` render
   `<Suspense fallback={null}><SetupScreen snapshot={snapshot} meId={session.participantId} path={route.path} seed={shipForm} library={fleetLibrary} actions={setupActions} openPath={route.openPath} up={route.up} closeSheet={route.closeSheet} /></Suspense>`.
   In every other case the existing workspace renders exactly as before. A snapshot that has not loaded yet still shows the workspace shell as today.
3. **`setupActions`** (type `SetupActions`) built in `App`. Each async member goes through one helper
   `setupAct(work): Promise<string | null>` which awaits `work()`, returns null on success, and on a throw calls `reportError(error)` and returns the error's `message` (or `That did not work.`). It does **not** use `run` (the sheets guard their own pending state). Members:
   - `applyRules(rules)` -> `updateRulesProfile(rules)`.
   - `saveTable(width, depth)` -> `updateTable(width, depth)`; `savePointsLimit(limit)` -> `updatePointsLimit(limit)`. Change those two handlers to take their numbers as parameters (the old state-reading versions are no longer called from setup).
   - `saveShip(ship, form, fleetId)` -> when `ship` is null `createShipFromForm(form, fleetId)`, else `updateProfile(ship, form)`. Change `createShipFromForm` to take `(form, fleetId)`: it posts to `fleetId` when given, else creates the fleet first from `form.fleetName`, `form.faction`, `form.fleetColor` exactly as today; the "no thrust and no weapons" info message stays; after success set `shipForm` to `{ ...form, name: nextShipName(form.name) }` so the next Add ship starts from the last one (the player's own numbers, never a default).
   - `duplicateShip`, `removeShip` (-> `removeOwnedShip`), `removeFleet` (-> `removeOwnedFleet`), `renameFleet(fleet, {name, faction})` (change `renameOwnedFleet` to take the input), `createFleet(input)` (change `createAdditionalFleet` to take the input), `importFleet` (-> `importFleetFile`), `bringLibraryFleet`.
   - Synchronous members `exportFleet(fleet, format)`, `saveFleetToLibrary(fleet)`, `removeLibraryFleet(entry)`: generalise `exportOwnedFleet` and `saveActiveFleetToLibrary` to take the fleet instead of reading `activeFleet`.
   Keep every message text and every confirm text that exists today.
4. **Delete** from `main.tsx`: the `setup-details` block, the whole `setup-workflow` section, the `ShipProfileFields` import if it becomes unused, `fleetImportInputRef`, `newFleetForm`, `renameFleetForm`, `activeFleetId`/`activeFleet`/`activeFleetShipCount`/`activeFleetPoints` and anything else that `tsc` then reports unused. Keep `shipForm` (it is the editor's seed), `fleetLibrary`, `editingShipId` (the play-phase editor uses it) and the play-phase blocks untouched.
5. **Menu table block.** `tableRulesPoints` is now used only by the game menu outside fleet setup. Make it read-only there: inputs disabled, no `Set Table` and `Set Limit` buttons, and the line `The table and points are settled when the battle starts.`; the rules profile editor in it stays non-editable as now.
6. **Header back.** `backAction` uses `route.up` instead of `route.closeSheet` when a sheet is open (so a nested ship editor steps up one level); the label stays as today.
7. **Action bar (work package 3.5).** No new code is needed beyond what spec 54 did: `hint={bar.hint}` already carries the lock line when Start battle is primary. Confirm this in a test. Keep the Start battle `window.confirm(commands.startSummary)` as it is.
8. Do not change `nextStep.ts` or `barModel.ts`.

## Tests (12), `main.setup.test.tsx` (jsdom; copy the harness from `main.shell.test.tsx`; titles `test_NN_...`; mocked API: say so in the report)

1. `test_01_setup_phase_renders_the_board_and_not_the_old_workflow`: `Setup board` region present; no `Fleet setup workflow`, no `Add Ship` button, no `Match console`.
2. `test_02_the_bar_still_offers_ready_for_a_complete_host`
3. `test_03_the_numbers_card_opens_the_sheet_and_the_hash_follows`: `#/setup/numbers`.
4. `test_04_a_guest_reads_the_numbers_and_is_told_the_host_sets_them`
5. `test_05_saving_the_table_posts_the_typed_size_to_the_table_route_and_returns_to_the_board`
6. `test_06_adding_a_ship_with_a_fleet_posts_to_that_fleets_ships_route_with_the_typed_name`
7. `test_07_adding_the_first_ship_creates_the_fleet_then_the_ship`
8. `test_08_editing_a_ship_posts_its_profile_route`
9. `test_09_removing_a_ship_confirms_and_posts_the_remove_route`
10. `test_10_a_zero_number_ship_warns_on_the_board_and_start_battle_stays_enabled`: host and guest ready; the ship has hull 0; the bar's `Start battle` is not disabled.
11. `test_11_the_start_battle_bar_shows_the_lock_line`
12. `test_12_when_the_phase_leaves_setup_the_board_is_gone_and_the_header_back_arrow_closes_a_sheet`: one test with two asserts is fine; or split into two `it`s numbered 12 and 13 if you prefer.

## Acceptance

The new tests pass; `tsc` and `eslint` clean over the whole web project (including the old `main*.test.tsx` files compiling); `nextStep.test.ts` still passes; the old setup JSX and its dead state are gone; the play-phase JSX is byte-for-byte as before except where a deleted variable forced a change (list those). The report lists the old `main*.test.tsx` test ids that now fail.
