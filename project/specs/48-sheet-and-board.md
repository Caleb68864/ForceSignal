# Spec 48 - The setup sheet frame and the setup board (work package 3.1)

Task: L48
Depends: 46
Verify: src/ForceSignal.Web/src/components/setup/SetupBoard.test.tsx src/ForceSignal.Web/src/components/setup/SetupSheet.test.tsx
Requires: src/ForceSignal.Web/src/components/setup/types.ts src/ForceSignal.Web/src/components/setup/SetupSheet.tsx src/ForceSignal.Web/src/components/setup/SetupSheet.css src/ForceSignal.Web/src/components/setup/SetupBoard.tsx src/ForceSignal.Web/src/components/setup/SetupBoard.css src/ForceSignal.Web/src/components/setup/SetupBoard.test.tsx src/ForceSignal.Web/src/components/setup/SetupSheet.test.tsx

## Goal

Two presentational components (and the shared `setup/types.ts`): the full-screen frame every setup sheet sits in, and the board itself (four cards and the player list). The board is short: at 390 px wide it must stay well under 1.5 viewports (844 px high) with a full two-player match.

## Read

- `project/specs/README.md`: "Binding names" (`SetupSheet`, `SetupBoard`, `BoardTarget`, the text table) and `lib/setupStatus.ts` types (`SetupStatus`, `SetupCard`, `SetupPlayer`).
- `src/ForceSignal.Web/src/components/GameMenu.tsx` and `GameMenu.css` (the existing full-screen sheet: focus the close button on open, Escape closes, `position: fixed; inset: 0`, print hidden). Follow the same pattern; do not import from it.
- `src/ForceSignal.Web/src/style.css`: only for the colour variables and the look of `.panel`, `.label` and buttons (do not edit it).
- `src/ForceSignal.Web/src/test/setupFixtures.ts` and `lib/setupStatus.ts` (spec 46 made them; they exist when this runs).

## Allowed files

- `src/ForceSignal.Web/src/components/setup/types.ts` (types only, exactly the `SetupResult`, `FleetActions` and `SetupActions` blocks from the README), `src/ForceSignal.Web/src/components/setup/SetupSheet.tsx`, `SetupSheet.css`, `SetupSheet.test.tsx`, `SetupBoard.tsx`, `SetupBoard.css`, `SetupBoard.test.tsx` (new)
- `project/specs/reports/48.md`

## Behaviour

**SetupSheet.** `<div className="setup-sheet" role="dialog" aria-modal="true" aria-label={title}>`, fixed to the whole screen above the app header (`z-index: 50`, below the game menu's 60), background `var(--bg)`, body scrolls with `overscroll-behavior: contain`, bottom padding that clears the action bar and the iOS safe area (`padding-bottom: calc(1rem + env(safe-area-inset-bottom))`).
Head row: a close button `<button type="button" className="ghost setup-sheet-close" aria-label={closeLabel ?? 'Back to the board'}>‹</button>` (min 44 px square, focused when the sheet opens) and `<h2>{title}</h2>`. Escape calls `onClose`. `children` fill the body; `footer`, when given, is a bar pinned to the bottom of the sheet (`position: sticky; bottom: 0`) with a top border. `@media print { .setup-sheet { display: none !important; } }`.

**SetupBoard.** `<section className="setup-board" aria-label="Setup board">` with one `<article className="setup-card state-<state>" aria-label={card.title}>` per card in `status.cards`, in order.
Each card: a head row with `<h2>{title}</h2>` and a state badge `<span className="setup-badge">` whose text is `To do` (todo), `Done` (done), `Set by the host` (locked) or `Waiting` (waiting); then `<p className="setup-summary">{summary}</p>`; then, when the card has warnings, `<ul className="setup-warnings" aria-label="Warnings">` with one `<li>` each (amber, never red: these never block).
Open buttons (plain `<button type="button">`, min height 44 px) call `onOpen(target)`:

- `rules` card: target `numbers`; label `Enter numbers` when state is `todo`, `View numbers` when `isHost` is false, else `Edit numbers`.
- `table` card: target `table`; label `Edit table and points` (host) or `View table and points` (guest).
- `force` card: target `fleet`; label `Add ships` when state is `todo`, else `Edit your force`.
- `players` card: no button. It renders `<ul className="setup-players">`: one `<li>` per `status.players`, text `<name>` (suffix ` (you)` when `isMe`), then a small line `<role> · Ready|Setting up · Online|Offline · <n> ship(s)`.

The board never mentions a number it was not given. The card order and layout are one column; at widths of 720 px and up the two top cards and the two bottom cards may sit side by side (CSS only). Compact: card padding 12 px, summary on one line where it fits.

## Tests (10), `SetupSheet.test.tsx` (4) and `SetupBoard.test.tsx` (6) (jsdom; titles `test_NN_...`)

SetupSheet:
1. `test_01_the_sheet_is_a_dialog_named_by_its_title_with_a_titled_h2`
2. `test_02_the_close_button_has_the_default_and_a_custom_label_and_calls_close`
3. `test_03_escape_closes_and_the_close_button_has_focus_on_open`
4. `test_04_the_footer_renders_only_when_given`

SetupBoard (build the status with `setupStatus(makeSnapshot(...), 'p1')` from the fixtures):
5. `test_05_four_cards_in_order_each_named_by_its_title`
6. `test_06_state_badges_say_to_do_done_set_by_the_host_and_waiting`
7. `test_07_open_buttons_have_the_right_labels_and_targets_for_host_and_guest`: host blank rules `Enter numbers`; host complete `Edit numbers`; guest `View numbers`; table host and guest; force with no ships `Add ships`, with ships `Edit your force`.
8. `test_08_warnings_list_under_the_card_and_the_board_has_no_start_or_blocking_control`: a ship with hull 0 shows its warning; the board renders no `button` named `Start battle` or `Ready`.
9. `test_09_the_players_card_lists_everyone_with_ready_and_online_and_marks_me`
10. `test_10_the_players_card_has_no_open_button`

## Acceptance

Tests 01 to 10 exist and pass; `tsc`, `eslint` clean; both CSS files exist and are imported; nothing else changed.
