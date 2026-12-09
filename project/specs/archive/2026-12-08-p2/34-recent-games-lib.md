# Spec 34 - Recent games on this device (work package 2.5, library)

Task: L34
Depends: none
Verify: src/ForceSignal.Web/src/lib/recentGames.test.ts
Requires: src/ForceSignal.Web/src/lib/recentGames.ts src/ForceSignal.Web/src/lib/recentGames.test.ts

## Goal

Home lists the games this device has played, newest first, for all three systems. This spec writes the storage layer and the text
for one row. Nothing mounts it yet (spec 43 does).

## Read

- `project/specs/README.md`, binding block "`lib/recentGames.ts` and `constants.ts`": names and types are binding.
- `src/ForceSignal.Web/src/lib/api.ts`: `readJson`, `writeStorage` (a full or blocked store must never throw), `readStored`.
- `src/ForceSignal.Web/src/lib/format.ts` (`formatPhase`) and `lib/groundNextStep.ts` (`phaseWords`), `lib/normalize.ts` (`normalizeGameHandle`, how neighbouring normalisers are written).
- `src/ForceSignal.Web/src/constants.ts` (the other storage keys).

## Allowed files

- `src/ForceSignal.Web/src/lib/recentGames.ts`, `lib/recentGames.test.ts` (new)
- `src/ForceSignal.Web/src/constants.ts` (edit: add `export const recentGamesKey = 'forcesignal.recent-games';` next to the other keys, nothing else)
- `project/specs/reports/34.md`

## Behaviour

- `normalizeRecentGames(value: unknown)` returns `[]` for anything that is not an array; drops each entry that is not an object with a known `system`, a
  non-empty string `key`, a string `name`, a finite `updatedAt`; reads missing `seat` as `null`, missing `phase` as `''`, missing or non-finite `turnNumber` as `0`,
  a `handle` only when it has string `gameId` and `token` (else `null`; Full Thrust entries always read `handle: null`); sorts newest first; keeps at most `maxRecentGames`.
- `readRecentGames()` reads `recentGamesKey` with `readJson` inside a try/catch and normalises. Corrupt JSON is ignored (`readJson` already removes it).
- `recordRecentGame(entry)` upserts by `system` + `key` (Full Thrust keys are upper-cased; ground keys are left as given), stamps `updatedAt` with `entry.updatedAt ?? Date.now()`,
  keeps newest first, caps at 10 (dropping the oldest), writes with `writeStorage`, and returns the new list. A failed write still returns the list.
  If nothing about the entry changed except `updatedAt`, still update `updatedAt`.
- `forgetRecentGame(system, key)` removes that entry and returns the list.
- `describeRecent(game, now = Date.now())` returns `{ title, detail }`:
  - `title`: Full Thrust -> `Full Thrust · <key>` (the room code); StarGrunt -> `StarGrunt II · <name>`; Dirtside -> `Dirtside II · <name>`.
  - `detail` joins, with ` · `, the parts that exist, in order: the phase line, `you are <seat>` when `seat` is set, and the age. Phase line: Full Thrust with `turnNumber > 0` ->
    `Turn <n>, <formatPhase(phase)>` (lower-case the phase words: `Turn 2, firing`), with `turnNumber` 0 -> the phase as words (`fleet setup`); ground -> `Turn <n>, <phaseWords(phase)>` or just
    `phaseWords(phase)` at turn 0, lower-cased the same way. An empty phase gives no phase part.
  - Age from `now - updatedAt`: under 1 minute `just now`; under 60 minutes `<m> min ago`; under 24 hours `<h> h ago`; under 48 hours `yesterday`; else `<d> days ago`. A future `updatedAt` reads `just now`.
  - Example: `{ system: 'fullthrust', key: 'NOVA-COBALT', seat: 'Blue', phase: 'Firing', turnNumber: 2, updatedAt: now - 12*60_000 }` -> title `Full Thrust · NOVA-COBALT`, detail `Turn 2, firing · you are Blue · 12 min ago`.

## Tests (10)

1. `test_01_a_new_entry_is_stored_and_read_back`
2. `test_02_newest_first`: three records with ascending `updatedAt`.
3. `test_03_recording_the_same_game_again_updates_it_instead_of_adding`: also the Full Thrust key is upper-cased (`nova-cobalt` and `NOVA-COBALT` are one entry).
4. `test_04_the_list_is_capped_at_ten_dropping_the_oldest`
5. `test_05_corrupt_storage_reads_as_an_empty_list`: invalid JSON, a JSON object, a number.
6. `test_06_bad_entries_are_dropped_and_good_ones_kept`: unknown system, empty key, non-finite `updatedAt`; a ground handle missing its token reads as `handle: null`.
7. `test_07_forget_removes_only_that_game`: same `key` under two systems.
8. `test_08_a_store_that_throws_does_not_break_recording`: stub `Storage.prototype.setItem` to throw; `recordRecentGame` still returns the list.
9. `test_09_describe_a_full_thrust_game`: the example above.
10. `test_10_describe_ground_games_and_the_age_words`: a StarGrunt game at turn 0 (`NotStarted`) and a Dirtside game at turn 3 `Activating`; the five age bands and a future time. The file runs in the jsdom environment (`// @vitest-environment jsdom`) because of storage.

## Acceptance

All ten tests exist and pass; `tsc` and `eslint` clean; `constants.ts` differs by one added line.
