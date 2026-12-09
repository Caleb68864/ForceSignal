# Spec 83 - Saved ground numbers, kept by the player (work package 5.2)

Task: L83
Depends: none
Verify: src/ForceSignal.Web/src/lib/groundProfileStore.test.ts src/ForceSignal.Web/src/lib/groundProfileStore.contentPolicy.test.ts src/ForceSignal.Web/src/lib/libSurface.test.ts src/ForceSignal.Web/src/lib/contentPolicy.test.ts
Requires: src/ForceSignal.Web/src/lib/groundProfileStore.ts src/ForceSignal.Web/src/lib/groundProfileStore.test.ts src/ForceSignal.Web/src/lib/groundProfileStore.contentPolicy.test.ts

## Goal

Full Thrust lets a player save, load and forget named rules profiles. Do the same for the two ground engines, per engine, in `localStorage`. **Content policy:** the store holds
only what the player typed; it ships no profile, seeds none, and fills no gap. Also: turn a game snapshot's profile back into the form's draft, so the Numbers sheet opens showing what the game holds.

## Read

- `project/specs/README-p5.md`, "`lib/groundProfileStore.ts`" (names and signatures are binding), "Decisions".
- `src/ForceSignal.Web/src/lib/rulesProfile.ts` (`savedProfiles`, `saveProfile`, `deleteProfile`) and `rulesProfileStore.test.ts`: the Full Thrust store this mirrors (same care over junk in storage).
- `src/ForceSignal.Web/src/lib/starGruntProfile.ts` (`StarGruntProfileDraft`, `emptyStarGruntProfileDraft`, `toStarGruntProfileInput`), `src/ForceSignal.Web/src/lib/dirtsideProfile.ts` (`DirtsideProfileDraft`, `emptyProfileDraft`), `src/ForceSignal.Web/src/lib/chitPot.ts` (`ChitPotDraft`, `emptyChitPotDraft`), and the profile types in `src/ForceSignal.Web/src/types.ts` (`StarGruntRulesProfile`, `DirtsideRulesProfile`, `DirtsideChitPot`).
- `src/ForceSignal.Web/src/lib/contentPolicy.test.ts` (what "no seeded profile" means here; do not edit it).

## Allowed files

- `src/ForceSignal.Web/src/lib/groundProfileStore.ts`, `groundProfileStore.test.ts`, `groundProfileStore.contentPolicy.test.ts` (all new)
- `project/specs/reports/83.md`

Must not change: the draft modules, `contentPolicy.test.ts`, `constants.ts`.

## Behaviour

1. `listGroundProfiles`, `saveGroundProfile`, `forgetGroundProfile` as in the README. Names are trimmed, at most 60 characters (longer is cut), matched case-insensitively (saving "Hill" over "hill" replaces it, keeping the new spelling). A blank name or a store already holding `maxSavedGroundProfiles` entries (and no same name to replace) leaves the store unchanged and returns it. `savedAt` is `Date.now()`. The `values` are stored as given (JSON). Storage failures never throw; they return the list as it was.
2. `starGruntDraftFrom(values)`: returns a `StarGruntProfileDraft` built **starting from `emptyStarGruntProfileDraft()`**, copying only keys it knows whose values are strings (for `bandInches` and `rangeDice`, string-valued entries of a plain object). Anything else is dropped. A value that is not an object gives `null`.
3. `dirtsideNumbersFrom(values)`: the same discipline for `{ profile, chitPot }` (`emptyProfileDraft()`, `emptyChitPotDraft()`; `numericals` rows keep only string `colour`, `value`, `count`; `specials` string-valued entries). Not an object: `null`. A missing half stays at its empty draft.
4. `starGruntDraftFromProfile(profile)`: the draft that would reproduce `profile` (numbers become their decimal text; `bandWidths` fill `bandInches[String(qualityDie)]`; `rangeDice` fill `rangeDice[String(bandsOut)]` as the die's face count; `null`/absent numbers stay ''). `null`/`undefined` gives the empty draft. Round trip: `toStarGruntProfileInput(starGruntDraftFromProfile(p))` matches what produced `p` for a profile with every field present (check the real input shape in `starGruntProfile.ts`).
5. `dirtsideNumbersFromSnapshot(profile, chitPot)`: likewise (die rows, the three recovery/reach numbers, leadership range, `rungsLostUnderFire`, the firer walk when present; chit pot rows and specials). **If `chitPot.isBuiltInDefaultGuess` is true the chit pot draft stays empty**: the server's own guess is not something the player typed. A null/undefined input gives the empty draft. Where a number on the snapshot is the server's "not entered" spelling (zero for `areaDefenceReach` and the recovery numbers, per the comments in `types.ts`), keep it '' rather than '0'.

## Tests (12): `groundProfileStore.test.ts` (jsdom, clear storage in `beforeEach`) 01 to 10; `groundProfileStore.contentPolicy.test.ts` 11 and 12

1. `test_01_nothing_saved_lists_nothing` (both engines)
2. `test_02_save_then_list_keeps_exactly_what_was_typed`
3. `test_03_engines_do_not_share_a_store`
4. `test_04_same_name_replaces_ignoring_case`
5. `test_05_blank_name_and_a_full_store_change_nothing`
6. `test_06_forget_removes_one_and_leaves_the_rest`
7. `test_07_junk_entries_are_dropped_when_listing`
8. `test_08_stargrunt_draft_from_keeps_only_known_string_keys`
9. `test_09_dirtside_numbers_from_keeps_only_known_string_keys`
10. `test_10_a_stargrunt_snapshot_profile_round_trips_through_a_draft`
11. `test_11_a_new_browser_has_no_seeded_profile` (fresh storage, both engines: the list is empty; no key for either engine exists after reading)
12. `test_12_a_built_in_guess_chit_pot_is_never_turned_into_a_draft` and an empty snapshot gives drafts equal to the empty drafts (put the second check in the same test, or add it as a second `it` titled `test_12b_...`)

Invented values in tests are marked in a comment as invented, as elsewhere in this repo.

## Acceptance

Tests 01 to 12 pass; `libSurface.test.ts` and `contentPolicy.test.ts` pass unchanged; the store has no literal rules number or profile in it; `tsc`, `eslint` clean.
