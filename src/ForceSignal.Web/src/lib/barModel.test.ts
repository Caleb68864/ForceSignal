import { describe, expect, it } from 'vitest';
import { barModel, type BarModel } from './barModel.ts';
import type { MatchCommands } from './nextStep.ts';

const none: MatchCommands = {
  ready: null, unready: null, start: null, startBlocker: null, startLockLine: null, startSummary: null, reopenSetup: false,
  lock: null, reveal: null, advance: null, advanceWarning: null, readyBlocker: null, endBattle: false,
};

describe('barModel', () => {
  it('test_01_lock_label_with_a_count', () => {
    expect(barModel({ ...none, lock: 'primary' }, { phase: 'OrderEntry', ordersComplete: false, plotted: { plotted: 2, total: 3 } }).primary)
      .toEqual({ id: 'lock', label: 'Lock Fleet Orders (2 of 3 plotted)', blocked: false });
  });
  it('test_02_lock_label_without_a_count_is_unchanged', () => {
    expect(barModel({ ...none, lock: 'primary' }, { phase: 'OrderEntry', ordersComplete: false }).primary?.label).toBe('Lock Fleet Orders');
    expect(barModel({ ...none, lock: 'primary' }, { phase: 'OrderEntry', ordersComplete: false, plotted: { plotted: 0, total: 0 } }).primary?.label).toBe('Lock Fleet Orders');
  });
  it('test_03_resume_is_called_unlock_and_change', () => {
    expect(barModel({ ...none, lock: 'done' }, { phase: 'OrderEntry', ordersComplete: true }).secondary)
      .toEqual({ id: 'resume', label: 'Unlock and change', blocked: false });
  });
  it('test_01_ready_is_primary_when_it_can_be_pressed', () => {
    expect(barModel({ ...none, ready: 'primary' }, { phase: 'FleetSetup', ordersComplete: false })).toEqual({
      primary: { id: 'ready', label: 'Ready', blocked: false }, secondary: null, hint: null, menu: [],
    } satisfies BarModel);
  });

  it('test_02_a_blocked_ready_is_primary_blocked_with_its_reason', () => {
    expect(barModel({ ...none, ready: 'secondary', readyBlocker: 'Add a ship first.' }, { phase: 'FleetSetup', ordersComplete: false })).toEqual({
      primary: { id: 'ready', label: 'Ready', blocked: true }, secondary: null, hint: 'Add a ship first.', menu: [],
    });
  });

  it('test_03_a_ready_player_gets_not_ready_as_the_secondary', () => {
    expect(barModel({ ...none, ready: 'done', unready: 'secondary' }, { phase: 'FleetSetup', ordersComplete: false }).secondary).toEqual(
      { id: 'unready', label: 'Not ready', blocked: false },
    );
  });

  it('test_04_the_host_with_everyone_ready_gets_start_battle', () => {
    expect(barModel({ ...none, ready: 'done', unready: 'secondary', start: 'primary' }, { phase: 'FleetSetup', ordersComplete: false })).toMatchObject({
      primary: { id: 'start', label: 'Start battle', blocked: false },
      secondary: { id: 'unready', label: 'Not ready', blocked: false },
    });
  });

  it('test_05_a_blocked_start_is_blocked_with_the_blocker_as_the_hint', () => {
    expect(barModel({ ...none, start: 'secondary', startBlocker: 'Waiting for a player.', startLockLine: 'Start battle locks the rules numbers and the table. Ship profiles lock when the first order is locked.' }, { phase: 'FleetSetup', ordersComplete: false })).toMatchObject({
      primary: { id: 'start', label: 'Start battle', blocked: true }, hint: 'Waiting for a player.',
    });
  });

  it('test_21_a_primary_start_carries_the_lock_line_as_its_hint', () => {
    const line = 'Start battle locks the rules numbers and the table. Ship profiles lock when the first order is locked.';
    expect(barModel({ ...none, start: 'primary', startLockLine: line }, { phase: 'FleetSetup', ordersComplete: false })).toMatchObject({
      primary: { id: 'start', label: 'Start battle', blocked: false }, hint: line,
    });
  });

  it('test_22_a_blocked_start_keeps_its_blocker_not_the_lock_line', () => {
    expect(barModel({ ...none, start: 'secondary', startBlocker: 'Waiting for a player.', startLockLine: 'Lock line.' }, { phase: 'FleetSetup', ordersComplete: false }).hint).toBe('Waiting for a player.');
  });

  it('test_06_lock_reveal_and_advance_primaries', () => {
    const context = { phase: 'OrderEntry', ordersComplete: false };
    expect(barModel({ ...none, lock: 'primary' }, context).primary).toEqual({ id: 'lock', label: 'Lock Fleet Orders', blocked: false });
    expect(barModel({ ...none, reveal: 'primary' }, context).primary).toEqual({ id: 'reveal', label: 'Reveal Fleet Orders', blocked: false });
    expect(barModel({ ...none, advance: 'primary' }, context).primary).toEqual({ id: 'advance', label: 'Advance Turn', blocked: false });
  });

  it('test_07_a_locked_player_in_order_entry_can_resume_plotting', () => {
    expect(barModel({ ...none, lock: 'done' }, { phase: 'OrderEntry', ordersComplete: true })).toMatchObject({
      primary: null, secondary: { id: 'resume', label: 'Unlock and change', blocked: false },
    });
  });

  it('test_08_resume_is_not_offered_outside_order_entry_or_before_locking', () => {
    expect(barModel(none, { phase: 'Movement', ordersComplete: true }).secondary).toBeNull();
    expect(barModel(none, { phase: 'OrderEntry', ordersComplete: false }).secondary).toBeNull();
  });

  it('test_09_the_host_ending_firing_early_has_advance_in_the_menu_not_as_primary', () => {
    expect(barModel({ ...none, advance: 'secondary' }, { phase: 'Firing', ordersComplete: true })).toEqual({
      primary: null, secondary: null, hint: null, menu: [{ id: 'advance', label: 'Advance Turn', blocked: false }],
    });
  });

  it('test_10_a_guest_in_movement_has_nothing_to_press', () => {
    expect(barModel(none, { phase: 'Movement', ordersComplete: false })).toEqual({ primary: null, secondary: null, hint: null, menu: [] });
  });
});
