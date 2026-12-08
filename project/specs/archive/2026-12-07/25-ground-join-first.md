# Spec 25 - Ground games: "Join a game" comes before the numbers form (work package 0.6)

Task: L25
Depends: 24
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx

## Goal

A guest joining a ground game must scroll past the whole numbers form to find the Join field (about 1,943 px down in StarGrunt, 2,954 px in Dirtside).
Reorder the setup screen of both engines into two blocks: **Join a game** (the code field) first, then **Start a new game** with the numbers form inside a
`<details>`, open only when the code field is empty.

## Read

- `StarGruntView.tsx` lines ~377-503 (the setup return: heading, game name, the range-table fieldset, Start Game, status, `GroundJoin`) and
  `DirtsideView.tsx` (the setup return, `GroundJoin` at ~line 582) and `components/ground/GroundShare.tsx` `GroundJoin` (its own state `text`; it has no way to tell its parent the
  field is empty).
- `src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx` and `DirtsideView.test.tsx` (tests that find the setup controls; reordering must not break them).
- `e2e-ground/phoneLayout.spec.ts` (how the first-viewport assertions are written; you add one, not run).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundShare.tsx` (edit: `GroundJoin` reports its text through an optional `onTextChange?: (text: string) => void`)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`, `DirtsideView.tsx` (edit: the setup return only)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`, `DirtsideView.test.tsx` (edit only assertions this change makes false)
- `src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx` (new)
- `src/ForceSignal.Web/e2e-ground/phoneLayout.spec.ts` (edit: add one test; **it is not run by the runner**)
- `project/specs/reports/25.md`

Must not change: the game (not setup) view, `GroundNextStep.tsx`, `groundShare.ts`, CSS, server files.

## Behaviour

Both engines' setup screen becomes, in DOM order:

1. The existing title and intro line.
2. A block `<div className="card-module" aria-label="Join a game">` = `GroundJoin` (unchanged markup), rendered **first** and always (it is hidden today when a stored
   `handle` is reopening; keep that condition).
3. A heading-like label `Start a new game` (`<span className="label module-title">`) and a `<details className="game-numbers new-game" open={joinText.trim() === ''}>` whose
   `<summary>` reads `Numbers for a new game` and which holds the game name field, the numbers (range table, or die tables and chit pot), Start Game and Forget Last Game, exactly as
   they are today. The parent keeps `joinText` state fed by `GroundJoin`'s `onTextChange`. Typing a code closes the details; clearing it reopens it.
4. The status paragraph (`ground-status`) stays at the end of the section, unchanged.

Worked example: a fresh phone opens StarGrunt: the first input in the DOM is the Game code field (inside "Join a game"), then the "Start a new game" details with Game name and every
numbers input after it; typing `abc` in the code field collapses the details; deleting it opens them again.

## Tests (12) in `GroundSetupOrder.test.tsx` (copy the mocking from `DirtsideAssault.test.tsx`; titles `test_NN_...`)

For StarGrunt (1 to 6) and Dirtside (7 to 12), each pair is the same check on the other engine:

1. `test_01_stargrunt_the_join_field_precedes_the_first_numbers_input_in_dom_order`.
2. `test_02_stargrunt_the_new_game_details_is_open_when_the_code_field_is_empty`.
3. `test_03_stargrunt_typing_a_code_closes_the_details_and_clearing_it_reopens_them`.
4. `test_04_stargrunt_start_game_and_the_numbers_still_work_inside_the_details` (fill one number, press Start Game, `createGame` called with it).
5. `test_05_stargrunt_join_game_still_calls_join_with_the_parsed_code`.
6. `test_06_stargrunt_a_reopening_stored_game_hides_the_join_block_as_before`.
7. `test_07_dirtside_the_join_field_precedes_the_first_numbers_input_in_dom_order`.
8. `test_08_dirtside_the_new_game_details_is_open_when_the_code_field_is_empty`.
9. `test_09_dirtside_typing_a_code_closes_the_details_and_clearing_it_reopens_them`.
10. `test_10_dirtside_start_game_and_the_numbers_still_work_inside_the_details`.
11. `test_11_dirtside_join_game_still_calls_join_with_the_parsed_code`.
12. `test_12_ground_join_reports_every_keystroke_through_on_text_change` (renders `GroundJoin` alone).

And, outside the 12 and not run by the runner: one new test in `e2e-ground/phoneLayout.spec.ts`, "the Join field is within the first viewport at 390x844" for both engines (copy a neighbouring test's
structure; assert `boundingBox().y + height <= 844`).

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.
- The e2e test is written and lint-clean; the report says plainly it was **not run**.

## Not to do

No change to the game view. No CSS. Do not move or rename any numbers input's label (the tests and e2e find them by label).
