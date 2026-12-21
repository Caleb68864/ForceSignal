# Spec 72 - In the app: the play screen (work packages 4.1 to 4.4)

Task: L72
Depends: 65, 70
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.play.test.tsx
Requires: src/ForceSignal.Web/src/main.play.test.tsx

## Goal

When the screen is `play`, `App` renders `PlayScreen` (lazy) instead of the old workspace: tabs, Orders, Fire, Ships,
Map, Log, and the bar with its new labels. The old workspace still renders for `setup` and `debrief` (the next spec and
Phase 3 replace those). Existing whole-app tests that drove the old ship card are brought in line by specs 74 to 76,
so **this spec's Verify is only its own new test file**; do not edit other `main*.test.tsx` files here.

## Read

- `project/specs/p4/README.md`: the screens and tabs, "Binding names / Play components", "Markup that existing tests and e2e rely on".
- `src/ForceSignal.Web/src/main.tsx`: the whole render from `return (` to the end, and the handlers named below. Search for each; line numbers drift.
- `src/ForceSignal.Web/src/components/play/PlayScreen.tsx`, `OrdersScreen.tsx`, `FireScreen.tsx`, `ShipsScreen.tsx` (the props types).
- `src/ForceSignal.Web/src/main.screens.test.tsx` (the harness: session in storage, `Firing` snapshots, `hub.notify`).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit)
- `src/ForceSignal.Web/src/main.play.test.tsx` (new)
- `project/specs/p4/reports/72.md`

Must not change: any other test, any component, `lib/*`, `style.css`, `e2e-ground/*`.

## Behaviour

1. `const PlayScreen = lazy(() => import('./components/play/PlayScreen.tsx').then((module) => ({ default: module.PlayScreen })));` beside the other lazy imports.
2. **Hoist the map and log into two consts** built once per render when `snapshot` exists: `playMapView` (the existing `<PlayMap ... />` element with all its props, unchanged) and `logView` (the existing `section.match-log` with the export buttons, `BattleLog` in `Suspense`, and the truncation line). Replace the two old inline blocks inside the old workspace (`activeView === 'map'` and `activeView === 'log'`) by `{activeView === 'map' && snapshot ? playMapView : null}` and `{activeView === 'log' ? logView : null}`. Behaviour of the old workspace does not change.
3. **The play branch.** In the `session ? (...)` part of the render, before the old `<div className="workspace" ...>`: when `screen === 'play' && snapshot` (and no ground system open, as the surrounding condition already ensures), render:
   - `publicMode`: `<div className="workspace play-public"><section className="panel board">` with `playMapView` only (no tabs; the public display is the map, as the old view tab did) and the storage warning if any.
   - otherwise: `<div className="workspace play-workspace" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>` containing the `storageWarning` paragraph (`role="alert"`, as the old board shows it) and `activity` line (`aria-live="polite"`), then `<Suspense fallback={<p className="constraint-line">Loading the battle…</p>}><PlayScreen .../></Suspense>`.
   The old workspace is rendered only when that branch is not.
4. **`PlayScreen` props**, from existing values and handlers (search the name; reuse, do not rewrite):
   - `snapshot`, `meId={session.participantId}`.
   - `orders`: `ownedShips`, `drafts`, `busy`, `publicMode`, `canReplot = snapshot.phase === 'OrderEntry' && !me?.ordersComplete`, `onDraftChange = updateDraft`, `onCopyToFleet = applyOrderToOwnedFleet`, `onPlotMax = (ship, delta) => plotAtFullThrust(ship, usableThrust(ship), draftFor(ship.id, drafts), delta)`, `onLockShip = (ship) => run(() => commit(ship))`, `onRevealShip = (ship) => run(() => reveal(ship))`.
   - `fire`: `ownedShipIds`, `firingDrafts`, `busy`, `publicMode`, `onFiringDraftChange = updateFiringDraft`, `onFire = (ship, draft) => run(() => fireWeapon(ship, draft))`, `onCeaseFire = (ship) => run(() => ceaseFire(ship))`, `onFiringSolution = firingSolution`, `onFocusShip = setMapFocusShipId`.
   - `ships`: `ownedShipIds`, `visibleOwnedShipIds`, `focusShipId = mapFocusShipId`, `onFocusShip = setMapFocusShipId`, `busy`, `damageUndoLabel = damageUndo?.shipName ?? null`, `onUndoDamage = () => run(undoLastDamage)`, `onDamage = (ship, patch) => run(() => updateDamage(ship, patch))`, `onRepairAll = (ship) => run(() => repairAll(ship))`, `onAttemptRepairs = (ship, jobs) => run(() => attemptRepairs(ship, jobs))`.
   - `map = playMapView`, `log = logView`, `checklist` = the existing `<PreTurnChecklist ... />` element as the old board passes it.
5. **The bar**: `barModel(commands, { phase, ordersComplete, plotted })` where `plotted` is `plottedProgress(ownedShips, drafts, snapshot.orderStatuses)` (import from `lib/ordersModel.ts`) **only when `snapshot.phase === 'OrderEntry'`**, else undefined.
6. **The old `PreTurnChecklist` and `FleetOrdersTable` blocks stay in the old workspace for now** (spec 77 removes the dead ones). In the play branch the checklist element is passed through `checklist`; the fleet table is inside `OrdersScreen`.
7. The old per-ship `Lock` / `Reveal` / `Fire` buttons in the old card are not reachable on the play screen; the helm sheet and Fire screen replace them. No server behaviour changes: `commit`, `reveal`, `lockIfMeant`, `resumePlotting`, auto-reveal and `advanceTurn` are untouched.
8. `shipCardMode` and `applyCardPhase` stay for now (spec 77 removes them); the focus part of `applyCardPhase` keeps the map and ship list focused on the firing ship.

## Tests (11) in `main.play.test.tsx`

Copy the harness from `main.screens.test.tsx`. Invented ships and numbers (comment says so).

1. `test_01_play_shows_four_tabs_and_the_orders_screen_first`: `OrderEntry` -> buttons `Orders`, `Play Map`, `Ships`, `Log` in `nav[aria-label="Battle views"]`, an `Orders` section.
2. `test_02_firing_selects_the_fire_tab_without_a_click`: a `Firing` snapshot with my turn -> `Fire` tab pressed and the `{ship} firing controls` region on screen.
3. `test_03_a_new_phase_brings_the_phase_tab_back`: on `Ships`, a pushed `Firing` snapshot -> `Fire`.
4. `test_04_tapping_an_order_row_opens_the_helm`: `Plot {name}` -> dialog `{name} helm`.
5. `test_05_the_lock_button_in_the_bar_counts_plotted_ships`: `Lock Fleet Orders (1 of 2 plotted)` after a speed change in the sheet; unplotted shows `(0 of 2 plotted)`.
6. `test_06_locking_posts_the_commitments`: clicking the bar's lock button posts to the commit endpoint as before (assert on the mocked `post` path, same as `main.replot.test.tsx` does).
7. `test_07_unlock_and_change_is_the_secondary_after_locking`: with `ordersComplete: true` the bar offers `Unlock and change`; clicking it posts the resume request.
8. `test_08_fire_posts_a_shot`: Fire tab, load solution, `Fire` -> the fire endpoint called with the ship id.
9. `test_09_the_ships_tab_lists_my_ships_first_and_has_undo_damage_after_damage`: record damage, `Undo Damage` becomes enabled.
10. `test_10_map_and_log_tabs_render_their_views`: `Play Map` shows the map region; `Log` shows `Battle record`.
11. `test_11_public_display_shows_only_the_map`: with Public Display on (via the game menu) there is no tab bar.

## Acceptance

Tests 01 to 11 pass; `tsc` and `eslint` clean over the whole web project; the old workspace code still compiles and renders for `FleetSetup`. State in your report which existing `main*.test.tsx` files now fail (run them once, list the failing test ids, do not fix them).

## Not to do

No debrief or rematch (spec 73). Do not delete old code (spec 77). Do not edit other tests. No server change. No `style.css` edit.
