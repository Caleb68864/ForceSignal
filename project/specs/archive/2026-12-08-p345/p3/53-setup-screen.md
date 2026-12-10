# Spec 53 - The setup screen: board, route and lazy sheets (work packages 3.1 to 3.4)

Task: L53
Depends: 47, 49, 51, 52
Verify: src/ForceSignal.Web/src/components/setup/SetupScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/setup/SetupScreen.tsx src/ForceSignal.Web/src/components/setup/SetupScreen.css src/ForceSignal.Web/src/components/setup/SetupScreen.test.tsx

## Goal

The one module `main.tsx` will mount for the Full Thrust setup phase. It shows the board and, according to the route, one sheet on top of it. All data comes in by props and all changes go out through `SetupActions`; it never calls the API.

## Read

- `project/specs/README.md`: "Binding names" (`SetupScreen` props, `SetupActions`, the route table in "`lib/screen.ts` and `lib/useHashRoute.ts`").
- The components from specs 46 to 52 (all exist when this runs): `lib/setupStatus.ts`, `setup/SetupBoard.tsx`, `NumbersSheet.tsx`, `TablePointsSheet.tsx`, `FleetScreen.tsx`, `ShipEditor.tsx`, `types.ts`.
- `src/ForceSignal.Web/src/main.tsx`: how `HelpGuide`, `GameMenu` are loaded with `lazy(...)` and `Suspense`.

## Allowed files

- `src/ForceSignal.Web/src/components/setup/SetupScreen.tsx`, `SetupScreen.css`, `SetupScreen.test.tsx` (new)
- `project/specs/reports/53.md`

## Behaviour

`<div className="setup-screen" data-testid="setup-screen">` holds the `SetupBoard` (always rendered, so the board is behind every sheet) and, below it in the DOM, at most one sheet. `status = setupStatus(snapshot, meId)`. `me` is the participant whose id is `meId`; `isHost` is `status.isHost`; `hostName` is the Owner's display name or `the host`. `myShips` are ships whose fleet is owned by `meId`; `myFleets` likewise; `myPoints` is their `pointsValue` sum.

`sheet = path[1] ?? null`. Only `numbers`, `table` and `fleet` are this component's; any other path (`menu`, `help`, root) shows the board alone.

- Board: `onOpen(target)` calls `openPath([target])`.
- `numbers`: lazy `NumbersSheet` with `rules={snapshot.rules ?? blankRulesProfile}`, `isHost`, `hostName`, `onApply={actions.applyRules}`, `onClose={closeSheet}`.
- `table`: lazy `TablePointsSheet` with `width={snapshot.tableWidth}`, `depth={snapshot.tableDepth}`, `pointsLimit={snapshot.pointsLimit}`, `myPoints`, `isHost`, `onSaveTable={actions.saveTable}`, `onSavePoints={actions.savePointsLimit}`, `onClose={closeSheet}`.
- `fleet` with `path.length === 2`: lazy `FleetScreen` with `ships={myShips}`, `fleets={myFleets}`, `pointsLimit`, `library`, `actions` (the whole `SetupActions` object is a `FleetActions`), `onAddShip={() => openPath(['fleet','ship','new'])}`, `onEditShip={(ship) => openPath(['fleet','ship', ship.id])}`, `onClose={closeSheet}`.
- `fleet/ship/<id>`: lazy `ShipEditor`. `id === 'new'` gives `ship={null}`. Otherwise `ship` is the one of `myShips` with that id; **if there is none** (removed, not mine, a stale link) the component calls `up()` from an effect and renders nothing for the editor. The editor gets `fleets={myFleets}`, `rules={snapshot.rules}`, `seed`, `onSave={(form, fleetId) => actions.saveShip(ship, form, fleetId)}` and `onClose={up}`. Give the editor `key={id}` so a different ship resets its draft.
- Each lazy sheet sits in `<Suspense fallback={null}>`; the sheet modules are imported with `lazy(() => import('./X.tsx').then((module) => ({ default: module.X })))` like `main.tsx` does for `HelpGuide`.

The component renders no Ready or Start control (the action bar owns those). `SetupScreen.css` holds the page padding: `padding: 12px`, `padding-bottom: calc(96px + env(safe-area-inset-bottom))` so the board clears the fixed action bar.

## Tests (12), `SetupScreen.test.tsx` (jsdom; titles `test_NN_...`; fixtures from `src/test/setupFixtures.ts`; actions are `vi.fn()` resolving `null`; `await screen.findBy...` for lazy sheets)

1. `test_01_the_board_shows_four_cards_with_no_sheet_at_the_setup_root`
2. `test_02_a_board_open_button_asks_the_route_for_that_sheet`: `Enter numbers` calls `openPath(['numbers'])`; the table and force buttons likewise.
3. `test_03_the_numbers_route_shows_the_numbers_sheet_over_the_board`
4. `test_04_the_table_route_shows_the_table_sheet_with_the_snapshot_values`
5. `test_05_the_fleet_route_shows_my_ships_only`
6. `test_06_the_new_ship_route_shows_the_add_ship_editor`
7. `test_07_an_existing_ship_route_shows_the_edit_ship_editor_with_its_name`
8. `test_08_a_ship_route_for_a_missing_ship_calls_up`
9. `test_09_a_ship_route_for_the_other_players_ship_calls_up`
10. `test_10_add_ship_and_edit_navigate_with_the_ship_path`
11. `test_11_saving_a_new_ship_calls_save_ship_with_null_ship_and_the_form`
12. `test_12_menu_and_help_paths_show_the_board_alone`

## Acceptance

Tests 01 to 12 pass; `tsc`, `eslint` clean; the only static imports in `SetupScreen.tsx` of other setup modules are `SetupBoard.tsx` and `types.ts`; every sheet is a `lazy` import.
