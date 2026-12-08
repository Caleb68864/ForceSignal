# Spec 90 - StarGrunt: start with a name, set up on a board (work packages 5.1, 5.2, 5.3)

Task: L90
Depends: 83, 87, 88
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/lib/contentPolicy.test.ts src/ForceSignal.Web/src/components/contentPolicy.render.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx

## Goal

Today StarGrunt's first screen is a long "Numbers for a new game" form that must be filled before **Start Game**, and turn 0 is the same page of cards as play. Phase 1 made the server accept a game with an empty profile, a profile set while turn 0, and unit edit/remove at turn 0. Use that:

1. **Start Game needs only a name.** (Optionally a saved set of numbers, spec 83.)
2. **Turn 0 is a board** (spec 88's `GroundSetupBoard`): cards **Numbers**, **Forces**, **This device**, each opening a full-screen sheet. The bar's primary is **Begin Turn**, and the screen says what it locks.
3. **Saved numbers** (WP 5.2) live in the Numbers sheet.

Content policy: the board ships no number; a new game opens with no profile; saved sets hold only what the player typed.

## Read

- `project/specs/README-p5.md`: "Decisions", "Binding names" for `GroundSetupBoard`, `groundProfileStore`, `GroundSidePicker` / `useGroundSide`, and the views' props. Reports `83.md`, `87.md`, `88.md` for what was built.
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`: the `!handle || !snapshot` branch (the new-game screen and its range-table `<fieldset>`), `start()`, the `UnitCard`, `AddUnitPanel` and "Force transfer" parts, and where `rosterOpen` is used. `src/ForceSignal.Web/src/components/ground/GroundSetupBoard.tsx`, `GroundSidePicker.tsx`, `useGroundSide.ts`, `GroundShare.tsx`.
- `src/ForceSignal.Web/src/lib/groundProfileStore.ts`, `starGruntProfile.ts`, `starGruntApi.ts` (`createGame`, `setProfile`).
- Existing tests: `GroundSetupOrder.test.tsx`, `GroundRosterEdit.test.tsx`, `StarGruntView.test.tsx` (what they click and expect); `lib/contentPolicy.test.ts` imports `newUnitForm`, `newShotForm`, `newAssaultForm`, `newThreatLevel` from the view: keep those exports.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx` (edit); `src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx` (new)
- The existing tests in Verify, **only** where an assertion is made false by this restructure and its intent is kept (the report names each, with the reason). Never weaken one.
- `project/specs/reports/90.md`

Must not change: `DirtsideView.tsx`, any new component from specs 85 to 89, `lib/*`, `main.tsx`, `style.css`.

## Behaviour

1. **New game screen** (no game held, or no snapshot yet). Keep the heading, the introductory sentence, the `GroundJoin` box and the message line. Under "Start a new game": `Game name`, then (only when `listGroundProfiles('stargrunt')` is non-empty) a `Saved numbers` select whose first option is `None - enter them on the board`, then `Start Game`. The range-table fieldset, the `<details>` "Numbers for a new game" and every numbers input leave this screen (they move to the Numbers sheet, below). Start calls `api.createGame(gameName, input)` where `input` is `toStarGruntProfileInput(starGruntDraftFrom(saved.values) ?? empty)` for a chosen saved set and **absent** otherwise: `createGame(gameName)` with one argument. Success message `Started <name>. Open the cards to set it up.` `Forget Last Game` and the reopen behaviour stay as they are.
2. **Turn 0 board**: when `snapshot.turnNumber === 0 && !snapshot.concluded`, render `<GroundNextStep>` (the bar, as today) and a `GroundSetupBoard` titled with the game's name, lead `Set the game up, then Begin Turn. Begin Turn locks the roster and the numbers for the whole game.`, cards:
   - **Numbers** (`numbers`): `state` = `Range table not entered` with tone `attention` when `starGruntProfileIsEmpty(snapshot.profile)`, else `starGruntProfileSummary(snapshot.profile)` with tone `ready`. Opens the sheet `Numbers` (below).
   - **Forces** (`forces`): `state` lists each side and its unit count (`blue: 2 units, red: 0 units`); tone `attention` until two sides each have a unit. Opens the sheet `Forces`.
   - **This device** (`device`): `state` = `This phone plays <sideWords>` (from `useGroundSide('stargrunt', handle?.gameId ?? null, snapshot?.sides ?? [])`, **called before any early return**); tone `idle`. Opens the sheet `This device`.
3. **Sheets** (state `sheet: 'numbers' | 'forces' | 'device' | null` in the view):
   - `Numbers`: the range-table fieldset moved here **verbatim** (same labels, placeholders, `Not entered`), bound to the `profile` draft, which is set from `starGruntDraftFromProfile(snapshot.profile)` each time the sheet opens. A `Save numbers` button calls `run(() => api.setProfile(game, toStarGruntProfileInput(profile) ?? null), 'Numbers saved to the game.')`, then closes the sheet when it succeeded (a refusal stays on the sheet, as the server's sentence). A `Saved numbers` block: a name input and `Save these numbers for later` (`saveGroundProfile('stargrunt', name, profile)`), a select of saved sets with `Load` (fills the draft only, message `Loaded <name>. Press Save numbers to use them in this game.`) and `Forget`.
   - `Forces`: the by-side roster of `UnitCard`s (with Edit and Remove), `AddUnitPanel` and the Force transfer card, moved here unchanged. (`rosterOpen` is always true at turn 0.)
   - `This device`: `GroundSidePicker` (bound to the hook) and `GroundShare` (game code, room code, link).
4. **Not changed here:** at turn 0 the existing turn-controls row (Begin Turn, goes first, passes, End Turn, **Finish Game**, **Leave Game**) stays below the board as it is today; spec 94 moves End and Leave to the menu. From turn 1 on, and for a concluded game, the page is exactly as it is today (spec 92 changes play, spec 94 the debrief). The `This game's numbers` details block stays in play.
5. A game with a profile but opened through a stored handle (reload) shows the same board. Nothing here changes what a refusal says.

## Tests (12) in `StarGruntSetupBoard.test.tsx`

Mock the API module and `groundLive.ts` as `GroundShellStatus.test.tsx` does; clear `localStorage` in `beforeEach`.

1. `test_01_start_game_needs_only_a_name` (enabled with nothing typed; `createGame` called with the name and no second argument)
2. `test_02_the_new_game_screen_has_no_numbers_form` (no `Band for D` label, no "Numbers for a new game")
3. `test_03_a_saved_set_is_sent_with_the_new_game` (seed a saved set typed by the test; choose it; `createGame` gets the input)
4. `test_04_turn_zero_shows_three_cards_and_no_inline_roster`
5. `test_05_the_numbers_card_says_not_entered_for_an_empty_profile` (and shows the summary when entered)
6. `test_06_the_numbers_sheet_saves_with_set_profile_and_returns_to_the_board`
7. `test_07_the_numbers_sheet_opens_showing_what_the_game_holds`
8. `test_08_saved_numbers_can_be_saved_loaded_and_forgotten`
9. `test_09_the_forces_sheet_adds_edits_and_removes_a_unit`
10. `test_10_the_device_sheet_has_the_side_picker_and_the_game_code` (choosing red shows `This phone plays red` on the card after closing the sheet)
11. `test_11_the_lead_says_begin_turn_locks_and_the_bar_begins_the_turn`
12. `test_12_from_turn_one_there_is_no_board`

## Acceptance

Tests 01 to 12 exist and pass; every Verify file passes (changed old tests listed in the report with reasons); no numeric default was introduced (`contentPolicy.test.ts` and `contentPolicy.render.test.tsx` pass unchanged); `tsc`, `eslint` clean.

## Not to do

No activation, menu, debrief or bar-side work (specs 92 and 94). No Dirtside. No change to what any button sends to the server.
