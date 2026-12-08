# Spec 47 - Setup routes: sheets and the ship sub-route (work package 3.1)

Task: L47
Depends: none
Verify: src/ForceSignal.Web/src/lib/screen.test.ts src/ForceSignal.Web/src/lib/useHashRoute.test.tsx
Requires: src/ForceSignal.Web/src/lib/screen.ts src/ForceSignal.Web/src/lib/useHashRoute.ts

## Goal

The setup screen gets three sheets (`numbers`, `table`, `fleet`) and one nested sub-route (`#/setup/fleet/ship/<id>`), and the hash hook can push a nested path and go up one level, so the phone's back button steps from the ship editor to the fleet list to the board.

## Read

- `project/specs/README.md`: "`lib/screen.ts` and `lib/useHashRoute.ts` (spec 47)" and the Phase 2 archive's binding block (`archive/2026-12-08-p2/README.md`, "`lib/useHashRoute.ts`") for the rules this extends.
- `src/ForceSignal.Web/src/lib/screen.ts` (`sheetsFor`, `resolveRoute`), `lib/useHashRoute.ts`, and both existing test files (`lib/screen.test.ts`, `lib/useHashRoute.test.tsx`). Keep every existing test as it is.

## Allowed files

- `src/ForceSignal.Web/src/lib/screen.ts`, `src/ForceSignal.Web/src/lib/screen.test.ts`
- `src/ForceSignal.Web/src/lib/useHashRoute.ts`, `src/ForceSignal.Web/src/lib/useHashRoute.test.tsx`
- `project/specs/reports/47.md`

## Behaviour

**screen.ts.** `sheetsFor('setup')` returns `['menu', 'help', 'numbers', 'table', 'fleet']` (the other screens unchanged).
`resolveRoute(screen, hash)`: everything it did before still holds, plus: on `setup` only, `['setup', 'fleet', 'ship', id]` is valid when the hash has exactly four segments, the second is `fleet`, the third is `ship` and the fourth is non-empty. The id is returned as written (no decoding). Any other path with more than two segments still falls back to `[screen]`. `HashRoute.sheet` stays `path[1] ?? null`, so inside the editor `sheet` is `fleet`.

**useHashRoute.ts.** Replace the single `pushed` flag with a count of entries the app pushed (`depth`). Behaviour:

- `openSheet(name)`: unchanged in effect. From the screen root it pushes and sets depth to 1. From any open path it replaces the entry with `#/<screen>/<name>` and sets depth to `max(depth, 1)` when depth was positive, else leaves it 0.
- `openPath(rest)`: builds `#/<screen>/<rest.join('/')>`; ignored unless `resolveRoute(screen, thatHash)` equals `[screen, ...rest]`. It always pushes a new entry (`window.location.hash = hash`) and adds 1 to depth.
- `up()`: path length 1 does nothing; path length 2 behaves as `closeSheet()`; path length greater than 2: when depth > 1, `history.back()` and depth minus 1; otherwise replace the entry with `#/<screen>/<path[1]>` and set the path state.
- `closeSheet()`: path length 1 does nothing; when depth > 0, `history.go(-depth)` and depth 0; else replace with the screen root (as today).
- A `popstate` or `hashchange` that the browser's back button caused must keep `depth` honest: after re-reading the path, set `depth = Math.min(depth, path.length - 1)`.

Export the new members on the `HashRoute` type exactly as in the README.

## Tests: add to the existing files (titles `test_NN_...`; numbers continue, do not renumber old ones)

`screen.test.ts` (node):
1. `test_21_setup_has_the_numbers_table_and_fleet_sheets`
2. `test_22_the_ship_sub_route_resolves_on_setup`: `#/setup/fleet/ship/abc` and `.../ship/new`.
3. `test_23_the_ship_sub_route_needs_an_id_and_the_right_parents`: `#/setup/fleet/ship`, `#/setup/numbers/ship/abc`, `#/setup/fleet/other/abc`, `#/setup/fleet/ship/abc/extra` are all invalid (fall back to `['setup']`).
4. `test_24_other_screens_do_not_gain_the_ship_route`: `play` and `debrief` with `#/play/fleet/ship/abc` fall back to the root.

`useHashRoute.test.tsx` (jsdom):
5. `test_25_open_path_pushes_and_the_path_follows`
6. `test_26_up_from_the_editor_goes_back_one_entry_to_the_fleet_sheet`
7. `test_27_close_sheet_from_the_editor_returns_to_the_screen_root_in_one_call`: root, then `openSheet('fleet')`, `openPath(['fleet','ship','x'])`, `closeSheet()` leaves `#/setup`.
8. `test_28_the_browser_back_button_steps_one_level_at_a_time`
9. `test_29_open_path_ignores_a_path_the_route_table_rejects`
10. `test_30_up_on_a_deep_link_replaces_the_entry_instead_of_leaving_the_app`: start at `#/setup/fleet/ship/x` with no pushes; `up()` gives `#/setup/fleet` and `history.length` is unchanged.

Reset the hash in `afterEach` as the existing tests do.

## Acceptance

Existing tests unchanged and passing; new tests 21 to 30 pass; `tsc`, `eslint` clean.
