# Spec 71 - The debrief screen and Play again (work package 4.5)

Task: L71
Depends: 63, 64
Verify: src/ForceSignal.Web/src/components/DebriefScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/DebriefScreen.tsx src/ForceSignal.Web/src/components/DebriefScreen.css src/ForceSignal.Web/src/components/DebriefScreen.test.tsx

## Goal

A screen of its own for the end of a Full Thrust battle. It reports what happened, says the rulebook decides, offers the
export, a snapshot and Home, and **Play again**. It replaces `BattleOverPanel`. It never names a winner.

## Read

- `project/specs/p4/README.md`: decisions, "Binding names / Play components" (`DebriefScreenProps`), "lib/debriefModel.ts", "lib/rematch.ts".
- `src/ForceSignal.Web/src/lib/debriefModel.ts` (spec 64), `lib/rematch.ts` (spec 63: only its types matter here).
- `src/ForceSignal.Web/src/components/BattleOverPanel.tsx` (today's panel: copy the voice), `components/RoomCode.tsx` (how a room code is shown, copied, shared), `components/GameMenu.css` (full-screen style to match).

## Allowed files

- `src/ForceSignal.Web/src/components/DebriefScreen.tsx` (new), `DebriefScreen.css` (new), `DebriefScreen.test.tsx` (new)
- `project/specs/p4/reports/71.md`

Must not change: `BattleOverPanel.tsx`, `main.tsx`, `style.css`.

## Behaviour

`DebriefScreen(props: DebriefScreenProps)` renders `<section class="debrief-screen" aria-label="Battle over">`:

1. Returns null when `debriefFor(snapshot)` is null.
2. A label `Battle over · turn {turnNumber}`; an `<h2>` with the server's `message` as given; then the sentence `rulebookNote` in a `<p class="debrief-note">`.
3. `<ul class="debrief-sides">`: per side `<strong>{name}</strong>: {afloat} of {total} {ship|ships} still afloat`, and `· lost {names}` when any. No ordering by result, no highlight of any side, no words such as winner, victory or defeat anywhere in the component.
4. `Shots recorded in the final turn: {shotsFired}` as a small line.
5. Buttons (each at least 44 px): `Export Battle Log` (`onExportLog`), `Save Snapshot` (`onSaveSnapshot`), `Home` (`onHome`), and **`Play again`**.
6. **Play again** (the label depends on the seat):
   - `isHost`: a button `Play again with the same forces and numbers` (calls `rematch.onPlayAgain`, `disabled={rematch.busy}`), with a line under it: `Starts a new room with the same rules numbers, table and points, and your fleets at their original profiles with no damage.` When `!rematch.placementsKnown` add: `Start positions could not be recovered on this device; set them on the setup board.`
   - not host: a field `New room code` and a button `Join the new room` (`onJoinRematch(code.trim())`, disabled when the field is empty or `rematch.busy`), with the line `Ask the host to press Play again, then enter the room code they read out.` and the same fleets line and placements warning as above.
   - The host's new room code is shown by the app's header chip once the app has moved to the new room (the debrief is gone by then), so this screen has no code block.
   - `rematch.message` (when set) is shown in a `<p role="status">`.
7. Keep the CSS to this component; use the colour variables.

## Tests (10) in `DebriefScreen.test.tsx` (`// @vitest-environment jsdom`)

Invented fixture snapshot with `battleOver: { reason: 'OneSideLeft', message: 'Red has no ships left. The battle is over.' }`.

1. `test_01_nothing_while_the_battle_is_on`
2. `test_02_it_shows_the_servers_message_and_the_rulebook_note`
3. `test_03_it_counts_ships_per_side`
4. `test_04_it_never_names_a_winner`: the rendered text does not match `/winner|victor|defeat|\bwon\b/i` (the supplied message avoids those words).
5. `test_05_export_snapshot_and_home_call_their_props`
6. `test_06_host_play_again_calls_onPlayAgain_and_explains_what_it_copies`: the text mentions `original profiles` and `no damage`.
7. `test_07_a_guest_enters_the_new_code`: type a code with spaces around it, click `Join the new room` -> `onJoinRematch('CODE')` trimmed; disabled while empty.
8. `test_08_a_busy_rematch_disables_the_buttons`
9. `test_09_the_rematch_message_is_announced`: `message` renders in a `role="status"` paragraph; absent when null
10. `test_10_unknown_start_positions_are_said`

## Acceptance

Tests 01 to 10 pass; `tsc`, `eslint` clean.

## Not to do

No winner logic. No network. Do not delete `BattleOverPanel.tsx` here.
