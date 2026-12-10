## Result

partial. Fixed the two action bar assertions that still queried the old exact `Lock Fleet Orders` label. The whole web suite still has 37 failures in six legacy whole-app test files; they assert controls from the retired play workspace, so the remaining tests need the screen retargeting assigned to specs 74–76.

## Files

- `src/ForceSignal.Web/src/main.bar.test.tsx`
- `project/specs/p4/reports/integration-gate4-1.md`

## Tests

- Before fix: `python3 project/specs/run-tests.py src/ForceSignal.Web/src` — `Test Files 7 failed | 96 passed (103); Tests 39 failed | 963 passed (1002)`.
- Focused after fix: `python3 project/specs/run-tests.py src/ForceSignal.Web/src/main.bar.test.tsx` — `Test Files 1 passed (1); Tests 10 passed (10)`.
- Final whole web suite: `python3 project/specs/run-tests.py src/ForceSignal.Web/src` — `Test Files 6 failed | 97 passed (103); Tests 37 failed | 965 passed (1002)`. TypeScript and ESLint passed.
- `main.bar.test.tsx`: `test_07_in_order_entry_lock_is_primary_and_a_locked_player_gets_resume_plotting` and `test_09_the_sidebar_no_longer_repeats_the_next_move` pass after matching the new count-bearing label.
- Remaining failures:
  - `main.screens.test.tsx`: `test_04_the_screen_follows_the_server`.
  - `main.reopenSetup.test.tsx`: `test_02_a_guest_never_sees_it`, `test_03_it_disappears_once_any_ship_is_locked`, `test_09_edit_stats_is_offered_in_order_entry_on_turn_one_before_any_lock`, `test_10_edit_stats_is_gone_and_the_locked_note_shows_once_an_order_is_locked`, `test_11_an_open_editor_closes_when_the_first_order_is_locked`.
  - `main.removeShip.test.tsx`: `test_02_no_remove_button_appears_on_the_opponents_ship_or_after_setup`, `test_12_rename_and_remove_fleet_are_not_offered_outside_fleet_setup`.
  - `main.replot.test.tsx`: `test_02_after_resume_the_table_buttons_of_a_locked_ship_are_enabled`, `test_04_editing_a_locked_order_after_resume_changes_the_draft_without_an_error`, `test_05_a_changed_locked_ship_shows_changed_lock_again`, `test_06_lock_fleet_orders_posts_one_commit_for_the_changed_ship_with_the_new_salt_and_none_for_an_unchanged_one`, `test_07_after_the_relock_the_ship_reads_locked_again`, `test_09_editing_a_locked_order_in_the_reveal_phase_is_still_refused_with_the_old_sentence`, `test_10_editing_a_locked_order_while_plotting_is_closed_is_refused`, `test_11_a_never_locked_ship_still_plots_and_locks_exactly_as_before`, `test_12_the_helm_lock_button_relocks_a_changed_locked_ship`.
  - `main.cardPhase.test.tsx`: `test_01_entering_firing_on_my_turn_opens_the_fire_controls_without_a_click`, `test_02_the_first_armed_ship_with_a_target_is_focused`, `test_03_a_ship_with_no_target_on_the_map_is_skipped_for_focus`, `test_04_an_open_volley_on_my_ship_focuses_that_ship`, `test_05_when_all_my_ships_have_fired_the_focus_is_left_alone`, `test_06_a_tab_picked_during_my_turn_to_fire_is_not_overridden_by_the_next_snapshot_of_the_same_context`, `test_07_the_card_returns_to_helm_when_order_entry_opens`, `test_08_the_opponents_turn_to_fire_leaves_the_chosen_tab_alone`, `test_09_the_firing_turn_coming_back_to_me_applies_fire_again`, `test_10_a_reload_in_the_middle_of_my_firing_turn_lands_on_fire`, `test_11_a_wreck_still_opens_on_damage`, `test_12_fleet_setup_and_reveal_do_not_change_the_tab`.
  - `main.test.tsx`: `reports an opponent ship out of its own numbers, and drops order chatter once orders are done (playtest m2, m3)`, `says so when Max Accel clears the turns already plotted (playtest m12)`, `puts your own cards first, and offers Lock but not Reveal while orders are written (playtest m22, m23)`, `folds the per-ship snapshot rows in the battle record (playtest m15)`, `asks before locking a fleet with most ships unplotted (playtest p8)`, `offers Duplicate only while fleets are built, and repairs only between turns (second playtest pass)`, `puts the fleet orders table away once plotting is declared closed`, `marks a wreck out of action rather than awaiting orders`.

## Decisions

- Used a prefix regular expression for the action bar button so the test continues to identify and check the same lock action when its required plotted-count suffix is present. This preserves the assertion's intent and does not relax its count or uniqueness checks.
- The failure DOM shows the new Orders tab and Orders screen, with order rows instead of legacy ship cards. This is the intended Phase 4 layout; no production source defect was indicated by the failures.

## Needs from others

- Retarget the remaining tests listed above to the new Orders, Fire, Ships, and setup screens, keeping their existing behavior assertions. Their test files are owned by specs 74–76.

## Not verified

- Tests ran in jsdom with mocked API calls. No real browser or device behavior was verified.
