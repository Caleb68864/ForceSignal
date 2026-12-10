# Spec 132 - Whole-app tests wait for the real screen, not for any matching element

Task: L132
Depends: 121, 130
Verify: src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx
Requires: project/specs/reports/132.md

## Goal

`main.reopenSetup.test.tsx` failed in about 30% of single-file runs, a different test each time. Cause (measured by logging `useHashRoute`): `mount()` ends with an unscoped `await screen.findByRole('navigation', { name: 'Battle views' })`. While a stored session's snapshot is still loading, the old Match console workspace in `main.tsx` also rendered a `Battle views` nav, so the wait ended on the `setup` screen; the next step (open Menu) set the hash to `#/setup/menu`; when the snapshot arrived the screen became `play`, the shell replaced the hash with `#/play` and the menu sheet closed. Spec 111 removed that second nav; this spec removes the ambiguity from the tests so they cannot regress to it. `main.autoReveal.test.tsx` has the same wait (about line 81); `main.cardPhase.test.tsx` is on the owner's suspect list.

## Read

- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx` (`mount`), `main.autoReveal.test.tsx` (`open`), `main.cardPhase.test.tsx` (its mount helper and `afterEach`).
- `src/ForceSignal.Web/src/main.debrief.test.tsx` and `main.play.test.tsx`, which already wait with `findByLabelText('Battle views', { selector: 'nav.play-tabs' })`.

## Allowed files

- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx`, `src/ForceSignal.Web/src/main.autoReveal.test.tsx`, `src/ForceSignal.Web/src/main.cardPhase.test.tsx`
- `project/specs/reports/132.md`

Must not change: any other test, any source file.

## Behaviour

1. Replace each readiness wait that can be satisfied by a loading state with the one element only the target screen has: for the play screen `await screen.findByLabelText('Battle views', { selector: 'nav.play-tabs' })`; for the setup screen the existing `findByLabelText('Setup board')`. Search all three files for `findByRole('navigation'`, `findByTestId('next-step')`, and any other first wait that is also rendered while the snapshot is null (`next-step` is: the action bar shows before the snapshot), and fix each.
2. After the readiness wait, any step that depends on the screen being final (opening the menu, switching a tab) stays as it is.
3. Find any other place in these three files where a test acts right after a wait that a loading state can satisfy, and fix it the same way; list each in the report.
4. No assertion is removed, loosened or reordered in meaning; no timeout is raised; no retry is added; no `it.skip`.
5. Do **not** edit `afterEach` hygiene beyond what is needed: spec 130 added the central `cleanup()`.

## Acceptance

Run each of the three files alone 10 times in a row (ten separate commands per file, recorded as pass counts in the report); all 30 runs pass. The Verify files pass.

## Not to do

No change to the app, to `vitest.config.ts`, or to other test files.
