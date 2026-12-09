# Spec 65 - The bar's labels and the next-step words for play (work packages 4.2, 4.3)

Task: L65
Depends: none
Locks: maintsx
Verify: src/ForceSignal.Web/src/lib/barModel.test.ts src/ForceSignal.Web/src/lib/nextStep.test.ts src/ForceSignal.Web/src/components/HelpGuide.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx
Requires: src/ForceSignal.Web/src/lib/barModel.test.ts

## Goal

The action bar is where the one thing to do now is said. Phase 4 changes three words and adds one count:
the lock button says how many ships are plotted; the button that reopens plotting is called **Unlock and change**
(it was "Resume Plotting", which read like a back button that did not go back); and the step texts stop describing
taps that no longer exist (reveal is automatic, movement resolves itself, either player may advance a finished
firing phase, and the firing player is told about the Fire screen). Nothing here is a rule.

## Read

- `project/specs/p4/README.md`: "Binding names / lib/barModel.ts, lib/nextStep.ts".
- `src/ForceSignal.Web/src/lib/barModel.ts`, `barModel.test.ts`, `lib/nextStep.ts`, `lib/nextStep.test.ts`.
- `src/ForceSignal.Web/src/components/HelpGuide.tsx` (lines about 70 to 120: the Orders, Reveal, Movement and Firing steps) and `HelpGuide.test.tsx`.
- `src/ForceSignal.Web/src/main.bar.test.tsx`, `main.replot.test.tsx` (each mentions `Resume Plotting`).

## Allowed files

- `src/ForceSignal.Web/src/lib/barModel.ts`, `lib/barModel.test.ts`
- `src/ForceSignal.Web/src/lib/nextStep.ts`, `lib/nextStep.test.ts`
- `src/ForceSignal.Web/src/components/HelpGuide.tsx`, `components/HelpGuide.test.tsx`
- `src/ForceSignal.Web/src/main.bar.test.tsx`, `src/ForceSignal.Web/src/main.replot.test.tsx`: **only** the assertion text `Resume Plotting` -> `Unlock and change`, intent kept; name each edit in the report.
- `project/specs/p4/reports/65.md`

Must not change: `main.tsx`, any other test, `style.css`.

## Behaviour

1. `barModel`: the context type gains optional `plotted?: { plotted: number; total: number }`. When `commands.lock === 'primary'` and `plotted` is given and `plotted.total > 0`, the primary label is `` `Lock Fleet Orders (${plotted} of ${total} plotted)` ``; otherwise exactly `Lock Fleet Orders` as today. The `resume` secondary label is `Unlock and change` (id unchanged: `resume`). Nothing else in `barModel` changes.
2. `nextStep`, `OrderEntry`, orders in (`me.ordersComplete`): `you` becomes `Your orders are in. Tap Unlock and change to edit them until the phase turns.` (the `waiting` part is unchanged).
3. `nextStep`, `OrdersLocked`/`Reveal`, my orders unrevealed: `you` becomes `Everyone has locked. Your orders reveal on their own; if that does not happen, press Reveal Fleet Orders.` The `yourMove: true` stays (the fallback button is still primary).
4. `nextStep`, `Movement`: unchanged for the host. For a guest the text `Waiting for <host> to press Advance Turn and move the ships.` becomes `Movement is resolving. If it does not move on, <host> can press Advance Turn.` (`yourMove: false`).
5. `nextStep`, `Firing`, my turn with no open ship: replace `open Fire, choose a target and fire` with `choose a target and weapon on the Fire tab and press Fire`. Keep the rest of the sentence and the idle-ship advice. The sentence about Done Firing / Hold Fire stays (those buttons keep their names).
6. `nextStep`, `Firing` finished (nobody to fire): unchanged (`Every ship has fired. Press Advance Turn to start turn N.`; either player may, the command logic already allows it).
7. `HelpGuide.tsx`: replace `Tap Resume Plotting` with `Tap Unlock and change`; replace the step `Once everyone has locked, each player taps Reveal Fleet Orders.` with `Once everyone has locked, each device reveals its own orders automatically. If one does not, tap Reveal Fleet Orders.`; replace `When every order is revealed, the host taps Advance Turn and all ships move at once.` with `When the last order is revealed all ships move at once, with no button to press.` (keep the sentence about looking at the map); and replace `the host taps Advance Turn` in the firing end step with `either player taps Advance Turn`. Keep every other word.
8. Update the assertions in `barModel.test.ts`, `nextStep.test.ts` and `HelpGuide.test.tsx` that these changes make false, intent kept, and report each.

## Tests (6 new, in the existing files)

1. `test_01_lock_label_with_a_count` (barModel.test.ts): `{ plotted: 2, total: 3 }` -> `Lock Fleet Orders (2 of 3 plotted)`.
2. `test_02_lock_label_without_a_count_is_unchanged` (barModel.test.ts): no `plotted`, and `total: 0`.
3. `test_03_resume_is_called_unlock_and_change` (barModel.test.ts): label `Unlock and change`, id `resume`.
4. `test_04_orders_in_text_points_at_unlock` (nextStep.test.ts)
5. `test_05_reveal_text_says_it_is_automatic` (nextStep.test.ts)
6. `test_06_guide_matches_the_new_flow` (HelpGuide.test.tsx): the guide's text contains `Unlock and change` and `automatically`, and does not contain `Resume Plotting` or `the host taps Advance Turn`.

## Acceptance

Tests 01 to 06 exist and pass; every Verify file passes; `tsc`, `eslint` clean; no `Resume Plotting` is left in `src/` outside archived files (grep and say so).

## Not to do

No edit to `main.tsx` (spec 72 passes `plotted`). Do not change `commandsForPhase` logic or any command state.
