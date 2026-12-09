import { describe, expect, it } from 'vitest';
import type { MatchSnapshot, Ship } from '../types.ts';
import { debriefFor, rulebookNote } from './debriefModel.ts';

// Invented values exercise the view model and are not Full Thrust rules data.
function ship(id: string, fleetId: string, name: string, isDestroyed = false): Ship {
  return {
    id, fleetId, name, thrustRating: 1, currentVelocity: 1, currentCourse: 0, positionX: 1, positionY: 1,
    hullMax: 1, hullDamage: 0, armorMax: 1, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0,
    driveDamage: 0, weaponDamage: 0, screenRating: 0, weapons: [], isDestroyed, iconKey: 'escort',
    fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 1,
    effectiveScreens: 0, workingFireControl: 0, fighterReach: 0, repairableSystems: [],
  };
}

function snapshot(battleOver: MatchSnapshot['battleOver'] = { reason: 'OneSideLeft', message: 'Red has no ships left. The battle is over.' }): MatchSnapshot {
  return {
    matchId: 'invented-match', joinCode: '', name: '', phase: 'BattleOver', turnNumber: 3, rulesProfileKey: '',
    tableWidth: 1, tableDepth: 1,
    participants: [
      { id: 'red', displayName: 'Red', role: '', isReady: false, isConnected: true },
      { id: 'blue', displayName: 'Blue', role: '', isReady: false, isConnected: true },
      { id: 'empty', displayName: 'Empty', role: '', isReady: false, isConnected: true },
    ],
    fleets: [
      { id: 'rf', ownerParticipantId: 'red', name: '', fleetColor: '' },
      { id: 'bf', ownerParticipantId: 'blue', name: '', fleetColor: '' },
    ],
    ships: [ship('r1', 'rf', 'Red One'), ship('b1', 'bf', 'Blue One', true), ship('r2', 'rf', 'Red Two', true)],
    orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [{
      attackerShipId: 'r1', targetShipId: 'b1', weaponId: 'invented-weapon', weaponName: 'Invented Weapon',
      turnNumber: 3, range: 1, rangeBand: 'invented', arc: 'Fore', rawDice: 0, rangePenalty: 0,
      screenReduction: 0, systemPenalty: 0, damage: 0, armorDamageApplied: 0, hullDamageApplied: 0, diceRolls: [],
    }],
    ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 0, battleOver,
  };
}

describe('debriefFor', () => {
  it('test_01_null_while_the_battle_is_on', () => {
    expect(debriefFor(snapshot(null))).toBeNull();
  });

  it('test_02_message_reason_and_turn_come_from_the_snapshot', () => {
    expect(debriefFor(snapshot({ reason: 'OneSideLeft', message: 'The battle is over.' }))).toMatchObject({
      message: 'The battle is over.', reason: 'OneSideLeft', turnNumber: 3,
    });
  });

  it('test_03_sides_count_ships_afloat_and_lost', () => {
    expect(debriefFor(snapshot())?.sides).toEqual([
      { participantId: 'red', name: 'Red', total: 2, afloat: 1, lost: ['Red Two'] },
      { participantId: 'blue', name: 'Blue', total: 1, afloat: 0, lost: ['Blue One'] },
    ]);
  });

  it('test_04_a_participant_without_ships_has_no_side', () => {
    expect(debriefFor(snapshot())?.sides.map((side) => side.participantId)).not.toContain('empty');
  });

  it('test_05_shots_recorded', () => {
    expect(debriefFor(snapshot())?.shotsFired).toBe(1);
  });

  it('test_06_no_winner_anywhere', () => {
    const result = debriefFor(snapshot());
    expect(JSON.stringify(result).replace('Red has no ships left. The battle is over.', '')).not.toMatch(/winner|won|victor|loser|defeat/i);
    expect(rulebookNote).toBe('This app records what happened. Your rulebook decides who won.');
  });

  it('test_07_ended_by_the_host_reads_the_same', () => {
    const ended = debriefFor(snapshot({ reason: 'EndedByHost', message: 'The host ended the battle.' }));
    expect(ended).toMatchObject({ reason: 'EndedByHost', turnNumber: 3, shotsFired: 1 });
    expect(ended?.sides).toEqual(debriefFor(snapshot())?.sides);
  });
});
