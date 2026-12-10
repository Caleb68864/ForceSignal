# Spec 88 - The ground setup board component (work package 5.1)

Task: L88
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/GroundSetupBoard.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundSetupBoard.tsx src/ForceSignal.Web/src/components/ground/GroundSetupBoard.css src/ForceSignal.Web/src/components/ground/GroundSetupBoard.test.tsx

## Goal

A presentational board for a ground game before turn 1: a column of cards, each showing its state and opening a full-screen **sheet** (an editor) that returns to the board. It knows nothing about StarGrunt or Dirtside; specs 90 and 91 fill it. Cards and sheets are client state held by the view.

## Read

- `project/specs/README-p5.md`, "`components/ground/GroundSetupBoard.tsx`" (binding).
- `project/specs/reference/PROPOSAL.md`, section 4.1 steps 3 and 4 and the Phase 5 table row 5.1 (cards, "the roster and numbers lock").
- `src/ForceSignal.Web/src/components/GameMenu.tsx` and `GameMenu.css` (how a full-screen sheet is built here: backdrop, focus on open, Escape), `src/ForceSignal.Web/src/components/HomeScreen.tsx` + `.css` (card styling).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundSetupBoard.tsx`, `GroundSetupBoard.css`, `GroundSetupBoard.test.tsx` (new)
- `project/specs/reports/88.md`

Must not change: `style.css`, any view.

## Behaviour

1. Without a sheet: `<section className="ground-board" aria-label={title}>` with `<h2>{title}</h2>`, the optional `lead` as `<p className="constraint-line">`, one `<section className="ground-card tone-<tone>" aria-label={card.title}>` per card (title, `state` line, `detail` node, and a button `openLabel ?? 'Edit'` when `onOpen` is given, whose accessible name is `<openLabel> <title>`, e.g. "Edit Numbers"), then `children`. `tone` defaults to `idle`; `attention` cards (something missing or guessed) get a visible marker that is not colour alone (a leading "!" in the state line's `<span aria-hidden>` plus the words in `state`).
2. With a sheet: render only `<section className="ground-sheet" role="dialog" aria-modal="true" aria-label={sheet.title}>` with a header row (a `Back to the board` button, `aria-label="Back to the board"`, then the title as `<h2>`) and `sheet.children`. The board and its cards are **not rendered** while a sheet is open. Escape calls `sheet.onClose`; the back button gets focus when the sheet opens.
3. The sheet is full width of the main column, scrolls with the page (no inner scroll box), and the header row is sticky at the top. Buttons are at least 44 px tall. Colour variables only.

## Tests (7)

1. `test_01_it_renders_each_card_with_its_state_and_an_open_button`
2. `test_02_the_open_button_calls_onOpen_with_a_name_that_includes_the_title`
3. `test_03_a_card_without_onOpen_has_no_button`
4. `test_04_an_attention_card_carries_a_marker_besides_colour`
5. `test_05_with_a_sheet_the_cards_are_not_rendered`
6. `test_06_back_to_the_board_and_escape_close_the_sheet`
7. `test_07_children_render_under_the_cards`

## Acceptance

Tests 01 to 07 pass; `tsc`, `eslint` clean.
