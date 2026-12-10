# Spec 86 - The game menu for a ground screen (Phase 2 leftover)

Task: L86
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/GroundMenu.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundMenu.tsx src/ForceSignal.Web/src/components/ground/GroundMenu.test.tsx

## Goal

Full Thrust's game menu (`GameMenu.tsx`) holds room, numbers, snapshot, leave and end. The ground screens have none. Build the ground one on top of `GameMenu`, as a component the views will mount in specs 94 and 95.

## Read

- `project/specs/README-p5.md`, "`components/ground/GroundMenu.tsx`" (binding).
- `src/ForceSignal.Web/src/components/GameMenu.tsx` and `GameMenu.test.tsx` (do not edit; read the props and `GameMenuAction`), `src/ForceSignal.Web/src/components/RoomCode.tsx`.
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`: the `leave()` function and the `Finish Game` button's `window.confirm` text, which the menu's wording must match.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundMenu.tsx`, `src/ForceSignal.Web/src/components/ground/GroundMenu.test.tsx` (new); a stylesheet `GroundMenu.css` only if one is truly needed
- `project/specs/reports/86.md`

Must not change: `GameMenu.tsx`, any view.

## Behaviour

`GroundMenu` renders `<GameMenu roomCode={roomCode} you={you} actions={...} onClose={onClose}>{children}</GameMenu>` with these actions, in this order, ids in brackets:
`Save snapshot` [`snapshot`] calls `onSaveSnapshot`; `Export log` [`log`] calls `onExportLog`; `End game` [`end`, danger, disabled with hint `This game has ended.` when `concluded`, disabled while `busy`] asks `window.confirm('End this game for everyone? Nothing more can be played in it.')` and only on yes calls `onEndGame`; `Leave game on this device` [`leave`, danger] asks `window.confirm('Leave this game on this device? It stays on the server, but this device will not find it again.')` and only on yes calls `onLeave` (no `onClose`). A confirm that says no leaves the menu open (use `keepOpen` on both confirming actions so `GameMenu` does not close first). After a yes on End game, call `onEndGame` then `onClose`. After a yes on Leave, call `onLeave` and do **not** call `onClose`: leaving moves the shell off this screen, and the view decides what closes (spec 94). There is **no undo action** (D8). The footer is empty.

## Tests (7) in `GroundMenu.test.tsx` (jsdom; stub `window.confirm`)

1. `test_01_it_lists_the_four_actions_in_order`
2. `test_02_save_snapshot_and_export_log_call_their_handlers_and_close`
3. `test_03_end_game_asks_first_and_does_nothing_on_no` (menu stays open)
4. `test_04_end_game_on_yes_calls_the_handler_and_closes` (and leave on yes calls `onLeave` without `onClose`)
5. `test_05_end_game_is_disabled_once_concluded`
6. `test_06_leave_asks_with_the_existing_sentence`
7. `test_07_children_and_the_room_code_are_shown_and_there_is_no_undo`

## Acceptance

Tests 01 to 07 pass; `tsc`, `eslint` clean.
