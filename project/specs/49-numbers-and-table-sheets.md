# Spec 49 - The Numbers sheet and the Table and points sheet (work package 3.2)

Task: L49
Depends: 48
Verify: src/ForceSignal.Web/src/components/setup/NumbersSheet.test.tsx src/ForceSignal.Web/src/components/setup/TablePointsSheet.test.tsx src/ForceSignal.Web/src/components/RulesProfileEditor.test.tsx
Requires: src/ForceSignal.Web/src/components/setup/NumbersSheet.tsx src/ForceSignal.Web/src/components/setup/TablePointsSheet.tsx src/ForceSignal.Web/src/components/setup/NumbersSheet.test.tsx src/ForceSignal.Web/src/components/setup/TablePointsSheet.test.tsx

## Goal

Two full-screen sheets that open from the board: the rules numbers (wrapping the existing profile editor, with its saved-profile picker at the top) and the table and points limit. The host edits; a guest reads.

## Read

- `project/specs/README.md`: "Binding names" (`NumbersSheet`, `TablePointsSheet`, `SetupResult`, the text table: the guest notice is exactly `The host sets these.`).
- `src/ForceSignal.Web/src/components/RulesProfileEditor.tsx` and its test (the editor is a collapsed form: a button `Edit numbers` / `Hide numbers` opens it; it has a saved-profile `<select>` at the top; props `value`, `editable`, `lockedReason`, `onApply`).
- `src/ForceSignal.Web/src/main.tsx`: search `tableRulesPoints` (the table and points fields and their limits: width 24 to 144, depth 24 to 96, points 0 to 99999, `wholeNumberFrom`) so the sheet keeps the same limits and wording ("0 means unlimited. Only the owner can change it, which is how both sides agree to a mismatch."). Do not edit `main.tsx`.
- `components/setup/SetupSheet.tsx` (spec 48).

## Allowed files

- `src/ForceSignal.Web/src/components/setup/NumbersSheet.tsx`, `NumbersSheet.css` (only if needed), `NumbersSheet.test.tsx`, `TablePointsSheet.tsx`, `TablePointsSheet.css` (only if needed), `TablePointsSheet.test.tsx` (new)
- `src/ForceSignal.Web/src/components/RulesProfileEditor.tsx`, `RulesProfileEditor.test.tsx` (add one optional prop and one test, nothing else)
- `project/specs/reports/49.md`

## Behaviour

**RulesProfileEditor**: new optional prop `defaultOpen?: boolean` (the form starts open when true; the toggle button still works). Default stays closed, so every existing use and test is unchanged.

**NumbersSheet** renders `SetupSheet` titled `Rules numbers` and, inside, `<RulesProfileEditor value={rules} editable={isHost} defaultOpen lockedReason={isHost ? undefined : 'The host sets these.'} onApply={...}>`. For a guest, `The host sets these.` therefore appears exactly once (the editor's own locked reason); do not add it a second time. Add above the editor, for a guest only, `<p className="privacy">Entered by {hostName}. You can read them here.</p>`.
`onApply(rules)` from the editor calls the prop `onApply(rules)` (a `Promise<string | null>`); while it is pending, a local `pending` state ignores a second call. On `null` the sheet calls `onClose()` (back to the board). On a string it stays open and shows `<p role="alert" className="setup-error">{text}</p>` above the editor. A new apply clears the old error.

**TablePointsSheet** renders `SetupSheet` titled `Table and points` with two blocks, each its own small form with its own save button:

- Table: `Width` and `Depth` number inputs (limits as in `main.tsx`), seeded from the `width` and `depth` props; button `Set Table` calls `onSaveTable(width, depth)`.
- Points: `Limit` number input (0 to 99999) seeded from `pointsLimit`; a read-out of `myPoints` and `of <limit>` or `no limit`; button `Set Limit` calls `onSavePoints(limit)`; the note `0 means unlimited. Only the owner can change it, which is how both sides agree to a mismatch.`

Host: inputs enabled. Guest: inputs disabled, no save buttons, and the line `The host sets these.` at the top. A save that returns `null` closes the sheet; a string shows an alert in that block and the sheet stays. Save buttons are disabled while their save is pending. Input values clamp with `wholeNumberFrom` from `lib/format.ts`; an emptied field reads as its minimum.
The inputs are seeded from props once; they do not follow later snapshots while the player is typing.

## Tests (9): `NumbersSheet.test.tsx` (4), `TablePointsSheet.test.tsx` (4), `RulesProfileEditor.test.tsx` (1)

1. `test_01_numbers_sheet_title_and_the_editor_starts_open_for_the_host`
2. `test_02_numbers_sheet_for_a_guest_is_read_only_and_says_the_host_sets_these`: no save button; the string appears once.
3. `test_03_numbers_apply_success_closes_the_sheet`: apply the invented profile from `setupFixtures.ts` (import the file via the editor's `Save & Play Against This` after changing one input); `onApply` receives it; `onClose` called.
4. `test_04_numbers_apply_refusal_stays_open_and_shows_the_sentence_as_an_alert`
5. `test_05_table_sheet_host_saves_table_and_points_with_the_typed_numbers`
6. `test_06_table_sheet_guest_has_disabled_inputs_no_save_buttons_and_the_notice`
7. `test_07_table_sheet_refusal_shows_an_alert_and_stays_open`
8. `test_08_table_sheet_clamps_a_typed_width_to_the_limits`
9. `test_09_rules_editor_default_open_prop_opens_the_form` (in `RulesProfileEditor.test.tsx`, numbered 09 within that file's new additions; keep the file's other tests unchanged)

## Acceptance

Tests pass; the existing `RulesProfileEditor.test.tsx` tests pass unchanged; `tsc`, `eslint` clean; no number in the new files other than the clamp limits copied from `main.tsx`.
