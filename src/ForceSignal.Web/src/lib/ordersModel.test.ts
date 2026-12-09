import { describe, expect, it } from 'vitest';
import { createDraftOrder, formatTurnSequence } from './movement.ts';
import { editLockedDraft, markLocked } from './orderLock.ts';
import { orderRows, plottedProgress, plotSummary } from './ordersModel.ts';
import type { DraftOrder, OrderStatus, Ship } from '../types.ts';

// These fixture numbers are invented values used only to exercise the view model.
function ship(id: string, overrides: Partial<Ship> = {}): Ship {
  return {
    id, fleetId: 'fleet', name: `Ship ${id}`, className: 'Test hull', thrustRating: 0,
    currentVelocity: 0, currentCourse: 0, positionX: 0, positionY: 0, hullMax: 1,
    hullDamage: 0, armorMax: 1, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0,
    driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed: false,
    iconKey: 'escort', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0,
    fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 0,
    fighterReach: 0, repairableSystems: [], ...overrides,
  };
}

function draft(overrides: Partial<DraftOrder> = {}): DraftOrder {
  return { ...createDraftOrder(), ...overrides };
}

function status(shipId: string, isCommitted = false, isRevealed = false): OrderStatus {
  return { shipId, ownerParticipantId: 'player', isCommitted, isRevealed, verificationFailed: false };
}

describe('ordersModel', () => {
  it('test_01_no_draft_is_drift', () => {
    expect(plotSummary(undefined)).toBe('Drift');
    expect(plotSummary(draft({ velocityDelta: 0, turnSteps: 0, turnDirection: 'None', turnManeuvers: [] }))).toBe('Drift');
  });

  it('test_02_speed_only', () => {
    expect(plotSummary(draft({ velocityDelta: 2 }))).toContain('Speed +2');
    expect(plotSummary(draft({ velocityDelta: 2 }))).not.toContain('S1');
  });

  it('test_03_slowing_uses_a_hyphen', () => {
    expect(plotSummary(draft({ velocityDelta: -1 }))).toContain('Speed -1');
  });

  it('test_04_turn_only', () => {
    const oneTurn = draft({ turnSteps: 1, turnDirection: 'Starboard', turnManeuvers: [{ direction: 'Starboard', steps: 1 }] });
    expect(plotSummary(oneTurn)).toBe(formatTurnSequence(oneTurn));
    const maneuversOnly = draft({ turnSteps: 0, turnManeuvers: [{ direction: 'Port', steps: 1 }] });
    expect(plotSummary(maneuversOnly)).toBe(formatTurnSequence(maneuversOnly));
  });

  it('test_05_speed_and_turn_are_joined', () => {
    expect(plotSummary(draft({ velocityDelta: 2, turnSteps: 1, turnDirection: 'Starboard', turnManeuvers: [{ direction: 'Starboard', steps: 1 }] }))).toBe('Speed +2 · S1');
  });

  it('test_06_unplotted_row', () => {
    expect(orderRows([ship('a')], {}, [])[0]).toMatchObject({ state: 'unplotted', stateLabel: 'Not plotted' });
  });

  it('test_07_locked_changed_and_revealed_rows', () => {
    const original = draft();
    const locked = markLocked(original);
    const changed = editLockedDraft(locked, { velocityDelta: 1 }, 'new-invented-salt');
    const rows = orderRows([ship('a'), ship('b'), ship('c')], { a: changed, b: locked, c: draft() }, [status('a', true), status('b', true), status('c', true, true)]);
    expect(rows.map(({ state, stateLabel }) => ({ state, stateLabel }))).toEqual([
      { state: 'changed', stateLabel: 'Changed: lock again' },
      { state: 'locked', stateLabel: 'Locked' },
      { state: 'revealed', stateLabel: 'Revealed' },
    ]);
  });

  it('test_08_destroyed_ships_have_no_row', () => {
    expect(orderRows([ship('a', { isDestroyed: true })], {}, [])).toEqual([]);
  });

  it('test_09_progress_counts_plotted_and_locked', () => {
    const locked = markLocked(draft());
    expect(plottedProgress([ship('a'), ship('b'), ship('c')], { b: draft({ velocityDelta: 1 }), c: locked }, [status('c', true)])).toEqual({ plotted: 2, total: 3 });
  });

  it('test_10_progress_ignores_destroyed_ships', () => {
    expect(plottedProgress([ship('a', { isDestroyed: true }), ship('b')], {}, [])).toEqual({ plotted: 0, total: 1 });
  });
});
