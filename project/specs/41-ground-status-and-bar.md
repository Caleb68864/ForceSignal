# Spec 41 - Ground views report their game to the shell, and use the action bar (work packages 2.2 and 2.4, ground side)

Task: L41
Depends: 33, 35
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx

## Goal

The shell has to know three things about a ground game that only its view knows: that a game exists (and its handle), where it has got to (turn and phase, whether it is concluded), and the state of its live link. It learns them from an
optional callback, `onStatus`. And the ground views' sticky "what to do next" line must become the same bottom **action bar** Full Thrust gets, so the whole app has one bar. Behaviour of the views does not change.

## Read

- `project/specs/README.md`: "Binding names", `lib/screen.ts` (the `GroundStatus` type) and "Ground views (spec 41)"; "Action bar" in "The shell, in one page".
- `src/ForceSignal.Web/src/lib/screen.ts` (spec 33) and `components/ActionBar.tsx` (spec 35). If either does not exist yet, wait a minute and look again; do not write your own copy.
- `src/ForceSignal.Web/src/components/ground/GroundNextStep.tsx` (all), and where each view uses it (`StarGruntView.tsx` ~line 573, `DirtsideView.tsx` ~line 654), the `handle` / `game` state, `snapshot`, `link` (`useGroundLive`), and each view's `leave` function.
- `src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx` lines 1 to 70 (the mocking template for both views) and `GroundFeedbackBar.test.tsx` (what the bar tests assert).

## Allowed files

- `src/ForceSignal.Web/src/components/ground/GroundNextStep.tsx`, `StarGruntView.tsx`, `DirtsideView.tsx` (edit)
- `src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx` (new)
- The existing ground tests listed in Verify, **only** where an assertion is made false by the move to `ActionBar` and its intent is kept (the report names each).
- `project/specs/reports/41.md`

Must not change: `lib/groundNextStep.ts`, `lib/screen.ts`, `ActionBar.tsx`, `style.css`, `main.tsx`.

## Behaviour

1. **`onStatus`.** `StarGruntView` and `DirtsideView` take `props: { onStatus?: (status: GroundStatus | null) => void }`. Each calls it from a `useEffect` keyed on `[handle|game, snapshot, link]`:
   a `GroundStatus` (`system` `'stargrunt'` or `'dirtside'`, `handle`, `name` = `snapshot.name`, `joinCode` = `snapshot.joinCode ?? null`, `turnNumber`, `phase`, `concluded` = `Boolean(snapshot.concluded)`, `link`) when the view holds a handle **and** a loaded snapshot;
   `null` otherwise (no stored game, a game still loading, after Leave Game, after the server no longer has the game). Read the callback through a ref or `useEffectEvent` so a parent re-rendering with a new function does not re-run the effect.
   The effect's cleanup must **not** call `onStatus(null)` (unmounting the view when the player goes Home is not leaving the game).
2. **`GroundNextStep`** keeps its exported props (`step`, `action`, `notice`) and the exported `primaryWhen`, and renders `<ActionBar heading={step.heading} you={step.you} yourMove action={action ? { ...action, label: `Next: ${action.label}` } : null} notice={...} />`
   with `notice` mapped to `{ text, tone: isError ? 'error' : 'info', key: <a counter that changes when text or isError changes>, at: 0 }` and **no** `onDismiss` (so no dismiss button and no auto-dismiss, exactly as the ground notice behaved). It no longer calls `useStickyClearance` itself (the bar does).
   The resulting DOM keeps `section.next-step[aria-label="What to do next"]`, `.next-step-notice` with `role` alert or status, and the `Next: ...` button text.
3. Nothing else in either view changes.

## Tests (8) in `GroundShellStatus.test.tsx`

Copy the mock block and fixtures from `GroundEndAndCode.test.tsx` (mock `groundLive.ts` as `useGroundLive: () => link` where `link` is a variable the test can set, the two API modules, `localStorage` keys). Titles `test_NN_...`.

1. `test_01_stargrunt_reports_its_game_once_the_snapshot_loads`: `onStatus` last called with `{ system: 'stargrunt', handle, name: 'Hill 43', joinCode: null, turnNumber: 1, phase: 'Activating', concluded: false, link: 'offline' }`.
2. `test_02_dirtside_reports_its_game_once_the_snapshot_loads`
3. `test_03_no_stored_game_reports_null`
4. `test_04_a_concluded_game_reports_concluded_true`
5. `test_05_the_link_state_and_the_join_code_pass_through`: `link = 'live'`, `joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA'` in the snapshot.
6. `test_06_leaving_the_game_reports_null`: stub `window.confirm` true, click `Leave Game`, last call is `null`.
7. `test_07_unmounting_does_not_report_null`: after `unmount()` the last call is still the game's status.
8. `test_08_the_bar_is_the_action_bar`: with a game open, `screen.getByTestId('next-step')` has class `action-bar`, a `Next: ...` button exists where the step has a primary, and the notice `Reopened Hill 43.` has no dismiss button.

## Acceptance

Tests 01 to 08 exist and pass; every Verify file passes; the ground views still render with no `onStatus` prop; `tsc`, `eslint` clean.

## Not to do

- Do not add routes, headers, menus or a "Back to Home" control to the views; the shell does that.
- Do not change the leave confirmation text, the setup screens, or any rules text.
