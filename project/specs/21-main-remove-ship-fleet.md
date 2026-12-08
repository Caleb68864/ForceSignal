# Spec 21 - In the page: remove a ship, remove a fleet, rename a fleet (work packages 1.1 and 1.2, UI half)

Task: L21
Depends: 01
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.test.tsx
Requires: src/ForceSignal.Web/src/main.removeShip.test.tsx

## Goal

A ship or fleet added by mistake cannot be taken off the table. Specs 02 and 03 add the server commands; spec 01 added the client
wrappers `removeShip`, `removeFleet`, `updateFleet` in `lib/matchApi.ts`. Put them in the page: **Remove** on a ship card in fleet setup,
**Remove fleet** and **Rename fleet** in the setup fleet controls. Setup only: nothing appears once the setup phase has ended.

## Read

- `main.tsx`: the ship card's `card-actions` (~lines 2068-2092: Focus, Edit Stats, Duplicate), `duplicateShip` (~line 1024), the fleet
  controls in the setup workflow (~lines 1822-1880: `setup-fleet-controls`, `newFleetForm`, `createAdditionalFleet`), `ownedFleets`,
  `activeFleet`, `activeFleetId`, `run`, `applySnapshot`, `setMessage`.
- `lib/matchApi.ts` (spec 01).
- `src/ForceSignal.Web/src/main.test.tsx` "tapping a setup control twice" (~line 229) and "offers Duplicate only while fleets are built" (~line 815).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: the three handlers and the buttons named below)
- `src/ForceSignal.Web/src/main.removeShip.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/21.md`

Must not change: `matchApi.ts`, CSS, any other component.

## Behaviour

1. `removeOwnedShip(ship)`: `applySnapshot(await removeShip(session.participantToken, ship.id))`, then `setMessage(`${ship.name} removed.`)`. If the removed ship
   was `mapFocusShipId` or `editingShipId`, clear that state. The handler runs through `run(...)` so a double tap removes once.
2. On the ship card, next to Duplicate and under the same condition (`showShipControls && !ship.isDestroyed && snapshot.phase === 'FleetSetup'`), a ghost
   button **Remove**, `disabled={busy}`. Click: `window.confirm(`Remove ${ship.name} from your fleet? This cannot be undone.`)`; only on true run the handler.
3. `removeOwnedFleet(fleet)`: `applySnapshot(await removeFleet(token, fleet.id))`, message `${fleet.name} removed.`; if it was the active fleet, `setActiveFleetId(null)`.
   Button **Remove Fleet** in `setup-fleet-controls`, shown when the viewer owns the active fleet (and `snapshot.phase === 'FleetSetup'`, which this block already is),
   with `window.confirm(`Remove ${fleet.name} and its ${n} ship(s)? This cannot be undone.`)` (n = the number of ships in it, singular for 1).
4. Rename: a ghost button **Rename Fleet** toggles a small form (state `renameFleetForm: { name: string; faction: string } | null`, same markup style as the
   `new-fleet` form: two labelled inputs `Fleet name`, `Faction` and a `Save Name` button). Save calls `updateFleet(token, fleet.id, { name, faction, fleetColor: null })`
   (the colour is left as it is: the server keeps it when none is sent), applies the snapshot, closes the form, message `Fleet renamed.`.
5. A refusal from the server (for example the battle started on the other phone a moment ago) shows in the banner as an alert through `run`'s existing error path.
6. Nothing in this spec shows in any phase but `FleetSetup`.

Worked example: Blue has a fleet "Patrol Group" with ships Vigil and Valiant in `FleetSetup`. Blue taps Remove on Vigil -> confirm -> `POST /api/ships/<id>/remove`
with `{ participantToken }` -> the snapshot has only Valiant -> the card is gone and the banner message reads "Vigil removed.". The same screen in `OrderEntry` has
no Remove, no Remove Fleet, no Rename Fleet.

## Tests (12) in `main.removeShip.test.tsx` (copy the harness; titles `test_NN_...`)

1. `test_01_each_owned_ship_card_has_a_remove_button_in_fleet_setup`.
2. `test_02_no_remove_button_appears_on_the_opponents_ship_or_after_setup` (`OrderEntry` snapshot: none).
3. `test_03_remove_asks_first_and_a_no_posts_nothing`.
4. `test_04_a_confirmed_remove_posts_to_the_ship_remove_route_with_the_token`.
5. `test_05_the_card_disappears_when_the_new_snapshot_arrives_and_the_message_says_so`.
6. `test_06_a_double_tap_removes_once`.
7. `test_07_a_refusal_shows_as_an_alert`.
8. `test_08_remove_fleet_confirms_with_the_ship_count_and_posts_to_the_fleet_remove_route`.
9. `test_09_removing_the_active_fleet_clears_the_active_fleet`.
10. `test_10_rename_fleet_opens_a_form_prefilled_with_the_current_name_and_faction`.
11. `test_11_save_name_posts_name_and_faction_to_the_fleet_route_and_closes_the_form`.
12. `test_12_rename_and_remove_fleet_are_not_offered_outside_fleet_setup`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.

## Not to do

No server change. No Remove in play. Do not offer removal of someone else's ship or fleet. No CSS.
