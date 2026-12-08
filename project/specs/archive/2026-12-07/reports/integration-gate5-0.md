# Integration gate 5.0

## Result

partial — the reproduced web failures cannot be repaired within the permitted file ownership while preserving spec 24. No source or test files were changed. The full-suite excerpt reports 52 web failures; the focused reproduction below confirms the duplicate-text cause in `GroundMultiDevice.test.tsx`.

## Files

- `project/specs/reports/integration-gate5-0.md`

## Tests

- Diagnostic command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx`
- Baseline summary: not separately run before inspection; this diagnostic reproduced `Test Files 1 failed (1); Tests 6 failed | 2 passed (8)`. `tsc` and ESLint completed before Vitest.
- Final summary: no source edits were made and no final rerun was applicable.
- The supplied complete-suite .NET summary: all listed projects passed (1,840 tests total); no .NET failures were shown.
- The six failures in the focused web run are existing assertions in `GroundMultiDevice.test.tsx` that use `findByText` against duplicated status copy. Two tests passed.

## Decisions

- Spec 24 (`project/specs/24-ground-feedback-bar.md`) requires the game view to render the message in the sticky notice and retain the same text in the in-place paragraph with `aria-hidden="true"`. The DOM confirms both elements contain identical text. Testing Library's `findByText` still matches aria-hidden elements, so unscoped legacy queries throw “Found multiple elements”.
- Spec 24's Allowed files include its two ground view sources and its own focused tests, but not `GroundMultiDevice.test.tsx`. Changing the source to remove or alter the paragraph's text would violate spec 24's explicit behavior. The smallest compliant repair is for the owner of `GroundMultiDevice.test.tsx` to scope message queries to `.next-step-notice` (or otherwise assert the intended copy without weakening the checks).
- The supplied integration excerpt ends at `GroundMultiDevice.test.tsx:154`; the current focused reproduction confirms failures at earlier exact-text queries too, including `Joined Ridge Line.`. Thus the excerpt's failing query is one instance of the shared duplicate-text cause.

## Needs from others

- The owner of `GroundMultiDevice.test.tsx` must update its message queries to target `.next-step-notice` while preserving each assertion's intent. The other failing test files from the supplied aggregate need the same scoped-query adjustment if they use exact text for these messages.

## Not verified

- No real browser, screen reader, or device behavior was tested. The focused web test uses jsdom and mocked API calls. The supplied .NET evidence is in-process or in-memory as described by the runner.
