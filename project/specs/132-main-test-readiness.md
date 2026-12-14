# Spec 132 - Whole-app tests wait for the real screen, not for any matching element

Task: L132
Depends: 121, 130
Verify: src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx
Requires: project/specs/reports/132.md

## Goal

`main.reopenSetup.test.tsx` failed in about 30% of single-file runs, a different test each time. Cause (measured by logging `useHashRoute`): `mount()` ends with an unscoped `await screen.findByRole('navigation', { name: 'Battle views' })`. While a stored session's snapshot is still loading, the old Match console workspace in `main.tsx` also rendered a `Battle views` nav, so the wait ended on the `setup` screen; the next step (open Menu) set the hash to `#/setup/menu`; when the snapshot arrived the screen became `play`, the shell replaced the hash with `#/play` and the menu sheet closed. Spec 111 removed that second nav; this spec removes the ambiguity from the tests so they cannot regress to it. `main.autoReveal.test.tsx` has the same wait (about line 81); `main.cardPhase.test.tsx` is on the owner's suspect list.

A second, separate cause was measured in `main.shell.test.tsx` (`test_09_the_header_back_arrow_on_a_game_screen_asks_before_leaving` failed with `expected null to be truthy` on `document.querySelector('[data-screen="play"]')`, in about one run in three): `mountGame` ends with `await waitFor(() => expect(window.location.hash).toBe('#/play'))`. jsdom keeps `window.location.hash` between tests of one file, and the previous test left `#/play` behind, so the wait is satisfied at once, before the app has left its loading `setup` screen; the click then lands on the wrong screen. Spec 130 now resets the hash after every test, which removes the stale value; this spec makes the waits themselves unambiguous so they cannot pass on a leftover.

## Read

- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx` (`mount`), `main.autoReveal.test.tsx` (`open`), `main.cardPhase.test.tsx` (its mount helper and `afterEach`).
- `src/ForceSignal.Web/src/main.debrief.test.tsx` and `main.play.test.tsx`, which already wait with `findByLabelText('Battle views', { selector: 'nav.play-tabs' })`.

## Allowed files

- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx`, `src/ForceSignal.Web/src/main.autoReveal.test.tsx`, `src/ForceSignal.Web/src/main.cardPhase.test.tsx`, `src/ForceSignal.Web/src/main.shell.test.tsx`
- `project/specs/reports/132.md`

Must not change: any other test, any source file.

## Behaviour

0. In every test file named under Allowed files, wherever a helper waits for a route by `window.location.hash` alone (`mountGame` in `main.shell.test.tsx` is the known one; also search the other three), wait for the screen itself instead: `await waitFor(() => expect(document.querySelector('main[data-screen="play"]')).toBeTruthy())` (`setup` or `debrief` as the helper's phase says), keeping the hash assertion after it.
1. Replace each readiness wait that can be satisfied by a loading state with the one element only the target screen has: for the play screen `await screen.findByLabelText('Battle views', { selector: 'nav.play-tabs' })`; for the setup screen the existing `findByLabelText('Setup board')`. Search all three files for `findByRole('navigation'`, `findByTestId('next-step')`, and any other first wait that is also rendered while the snapshot is null (`next-step` is: the action bar shows before the snapshot), and fix each.
2. After the readiness wait, any step that depends on the screen being final (opening the menu, switching a tab) stays as it is.
3. Find any other place in these three files where a test acts right after a wait that a loading state can satisfy, and fix it the same way; list each in the report.
4. No assertion is removed, loosened or reordered in meaning; no timeout is raised; no retry is added; no `it.skip`.
5. Do **not** edit `afterEach` hygiene beyond what is needed: spec 130 added the central `cleanup()`.

## Acceptance

Run each of the four files alone 10 times in a row (ten separate commands per file, recorded as pass counts in the report); all 40 runs pass. The Verify files pass.

## Not to do

No change to the app, to `vitest.config.ts`, or to other test files.
