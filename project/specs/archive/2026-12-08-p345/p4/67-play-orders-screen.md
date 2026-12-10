# Spec 67 - The Orders screen (work package 4.2)

Task: L67
Depends: 61, 66
Verify: src/ForceSignal.Web/src/components/play/OrdersScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/play/OrdersScreen.tsx src/ForceSignal.Web/src/components/play/OrdersScreen.css src/ForceSignal.Web/src/components/play/OrdersScreen.test.tsx

## Goal

The phase tab while plotting and revealing: one row per live ship with its plot in one line and where the order
stands; a tap opens that ship's helm as a sheet. The bar (not this screen) carries Lock and Unlock and change. When
the player has nothing to do, the screen says who and what is being waited on.

## Read

- `project/specs/p4/README.md`: "Binding names / Play components" (`OrdersScreenProps`), "lib/ordersModel.ts".
- `src/ForceSignal.Web/src/lib/ordersModel.ts` (spec 61: `orderRows`, `plottedProgress`), `components/play/HelmSheet.tsx` (spec 66, its props).
- `src/ForceSignal.Web/src/components/FleetOrdersTable.tsx` (the existing table; it renders nothing for fewer than two live ships).
- `src/ForceSignal.Web/src/lib/nextStep.ts` (`nextStep(snapshot, meId)` gives `heading`, `you`, `waiting`).
- `src/ForceSignal.Web/src/lib/orderLock.ts` (`changedSinceLock`), `lib/orders.ts`.
- `src/ForceSignal.Web/src/main.tsx`: the old `FleetOrdersTable` use and `Moves to V` result line in the ship card.

## Allowed files

- `src/ForceSignal.Web/src/components/play/OrdersScreen.tsx` (new), `OrdersScreen.css` (new), `OrdersScreen.test.tsx` (new)
- `project/specs/p4/reports/67.md`

Must not change: `HelmSheet.*`, `FleetOrdersTable.tsx`, `main.tsx`, `style.css`.

## Behaviour

`OrdersScreen(props: OrdersScreenProps)` renders `<section class="orders-screen" aria-label="Orders">`:

1. **Heading line**: `nextStep(snapshot, meId).heading` as a small label, and the progress `"{plotted} of {total} ships plotted"` from `plottedProgress(ownedShips, drafts, snapshot.orderStatuses)` while `canReplot`.
2. **In `publicMode`**: nothing else but the sentence `Public display: orders stay hidden until they are revealed.` Return early.
3. **The rows** (`<ul class="order-rows">`, one `<li>` per `orderRows(ownedShips, drafts, snapshot.orderStatuses)` row): a full-width `<button class="order-row" aria-label="Plot {name}">` (min height 56 px) with the ship name, class name (small), the summary, and a chip with the `stateLabel` (class `order-state {state}`; `changed` also gets `warn`). Tapping it opens the helm sheet for that ship (local state `openShipId`).
4. **The sheet**: when `openShipId` is set and the ship exists, render `HelmSheet` for it with: `draft = draftFor(ship.id, drafts)`, `status` from `snapshot.orderStatuses`, `phase`, `canEdit = canReplot` (a ship whose order is locked is still editable while `canReplot`, as today: `updateDraft` in the app re-opens its lock), `busy`, `onDraftChange = (patch) => onDraftChange(ship.id, patch)`, `onCopyToFleet = () => onCopyToFleet(ship.id)`, `onMaxAccel = () => onPlotMax(ship, usableThrust(ship))`, `onMaxDecel = () => onPlotMax(ship, -usableThrust(ship))`, `onLock = () => onLockShip(ship)`, `onReveal = () => onRevealShip(ship)`, `onClose` clears `openShipId`. If the ship leaves the list (destroyed, new turn) the sheet closes.
5. **The fleet table**: when `canReplot`, below the rows, `FleetOrdersTable` (props as `main.tsx` passes them today: `ships={ownedShips}`, `drafts`, `orderStatuses`, `canReplot`, `changedShipIds` = ships whose draft passes `changedSinceLock`, `onDraftChange`, `onCopyToFleet`) inside `<details class="orders-all" open>` with summary `All ships at once`.
6. **Waiting card** (`<section class="orders-waiting" role="status">`): shown when `!canReplot`. It shows `nextStep(...).you` and, when present, `nextStep(...).waiting` as a second line naming who. (So after locking: `Your orders are in...` and `Waiting for Red to finish plotting.`)
7. **Movement results**: when `snapshot.movementResults` has entries for the player's ships and `phase` is `Movement`, a list under the waiting card: `{name}: moves to V{endingVelocity}, C{endingCourse}`.
8. Nothing here posts anything: every action goes through a prop.

## Tests (10) in `OrdersScreen.test.tsx` (`// @vitest-environment jsdom`)

Invented fixture ships and snapshot (comment says so).

1. `test_01_one_row_per_live_ship`: a destroyed ship has no row.
2. `test_02_a_row_shows_the_plot_and_the_state`: a drafted ship shows `Speed +1`-style text and `Plotted`; an untouched ship `Drift` and `Not plotted`; a committed one `Locked`.
3. `test_03_progress_line`
4. `test_04_tapping_a_row_opens_the_helm_sheet`: dialog `{name} helm` appears.
5. `test_05_the_sheet_edits_the_right_ship`: change Speed change in the sheet -> `onDraftChange` called with that ship's id.
6. `test_06_lock_in_the_sheet_calls_onLockShip`
7. `test_07_closing_the_sheet_returns_to_the_rows`
8. `test_08_when_plotting_is_closed_the_waiting_card_names_who`: `canReplot` false, the other player not done -> `Waiting for Red to finish plotting.`; no fleet table; rows still listed.
9. `test_09_public_mode_hides_everything`
10. `test_10_the_fleet_table_is_offered_while_plotting`: two live ships and `canReplot` -> the `All ships at once` details and a `Slow {name}` button.

## Acceptance

Tests 01 to 10 pass; `tsc`, `eslint` clean.

## Not to do

No server calls, no storage, no `window.confirm`. Do not duplicate the order form (it lives in `HelmSheet`).
