# Spec 64 - The debrief figures (work package 4.5)

Task: L64
Depends: none
Verify: src/ForceSignal.Web/src/lib/debriefModel.test.ts
Requires: src/ForceSignal.Web/src/lib/debriefModel.ts src/ForceSignal.Web/src/lib/debriefModel.test.ts

## Goal

The debrief reports what happened and says the rulebook decides. These are the figures: the server's own end message,
the turn, how many ships each side still has, and how many shots were fired. **No winner is computed, named or hinted.**

## Read

- `project/specs/p4/README.md`: decisions, "Binding names / lib/debriefModel.ts".
- `src/ForceSignal.Web/src/components/BattleOverPanel.tsx`: the per-side count it does today (copy its logic).
- `src/ForceSignal.Web/src/types.ts`: `MatchSnapshot.battleOver` (`{ reason, message }`), `firingResults`.

## Allowed files

- `src/ForceSignal.Web/src/lib/debriefModel.ts` (new)
- `src/ForceSignal.Web/src/lib/debriefModel.test.ts` (new)
- `project/specs/p4/reports/64.md`

## Behaviour

1. `debriefFor(snapshot)`: null unless `snapshot.battleOver`. Otherwise `{ message: battleOver.message, reason: battleOver.reason, turnNumber: snapshot.turnNumber, sides, shotsFired: snapshot.firingResults.length }`.
2. `sides`: one per participant that owns at least one ship (a ship belongs to the participant who owns its fleet), in participant order: `{ participantId, name: displayName, total, afloat (not destroyed), lost: names of destroyed ships in snapshot order }`.
3. `rulebookNote` is exactly `This app records what happened. Your rulebook decides who won.`
4. `shotsFired` counts the results the snapshot holds. Say in a comment that the snapshot keeps this turn's results, so it is "shots in the last turn's record", and have the screen word it that way (spec 71 words it: "Shots recorded in the final turn").

## Tests (7) in `debriefModel.test.ts`

1. `test_01_null_while_the_battle_is_on`
2. `test_02_message_reason_and_turn_come_from_the_snapshot`
3. `test_03_sides_count_ships_afloat_and_lost`
4. `test_04_a_participant_without_ships_has_no_side`
5. `test_05_shots_recorded`
6. `test_06_no_winner_anywhere`: `JSON.stringify(debriefFor(over))` does not match `/winner|won|victor|loser|defeat/i` except inside the `message` the test itself supplied (use a neutral message such as `Red has no ships left. The battle is over.`), and `rulebookNote` is the exact sentence.
7. `test_07_ended_by_the_host_reads_the_same`: reason `EndedByHost` gives the same shape.

## Acceptance

Tests 01 to 07 pass; `tsc`, `eslint` clean.

## Not to do

No React. Do not delete or edit `BattleOverPanel.tsx` (spec 77 removes it). No winner logic, ever.
