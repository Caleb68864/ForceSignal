# Spec 46 - Setup status lib and shared test fixtures (work package 3.1)

Task: L46
Depends: none
Verify: src/ForceSignal.Web/src/lib/setupStatus.test.ts
Requires: src/ForceSignal.Web/src/lib/setupStatus.ts src/ForceSignal.Web/src/lib/setupStatus.test.ts src/ForceSignal.Web/src/test/setupFixtures.ts

## Goal

A pure function that reads a match snapshot and says, per setup card, its state, a summary line and its warnings, plus the player list.
It also lays down the shared test fixture builders every later spec in this queue uses.

## Read

- `project/specs/README.md`: "Binding names" for `lib/setupStatus.ts` and `src/test/setupFixtures.ts` (names and shapes are binding).
- `src/ForceSignal.Web/src/types.ts` (`MatchSnapshot`, `Participant`, `Fleet`, `Ship`, `blankRulesProfile`, `RulesProfile`), `lib/rulesProfile.ts` (`gapsIn`), `lib/format.ts` (`formatRulesProfile`), `lib/fleetMath.ts`.
- `lib/nextStep.ts`: `commandsForPhase` (FleetSetup case) and `shipWarnings`. Reuse the wording of the points sentences. Do not edit that file.
- `lib/contentPolicy.test.ts` (how invented values are marked).

## Allowed files

- `src/ForceSignal.Web/src/lib/setupStatus.ts`, `src/ForceSignal.Web/src/lib/setupStatus.test.ts`, `src/ForceSignal.Web/src/test/setupFixtures.ts` (all new)
- `project/specs/reports/46.md`

## Behaviour

`setupStatus(snapshot, meId)` returns `{ cards, players, warnings, isHost, ready }` (types in the README). `isHost` is `me.role === 'Owner'`; `ready` is `me.isReady`. `hostName` below is the Owner's display name, else `the host`.
A ship is *mine* when its fleet's `ownerParticipantId` is `meId`. Points are `pointsValue` summed. A player with an unknown `meId` is treated as a guest with no ships.

**Cards**, always four, in this order:

1. `rules`, title `Rules numbers`. `gapsIn(snapshot.rules ?? blankRulesProfile)`:
   - gaps, host: state `todo`, summary `Not entered yet`, warnings `['The rules numbers are not complete.']`.
   - gaps, guest: state `waiting`, summary `Waiting for <hostName> to enter them`, warnings `['The rules numbers are not complete.']`.
   - no gaps: state `done` (host) or `locked` (guest), summary `formatRulesProfile(rules)`, no warnings.
2. `table`, title `Table and points`. State `done` (host) or `locked` (guest). Summary `<tableWidth> by <tableDepth>` then `, <pointsLimit> points each` when `pointsLimit > 0`, else `, no points limit`. No warnings.
3. `force`, title `Your force`. State `todo` with summary `No ships yet` and warning `You have no ships yet.` when I own none; otherwise `done`, summary `<n> ship(s), <points> points` plus ` of <limit>` when `pointsLimit > 0` (singular `1 ship`). Warnings, in this order: over the limit (`Your fleet is <p> points, over the <limit>-point limit.`), then `shipSetupWarnings(ship)` for each of my ships that is not destroyed, in ship order.
4. `players`, title `Players`. State `done` when every participant is ready; else `todo` when I am not ready; else `waiting`. Summary `<k> of <n> ready`. Warnings: for each participant other than me, in list order: `<name> has no ships yet.` when they own none, else `<name> is <over> points over the <limit>-point limit.` when over a limit.

`players` has one entry per participant in snapshot order (`name` is `displayName`, `online` is `isConnected`, `ready` is `isReady`, `shipCount` and `points` of their ships).

`shipSetupWarnings(ship)`: `<name> has hull 0.` when `hullMax <= 0`; `<name> has thrust 0 and no weapons.` when `thrustRating <= 0` and `weapons` is empty or missing. Nothing else: thrust 0 with a weapon is a legitimate station and gets no warning.

`warnings` is the concatenation of every card's warnings in card order with duplicates removed.
**Nothing here blocks anything** (decision D9): there is no `blocked` or `canStart` field, and no warning changes a card's state.

`setupFixtures.ts` follows the README description exactly. Put a comment on `inventedRules` and on `makeShip` saying every number is an invented test value and not a rule. `inventedRules` must satisfy `gapsIn(...) === []` (check it in your own test) and be a complete `RulesProfile` (copy the shape from `e2e-ground/fullThrustSeed.ts`'s `inventedRules`, translated to the type in `types.ts`; if a field there does not exist in the type, follow the type).

## Tests (12), `lib/setupStatus.test.ts` (node environment; titles `test_NN_...`)

1. `test_01_four_cards_in_order_with_their_titles`
2. `test_02_rules_todo_for_a_host_with_a_blank_profile`
3. `test_03_rules_waiting_for_a_guest_names_the_host`
4. `test_04_rules_done_for_the_host_and_locked_for_a_guest_once_complete`
5. `test_05_table_summary_with_and_without_a_points_limit_and_locked_for_a_guest`
6. `test_06_force_todo_with_no_ships_and_its_warning`
7. `test_07_force_done_summary_counts_ships_and_points_of_my_ships_only`
8. `test_08_over_the_limit_warning`
9. `test_09_hull_zero_and_thrust_zero_without_weapons_warn_but_thrust_zero_with_a_weapon_does_not`
10. `test_10_players_card_todo_waiting_and_done`
11. `test_11_players_list_flags_and_the_other_players_warnings`
12. `test_12_warnings_are_deduplicated_and_never_change_a_state_to_blocked`: a snapshot full of warnings still has only the four state values, and `Object.keys(result)` equals `['cards','players','warnings','isHost','ready']` (any order).

## Acceptance

Tests 01 to 12 exist and pass; `tsc` and `eslint` clean; `lib/libSurface.test.ts` still passes (every export of `setupStatus.ts` is imported by its test or by `setupFixtures.ts`); fixtures exist; nothing else changed.
