# Spec 60 - The play tabs, as a pure library (work package 4.1)

Task: L60
Depends: none
Verify: src/ForceSignal.Web/src/lib/playTabs.test.ts
Requires: src/ForceSignal.Web/src/lib/playTabs.ts src/ForceSignal.Web/src/lib/playTabs.test.ts

## Goal

The play screen has four bottom tabs. Which tab shows, what the first one is called and when it is re-selected are
decided here, in one tested place, so the component has nothing to decide.

## Read

- `project/specs/p4/README.md`: "Screens and tabs" and "Binding names / lib/playTabs.ts".
- `src/ForceSignal.Web/src/main.tsx`: `cardPhaseKey` and `applyCardPhase` (about line 255 to 285): the existing rule is "a new phase key resets the card; the player's own choice is kept within one key". You reproduce the key, not the card.
- `src/ForceSignal.Web/src/lib/format.ts` (`formatPhase`) for how phases are named elsewhere.

## Allowed files

- `src/ForceSignal.Web/src/lib/playTabs.ts` (new)
- `src/ForceSignal.Web/src/lib/playTabs.test.ts` (new)
- `project/specs/p4/reports/60.md`

## Behaviour

Exactly the names in the README. In detail:

1. `playTabOrder` is `['phase', 'map', 'ships', 'log']`.
2. `phaseTabKind('Firing')` is `'fire'`; `'OrderEntry'`, `'OrdersLocked'`, `'Reveal'`, `'Movement'` and any unknown string are `'orders'`.
3. `playTabLabel('phase', phase)` is `'Fire'` when `phaseTabKind(phase)` is `'fire'`, else `'Orders'`; `'map'` is `'Play Map'`, `'ships'` is `'Ships'`, `'log'` is `'Log'`.
4. `playPhaseKey(snapshot, meId)` is `` `${matchId}:${turnNumber}:${phase}` ``; in `Firing` it appends `:mine` when `firingParticipantId === meId`, else `:other` (including when it is null or undefined).
5. `tabAfterChange(current, previousKey, nextKey)`: `previousKey === null` (first render) returns `'phase'`; `previousKey !== nextKey` returns `'phase'`; equal keys return `current`.

## Tests (9) in `playTabs.test.ts` (node environment, plain `describe`/`it`)

1. `test_01_tab_order`: the order array.
2. `test_02_firing_is_the_fire_tab`: `phaseTabKind`.
3. `test_03_every_other_phase_is_orders`: the four named phases and `'Whatever'`.
4. `test_04_labels`: all four labels in `OrderEntry`, and the phase label in `Firing`.
5. `test_05_key_outside_firing`: no suffix.
6. `test_06_key_in_firing_mine_and_other`: `:mine` / `:other`, and `firingParticipantId: null` is `:other`.
7. `test_07_a_new_key_selects_the_phase_tab`: `tabAfterChange('ships', 'a', 'b')` is `'phase'`.
8. `test_08_the_same_key_keeps_the_players_tab`: `tabAfterChange('map', 'a', 'a')` is `'map'`.
9. `test_09_first_render_selects_the_phase_tab`: previous key `null`.

## Acceptance

Tests 01 to 09 pass; `tsc` and `eslint` clean; every exported value is imported by the test file (libSurface).

## Not to do

No React in this file. No storage. Do not edit `main.tsx`.
