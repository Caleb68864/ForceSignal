# Spec 01 - Keep keyboard focus when a Close assault stage removes the button that had it

Task: L01
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx

## Goal

The Dirtside Close assault panel (`DirtsideAssaultPanel.tsx`) is a switch on the assault's stage.
A keyboard or switch user presses Launch Assault, Stand, Fight Round, Resolve Aftermath or
Follow Through; the game answers; the stage changes; the button that had focus is removed from the
page. The browser then puts focus on `document.body`, so the next Tab starts at the top of the
document and the player has to tab all the way back down to the panel. `docs/roadmap.md`
(~line 2016, "Two parts of F24") records this as left open.

Fix it for this one panel: after a stage change, if focus has been lost to the page, put it on the
panel itself, so the next Tab goes to the first control of the new stage and a screen reader reads
"Close assault" (the panel's existing `aria-label`).

Nothing else changes: no wire change, no new CSS, no new copy, no rules numbers.

## Read

- `src/ForceSignal.Web/src/components/ground/DirtsideAssaultPanel.tsx` (all of it; ~330 lines)
- `src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx` lines 1-142 (the helpers
  you copy) and the tests at lines 143-296 (what must keep passing)
- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx` line ~1065, where the panel is mounted

## Allowed files

- `src/ForceSignal.Web/src/components/ground/DirtsideAssaultPanel.tsx` (edit)
- `src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx` (new)
- `project/specs/reports/01.md`

Must not change: every other file, in particular `DirtsideAssault.test.tsx`,
`DirtsideView.tsx`, `DirtsideView.test.tsx`, every `.css` file, `docs/roadmap.md`.

## Behaviour

The component has two return branches (no assault: the launch form; an assault: one block per
stage), and both return a root `<div className="card-module" aria-label="Close assault">`. React
keeps that root element alive across stage changes because it is the same type in the same
position. Give both roots the same `ref` and `tabIndex={-1}`.

Add one layout effect that runs when the *stage key* changes, where the stage key is
`assault ? assault.stage : 'none'`:

1. On the first render it does nothing (the panel never takes focus just by appearing).
2. When the stage key changes from what it was, look at `document.activeElement`. If it is `null`
   or `document.body` (focus was lost because the focused button was removed), call
   `.focus({ preventScroll: true })` on the panel root.
3. If focus is anywhere else (on a control outside the panel, or on a control that is still in
   the panel), leave it alone.
4. A change of round within the same stage (`AwaitingRound` round 1 to round 2) is not a stage
   change; the Fight Round button stays in place and keeps its own focus.

Verified approach (this exact shape was run against the tests below, all 8 pass; before the
change tests 01 to 05 fail with `activeElement` being `body`):

```tsx
import { useLayoutEffect, useRef, useState } from 'react';
// ...
const panelRef = useRef<HTMLDivElement>(null);
const stageKey = assault ? assault.stage : 'none';
const shownStage = useRef(stageKey);
useLayoutEffect(() => {
  if (shownStage.current === stageKey) {
    return;
  }
  shownStage.current = stageKey;
  const active = document.activeElement;
  if (active === null || active === document.body) {
    panelRef.current?.focus({ preventScroll: true });
  }
}, [stageKey]);
```

Place the hooks with the other hooks, above the `if (!assault)` early return (hooks must run in
the same order on every render). Add a short comment saying why (the stage change removes the
button that had focus, and the next Tab would restart at the top of the page).

## Tests (new file `DirtsideAssaultFocus.test.tsx`, 8 cases)

Build the file from `DirtsideAssault.test.tsx`: copy lines 1-132 (imports, `mocks`, `handle`,
`element`, `platoon`, `alpha`, `bravo`, `snapshotWith`, `assaultAt`) and the `open()` helper
(lines 136-141), and leave out `plainValidity`. Delete any import or helper your file does not
use (`waitFor` and `within` are not used here; tsc and eslint fail on unused imports).
Inside one `describe('Dirtside close assault, keyboard focus', ...)` with the same
`beforeEach` (clear `localStorage`, `mockReset` every mock) and `afterEach(cleanup)`, add:

```ts
const panel = () => screen.getByLabelText('Close assault');
const focusOn = (button: HTMLElement) => {
  button.focus();
  expect(document.activeElement).toBe(button);
  return button;
};
```

Pattern for tests 01 to 05: `open()` the starting snapshot, tick what the stage needs, `focusOn`
the stage's button, `fireEvent.click` it, `await screen.findByRole('button', { name: <next
stage's button> })`, then `expect(document.activeElement).toBe(panel())`.

| # | Title suffix | Start | Do | Mock resolves | Wait for | Expected |
|---|---|---|---|---|---|---|
| 01 | `launch_hands_focus_to_the_panel` | `snapshotWith()` (no assault) | tick `Tank 1` (`getByLabelText`), focus then click `Launch Assault` | `launchAssault` -> `snapshotWith({ assault: assaultAt('AwaitingDefender') })` | button `Stand` | focus on `panel()` |
| 02 | `stand_hands_focus_to_the_panel` | assault `AwaitingDefender` | tick `Gun 2`, focus then click `Stand` | `standAgainstAssault` -> assault `AwaitingRound` with `defenderElementIds: ['bravo-2']` | button `Fight Round 1` | focus on `panel()` |
| 03 | `fight_round_hands_focus_to_the_panel` | assault `AwaitingRound` | focus then click `Fight Round 1` | `fightAssaultRound` -> assault `AwaitingAftermath` | button `Resolve Aftermath` | focus on `panel()` |
| 04 | `aftermath_hands_focus_to_the_panel` | assault `AwaitingAftermath` | focus then click `Resolve Aftermath` | `resolveAssaultAftermath` -> assault `AwaitingFollowThrough` | button `Follow Through` | focus on `panel()` |
| 05 | `follow_through_hands_focus_to_the_panel` | assault `AwaitingFollowThrough` | focus then click `Follow Through` | `followThrough` -> `snapshotWith({ assault: null, canEndActivation: true, whyActivationCannotEnd: null })` | button `Launch Assault` | focus on `panel()` |
| 06 | `a_stage_that_does_not_change_keeps_focus_on_its_button` | assault `AwaitingRound` (round 1) | focus then click `Fight Round 1` | `fightAssaultRound` -> assault `AwaitingRound` with `round: 2` | button `Fight Round 2` | `document.activeElement` is that `Fight Round 2` button |
| 07 | `does_not_take_focus_when_the_screen_first_renders` | assault `AwaitingRound` | nothing | none | `open()` has finished | `document.activeElement` is `document.body` |
| 08 | `does_not_take_focus_from_a_control_outside_the_panel` | assault `AwaitingRound` | find the first enabled button outside the panel: `screen.getAllByRole('button').find((b) => !panel().contains(b) && !(b as HTMLButtonElement).disabled)`, assert it exists, `focusOn` it, then click `Fight Round 1` (a plain click, no focus on it) | `fightAssaultRound` -> assault `AwaitingAftermath` | button `Resolve Aftermath` | `document.activeElement` is still the outside button |

Test 06 and the "wait for" in 08 depend on React reusing the button element when only its text
changes; this was run and holds. If test 06 fails for you, record the failure in the report
and do not weaken the other tests.

## Acceptance

1. `DirtsideAssaultPanel.tsx` has the effect described, `ref` and `tabIndex={-1}` on both roots,
   and no other behavioural change (`git diff` of that file is about 15 added lines).
2. All 8 numbered tests exist, named `test_NN_...`, and pass.
3. Tests 01 to 05 really fail without the change. You cannot revert with git; prove it by
   temporarily commenting out the `.focus(...)` call, running the focused test file, noting the
   failing test ids in the report, and restoring the line. (Allowed: it is your own file.)
4. `DirtsideAssault.test.tsx` and `DirtsideView.test.tsx` still pass unchanged.
5. The report states that this is jsdom evidence only: no real browser, focus ring or screen
   reader was checked, and the visible focus outline on the panel (a browser default for a
   focused `tabIndex={-1}` element) has not been looked at.
