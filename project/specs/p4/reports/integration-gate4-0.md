## Result

partial. The web test failures are stale whole-app assertions against the retired one-page ship-card workspace. The Phase 4 play screen is rendering its Orders view and bottom tabs as designed. No source defect was identified in the failure evidence, and retargeting these assertions requires the edits assigned to specs 74–76; those specs have not landed in this worktree. The .NET suite passed in the supplied gate output.

## Files

- `project/specs/p4/reports/integration-gate4-0.md`

## Tests

- Rerun command: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx` — `Test Files 7 failed | 5 passed (12); Tests 38 failed | 116 passed (154)`. `tsc --noEmit` and whole-project eslint completed successfully.
- The supplied full gate output reports `Test Files 7 failed | 96 passed (103); Tests 39 failed | 963 passed (1002)`; its .NET projects all passed.
- `main.bar.test.tsx`: `test_07_in_order_entry_lock_is_primary_and_a_locked_player_gets_resume_plotting`, `test_09_the_sidebar_no_longer_repeats_the_next_move` — stale label expectation for `Lock Fleet Orders` vs `Lock Fleet Orders (n of m plotted)`.
- `main.screens.test.tsx`: `test_04_the_screen_follows_the_server` — old play-screen control expectation.
- `main.reopenSetup.test.tsx`: `test_02_a_guest_never_sees_it`, `test_03_it_disappears_once_any_ship_is_locked`, `test_09_edit_stats_is_offered_in_order_entry_on_turn_one_before_any_lock`, `test_10_edit_stats_is_gone_and_the_locked_note_shows_once_an_order_is_locked`, `test_11_an_open_editor_closes_when_the_first_order_is_locked` — setup/profile controls expected in the retired workspace.
- `main.removeShip.test.tsx`: `test_02_no_remove_button_appears_on_the_opponents_ship_or_after_setup`, `test_12_rename_and_remove_fleet_are_not_offered_outside_fleet_setup` — old ship-card/fleet controls.
- `main.replot.test.tsx`: `test_02_after_resume_the_table_buttons_of_a_locked_ship_are_enabled`, `test_04_editing_a_locked_order_after_resume_changes_the_draft_without_an_error`, `test_05_a_changed_locked_ship_shows_changed_lock_again`, `test_06_lock_fleet_orders_posts_one_commit_for_the_changed_ship_with_the_new_salt_and_none_for_an_unchanged_one`, `test_07_after_the_relock_the_ship_reads_locked_again`, `test_09_editing_a_locked_order_in_the_reveal_phase_is_still_refused_with_the_old_sentence`, `test_10_editing_a_locked_order_while_plotting_is_closed_is_refused`, `test_11_a_never_locked_ship_still_plots_and_locks_exactly_as_before`, `test_12_the_helm_lock_button_relocks_a_changed_locked_ship` — old card/table route assumptions.
- `main.cardPhase.test.tsx`: `test_01_entering_firing_on_my_turn_opens_the_fire_controls_without_a_click`, `test_02_the_first_armed_ship_with_a_target_is_focused`, `test_03_a_ship_with_no_target_on_the_map_is_skipped_for_focus`, `test_04_an_open_volley_on_my_ship_focuses_that_ship`, `test_05_when_all_my_ships_have_fired_the_focus_is_left_alone`, `test_06_a_tab_picked_during_my_turn_to_fire_is_not_overridden_by_the_next_snapshot_of_the_same_context`, `test_07_the_card_returns_to_helm_when_order_entry_opens`, `test_08_the_opponents_turn_to_fire_leaves_the_chosen_tab_alone`, `test_09_the_firing_turn_coming_back_to_me_applies_fire_again`, `test_10_a_reload_in_the_middle_of_my_firing_turn_lands_on_fire`, `test_11_a_wreck_still_opens_on_damage`, `test_12_fleet_setup_and_reveal_do_not_change_the_tab` — old per-ship tabs and card focus selectors.
- `main.test.tsx`: `reports an opponent ship out of its own numbers, and drops order chatter once orders are done (playtest m2, m3)`, `says so when Max Accel clears the turns already plotted (playtest m12)`, `puts your own cards first, and offers Lock but not Reveal while orders are written (playtest m22, m23)`, `asks before locking a fleet with most ships unplotted (playtest p8)`, `offers Duplicate only while fleets are built, and repairs only between turns (second playtest pass)`, `puts the fleet orders table away once plotting is declared closed`, `marks a wreck out of action rather than awaiting orders` — legacy workspace controls and content expectations. The initial supplied output also listed `folds the per-ship snapshot rows in the battle record`; it did not fail in the rerun.

## Decisions

- The shared Phase 4 README identifies the new bottom tabs and play screens as the intended UI. Specs 74, 75, and 76 own the corresponding legacy test files and explicitly call for preserving test intent while retargeting queries. Those changes were not applied here because they are the queued spec work, not a production integration defect.
- The rerun yielded 38 failures, one fewer than the supplied full gate's 39. `folds the per-ship snapshot rows in the battle record` passed on rerun; the remaining discrepancies match the old-workspace query pattern.

## Needs from others

- Apply the test retargeting assigned to specs 74–76 in `main.test.tsx`, `main.replot.test.tsx`, `main.cardPhase.test.tsx`, `main.removeShip.test.tsx`, `main.reopenSetup.test.tsx`, `main.bar.test.tsx`, and `main.screens.test.tsx`. Keep each assertion's intent and use the new Orders/Fire/Ships screens and current labels.

## Not verified

- No browser or device run was performed. The component and whole-app evidence is from jsdom with mocked API calls.
