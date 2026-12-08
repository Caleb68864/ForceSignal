# Spec 20 - In the page: each phone reveals its own orders by itself (work package 0.4, decision D3)

Task: L20
Depends: none
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.test.tsx
Requires: src/ForceSignal.Web/src/main.autoReveal.test.tsx

## Goal

After the last order is locked, every player taps **Reveal Fleet Orders** on their own phone: a tap that carries no decision. Decision D3:
each phone reveals by itself. The salts live on the phone (in the drafts), so the phone is the only one that can; the server then resolves
movement when the last reveal lands (specs 05 and 08). Keep the manual button for the cases that need it: a missing salt, or a reveal that
failed.

## Read

- `main.tsx`: `revealOwnedOrders` (~line 921) and `reveal(ship)` (~line 880) as changed by spec 18 if it has landed (they send
  `orderToReveal(draft)`; if it has not, they send the draft: use whichever the file has), `run`, `applySnapshot`, `ownedShips`, the
  effect at ~line 320-345 that clears spent drafts, `bannerAction` (the Reveal entry).
- `lib/nextStep.ts` `OrdersLocked`/`Reveal` cases.
- `src/ForceSignal.Web/src/main.test.tsx`: how a pushed snapshot is delivered (`hub.notify`), and the "end of a battle" block for a
  `snapshot()` with ships and `orderStatuses`.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: one effect, one ref)
- `src/ForceSignal.Web/src/main.autoReveal.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/20.md`

Must not change: `nextStep.ts`, components, CSS, server files.

## Behaviour

1. An effect on `snapshot` (and `session`): when all of these hold, call `run(revealOwnedOrders)` **once**:
   - the viewer is a participant with a session, the game mode is Full Thrust, `publicMode` is off and `snapshot.battleOver` is absent;
   - `snapshot.phase` is `OrdersLocked` or `Reveal`;
   - the viewer owns at least one ship with `status.isCommitted && !status.isRevealed`;
   - **every** such ship has a local draft (`drafts[ship.id]`). If any lacks one, do nothing automatic: the existing manual button and its
     message ("need the original local draft") are the fallback;
   - the ref `autoRevealedFor` is not already set to this turn's key `` `${matchId}:${turnNumber}` ``.
2. Set `autoRevealedFor` to the key **before** calling (so a failure does not loop). A failed reveal leaves the manual Reveal button as it
   is today and the error shows in the banner as an alert.
3. The key resets by changing: a new turn has a new key, so the next turn reveals again. A reveal that succeeds for some ships and then
   fails leaves the remaining ones to the manual button.
4. No new copy: the success and missing-draft messages of `revealOwnedOrders` are unchanged.
5. The Reveal button in the banner and sidebar stays and keeps working; it simply is rarely needed.
6. Do not reveal for ships whose order the viewer did not lock on this device (no draft): never invent an order.

Worked example (README 8): Blue and Red each locked one ship. Blue's phone receives the snapshot with phase `OrdersLocked` -> exactly one
`POST .../orders/reveal` for Blue's ship carries Blue's order and salt; the response (phase `Reveal`) is applied. Red's phone does the same; the
last response has phase `Firing` (server, specs 05/08) and the page shows firing. Red's phone had cleared its storage after locking: its drafts
are empty -> no automatic call, the banner still offers Reveal and the message names the missing draft.

## Tests (12) in `main.autoReveal.test.tsx` (copy the harness; titles `test_NN_...`)

1. `test_01_the_phase_turning_to_orders_locked_posts_one_reveal_for_each_locked_ship_of_mine`.
2. `test_02_the_reveal_body_carries_the_stored_order_and_salt`.
3. `test_03_the_reveal_phase_with_my_ships_still_unrevealed_reveals_too`.
4. `test_04_a_second_snapshot_of_the_same_turn_does_not_reveal_again`.
5. `test_05_a_missing_draft_means_no_automatic_call_and_the_button_stays`.
6. `test_06_a_failed_reveal_shows_an_alert_and_leaves_the_button_and_does_not_retry`.
7. `test_07_ships_already_revealed_are_left_alone`.
8. `test_08_a_player_with_no_locked_ships_posts_nothing`.
9. `test_09_the_next_turn_reveals_again`.
10. `test_10_public_display_and_a_finished_battle_post_nothing`.
11. `test_11_two_devices_worth_of_ownership_only_my_ships_are_revealed` (the snapshot has the opponent's committed ships too; no call for them).
12. `test_12_the_manual_reveal_button_still_posts_when_pressed`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.
- Exactly one automatic attempt per turn per device.

## Not to do

No server change. No new copy. Never reveal an order the phone did not lock. Do not remove the Reveal button.
