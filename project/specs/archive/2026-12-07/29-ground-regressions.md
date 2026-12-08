# Spec 29 - Repair: four Application tests broken by the room-code and profile work

Task: L29
Depends: 13
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/GroundConcludeTests.cs tests/ForceSignal.Application.Tests/StarGruntRulesProfileTests.cs tests/ForceSignal.Application.Tests/GroundProfileAfterCreateTests.cs tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs tests/ForceSignal.Api.Tests/GroundRoomCodeEndpointTests.cs tests/ForceSignal.Application.Tests/JoinCodeTypingTests.cs
Requires: src/ForceSignal.Application/Matches/RoomCodes.cs

## Goal

The complete suite fails on four existing Application tests. Their expectations are correct and **must not change**:

1. `GroundConcludeTests.Test10_AGameThatIsNotConcludedStoresExactlyWhatItDidBefore` — a fresh ground game's stored
   row has no `settings` property.
2. `StarGruntRulesProfileTests.AGameWithNoTableWritesTheRowItAlwaysWrote` — a game with no table writes no
   `settings` at all (older builds read these rows).
3. `GroundProfileAfterCreateTests.Test06_StarGruntLeadershipConflictsNameEveryUnit` and
4. `...Test07_DirtsideLeadershipConflictsNameEveryUnit` — narrowing the Leadership range after units exist is refused
   with a message containing `Anvil (9), Hammer (1)` (every conflicting unit, in the order they were added, as
   `Name (value)`).

Cause of 1 and 2: spec 14 (ground room codes) stores each game's join code in the row's `settings`, so every game now
writes settings. Cause of 3 and 4: find it (run the two tests and read the refusal message; the check in
`SetProfile` and the per-unit check on add are in `StarGruntGameService.cs` / `DirtsideGameService.cs`).

## Behaviour

- **Join code without stored settings.** Derive a ground game's join code from its game id instead of storing it:
  add `RoomCodes.FromId(Guid id)` that maps the id's bytes onto the same word slots `RoomCodes.Create` uses
  (deterministic, same format, passes `RoomCodes.Normalize`). At creation, if the derived code is already in
  `_joinCodes`, draw a new `Guid` for the game and try again (bounded, e.g. 32 tries, then throw). On load/restore,
  compute the code with `FromId` — nothing to read. Remove `JoinCode` from `StoredSettings` and from the "is there
  anything to store" check so a blank game again stores no settings. Rows already written by this branch with a
  `joinCode` in settings need no migration (the branch is unreleased); reading must simply ignore the extra key.
- Everything spec 14 promised stays true: each game has a join code at creation, `POST /api/{engine}/games/join`
  finds it (case and spacing as `RoomCodes.Normalize` allows), the snapshot carries it, the code survives a restart
  (now because it is derived), eviction removes it from the lookup.
- **Leadership conflict message.** Make both engines' after-create range check name every conflicting unit in add
  order as `Name (value)` joined by `, `, inside the existing sentence.

## Allowed files

- `src/ForceSignal.Application/Matches/RoomCodes.cs`
- `src/ForceSignal.Application/Ground/StarGruntGameService.cs`, `DirtsideGameService.cs`
- `tests/ForceSignal.Application.Tests/GroundRoomCodeTests.cs` (add tests; do not weaken existing ones except a
  test that asserted the code is read from stored settings, which you replace with the restart test below)
- `project/specs/reports/29.md`

Must not change: the four tests named above, `JoinCodeTypingTests.cs`, `InMemoryMatchService.Restore.cs`,
`GroundGameRecord.cs`.

## Tests (add to GroundRoomCodeTests.cs)

- T01 `FromId` is deterministic and its output passes `RoomCodes.Normalize` unchanged.
- T02 A game's join code survives a restart on a shared `MemoryStore`, and the stored row has no `settings`.
- T03 Two thousand created games have two thousand distinct join codes (the collision retry works).
- T04 Both engines: a game with a table stores settings without any `joinCode` key.

## Done when

The Verify files pass, and `python3 project/specs/run-tests.py` (complete suite) passes.
