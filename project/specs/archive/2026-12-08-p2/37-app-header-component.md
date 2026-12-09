# Spec 37 - The app header component (work package 2.3, header)

Task: L37
Depends: none
Verify: src/ForceSignal.Web/src/components/AppHeader.test.tsx
Requires: src/ForceSignal.Web/src/components/AppHeader.tsx src/ForceSignal.Web/src/components/AppHeader.css src/ForceSignal.Web/src/components/AppHeader.test.tsx

## Goal

One header for every screen: back arrow, title, a small system label, the room chip, the link state, How to play, and the menu button. It replaces the old
"topbar" (spec 45 swaps it in). This spec writes the component and its stylesheet only, as a pure presentational component.

## Read

- `project/specs/README.md`: "The shell, in one page" (Header) and the binding block for `AppHeader` (props are binding).
- `src/ForceSignal.Web/src/main.tsx` lines ~1600 to 1665: the current topbar. Keep these strings and classes exactly, because tests and the Playwright specs look for them:
  the link chip is `<span className="link-state live|reconnecting|offline" title="Realtime link <state>">` with the text `Link live`, `Reconnecting` or `Link lost`; the How to play button is
  `<button className="ghost help-open" type="button" aria-haspopup="dialog">How to play</button>`; the exit button text is `Exit Public Display`.
- `src/ForceSignal.Web/src/style.css`: `.link-state` rules (search `.link-state`, ~line 2613) and the `.topbar` rules (~line 177) for the look; do not edit `style.css`.
- `src/ForceSignal.Web/e2e-ground/touchTargets.spec.ts` (every control at least 44 px square on a phone).

## Allowed files

- `src/ForceSignal.Web/src/components/AppHeader.tsx`, `AppHeader.css`, `AppHeader.test.tsx` (new)
- `project/specs/reports/37.md`

## Behaviour

`<header className="app-header" data-testid="app-header">`, sticky at the top (`position: sticky; top: 0; z-index: 40`), one row on a 390 px phone, at most 56 px tall when nothing wraps.

1. **Back.** When `onBack` is set: `<button type="button" className="ghost app-header-back" aria-label={backLabel ?? 'Back'} onClick={onBack}>‹</button>`.
2. **Title block.** `<div className="app-header-title">` with an optional `<small className="app-header-system">{system}</small>` above an `<h1>{title}</h1>` (the page's only `h1`).
3. **Room chip.** When `roomCode` is set: `<button type="button" className="ghost room-chip" aria-label={`Room ${roomCode}: show the code and invite link`} onClick={onRoomChip}>{roomCode}</button>`;
   render it disabled when `onRoomChip` is missing.
4. **Link state.** When `linkState` is set the `span.link-state` above.
5. **How to play.** When `onHelp` is set and `publicMode` is not: the help button above.
6. **Menu.** When `onMenu` is set and `publicMode` is not: `<button type="button" className="ghost app-header-menu" aria-label="Game menu" aria-haspopup="dialog" aria-expanded={menuOpen === true} onClick={onMenu}>Menu</button>`.
7. **Public display.** When `publicMode` is true render only the title block and `<button type="button" className="ghost" onClick={onExitPublic}>Exit Public Display</button>`: no back, chip, help or menu.
8. `children` render last inside a `<div className="app-header-extra">` (spec 43 puts a status note there), only when given.
9. `AppHeader.css` (imported): flex row, gap 8 px, `align-items: center`, padding `8px 12px`, `padding-top: calc(8px + env(safe-area-inset-top))`, background `var(--panel)` with a `var(--line)` bottom border;
   the title block takes the free space and truncates with an ellipsis; every button has `min-height: 44px; min-width: 44px`; the link-state chip is small and its three colours reuse `var(--green)`, `var(--amber)`, `var(--red)`;
   `.app-header-extra` wraps onto its own full-width row. On widths under 380 px the system label and the "How to play" text may be hidden, but the button keeps its accessible name (use `aria-label`). `@media print { .app-header { display: none !important; } }`.

## Tests (10), `AppHeader.test.tsx` (jsdom; titles `test_NN_...`)

1. `test_01_the_title_is_the_pages_only_h1`
2. `test_02_the_back_arrow_shows_with_its_label_and_calls_back`: default label `Back`, custom label `Home`.
3. `test_03_no_back_arrow_without_a_handler`
4. `test_04_the_room_chip_names_the_room_and_calls_back`
5. `test_05_the_link_chip_says_live_reconnecting_or_lost`: three renders, plus the `title`.
6. `test_06_how_to_play_and_menu_appear_only_with_their_handlers`
7. `test_07_the_menu_button_reports_expanded`
8. `test_08_public_mode_shows_only_the_title_and_exit`: exit calls back; no menu, chip or help.
9. `test_09_children_render_in_the_extra_row`
10. `test_10_the_system_label_renders_above_the_title`

## Acceptance

Tests 01 to 10 exist and pass; `tsc` and `eslint` clean; CSS file exists and is imported; nothing else changed.
