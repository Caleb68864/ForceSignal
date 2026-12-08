# Spec 04 - The explicit Start battle command, behind a flag (work package 1.3, step a)

Task: L04
Depends: 01
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceStartTests.cs tests/ForceSignal.Api.Tests/StartMatchEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceStartTests.cs tests/ForceSignal.Api.Tests/StartMatchEndpointTests.cs tests/ForceSignal.Application.Tests/TestFlow.cs

## Goal (decision D1)

Today the last player's Ready starts the battle at once (`SetReady`, `InMemoryMatchService.cs` ~lines 384-423).
The host should press **Start battle** instead. This spec adds the command `StartMatch` and a public flag
`AutoStartOnReady` (default **true**) so that every existing test keeps passing while the new command is built
and the tests are migrated (specs 06 and 07); spec 08 flips the default and deletes the flag.

With the flag **true**, `SetReady` behaves exactly as today. With it **false**, `SetReady` only records the flag
and never changes the phase, and `StartMatch` is how the battle begins.

## Read

- `InMemoryMatchService.cs` `SetReady` (all of it), `PointsOverLimit`, `AddShipStateSnapshot`, `NormalizeText`.
- `InMemoryMatchService.Start.cs` (the stub from spec 01) and `MatchEndpoints.cs` (the `start` route spec 01 added).
- `RulesProfile.IsPlayable` and `Validate()` in `ForceSignal.Domain` (what "playable rules" means).
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceBattleOverTests.cs` lines 1-40.

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: the `SetReady` auto-start block, the new
  flag property, and the extraction of `OpenOrderEntry`; nothing else)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.Start.cs` (edit)
- `tests/ForceSignal.Application.Tests/TestFlow.cs` (new; `StartBattle` only, `FinishMovement` arrives in spec 05)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceStartTests.cs` (new)
- `tests/ForceSignal.Api.Tests/StartMatchEndpointTests.cs` (new)
- `project/specs/reports/04.md`

Must not change: existing tests, contracts, `MatchEndpoints.cs`.

## Behaviour

1. Extract the block inside `SetReady` that moves `FleetSetup` to `OrderEntry` into
   `private void OpenOrderEntry(MatchState match)` with the **same** statements and the **same log text**
   (`"All crews ready. Order entry opened."`) and the same `AddShipStateSnapshot(match, "Start of order entry")`.
   `SetReady` calls it where it used to, only when `AutoStartOnReady` is true.
2. `public bool AutoStartOnReady { get; set; } = true;` with a summary saying it exists only until spec 08.
3. `StartMatch(Guid matchId, StartMatchRequest request)` inside `lock (_gate)`:
   - Find the match and the participant by token. Not `Role == "Owner"` -> `UnauthorizedAccessException("Only the
     host can start the battle.")`.
   - `Phase != FleetSetup` -> `InvalidOperationException("The battle has already started.")`.
   - Anyone not ready -> `InvalidOperationException` whose message names them: `"Not everyone is ready: Red
     Admiral, Green. Everyone presses Ready first."` (display names, comma separated).
   - No ships, or fewer ships than participants -> the same wording families `SetReady` uses today; copy the
     conditions exactly: `match.Ships.Count > 0 && match.Ships.Count >= match.Participants.Count`. Message:
     `"Every player needs at least one ship before the battle can start."`.
   - Rules not playable -> the same sentence `SetReady` uses.
   - Any participant over the points limit (`PointsOverLimit(match, participant.Id) > 0`) -> the same sentence
     `SetReady` uses, naming that participant.
   - Otherwise call `OpenOrderEntry(match)`, `match.Touch("MatchStarted")`, return `ToSnapshot(match)`.
   - A single-device match (one participant, one ship, ready) can start.
   - Ready flags are not cleared. Zero-number ships are **not** a refusal (decision D9).
4. `TestFlow.StartBattle` as described in the README: if `service.GetSnapshot(matchId).Phase == "FleetSetup"` call
   `StartMatch`, else return the current snapshot.

Worked examples: FleetSetup, both ready, host calls start -> phase `OrderEntry`, turn 1 (flag false). FleetSetup,
Blue ready, Red not -> host start throws, the message contains "Red Admiral". With the flag true, the second
`SetReady` has already moved the phase, so `StartMatch` throws "The battle has already started." (and
`TestFlow.StartBattle` returns the snapshot without calling it).

## Tests (12)

Application, `InMemoryMatchServiceStartTests.cs` (set `service.AutoStartOnReady = false` in tests 01 to 09):

1. `Test01_HostStartsOnceEveryoneIsReady`: phase `OrderEntry`, turn 1, log contains "Order entry opened".
2. `Test02_ReadyAloneDoesNotStartTheBattle`: with the flag false both ready, phase still `FleetSetup`.
3. `Test03_GuestCannotStart`: `UnauthorizedAccessException`.
4. `Test04_NotEveryoneReadyIsRefusedAndNamesThem`.
5. `Test05_NoShipsIsRefused`: `SetReady` does not look at ships (the check is at start), so both players ready
   with Red shipless; start throws the ships sentence.
6. `Test06_ReadyStillRefusesUnplayableRules`: a match created with no `Rules:` -> `SetReady(true)` throws the
   existing "no rules layer" sentence (so `StartMatch` can never meet unplayable rules; the check in `StartMatch`
   stays as a guard and needs no test of its own).
7. `Test07_OverThePointsLimitIsRefused`: a player over the limit cannot be ready; raise the limit, ready, lower it
   (`UpdatePointsLimit`), start throws.
8. `Test08_SingleDeviceMatchCanStart`: one participant, one ship, ready, start -> `OrderEntry`.
9. `Test09_StartTwiceIsRefused`: second call "already started".
10. `Test10_AutoStartStillWorksWhileTheFlagIsTrue`: default flag, both ready -> `OrderEntry`; `TestFlow.StartBattle`
    then returns without throwing.

Api, `StartMatchEndpointTests.cs` (swap in your own `InMemoryMatchService` with `AutoStartOnReady = false`):

11. `Test11_EndpointStartsTheBattleForTheHost`: both ready over HTTP, POST `/api/matches/{id}/start` with the
    host token in the body -> 200, snapshot phase `OrderEntry`; the ready route alone left it `FleetSetup`.
12. `Test12_EndpointRefusesAGuestAndAnUnreadyTable`: guest -> 403; host while Red is not ready -> 400 and the body
    contains "Red".

## Acceptance

- Tests 01 to 12 exist and pass; both Verify runs and the complete Application project pass (nothing existing
  changed behaviour: the default flag is true).
- `StartMatch` no longer throws `NotImplementedException`.

## Not to do

Do not flip the default. Do not edit the existing tests that call `SetReady`. Do not change the log text.
