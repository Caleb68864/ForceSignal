# Spec 62 - The firing view, as a pure library (work package 4.3)

Task: L62
Depends: none
Verify: src/ForceSignal.Web/src/lib/fireModel.test.ts
Requires: src/ForceSignal.Web/src/lib/fireModel.ts src/ForceSignal.Web/src/lib/fireModel.test.ts

## Goal

The Fire screen asks one pure function: is it my shot (and which ships can I pick, in what order), is it the other
player's (who, and what was their last result), or is firing finished. Nothing about hits or damage is worked out.

## Read

- `project/specs/p4/README.md`: "Binding names / lib/fireModel.ts".
- `src/ForceSignal.Web/src/main.tsx`: `applyCardPhase` (the `focusShip` rule: the open ship, else the first own live ship not yet activated with a target on the map, else the first not yet activated).
- `src/ForceSignal.Web/src/lib/nextStep.ts` (the `Firing` case) for the wording of who is firing.
- `src/ForceSignal.Web/src/types.ts`: `MatchSnapshot` (`firingParticipantId`, `firingShipId`, `activatedShipIds`, `firingResults`), `Ship.hasTargetOnMap`.

## Allowed files

- `src/ForceSignal.Web/src/lib/fireModel.ts` (new)
- `src/ForceSignal.Web/src/lib/fireModel.test.ts` (new)
- `project/specs/p4/reports/62.md`

## Behaviour

`fireView(snapshot, meId)`:

1. If `snapshot.phase !== 'Firing'`: `{ mode: 'finished', lastResult: null }`.
2. `lastResult` everywhere below is the last entry of `snapshot.firingResults` (null when empty).
3. If `firingParticipantId` is null or undefined: `{ mode: 'finished', lastResult }`.
4. If `firingParticipantId !== meId`: `{ mode: 'waiting', shooterName, lastResult }` where `shooterName` is that participant's `displayName`, or `'the other side'` when not found.
5. Otherwise `{ mode: 'mine', choices, defaultShipId, openShipId }`:
   - `choices` are this player's ships (a ship belongs to the player when its fleet's `ownerParticipantId === meId`) that are **not destroyed**, each as `{ ship, hasTarget: ship.hasTargetOnMap !== false, fired: activatedShipIds includes ship.id, open: ship.id === snapshot.firingShipId }`.
   - Ordered: the open ship first; then ships not yet fired with a target; then ships not yet fired without a target; then ships already fired. Within a group keep snapshot order.
   - `openShipId` is `snapshot.firingShipId` when it is one of the choices, else null.
   - `defaultShipId` is `openShipId`, else the first choice that is not fired and has a target, else the first not fired, else the first choice, else null.

## Tests (10) in `fireModel.test.ts`

Fixtures: invented ships and a two-participant snapshot builder, with a comment saying the values are invented.

1. `test_01_outside_firing_is_finished`
2. `test_02_nobody_to_fire_is_finished_with_the_last_result`
3. `test_03_the_other_players_turn_names_them`
4. `test_04_unknown_shooter_falls_back`
5. `test_05_my_turn_lists_only_my_live_ships`
6. `test_06_ships_with_a_target_come_before_ships_without`
7. `test_07_fired_ships_come_last`
8. `test_08_the_open_ship_is_first_and_the_default`
9. `test_09_default_when_every_ship_has_fired_is_the_first_choice`
10. `test_10_no_live_ship_gives_no_default`

## Acceptance

Tests 01 to 10 pass; `tsc`, `eslint` clean.

## Not to do

No React; no damage or hit logic; do not edit `nextStep.ts`.
