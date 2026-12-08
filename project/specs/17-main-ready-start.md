# Spec 17 - In the page: Not ready, and the host's Start battle (work package 0.1, decision D1, UI half of 1.3)

Task: L17
Depends: 04, 15
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/lib/nextStep.test.ts
Requires: src/ForceSignal.Web/src/main.readyStart.test.tsx

## Goal

Spec 15 made `matchCommands` offer `unready`, `start`, `startBlocker`, `startSummary`. Show them. A player who is ready sees a
**Not ready** button (in the sticky banner as well as the sidebar, because the sidebar is thousands of pixels down on a phone);
the host, once everyone is ready, sees **Start battle** as the primary command, with a confirmation that says what starting
locks. Both post to routes that exist (`/participants/me/ready` with `isReady:false`; `/api/matches/{id}/start`, spec 04).

## Read

- `src/ForceSignal.Web/src/main.tsx`: `markReady` (~line 754), `bannerAction` (~line 1450), the sidebar "Match commands" block
  (~lines 1730-1795), `commandClass`, `run`, `applySnapshot`.
- `src/ForceSignal.Web/src/lib/nextStep.ts` (as changed by spec 15) and `lib/matchApi.ts` (`setReady`, `startMatch`).
- `src/ForceSignal.Web/src/components/NextStepBanner.tsx` (all of it).
- `src/ForceSignal.Web/src/main.test.tsx` lines 1-170 (the harness to copy) and its "next-step banner" tests (~lines 435-540).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: the ready/start handlers, `bannerAction`, the sidebar commands block)
- `src/ForceSignal.Web/src/components/NextStepBanner.tsx` (edit: an optional secondary action)
- `src/ForceSignal.Web/src/main.readyStart.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/17.md`

Must not change: `nextStep.ts`, `types.ts`, any other component, CSS.

## Behaviour

1. Replace `markReady` by `setReadyState(isReady: boolean)` calling `setReady(session.matchId, session.participantToken, isReady)` from
   `lib/matchApi.ts` and `applySnapshot` on the result. Add `startBattle()` calling `startMatch(session.matchId, session.participantToken)`
   and `applySnapshot`, then `setMessage('Battle started. Plot your first orders.')`.
2. `NextStepBanner` takes an optional `secondary?: BannerAction | null`, rendered after the primary action as
   `<button type="button" className="ghost next-step-action">`. Nothing else in the component changes.
3. `bannerAction` (the primary): `commands.ready === 'primary'` -> `Ready`; **new:** `commands.start === 'primary'` -> `Start battle`
   (click handler: `window.confirm(commands.startSummary)` first, then `run(startBattle)`; a cancelled confirm does nothing);
   then the existing lock/reveal/advance entries in the same order. `secondaryAction`: when `commands.unready` is set, `Not ready`
   (`run(() => setReadyState(false))`).
4. The sidebar block: where it shows `Ready ✓` (disabled) for `commands.ready === 'done'`, also show a `Not ready` ghost button when
   `commands.unready` is set. For the host show `Start battle` when `commands.start` is set: class from `commandClass(commands.start)`,
   disabled when `busy` or `commands.start === 'secondary'`, with `commands.startBlocker` in a `<small className="command-blocker">` beside it
   (the same element Ready's blocker uses) and the confirmation as in 3.
5. The old "Ready" behaviour is unchanged (pressing it posts `isReady:true`). A refusal from the server shows in the banner as an alert as
   it does today; nothing new to build.

Worked example (README 1 to 5): Blue (host) and Red in `FleetSetup`, one ship each, both ready: Blue's banner shows `Start battle`
(primary) and `Not ready`; Red's shows only `Not ready` and "Waiting for Blue to start the battle."; Blue taps Start battle -> confirm shown with the
summary text -> `POST /api/matches/m/start` with body `{ participantToken }` -> the pushed snapshot has phase `OrderEntry` and the banner moves on.

## Tests (12) in `main.readyStart.test.tsx` (copy the harness from `main.test.tsx` lines 1-168; titles `test_NN_...`)

Use a `FleetSetup` snapshot built with your own `snapshot()` builder: two participants (`Owner` and `Player`), a fleet and a ship each, a playable
rules profile (invented numbers), session as the host unless a test says guest.

1. `test_01_a_ready_player_sees_not_ready_in_the_banner_and_the_sidebar`.
2. `test_02_not_ready_posts_is_ready_false_with_the_participant_token_header`: path `/api/matches/<id>/participants/me/ready`, body `{ isReady: false }`.
3. `test_03_the_banner_says_you_are_ready_and_to_tap_not_ready`.
4. `test_04_not_ready_clears_the_button_after_the_new_snapshot_arrives` (post resolves with `isReady:false`; the button is gone and Ready shows).
5. `test_05_the_host_sees_start_battle_once_everyone_is_ready`.
6. `test_06_start_battle_asks_first_and_says_what_it_locks`: `window.confirm` spy called with text containing "ship profiles lock".
7. `test_07_a_confirmed_start_posts_to_the_start_route_and_applies_the_snapshot`.
8. `test_08_a_cancelled_start_posts_nothing`.
9. `test_09_a_guest_never_sees_start_battle_and_is_told_who_will_start`.
10. `test_10_a_blocked_start_is_disabled_and_names_the_blocker` (Red not ready -> "Waiting for Red to press Ready.").
11. `test_11_a_refused_start_shows_the_servers_sentence_as_an_alert` (post rejects with `ApiRequestError`).
12. `test_12_ready_still_posts_is_ready_true`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files all pass (any existing assertion you had to change is named in the report with why).
- `tsc` and `eslint` clean.

## Not to do

No change to `nextStep.ts`. No "Back to setup" button (spec 23). No CSS. Do not call `window.confirm` for Not ready.
