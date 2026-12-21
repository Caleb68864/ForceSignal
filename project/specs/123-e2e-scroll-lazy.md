# Spec 123 - Browser check: scroll restore waits for the lazy ground view (written, not run)

Task: L123
Depends: 121, 120
Requires: project/specs/reports/123.md

## Goal

Prove in a real browser that a reload still returns to the saved scroll position now that the ground views are lazy chunks, including when the chunk is slow.

## Read

- `src/ForceSignal.Web/e2e-ground/phoneLayout.spec.ts`: the test `a reload of a ground game comes back where the player was scrolled to (playtest p3)` (around line 110), and the top of the file for helpers and viewport.
- `src/ForceSignal.Web/src/components/ground/useScrollRestore.ts` (spec 120).

## Allowed files

- `src/ForceSignal.Web/e2e-ground/phoneLayout.spec.ts`
- `project/specs/reports/123.md`

Must not change: any other e2e file, the playwright config, source files.

## Behaviour

1. Keep the existing reload test passing unchanged in meaning (it now exercises the lazy chunk without help).
2. Add one test per engine (StarGrunt, then Dirtside; a `for` loop over the two names is fine) titled `a reload comes back to the scroll position even when the lazy ground view is slow`: set the game up as the existing test does and scroll to the foot of the page; then, before `page.reload()`, install `await page.route(/\/(StarGruntView|DirtsideView)[^/]*$/, async (route) => { await new Promise((resolve) => setTimeout(resolve, 1500)); await route.continue(); })` (the Vite dev server serves the lazy view as a module whose URL ends in the view's file name; if the first run shows the URL differs, match by `route.request().url().includes('StarGruntView')`). After the reload assert with `expect.poll(...)`, timeout 10 s, that `window.scrollY` is greater than 80 percent of the saved position, as the existing test does; and assert the route handler ran (`let delayed = 0` incremented inside it, `expect(delayed).toBeGreaterThan(0)`), so a pass cannot come from an un-delayed chunk.
3. No fixed sleeps in the test body other than the one inside the route handler.

## Acceptance

The file type-checks and lints under the web project's `npm test`. Report: "written, not run", and name the assumption about the chunk URL.

## Not to do

Do not change the existing assertions' thresholds. Do not touch source.
