# Spec 45 - In the app: the header and the game menu replace the topbar and the sidebar (work package 2.3)

Task: L45
Depends: 44, 37, 38
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/components/UnitIcon.test.ts
Requires: src/ForceSignal.Web/src/main.shell.test.tsx

## Goal

One header on every screen and one game menu behind a button. The old "topbar" and the "Match commands" sidebar go. Everything the sidebar held stays reachable: the room code in the menu, the table-rules-points block in the menu (in fleet setup it stays on the board, where the host needs it first),
the remaining commands as menu actions. No game system toggle, no phase-blind page header.

## Read

- `project/specs/README.md`: "The shell, in one page" (Header, Game menu), "Shell state in `App`", and the binding blocks for `AppHeader`, `GameMenu`, `lib/screen.ts` (`titleFor`, `systemFor`, `systemLabel`), `lib/barModel.ts` (`menu`).
- `components/AppHeader.tsx` (spec 37), `components/GameMenu.tsx` (spec 38), `components/LegalNotice.tsx` (spec 39), `lib/screen.ts`, `lib/barModel.ts`, `lib/useHashRoute.ts`.
- `src/ForceSignal.Web/src/main.tsx`: the topbar section (`<section className="topbar">`), the whole `<aside className="panel side">` (Room, You, the `setup-details` block with the table, `RulesProfileEditor` and points, `side-actions`), `clearSession`, `printShipCards`, `exportSnapshotBackup`, `endBattle`, `reopenSetupAction`, `undoLastDamage`, `publicMode`.
- `src/ForceSignal.Web/src/main.test.tsx` and the other `main*.test.tsx`: every test that clicks `Public Display`, `Save Snapshot`, `Print Cards`, `End Battle`, `Back to Setup`, `Leave Device Session`, `Advance Turn` (sidebar) or reads the room code.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit)
- `src/ForceSignal.Web/src/main.shell.test.tsx` (new)
- Existing `src/ForceSignal.Web/src/main*.test.tsx`: only assertions this change makes false, intent kept, each named in the report. A test that clicked a sidebar button now first clicks `Game menu` (the header's menu button), then the action; a test that read the room code from `.room-code` reads it from the open menu.
- `project/specs/reports/45.md`

Must not change: the new components and libs, `style.css`, `e2e-ground/*`, `scripts/*`.

## Behaviour

1. **Header.** Replace `<section className="topbar">` by `<AppHeader>` (mounted in the main render, not lazy: it is on the first paint):
   - `title = titleFor(shell)`, `system = systemLabel(systemFor(shell))` (null on Home).
   - **Back** (`onBack`, `backLabel`): a sheet is open -> `route.closeSheet`, label `Close`; Home root -> none; Home with sheet `new` or `join` -> `route.closeSheet`, label `Home`;
     game screen root, Full Thrust -> a handler that does exactly what the old Leave Device Session button did (the same `window.confirm` text, then `clearSession()`), label `Leave to Home`;
     game screen root, ground system -> `setGroundSystem(null)` with no confirm (the game stays in Recent games), label `Home`. Remove the `‹ Home` buttons spec 43 put above the New game and Join screens.
   - `roomCode = snapshot?.joinCode ?? session.joinCode` when a Full Thrust session is open; `onRoomChip={() => route.openSheet('menu')}`.
   - `linkState`: Full Thrust -> `connectionState`; ground -> `groundStatus?.link`; Home -> none.
   - `onHelp={() => route.openSheet('help')}` on every screen. `onMenu={() => route.openSheet('menu')}` and `menuOpen={route.sheet === 'menu'}` only for a Full Thrust session (ground screens have no menu in Phase 2: pass none).
   - `publicMode`, `onExitPublic={() => setPublicMode(false)}`.
   - The topbar's old subtitle paragraph is gone. The features-unread note lives in `NewGameScreen` already.
2. **Menu.** `route.sheet === 'menu'` and a Full Thrust session -> `<GameMenu>` (lazy, in `Suspense fallback={null}`), `onClose={route.closeSheet}`:
   - `roomCode`, `you = `${me.displayName} · ${me.role}``, `rules = formatRulesProfile(snapshot?.rules)`.
   - `children`: the table, rules and points block, **moved unchanged** from the sidebar's `<details className="setup-details">` (same state, same handlers, same `RulesProfileEditor`), but rendered **only when `snapshot.phase !== 'FleetSetup'`** (as `<div className="menu-table">` without the `<details>` wrapper, so it is open).
     In `FleetSetup` the same block renders at the top of the board's fleet-setup area (the `<details className="setup-details">` as it was, still open in setup), because the host sets the rules there first. Define the block once as a constant and place it in exactly one of the two places; never both at once.
   - `footer`: `<LegalNotice />`.
   - `actions` (in this order, each only when its condition holds): `Advance Turn` when `barModel(...).menu` has `advance` (same confirm with `commands.advanceWarning`, then `run(advanceTurn)`);
     `Undo last damage` when `damageUndo` (disabled while `busy`; `run(undoLastDamage)`); `Public Display` (`pressed={publicMode}`; toggles `publicMode` and does `setActiveView('map')`, as today); `Print Cards` (`printShipCards`); `Save Snapshot` (`exportSnapshotBackup`);
     `Back to Setup` when `commands.reopenSetup` (today's confirm text, `run(reopenSetupAction)`); `Leave` (`tone: 'danger'`, today's Leave Device Session confirm text, then `clearSession()`); `End Battle` when `commands.endBattle` (`tone: 'danger'`, today's confirm text, `run(endBattle)`).
     Keep the visible labels the sidebar used (`Public Display`, `Print Cards`, `Save Snapshot`, `Back to Setup`, `End Battle`, `Advance Turn`) except Leave, which reads `Leave Device Session` too, so existing tests and users find the same words.
3. **Sidebar.** Delete the whole `<aside className="panel side">` (Room, You, details, side-actions). The `workspace` div keeps wrapping the board, with `style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}` so the board uses the full width (the old CSS reserved a 300 px column for the sidebar; do not edit `style.css`).
4. **The legal notice** was already moved to Home by spec 43; nothing to do here beyond the menu footer.
5. `HelpGuide` and the seat picker stay as they are. Public mode hides the bar and the menu exactly as it hid the sidebar and the banner.
6. When the screen changes under an open menu (for example Leave), the route hook rewrites the hash; nothing else is needed.

## Tests (12) in `main.shell.test.tsx`

Copy the harness from `main.test.tsx` and a `FleetSetup` and a `Firing` fixture from the other `main.*.test.tsx` files. Titles `test_NN_...`.

1. `test_01_the_header_is_on_every_screen_with_the_screens_title`: Home `ForceSignal`; setup `Setup`; firing `Turn 2 · Firing`; battle over `Battle over`.
2. `test_02_there_is_no_topbar_and_no_system_toggle_on_the_page`: no `.topbar`, no `.side`, no button named `StarGrunt II`, `Dirtside II` or `Back to Full Thrust` during a game.
3. `test_03_the_room_chip_shows_the_code_and_opens_the_menu`: click the chip -> hash `#/setup/menu`, the dialog `Game menu` is open and shows the code with `Copy code` and `Share invite link`.
4. `test_04_the_menu_button_opens_the_menu_and_browser_back_closes_it`
5. `test_05_the_menu_holds_the_commands_the_sidebar_held`: in `Firing` as host: `Public Display`, `Print Cards`, `Save Snapshot`, `Leave Device Session`, `End Battle` and (firing with ships waiting) `Advance Turn` are buttons in the menu and are not on the page when the menu is closed.
6. `test_06_save_snapshot_runs_and_closes_the_menu`
7. `test_07_end_battle_asks_first_and_posts_only_after_a_yes`
8. `test_08_leave_from_the_menu_clears_the_session_and_goes_home`: confirm accepted -> `data-screen="home"`.
9. `test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving`: cancelled confirm keeps the game; accepted goes Home.
10. `test_10_the_table_and_rules_block_is_on_the_board_in_setup_and_in_the_menu_after`: in `FleetSetup` it is on the page and not in the menu; in `OrderEntry` it is only in the menu.
11. `test_11_the_link_state_is_in_the_header`: `Link live` after the realtime link comes up.
12. `test_12_public_display_hides_the_header_extras_and_has_an_exit`: after `Public Display` the header shows `Exit Public Display` and no menu button; the exit restores them.

## Acceptance

Tests 01 to 12 exist and pass; all Verify files pass; `tsc`, `eslint` clean; `grep -n "topbar\|className=\"panel side\"" src/ForceSignal.Web/src/main.tsx` finds nothing; the report lists every existing assertion changed and why.

## Not to do

- No ground menu, no per-system header work beyond what is listed. No CSS edits (the old rules for `.topbar` and `.side` are left in `style.css` for the owner to remove).
- Do not run `npm run build`; the final gate measures the bundle.
