# Spec 131 - The activation form resets during render, not in an effect

Task: L131
Depends: 102, 103
Verify: src/ForceSignal.Web/src/components/ground/GroundActivationReset.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideActivation.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntActivation.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundActivationReset.test.tsx

## Goal

A real race, found by running `DirtsideAssaultFocus.test.tsx` in full-suite runs (it failed with `Unable to find an accessible element with the role "button" and name "Resolve Aftermath"`; `DirtsideAssault.test.tsx` failed the same way). Both views reset the chosen activation form in a `useEffect` keyed on `snapshot?.activatingUnitId`:

```
useEffect(() => { ... if (current !== previousActivation.current) { previousActivation.current = current; setActivationForm('moves'); setRefusal(null); } }, [snapshot?.activatingUnitId]);
```

The effect runs after the render that shows a new activation. A player (or a test) who taps an action button as soon as the screen appears can tap before the effect has run; React then runs the effect first and its `setActivationForm('moves')` overwrites the tap. Under load the window is wide enough to hit. Derive the reset during render, which has no such window; `components/play/PlayScreen.tsx` already does this (`selection` state keyed by the phase).

## Read

- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`: `previousActivation`, the effect above, `activationForm`, `refusal`, `onChoose={(id) => { setActivationForm(id); setRefusal(null); }}`.
- `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx`: `previousActivator`, its effect (search `setActivationForm('actions')`), `activationForm`.
- `src/ForceSignal.Web/src/components/play/PlayScreen.tsx` (the pattern: `useState({ key, tab })`, read `selection.key === key ? selection.tab : fallback`, and `if (selection.key !== key) setSelection(...)` during render).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`, `src/ForceSignal.Web/src/components/ground/StarGruntView.tsx` (the reset only)
- `src/ForceSignal.Web/src/components/ground/GroundActivationReset.test.tsx` (new)
- `project/specs/reports/131.md`

Must not change: anything else in the two views, existing tests.

## Behaviour

1. In each view replace the `activationForm` / `refusal` state plus the effect with state that carries the unit it belongs to, for example `const [activation, setActivation] = useState({ unitId: null as string | null, form: 'moves', refusal: null as string | null })`, and compute during render: if `activation.unitId !== (snapshot?.activatingUnitId ?? null)` then `setActivation({ unitId: current, form: 'moves', refusal: null })` (React supports setting state during render for the same component) and use the reset values for this render. Keep the names `activationForm` and `refusal` as derived constants so the rest of each file is untouched; the setters become small functions (`setActivationForm(id)` and `setRefusal(x)` writing into the object for the current unit). StarGrunt's default form is `'actions'`, Dirtside's is `'moves'`.
2. Behaviour is otherwise identical: a new activating unit shows the default form and no refusal; a choice made on the current unit sticks until the unit changes; a refusal clears when the form changes (as the existing `onChoose` does).
3. No effect remains for this reset. Run `npx prettier --write` on the files you changed.

## Tests (6) in `GroundActivationReset.test.tsx`

Mock as `DirtsideAssaultFocus.test.tsx` and `StarGruntActivation.test.tsx` do (one `describe` per engine).

1. `test_01_dirtside_a_choice_made_right_after_the_activation_appears_sticks` (render with an activating unit; the moment `Reopened` text is found, click the Assault button; the assault panel is on screen immediately, with no `await` between the click and the assertion)
2. `test_02_dirtside_a_new_activating_unit_resets_to_moves` (refresh to a snapshot with another `activatingUnitId`; the Moves form is shown)
3. `test_03_dirtside_a_refusal_clears_when_the_unit_changes`
4. `test_04_stargrunt_a_choice_made_right_after_the_activation_appears_sticks`
5. `test_05_stargrunt_a_new_activating_unit_resets_to_actions`
6. `test_06_neither_view_resets_the_form_when_the_same_unit_stays_active_across_a_refresh`

## Acceptance

Tests 01 to 06 pass; every Verify file passes unchanged; `tsc`, `eslint` clean (the `react-hooks` lint rules may flag setting state during render; the PlayScreen pattern passes them, copy its shape); prettier-clean. Run `DirtsideAssaultFocus.test.tsx` and `DirtsideAssault.test.tsx` 5 times in a row (separate commands) and report that all 5 passed.

## Not to do

No `useEffect` plus ref replacement, no timer, no `act` workaround, no test change to the old files.
