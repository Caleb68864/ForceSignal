# Spec 96 - The shell wires the ground menu, and Home's Join opens a ground room code (Phase 2 leftovers)

Task: L96
Depends: 95, 84
Locks: groundviews
Verify: src/ForceSignal.Web/src/main.ground.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/components/JoinScreen.test.tsx src/ForceSignal.Web/src/components/AppHeader.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx
Requires: src/ForceSignal.Web/src/main.ground.test.tsx

## Goal

Two things Phase 2 left open, and the only edits Phase 5 makes to `main.tsx`:

1. A ground game gets the shell's **Menu button and room chip** in the header, and the views get `menuOpen`, `onCloseMenu` and `onHome` (spec 94 and 95 built the menu inside the views).
2. **Home's Join box opens a ground room code.** It looks the code up as a Full Thrust room; when that lookup misses (404), it asks the enabled ground engines through `resolveGroundCode` (spec 84), then opens the game it finds.

Keep the edit to `main.tsx` small: other agents are editing the same file for Phases 3 and 4. Touch only the lines named below; do not reformat, reorder or move any other code.

## Read

- `project/specs/README-p5.md` ("Ground views", `lib/groundJoin.ts`); reports `84.md`, `94.md`, `95.md`.
- `src/ForceSignal.Web/src/main.tsx`: `joinMatch` and its 404 handling, `groundSystem`, `groundStatus`, `openSystem`, `route`, the `AppHeader` element, the two ground view mounts, `backAction`, `starGruntGameKey` / `dirtsideGameKey` use in the Home `onOpenRecent`.
- `src/ForceSignal.Web/src/lib/screen.ts` (`sheetsFor`, `resolveRoute`: `menu` is a sheet of `setup`, `play`, `debrief`; read only), `src/ForceSignal.Web/src/lib/groundJoin.ts`, `src/ForceSignal.Web/src/components/JoinScreen.tsx`.
- `src/ForceSignal.Web/src/main.home.test.tsx` and `main.screens.test.tsx` for the harness (copy the setup block into the new file; do not import from a test file).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit, small); `src/ForceSignal.Web/src/main.ground.test.tsx` (new)
- Existing `main*.test.tsx` only where an assertion is made false by this change and its intent is kept (the report names each).
- `project/specs/reports/96.md`

Must not change: `AppHeader.tsx`, `GameMenu.tsx`, `lib/screen.ts`, `JoinScreen.tsx` (its copy already says "Four words"), the ground views, `style.css`. **Keep `StarGruntView` and `DirtsideView` as static imports**: an earlier lazy-loading attempt broke the reload scroll restore that `e2e-ground/phoneLayout.spec.ts` checks; the owner's agent re-tries lazy views after the browser run.

## Behaviour

1. **Header.** For an open ground game (`groundStatus` non-null and `openSystem` is a ground engine), `AppHeader` gets `roomCode={groundStatus.joinCode ?? undefined}`, `onRoomChip` that opens the menu sheet, `linkState={groundStatus.link}`, `onMenu` that opens the menu sheet, and `menuOpen={route.sheet === 'menu'}`. Full Thrust's props are unchanged. The back arrow's behaviour is unchanged (a sheet open closes it; else ground goes Home with no confirmation).
2. **Views.** `<StarGruntView onStatus={setGroundStatus} menuOpen={route.sheet === 'menu'} onCloseMenu={route.closeSheet} onHome={() => setGroundSystem(null)} />` and the same for Dirtside. When Leave in the menu calls `onHome`, the shell is on Home with the hash `#/home` (no stale `menu` sheet); if the route code leaves a stale entry, fix it **in `main.tsx`** and say so in the report.
3. **Join.** In `joinMatch`'s 404 branch, before it throws the "There is no room ..." error: call `resolveGroundCode(code, { stargrunt: features.starGrunt, dirtside: features.dirtside })`. `found`: write the handle to `starGruntGameKey` or `dirtsideGameKey` (`writeStorage`), `setGroundSystem(system)`, close the Join sheet if it is open, clear the message, and return. `limited` or `error`: throw an `Error` carrying the result's message (the server's sentence for `limited`). `not-found`: throw the existing error unchanged. The Full Thrust lookup stays first; nothing changes for a Full Thrust code.
4. **Rate limit.** The resolver never makes more than two extra requests for an unseen code and none for a repeat inside 20 s (spec 84); do not add retries or loops here. Say in a comment above the call that a miss costs three of the twenty lookups a minute.
5. A Recent game or a ground game opened this way appears in Recent games as before (the existing `groundStatus` effect records it).

## Tests (9) in `main.ground.test.tsx`

Copy the harness from `main.home.test.tsx`; mock `groundJoin.ts` for tests 05 to 08 and the two ground API modules and `groundLive.ts` for 01 to 04 (see `GroundShellStatus.test.tsx`).

1. `test_01_an_open_ground_game_shows_the_menu_button_and_the_room_chip`
2. `test_02_the_menu_button_opens_the_ground_menu_at_the_menu_hash`
3. `test_03_end_game_from_the_menu_reaches_the_debrief_screen` (`main[data-screen]` becomes `debrief`)
4. `test_04_leave_from_the_menu_lands_on_home_with_a_clean_hash`
5. `test_05_a_ground_room_code_that_misses_full_thrust_opens_the_ground_game` (Full Thrust `by-code` 404; the resolver returns found; the stored key is written; the screen is `setup` or `play` for that game)
6. `test_06_a_full_thrust_code_never_calls_the_ground_resolver`
7. `test_07_a_code_nobody_has_keeps_the_existing_there_is_no_room_message`
8. `test_08_a_rate_limited_lookup_shows_the_servers_sentence`
9. `test_09_the_resolver_is_given_only_the_enabled_engines`

## Acceptance

Tests 01 to 09 exist and pass; every Verify file passes (changed old tests listed, none weakened); the `main.tsx` diff is only the lines above; `tsc`, `eslint` clean.

## Not to do

No change to Full Thrust behaviour, to `sheetsFor`, or to the views. No lazy loading of the views.
