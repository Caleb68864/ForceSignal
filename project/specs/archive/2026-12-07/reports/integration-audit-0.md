# Integration repair 0

## Result

complete — corrected the stale StarGrunt assertion that caused the supplied web suite failure.

## Files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`
- `project/specs/reports/integration-audit-0.md`

## Tests

- Baseline command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`
- Baseline: `Test Files 1 failed (1); Tests 1 failed | 23 passed (24)`. The failing assertion expected `.ground-status` to be `aria-hidden="true"`.
- Final command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx`
- Final: `Test Files 1 passed (1); Tests 24 passed (24)`; `tsc --noEmit` and `eslint .` passed.
- `shows what the shot logged, not the refusal before it`: pass. Updated the stale accessibility assertion to check that the successful shot's notice in the sticky bar has `role="status"`.

## Decisions

- The actual code already follows Spec 24: the sticky `GroundNextStep` notice carries the live-region role, while its in-place status line is `aria-hidden`. The failing selector matched the separate setup paragraph, which Spec 24 explicitly leaves unchanged. I replaced that assertion with a check on the game view's sticky status notice, preserving the test's intent to verify the successful shot is announced as status.
- The real source location for the status notice is `StarGruntView.tsx`'s `GroundNextStep` use (around line 573), not the `.ground-status` setup paragraph (around line 523).

## Needs from others

none

## Not verified

- Component tests run in jsdom with mocked API calls. No real browser or screen-reader behavior was exercised.
- The .NET suite passed in the supplied run; it was not rerun because this repair only changes a web test assertion.
