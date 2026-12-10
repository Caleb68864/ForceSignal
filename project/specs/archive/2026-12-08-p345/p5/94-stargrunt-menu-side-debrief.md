# Spec 94 - StarGrunt: the game menu, this phone's side, and the debrief (work packages 5.3, 5.5, Phase 2 leftover)

Task: L94
Depends: 93, 82, 85, 86, 87
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntMenu.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntActivation.test.tsx src/ForceSignal.Web/src/lib/contentPolicy.test.ts
Requires: src/ForceSignal.Web/src/components/ground/StarGruntMenu.test.tsx

## Goal

Join the pieces up for StarGrunt:

1. **Game menu**: numbers (view), save snapshot, export log, end game, leave. Opened by the shell (`menuOpen`); `Finish Game` and `Leave Game` leave the page body.
2. **This phone's side** (D7): the bar says "Your move" or "Waiting for red". No server enforcement.
3. **Debrief**: a concluded game shows `GroundDebriefScreen` (units remaining, the log export, the rulebook decides).

## Read

- `project/specs/README-p5.md`, "Ground views (specs 90 to 95)" and the binding names of `GroundMenu`, `GroundDebriefScreen`, `groundDebrief`, `useGroundSide`, `groundNextStep`.
- Reports `81.md`, `82.md`, `85.md`, `86.md`, `87.md`, `90.md`, `92.md`.
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`: the `groundNextStep({...}, 'unit')` call, `leave()`, the `Finish Game` and `Leave Game` buttons, the concluded line, the `GroundNextStep` use; `src/ForceSignal.Web/src/components/ground/GroundMenu.tsx`, `GroundDebriefScreen.tsx`, `groundDebrief.ts`; `src/ForceSignal.Web/src/lib/format.ts` (`downloadText`); `GroundEndAndCode.test.tsx` (clicks Finish Game / Leave Game today).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx` (edit); `src/ForceSignal.Web/src/components/ground/StarGruntMenu.test.tsx` (new)
- Existing tests in Verify, only where an assertion is made false by this change and its intent is kept: the tests that click `Finish Game` or `Leave Game` now open the menu (render with `menuOpen`) and use its actions. The report names each.
- `project/specs/reports/94.md`

Must not change: `DirtsideView.tsx`, the new components, `lib/*`, `main.tsx`.

## Behaviour

1. **Props.** `StarGruntView({ onStatus, menuOpen, onCloseMenu, onHome })`, all optional.
2. **Menu.** When `menuOpen` is true and a game is loaded, render (lazy: `const GroundMenu = lazy(() => import('./GroundMenu.tsx').then((m) => ({ default: m.GroundMenu })))` inside `Suspense fallback={null}`) `GroundMenu` with: `roomCode={snapshot.joinCode ?? null}`; `you` = the text `This phone plays <sideWords>`; `concluded`; `busy`; `onSaveSnapshot` downloads `JSON.stringify(snapshot, null, 2)` with `downloadText(`${slug}-snapshot.json`, 'application/json', ...)` (slug as `logExportName` makes, with `-snapshot.json`; reuse that helper's slug logic without importing the debrief screen: export a tiny helper from `groundDebrief.ts` only if it is already exported, else compute it locally); `onExportLog` downloads `logExportText(debriefFromStarGrunt(snapshot))` as `logExportName(...)`; `onEndGame` is `run(() => api.endGame(game, 'a device'), 'Game ended.')`; `onLeave` forgets the game on this device exactly as `leave()` does **without asking again** (the menu asked), then calls `onHome` if given, else `onCloseMenu`; `onClose={onCloseMenu}`. Children: a read-only `Numbers` heading with the `starGruntProfileSummary` line (warning style when empty), the `GroundSidePicker` (same hook state as the board), and `GroundShare`. The menu is available at turn 0, in play and when concluded.
3. **Remove from the page body**: the `Finish Game` and `Leave Game` buttons (both the turn-0 row and the play row). Nothing else in the row changes. `leave()`'s confirm text is now owned by the menu; keep the function for the new-game screen's `Forget Last Game` button.
4. **Side.** The hook `useGroundSide('stargrunt', ...)` (already called from spec 90) feeds `groundNextStep(turn, 'unit', mySide)` and the turn gets `activatingSide: activating?.side ?? null`. `GroundNextStep` then shows `Your move` or `Waiting for <side>`. No button is disabled by it.
5. **Debrief.** When `snapshot.concluded` is set, render `GroundDebriefScreen` (lazy, as the menu) with `debriefFromStarGrunt(snapshot)`, `onExportLog` as above and `onHome={() => onHome?.()}`, **in place of** the turn-controls row, activation screen, tabs and board; the bar and the menu remain. The old line `This game was ended by ...` is replaced by the debrief's own.
6. No undo anywhere (D8).

## Tests (11) in `StarGruntMenu.test.tsx`

1. `test_01_the_menu_is_not_shown_unless_menuOpen`
2. `test_02_the_menu_lists_snapshot_log_end_and_leave`
3. `test_03_end_game_asks_then_ends_the_game_and_closes` (api `endGame` called with the handle and `'a device'`)
4. `test_04_leave_asks_forgets_the_game_and_goes_home` (storage key removed; `onHome` called; `onStatus(null)`)
5. `test_05_save_snapshot_and_export_log_download_files` (spy `downloadText` through `URL.createObjectURL` or the module mock the tests already use)
6. `test_06_the_page_has_no_finish_or_leave_button`
7. `test_07_a_phone_that_plays_blue_reads_waiting_for_red` (choose red as the side to move; bar says `Waiting for red` and the action stays enabled)
8. `test_08_a_phone_that_plays_both_always_reads_your_move`
9. `test_09_a_concluded_game_shows_the_debrief_with_units_remaining`
10. `test_10_the_debrief_exports_the_log_and_goes_home`
11. `test_11_the_menu_shows_the_numbers_and_the_side_picker_and_has_no_undo`

## Acceptance

Tests 01 to 11 exist and pass; every Verify file passes (changed old tests listed, none weakened); `tsc`, `eslint` clean; no new text names a winner.

## Not to do

No change to `main.tsx` (spec 96). No Dirtside. No server call is added or changed.
