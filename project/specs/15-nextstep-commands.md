# Spec 15 - The next-step logic: Not ready, Start battle, either player advances a finished firing phase (work package 0.1 logic, decisions D1, D3, D9)

Task: L15
Depends: none
Verify: src/ForceSignal.Web/src/lib/nextStep.test.ts
Requires: src/ForceSignal.Web/src/lib/nextStep.ts

## Goal

`lib/nextStep.ts` decides what the banner says and which commands each seat is offered. It is pure (snapshot in,
words and command states out), so the changes the decisions need are made and tested here, before any button
exists: **Not ready** for a ready player (0.1), **Start battle** for the host once everyone is ready (D1), a
summary of what starting locks with warnings for ships with no numbers (D1, D9), a **Back to setup** offer for the
host before any order is locked (1.11 UI input) and **Advance Turn offered to either player** once every ship has
fired (D3). The page wiring is specs 17 and 23; this spec touches no component.

## Read

- `src/ForceSignal.Web/src/lib/nextStep.ts` (all of it, 259 lines) and `nextStep.test.ts` (all of it).
- `src/ForceSignal.Web/src/types.ts`: `MatchSnapshot`, `Participant`, `Ship` (`hullMax`, `thrustRating`, `weapons`,
  `name`), `OrderStatus`.
- README "Binding names", Web section; README worked examples 1 to 9.
- `project/specs/reference/PROPOSAL.md` WP 0.1 (the banner text) and section 4.3.

## Allowed files

- `src/ForceSignal.Web/src/lib/nextStep.ts` (edit)
- `src/ForceSignal.Web/src/lib/nextStep.test.ts` (edit: add the new tests; rewrite only the three existing tests named below)
- `project/specs/reports/15.md`

Must not change: any component, `main.tsx`, `types.ts`, any other test.

## Behaviour

`MatchCommands` gains five fields (add them to the `none` constant too, all `null`/`false`):

- `unready: CommandState`: `'secondary'` in `FleetSetup` when the viewer `isReady`, else `null`.
- `start: CommandState`: host only, `FleetSetup`, viewer is ready. `'primary'` when every participant is ready and
  `startBlocker` is null; otherwise `'secondary'`. Guests and non-ready hosts: `null`.
- `startBlocker: string | null`: for the host, in order: `"Waiting for Red, Green to press Ready."` (names of those not
  ready, comma separated, `Waiting for ... to press Ready.`); else no rules -> `"Needs a rules profile first."`; else any
  participant with no ships -> `"Red has no ships yet."` (first such name); else any participant over the points limit
  -> `"Red is 30 points over the 100-point limit."` using the existing `pointsValue` sum; else `null`.
- `startSummary: string | null`: when `start` is not null: `"Starting the battle locks the rules numbers and the table. Ship
  profiles lock when the first order is locked. You can still go back to setup until then."` followed by the ship warnings
  (below) one per line prefixed `"Warning: "`, if any.
- `reopenSetup: boolean`: true for the host when `phase === 'OrderEntry'`, `turnNumber === 1`, no `orderStatuses` entry has
  `isCommitted`, and the battle is not over.

`shipWarnings(snapshot: MatchSnapshot): string[]` (exported): for each non-destroyed ship, `"{name} has no weapons."` when
`weapons` is empty or absent; `"{name} has hull 0."` when `hullMax` is 0 or less; `"{name} has thrust 0."` when `thrustRating` is 0
or less. A ship may produce more than one. Order: snapshot order. This is advice only; nothing is blocked (decision D9).

`ready` keeps its current values (`'done'` once ready) so the sidebar keeps its "Ready ✓" display.

`advance`: in `Firing` with `firingParticipantId` null it is `'primary'` for **either** seat (was host only). With
`firingParticipantId` set it stays host-only `'secondary'` with its warning. In `Movement` it stays host `'primary'`
(restored matches); guests get `null`.

`nextStep` words:
- `FleetSetup`, viewer ready, not everyone ready: `you: 'You are ready. Tap Not ready to change your fleet.'`,
  `waiting` as today (names of those not ready).
- `FleetSetup`, viewer is the ready host and everyone is ready: `you: 'Everyone is ready. Press Start battle.'`, `yourMove: true`.
- `FleetSetup`, viewer is a ready guest and everyone is ready: `you: 'You are ready.'`, `waiting: 'Waiting for {host} to start the battle.'`.
- `Firing`, `firingParticipantId` null: both seats `you: 'Every ship has fired. Press Advance Turn to start turn {n+1}.'`,
  `yourMove: true`, `waiting: null`.
- Everything else unchanged.

Worked examples (README 1, 3, 9): Blue (host) and Red both ready with a ship each -> Blue `start: 'primary'`,
`startBlocker: null`, `unready: 'secondary'`; Red `start: null`, `unready: 'secondary'`, `waiting` names Blue. Blue ready, Red not ->
Blue `start: 'secondary'`, `startBlocker: 'Waiting for Red to press Ready.'`. Firing, nobody left to fire -> Red `advance: 'primary'`.
OrderEntry turn 1, nothing committed -> Blue `reopenSetup: true`, Red `false`; after Red commits one ship -> `false` for both.

## Tests (12)

New or rewritten in `nextStep.test.ts` (title each `test_NN_...`):

1. `test_01_a_ready_player_is_offered_not_ready_and_told_how_to_change_the_fleet`.
2. `test_02_the_host_gets_start_battle_as_primary_once_everyone_is_ready`.
3. `test_03_start_is_secondary_with_the_names_of_who_is_not_ready`.
4. `test_04_start_names_the_first_blocker_no_rules_then_no_ships_then_over_points`.
5. `test_05_a_guest_is_never_offered_start_and_is_told_who_will_start`.
6. `test_06_the_start_summary_says_what_locks_and_lists_ship_warnings`.
7. `test_07_ship_warnings_name_no_weapons_hull_0_and_thrust_0_and_skip_wrecks`.
8. `test_08_either_seat_may_advance_once_every_ship_has_fired` (**rewrites** the existing test "hands the next turn to the host
   once every ship has fired" and the Firing row of "never offers Advance Turn to a guest": keep their other assertions).
9. `test_09_a_guest_still_cannot_end_firing_early_or_advance_movement`.
10. `test_10_reopen_setup_is_offered_to_the_host_only_before_any_order_is_locked_on_turn_one`.
11. `test_11_at_most_one_command_is_primary_in_every_phase_for_both_seats` (extend the existing "at most one thing to press" test
    to include `start` and `unready` in its list, as a new test, leaving the old one passing).
12. `test_12_every_seat_still_has_something_to_do_or_someone_to_wait_for` (the existing always-tells test, extended to the
    all-ready case; as a new test).

## Acceptance

- Tests 01 to 12 exist and pass; the full `nextStep.test.ts` file passes; `tsc` and `eslint` clean (the run covers them).
- No component or other lib changed.

## Not to do

Do not refuse anything on a ship-number warning. Do not change `matchCommands`' existing keys' meaning except `advance`.
Do not touch `main.tsx` (spec 17 wires it).
