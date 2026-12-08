# Spec 22 - In the page: take a seat back with the room code, and say what leaving really does (work package 1.4 UI, decision D2; supersedes 0.7)

Task: L22
Depends: 01
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.test.tsx
Requires: src/ForceSignal.Web/src/main.seatReclaim.test.tsx

## Goal

A player who taps Leave Device Session and joins again with the same name becomes a second, shipless player while the first sits offline holding the
firing turn (proposal P5). Spec 10 lets a device take an **offline claimed seat** back with the room code and refuses new seats once the battle has
started. Show it: the Join flow looks the room up first and, when the room has seats that could be taken back, offers them. Also rewrite the leave
confirmation to say what is true.

Work package 0.7 ("honest leave text": rejoining makes a new player) is **superseded**: it would be false the moment spec 10 lands. The leave text is
written once, here, for the world after spec 10.

## Read

- `main.tsx`: `joinMatch` (~lines 511-560: the join call, the 404 message, the "claim" detour to the seat picker, `setPendingRestore`), `claimSeat`
  (~line 577), the seat-picker section (~lines 1597-1625), `pendingRestore` and `PendingRestore` (`types.ts`: `{ matchId, joinCode, seats, note }`),
  the Leave button's `window.confirm` (~line 1788), `clearSession`.
- `lib/matchApi.ts` (`lookupRoom`, `listSeats`, `claimSeat`), `types.ts` `MatchSeat` (`isOnline?`), `MatchIdentity` (`hasOfflineSeats?`, `hasUnclaimedSeats`).
- `InMemoryMatchService.Restore.cs` and `InMemoryMatchService.cs` `JoinMatch` (as changed by spec 10, read only): the sentences the server answers with.
- `src/ForceSignal.Web/src/main.test.tsx` "leaving one room and joining the next" (~line 170) and "joining by invite link" (~line 540).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: `joinMatch`, `claimSeat`, the seat-picker section, the Leave confirmation)
- `src/ForceSignal.Web/src/main.seatReclaim.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/22.md`

Must not change: `matchApi.ts`, `types.ts`, CSS, server files.

## Behaviour

1. `joinMatch()` first calls `lookupRoom(code)` (it 404s for an unknown code: keep the existing "There is no room ..." message for that). When the identity has
   `hasUnclaimedSeats` or `hasOfflineSeats`, fetch `listSeats(identity.matchId, identity.joinCode)` and open the seat picker (`setPendingRestore`) with
   `note: 'Pick the admiral you were playing, or join as a new player.'` for the offline case (keep the existing restore note for the unclaimed case) and
   `setMessage('Take your seat back, or join as a new player.')`. Otherwise go on to the existing `/api/matches/join` call unchanged.
2. The picker opens only on a device with no session (the join form is not shown otherwise), and the claim sends no token, so a device that holds a seat cannot use it to take another; if the server still refuses with "already holds a seat", show that sentence as an alert.
   The picker lists every seat. A seat is **claimable** when `!seat.isClaimed || seat.isOnline === false`. Its button reads
   `{name} · {role} · {n} fleet(s), {m} ship(s)` plus ` · online` for an online claimed seat (disabled) and ` · take this seat back` for an offline claimed one.
   The old `seat.isClaimed ? ' · taken'` wording is replaced by those two. Claiming calls `claimSeat(matchId, seat.participantId, seat.displayName, joinCode)` and
   then behaves as `claimSeat` does today (`setPendingRestore(null)`, `setSession`, message `Took command as {name}.`).
3. Below the seats, a ghost button **Join as a new player** (only in the offline case, not for a restored match with unclaimed seats) that calls the existing
   `/api/matches/join` request. If the server refuses because the battle has started (status 400 with "battle has started" in the message), show that sentence as an
   alert; the picker stays so the player can take a seat instead.
4. The Leave confirmation text becomes: `Leave this match on this device? Your seat and ships stay in the match. You can take the seat back with the room code
   {joinCode} while the battle is on, from this or another device. Save a snapshot first if you want to keep the match after everyone leaves.`
5. Cancel (`setPendingRestore(null)`) is unchanged.

Worked example (README 11): Red tapped Leave; their phone is offline to the server. Red types the room code and presses Join Match -> `GET /api/matches/by-code/<code>` says
`hasOfflineSeats: true` -> `GET /api/matches/<id>/seats?joinCode=<code>` returns Blue (online) and Red (offline, 2 ships) -> the picker shows Blue disabled and
"Red Admiral · Player · 1 fleet, 2 ships · take this seat back" -> tap -> `POST .../seats/<red id>/claim` with `{ displayName: 'Red Admiral', joinCode }` -> a session; the
page shows Red's fleet and ships.

## Tests (12) in `main.seatReclaim.test.tsx` (copy the harness; titles `test_NN_...`)

1. `test_01_joining_looks_the_room_up_first`.
2. `test_02_a_room_with_no_offline_or_unclaimed_seats_joins_as_before` (lookup, then the join POST, no picker).
3. `test_03_a_room_with_an_offline_seat_opens_the_picker_instead_of_joining`.
4. `test_04_an_online_seat_is_listed_disabled_and_marked_online`.
5. `test_05_an_offline_seat_says_take_this_seat_back_and_shows_its_ships`.
6. `test_06_taking_a_seat_back_posts_the_claim_with_the_room_code_and_starts_the_session`.
7. `test_07_join_as_a_new_player_posts_the_ordinary_join`.
8. `test_08_a_battle_has_started_refusal_shows_as_an_alert_and_keeps_the_picker`.
9. `test_09_an_unknown_code_still_says_there_is_no_room`.
10. `test_10_a_restored_room_with_unclaimed_seats_still_opens_the_picker_and_has_no_join_as_new_button`.
11. `test_11_the_leave_confirmation_names_the_room_code_and_says_the_seat_can_be_taken_back`.
12. `test_12_a_claim_refused_because_the_device_holds_a_seat_shows_the_sentence_as_an_alert`. (Cancel returning to the join form is covered by `test_03`'s flow; assert it there.)

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.

## Not to do

No server change. Do not ship the interim 0.7 sentence ("rejoining creates a new player"). No spectator mode. No CSS.
