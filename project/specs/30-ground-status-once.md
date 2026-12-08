# Spec 30 - Repair: ground game status shows once (52 web tests fail on a duplicate)

Task: L30
Depends: 24
Locks: web
Verify: src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground src/ForceSignal.Web/src/components/NextStepBanner.test.tsx

## Goal

Spec 24 put the last status or refusal inside the sticky next-step bar and kept an `aria-hidden` copy of the same text
in the game view's `ground-status` paragraph. Every older ground test that looks a message up by text
(`findByText('Reopened Ridge Line.')`, etc.) now finds two elements and fails: 52 failures across
`DirtsideAssault.test.tsx`, `DirtsideAssaultFocus.test.tsx` and two more ground test files (run the web suite to list
them).

Owner decision (made for this repair): the sticky bar is always in view, so the **game view drops its in-place copy**.
The message appears exactly once, in the bar, with `role="alert"` for a refusal and `role="status"` otherwise.

## Behaviour

- In `StarGruntView.tsx` and `DirtsideView.tsx` **game** views, remove the `aria-hidden` `ground-status` paragraph
  (`DirtsideView.tsx` ~line 709, `StarGruntView.tsx` ~line 599). The setup (no game yet) screens keep their own
  `aria-live` `ground-status` paragraph unchanged: there is no bar there.
- Every existing test that waited for a message by text passes again unchanged; do **not** edit those tests.
- Spec 24's own tests: if one asserts the in-place `aria-hidden` copy exists, change that one assertion to assert the
  game view has **no** `ground-status` paragraph and the bar has the text. Say which in the report.
- CSS used only by the removed paragraph may stay.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`, `DirtsideView.tsx`
- spec 24's test file(s) (only the assertion described above)
- `project/specs/reports/30.md`

## Tests

- T01 (add to spec 24's test file) both engines: after a refusal in the game view, `getAllByText(<refusal>)` has
  length 1 and it is inside the bar with `role="alert"`.

## Done when

The web vitest suite has no failures, and `python3 project/specs/run-tests.py` passes.
