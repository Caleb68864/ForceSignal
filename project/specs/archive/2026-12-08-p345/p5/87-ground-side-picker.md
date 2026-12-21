# Spec 87 - "This phone plays": the picker and its hook (work package 5.3)

Task: L87
Depends: 80
Verify: src/ForceSignal.Web/src/components/ground/GroundSidePicker.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundSidePicker.tsx src/ForceSignal.Web/src/components/ground/useGroundSide.ts src/ForceSignal.Web/src/components/ground/GroundSidePicker.test.tsx

## Goal

A small control, and the hook that keeps its value per game on this device (spec 80's storage). The views mount it in the setup board's "This device" card and in the menu (specs 90 to 95). Nothing reaches the server.

## Read

- `project/specs/README-p5.md`, "`components/ground/GroundSidePicker.tsx`, `useGroundSide.ts`" and "`lib/groundSide.ts`".
- `src/ForceSignal.Web/src/lib/groundSide.ts` (spec 80).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundSidePicker.tsx`, `src/ForceSignal.Web/src/components/ground/useGroundSide.ts`, `src/ForceSignal.Web/src/components/ground/GroundSidePicker.test.tsx` (new)
- `project/specs/reports/87.md`

## Behaviour

1. `GroundSidePicker`: `<fieldset className="ground-side-picker">` with `<legend>This phone plays</legend>`; one `<label><input type="radio" name=... /> {side}</label>` per side in the order given, then `Both sides`. The radio group name is unique per instance (`useId`). The current choice is checked; changing one calls `onChange` with `{ kind: 'side', side }` or `bothSides`. A short `<small>` under it: `Only changes what this phone's bar says. Anyone can still press anything.` Each radio's row is at least 44 px tall (inline style or a short class; no `style.css` edit).
2. `useGroundSide(system, gameId, sides)` returns `[choice, setChoice]`. With `gameId === null` it returns `bothSides` and a setter that does nothing. The choice is read with `readGroundSide` whenever `gameId` or the joined `sides` change; `setChoice` writes with `writeGroundSide` and updates state. A choice whose side is no longer among `sides` reads as both.

## Tests (6)

1. `test_01_it_offers_each_side_then_both`
2. `test_02_the_current_choice_is_checked`
3. `test_03_choosing_calls_onChange_with_the_side_or_both`
4. `test_04_the_hook_reads_what_was_stored_for_this_game`
5. `test_05_the_hook_writes_the_choice_and_a_second_game_keeps_its_own`
6. `test_06_no_game_id_stores_nothing` (use a small test component and `renderHook` or equivalent; clear storage in `beforeEach`)

## Acceptance

Tests 01 to 06 pass; `tsc`, `eslint` clean.
