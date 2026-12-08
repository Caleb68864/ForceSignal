# Spec 18 - In the page: change a locked order after Resume Plotting, and lock again (work package 0.2)

Task: L18
Depends: 16
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/lib/orderLock.test.ts
Requires: src/ForceSignal.Web/src/main.replot.test.tsx

## Goal

**Resume Plotting** reads like a back button and is not: the player is told "Orders already locked stay locked" and the fleet
orders table keeps those ships' buttons disabled. The server does allow a re-lock during order entry (`CommitOrder`'s `isRelock`:
it replaces the earlier commitment). What stops the client is `updateDraft`'s guard, which exists because an edited draft can no
longer be revealed. Spec 16's `lib/orderLock.ts` removes that reason: the page remembers what was locked (`lockedAs`) and always
reveals that. Now allow the edit and the re-lock.

## Read

- `src/ForceSignal.Web/src/lib/orderLock.ts` (spec 16) and `types.ts` `DraftOrder`/`LockedOrder`.
- `main.tsx`: `commit` (~line 775), `lockIfMeant` and `lockOwnedOrders` (~lines 840-895), `resumePlotting` (~line 908),
  `reveal` (~line 880) and `revealOwnedOrders` (~line 921), `orderIsLocked` and `updateDraft` (~lines 2440-2457), the effect
  that keeps unresolved drafts (~line 320-345), `applyOrderToOwnedFleet` (~line 1300, "To all": it skips locked ships).
- `components/FleetOrdersTable.tsx` (all of it).
- `src/ForceSignal.Web/src/main.test.tsx` tests "plots every ship from one table" (~line 792) and "puts the fleet orders table
  away once plotting is declared closed" (~line 828) for how these screens are driven.
- `InMemoryMatchService.cs` `CommitOrder` (server, read only) to confirm: a re-lock in `OrderEntry` replaces the commitment and is
  logged as "re-locked".

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: the functions named above)
- `src/ForceSignal.Web/src/components/FleetOrdersTable.tsx` (edit)
- `src/ForceSignal.Web/src/main.replot.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/18.md`

Must not change: `orderLock.ts`, `types.ts`, `nextStep.ts`, CSS, any server file.

## Behaviour

1. After a successful commit (both in `commit(ship)` and in `lockOwnedOrders`), store the draft as `markLocked(draft)`.
2. `reveal(ship)` and `revealOwnedOrders` send `toOrder(orderToReveal(draft))` and `orderToReveal(draft).salt`, never the working draft.
3. `updateDraft(shipId, patch)`: when the ship's order is locked **and** `snapshot.phase === 'OrderEntry'` **and** the viewer's
   `ordersComplete` is not true, apply `editLockedDraft(draftFor(shipId, current), patch, newId())` instead of refusing. In every other
   case keep today's refusal and its sentence exactly.
4. `lockOwnedOrders` locks every owned live ship for which `needsLock(drafts[ship.id], isCommitted)` is true (so a changed locked ship is
   locked again, an unchanged locked ship is left alone). `lockedNote` counts them as "Locked N order(s)". The "plotting closed" tail
   and `lockIfMeant`'s confirmation logic stay as they are (the confirmation counts only never-plotted ships).
5. `resumePlotting`'s message becomes `'Plotting reopened. Change any order and lock again.'`.
6. `FleetOrdersTable` gets two props: `canReplot: boolean` (the viewer's plotting is open in `OrderEntry`) and `changedShipIds: ReadonlySet<string>`.
   A locked ship's buttons are disabled only when `!canReplot`. The small text under the ship name reads `'Locked'` for a locked unchanged ship,
   `'Changed: lock again'` for a locked ship in `changedShipIds`, else `v{velocity} c{course}` as now. `main.tsx` passes
   `canReplot = snapshot.phase === 'OrderEntry' && !me?.ordersComplete` and the set of owned ships whose draft is `changedSinceLock`.
7. The helm card's own Lock button (`commit(ship)`) already shows in `OrderEntry`; it now re-locks a changed locked ship the same way.
8. Nothing is changed outside `OrderEntry`: in `OrdersLocked`, `Reveal` and later the old refusal stands.

Worked example: Blue's ship `b1` is locked with `{ velocityDelta: 2, turnSteps: 0 }` and salt `a`; Blue pressed Lock Fleet Orders (plotting closed),
then Resume Plotting. The table shows `b1` with enabled buttons and the text "Locked". Blue taps Speed up -> draft velocityDelta 3, salt new,
text "Changed: lock again". Blue taps Lock Fleet Orders -> exactly one `POST .../orders/commit` for `b1` with velocityDelta 3 and the new salt, then
`.../orders/complete`; the draft now has `lockedAs` equal to the new order. If instead the phase moved to `Reveal` with the change not re-locked,
the reveal call carries velocityDelta 2 and salt `a`.

## Tests (12) in `main.replot.test.tsx` (copy the harness; titles `test_NN_...`)

1. `test_01_resume_plotting_says_to_change_any_order_and_lock_again`.
2. `test_02_after_resume_the_table_buttons_of_a_locked_ship_are_enabled`.
3. `test_03_before_resume_with_plotting_closed_the_table_is_still_away` (the existing behaviour: the table is not rendered when `ordersComplete`).
4. `test_04_editing_a_locked_order_after_resume_changes_the_draft_without_an_error`.
5. `test_05_a_changed_locked_ship_shows_changed_lock_again`.
6. `test_06_lock_fleet_orders_posts_one_commit_for_the_changed_ship_with_the_new_salt_and_none_for_an_unchanged_one`.
7. `test_07_after_the_relock_the_ship_reads_locked_again`.
8. `test_08_a_reveal_sends_the_locked_order_not_the_edited_draft` (phase `OrdersLocked`, a draft changed after lock: the reveal body has the old
   `velocityDelta` and old salt).
9. `test_09_editing_a_locked_order_in_the_reveal_phase_is_still_refused_with_the_old_sentence`.
10. `test_10_editing_a_locked_order_while_plotting_is_closed_is_refused` (`ordersComplete` true, phase `OrderEntry`).
11. `test_11_a_never_locked_ship_still_plots_and_locks_exactly_as_before`.
12. `test_12_the_helm_lock_button_relocks_a_changed_locked_ship`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.
- Outside `OrderEntry` with plotting open, no behaviour changed.

## Not to do

No server change. No new CSS. Do not weaken the reveal-phase refusal. Do not touch `lockIfMeant`'s confirmation rule.
