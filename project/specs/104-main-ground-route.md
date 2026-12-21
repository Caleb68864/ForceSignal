# Spec 104 - The shell passes the route to the ground views (browser back closes a ground sheet)

Task: L104
Depends: 100, 102, 103
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.groundRoute.test.tsx src/ForceSignal.Web/src/main.ground.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx
Requires: src/ForceSignal.Web/src/main.groundRoute.test.tsx

## Goal

Wire specs 100 to 103 together in `main.tsx`: the route knows the open system, and the ground views get the route's sheet.
After this, on a phone: open a ground card (`#/setup/forces`), press back, the sheet closes and the board shows; reload keeps the screen
and the open sheet; a hash the system does not have (`#/setup/bogus`, `#/setup/tables` for StarGrunt) falls back to `#/setup`.

## Read

- `project/specs/README-cleanup.md`; reports `100.md`, `102.md`, `103.md`.
- `src/ForceSignal.Web/src/main.tsx`: `const openSystem = systemFor(shell);` and `const route = useHashRoute(screen);` (just below it), the two ground view mounts (search `<StarGruntView` and `<DirtsideView`), `backAction`.
- `src/ForceSignal.Web/src/main.ground.test.tsx` for the harness (mock `starGruntApi.ts`, `dirtsideApi.ts`, `groundLive.ts`; whole-app mount). Copy it into the new file; do not import from a test file.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: only the lines named below)
- `src/ForceSignal.Web/src/main.groundRoute.test.tsx` (new)
- Existing `main*.test.tsx` only where an assertion is made false by this change and its intent is kept (the report names each; expected: none)
- `project/specs/reports/104.md`

Must not change: `lib/screen.ts`, `lib/useHashRoute.ts`, the views, `AppHeader.tsx`. Do not make the views lazy (spec 121). Do not remove any old-workspace code (spec 111).

## Behaviour

1. `const route = useHashRoute(screen, openSystem);` (`openSystem` is already a `RouteSystem`: `'fullthrust' | 'stargrunt' | 'dirtside' | null`).
2. Both ground mounts additionally get `sheet={route.sheet === 'menu' || route.sheet === 'help' ? null : route.sheet}`, `onOpenSheet={route.openSheet}`, `onCloseSheet={route.closeSheet}`. (`menu` and `help` are shell sheets the shell already renders; the view must not treat them as its own, and the hook already ignores unknown names, so passing them is harmless, but pass `null` for clarity.) Keep `menuOpen`, `onCloseMenu`, `onHome` as they are.
3. The header back arrow already closes a sheet (`backAction = route.sheet ? route.up ...`); do not change it. Check by test that it closes a ground sheet.
4. Nothing else in `main.tsx` changes.

## Tests (8) in `main.groundRoute.test.tsx`

Whole app, jsdom, mocked ground APIs and `groundLive.ts`. Reset the hash in `afterEach` (`window.history.replaceState(null, '', '/')`).

1. `test_01_opening_a_stargrunt_card_puts_the_sheet_in_the_hash` (`#/setup/forces` after clicking Edit Forces; dialog "Forces" visible)
2. `test_02_browser_back_closes_the_sheet_and_shows_the_board` (`window.history.back()`, wait for the hashchange; the board and `#/setup`)
3. `test_03_the_header_back_arrow_closes_the_sheet_too` (the arrow labelled "Close")
4. `test_04_a_reload_at_a_sheet_hash_keeps_the_sheet` (set `#/setup/forces` before importing `main.tsx` with a stored StarGrunt game; the Forces dialog shows; `data-screen` is `setup`)
5. `test_05_an_invalid_sub_route_falls_back_to_the_screen_root` (`#/setup/bogus` and `#/setup/tables` under StarGrunt both end at `#/setup` with the board)
6. `test_06_dirtside_tables_and_chitpot_are_routes` (open Die tables, hash `#/setup/tables`; back; open Chit pot, `#/setup/chitpot`)
7. `test_07_a_full_thrust_sheet_name_is_not_a_ground_route` (`#/setup/fleet` under Dirtside ends at `#/setup`)
8. `test_08_save_numbers_closes_the_sheet_and_the_hash_returns_to_setup` (StarGrunt: open Numbers, Save numbers with the mocked API resolving; hash `#/setup`)

## Acceptance

Tests 01 to 08 pass; every Verify file passes; the `main.tsx` diff is the two mount lines and the `useHashRoute` call; `tsc`, `eslint` clean.

## Not to do

No change to Full Thrust routes or screens, to `backAction`, or to the Home or New game sheets.
