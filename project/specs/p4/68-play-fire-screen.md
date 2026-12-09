# Spec 68 - The Fire screen (work package 4.3)

Task: L68
Depends: 62
Verify: src/ForceSignal.Web/src/components/play/FireScreen.test.tsx src/ForceSignal.Web/src/components/firingReadout.test.tsx
Requires: src/ForceSignal.Web/src/components/play/FireScreen.tsx src/ForceSignal.Web/src/components/play/FireScreen.css src/ForceSignal.Web/src/components/play/FireScreen.test.tsx

## Goal

The phase tab while firing. When it is my shot: pick the firing ship (ships with a target first), then target, weapon,
range, Fire, with the result right under the form and Done Firing / Hold Fire beside it. When it is not my shot: who is
firing and their last result. When firing is over: say so. **There is no way to undo a shot** (owner decision): this
screen has no undo control and says where to correct damage instead.

## Read

- `project/specs/p4/README.md`: "Binding names / Play components" (`FireScreenProps`), "lib/fireModel.ts".
- `src/ForceSignal.Web/src/lib/fireModel.ts` (spec 62).
- `src/ForceSignal.Web/src/components/ShipCard.tsx`: `FiringConsole` (props; it calls `useFiringSolution`; its `Fire`, `Use Map Range`, `Done Firing` / `Hold Fire` buttons). **Reuse it unchanged.**
- `src/ForceSignal.Web/src/components/ShotResultCard.tsx` (`lastShotBy`, `ShotResultCard`); `src/ForceSignal.Web/src/lib/rules.ts`: `firingDraftFor`.
- `src/ForceSignal.Web/src/lib/nextStep.ts`: `nextStep` (`you`, `waiting`).
- `src/ForceSignal.Web/src/components/firingReadout.test.tsx` (must keep passing; you do not edit it).
- `src/ForceSignal.Web/src/main.tsx`: the old `<FiringConsole ... />` call in the ship card for the exact prop wiring.

## Allowed files

- `src/ForceSignal.Web/src/components/play/FireScreen.tsx` (new), `FireScreen.css` (new), `FireScreen.test.tsx` (new)
- `project/specs/p4/reports/68.md`

Must not change: `ShipCard.tsx`, `ShotResultCard.tsx`, `main.tsx`, `style.css`.

## Behaviour

`FireScreen(props: FireScreenProps)` renders `<section class="fire-screen" aria-label="Fire">`, using `fireView(snapshot, meId)`:

1. `publicMode`: only the last result card (if any) and the line `Public display: firing is read-only.` Return early. (In public mode do not render `FiringConsole`.)
2. **mode `mine`**:
   - A label `Your shot` and `nextStep(...).you` as the guidance line (it already says what to do).
   - **Ship selector**: `<div role="group" aria-label="Firing ship">` with one button per choice, `aria-pressed` on the selected one; each shows the ship name and a small tag: `firing` (open ship), `fired`, `no target on the map` (when `!hasTarget`, and not fired). The selected ship is local state, initialised to `defaultShipId`, **re-set to `openShipId` whenever the snapshot's `firingShipId` becomes a ship of mine**, and falls back to `defaultShipId` if the selected ship is no longer a choice. Selecting calls `onFocusShip(ship.id)`; so does the initial default (in an effect, once per default).
   - `FiringConsole` for the selected ship: `ships={snapshot.ships}`, `ownedShipIds`, `draft={firingDraftFor(ship, snapshot.ships, firingDrafts, ownedShipIds)}`, `phase={snapshot.phase}`, `rules={snapshot.rules}`, `firingResults={snapshot.firingResults}`, `onChange={(patch) => onFiringDraftChange(ship.id, { ...draft, ...patch })}`, `onFire={() => onFire(ship, draft)}`, `volleyOpen={snapshot.firingShipId === ship.id}`, `snapshotVersion={snapshot.version}`, `onFiringSolution`, `canEndFire={snapshot.firingParticipantId === meId && !(snapshot.activatedShipIds ?? []).includes(ship.id)}`, `onCeaseFire={() => onCeaseFire(ship)}`. (Mark `busy`: wrap the console in `<div aria-busy={busy}>`; `FiringConsole` has no busy prop, so the app's own guard in `run` covers double taps. Say so in the report.)
   - **Directly under the console**: `ShotResultCard` for `lastShotBy(ship.id, snapshot.firingResults)` when it exists.
   - A note, always: `A shot cannot be undone. If damage was recorded wrongly, fix it on the Ships tab (Undo Damage).`
   - If there are no choices (every ship destroyed): `You have no ships left to fire.`
3. **mode `waiting`**: `{shooterName} is firing.` (heading), `nextStep(...).waiting` when present, then the shooter's last result card if `lastResult` (`ShotResultCard` with `snapshot.ships`), else `No shots yet this turn.`
4. **mode `finished`**: `Every ship has fired.` and `nextStep(...).you`, then the last result card if any.
5. The screen never renders a button whose name matches `/undo/i`.

## Tests (11) in `FireScreen.test.tsx` (`// @vitest-environment jsdom`)

Mock `onFiringSolution` to resolve an invented `FiringSolution` (`canFire: true`). Invented fixtures with a comment.

1. `test_01_my_shot_lists_my_ships_target_ships_first`: button order.
2. `test_02_the_open_ship_is_selected`: `firingShipId` set -> that button is `aria-pressed` and its console is shown (`{name} firing controls`).
3. `test_03_choosing_another_ship_swaps_the_console`: and `onFocusShip` is called with its id.
4. `test_04_fire_posts_the_selected_ships_draft`: click `Fire` after the solution loads -> `onFire` with that ship and its draft.
5. `test_05_done_firing_and_hold_fire`: the open ship shows `Done Firing`, a not-yet-open one `Hold Fire`; clicking calls `onCeaseFire` with the ship.
6. `test_06_the_result_card_sits_under_the_console`: with a `firingResults` entry for the ship, the `Last shot` section is after the console in DOM order.
7. `test_07_there_is_no_undo_for_a_shot`: no button matches `/undo/i`; the note text is present.
8. `test_08_when_it_is_not_my_shot_it_names_the_shooter`: no `Fire` button, `Red is firing.`, their last result card.
9. `test_09_finished_says_every_ship_has_fired`
10. `test_10_public_mode_is_read_only`: no console, no buttons.
11. `test_11_a_fired_ship_is_tagged_and_listed_last`

## Acceptance

Tests 01 to 11 pass; `firingReadout.test.tsx` still passes unedited; `tsc`, `eslint` clean.

## Not to do

No new firing logic, no hit or damage maths, no undo. Do not edit `FiringConsole`.
