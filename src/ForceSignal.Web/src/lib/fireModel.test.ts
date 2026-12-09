import { describe, expect, it } from 'vitest';
import type { FiringResult, MatchSnapshot, Ship } from '../types.ts';
import { fireView } from './fireModel.ts';

// All ship and result values below are invented test data, not game rules.
function ship(id: string, fleetId = 'mine', opts: { destroyed?: boolean; target?: boolean | null } = {}): Ship {
  return {
    id, fleetId, name: id, className: 'Test class', thrustRating: 0, currentVelocity: 0, currentCourse: 0,
    positionX: 0, positionY: 0, hullMax: 0, hullDamage: 0, armorMax: 0, armorDamage: 0,
    fireControlMax: 0, fireControlDamage: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0,
    isDestroyed: opts.destroyed ?? false, iconKey: 'escort', fighterEnduranceMax: 0, fighterEnduranceUsed: 0,
    fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 0,
    fighterReach: 0, repairableSystems: [], weapons: [], hasTargetOnMap: opts.target,
  };
}

function result(id: string): FiringResult {
  return {
    attackerShipId: id, targetShipId: 'target', weaponId: 'weapon', weaponName: 'Test weapon', turnNumber: 1,
    range: 0, rangeBand: 'invented', arc: 'Fore', rawDice: 0, rangePenalty: 0, screenReduction: 0,
    systemPenalty: 0, damage: 0, armorDamageApplied: 0, hullDamageApplied: 0, diceRolls: [],
  };
}

function snapshot(overrides: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return {
    matchId: 'match', joinCode: '', name: '', phase: 'Firing', turnNumber: 1, rulesProfileKey: '',
    tableWidth: 0, tableDepth: 0,
    participants: [
      { id: 'me', displayName: 'Me', role: 'Owner', isReady: true, isConnected: true },
      { id: 'them', displayName: 'Them', role: 'Guest', isReady: true, isConnected: true },
    ],
    fleets: [
      { id: 'mine', ownerParticipantId: 'me', name: 'Mine', fleetColor: '' },
      { id: 'theirs', ownerParticipantId: 'them', name: 'Theirs', fleetColor: '' },
    ],
    ships: [], orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [],
    ordnanceMarkers: [], matchLog: [], version: 0, pointsLimit: 0, firingParticipantId: 'me',
    ...overrides,
  };
}

describe('fireView', () => {
  it('test_01_outside_firing_is_finished', () => {
    expect(fireView(snapshot({ phase: 'Movement', firingResults: [result('old')] }), 'me')).toEqual({ mode: 'finished', lastResult: null });
  });
  it('test_02_nobody_to_fire_is_finished_with_the_last_result', () => {
    const last = result('last');
    expect(fireView(snapshot({ firingParticipantId: null, firingResults: [result('prior'), last] }), 'me')).toEqual({ mode: 'finished', lastResult: last });
  });
  it('test_03_the_other_players_turn_names_them', () => {
    const last = result('last');
    expect(fireView(snapshot({ firingParticipantId: 'them', firingResults: [last] }), 'me')).toEqual({ mode: 'waiting', shooterName: 'Them', lastResult: last });
  });
  it('test_04_unknown_shooter_falls_back', () => {
    expect(fireView(snapshot({ firingParticipantId: 'unknown' }), 'me')).toEqual({ mode: 'waiting', shooterName: 'the other side', lastResult: null });
  });
  it('test_05_my_turn_lists_only_my_live_ships', () => {
    const view = fireView(snapshot({ ships: [ship('mine'), ship('dead', 'mine', { destroyed: true }), ship('other', 'theirs')] }), 'me');
    expect(view.mode).toBe('mine');
    if (view.mode === 'mine') expect(view.choices.map((choice) => choice.ship.id)).toEqual(['mine']);
  });
  it('test_06_ships_with_a_target_come_before_ships_without', () => {
    const view = fireView(snapshot({ ships: [ship('no', 'mine', { target: false }), ship('yes')] }), 'me');
    if (view.mode === 'mine') expect(view.choices.map((choice) => choice.ship.id)).toEqual(['yes', 'no']);
    else expect.fail('expected my turn');
  });
  it('test_07_fired_ships_come_last', () => {
    const view = fireView(snapshot({ ships: [ship('fired'), ship('ready', 'mine', { target: false })], activatedShipIds: ['fired'] }), 'me');
    if (view.mode === 'mine') expect(view.choices.map((choice) => choice.ship.id)).toEqual(['ready', 'fired']);
    else expect.fail('expected my turn');
  });
  it('test_08_the_open_ship_is_first_and_the_default', () => {
    const view = fireView(snapshot({ ships: [ship('other'), ship('open')], firingShipId: 'open' }), 'me');
    if (view.mode === 'mine') {
      expect(view.choices[0]?.ship.id).toBe('open');
      expect(view.openShipId).toBe('open');
      expect(view.defaultShipId).toBe('open');
    } else expect.fail('expected my turn');
  });
  it('test_09_default_when_every_ship_has_fired_is_the_first_choice', () => {
    const view = fireView(snapshot({ ships: [ship('first'), ship('second')], activatedShipIds: ['first', 'second'] }), 'me');
    if (view.mode === 'mine') expect(view.defaultShipId).toBe('first');
    else expect.fail('expected my turn');
  });
  it('test_10_no_live_ship_gives_no_default', () => {
    const view = fireView(snapshot({ ships: [ship('dead', 'mine', { destroyed: true })] }), 'me');
    if (view.mode === 'mine') {
      expect(view.choices).toEqual([]);
      expect(view.defaultShipId).toBeNull();
    } else expect.fail('expected my turn');
  });
});
