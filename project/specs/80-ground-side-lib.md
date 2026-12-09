# Spec 80 - The per-phone side preference, as a pure lib (work package 5.3)

Task: L80
Depends: none
Verify: src/ForceSignal.Web/src/lib/groundSide.test.ts src/ForceSignal.Web/src/lib/libSurface.test.ts
Requires: src/ForceSignal.Web/src/lib/groundSide.ts src/ForceSignal.Web/src/lib/groundSide.test.ts

## Goal

Owner decision D7: each phone keeps a client-side preference for which side it plays in a ground game ("blue", "red" or both). Nothing is sent to the
server. This spec writes the storage and the small pure functions the rest of Phase 5 uses. No UI.

## Read

- `project/specs/README-p5.md`, "Binding names", `lib/groundSide.ts`: the names, the key shape and the answers are binding.
- `src/ForceSignal.Web/src/lib/recentGames.ts` and `src/ForceSignal.Web/src/lib/api.ts` (`readStored`, `writeStorage`) for how this app guards `localStorage`; `lib/screen.ts` for `GroundSystem`.

## Allowed files

- `src/ForceSignal.Web/src/lib/groundSide.ts` (new), `src/ForceSignal.Web/src/lib/groundSide.test.ts` (new)
- `project/specs/reports/80.md`

Must not change: any other file.

## Behaviour

Exactly the signatures in the README. Stored value: JSON `{"kind":"both"}` or `{"kind":"side","side":"<name>"}` under `forcesignal.ground-side.<system>.<gameId>`.
Every storage call is wrapped so a throwing or missing `localStorage` degrades to "both" and never throws. `controlsSide` compares trimmed, case-insensitively; a null,
undefined or blank `side` (the step names nobody) is controlled by everyone. `sideWords({kind:'both'})` is `both sides`.

## Tests (9) in `groundSide.test.ts` (jsdom, clear `localStorage` in `beforeEach`)

1. `test_01_no_entry_reads_both`
2. `test_02_a_written_side_reads_back` (both systems; two game ids do not share an entry)
3. `test_03_a_side_not_in_the_game_reads_both` (stored "green", sides blue and red)
4. `test_04_junk_in_storage_reads_both` (not JSON, wrong kind, side not a string)
5. `test_05_forget_removes_the_entry`
6. `test_06_storage_that_throws_never_throws` (stub `Storage.prototype.getItem` and `setItem` to throw)
7. `test_07_controls_side_for_both_and_for_one`
8. `test_08_controls_side_ignores_case_and_spaces_and_a_side_nobody_named`
9. `test_09_side_words`

## Acceptance

Tests 01 to 09 pass; `libSurface.test.ts` passes (every export is used by the test or another file); `tsc`, `eslint` clean.

## Not to do

No React, no component, no change to `constants.ts`; no call to any API.
