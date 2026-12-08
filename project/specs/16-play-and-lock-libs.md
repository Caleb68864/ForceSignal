# Spec 16 - Two small libraries: when play has started, and what an order was when it was locked (decision D4, work package 0.2 logic)

Task: L16
Depends: 01
Verify: src/ForceSignal.Web/src/lib/playStarted.test.ts src/ForceSignal.Web/src/lib/orderLock.test.ts
Requires: src/ForceSignal.Web/src/lib/playStarted.ts src/ForceSignal.Web/src/lib/orderLock.ts src/ForceSignal.Web/src/lib/playStarted.test.ts src/ForceSignal.Web/src/lib/orderLock.test.ts

## Goal

Two pieces of pure logic that the page needs and that must be right before it is wired (specs 18 and 23).

1. **`lib/playStarted.ts`** (decision D4): when has "play started", so that ship profiles lock and setup can still be reopened?
   Answer: from the first locked order. It must agree with the server's `ProfilesLocked` (spec 09).
2. **`lib/orderLock.ts`** (work package 0.2): after Resume Plotting the player may change a locked ship's order and lock again.
   A commitment is a hash of the order plus a salt, and the reveal must send exactly what was locked. Today the page's
   working draft is also what gets revealed, which is why editing a locked order is forbidden (`updateDraft` refuses): an edited
   draft cannot be revealed. The fix is to remember what was locked (`DraftOrder.lockedAs`, added to `types.ts` by spec 01) and
   always reveal that.

## Read

- `src/ForceSignal.Web/src/types.ts`: `DraftOrder`, `LockedOrder` (spec 01), `MatchSnapshot` (`phase`, `turnNumber`,
  `orderStatuses`, `battleOver`), `TurnDirection`, `TurnManeuver`.
- `src/ForceSignal.Web/src/lib/movement.ts` (`createDraftOrder`, `toOrder`, `draftFor`) and `lib/orders.ts`.
- `src/ForceSignal.Web/src/lib/nextStep.test.ts` lines 1-46 (how a test builds a snapshot; copy the small builders).
- README "Binding names" (Web) and `project/specs/reference/PROPOSAL.md` WP 0.2.

## Allowed files

- `src/ForceSignal.Web/src/lib/playStarted.ts`, `playStarted.test.ts` (new)
- `src/ForceSignal.Web/src/lib/orderLock.ts`, `orderLock.test.ts` (new)
- `project/specs/reports/16.md`

Must not change: `types.ts`, `movement.ts`, `main.tsx`, anything else.

## Behaviour

`playStarted.ts`:

```ts
export function playHasStarted(snapshot: Pick<MatchSnapshot, 'phase' | 'turnNumber' | 'orderStatuses'> & { battleOver?: unknown }): boolean
export function shipProfilesLocked(snapshot: ...same): boolean   // returns playHasStarted(snapshot)
export function canReopenSetup(snapshot: ...same): boolean
```

`playHasStarted`: `false` when the phase is `FleetSetup`; `false` when the phase is `OrderEntry`, `turnNumber === 1` and no
`orderStatuses` entry has `isCommitted`; `true` otherwise (including any later phase, any later turn, and a finished battle).
`canReopenSetup`: `phase === 'OrderEntry' && !playHasStarted(snapshot) && !snapshot.battleOver`. The functions never read
participants or roles: who may press a button is the caller's business.

`orderLock.ts`, all pure and returning new objects:

```ts
export function markLocked(draft: DraftOrder): DraftOrder
export function orderToReveal(draft: DraftOrder): DraftOrder
export function changedSinceLock(draft: DraftOrder): boolean
export function editLockedDraft(draft: DraftOrder, patch: Partial<DraftOrder>, newSalt: string): DraftOrder
export function needsLock(draft: DraftOrder | undefined, isCommitted: boolean): boolean
```

- `markLocked(draft)`: `{ ...draft, lockedAs: { velocityDelta, turnSteps, turnDirection, turnManeuvers (copied), salt } }` from the
  draft's current fields. Called right after a commit succeeds.
- `orderToReveal(draft)`: when `lockedAs` exists, the draft's fields replaced by `lockedAs`'s (so `toOrder` and the salt read what
  was committed), without `lockedAs` itself; otherwise the draft unchanged.
- `changedSinceLock(draft)`: false without `lockedAs`; true when any of velocityDelta, turnSteps, turnDirection, the maneuvers
  (deep compare, treating missing as `[]`) or the salt differ from `lockedAs`.
- `editLockedDraft(draft, patch, newSalt)`: applies `patch`, sets `salt: newSalt`, keeps `lockedAs` as it was. (A new salt on every
  edit means the new commitment is not guessable from the old one; the caller passes `newId()`.)
- `needsLock(draft, isCommitted)`: `true` when `draft` exists and (`!isCommitted`, or `isCommitted` and `changedSinceLock(draft)`);
  `false` for no draft, and for a committed unchanged draft.

Worked example: draft `{ velocityDelta: 2, turnSteps: 1, turnDirection: 'Port', salt: 'a' }` locked -> `markLocked` adds
`lockedAs` with the same four values and salt `a`. The player changes velocityDelta to 3: `editLockedDraft(d, { velocityDelta: 3 }, 'b')`
-> `velocityDelta: 3, salt: 'b', lockedAs: { velocityDelta: 2, ..., salt: 'a' }`; `changedSinceLock` true; `needsLock(d, true)` true;
`orderToReveal(d)` gives velocityDelta 2 and salt `a` (so a reveal before the player locks again still verifies). After locking again,
`markLocked` makes `lockedAs` equal the new values and `needsLock(d, true)` is false.

## Tests (12)

`playStarted.test.ts`:

1. `test_01_fleet_setup_is_not_started`.
2. `test_02_order_entry_turn_one_with_nothing_locked_is_not_started`.
3. `test_03_the_first_locked_order_starts_play`.
4. `test_04_every_later_phase_and_turn_is_started` (OrdersLocked, Reveal, Movement, Firing, and OrderEntry turn 2 with nothing locked).
5. `test_05_a_finished_battle_is_started`.
6. `test_06_reopen_is_offered_only_in_order_entry_before_the_first_lock` (and not when `battleOver`).
7. `test_07_shipProfilesLocked_agrees_with_playHasStarted_for_every_phase_and_turn_one_or_two`.

`orderLock.test.ts`:

8. `test_08_markLocked_copies_the_order_and_salt_and_does_not_alias_the_maneuver_list`.
9. `test_09_orderToReveal_returns_what_was_locked_and_the_draft_when_nothing_was`.
10. `test_10_changedSinceLock_sees_each_field_the_salt_and_a_maneuver_change`.
11. `test_11_editLockedDraft_changes_the_salt_and_keeps_lockedAs`.
12. `test_12_needsLock_is_true_for_a_new_plot_and_a_changed_lock_and_false_otherwise`.

## Acceptance

- Tests 01 to 12 exist and pass; `tsc` and `eslint` clean.
- Both libs are pure: no import of React, `main.tsx` or storage.

## Not to do

Do not edit `types.ts` (spec 01 added the types). Do not wire anything into the page.
