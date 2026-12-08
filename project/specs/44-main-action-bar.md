# Spec 44 - In the app: the action bar replaces the next-step banner (work package 2.4)

Task: L44
Depends: 43, 35, 36
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/lib/useMatchSession.test.tsx src/ForceSignal.Web/src/components/ActionBar.test.tsx
Requires: src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/components/ActionBar.tsx

## Goal

The Full Thrust page gets the bottom action bar. It carries **every command that is the next move**: Ready (and why it is blocked), Not ready, Start battle (and why it is blocked), Lock Fleet Orders, Resume Plotting, Reveal Fleet Orders, Advance Turn.
The sidebar stops repeating them. `NextStepBanner` is deleted. (The ground views already use `ActionBar`, spec 41.)

## Read

- `project/specs/README.md`: "Action bar" in "The shell, in one page", and the binding blocks for `ActionBar` and `lib/barModel.ts`.
- `components/ActionBar.tsx` (spec 35), `lib/barModel.ts` (spec 36), `lib/nextStep.ts` (`nextStep`, `matchCommands`: `NextStep` has `heading`, `you`, `waiting`, `yourMove`).
- `src/ForceSignal.Web/src/main.tsx`: `bannerAction` and the `<NextStepBanner ...>` element, the sidebar `side-actions` block (every button in it), `commandClass`, `lockIfMeant`, `setReadyState`, `startBattle`, `resumePlotting`, `revealOwnedOrders`, `advanceTurn`, and the import lines for `NextStepBanner`.
- `src/ForceSignal.Web/src/lib/useMatchSession.ts`: the import of the `Notice` types.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit), `src/ForceSignal.Web/src/lib/useMatchSession.ts` (edit: the one import line for `Notice` and `NoticeTone`, now from `../components/ActionBar.tsx`)
- `src/ForceSignal.Web/src/components/NextStepBanner.tsx` and `NextStepBanner.test.tsx` (**delete**; its two tests live on as tests 01 and 02 of `ActionBar.test.tsx`)
- `src/ForceSignal.Web/src/main.bar.test.tsx` (new)
- Existing `src/ForceSignal.Web/src/main*.test.tsx`: only assertions this change makes false, intent kept, each named in the report. Sidebar duplicates (`Ready ✓`, a second `Lock Fleet Orders`) are removed by design: a test that looked for the sidebar's copy now looks for the bar's.
- `project/specs/reports/44.md`

Must not change: `lib/nextStep.ts`, `lib/barModel.ts`, `components/ActionBar.tsx`, `style.css`, `e2e-ground/*`.

## Behaviour

1. **Bar.** Replace `<NextStepBanner ...>` by `<ActionBar>`, mounted under the same condition as the banner was (`groundSystem === null && session && !publicMode`):
   `heading` / `you` / `waiting` / `yourMove` from `nextStep(snapshot, session.participantId)` (all null/false when `snapshot` is null); `notice`, `onDismiss={dismissNotice}`; `const bar = barModel(commands, { phase: snapshot?.phase ?? '', ordersComplete: Boolean(me?.ordersComplete) })`;
   `action` and `secondary` map a `BarCommand` to `{ label, disabled: busy || blocked, onClick }` where `onClick` by `id` is exactly what today's handlers do:
   `ready` -> `run(() => setReadyState(true))`; `unready` -> `run(() => setReadyState(false))`; `start` -> `if (commands.startSummary && window.confirm(commands.startSummary)) run(startBattle)`;
   `lock` -> `lockIfMeant()`; `resume` -> `run(resumePlotting)`; `reveal` -> `run(revealOwnedOrders)`;
   `advance` -> `if (commands.advanceWarning && !window.confirm(commands.advanceWarning)) return; run(advanceTurn)`. `hint={bar.hint}`.
   Delete `bannerAction` and the old `secondary=` expression.
2. **Sidebar.** In the `side-actions` block delete exactly the buttons the bar now carries: the `Ready ✓` and `Ready` buttons and the Ready blocker, `Not ready`, `Start battle` and its blocker, `Lock Fleet Orders`, `Resume Plotting`, `Reveal Fleet Orders`, and `Advance Turn` **only when** `commands.advance === 'primary'`
   (render the sidebar's `Advance Turn` only when `commands.advance === 'secondary'`, i.e. the host ending firing early, with the same confirmation as before; spec 45 moves it into the menu). Keep End Battle, Back to Setup, Public Display, Print Cards, Save Snapshot, Leave Device Session. Remove `commandClass` if nothing uses it.
3. The notice no longer renders anywhere except the bar (the bar already was where it rendered).
4. `NextStepBanner.tsx` and its test are deleted; no import of either remains. `main.tsx` imports `Notice`-related names from `components/ActionBar.tsx`.

## Tests (10) in `main.bar.test.tsx`

Copy the harness from `main.test.tsx` (lines 1 to about 168) and the Full Thrust `FleetSetup` fixtures from `main.readyStart.test.tsx` (a two-player table with a ship each and invented rules). Reset hash and storage in hooks. Titles `test_NN_...`.

1. `test_01_the_bar_is_fixed_and_labelled`: `getByTestId('next-step')` has classes `next-step` and `action-bar`, `aria-label="What to do next"`.
2. `test_02_ready_is_the_primary_and_posts_ready_true`
3. `test_03_a_blocked_ready_is_disabled_and_says_why_inside_the_bar`: no ship -> `Add at least one ship first.` in a `.command-blocker` inside the bar; the `Ready` button is disabled.
4. `test_04_a_ready_player_gets_not_ready_as_the_secondary_and_it_posts_ready_false`
5. `test_05_the_host_gets_start_battle_when_everyone_is_ready_and_it_asks_first`: `window.confirm` spy called with the summary; start route posted after a yes, nothing after a no.
6. `test_06_a_blocked_start_is_disabled_and_names_the_blocker`: guest not ready -> disabled, the waiting sentence in the bar.
7. `test_07_in_order_entry_lock_is_primary_and_a_locked_player_gets_resume_plotting`
8. `test_08_reveal_is_primary_when_it_is_your_reveal`
9. `test_09_the_sidebar_no_longer_repeats_the_next_move`: in order entry exactly one `Lock Fleet Orders` button exists on the page; in setup exactly one `Ready`; End Battle and Save Snapshot are still in the sidebar.
10. `test_10_an_error_notice_is_an_alert_inside_the_bar_with_a_dismiss_button`: a refused action (`post` rejects with `ApiRequestError`) -> `getByRole('alert')` is inside the bar section; the dismiss button clears it.

## Acceptance

Tests 01 to 10 exist and pass; all Verify files pass; `NextStepBanner.tsx` and its test no longer exist; `tsc`, `eslint` clean; the report lists every existing assertion changed and why.

## Not to do

- Do not touch the header or topbar, the menu, or Home. No new CSS. No change to `nextStep.ts`.
