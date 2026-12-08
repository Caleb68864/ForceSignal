# Spec 19 - In the page: the ship card opens on the right tab for the phase (work package 0.3)

Task: L19
Depends: none
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.test.tsx
Requires: src/ForceSignal.Web/src/main.cardPhase.test.tsx

## Goal

In Firing the ship card still opens on **Helm** (`shipCardMode` defaults to `'helm'`, `main.tsx` ~line 92), so the player scrolls about two
screens to the card and taps Fire. Make the card follow the phase: when it becomes this player's turn to fire the card opens on Fire with
the right ship focused; when order entry opens it goes back to Helm. A tab the player picks is never overridden while that phase and
turn of play lasts.

## Read

- `main.tsx`: `shipCardMode` state (~line 92), the card's tab buttons (~lines 2125-2135: `setShipCardMode('helm' | 'fire' | 'damage')`),
  `mapFocusShipId`/`setMapFocusShipId`, `focusedFirstShips`, `ownedShips`, the effect around ~line 320-345 that runs when the snapshot
  changes (a model for a phase-change effect), `showPlayControls` and `cardMode` (~line 2040).
- `lib/nextStep.ts` (the `Firing` case: `firingParticipantId`, `firingShipId`, `activatedShipIds`, `hasTargetOnMap`).
- `src/ForceSignal.Web/src/main.test.tsx` tests near "puts your own cards first" (~line 740) for a snapshot with ships in play.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: one effect and nothing else)
- `src/ForceSignal.Web/src/main.cardPhase.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/19.md`

Must not change: any component file, `nextStep.ts`, CSS.

## Behaviour

Define a **context key** from the snapshot: `` `${matchId}:${turnNumber}:${phase}:${phase === 'Firing' && firingParticipantId === me.id ? 'mine' : 'other'}` ``.

1. One effect depends on that key. When the key **changes**:
   - phase `Firing` and `'mine'`: `setShipCardMode('fire')`, and focus a ship: the owned ship that is `firingShipId` if one of mine is open;
     else the first owned, not destroyed, not-yet-activated ship whose `hasTargetOnMap !== false`; else the first owned not-yet-activated ship;
     if none, leave the focus alone. Focus by `setMapFocusShipId(ship.id)`.
   - phase `OrderEntry`: `setShipCardMode('helm')`.
   - any other key (`Firing` and `'other'`, `OrdersLocked`, `Reveal`, `Movement`, `FleetSetup`): leave the mode alone.
2. The first run (mount, or the first snapshot of a match) also applies rule 1, so a player who reloads mid-firing lands on Fire. A restored
   `shipCardMode` does not exist (it is not stored), so there is nothing to protect.
3. The three tab buttons are unchanged. Because the effect runs only when the key changes, a tab the player picks holds until the next key
   change; no extra state is needed. (Do not add a ref or wrapper.)
4. Wrecks keep opening on Damage (`cardMode = ship.isDestroyed ? 'damage' : shipCardMode` is unchanged).
5. Nothing is scrolled automatically; the card is the focused ship's card as before.

Worked example: turn 1 `Firing`, Blue's ship `Valiant` (has a target) and `Vigilant` (no target on the map), `firingParticipantId` = Blue.
Blue's phone: the snapshot arrives -> mode `fire`, focus `Valiant`, the Fire controls are visible without a tap. Blue taps Damage -> stays on Damage
while Blue is still firing. Blue finishes, `firingParticipantId` becomes Red -> key changes to `'other'`, mode untouched (Damage). Next turn
`OrderEntry` -> mode `helm`.

## Tests (12) in `main.cardPhase.test.tsx` (copy the harness; titles `test_NN_...`)

1. `test_01_entering_firing_on_my_turn_opens_the_fire_controls_without_a_click`.
2. `test_02_the_first_armed_ship_with_a_target_is_focused`.
3. `test_03_a_ship_with_no_target_on_the_map_is_skipped_for_focus`.
4. `test_04_an_open_volley_on_my_ship_focuses_that_ship`.
5. `test_05_when_all_my_ships_have_fired_the_focus_is_left_alone`.
6. `test_06_a_tab_picked_during_my_turn_to_fire_is_not_overridden_by_the_next_snapshot_of_the_same_context`.
7. `test_07_the_card_returns_to_helm_when_order_entry_opens`.
8. `test_08_the_opponents_turn_to_fire_leaves_the_chosen_tab_alone`.
9. `test_09_the_firing_turn_coming_back_to_me_applies_fire_again`.
10. `test_10_a_reload_in_the_middle_of_my_firing_turn_lands_on_fire`.
11. `test_11_a_wreck_still_opens_on_damage`.
12. `test_12_fleet_setup_and_reveal_do_not_change_the_tab`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.

## Not to do

No auto-scroll. No change to which controls a tab shows. No new state stored in `localStorage`.
