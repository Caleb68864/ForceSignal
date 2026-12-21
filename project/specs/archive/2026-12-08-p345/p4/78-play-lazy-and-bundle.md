# Spec 78 - Keep the entry chunk small: lazy-load what play does not need at first paint (all work packages)

Task: L78
Depends: 77
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.play.test.tsx src/ForceSignal.Web/src/main.debrief.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx
Requires: project/specs/p4/reports/78.md

## Goal

The entry chunk is at its budget (146.6 of 147 kB gzip). The play and debrief screens are lazy chunks (specs 72 and 73).
Measure, and trim the entry if specs 72 to 77 pushed it up, by moving more of what the first paint does not need into
lazy chunks. Do not touch the budget script.

## Read

- `src/ForceSignal.Web/scripts/check-bundle-budget.mjs` (what it measures: the entry chunk and the sum of all lazy chunks, gzip; the entry must not contain Pixi or the animated map).
- `src/ForceSignal.Web/src/main.tsx` imports.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: imports and `lazy()` wrappers only)
- `project/specs/p4/reports/78.md`
- `src/ForceSignal.Web/dist/` is a build output: delete it when you are done (it is not tracked).

## Behaviour

1. From `src/ForceSignal.Web`: `npm run build` then `npm run check:bundle` (the runner does not run these; you do, with the shell). Copy the printed line into your report (before).
2. If the entry is over 147 kB, or within 0.5 kB of it, make the cheapest lazy cuts first, re-measuring after each, in this order: (a) `PlayMap` (`lazy(() => import('./components/map/PlayMap.tsx').then(...))`, wrapped where `playMapView` is built in a `Suspense` with a small fallback; the old workspace and the play branch both use it); (b) `ShipCard.tsx` exports that only the old setup card still needs, if they can move without a rewrite; (c) anything else the build's chunk list shows as a large module on the first paint. Stop as soon as the entry is under 147 kB with 0.3 kB to spare. Keep every Verify test passing (they find lazy content with `findBy...`; if one of them used `getBy...` for a newly lazy element, change that query to `findBy...` and report it).
3. The lazy total may exceed its budget (164 kB): do **not** work around that. Report the number; the owner's agent moves the budget.
4. If the entry is already comfortably under budget after step 1, change nothing in `main.tsx` and say so.
5. Delete `dist/`.

## Tests

No new numbered tests. Acceptance is the measured result plus passing Verify files.

## Acceptance

The report has the before and after bundle lines, what was made lazy, and the Verify summary. `tsc`, `eslint` clean.

## Not to do

Do not edit `check-bundle-budget.mjs`, `vite.config.ts` or `package.json`. Do not lazy-load anything the setup first paint needs in a way that breaks the e2e reload scroll restore (`phoneLayout.spec.ts`): leave the ground views as they are.
