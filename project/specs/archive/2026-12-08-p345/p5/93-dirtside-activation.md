# Spec 93 - Dirtside: the activation screen, and Platoons / Numbers / Log as tabs (work package 5.4)

Task: L93
Depends: 92
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideActivation.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx src/ForceSignal.Web/src/lib/contentPolicy.test.ts
Requires: src/ForceSignal.Web/src/components/ground/DirtsideActivation.test.tsx

## Goal

The same change spec 92 made for StarGrunt, for Dirtside. Today the activated platoon's card holds the opportunity-fire group, the "waiting on" line, a card per element (move, stand down, sensors, intercept, recover, aim), the **Direct fire** form, then (infantry) the firefight panel and the assault panel. Make that: summary, an action picker, **one** form at a time with the refusal beside its submit; and **Platoons**, **Numbers** and **Log** as tabs.

## Read

- `project/specs/README-p5.md`; `reports/89.md`, `92.md` (follow its shape), `91.md`.
- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`: the `aria-label="Activation"` card to the end of the Direct fire form, then `Platoons`, `Add platoon`, `Battle log`; `src/ForceSignal.Web/src/components/ground/DirtsideAssaultPanel.tsx`, `DirtsideFirefightPanel.tsx`, `DirtsideNervePanel.tsx`, `DirtsideElementCards.tsx`.
- Tests: `DirtsideView.test.tsx`, `DirtsideAssault.test.tsx`, `DirtsideAssaultFocus.test.tsx` (what they find; the assault panel's focus behaviour).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`, `DirtsideAssaultPanel.tsx`, `DirtsideFirefightPanel.tsx`, `DirtsideNervePanel.tsx`, `DirtsideElementCards.tsx` (edit; only to accept a `refusal` prop and place it, and to move forms); `src/ForceSignal.Web/src/components/ground/DirtsideActivation.test.tsx` (new)
- Existing tests in Verify, only where an assertion is made false by the restructure and its intent is kept (the report names each).
- `project/specs/reports/93.md`

Must not change: `StarGruntView.tsx`, the new components, `lib/*`, `main.tsx`.

## Behaviour

Turn 1 and later, not concluded.

1. **Activation screen** for the activated platoon: `ActivationScreen` with a summary (side, kind, elements left of total, the "Waiting on: ..." / "Every element has said what it is doing." line, which stays visible whatever form is chosen). The opportunity-fire group, when `snapshot.opportunityWindow` is set, renders above the picker on every choice (it is an answer the table owes, not a form).
2. `choices`: `moves` (**Moves**: the element cards with move, stand down, sensors, intercept, recover, aim, the `Seen by` fieldset, and the `That move covers over half its movement` checkbox), `fire` (**Direct fire**: the form, its `Fire` button as the submit, `End Activation` and the `whyActivationCannotEnd` line in `extra`/`footer`), `firefight` (**Firefight**, only for `DismountedInfantry`), `assault` (**Assault**). Default `moves`; resets to `moves` when `activatingUnitId` changes. Exactly one form is mounted; shared inputs live in the existing `shot` state so switching keeps them.
3. **Refusal beside the submit**: a `refusal` string set by `fail()` while a form shows, cleared by `say()`, by switching form and when the activation changes; passed to the chosen form (the panels take an optional `refusal` prop and render it with `ActionForm`). The bar keeps its notice.
4. **Tabs** (`GroundTabs`, label `Game`): **Platoons** (cards by side as today, `PlatoonCard` with Activate / Edit / Remove), **Numbers** (the `This game's numbers` block, read-only), **Log** (`GroundLog`); Platoons is the default. `Add a platoon` stays inside the Forces sheet only (it is closed after turn 0 anyway).
5. Calls and labels of every control are unchanged.

## Tests (10) in `DirtsideActivation.test.tsx`

1. `test_01_an_activated_platoon_shows_the_activation_screen_and_the_waiting_line`
2. `test_02_moves_is_the_default_and_only_it_is_mounted` (no Direct fire fields)
3. `test_03_choosing_direct_fire_mounts_only_the_fire_form`
4. `test_04_firefight_is_offered_only_for_dismounted_infantry`
5. `test_05_choosing_assault_mounts_only_the_assault_panel`
6. `test_06_typed_fire_inputs_survive_switching_forms`
7. `test_07_a_refused_shot_shows_beside_the_fire_button_and_clears_on_switching`
8. `test_08_the_opportunity_fire_group_shows_on_every_choice_while_a_window_is_open`
9. `test_09_platoons_is_the_default_tab_and_only_the_active_tab_is_mounted`
10. `test_10_with_nobody_activated_there_is_no_activation_screen`

## Acceptance

Tests 01 to 10 exist and pass; every Verify file passes (changed old tests listed with reasons, none weakened); every API call a button makes is the same as before; `tsc`, `eslint` clean.

## Not to do

No menu, side, debrief or turn-0 change. No new rules text. No undo.
