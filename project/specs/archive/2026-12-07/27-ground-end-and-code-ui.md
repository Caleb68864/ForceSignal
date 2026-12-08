# Spec 27 - Ground games: Finish game, the concluded state, and the short code (work packages 1.8 and 1.9, UI half)

Task: L27
Depends: 13, 14, 26
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/lib/groundNextStep.test.ts src/ForceSignal.Web/src/lib/groundShare.test.ts src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx

## Goal

Specs 13 and 14 gave ground games an end (`endGame`, snapshot `concluded`) and a short room code (`joinByCode`, snapshot `joinCode`). Show them:
a **Finish Game** command that ends the game for every device (and a concluded state that says so), the short code in the share panel, and
the Join field accepting the short code as well as the long one. No winner is shown: the rulebook decides.

## Read

- `lib/groundNextStep.ts` and its test (the `GroundStep` type, `primary` values, `groundNextStep(...)`), `components/ground/GroundNextStep.tsx`.
- `components/ground/GroundShare.tsx` (`GroundShare`: `Show Game Code`, `code`; `GroundJoin`: `fromGameCode`) and `lib/groundShare.ts` + test (`toGameCode`, `fromGameCode`).
- `StarGruntView.tsx` / `DirtsideView.tsx`: how the turn buttons and the Leave Game button are laid out in the game view, `join(handle)`, `leave`, `run`.
- `lib/starGruntApi.ts`/`dirtsideApi.ts`: `endGame`, `joinByCode` (specs 13, 14); `types.ts`: `concluded`, `joinCode` on the snapshots.

## Allowed files

- `src/ForceSignal.Web/src/lib/groundNextStep.ts`, `groundNextStep.test.ts` (edit: the concluded step)
- `src/ForceSignal.Web/src/lib/groundShare.ts`, `groundShare.test.ts` (edit: `looksLikeRoomCode` only)
- `src/ForceSignal.Web/src/components/ground/GroundShare.tsx` (edit: show the short code; Join accepts either)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`, `DirtsideView.tsx` (edit: Finish Game, concluded state, join by code)
- `src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`, `DirtsideView.test.tsx` (edit only assertions this change makes false)
- `src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx` (new)
- `project/specs/reports/27.md`

Must not change: `types.ts`, `lib/*Api.ts`, CSS, server files.

## Behaviour

1. `groundNextStep`: when the snapshot has `concluded`, the step is `{ heading: 'Game over', you: 'Ended by {concludedBy}. Nothing more can be played; the log is still here to read.', primary: null }` and no
   other branch runs. (Read the function to add this in its own style; keep the `GroundStep` shape.)
2. **Finish Game**: a ghost button in each game view next to Leave Game, visible when the game is not concluded. Click: `window.confirm('End this game for everyone? Nothing more can be played in it.')`, then
   `run(() => api.endGame(game, deviceLabel))` where `deviceLabel` is `'a device'` (the app has no device names; do not invent one), message `Game ended.`.
3. When the snapshot is concluded: every turn button and the Add/Edit/Remove forms are hidden or disabled (take the simplest way that the view already supports: the `canPlay` flag used for the Begin Turn action is
   the model; extend it with `&& !snapshot.concluded`), and a one-line notice under the title says `This game was ended by {concludedBy}.`. Leave Game stays. No winner or score text anywhere.
4. `lib/groundShare.ts`: `export function looksLikeRoomCode(text: string): boolean` is true for four or more words of letters separated by spaces, dashes, dots or underscores, optionally ending in a
   number of up to four digits, and false for a long code (contains `:`) and for fewer than three words. (It is a hint for routing the input, not validation: the server decides.)
5. `GroundShare` shows the short code when the snapshot has `joinCode` (new optional prop `joinCode?: string | null`): a `<p>` `Room code: <code className="game-code room-code">{joinCode}</code>` above the long code's
   Show/Hide control; the privacy line is unchanged. The long code stays available.
6. `GroundJoin` (`onJoin` unchanged for long codes): when the text `looksLikeRoomCode`, call a new prop `onJoinByCode(code: string)`; otherwise the existing `fromGameCode` path. Each view's `join` for a room code calls
   `api.joinByCode(code)`, then proceeds exactly as joining with a handle does. A 404 shows `That room code does not open a game on this server.` through `fail`.

Worked example: Blue taps Finish Game on a Dirtside game at turn 3 -> confirm -> `POST /api/dirtside/games/<id>/end` with `{ concludedBy: 'a device' }` -> both phones receive `GroundGameChanged`, refetch, and show
"Game over / Ended by a device." with the turn buttons gone. A third phone types `cobalt raven nova iron` in Join a game -> `joinByCode` -> the game opens (and shows the concluded notice).

## Tests (12) in `GroundEndAndCode.test.tsx` (copy the mocking from `DirtsideAssault.test.tsx`; titles `test_NN_...`)

1. `test_01_the_concluded_step_says_game_over_and_has_no_primary_action` (`groundNextStep`).
2. `test_02_looksLikeRoomCode_accepts_words_with_any_separator_and_an_optional_number_and_rejects_long_codes`.
3. `test_03_finish_game_is_offered_in_a_running_stargrunt_game_and_confirms_first`.
4. `test_04_a_confirmed_finish_calls_end_game_with_the_device_label`.
5. `test_05_a_concluded_stargrunt_game_shows_the_notice_and_no_turn_buttons_and_no_forms`.
6. `test_06_a_concluded_game_shows_no_winner_text` (no "winner", "victor", "won" in the rendered text).
7. `test_07_finish_game_in_dirtside_confirms_and_calls_end_game`.
8. `test_08_a_concluded_dirtside_game_hides_turn_buttons_and_shows_the_notice`.
9. `test_09_the_share_panel_shows_the_room_code_when_the_snapshot_has_one`.
10. `test_10_the_share_panel_without_a_join_code_looks_as_before`.
11. `test_11_typing_a_room_code_in_join_calls_join_by_code_and_opens_the_game` (one test, both engines).
12. `test_12_an_unknown_room_code_shows_the_servers_sentence_and_a_long_code_still_joins_as_before`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.

## Not to do

No winner, score or victory text. No device naming. No change to the long game code. No CSS.
