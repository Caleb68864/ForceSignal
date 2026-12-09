import { beforeEach, describe, expect, it } from 'vitest';
import { blankRulesProfile, type Fleet, type MatchSnapshot, type Ship, type Session } from '../types.ts';
import { addPlannedFleets, captureOpening, createRematch, openingFleetsKey, readOpening, rematchPlan, saveOpening, type RematchApi } from './rematch.ts';

// All fixture numbers below are invented test data, not game rules.
const session: Session = { matchId: 'new', participantId: 'me', participantToken: 'new-token', joinCode: 'code' };
function ship(id: string, fleetId = 'f', iconKey: Ship['iconKey'] = 'cruiser'): Ship {
  return { id, fleetId, name: id, className: iconKey, thrustRating: 4, currentVelocity: 3, currentCourse: 90, positionX: 12, positionY: 15, hullMax: 8, hullDamage: 2, armorMax: 2, armorDamage: 1, fireControlMax: 2, fireControlDamage: 1, pointDefenseSystems: 1, fighterBays: 0, fighterBayDamage: 1, damageControlParties: 1, driveDamage: 1, weaponDamage: 1, screenRating: 1, screenDamage: 1, weapons: [{ id: `${id}-w`, name: 'test mount', attackDice: 2, maxRange: 20, arcs: ['Fore'], ammoMax: 4, ammoUsed: 3, reloadTurns: 0, isDestroyed: true, isNeedleKilled: true, kind: 'Beam' }], isDestroyed: true, iconKey, fighterEnduranceMax: 3, fighterEnduranceUsed: 2, fighterMaxRange: 8, fighterStatus: 'Airborne', pointsValue: 10, effectiveScreens: 0, workingFireControl: 0, fighterReach: 0, repairableSystems: [] };
}
const fleet = (id: string, owner = 'me'): Fleet => ({ id, ownerParticipantId: owner, name: id, faction: 'test faction', fleetColor: '#abcdef' });
function snapshot(phase = 'OrderEntry', turnNumber = 1): MatchSnapshot {
  return { matchId: 'old', joinCode: 'old-code', name: 'Old', phase, turnNumber, rulesProfileKey: '', tableWidth: 80, tableDepth: 60, participants: [], fleets: [fleet('f'), fleet('enemy', 'them')], ships: [ship('s'), ship('wreck'), ship('enemyShip', 'enemy')], orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 50, rules: { ...blankRulesProfile, name: 'Players rules', dieFaces: 9 } };
}
function memoryStorage() {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) } });
  return values;
}
beforeEach(() => { memoryStorage(); });

describe('rematch', () => {
  it('test_01_opening_is_captured_before_movement', () => { const opening = captureOpening(snapshot()); expect(Object.keys(opening ?? {})).toEqual(['s', 'wreck', 'enemyShip']); expect(opening?.s).toEqual({ x: 12, y: 15, velocity: 3, course: 90, fighterStatus: 'Airborne' }); });
  it('test_02_opening_is_not_captured_later', () => {
    expect(captureOpening(snapshot('OrderEntry', 2))).toBeNull();
    expect(captureOpening(snapshot('Movement', 1))).toBeNull();
    expect(captureOpening({ ...snapshot(), battleOver: { reason: 'ended', message: 'done' } })).toBeNull();
  });
  it('test_03_opening_round_trips_and_keeps_five_matches', () => { for (let i = 0; i < 6; i++) saveOpening(`m${i}`, { s: { x: i, y: i, velocity: i, course: i, fighterStatus: 'Docked' } }); expect(readOpening('m0')).toBeNull(); for (let i = 1; i < 6; i++) expect(readOpening(`m${i}`)).toEqual({ s: { x: i, y: i, velocity: i, course: i, fighterStatus: 'Docked' } }); });
  it('test_04_corrupt_storage_reads_as_null', () => { globalThis.localStorage.setItem(openingFleetsKey, '{bad'); expect(readOpening('m')).toBeNull(); });
  it('test_05_plan_copies_the_numbers_it_was_given', () => { const value = snapshot(); const plan = rematchPlan(value, 'me', null); expect([plan.rules, plan.tableWidth, plan.tableDepth, plan.pointsLimit]).toEqual([value.rules, 80, 60, 50]); });
  it('test_06_plan_has_no_damage_state', () => { const plan = rematchPlan(snapshot(), 'me', null); const json = JSON.stringify(plan); for (const key of ['hullDamage', 'armorDamage', 'fireControlDamage', 'driveDamage', 'weaponDamage', 'screenDamage', 'fighterBayDamage']) expect(json).not.toContain(key); expect(plan.fleets[0].ships[0].weapons[0]).toMatchObject({ ammoUsed: 0, isDestroyed: false, isNeedleKilled: false }); expect(plan.fleets[0].ships[0].fighterEnduranceUsed).toBe(0); });
  it('test_07_plan_only_has_my_fleets_including_wrecks', () => { const plan = rematchPlan(snapshot(), 'me', null); expect(plan.fleets.map((item) => item.name)).toEqual(['f']); expect(plan.fleets[0].ships).toHaveLength(2); });
  it('test_08_plan_uses_the_opening_placement', () => { const plan = rematchPlan(snapshot(), 'me', { s: { x: 1, y: 2, velocity: 5, course: 6, fighterStatus: 'Docked' }, wreck: { x: 3, y: 4, velocity: 7, course: 8, fighterStatus: 'Recovering' } }); expect(plan.fleets[0].ships[0]).toMatchObject({ startX: 1, startY: 2, initialVelocity: 5, initialCourse: 6, fighterStatus: 'Docked' }); expect(plan.placementsKnown).toBe(true); });
  it('test_09_without_an_opening_the_ships_stand_as_they_are_and_placements_are_unknown', () => { const plan = rematchPlan(snapshot(), 'me', null); expect(plan.fleets[0].ships[0]).toMatchObject({ startX: 12, startY: 15, initialVelocity: 3, initialCourse: 90 }); expect(plan.placementsKnown).toBe(false); });
  it('test_10_createRematch_sends_the_setup_in_order', async () => {
    const calls: { path: string; body: unknown }[] = [];
    const api: RematchApi = { post: async <T>(path: string, body: unknown) => {
      calls.push({ path, body });
      if (path === '/api/matches') return session as T;
      const value = snapshot();
      if (path.endsWith('/fleets')) value.fleets = [fleet('new-fleet')];
      if (path.endsWith('/ships')) value.ships = [ship('new-ship', 'new-fleet')];
      return value as T;
    } };
    await createRematch(rematchPlan(snapshot(), 'me', null), 'Me', 'Again', api);
    expect(calls.map(({ path }) => path)).toEqual([
      '/api/matches', '/api/matches/new/rules-profile', '/api/matches/new/table',
      '/api/matches/new/points-limit', '/api/matches/new/fleets', '/api/fleets/new-fleet/ships',
      '/api/fleets/new-fleet/ships',
    ]);
    expect(calls[0].body).toEqual({ displayName: 'Me', matchName: 'Again' });
    for (const { body } of calls.slice(1)) expect(body).toMatchObject({ participantToken: session.participantToken });
    expect(calls[1].body).toEqual({ participantToken: session.participantToken, rules: snapshot().rules });
    expect(calls[4].body).toMatchObject({ name: 'f', faction: 'test faction', fleetColor: '#abcdef' });
    expect(calls[5].body).toEqual({
      participantToken: session.participantToken, name: 's', className: 'cruiser', thrustRating: 4,
      initialVelocity: 3, initialCourse: 90, startX: 12, startY: 15, hullMax: 8, armorMax: 2,
      screenRating: 1, fireControlMax: 2, pointDefenseSystems: 1, fighterBays: 0,
      damageControlParties: 1,
      weapons: [{ id: 's-w', name: 'test mount', attackDice: 2, maxRange: 20, arcs: ['Fore'], ammoMax: 4, ammoUsed: 0, reloadTurns: 0, isDestroyed: false, isNeedleKilled: false, kind: 'Beam' }],
      iconKey: 'cruiser', fighterEnduranceMax: 3, fighterEnduranceUsed: 0, fighterMaxRange: 8,
      fighterStatus: 'Airborne', homeCarrierShipId: null, pointsValue: 10,
    });
    const withoutRules = { ...rematchPlan(snapshot(), 'me', null), rules: null, fleets: [] };
    calls.length = 0;
    await createRematch(withoutRules, 'Me', 'Again', api);
    expect(calls.map(({ path }) => path)).toEqual(['/api/matches', '/api/matches/new/table', '/api/matches/new/points-limit']);
    expect(calls.slice(1).map(({ body }) => body)).toEqual([
      { participantToken: session.participantToken, tableWidth: 80, tableDepth: 60 },
      { participantToken: session.participantToken, pointsLimit: 50 },
    ]);
  });
  it('test_11_carriers_are_created_first_and_fighters_relinked', async () => { const value = snapshot(); value.fleets = [fleet('f')]; value.ships = [ship('fighter', 'f', 'fighter-group'), ship('carrier', 'f', 'carrier')]; value.ships[0].homeCarrierShipId = 'carrier'; const calls: { path: string; body: unknown }[] = []; const api: RematchApi = { post: async <T>(path: string, body: unknown) => { calls.push({ path, body }); const current = snapshot(); current.fleets = [fleet('new')]; current.ships = path.endsWith('/ships') ? [{ ...ship(calls.length === 2 ? 'carrier-new' : 'fighter-new', 'new'), name: calls.length === 2 ? 'carrier' : 'fighter' }] : []; return current as T; } }; const plan = rematchPlan(value, 'me', null); await addPlannedFleets(plan, session, api); expect((calls[1].body as { name: string }).name).toBe('carrier'); expect((calls[2].body as { homeCarrierShipId: string }).homeCarrierShipId).toBe('carrier-new'); });
  it('test_12_a_failed_request_rejects', async () => { const failure = new Error('offline'); const api: RematchApi = { post: async <T>() => { throw failure as T; } }; await expect(createRematch({ rules: null, tableWidth: 1, tableDepth: 1, pointsLimit: 0, fleets: [], placementsKnown: false }, 'Me', 'Again', api)).rejects.toBe(failure); });
});
