import { blankRulesProfile, type Fleet, type MatchSnapshot, type Participant, type RulesProfile, type Ship, type WeaponMount } from '../types.ts';

const inventedBeam = (dieFace: number, screenLevel: number, damage: number) => ({ dieFace, screenLevel, damage });
// Every number below is an invented test value and not a rule.
export const inventedRules: RulesProfile = {
  ...blankRulesProfile,
  name: 'Invented', dieFaces: 8,
  beamDamage: [inventedBeam(8, 0, 2), inventedBeam(7, 0, 2), inventedBeam(6, 0, 1), inventedBeam(5, 0, 1), inventedBeam(8, 1, 1), inventedBeam(7, 1, 1), inventedBeam(6, 1, 1), inventedBeam(8, 2, 1)],
  beamRangeBandWidth: 10, maxScreenLevel: 2, torpedoMaximumRange: 40, torpedoBandWidth: 8, torpedoBestToHit: 3,
  needleBeamRange: 7, needleSystemKillRoll: 8, thresholdRows: 'FixedRows', thresholdRowCount: 3,
  maxPartiesPerJob: 2, repairRollWithOneParty: 7, repairBestRoll: 6,
};

export function makeParticipant(over: Partial<Participant> = {}): Participant {
  return { id: 'p1', displayName: 'Host', role: 'Owner', isReady: false, isConnected: true, ...over };
}

// Every number in this ship is an invented test value and not a rule.
export function makeShip(over: Partial<Ship> = {}): Ship {
  const weapon: WeaponMount = { id: 'w1', name: 'Invented beam', attackDice: 1, maxRange: 10, arcs: ['Fore'], ammoMax: 0, ammoUsed: 0, reloadTurns: 0, kind: 'Beam' };
  return {
    id: 's1', fleetId: 'f1', name: 'Test ship', className: 'Test class', thrustRating: 1,
    currentVelocity: 0, currentCourse: 1, positionX: 1, positionY: 1, hullMax: 1, hullDamage: 0,
    armorMax: 0, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, driveDamage: 0,
    weaponDamage: 0, screenRating: 0, weapons: [weapon], isDestroyed: false, iconKey: 'cruiser',
    fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked',
    pointsValue: 10, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [], ...over,
  };
}

export function makeFleet(over: Partial<Fleet> = {}): Fleet {
  return { id: 'f1', ownerParticipantId: 'p1', name: 'Test fleet', faction: null, fleetColor: '#ffffff', ...over };
}

export function makeSnapshot(over: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return {
    matchId: 'match1', joinCode: 'TEST', name: 'Test match', phase: 'FleetSetup', turnNumber: 0,
    rulesProfileKey: '', tableWidth: 30, tableDepth: 20,
    participants: [makeParticipant(), makeParticipant({ id: 'p2', displayName: 'Guest', role: 'Player' })],
    fleets: [], ships: [], orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [],
    ordnanceMarkers: [], matchLog: [], version: 0, pointsLimit: 0, rules: inventedRules, ...over,
  };
}
