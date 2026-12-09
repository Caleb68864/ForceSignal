# Spec 73 - In the app: the debrief screen and Play again (work package 4.5)

Task: L73
Depends: 72, 71
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.debrief.test.tsx
Requires: src/ForceSignal.Web/src/main.debrief.test.tsx

## Goal

When the screen is `debrief` (Full Thrust, `battleOver`), `App` renders `DebriefScreen` (lazy) instead of the old
workspace with `BattleOverPanel`. Play again works for both seats: the host creates the new room and moves into it;
the guest enters the new code and their fleets are re-added. The device records each ship's opening placement during
turn 1 so the new fleets start where the old ones did.

## Read

- `project/specs/p4/README.md`: decisions, "Binding names / lib/rematch.ts, Play components (DebriefScreenProps)".
- `src/ForceSignal.Web/src/lib/rematch.ts` (spec 63), `components/DebriefScreen.tsx` (spec 71).
- `src/ForceSignal.Web/src/main.tsx`: `createMatch`, `joinMatch`, `joinOrdinaryMatch`, `leaveSession` (the Home route out of a game: it confirms, then clears the session; read what exactly it does), `clearLocalMatchState`, `exportAfterAction`, `exportSnapshotBackup`, the old `BattleOverPanel` use, `possessive`.
- `src/ForceSignal.Web/src/main.screens.test.tsx` (harness; its test 03 covers `battleOver`).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit)
- `src/ForceSignal.Web/src/main.debrief.test.tsx` (new)
- `project/specs/p4/reports/73.md`

Must not change: any other test, components, `lib/*`, `style.css`, `e2e-ground/*`.

## Behaviour

1. `const DebriefScreen = lazy(() => import('./components/DebriefScreen.tsx').then((module) => ({ default: module.DebriefScreen })));`
2. **The debrief branch**, beside the play branch from spec 72: when `screen === 'debrief' && snapshot && session && !publicMode`, render `<div className="workspace debrief-workspace" ...><Suspense fallback={null}><DebriefScreen .../></Suspense></div>` instead of the old workspace. (In `publicMode` the old workspace/map path stays as it is.) Props: `snapshot`, `meId`, `isHost`, `onExportLog = () => exportAfterAction('md')`, `onSaveSnapshot = exportSnapshotBackup`, `onHome` = what `leaveSession` does **without** the `window.confirm` (the battle is over and the seat stays recoverable by code; say so in a comment), `rematch = { placementsKnown, busy, message: rematchMessage, onPlayAgain, onJoinRematch }`.
   `placementsKnown` is `rematchPlan(snapshot, session.participantId, readOpening(snapshot.matchId)).placementsKnown`, computed with the same call the buttons use.
3. **Host: `onPlayAgain`**: `run(async () => { ... })`: build `plan = rematchPlan(snapshot, session.participantId, readOpening(snapshot.matchId))`; `const { session: next, snapshot: nextSnapshot } = await createRematch(plan, displayName-of-this-seat, `${possessive(name)} Match`, { post })` (the display name is `me?.displayName ?? displayName`; `post` is the app's `post` from `lib/api.ts`). Then, as `createMatch` does after its request: `clearLocalMatchState(); setSession(next);` and `applySnapshot(nextSnapshot)` when not null; `setMessage(`Room ${next.joinCode} is ready for the rematch. Tell the other player to press Play again, then Join the new room.`)`. An error goes through the normal `run` error path.
4. **Guest: `onJoinRematch(code)`**: keep the plan in a ref (`rematchPlanRef`), then `run(() => joinMatch(code))`. In `joinOrdinaryMatch`, after the existing success lines (`clearLocalMatchState(); setSession(response); ...`), when the ref holds a plan: clear the ref first, then `const added = await addPlannedFleets(plan, response, { post }); if (added) applySnapshot(added);` and say `Joined room X and added your fleets.` via `setMessage`. If `joinOrdinaryMatch` fails or returns early (battle started) the ref is cleared too. No change to the join flow when the ref is empty.
5. **Opening capture**: an effect on `snapshot` (dependency: the snapshot object): `const opening = snapshot ? captureOpening(snapshot) : null; if (snapshot && opening) saveOpening(snapshot.matchId, opening);`. It runs for both seats and in public mode.
6. `rematchMessage` is a `useState<string | null>`; set it on failure of either path to the error's message (the `run` error path already reports an error toast; the message is only for the screen) and cleared when a rematch starts. Keep it small.
7. The old `BattleOverPanel` block stays in the old workspace for now (spec 77 deletes it).

## Tests (10) in `main.debrief.test.tsx`

Copy the harness from `main.screens.test.tsx`. Invented ships/numbers. The mocked `post` records `{ path, body }`.

1. `test_01_a_finished_battle_shows_the_debrief_not_the_old_panel`: `Battle over` section, the server message, the rulebook note; no tab bar; no `Fleet setup` text.
2. `test_02_export_and_snapshot_buttons_work`: `Export Battle Log` triggers a download (spy on the same function the old panel used), `Save Snapshot` the same.
3. `test_03_home_leaves_without_a_confirm`: `window.confirm` spy not called; the app is on Home afterwards and the session is cleared.
4. `test_04_host_play_again_creates_the_new_room_in_order`: the request paths in order (`/api/matches`, rules-profile, table, points-limit, fleets, ships), the app is now on the setup screen for the new code, and the message names the code.
5. `test_05_the_rematch_requests_carry_no_damage`: no posted body contains `hullDamage`, `armorDamage`, `driveDamage`, `fireControlDamage`, `weaponDamage`; weapons are posted with `ammoUsed` 0; ships come back at the opening placement recorded in turn 1.
6. `test_06_a_guest_joins_with_the_code_and_gets_their_fleets_back`: type the code, `Join the new room` -> `/api/matches/join` then the fleet and ship requests with the guest's token; the app is on setup.
7. `test_07_a_failed_join_adds_no_fleets`: join answers an error -> no fleet request is sent and the debrief stays.
8. `test_08_the_opening_is_recorded_in_turn_1_and_only_then`: after a turn-1 `OrderEntry` snapshot `localStorage` holds the opening for the match; a later `Movement` snapshot with moved ships does not change it.
9. `test_09_unknown_placements_are_said_on_the_debrief`: no recorded opening -> the warning line.
10. `test_10_a_failed_host_rematch_stays_on_the_debrief_with_the_error`

## Acceptance

Tests 01 to 10 pass; `main.play.test.tsx` still passes; `tsc`, `eslint` clean. List which other `main*.test.tsx` fail now (run once, do not fix).

## Not to do

No server change. Do not delete the old panel code (spec 77). Do not touch Phase 5 ground flows. Do not compute a winner.
