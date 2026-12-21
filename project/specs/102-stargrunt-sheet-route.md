# Spec 102 - StarGrunt's setup sheets follow the route

Task: L102
Depends: 101
Verify: src/ForceSignal.Web/src/components/ground/StarGruntSheetRoute.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntMenu.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntActivation.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/StarGruntSheetRoute.test.tsx

## Goal

`StarGruntView` keeps its setup sheet (`numbers`, `forces`, `device`) in `const [sheet, setSheet] = useState(...)`, so the phone's back button leaves the screen. Make the sheet follow the props the shell will pass (`sheet`, `onOpenSheet`, `onCloseSheet`: spec 101's `GroundSheetProps`), so that opening a card is a route change and closing the sheet is "back".

## Read

- `project/specs/README-cleanup.md` ("Binding names"); `src/ForceSignal.Web/src/components/ground/useGroundSheet.ts` (spec 101).
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`: search for `useState<'numbers' | 'forces' | 'device' | null>`, `closeSheet`, `setSheet(`, `sheetContent`, the `GroundSetupBoard` element with `cards={[`, and `starGruntDraftFromProfile`.
- `src/ForceSignal.Web/src/components/ground/GroundSetupBoard.tsx` (the board takes `sheet={ title, onClose, children } | null`; unchanged).
- `src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx` for how the view is rendered and its API mocked.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`
- `src/ForceSignal.Web/src/components/ground/StarGruntSheetRoute.test.tsx` (new)
- `project/specs/reports/102.md`

Must not change: `DirtsideView.tsx`, `GroundSetupBoard.tsx`, `main.tsx`, `lib/*`, any existing test (they render the view with no sheet props and must pass unchanged).

## Behaviour

1. Add `GroundSheetProps` to the view's props (keep `onStatus`, `menuOpen`, `onCloseMenu`, `onHome`). Replace the `sheet` state with `const { sheet, open: openSheet, close: closeSheet } = useGroundSheet(['numbers', 'forces', 'device'] as const, props)`. Every `setSheet('x')` becomes `openSheet('x')`; the old `closeSheet` and the "Back to the board" and Save-numbers paths use the hook's `close`. Used on its own (no `sheet` prop) the view behaves exactly as before.
2. **The Numbers draft.** The card's `onOpen` today seeds the draft (`setProfile(starGruntDraftFromProfile(snapshot.profile))`) and opens the sheet. A reload at `#/setup/numbers`, or a forward navigation, opens the sheet without that click. Seed the draft whenever the Numbers sheet appears and the snapshot is present and the draft has not been seeded for this opening: keep a ref `seededFor` (`null` or `'numbers'`); an effect on `[sheet, snapshot]` seeds and sets it when `sheet === 'numbers' && snapshot && seededFor.current !== 'numbers'`, and clears it when `sheet !== 'numbers'`. The card's `onOpen` seeds and sets the ref too, so the draft is seeded once and what the player has typed is never overwritten while the sheet stays open (a snapshot refresh arriving must not reset the draft).
3. A sheet name that the view does not know (anything but the three) reads as closed (the hook already does this).
4. The sheet renders only where it renders today (the setup board, turn 0). If the route says `forces` but the game has started (the board is not shown), nothing extra appears; the shell's screen logic moves the route.
5. The view must not touch `window.location` or `history` itself; that is the shell's job.
6. Run `npx prettier --write` on the two files you changed before the final test run.

## Tests (8) in `StarGruntSheetRoute.test.tsx`

Copy the mocking from `StarGruntSetupBoard.test.tsx` (mock `starGruntApi.ts` and `groundLive.ts`; a game with no units at turn 0).

1. `test_01_standalone_a_card_opens_its_sheet_and_back_to_the_board_closes_it` (no props)
2. `test_02_controlled_clicking_a_card_calls_onOpenSheet_with_its_name` (`sheet: null`; the sheet does not open by itself)
3. `test_03_controlled_the_sheet_prop_opens_that_sheet` (`sheet: 'forces'` shows the Forces sheet dialog)
4. `test_04_controlled_back_to_the_board_calls_onCloseSheet`
5. `test_05_controlled_an_unknown_sheet_name_shows_the_board` (`sheet: 'tables'`)
6. `test_06_a_numbers_sheet_opened_by_the_prop_alone_shows_the_saved_numbers` (`sheet: 'numbers'` on first render with a snapshot that has a Leadership range: the inputs hold the saved values)
7. `test_07_typing_in_the_numbers_sheet_survives_a_snapshot_refresh` (type, then trigger a refresh the way `StarGruntSetupBoard.test.tsx` or the live hook mock allows; the typed value stays)
8. `test_08_escape_calls_onCloseSheet` (the board's Escape handling goes through the same close)

## Acceptance

Tests 01 to 08 pass; every Verify file passes with no change to the old ones; `tsc`, `eslint` clean; the files are prettier-clean; the diff to `StarGruntView.tsx` is the sheet wiring only (no layout, no copy change).

## Not to do

No change to what any sheet contains, to the activation form choice, to the game tabs, or to the menu. No `any`.
