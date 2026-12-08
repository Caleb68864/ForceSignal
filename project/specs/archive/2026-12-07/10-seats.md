# Spec 10 - Take an offline seat back with the room code; no new seats once the battle has started (work packages 1.4 and 1.5, decision D2)

Task: L10
Depends: 08
Locks: dotnet
Verify: tests/ForceSignal.Application.Tests/InMemoryMatchServiceSeatTests.cs tests/ForceSignal.Api.Tests/SeatReclaimEndpointTests.cs
Requires: tests/ForceSignal.Application.Tests/InMemoryMatchServiceSeatTests.cs tests/ForceSignal.Api.Tests/SeatReclaimEndpointTests.cs

## Goal

A player who taps Leave and rejoins today becomes a second, shipless player and the first stays offline holding the
firing turn, so the battle sticks (proposal P5). Claiming a seat already exists, but only for a seat of a **restored**
match that no device has claimed. Extend it:

- 1.4: a seat that **a device claimed but nobody is connected to** can be claimed again by a caller who has the room
  code **and does not already hold a seat in this match** (so a guest can never take the host's sleeping seat). The new claim mints a fresh token and the old one stops working. Both players see it in the log.
- 1.5: `JoinMatch` makes a brand-new seat only during fleet setup.

## Read

- `InMemoryMatchService.Restore.cs`: `GetSeats`, `BuildSeats`, `ClaimSeat`, `FindMatchByCode`, `RequireJoinCode`.
- `InMemoryMatchService.cs`: `JoinMatch` (~line 288), `SetParticipantConnection` (~line 346), `FindParticipant`.
- `InMemoryMatchService.State.cs`: `ParticipantState` (`Token`, `Claim()`, `Connections`, `IsConnected`, `IsClaimed`).
- `MatchEndpoints.cs`: the `seats` and `claim` routes (~lines 150-180) and `/by-code/`.
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceRestoreTests.cs` for how seats and claims are tested today
  (and `InMemoryMatchServicePresenceTests.cs` for connections).
- README worked examples 11 and 12.

## Allowed files

- `src/ForceSignal.Application/Matches/InMemoryMatchService.Restore.cs` (edit)
- `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` (edit: `JoinMatch` only)
- `src/ForceSignal.Api/Endpoints/MatchEndpoints.cs` (edit: the claim route copies the optional `X-Participant-Token`
  header into the request; summary text; no new route)
- `src/ForceSignal.Contracts/Matches/MatchContracts.cs` (edit: `ClaimSeatRequest` only)
- `tests/ForceSignal.Application.Tests/InMemoryMatchServiceSeatTests.cs` (new)
- `tests/ForceSignal.Api.Tests/SeatReclaimEndpointTests.cs` (new)
- `project/specs/reports/10.md`

Must not change: other contracts (the two optional fields exist from spec 01), existing tests.

## Behaviour

1. `BuildSeats` sets `IsOnline` on each `MatchSeatDto` to `p.IsClaimed && p.IsConnected`.
2. `ClaimSeatRequest` gains a last optional parameter `string? CallerToken = null` (doc: the token of a seat the calling device already holds in
   this match, if any). The claim route sets it from the `X-Participant-Token` header (null when absent); clients never put it in the body.
   `ClaimSeat`: keep the room-code check and the not-found check. Replace the "already claimed" refusal with:
   - **first**, if `CallerToken` is not blank and `IsMatchParticipant`-style matching finds a claimed participant with that token in this
     match -> `InvalidOperationException("This device already holds a seat in this match, so it cannot take another.")` (this beats every case below);
   - if `!seat.IsClaimed` -> claim as today (log text unchanged: "`{name}` claimed their seat in the restored match.");
   - else if `seat.IsConnected` -> `InvalidOperationException("{name} is online on another device. A seat can only be taken back while it is offline.")`;
   - else (claimed, offline) -> `seat.Claim()` mints a new token (the old token no longer matches: `IsMatchParticipant`
     returns false for it), `seat.Connections = 0`, the display name follows the existing rule, and the log gets
     `"{name} took their seat back on a new device."` (category "Session"), then `Touch("SeatClaimed")` and the same
     `MatchJoinedResponse`. The seat's `IsReady`, `OrdersComplete`, fleets and ships are untouched.
3. `FindMatchByCode` returns `HasOfflineSeats = match.Participants.Any(p => p.IsClaimed && !p.IsConnected)` as the new
   last argument of `MatchIdentityDto`. `HasUnclaimedSeats` is unchanged.
4. `JoinMatch`: keep the existing restored-match check first (a match with unclaimed seats still answers with the
   sentence containing "claim"). Then, if `match.Phase != MatchPhase.FleetSetup`, throw
   `InvalidOperationException("This battle has started. Take back an empty seat or ask the host for a snapshot.")`.
   FleetSetup joins are unchanged.
5. Nothing else about presence changes: `SetParticipantConnection` with the **old** token after a reclaim finds no
   participant and returns null, which is what keeps the old device from flipping the new device's presence.

Worked example (README 11): Red's phone sleeps, `Connections` falls to 0; a new device posts claim for Red's seat id
with the room code and the name "Red Admiral" -> a new token; `IsMatchParticipant(matchId, oldToken)` is false;
`GetSnapshot` shows Red's fleet and two ships unchanged; the log's last entries include the "took their seat back"
line; a second claim while the new device is connected -> 400 "online on another device".

## Tests (12)

Application, `InMemoryMatchServiceSeatTests.cs` (`SetParticipantConnection(matchId, token, true/false)` makes a seat
online or offline; use `TestFlow.StartBattle` to start):

1. `Test01_AnOfflineClaimedSeatIsListedAsClaimableAndOffline`: `GetSeats` shows `IsClaimed` true and `IsOnline` false.
2. `Test02_APlayerWhoHoldsASeatCannotClaimTheHostsOfflineSeat`: Red (valid token as `CallerToken`) claims the host's offline seat -> 400 with "already holds a seat"; the host's token still works.
3. `Test03_AnOnlineSeatCannotBeTakenOver`: 400 with "online".
4. `Test04_ReclaimIssuesANewTokenAndRejectsTheOldOne`.
5. `Test05_AFreshDeviceWithOnlyTheRoomCodeCanTakeAnOfflineSeat`: no `CallerToken`; allowed; the seat's fleet, ships and ready flag are unchanged.
6. `Test06_ReclaimIsWrittenToTheLogForBothPlayers`: the snapshot log contains the sentence (it is the shared log).
7. `Test07_WrongRoomCodeIsRefusedOnClaimAndOnSeats`: `UnauthorizedAccessException`.
8. `Test08_FindByCodeReportsOfflineSeats`: true with an offline claimed seat, false when everyone is connected.
9. `Test09_JoinIsRefusedOnceTheBattleHasStarted`: OrderEntry; message contains "battle has started".
10. `Test10_JoinStillWorksInFleetSetupAndRestoredMatchesStillSayClaim`: FleetSetup join succeeds; a restored match with
    unclaimed seats answers with the sentence containing "claim" (as the existing restore test does).

Api, `SeatReclaimEndpointTests.cs`:

11. `Test11_ClaimEndpointTakesAnOfflineSeatBack` (swap in your own `InMemoryMatchService` as `FireRefusalPushTests`
    does, and drive presence with `SetParticipantConnection`): seats GET with `joinCode` returns `isOnline:false` for the
    offline guest (contract check of the JSON name); POST claim -> 200 with a new `participantToken` different from the
    old; the old token's snapshot GET -> 403; the new token's -> 200.
12. `Test12_ClaimEndpointRefusesAnOnlineSeatAWrongCodeAndACallerWithASeat`: 400 with "online"; 403 for a wrong code; 400 with "already holds a seat" when the
    guest's `X-Participant-Token` header is sent while claiming the host's offline seat.

## Acceptance

- Tests 01 to 12 exist and pass; both Verify runs and the complete Application project pass.

## Not to do

No new route, no other contract change, no UI. Do not change `ParticipantDto` or the snapshot. Do not add spectators.
