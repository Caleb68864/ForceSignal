# Spec 58 - Two-phone setup e2e (work package 3.6)

Task: L58
Depends: 55
Verify: src/ForceSignal.Web/src/components/setup/SetupScreen.test.tsx
Requires: src/ForceSignal.Web/e2e-ground/setupBoard.spec.ts

## Goal

A Playwright spec that walks two phones through the whole setup board against the real API, asserting that the primary action is on screen at every step and that the board is short. **You cannot run it here** (no browser, no servers). Write it carefully from reading the code; the owner's agent runs it and fixes what a real browser shows. Say so in the report ("written, not run").

## Read

- `src/ForceSignal.Web/e2e-ground/setupDoors.spec.ts` (two contexts at 390 x 844, helpers), `fullThrustSeed.ts` (`apiBase`, `inventedRules`), `phoneLayout.spec.ts`, `playwright.ground.config.ts` (ports come from `GROUND_API_PORT` and `GROUND_WEB_PORT`; the spec must not hard-code any).
- `scripts/two-player-smoke.py`: how the rules profile is loaded through the editor's own `Import JSON` control (`div[aria-label='Rules profile'] input[type=file]`, then the button `Save & Play Against This`) and how a ship is filled in (labels `Ship name`, `Position X`, `Position Y`, `Course`, `Range`).
- `src/ForceSignal.Web/src/components/setup/*.tsx` and `project/specs/README.md`'s text table (exact button names).

## Allowed files

- `src/ForceSignal.Web/e2e-ground/setupBoard.spec.ts` (new)
- `project/specs/reports/58.md`

## Behaviour

One test, `two phones walk the setup board from a new room to Start battle`, `test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })`, two browser contexts (host, guest). The rules profile is the invented one: write `inventedRules` (from `fullThrustSeed.ts`) as JSON to a temp file with `os.tmpdir()` and load it by import; never type or define rules numbers in this file.

Helpers inside the spec:
- `barAction(page, name)`: `page.getByLabel('What to do next').getByRole('button', { name, exact: true })`.
- `assertOnScreen(locator)`: `toBeVisible`, then `boundingBox()` with `y >= 0` and `y + height <= 844` (the control is inside the viewport **without scrolling**; do not call `scrollIntoView` or `scrollTo` anywhere in this spec).
- `assertHeaderOneRow(page)`: `[data-testid="app-header"]` height at most 64.
- `assertBoardShort(page)`: the `Setup board` region's top-to-last-card-bottom (`boundingBox` of the `.setup-screen` element, or `scrollHeight`) is at most `1.5 * 844`.

Steps (each followed by `assertHeaderOneRow` and, whenever a primary bar action exists, `assertOnScreen` of it):
1. Host: `/`, `Start a new game`, choose Full Thrust if asked, fill `Display name`, `Create Match`. The board shows; `assertBoardShort`. The bar says to enter the rules numbers first.
2. Host: board button `Enter numbers`; in the sheet import the profile file and press `Save & Play Against This`; the sheet closes; the rules card now reads Done (badge `Done`).
3. Guest: `/`, `Join with a room code`, fill `Display name`, fill `Room code` with the host's room chip text (read `.room-chip`), `Join Match`. The guest's rules card shows `Set by the host`; its `View numbers` sheet shows `The host sets these.` and closes with the back arrow button `Back to the board`.
4. Each phone: `Add ships`, `Add ship`, fill the ship in the four steps with invented numbers (name, thrust, hull, one weapon with a range that reaches, start positions that differ between the two ships), `Save ship` (the editor returns to `Your force`; the ship is listed), back to the board. Assert the force card says `1 ship`.
5. Guest: bar `Ready`, then `Not ready` appears; click `Not ready`; `Ready` is back. Guest edits the ship (`Edit your force`, `Edit`, change the name, `Save ship`). Guest `Ready` again.
6. Host: bar `Ready`; then `Start battle` appears with the lock line text `Start battle locks the rules numbers and the table.` visible in the bar; the guest has no `Start battle`. Host accepts the confirm dialog and clicks `Start battle`; both phones show `Order entry` in the bar.
7. A zero-number check: before step 6, the guest adds a second ship with hull 0 through the editor; the board shows a warning for it and **Start battle is still offered** to the host (D9). Then the guest removes that ship (`Remove`, accept the confirm) before the host starts.

Use role and label locators (the strings in the README text table), not CSS classes, except `.room-chip` and the two measuring elements.

## Verification (what the runner checks)

Only that `SetupScreen.test.tsx` still passes and the file exists. The spec itself is not run by the queue.

## Acceptance

File exists, type-checks under the web project's `tsc` (the e2e folder is part of it if `tsconfig.json` includes it; check), and `eslint` is clean. The report states plainly that it was not run and lists every selector that depends on markup you could not see in a browser.
