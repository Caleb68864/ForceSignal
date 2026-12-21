# Spec 105 - Browser check: back closes a ground sheet (written, not run)

Task: L105
Depends: 104
Requires: src/ForceSignal.Web/e2e-ground/groundBack.spec.ts

## Goal

One Playwright spec against the real ground pair proves the phone's back button closes a ground sheet, a bad sub-route falls back, and a reload keeps the sheet. The queue only writes it; the owner's session runs it.

## Read

- `src/ForceSignal.Web/e2e-ground/openEngine.ts` (`openEngine`, `setUpStarGrunt`, `setUpDirtside`), `e2e-ground/stargrunt.spec.ts` and `dirtside.spec.ts` for the idioms, `e2e-ground/phoneLayout.spec.ts` for viewport settings.
- `project/specs/README-cleanup.md` (routes).

## Allowed files

- `src/ForceSignal.Web/e2e-ground/groundBack.spec.ts` (new)
- `project/specs/reports/105.md`

Must not change: any other e2e file (including `openEngine.ts`: if a helper is missing, write a local function in your spec).

## Behaviour

Viewport 390 by 844, touch on. Two tests (use `page.goBack()` for the phone's back button; assert with `expect(page).toHaveURL(...)` and `expect.poll`, never `waitForTimeout`):

1. `StarGrunt: back closes a sheet, a bad route falls back, a reload keeps the sheet`. Open StarGrunt through `openEngine`, click Start Game, then:
   - click Edit Forces: URL ends `#/setup/forces` and the dialog named Forces is visible;
   - `page.goBack()`: URL ends `#/setup`, the dialog is gone and the board (region named after the game) is visible, and the page is still the app (not Home);
   - open Edit Forces again and `page.reload()`: URL still `#/setup/forces`, the Forces dialog is visible;
   - set `location.hash = '#/setup/bogus'` with `page.evaluate`: the URL ends `#/setup` and the board shows;
   - `location.hash = '#/setup/tables'` (a Dirtside sheet): also ends `#/setup`.
2. `Dirtside: back closes the Die tables sheet`. Open Dirtside, Start Game, click Edit Die tables (the card button is named `Edit <card title>`; the card is titled "Die tables"), URL ends `#/setup/tables`, `goBack()` returns to `#/setup`, and Home is not shown.

## Acceptance

The file type-checks under `tsc` (the web project's `npm test` compiles `e2e-ground`) and lints. Say in the report: "written, not run".

## Not to do

No change to the playwright config or to other specs. No fixed sleeps.
