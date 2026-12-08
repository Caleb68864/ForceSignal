import { describe, expect, it } from 'vitest';
import type { MatchSnapshot, OrderStatus } from '../types.ts';
import { canReopenSetup, playHasStarted, shipProfilesLocked } from './playStarted.ts';

function snapshot(phase: string, turnNumber = 1, orderStatuses: OrderStatus[] = [], battleOver?: unknown) {
  return { phase, turnNumber, orderStatuses, battleOver } as Pick<MatchSnapshot, 'phase' | 'turnNumber' | 'orderStatuses'> & { battleOver?: unknown };
}

describe('play start', () => {
  it('test_01_fleet_setup_is_not_started', () => expect(playHasStarted(snapshot('FleetSetup'))).toBe(false));
  it('test_02_order_entry_turn_one_with_nothing_locked_is_not_started', () => expect(playHasStarted(snapshot('OrderEntry'))).toBe(false));
  it('test_03_the_first_locked_order_starts_play', () => expect(playHasStarted(snapshot('OrderEntry', 1, [{ shipId: 's', ownerParticipantId: 'p', isCommitted: true, isRevealed: false, verificationFailed: false }]))).toBe(true));
  it('test_04_every_later_phase_and_turn_is_started', () => {
    for (const phase of ['OrdersLocked', 'Reveal', 'Movement', 'Firing']) expect(playHasStarted(snapshot(phase))).toBe(true);
    expect(playHasStarted(snapshot('OrderEntry', 2))).toBe(true);
  });
  it('test_05_a_finished_battle_is_started', () => expect(playHasStarted(snapshot('Finished', 1, [], true))).toBe(true));
  it('test_06_reopen_is_offered_only_in_order_entry_before_the_first_lock', () => {
    expect(canReopenSetup(snapshot('OrderEntry'))).toBe(true);
    expect(canReopenSetup(snapshot('OrderEntry', 1, [], true))).toBe(false);
    expect(canReopenSetup(snapshot('FleetSetup'))).toBe(false);
    expect(canReopenSetup(snapshot('OrderEntry', 1, [{ shipId: 's', ownerParticipantId: 'p', isCommitted: true, isRevealed: false, verificationFailed: false }]))).toBe(false);
  });
  it('test_07_shipProfilesLocked_agrees_with_playHasStarted_for_every_phase_and_turn_one_or_two', () => {
    for (const phase of ['FleetSetup', 'OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Firing', 'Finished']) {
      for (const turn of [1, 2]) expect(shipProfilesLocked(snapshot(phase, turn))).toBe(playHasStarted(snapshot(phase, turn)));
    }
  });
});
