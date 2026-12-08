# Spec 23 - In the page: Back to setup before the first order, and the profile lock follows "play has started" (work package 1.11 UI, decision D4)

Task: L23
Depends: 01, 16
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/lib/playStarted.test.ts
Requires: src/ForceSignal.Web/src/main.reopenSetup.test.tsx

## Goal

Two things that go together (decision D4: "play starts" means the first locked order):

1. The host can send everyone back to fleet setup while it is turn 1, order entry, and nothing is locked: a **Back to setup** command, backed by
   `POST /api/matches/{id}/reopen-setup` (spec 09).
2. The ship-profile lock in the page (committed in `3a033b0`: `isEditing = snapshot.phase === 'FleetSetup' && editingShipId === ship.id`, and the Edit Stats
   button only in `FleetSetup`) is moved to the same rule the server now uses, through `lib/playStarted.ts` (spec 16), so the page and the server agree.

## Read

- `main.tsx`: the ship card's `card-actions` and `isEditing` (~lines 2029-2092, the lock lines from `3a033b0`: `git show 3a033b0 -- src/ForceSignal.Web/src/main.tsx`),
  the sidebar "Match commands" block (~lines 1730-1795, `commands.endBattle` for the pattern of a host-only confirmed command), `endBattle` (~line 1345),
  `run`, `setMessage`.
- `lib/playStarted.ts` (`shipProfilesLocked`, `canReopenSetup`) and `lib/nextStep.ts` (`MatchCommands.reopenSetup`, spec 15), `lib/matchApi.ts` (`reopenSetup`).
- Server, read only: `InMemoryMatchService.Reopen.cs` (spec 09): the preconditions and the sentence.
- `src/ForceSignal.Web/src/main.test.tsx`: tests that touch Edit Stats or "Profile locked during play", if any (search for them first).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: the lock condition in the card, the new command)
- `src/ForceSignal.Web/src/main.reopenSetup.test.tsx` (new)
- `src/ForceSignal.Web/src/main.test.tsx` (edit only an existing assertion your change makes false, keeping its intent)
- `project/specs/reports/23.md`

Must not change: `playStarted.ts`, `nextStep.ts`, CSS, server files.

## Behaviour

1. In the ship card, replace the three uses of `snapshot.phase === 'FleetSetup'` that implement the profile lock (`isEditing`, the Edit Stats button, the "Profile
   locked during play" note) by `!shipProfilesLocked(snapshot)`. **Duplicate stays under `snapshot.phase === 'FleetSetup'`** (adding ships is a setup action; the server does
   not gate it on the lock and this spec does not change that). The note reads `Profile locked: an order has been locked`.
2. If an editor is open when the lock begins (`editingShipId` set and `shipProfilesLocked(snapshot)` becomes true), the editor is hidden by the condition in 1, as
   today. Nothing else to do.
3. A command **Back to Setup** in the sidebar Match commands block, shown when `commands.reopenSetup` is true (host, `OrderEntry`, turn 1, nothing locked). A ghost button,
   `disabled={busy}`. Click: `window.confirm('Send everyone back to fleet setup? Everyone will need to press Ready again, and the host presses Start battle. You can do this until the first order is locked.')`,
   then `run(reopenSetupAction)` which calls `reopenSetup(session.matchId, session.participantToken)`, `applySnapshot`, and `setMessage('Back in fleet setup. Everyone needs to press Ready again.')`.
4. The banner is unchanged (its primary action does not include Back to Setup).
5. After the push, both phones are in `FleetSetup`: the ready flags are false, the setup workflow, Edit Stats and Remove (spec 21) appear by themselves.

Worked example (README 6): turn 1, `OrderEntry`, nothing locked. Blue (host) sees Back to Setup; Red does not. Blue confirms -> `POST /api/matches/m/reopen-setup` with `{ participantToken }`; the
snapshot arrives in `FleetSetup` with both `isReady` false. Red locks one ship -> on the next snapshot the button is gone from Blue's phone, and Edit Stats is gone from every card (the lock began at the
first locked order). In `OrderEntry` turn 1 before any lock, Edit Stats is **present**.

## Tests (12) in `main.reopenSetup.test.tsx` (copy the harness; titles `test_NN_...`)

1. `test_01_the_host_sees_back_to_setup_in_order_entry_on_turn_one_with_nothing_locked`.
2. `test_02_a_guest_never_sees_it`.
3. `test_03_it_disappears_once_any_ship_is_locked`.
4. `test_04_it_is_not_offered_on_turn_two_or_in_other_phases`.
5. `test_05_it_asks_first_and_a_no_posts_nothing`.
6. `test_06_a_confirmed_click_posts_to_the_reopen_route_with_the_token`.
7. `test_07_the_message_says_everyone_needs_to_press_ready_again`.
8. `test_08_a_refusal_shows_as_an_alert`.
9. `test_09_edit_stats_is_offered_in_order_entry_on_turn_one_before_any_lock`.
10. `test_10_edit_stats_is_gone_and_the_locked_note_shows_once_an_order_is_locked`.
11. `test_11_an_open_editor_closes_when_the_first_order_is_locked`.
12. `test_12_duplicate_is_still_offered_only_in_fleet_setup`.

## Acceptance

- Tests 01 to 12 exist and pass; the Verify files pass (changed existing assertions named in the report); `tsc` and `eslint` clean.
- The page's lock rule and `playStarted.ts` are the same function call (no second copy of the rule in `main.tsx`).

## Not to do

No server change. Do not let Back to Setup show to a guest. No new CSS. Do not change Duplicate's rule.
