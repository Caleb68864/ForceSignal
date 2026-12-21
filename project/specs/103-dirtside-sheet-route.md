# Spec 103 - Dirtside's setup sheets follow the route

Task: L103
Depends: 101
Verify: src/ForceSignal.Web/src/components/ground/DirtsideSheetRoute.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideMenu.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideActivation.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/DirtsideSheetRoute.test.tsx

## Goal

The same change as spec 102, for `DirtsideView`: its setup sheet (`numbers`, `tables`, `chitpot`, `forces`, `device`) becomes route state.

## Read

- `project/specs/README-cleanup.md` ("Binding names"); `src/ForceSignal.Web/src/components/ground/useGroundSheet.ts` (spec 101).
- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`: search for `useState<'numbers' | 'tables' | 'chitpot' | 'forces' | 'device' | null>`, `setSheet(`, `closeSheet`, `enterSheet`, `draftFromSnapshot`, the `sheet === 'numbers'` ladder and the `GroundSetupBoard` element.
- `src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx` for how the view is rendered and its API mocked.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`
- `src/ForceSignal.Web/src/components/ground/DirtsideSheetRoute.test.tsx` (new)
- `project/specs/reports/103.md`

Must not change: `StarGruntView.tsx`, `GroundSetupBoard.tsx`, `main.tsx`, `lib/*`, any existing test.

## Behaviour

1. Add `GroundSheetProps` to the props. Replace the `sheet` state with `useGroundSheet(['numbers', 'tables', 'chitpot', 'forces', 'device'] as const, props)`. `setSheet('x')` becomes `openSheet('x')`; `closeSheet` and the existing `setSheet(null)` (the reset when a game starts or the setup is cleared; search for it) become the hook's `close`. Used on its own the view behaves exactly as before.
2. **Drafts.** `enterSheet(target)` calls `draftFromSnapshot()` (seeding the numbers, tables and chit-pot drafts) and then opens the sheet. A sheet opened by the route alone (reload, forward) must be seeded the same way: use the ref-and-effect method from spec 102 step 2 with `seededFor` holding the sheet name; seed with `draftFromSnapshot()` when the sheet is `numbers`, `tables` or `chitpot` and the snapshot is present and not yet seeded for this opening; a snapshot refresh must not overwrite what is being typed. `forces` and `device` need no seeding (today's `onOpen` for them does not seed).
3. Unknown names read as closed. The view does not touch `window.location` or `history`.
4. Run `npx prettier --write` on the two files you changed before the final test run.

## Tests (9) in `DirtsideSheetRoute.test.tsx`

Copy the mocking from `DirtsideSetupBoard.test.tsx`.

1. `test_01_standalone_a_card_opens_its_sheet_and_back_to_the_board_closes_it`
2. `test_02_controlled_clicking_each_card_calls_onOpenSheet_with_its_name` (numbers, tables, chitpot, forces, device)
3. `test_03_controlled_the_sheet_prop_opens_that_sheet` (`tables`)
4. `test_04_controlled_back_to_the_board_calls_onCloseSheet`
5. `test_05_controlled_an_unknown_sheet_name_shows_the_board` (`sheet: 'fleet'`)
6. `test_06_a_numbers_sheet_opened_by_the_prop_alone_shows_the_saved_numbers`
7. `test_07_a_chitpot_sheet_opened_by_the_prop_alone_shows_the_saved_pot`
8. `test_08_typing_survives_a_snapshot_refresh`
9. `test_09_escape_calls_onCloseSheet`

## Acceptance

Tests 01 to 09 pass; every Verify file passes with no change to the old ones; `tsc`, `eslint` clean; prettier-clean; the `DirtsideView.tsx` diff is the sheet wiring only.

## Not to do

No change to sheet contents, the activation form, the game tabs, the menu or any copy. No `any`.
