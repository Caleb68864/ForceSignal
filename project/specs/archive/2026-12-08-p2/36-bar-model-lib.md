# Spec 36 - Which command goes in the action bar (work package 2.4, logic)

Task: L36
Depends: none
Verify: src/ForceSignal.Web/src/lib/barModel.test.ts
Requires: src/ForceSignal.Web/src/lib/barModel.ts src/ForceSignal.Web/src/lib/barModel.test.ts

## Goal

Today the page decides inline, in `main.tsx` (`bannerAction`, the Not ready secondary, and the sidebar's long list of buttons), which match command is the
one to press now. The action bar must carry every command that is "the next move", including the blocked states the sidebar shows (a disabled Ready with its
reason). Write that decision once, as a pure function over what `matchCommands` already returns. `nextStep.ts` is not changed.

## Read

- `project/specs/README.md`, binding block "`lib/barModel.ts`".
- `src/ForceSignal.Web/src/lib/nextStep.ts`: `MatchCommands`, `CommandState`, `matchCommands` and `commandsForPhase` (what each phase returns).
- `src/ForceSignal.Web/src/main.tsx`: `bannerAction` and `secondary=` on the banner (~lines 1566 to 1590 and 1666 to 1674), and the sidebar "Match commands" block (~lines 1842 to 1928).

## Allowed files

- `src/ForceSignal.Web/src/lib/barModel.ts`, `lib/barModel.test.ts` (new)
- `project/specs/reports/36.md`

## Behaviour (binding; the tests below are its worked examples)

`barModel(commands, { phase, ordersComplete })` returns `{ primary, secondary, hint, menu }`. A `BarCommand` is `{ id, label, blocked }`; `blocked` means the command is shown
but cannot be pressed, for a reason in `hint`.

**primary**, first match wins, in this order:

1. `commands.ready === 'primary'` -> `{ id: 'ready', label: 'Ready', blocked: false }`.
2. `commands.ready === 'secondary'` -> `{ id: 'ready', label: 'Ready', blocked: true }`, `hint = commands.readyBlocker`.
3. `commands.start === 'primary'` -> `{ id: 'start', label: 'Start battle', blocked: false }`.
4. `commands.start === 'secondary'` -> `{ id: 'start', label: 'Start battle', blocked: true }`, `hint = commands.startBlocker`.
5. `commands.lock === 'primary'` -> `{ id: 'lock', label: 'Lock Fleet Orders', blocked: false }`.
6. `commands.reveal === 'primary'` -> `{ id: 'reveal', label: 'Reveal Fleet Orders', blocked: false }`.
7. `commands.advance === 'primary'` -> `{ id: 'advance', label: 'Advance Turn', blocked: false }`.
8. otherwise `null` and `hint` null.

`hint` is set only by rules 2 and 4.

**secondary**: `commands.unready` set (any non-null state) -> `{ id: 'unready', label: 'Not ready', blocked: false }`; else `context.ordersComplete && context.phase === 'OrderEntry'` ->
`{ id: 'resume', label: 'Resume Plotting', blocked: false }`; else `null`.

**menu** (commands that are not the next move but must stay reachable): when `commands.advance === 'secondary'` -> `[{ id: 'advance', label: 'Advance Turn', blocked: false }]`; otherwise `[]`.
(End Battle, Back to Setup and the rest are not bar commands; the menu builds them from `commands.endBattle` and `commands.reopenSetup`.)

## Tests (10)

Build `MatchCommands` literals directly (a `none` constant with every field null/false, spread with overrides); no snapshots needed.

1. `test_01_ready_is_primary_when_it_can_be_pressed`
2. `test_02_a_blocked_ready_is_primary_blocked_with_its_reason`
3. `test_03_a_ready_player_gets_not_ready_as_the_secondary`: `ready: 'done', unready: 'secondary'`.
4. `test_04_the_host_with_everyone_ready_gets_start_battle`: `ready: 'done', unready: 'secondary', start: 'primary'` -> primary start, secondary Not ready.
5. `test_05_a_blocked_start_is_blocked_with_the_blocker_as_the_hint`
6. `test_06_lock_reveal_and_advance_primaries`: three cases.
7. `test_07_a_locked_player_in_order_entry_can_resume_plotting`: `lock: 'done'`, `ordersComplete: true`, phase `OrderEntry` -> primary null, secondary resume.
8. `test_08_resume_is_not_offered_outside_order_entry_or_before_locking`
9. `test_09_the_host_ending_firing_early_has_advance_in_the_menu_not_as_primary`: `advance: 'secondary'`.
10. `test_10_a_guest_in_movement_has_nothing_to_press`: all null -> `{ primary: null, secondary: null, hint: null, menu: [] }`.

## Acceptance

All ten tests exist and pass; `tsc` and `eslint` clean; no other file changed.
