# Spec 61 - The orders list, as a pure library (work package 4.2)

Task: L61
Depends: none
Verify: src/ForceSignal.Web/src/lib/ordersModel.test.ts
Requires: src/ForceSignal.Web/src/lib/ordersModel.ts src/ForceSignal.Web/src/lib/ordersModel.test.ts

## Goal

The Orders screen shows one row per live ship with a one-line summary of the plot and where the order stands
(not plotted, plotted, locked, changed since lock, revealed). The bar says how many ships are plotted. All of it is
read off the player's drafts and the server's order statuses, and none of it is a rule.

## Read

- `project/specs/p4/README.md`: "Binding names / lib/ordersModel.ts".
- `src/ForceSignal.Web/src/lib/movement.ts`: `formatTurnSequence`, `totalTurnSteps`, `draftFor`, `createDraftOrder`.
- `src/ForceSignal.Web/src/lib/orderLock.ts`: `changedSinceLock`, `needsLock`. `src/ForceSignal.Web/src/lib/orders.ts`: `isOrderLocked`.
- `src/ForceSignal.Web/src/components/FleetOrdersTable.tsx` (how it words "Locked" / "Changed: lock again").
- `src/ForceSignal.Web/src/types.ts`: `DraftOrder`, `OrderStatus`, `Ship`.

## Allowed files

- `src/ForceSignal.Web/src/lib/ordersModel.ts` (new)
- `src/ForceSignal.Web/src/lib/ordersModel.test.ts` (new)
- `project/specs/p4/reports/61.md`

## Behaviour

1. `plotSummary(draft)`: `undefined`, or a draft with `velocityDelta` 0 and no turns, is `'Drift'`. Otherwise the parts joined with `' · '`: `Speed +N` or `Speed -N` (a plain hyphen-minus) when `velocityDelta` is not 0, then `formatTurnSequence(draft)` when the draft has turns. (Read `formatTurnSequence` first and use its real output; record one example in your report.)
2. `isPlotted` is a private helper: a ship is plotted when its status is committed, or its draft is not a drift (`plotSummary` is not `'Drift'`).
3. `orderRows(ships, drafts, statuses)`: for each ship that is not destroyed, in input order, one `OrderRow`:
   `summary` is `plotSummary(drafts[ship.id])`; `className` is `ship.className ?? ''`.
   `state`/`stateLabel`: status `isRevealed` -> `'revealed'` / `'Revealed'`; committed and the draft passes `changedSinceLock` -> `'changed'` / `'Changed: lock again'`; committed -> `'locked'` / `'Locked'`; else plotted by rule 2 -> `'plotted'` / `'Plotted'`; else `'unplotted'` / `'Not plotted'`.
4. `plottedProgress(ships, drafts, statuses)`: `total` is the live-ship count; `plotted` is how many are plotted (rule 2). A ship that is destroyed counts toward neither.

## Tests (10) in `ordersModel.test.ts`

Fixtures: a small `ship(id, overrides)` builder with invented values (comment says so); `draft` built from `createDraftOrder()` plus overrides.

1. `test_01_no_draft_is_drift`
2. `test_02_speed_only`: `velocityDelta: 2` -> contains `Speed +2` and no turn text.
3. `test_03_slowing_uses_a_hyphen`: `-1` -> `Speed -1`.
4. `test_04_turn_only`: a one-step starboard turn -> the `formatTurnSequence` text.
5. `test_05_speed_and_turn_are_joined`: both parts, joined by ` · `.
6. `test_06_unplotted_row`: state `unplotted`, label `Not plotted`.
7. `test_07_locked_changed_and_revealed_rows`: three ships with statuses; a locked ship whose draft was edited after the lock (build it with `markLocked` then `editLockedDraft`) is `changed`.
8. `test_08_destroyed_ships_have_no_row`
9. `test_09_progress_counts_plotted_and_locked`: three live ships, one drift-and-unlocked, one plotted, one locked -> `{ plotted: 2, total: 3 }`.
10. `test_10_progress_ignores_destroyed_ships`

## Acceptance

Tests 01 to 10 pass; `tsc`, `eslint` clean.

## Not to do

No React. No rule numbers: `Speed +N` is the player's own draft. Do not edit `movement.ts` or `orderLock.ts`.
