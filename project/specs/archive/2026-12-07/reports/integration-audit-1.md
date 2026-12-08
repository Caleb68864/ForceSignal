# Integration audit 1

## Result

partial — the supplied web suite remains failing. The reported failures are duplicate-text queries caused by the ground status being rendered both in the sticky notice and the retained in-place line required by spec 24. No permitted source or test change preserves both copies and makes those legacy exact-text queries unique.

## Files

- `project/specs/reports/integration-audit-1.md`

## Tests

- Supplied full-suite result: web `Test Files 4 failed | 69 passed (73); Tests 52 failed | 672 passed (724)`. The supplied .NET output reports all listed projects passed.
- Diagnostic command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx` — started; the command exceeded the available 30-second execution window before producing a final summary. The visible failures begin with 6/8 failures in the first two files. No numbered tests apply to this integration repair.

## Decisions

- README and spec 24 control. Its game view must keep the status text in the existing in-place paragraph and show that same text inside the sticky bar; `aria-hidden` prevents duplicate announcements but does not prevent Testing Library text queries from matching both.
- The grounded locations are `GroundNextStep.tsx` and the game-view paragraphs in `StarGruntView.tsx` / `DirtsideView.tsx`; the supplied stack points to `GroundMultiDevice.test.tsx:154`.
- The failing legacy test files are not in the Allowed files of spec 24 or the later ground UI specs. Changing the product paragraph to hide or alter its text would violate spec 24. Therefore no code or test file was changed.

## Needs from others

- The owners of `GroundMultiDevice.test.tsx`, `DirtsideAssaultFocus.test.tsx`, and `DirtsideAssault.test.tsx` need to scope status lookups to `.next-step-notice` (or intentionally assert both copies) while retaining each message assertion. This is outside the permitted files for this integration repair.

## Not verified

- The targeted diagnostic did not finish, and no real-browser or assistive-technology behavior was tested. The supplied .NET output is in-process test evidence.
