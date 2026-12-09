# Spec 91 - Dirtside: start with a name, set up on a board (work packages 5.1, 5.2, 5.3)

Task: L91
Depends: 90
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/lib/contentPolicy.test.ts src/ForceSignal.Web/src/components/contentPolicy.render.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx

## Goal

The same change spec 90 made for StarGrunt, for Dirtside: **Start Game needs only a name**, turn 0 is a **setup board**, saved numbers live in the sheets. Dirtside has more to enter, so its numbers get three sheets: `Numbers` (the single numbers), `Die tables` and `Chit pot`. Read spec 90 and its report first and follow its shape (same state names, same sheet wording, same board lead sentence).

## Read

- `project/specs/README-p5.md`; `project/specs/90-stargrunt-setup-board.md` and `reports/90.md` (how it was built).
- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`: the `!game || !snapshot` branch (the new-game screen: the die tables, the firer walk, the chit-pot builder with `addNumericalRow`, `setSpecialCount`), `start()` (including the firer-walk question `builtInWalkQuestion`), the platoon card, `Add platoon` and `Platoons` parts, `numbersNeedingAttention`.
- `src/ForceSignal.Web/src/lib/dirtsideProfile.ts` (`DirtsideProfileDraft`, `toProfileInput`, `firerWalkTouched`, `profileSummary`, `firerWalkSummary`), `chitPot.ts`, `dirtsideApi.ts` (`createGame`, `setProfile(game, profile, chitPot?)`), `groundProfileStore.ts` (`dirtsideNumbersFrom`, `dirtsideNumbersFromSnapshot`).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx` (edit); `src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx` (new)
- The existing tests in Verify, only where an assertion is made false by this restructure and its intent is kept (the report names each, with the reason). Never weaken one.
- `project/specs/reports/91.md`

Must not change: `StarGruntView.tsx`, the new components, `lib/*`, `main.tsx`, `style.css`. (The helper panels `DirtsideAssaultPanel`, `DirtsideFirefightPanel`, `DirtsideNervePanel`, `DirtsideElementCards` are spec 93's.)

## Behaviour

1. **New game screen**: heading, the introductory text, `GroundJoin`, message line unchanged. Under "Start a new game": `Game name`, the `Saved numbers` select when `listGroundProfiles('dirtside')` is non-empty (first option `None - enter them on the board`), and `Start Game`. All die-table, firer-walk, chit-pot and number inputs leave this screen. Start calls `api.createGame(gameName)` with the name only, or with `(gameName, toChitPotInput(numbers.chitPot), toProfileInput(numbers.profile))` for a chosen saved set (`dirtsideNumbersFrom(saved.values)`). **The built-in-walk question no longer asks at Start** (see 4). Success message `Started <name>. Open the cards to set it up.`
2. **Turn 0 board** (`turnNumber === 0 && !concluded`): the bar (`GroundNextStep`) and a `GroundSetupBoard` titled with the game's name, same lead sentence as StarGrunt, cards:
   - **Numbers** (`numbers`): the single numbers (systems-down recovery, area-defence reach, rungs lost under fire, leadership value range, the firer walk). State: what is entered or `Not entered`; tone `attention` when the firer walk is absent (`firerWalkSummary` says the built-in walk is played).
   - **Die tables** (`tables`): fire control, posture, signature. State from `profileSummary`; `attention` when `profile.fireControl.length === 0`.
   - **Chit pot** (`chitpot`): state from the existing chit-pot summary; `attention` when `chitPot?.isBuiltInDefaultGuess`.
   - **Forces** (`forces`): platoons by side with counts; `attention` until two sides each have a platoon.
   - **This device** (`device`): `This phone plays <sideWords>` via `useGroundSide('dirtside', ...)`, called before any early return.
3. **Sheets**: `Numbers`, `Die tables` and `Chit pot` move today's inputs **verbatim** (labels, placeholders, the chit-pot row builder) and share one draft pair (`profile`, `pot`) set from `dirtsideNumbersFromSnapshot(snapshot.profile, snapshot.chitPot)` whenever any of the three opens. Each has `Save numbers`, calling `run(() => api.setProfile(game, toProfileInput(profile) ?? null, toChitPotInput(pot)), 'Numbers saved to the game.')` then closing the sheet on success; refusals stay as the server's sentence. Each of the three also shows the `Saved numbers` block (save the whole pair under a name, load into the draft only, forget). `Forces` holds the platoon roster with Edit/Remove, `Add a platoon` and any force-transfer parts, unchanged. `This device` holds `GroundSidePicker` and `GroundShare`.
4. **The built-in-walk question moves to Begin Turn at turn 0.** Where Start used to ask `builtInWalkQuestion` when the firer walk was untouched, pressing Begin Turn on the turn-0 board when `snapshot.profile?.firerWalk` is absent asks it; a no sets the message `Enter your firer walk, or press Begin Turn again to play the built-in one.` and does not begin; a yes begins. From turn 1 nothing is asked.
5. As in spec 90: the old turn-controls row (with Finish Game and Leave Game) stays below the board at turn 0; play and concluded pages are unchanged by this spec; the `This game's numbers` details block stays in play.

## Tests (12) in `DirtsideSetupBoard.test.tsx`

1. `test_01_start_game_needs_only_a_name` (`createGame` called with the name only)
2. `test_02_the_new_game_screen_has_no_numbers_or_chit_pot_form`
3. `test_03_a_saved_set_is_sent_with_the_new_game`
4. `test_04_turn_zero_shows_five_cards_and_no_inline_roster`
5. `test_05_the_cards_flag_a_missing_walk_missing_tables_and_a_guessed_pot`
6. `test_06_the_numbers_sheet_saves_with_set_profile_and_returns_to_the_board`
7. `test_07_the_die_tables_and_chit_pot_sheets_open_showing_what_the_game_holds` (a built-in-guess pot opens an empty builder)
8. `test_08_saved_numbers_can_be_saved_loaded_and_forgotten`
9. `test_09_the_forces_sheet_adds_edits_and_removes_a_platoon`
10. `test_10_the_device_sheet_has_the_side_picker_and_the_game_code`
11. `test_11_begin_turn_asks_about_the_built_in_walk_only_when_it_is_missing_and_only_at_turn_zero`
12. `test_12_from_turn_one_there_is_no_board`

## Acceptance

Tests 01 to 12 exist and pass; every Verify file passes (changed old tests listed with reasons); the content-policy tests pass unchanged; `tsc`, `eslint` clean.

## Not to do

No activation, menu, debrief or side-in-the-bar work. No StarGrunt. No change to what any button sends to the server.
