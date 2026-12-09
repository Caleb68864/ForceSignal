# Spec 92 - StarGrunt: the activation screen, and Roster / Numbers / Log as tabs (work package 5.4)

Task: L92
Depends: 91, 89
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntActivation.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntSetupBoard.test.tsx src/ForceSignal.Web/src/lib/contentPolicy.test.ts
Requires: src/ForceSignal.Web/src/components/ground/StarGruntActivation.test.tsx

## Goal

In play, the activated unit's controls today are three stacked cards (the action buttons, **Close assault**, **Fire**) above the whole roster, force transfer and log. Use spec 89's parts: while a unit is activated the screen shows that unit's summary, an **action picker**, and **one** action form at a time; the server's refusal appears **beside the submit button**. When nobody is activated, or between turns, **Roster**, **Numbers** and **Log** are tabs.

## Read

- `project/specs/README-p5.md`; `reports/89.md` (the parts), `reports/90.md` (how the view was restructured).
- `src/ForceSignal.Web/src/components/ground/ActivationScreen.tsx` (`ActivationScreen`, `ActionForm`), `GroundTabs.tsx`.
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`: from the line `is activated` to the roster section (the unit actions, `Close assault`, `FirePanel`), `run()`, `fail()`, `say()`, the roster by side, `Force transfer`, the `Log` card, the `Confidence test` card.
- `project/specs/reference/PROPOSAL.md`, Phase 5 table row 5.4.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx` (edit); `src/ForceSignal.Web/src/components/ground/StarGruntActivation.test.tsx` (new)
- Existing tests in Verify, only where an assertion is made false by the restructure and its intent is kept (the report names each).
- `project/specs/reports/92.md`

Must not change: `DirtsideView.tsx`, the new components, `lib/*`, `main.tsx`.

## Behaviour

Only turn 1 and later (`snapshot.turnNumber >= 1`) and not concluded; turn 0 and concluded pages are not touched here.

1. **Activation screen.** When `activating` exists, render `ActivationScreen` (name = the unit's name) in the place the three cards used to be. `summary`: the unit's side, level, `figuresAlive of fullStrength figures`, suppression markers, confidence, and the words `disorganised`, `in cover`, `leaves cover` when true (reuse the text `UnitCard` already shows; do not invent numbers). `choices`: `actions` (**Actions**), `fire` (**Fire**), `assault` (**Close assault**). Chosen state `activationForm` defaults to `actions` and resets to `actions` whenever `snapshot.activatingUnitId` changes.
2. **One form mounted.** `actions` mounts today's unarmed-action buttons, Move Leaves Cover toggle, Reaction Test, Reorganise, Rally buttons, Get Heads Up and End Activation (same labels, same calls). `fire` mounts `FirePanel` (its fields; its `Fire` button becomes the `ActionForm` submit). `assault` mounts the Close assault form (its fields; its first-step button is the submit, the further steps in `extra`). The other two forms are **not mounted**; inputs the player typed in a form that is switched away from are kept in the existing state (`shot`, `assault`), so switching back shows them.
3. **Refusal beside the submit.** A `refusal` string in the view is set by `fail()` while the activation screen shows a form, and cleared by `say()`, by choosing another form, and when the activation changes. The chosen form passes it to its `ActionForm`. The bar still shows the same notice as today (do not remove it).
4. **Tabs.** In play (turn >= 1, not concluded), under the activation screen (or alone when nobody is activated), render `GroundTabs` with `label="Game"`: **Roster** (side-grouped `UnitCard`s, unchanged, with their Activate / Confidence Test / Disorganised buttons), **Numbers** (the `This game's numbers` summary, read-only, and the Force transfer export buttons), **Log** (`GroundLog`). `Roster` is the default; the chosen tab is view state. The `Confidence test` card (Threat level) stays where it is, above the tabs, always mounted. The details block `This game's numbers` that sat under the bar moves into the Numbers tab (not rendered twice).
5. Everything the bar and the turn-controls row do is unchanged. Nothing is hidden by which side a phone plays (spec 94).

## Tests (10) in `StarGruntActivation.test.tsx`

Mock as `GroundShellStatus.test.tsx` does; build snapshots with one unit activated.

1. `test_01_an_activated_unit_shows_the_activation_screen_with_its_summary`
2. `test_02_actions_is_the_default_and_only_it_is_mounted` (no `Fire` panel fields, no assault fields)
3. `test_03_choosing_fire_mounts_only_the_fire_form`
4. `test_04_choosing_close_assault_mounts_only_the_assault_form`
5. `test_05_typed_fire_inputs_survive_switching_forms`
6. `test_06_a_refused_shot_shows_beside_the_fire_button` (alert is the sibling after `.ground-action-submit`)
7. `test_07_the_refusal_clears_on_switching_form_and_on_success`
8. `test_08_the_form_resets_to_actions_when_another_unit_is_activated`
9. `test_09_roster_is_the_default_tab_and_only_the_active_tab_is_mounted` (Numbers, Log switch; log lines only on Log)
10. `test_10_with_nobody_activated_there_is_no_activation_screen`

## Acceptance

Tests 01 to 10 exist and pass; every Verify file passes (changed old tests listed with reasons, none weakened); every API call a button makes is the same as before; `tsc`, `eslint` clean.

## Not to do

No menu, no side, no debrief, no change to turn 0, no new rules text, no undo.

## Retry notes (second attempt, written after the first attempt came back partial)

The first attempt left these undone; **all of them are required**, and the spec is not complete until the listed Verify files pass:

1. **Roster / Numbers / Log tabs** (behaviour 4) were not built at all. Build them with `GroundTabs`.
2. **Refusal beside the submit** (behaviour 3) failed `test_06` and `test_07`: the refusal must come from a view-level `refusal` state set in `fail()` and cleared in `say()`, form switches and activation changes, and be passed to the `ActionForm` of the chosen form. Keep the bar notice.
3. **Retarget the old tests.** Old tests in `StarGruntView.test.tsx` and `GroundFeedbackBar.test.tsx` that look for Fire fields, the assault fields or the unit-action buttons at first render now have to choose the form first (click the `Fire` or `Close assault` choice in the picker, or the default `Actions` for unit buttons), then do exactly what they did before. That is a retarget, not a weakening: keep every assertion; report each changed test with the reason. 17 tests failed at the end of the first attempt for this reason.
4. The tab content must not break old tests that read the roster: Roster is the default tab, so roster buttons are present at first render.
