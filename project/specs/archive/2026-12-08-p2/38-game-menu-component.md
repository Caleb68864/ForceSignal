# Spec 38 - The game menu component (work package 2.3, menu)

Task: L38
Depends: none
Verify: src/ForceSignal.Web/src/components/GameMenu.test.tsx
Requires: src/ForceSignal.Web/src/components/GameMenu.tsx src/ForceSignal.Web/src/components/GameMenu.css src/ForceSignal.Web/src/components/GameMenu.test.tsx

## Goal

Everything in today's "Match commands" sidebar that is not the next move goes behind one button. This is the sheet that opens: a full-screen dialog with the room code,
who you are, the rules line, a slot for the table-and-points block, a list of action buttons, and a footer slot. Presentational only; spec 45 wires it to the app.

## Read

- `project/specs/README.md`: "The shell, in one page" (Game menu) and the binding block for `GameMenu` (props are binding).
- `src/ForceSignal.Web/src/components/RoomCode.tsx` (use it for the room section; do not copy it) and `components/HelpGuide.tsx` (how an existing overlay dialog is built: role, Escape, focus).
- `src/ForceSignal.Web/src/main.tsx` lines ~1777 to 1930: the sidebar this replaces, for the wording of its buttons.

## Allowed files

- `src/ForceSignal.Web/src/components/GameMenu.tsx`, `GameMenu.css`, `GameMenu.test.tsx` (new)
- `project/specs/reports/38.md`

## Behaviour

1. Root: `<div className="game-menu-backdrop" onClick={closeIfBackdrop}>` holding `<div className="game-menu" role="dialog" aria-modal="true" aria-label="Game menu">`. A click on the backdrop itself (not on the dialog) calls `onClose`.
2. Head row: `<h2>Game menu</h2>` and `<button type="button" className="ghost" aria-label="Close menu" onClick={onClose}>×</button>`. The close button takes focus when the menu mounts. `Escape` anywhere calls `onClose` (a `keydown` listener on `document`, removed on unmount).
3. Sections, each only when it has content:
   - Room: when `roomCode` is set, `<section aria-label="Room"><span className="label">Room</span><RoomCode code={roomCode} /></section>`.
   - `you` -> `<p className="menu-you">You: {you}</p>`; `rules` -> `<p className="menu-rules">{rules}</p>`.
   - `children` -> `<section className="menu-body">{children}</section>` (the table-and-points block lives here).
   - Actions: `<ul className="menu-actions">`, one `<li>` per action, each a `<button type="button" className={tone === 'danger' ? 'ghost menu-action danger' : 'ghost menu-action'} aria-pressed={pressed === undefined ? undefined : pressed} disabled={disabled}>`
     with the label; when `hint` is set a `<small className="command-blocker">{hint}</small>` follows the button inside the `<li>`.
   - `footer` -> `<footer className="menu-footer">{footer}</footer>`.
4. Clicking an action calls its `onClick`, then `onClose()`, unless the action has `keepOpen: true` (then only its `onClick`). A disabled action does neither.
5. `GameMenu.css` (imported): the backdrop is fixed, full viewport, `background: rgba(0,0,0,.6)`, `z-index: 60`; the dialog fills the width on a phone (full height, scrolls inside, `overscroll-behavior: contain`) and is a right-hand panel up to 480 px wide from 720 px up;
   `.menu-action` buttons are full width, left-aligned, `min-height: 48px`; `.danger` uses `var(--red)` text and border; `.menu-actions` has no list bullets. `@media print { .game-menu-backdrop { display: none !important; } }`.

## Tests (10), `GameMenu.test.tsx` (jsdom; titles `test_NN_...`)

1. `test_01_it_is_a_dialog_named_game_menu`
2. `test_02_the_close_button_has_focus_and_closes`
3. `test_03_escape_closes_and_the_listener_is_removed_on_unmount`: after unmount a later Escape does not call `onClose` again.
4. `test_04_a_backdrop_click_closes_but_a_click_inside_does_not`
5. `test_05_the_room_section_shows_the_code_with_copy_and_share_buttons`: `Copy code` and `Share invite link` from `RoomCode`.
6. `test_06_you_and_rules_lines_render_only_when_given`
7. `test_07_an_action_runs_then_closes_the_menu`: call order `onClick` then `onClose`.
8. `test_08_keep_open_runs_the_action_without_closing`
9. `test_09_a_disabled_action_does_nothing_and_a_hint_renders_beside_it`
10. `test_10_children_and_footer_render_in_their_slots_and_danger_and_pressed_are_reflected`: class `danger`, `aria-pressed`.

## Acceptance

Tests 01 to 10 exist and pass; `tsc` and `eslint` clean; CSS file exists and is imported; nothing else changed.
