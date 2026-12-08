# Spec 33 - The screen function and the hash route (work package 2.2, libraries)

Task: L33
Depends: none
Verify: src/ForceSignal.Web/src/lib/screen.test.ts src/ForceSignal.Web/src/lib/useHashRoute.test.tsx
Requires: src/ForceSignal.Web/src/lib/screen.ts src/ForceSignal.Web/src/lib/useHashRoute.ts src/ForceSignal.Web/src/lib/screen.test.ts src/ForceSignal.Web/src/lib/useHashRoute.test.tsx

## Goal

Two small libraries the shell is built on: a pure function that says which of four screens a device is on, and a hook that
keeps the URL hash in step so that the browser's back button closes a sheet. Nothing mounts them yet (specs 41 and 42 do).

## Read

- `project/specs/README.md`: "The shell, in one page" and the two binding blocks for `lib/screen.ts` and `lib/useHashRoute.ts`. **The names,
  types, table and the `titleFor` / `resolveRoute` examples there are binding.** Implement them exactly.
- `src/ForceSignal.Web/src/lib/format.ts` (`formatPhase`) and `lib/groundNextStep.ts` (`phaseWords`; import it, do not copy it).
- `src/ForceSignal.Web/src/types.ts`: `GameHandle`, `Session`, `MatchSnapshot` (only the fields named in `ShellState`).

## Allowed files

- `src/ForceSignal.Web/src/lib/screen.ts`, `lib/screen.test.ts`, `lib/useHashRoute.ts`, `lib/useHashRoute.test.tsx` (all new)
- `project/specs/reports/33.md`

Must not change: any existing file.

## Behaviour

`screen.ts` is pure: no `window`, no storage, no React. `screenFor`, `systemFor`, `systemLabel`, `titleFor`, `sheetsFor`, `resolveRoute` as in the README.
`resolveRoute` takes the raw hash (`'#/setup/menu'`, `''`, `'#/'`); it strips a leading `#`, splits on `/`, drops empty segments, and accepts the
path only when the first segment equals the screen and the rest is empty or exactly one segment that `sheetsFor(screen)` contains.

`useHashRoute.ts` follows the README rules to the letter. In particular: it never pushes more than one history entry for an open sheet; opening
a second sheet while one is open replaces; `closeSheet()` uses `history.back()` only if this hook instance pushed the open sheet, otherwise
`history.replaceState` to the root and a state update. Remove both event listeners on unmount. No `any`.

## Tests

`screen.test.ts` (node environment, plain `describe`/`it`), 10 tests:

1. `test_01_no_session_and_no_ground_system_is_home`
2. `test_02_a_session_without_a_snapshot_is_setup_and_titled_loading`
3. `test_03_fleet_setup_is_setup_and_every_other_phase_is_play`: loop over `OrderEntry`, `OrdersLocked`, `Reveal`, `Movement`, `Firing`.
4. `test_04_battle_over_is_debrief_in_any_phase`
5. `test_05_a_session_wins_over_a_ground_system`: `systemFor` is `'fullthrust'`.
6. `test_06_ground_with_no_status_is_setup_titled_new_game`
7. `test_07_ground_screens_follow_phase_and_conclusion`: `NotStarted` -> setup; `Activating` -> play; concluded -> debrief (title `Game over`).
8. `test_08_titles_name_the_turn_and_the_phase`: Full Thrust `Turn 2 · Firing`; `Turn 3 · Order Entry` (via `formatPhase`); a ground `Turn 1 · Activations` (via `phaseWords`).
9. `test_09_system_labels`: the three labels and `null`.
10. `test_10_resolve_route_accepts_known_sheets_and_falls_back_for_everything_else`: the six examples in the README plus `('home', '#/home/new')` -> `['home','new']` and `('home','#/home/menu')` -> `['home']`.

`useHashRoute.test.tsx` (`// @vitest-environment jsdom`, `renderHook`, `act`, `waitFor`), 6 tests; reset with `window.history.replaceState(null, '', '/')` in `afterEach`:

11. `test_11_an_empty_hash_is_normalised_to_the_screen_root`: after mount `window.location.hash` is `#/home`.
12. `test_12_a_hash_for_another_screen_falls_back_to_the_root`: start at `#/play/menu`, screen `home` -> hash `#/home`, `sheet` null.
13. `test_13_open_sheet_pushes_an_entry_and_sets_the_sheet`: `openSheet('help')` -> hash `#/home/help`, `sheet === 'help'`; an unknown name does nothing.
14. `test_14_the_browser_back_button_closes_the_sheet`: after open, `window.history.back()`; `await waitFor` the sheet to be null and the hash `#/home`.
15. `test_15_close_sheet_goes_back_when_it_pushed_and_replaces_when_it_did_not`: (a) open then `closeSheet()` -> sheet null; (b) mount with the hash already `#/home/new` (not pushed by the hook) then `closeSheet()` -> sheet null and `window.history.length` unchanged.
16. `test_16_a_screen_change_under_an_open_sheet_replaces_the_hash`: rerender the hook from `home` to `setup` while the hash is `#/home/help` -> hash `#/setup`, sheet null.

## Acceptance

All 16 tests exist and pass; `tsc` and `eslint` clean; nothing else changed.
