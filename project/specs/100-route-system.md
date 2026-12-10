# Spec 100 - Routes know which game system is open (ground sheets become valid sub-routes)

Task: L100
Depends: none
Verify: src/ForceSignal.Web/src/lib/screen.test.ts src/ForceSignal.Web/src/lib/useHashRoute.test.tsx
Requires: src/ForceSignal.Web/src/lib/screen.ts

## Goal

Today `sheetsFor(screen)` and `resolveRoute(screen, hash)` know only Full Thrust's sheets, so `#/setup/forces` is rewritten to
`#/setup` by `useHashRoute`. Teach the route libs about the open system so StarGrunt and Dirtside setup sheets are valid
sub-routes. This spec changes the libs only; nothing mounts the new routes until spec 104.

## Read

- `project/specs/README-cleanup.md` ("Binding names": `RouteSystem`, the exact sheet lists).
- `src/ForceSignal.Web/src/lib/screen.ts`, `lib/useHashRoute.ts`, and their two existing test files.

## Allowed files

- `src/ForceSignal.Web/src/lib/screen.ts`, `src/ForceSignal.Web/src/lib/useHashRoute.ts`
- `src/ForceSignal.Web/src/lib/screen.test.ts`, `src/ForceSignal.Web/src/lib/useHashRoute.test.tsx` (add tests; keep every existing one)
- `project/specs/reports/100.md`

Must not change: `main.tsx`, any component, `systemFor` and `screenFor`.

## Behaviour

1. Export `RouteSystem` and add the optional `system` parameter to `sheetsFor`, `resolveRoute` and `useHashRoute` exactly as in the README. The default (`null`) keeps every current result, so no existing caller or test changes.
2. `sheetsFor('setup', 'stargrunt')` and `sheetsFor('setup', 'dirtside')` return the README lists; `home`, `play` and `debrief` ignore `system`.
3. `resolveRoute`: a sub-route is valid only if it is in `sheetsFor(screen, system)`; an invalid one, an unknown screen, or more than two segments returns `[screen]`. The three-deeper Full Thrust path `setup/fleet/ship/<id>` is valid only for `null` or `'fullthrust'`.
4. `useHashRoute(screen, system)` passes `system` to every `resolveRoute` and `sheetsFor` call it makes (`readPath`, `openSheet`, `openPath`, `up`, `closeSheet`), and its `readPath` callback depends on `system` so a change of system re-reads the hash.
5. No other behaviour change: depth bookkeeping, `history.go` and `replaceState` stay as they are.

## Tests

Add to `screen.test.ts` (node environment):
1. `test_01_stargrunt_setup_sheets_are_the_readme_list`
2. `test_02_dirtside_setup_sheets_are_the_readme_list`
3. `test_03_null_and_fullthrust_keep_the_old_setup_sheets`
4. `test_04_a_ground_sheet_resolves_under_its_own_system` (`#/setup/forces` with `stargrunt` gives `['setup','forces']`; `#/setup/tables` with `dirtside` likewise)
5. `test_05_a_sheet_of_another_system_falls_back_to_the_root` (`#/setup/tables` with `stargrunt`, `#/setup/fleet` with `dirtside`, `#/setup/numbers/x` all give `['setup']`)
6. `test_06_the_ship_path_is_full_thrust_only` (valid with `fullthrust` and `null`, `['setup']` with `dirtside`)
7. `test_07_play_and_debrief_ignore_the_system`

Add to `useHashRoute.test.tsx` (copy that file's own harness):
8. `test_08_a_ground_hash_survives_the_sync_under_its_system` (mount at `#/setup/forces` with `'stargrunt'`; `path` is `['setup','forces']` and the hash is unchanged)
9. `test_09_the_same_hash_is_rewritten_without_a_system` (no `system`: hash becomes `#/setup`)
10. `test_10_open_sheet_then_history_back_closes_a_ground_sheet` (`openSheet('numbers')`, `history.back()`, wait for `hashchange`; `sheet` is `null`)
11. `test_11_a_sheet_of_another_system_is_refused` (`openSheet('tables')` under `stargrunt` changes nothing)

## Acceptance

Tests 01 to 11 exist and pass; every existing test in both files still passes unchanged; `tsc`, `eslint` clean.

## Not to do

Do not touch `main.tsx` or mount anything. Do not add sheets to Full Thrust. Do not special-case ground inside `useHashRoute`'s logic beyond passing `system` through.
