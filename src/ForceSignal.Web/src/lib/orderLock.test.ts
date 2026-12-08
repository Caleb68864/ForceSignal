import { describe, expect, it } from 'vitest';
import type { DraftOrder } from '../types.ts';
import { changedSinceLock, editLockedDraft, markLocked, needsLock, orderToReveal } from './orderLock.ts';

const draft = (): DraftOrder => ({ velocityDelta: 2, turnSteps: 1, turnDirection: 'Port', turnManeuvers: [{ direction: 'Port', steps: 1 }], salt: 'a' });

describe('order lock', () => {
  it('test_08_markLocked_copies_the_order_and_salt_and_does_not_alias_the_maneuver_list', () => {
    const original = draft();
    const locked = markLocked(original);
    expect(locked.lockedAs).toEqual({ velocityDelta: 2, turnSteps: 1, turnDirection: 'Port', turnManeuvers: [{ direction: 'Port', steps: 1 }], salt: 'a' });
    expect(locked.lockedAs?.turnManeuvers).not.toBe(original.turnManeuvers);
  });
  it('test_09_orderToReveal_returns_what_was_locked_and_the_draft_when_nothing_was', () => {
    const original = markLocked(draft());
    const edited = editLockedDraft(original, { velocityDelta: 3 }, 'b');
    expect(orderToReveal(edited)).toMatchObject({
      velocityDelta: 2,
      turnSteps: 1,
      turnDirection: 'Port',
      turnManeuvers: [{ direction: 'Port', steps: 1 }],
      salt: 'a',
    });
    expect(orderToReveal(edited)).not.toHaveProperty('lockedAs');
    const unlockedDraft = draft();
    expect(orderToReveal(unlockedDraft)).toEqual(unlockedDraft);
    expect(orderToReveal(unlockedDraft)).not.toBe(unlockedDraft);
  });
  it('test_10_changedSinceLock_sees_each_field_the_salt_and_a_maneuver_change', () => {
    const locked = markLocked(draft());
    expect(changedSinceLock(locked)).toBe(false);
    for (const patch of [{ velocityDelta: 3 }, { turnSteps: 2 }, { turnDirection: 'Starboard' as const }, { salt: 'b' }, { turnManeuvers: [{ direction: 'Starboard' as const, steps: 1 }] }]) {
      expect(changedSinceLock({ ...locked, ...patch })).toBe(true);
    }
    expect(changedSinceLock(draft())).toBe(false);
  });
  it('test_11_editLockedDraft_changes_the_salt_and_keeps_lockedAs', () => {
    const locked = markLocked(draft());
    const edited = editLockedDraft(locked, { velocityDelta: 3 }, 'b');
    expect(edited).toMatchObject({ velocityDelta: 3, salt: 'b', lockedAs: locked.lockedAs });
    expect(edited.lockedAs).toBe(locked.lockedAs);
  });
  it('test_12_needsLock_is_true_for_a_new_plot_and_a_changed_lock_and_false_otherwise', () => {
    const locked = markLocked(draft());
    expect(needsLock(undefined, false)).toBe(false);
    expect(needsLock(draft(), false)).toBe(true);
    expect(needsLock(locked, true)).toBe(false);
    expect(needsLock(editLockedDraft(locked, { velocityDelta: 3 }, 'b'), true)).toBe(true);
  });
});
