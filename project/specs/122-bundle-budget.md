# Spec 122 - Move the bundle budget to the new measurement

Task: L122
Depends: 121
Requires: project/specs/reports/122.md

## Goal

Spec 121 moved the ground views out of the entry chunk. Record the saving in the budget so it cannot creep back.

## Read

- `src/ForceSignal.Web/scripts/check-bundle-budget.mjs` (the `budget` object and its comments).

## Allowed files

- `src/ForceSignal.Web/scripts/check-bundle-budget.mjs`
- `project/specs/reports/122.md`
- `src/ForceSignal.Web/dist/` is a build output: delete it when you are done (untracked).

## Steps

1. From `src/ForceSignal.Web`: `npm run build`, then `npm run check:bundle`. Copy the printed line into the report as "after". The "before" is `entry 137.3 / 147 kB gzip · lazy 195.3 / 196 kB gzip` (Phase 5, from the script's own comment).
2. Set `entryKb` to the next whole number **above** the measured entry (for 118.4 that is 119; for exactly 118.0 it is 119). Replace the old `entryKb` comment (the "145 until 2026-12-08 ... the budget moved instead" paragraph, which is now untrue) with one line: `// <new> (was 147): the ground views are lazy chunks since the post-redesign cleanup; the entry measured <kb> kB.`
3. If the measured lazy total is over 196, raise `lazyKb` to the next whole number above it and add a one-line reason on the `lazyKb` comment block (`// <new> (was 196): StarGrunt and Dirtside views moved here from the entry (about <n> kB gzip).`). If it is at or under 196, leave `lazyKb` and add no comment.
4. Re-run `npm run check:bundle`: it must pass. Delete `dist`.
5. Report: before and after lines, and the two budget numbers.

## Acceptance

`check:bundle` passes with the new numbers; the only diff to the script is the two numbers and their comments.

## Not to do

No other script or config change. Do not loosen `entryKb` beyond the rule above; if the entry did not shrink (121 not working), say so plainly and change nothing.
