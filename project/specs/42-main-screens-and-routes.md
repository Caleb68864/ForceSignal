# Spec 42 - In the app: the screen function and the hash route (work package 2.2)

Task: L42
Depends: 32, 33, 41
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx
Requires: src/ForceSignal.Web/src/main.screens.test.tsx

## Goal

`App` learns which of the four screens it is on and keeps the URL hash in step. The first thing that uses it is **How to play**: it becomes a sheet at `#/<screen>/help`, so the browser's back button
closes it. Everything else on screen stays exactly as it is; the later specs hang the header, menu, Home and bar on this.

## Read

- `project/specs/README.md`: "The shell, in one page" (Screens, Routes) and "Shell state in `App`".
- `src/ForceSignal.Web/src/lib/screen.ts` and `lib/useHashRoute.ts` (specs 33), `lib/useMatchSession.ts` (spec 32), `components/ground/StarGruntView.tsx` / `DirtsideView.tsx` (`onStatus`, spec 41).
- `src/ForceSignal.Web/src/main.tsx`: `helpOpen` / `setHelpOpen` (the three uses: the topbar button, the "New here? How to play" link on the start screen, and the `HelpGuide` block at the top of the render), `gameMode`, and the two ground-view lines
  `{gameMode === 'stargrunt' ? <StarGruntView /> : null}`.
- `src/ForceSignal.Web/src/main.test.tsx` lines 1 to 170 (the harness to copy) and every test that clicks `How to play`.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit)
- `src/ForceSignal.Web/src/main.screens.test.tsx` (new)
- Existing `src/ForceSignal.Web/src/main*.test.tsx`: **only** an assertion your change makes false, intent kept; name each in the report.
- `project/specs/reports/42.md`

Must not change: `lib/*`, any component, `style.css`, `e2e-ground/*`.

## Behaviour

1. **Ground state in `App`.** Add `const [groundStatus, setGroundStatus] = useState<GroundStatus | null>(null)` and pass `onStatus={setGroundStatus}` to both ground views. When `gameMode` is `fullthrust` (or changes), the status is
   not meaningful: derive `groundSystem` as `gameMode === 'fullthrust' ? null : gameMode` and pass `groundStatus` to `screenFor` only when it belongs to that system (`groundStatus?.system === groundSystem`).
   (`gameMode` itself is replaced in spec 43; do not do that here.)
2. **The screen.** `const shell = { session, snapshot, groundSystem, groundStatus: matching }`; `const screen = screenFor(shell)`; `const route = useHashRoute(screen)`. Add `data-screen={screen}` to the `<main>` element. Nothing else on screen changes.
3. **Help is a sheet.** Delete the `helpOpen` state. `HelpGuide` renders when `route.sheet === 'help'`; its `onClose` is `route.closeSheet`; both "How to play" buttons call `route.openSheet('help')`. `currentStepId` is computed as before.
   (`openSheet('help')` is allowed on every screen, so the Home screen's start page and the game screens all work.)
4. Browser back from an open guide closes it; a hash for the wrong screen (for example `#/play/help` while on Home) is rewritten to the screen root by the hook.
5. Everything else, including every other `main*.test.tsx`, passes unchanged. If a test fails because the URL hash now exists, reset it in that test's `afterEach` (`window.history.replaceState(null, '', '/')`) and say so in the report; that is the only edit allowed to keep a test green.

## Tests (8) in `main.screens.test.tsx`

Copy the harness from `main.test.tsx` (lines 1 to about 168), including the SignalR mock and `session()` / `snapshot()` builders. Reset the hash in `afterEach`. Titles `test_NN_...`.

1. `test_01_with_no_session_the_app_is_on_home`: `document.querySelector('main')?.getAttribute('data-screen')` is `home`; `window.location.hash` is `#/home`.
2. `test_02_a_fleet_setup_match_is_the_setup_screen`: session in storage, snapshot phase `FleetSetup` -> `data-screen="setup"`, hash `#/setup`.
3. `test_03_an_active_phase_is_the_play_screen_and_battle_over_is_debrief`: `Firing` -> `play`; same snapshot with `battleOver: true` -> `debrief` (two mounts, or push a newer-version snapshot).
4. `test_04_the_screen_follows_the_server`: mount in `FleetSetup`, deliver a pushed snapshot in `OrderEntry` (the harness's `hub.notify`), `data-screen` becomes `play` and the hash `#/play`.
5. `test_05_how_to_play_opens_as_a_sheet_in_the_hash`: click `How to play` -> the guide dialog is on screen and the hash is `#/home/help`.
6. `test_06_the_browser_back_button_closes_the_guide`: after 5, `window.history.back()` -> the guide is gone, the hash is `#/home`.
7. `test_07_a_hash_for_another_screen_is_rewritten`: start with `#/play/help` on Home -> the guide is not shown and the hash is `#/home`.
8. `test_08_a_ground_game_reports_its_screen`: with a stored StarGrunt game handle and `gameMode` `stargrunt` in storage (mock `starGruntApi.ts` `readGame` to a turn-0 `NotStarted` snapshot and `readFeatures` to `{ starGrunt: true, dirtside: false }`; mock `groundLive.ts` as in
   `GroundEndAndCode.test.tsx`), `data-screen` is `setup`; with the same game at turn 2 `Activating`, `play`.

## Acceptance

Tests 01 to 08 exist and pass; all Verify files pass; `tsc`, `eslint` clean; `helpOpen` no longer exists in `main.tsx`.

## Not to do

- No header, menu, Home, bar or toggle change here. The old topbar stays.
- No new `window.location` use in `main.tsx` apart from what the hook needs (the existing `?join=` read stays where it is).
