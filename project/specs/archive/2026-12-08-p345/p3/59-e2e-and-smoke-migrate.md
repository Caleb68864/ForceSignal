# Spec 59 - Move the existing e2e specs and smoke scripts onto the setup board (work package 3.6)

Task: L59
Depends: 55
Verify: src/ForceSignal.Web/src/components/setup/SetupScreen.test.tsx
Requires: project/specs/reports/55.md

## Goal

Playwright specs and the two Python smoke scripts that drive Full Thrust setup through the old one-page controls (`Add Ship`, the folded shipyard, `Edit numbers` in the sidebar, the rules editor, `Set Table`) will fail against the new board. Update them to the new flow. **You cannot run them here.** Say so in the report ("edited, not run").

## Read

- `project/specs/README.md` (text table of exact control names; the route table), the new components under `src/ForceSignal.Web/src/components/setup/`.
- Find every affected file: grep `src/ForceSignal.Web/e2e-ground/*.ts`, `scripts/two-player-smoke.py` and `scripts/web-smoke.py` for `Add Ship`, `Add ship`, `setup-shipyard`, `Edit numbers`, `Rules profile`, `Set Table`, `Set Limit`, `Fleet setup`, `Edit Stats`, `Ship name`. Known: `e2e-ground/phoneLayout.spec.ts` (the test "Full Thrust folds the shipyard away once there is a fleet"), `e2e-ground/setupDoors.spec.ts` (only if it touches removed controls; it mostly uses the bar, which is unchanged), `scripts/two-player-smoke.py` (`add_ship`, `set_rules_profile`, waits for `button:has-text('Add Ship')`), `scripts/web-smoke.py`.

## Allowed files

- `src/ForceSignal.Web/e2e-ground/*.spec.ts` and `e2e-ground/openEngine.ts`, **except** `setupBoard.spec.ts` (spec 58 owns it)
- `scripts/two-player-smoke.py`, `scripts/web-smoke.py`
- `project/specs/reports/59.md`

Not allowed: `e2e-ground/fullThrustSeed.ts` (it seeds through the API and does not use the UI), any source file.

## Behaviour

- `phoneLayout.spec.ts`: replace the folded-shipyard test with an assertion of its intent on the board: at 390 x 844 the bar's `Ready` is inside the viewport, the setup board is at most 1.5 viewports tall, and the old dense controls are absent (`details.setup-shipyard` count 0). Keep the other tests in the file unchanged.
- `two-player-smoke.py`: `set_rules_profile` opens the Numbers sheet first (`Enter numbers`; the editor is open already) and returns to the board after `Save & Play Against This` (click the sheet's `Back to the board` if it did not close itself); `add_ship` goes `Add ships` -> `Add ship` -> fills the same labels, moving through the steps (`Next` x3) or using the step buttons -> `Save ship` -> `Back to the board`/close. The waits for `button:has-text('Add Ship')` become waits for the board (`[aria-label='Setup board']`). Everything after Ready is unchanged. `web-smoke.py` likewise.
- Any spec that waits for text only the old setup showed (`Fleet setup workflow`, `Add your first ship`) waits for the board instead. Specs that seed through `openSeededMatch` and start in Order entry are unaffected: do not touch them.
- Port numbers: do not hard-code any; keep the existing `GROUND_API_PORT` / `WEB` handling of each file.

## Verification

Only that `SetupScreen.test.tsx` passes and `tsc` and `eslint` are clean over the web project (e2e files are type-checked if the project includes them) and `python3 -m py_compile` accepts both scripts (run it with `PYTHONDONTWRITEBYTECODE=1`, writing to no tracked path).

## Acceptance

Every control name used in the edited files exists in the new UI (check each against the components); the report lists every edit and every selector you could not confirm in a browser.
