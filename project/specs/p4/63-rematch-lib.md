# Spec 63 - Play again: the plan and the requests (work package 4.5)

Task: L63
Depends: none
Verify: src/ForceSignal.Web/src/lib/rematch.test.ts
Requires: src/ForceSignal.Web/src/lib/rematch.ts src/ForceSignal.Web/src/lib/rematch.test.ts

## Goal

After a battle a player can start another one with the same forces and numbers. This library builds what that needs
from the last snapshot, and sends it. The rule that matters: **the new fleets carry the ships' original profiles and no damage
state at all.** It adds no number of its own.

## Read

- `project/specs/p4/README.md`: decisions, "Binding names / lib/rematch.ts".
- `src/ForceSignal.Web/src/lib/fleetIo.ts`: `toFleetExport` (builds a `FleetExport` from a fleet and its ships; it copies `ship.currentVelocity`, `positionX/Y` and the weapons as they are, which after a battle are the **moved and damaged** values).
- `src/ForceSignal.Web/src/main.tsx`: `createMatch` (the `/api/matches` request), `createFleetFromExport` (the exact request bodies for `/api/matches/{id}/fleets` and `/api/fleets/{id}/ships`, and how carriers are created first and fighter groups re-linked by name), `updateRulesProfile`, `updateTable`, `updatePointsLimit` (the three setup requests). Search for each; line numbers drift.
- `src/ForceSignal.Web/src/types.ts`: `MatchSnapshot`, `Ship`, `WeaponMount`, `FleetExport`, `FleetExportShip`, `Session`, `RulesProfile`, `FighterStatus`.
- `src/ForceSignal.Web/src/lib/fleetMath.ts` (`carrierImportRank`), `src/ForceSignal.Web/src/lib/api.ts` (`readStored`, `writeStorage`, `readJson`).

## Allowed files

- `src/ForceSignal.Web/src/lib/rematch.ts` (new)
- `src/ForceSignal.Web/src/lib/rematch.test.ts` (new)
- `project/specs/p4/reports/63.md`

Must not change: `main.tsx`, `fleetIo.ts`, `constants.ts`. Copy the request shapes; a later spec decides about sharing.

## Behaviour

The snapshot does not keep where a ship started: after movement `positionX/Y`, `currentVelocity` and `currentCourse`
are where it ended. So a device records the **opening placements** while turn 1 is still before movement.

1. `captureOpening(snapshot)`: returns null when `snapshot.battleOver` is set, `turnNumber !== 1`, or `phase` is not one of `OrderEntry`, `OrdersLocked`, `Reveal`. Otherwise a record keyed by ship id for **every** ship in the snapshot: `{ x: positionX, y: positionY, velocity: currentVelocity, course: currentCourse, fighterStatus }`.
2. `saveOpening(matchId, opening)` / `readOpening(matchId)`: one `localStorage` object under `openingFleetsKey`, `{ [matchId]: OpeningFleets }`. Saving keeps the five most recently saved matches (store `{ savedAt, opening }` per match and drop the oldest). Reading a missing key, corrupt JSON or a non-object returns null. Storage that throws is ignored (no exception escapes).
3. `rematchPlan(snapshot, meId, opening)`:
   - `rules` is `snapshot.rules ?? null` (the players' own numbers, copied as they are).
   - `tableWidth`, `tableDepth`, `pointsLimit` copied from the snapshot.
   - `fleets`: one `FleetExport` per fleet owned by `meId` (`ownerParticipantId`), in snapshot order, **including ships that were destroyed** (a destroyed ship is part of the force), built so that: weapons are copied with `ammoUsed: 0`, `isDestroyed: false`, `isNeedleKilled: false` (damage and spent ammunition are state, not profile); `fighterEnduranceUsed: 0`; `initialVelocity`, `initialCourse`, `startX`, `startY` and `fighterStatus` come from `opening[ship.id]` when present, else from the ship as it stands. Everything else is as `toFleetExport` gives it (profile fields only). `homeCarrierName` is as `toFleetExport` gives it.
   - `placementsKnown` is true only when every ship in `fleets` has an entry in `opening` (and there is at least one ship).
   - The plan must not carry `hullDamage`, `armorDamage`, `fireControlDamage`, `driveDamage`, `weaponDamage`, `screenDamage` or `fighterBayDamage` anywhere, in any key, at any depth.
4. `addPlannedFleets(plan, session, api)`: for each fleet, `api.post('/api/matches/<matchId>/fleets', { participantToken, name, faction, fleetColor })`, find the new fleet owned by `session.participantId` in the returned snapshot (not in the ids seen before), then create its ships one by one with `api.post('/api/fleets/<fleetId>/ships', {...})` using exactly the body fields `createFleetFromExport` sends, carriers first (`carrierImportRank`), re-linking `homeCarrierShipId` by name as that function does. Returns the last snapshot, or null when the plan has no fleets. A ship-less fleet is skipped. A failed request rejects with the original error (no swallowing).
5. `createRematch(plan, displayName, matchName, api)`: `api.post('/api/matches', { displayName, matchName })` -> a `Session`-shaped response; then, using that session's token, in this order: `/api/matches/<id>/rules-profile` `{ participantToken, rules }` **only when `plan.rules` is not null**; `/api/matches/<id>/table` `{ participantToken, tableWidth, tableDepth }`; `/api/matches/<id>/points-limit` `{ participantToken, pointsLimit }`; then `addPlannedFleets`. Returns `{ session, snapshot }` with the last snapshot.

## Tests (12) in `rematch.test.ts` (node environment; give the storage tests a tiny in-memory `localStorage` stub or use the test setup the other lib tests use, see `lib/rulesProfileStore.test.ts`)

Fixtures are invented values with a comment saying so. A fake `api.post` records `{ path, body }` and returns snapshots it builds.

1. `test_01_opening_is_captured_before_movement`: turn 1 `OrderEntry` -> a record for every ship.
2. `test_02_opening_is_not_captured_later`: turn 2, phase `Movement`, and battle over each give null.
3. `test_03_opening_round_trips_and_keeps_five_matches`: save six, read the first (null), the other five (equal).
4. `test_04_corrupt_storage_reads_as_null`
5. `test_05_plan_copies_the_numbers_it_was_given`: rules, table, points limit equal the snapshot's.
6. `test_06_plan_has_no_damage_state`: a snapshot whose ships carry hull/armor/drive/firecon/weapon/screen damage and spent weapons: the JSON of the plan contains none of the seven damage key names, every weapon has `ammoUsed` 0 and `isDestroyed` false, `fighterEnduranceUsed` 0.
7. `test_07_plan_only_has_my_fleets_including_wrecks`
8. `test_08_plan_uses_the_opening_placement`: moved ships come back at the opening x, y, velocity, course; `placementsKnown` true.
9. `test_09_without_an_opening_the_ships_stand_as_they_are_and_placements_are_unknown`
10. `test_10_createRematch_sends_the_setup_in_order`: paths in order `/api/matches`, rules-profile, table, points-limit, fleets, ships; the rules request is skipped when `rules` is null; every later request carries the new token.
11. `test_11_carriers_are_created_first_and_fighters_relinked`
12. `test_12_a_failed_request_rejects`

## Acceptance

Tests 01 to 12 pass; `tsc`, `eslint` clean; every exported value is imported by the test file (libSurface).

## Not to do

No React; no `window.confirm`. Invent no placement: when it is unknown the ship is left where it stands and `placementsKnown` says so.
