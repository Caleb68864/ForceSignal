# Spec 66 - The helm as a sheet (work package 4.2)

Task: L66
Depends: none
Verify: src/ForceSignal.Web/src/components/play/HelmSheet.test.tsx
Requires: src/ForceSignal.Web/src/components/play/HelmSheet.tsx src/ForceSignal.Web/src/components/play/HelmSheet.css src/ForceSignal.Web/src/components/play/HelmSheet.test.tsx

## Goal

Plotting one ship's order is a sheet of its own: a full-screen layer with the course compass and the order form, a
Close button, and the per-ship Lock (and the manual Reveal fallback). Today that is the middle of a 1,600 px ship card.
This spec **moves** that markup into a component. It does not change what any control does.

## Read

- `project/specs/p4/README.md`: "Binding names / Play components" (`HelmSheetProps`), "Markup that existing tests and e2e rely on".
- `src/ForceSignal.Web/src/main.tsx`: in the ship card, the two blocks `showPlayControls && cardMode === 'helm'`: the `Helm` module (`CourseCompass`) and the `order-form card-module` (thrust line, quick actions, Speed change, Turn, Direction, the turn sequence with chips, Port +1 / Starboard +1 / Clear Turns, and the `Lock` / `Reveal` buttons). Search for `ordered turn sequence`.
- `src/ForceSignal.Web/src/components/ShipCard.tsx`: `CourseCompass`.
- `src/ForceSignal.Web/src/lib/movement.ts`: `clampDraftForShip`, `maxLegalTurn`, `totalTurnSteps`, `turnManeuversForDraft`, `turnPatchFromManeuvers`, `formatTurnSequence`, `resetOrderDraft`, `usableThrust`.
- An existing sheet for style and focus handling: `src/ForceSignal.Web/src/components/GameMenu.tsx` and `GameMenu.css`.

## Allowed files

- `src/ForceSignal.Web/src/components/play/HelmSheet.tsx` (new), `HelmSheet.css` (new, imported by the tsx), `HelmSheet.test.tsx` (new)
- `project/specs/p4/reports/66.md`

Must not change: `main.tsx`, `ShipCard.tsx`, `style.css`.

## Behaviour

`HelmSheet(props)` per the README. It renders:

1. `<section role="dialog" aria-modal="true" aria-label="{ship.name} helm" class="helm-sheet">` covering the viewport below the header (use `position: fixed; inset: 0; z-index` above the action bar and tab bar; background `var(--bg)`; the content scrolls inside).
2. A header row: the ship name, `className` and thrust (`Thrust {ship.thrustRating}`; as the ship card shows it), and a `Close` button (`aria-label="Close helm"`, 44 px high) that calls `onClose`.
3. The `Helm` module with `CourseCompass`, and the order form, **with the same labels, the same buttons and the same behaviour as in `main.tsx`** (Drift, Max Accel, Max Decel, Copy Fleet, Speed change, Turn, Direction, Sequence chips, Port +1, Starboard +1, Clear Turns). Wire them through the props: `Drift` -> `onDraftChange(resetOrderDraft(draft))`; `Max Accel` -> `onMaxAccel`; `Max Decel` -> `onMaxDecel`; `Copy Fleet` -> `onCopyToFleet`; the inputs and chips -> `onDraftChange(clampDraftForShip(...))` or `turnPatchFromManeuvers(...)` exactly as the existing code does. `canEdit` false disables every input and button that changes the draft (the existing component passes `canEdit` to `CourseCompass`; for the form add `disabled`).
4. `Lock` (`<button>` named exactly `Lock`, shown when `phase === 'OrderEntry'`, `disabled={busy}`) calls `onLock`. `Reveal` (named exactly `Reveal`, shown when `phase` is `OrdersLocked` or `Reveal` and `status?.isCommitted && !status.isRevealed`, `disabled={busy}`) calls `onReveal`.
5. The footer line the card has: `Locked`/`Unlocked`, `Revealed`/`Hidden`, and `Failed` (class `danger`) when `status?.verificationFailed`.
6. **Back button closes the sheet.** On mount call `window.history.pushState({ forcesignalHelm: true }, '')` (same URL, so the hash does not change). A `popstate` event while mounted calls `onClose`. When the sheet is closed by its own Close button or Escape, call `window.history.back()` once **before** `onClose` only if the pushed entry is still the current one (`window.history.state?.forcesignalHelm === true`); the resulting popstate must not call `onClose` a second time (guard with a ref). Escape (keydown on `document`) closes like the Close button. Focus moves to the Close button on mount.
7. Two-column field layout is not needed; keep the form single-column, each control at least 44 px high.

## Tests (9) in `HelmSheet.test.tsx` (`// @vitest-environment jsdom`)

Fixture: an invented ship and `createDraftOrder()`; all callbacks `vi.fn()`.

1. `test_01_it_is_a_dialog_named_for_the_ship`
2. `test_02_speed_change_clamps_through_onDraftChange`: typing `2` into Speed change calls `onDraftChange` with `velocityDelta: 2` (within the ship's thrust) and typing a value above the usable thrust is clamped (use `clampDraftForShip` to compute the expected value; do not hard-code a thrust rule).
3. `test_03_turn_buttons_append_a_step`: `Port +1` calls `onDraftChange` with a patch whose maneuvers end in Port 1; `Clear Turns` calls it with no maneuvers.
4. `test_04_quick_actions_use_their_callbacks`: Drift, Max Accel, Max Decel, Copy Fleet.
5. `test_05_lock_is_offered_in_order_entry_only`: `Lock` present in `OrderEntry`, absent in `Reveal`; it calls `onLock`.
6. `test_06_reveal_is_the_fallback`: with `OrdersLocked` and a committed, unrevealed status the `Reveal` button shows and calls `onReveal`; with `isRevealed` it does not.
7. `test_07_cannot_edit_disables_the_form`: `canEdit={false}` -> Speed change, Turn and Direction inputs and the turn buttons are disabled.
8. `test_08_close_button_and_escape`: each calls `onClose` exactly once.
9. `test_09_the_browser_back_button_closes_it`: after mount `window.history.back()` then `await waitFor` -> `onClose` called once.

## Acceptance

Tests 01 to 09 pass; `tsc`, `eslint` clean; the file has no copy of a rule number (no literal thrust, speed or turn limits: they come from `movement.ts`).

## Not to do

Do not edit or delete the markup in `main.tsx` (spec 77 removes it later). Do not add a hash route for the sheet.
