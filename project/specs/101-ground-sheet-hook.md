# Spec 101 - `useGroundSheet`: a ground view's sheet, controlled by the route or local

Task: L101
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/useGroundSheet.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/useGroundSheet.ts

## Goal

The two ground views keep their open sheet in `useState`. They must instead follow the shell's hash route when the shell
passes it, and keep working on their own (their existing tests render them without props). One small hook does both.

## Read

- `project/specs/README-cleanup.md` ("Binding names": `GroundSheetProps` and `useGroundSheet`).
- `src/ForceSignal.Web/src/components/ground/useGroundSide.ts` for the style of a small ground hook.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/useGroundSheet.ts` (new), `src/ForceSignal.Web/src/components/ground/useGroundSheet.test.tsx` (new)
- `project/specs/reports/101.md`

Must not change: the two views (specs 102 and 103 wire it in).

## Behaviour

Implement `GroundSheetProps` and `useGroundSheet(allowed, props)` exactly as the README states.

1. Controlled when `props.sheet !== undefined`: the returned `sheet` is `props.sheet` if `allowed.includes(props.sheet)`, else `null` (an unknown name never reaches the view). `open(name)` calls `props.onOpenSheet?.(name)`; `close()` calls `props.onCloseSheet?.()`. Neither touches local state.
2. Uncontrolled (`props.sheet === undefined`): `sheet`, `open` and `close` use a local `useState<T | null>(null)`; `open` of a name not in `allowed` is ignored.
3. `open` and `close` keep stable identities between renders while their inputs are unchanged (`useCallback`), because views put them in effect dependency lists.
4. Run `npx prettier --write` on the two files before the final test run.

## Tests (7) in `useGroundSheet.test.tsx` (`// @vitest-environment jsdom`, `renderHook` from testing-library)

1. `test_01_uncontrolled_starts_closed`
2. `test_02_uncontrolled_open_and_close`
3. `test_03_uncontrolled_ignores_a_name_that_is_not_allowed`
4. `test_04_controlled_returns_the_prop_when_allowed`
5. `test_05_controlled_returns_null_for_a_name_that_is_not_allowed`
6. `test_06_controlled_open_and_close_call_the_callbacks_and_do_not_change_local_state` (after `open('numbers')` with `sheet: null` the hook still returns `null`)
7. `test_07_a_null_sheet_prop_is_controlled_and_closed` (`sheet: null` is controlled, not uncontrolled)

## Acceptance

Tests 01 to 07 pass; `tsc`, `eslint` clean; the files are prettier-clean.

## Not to do

No route logic, no `window.location`, no `localStorage`.
